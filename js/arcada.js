/*
  arcada.js — a peça que atravessa o site inteiro.

  É uma arcada dentária escaneada, renderizada em resina transparente. Ela não
  é enfeite de fundo: é a mesma coisa que a clínica mostra na tela para o
  paciente antes de encostar num dente. Por isso ela acompanha a leitura —
  entra desfocada atrás do título, ganha foco, gira conforme a página desce e
  vai parar no canto quando o texto precisa de espaço.

  Tudo é comandado por um número só: `t`, de 0 a 1, que é o quanto da página
  já foi rolada. Posição, escala, giro, desfoque e opacidade saem de uma
  tabela de paradas interpolada por esse `t`.

  Degrada sozinho, em três degraus:
    - sem WebGL, ou tela muito estreita, ou pouca memória -> nada é carregado
      e o brilho em CSS do fundo continua sozinho;
    - com `prefers-reduced-motion` -> a arcada continua respondendo ao scroll
      (isso responde a mim), mas para de flutuar sozinha;
    - com a aba escondida -> o laço para de vez.
*/
(function () {
  'use strict';

  var tela = document.getElementById('arcada');
  if (!tela || !window.TRES) return;

  /* Não vale a pena baixar 750 KB de três dimensões para uma tela de 360 px
     que vai mostrar a peça do tamanho de uma moeda. */
  if (window.innerWidth < 720) return;

  var T = window.TRES;
  var semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. O caminho da arcada -----------------------------------
     x e y são frações da metade da tela (-1 = borda esquerda/baixo,
     +1 = borda direita/topo), então o caminho se adapta a qualquer largura. */
  var PARADAS = [
    { t: 0.00, x: 0.46, y: -0.04, e: 0.94, gx: 0.55, gy: 0.10, desfoque: 11, op: 0.62 },
    { t: 0.10, x: 0.54, y:  0.06, e: 0.76, gx: 0.50, gy: 0.75, desfoque:  1, op: 0.92 },
    { t: 0.30, x: 0.63, y:  0.16, e: 0.46, gx: 0.45, gy: 1.35, desfoque:  0, op: 0.80 },
    { t: 0.52, x: 0.71, y: -0.12, e: 0.40, gx: 0.85, gy: 2.30, desfoque:  0, op: 0.72 },
    { t: 0.74, x: 0.57, y: -0.34, e: 0.44, gx: 0.40, gy: 3.30, desfoque:  0, op: 0.78 },
    { t: 1.00, x: 0.66, y: -0.56, e: 0.58, gx: 0.60, gy: 4.30, desfoque:  3, op: 0.52 }
  ];

  /*
    O `x` nunca fica negativo de propósito. O texto do site é todo alinhado à
    esquerda, e a primeira versão levava a arcada para o lado esquerdo no meio
    da página: ela passava por cima da lista de tratamentos e a palavra
    "Ortodontia" sumia atrás de um molar. A peça mora no corredor da direita.
  */

  function suave(t) { return t * t * (3 - 2 * t); }

  function naParada(t) {
    for (var i = 1; i < PARADAS.length; i++) {
      if (t <= PARADAS[i].t || i === PARADAS.length - 1) {
        var a = PARADAS[i - 1], b = PARADAS[i];
        var f = suave(Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))));
        var r = {};
        ['x', 'y', 'e', 'gx', 'gy', 'desfoque', 'op'].forEach(function (k) {
          r[k] = a[k] + (b[k] - a[k]) * f;
        });
        return r;
      }
    }
  }

  /* ---------- 2. GLB: só o que o nosso conversor escreve -----------------
     O arquivo tem uma malha só, com POSITION e índices, e nenhuma normal —
     elas são calculadas aqui no load, o que tirou um terço do peso do arquivo.
     Por isso não precisamos do GLTFLoader inteiro, que sozinho pesa mais que
     este trecho. */
  function lerGLB(buffer) {
    var dv = new DataView(buffer);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('não é GLB');
    var off = 12, meta = null, bin = null;
    while (off < dv.byteLength) {
      var tam = dv.getUint32(off, true), tipo = dv.getUint32(off + 4, true);
      if (tipo === 0x4E4F534A) meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, off + 8, tam)));
      else if (tipo === 0x004E4942) bin = { inicio: off + 8 };
      off += 8 + tam;
    }
    var prim = meta.meshes[0].primitives[0];
    var pega = function (indice, Tipo) {
      var ac = meta.accessors[indice];
      var bv = meta.bufferViews[ac.bufferView];
      return new Tipo(buffer, bin.inicio + (bv.byteOffset || 0), ac.count * (Tipo === Float32Array ? 3 : 1));
    };
    var pos = pega(prim.attributes.POSITION, Float32Array);
    var acIdx = meta.accessors[prim.indices];
    var idx = pega(prim.indices, acIdx.componentType === 5123 ? Uint16Array : Uint32Array);

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setIndex(new T.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    return geo;
  }

  /* ---------- 3. Ambiente pintado em canvas 2D --------------------------
     O brilho do plástico vem do reflexo, e reflexo precisa de um ambiente.
     Em vez de baixar um HDRI de alguns megabytes, o ambiente é pintado aqui:
     um degradê, uma faixa de luz clara em cima e um refletor ciano do lado. */
  function ambiente(rend) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.40, '#7cc3e8');
    grad.addColorStop(1, '#060b14');
    g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(130, 46, 112, 34, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(110,232,255,0.85)';
    g.beginPath(); g.ellipse(400, 92, 82, 24, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(0, 150, 512, 7);

    var tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
    var pm = new T.PMREMGenerator(rend);
    var mapa = pm.fromEquirectangular(tex).texture;
    pm.dispose(); tex.dispose();
    return mapa;
  }

  /* ---------- 4. Cena ---------------------------------------------------- */

  var rend, cena, cam, peca, meiaAltura, meiaLargura;
  var DPR_MAX = 1.5;   // a peça é curva e brilhante; ninguém enxerga o 2x

  function medir() {
    var l = window.innerWidth, a = window.innerHeight;
    rend.setPixelRatio(Math.min(DPR_MAX, window.devicePixelRatio || 1));
    rend.setSize(l, a, false);
    cam.aspect = l / a;
    cam.updateProjectionMatrix();
    meiaAltura = Math.tan((cam.fov * Math.PI / 180) / 2) * cam.position.z;
    meiaLargura = meiaAltura * cam.aspect;
  }

  function iniciar(geo) {
    rend = new T.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance' });
    rend.toneMapping = T.ACESFilmicToneMapping;
    rend.toneMappingExposure = 1.25;

    cena = new T.Scene();
    cam = new T.PerspectiveCamera(30, 1, 0.1, 60);
    cam.position.z = 5.4;
    cena.environment = ambiente(rend);

    /*
      Resina transparente de verdade: `transmission` faz a luz atravessar a
      peça em vez de só misturar cor. Custa uma passada de render a mais, e é
      por isso que o canvas roda em no máximo 1.5x — o alinhador é liso e
      curvo, a resolução extra não aparece.
    */
    var material = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.07,
      metalness: 0,
      transmission: 0.92,
      thickness: 0.9,
      ior: 1.52,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.4,
      attenuationColor: new T.Color(0xbfe9ff),
      attenuationDistance: 2.4
    });

    peca = new T.Group();
    peca.add(new T.Mesh(geo, material));
    cena.add(peca);

    var luz = new T.DirectionalLight(0xffffff, 2.6); luz.position.set(2, 3, 4); cena.add(luz);
    var luz2 = new T.DirectionalLight(0x6fd0ff, 1.8); luz2.position.set(-3, -1, 1); cena.add(luz2);
    var luz3 = new T.DirectionalLight(0xffffff, 1.1); luz3.position.set(0, -2, -3); cena.add(luz3);

    medir();
    window.addEventListener('resize', function () { medir(); sujo = true; });

    tela.classList.add('is-pronta');
    requestAnimationFrame(quadro);
  }

  /* ---------- 5. O laço --------------------------------------------------- */

  var sujo = true, ultimoT = -1, rodando = true, relogio = 0;
  var desfoqueAtual = -1;

  function progresso() {
    var alcance = document.documentElement.scrollHeight - window.innerHeight;
    return alcance <= 0 ? 0 : Math.max(0, Math.min(1, window.scrollY / alcance));
  }

  function quadro(tempo) {
    if (!rodando) return;
    requestAnimationFrame(quadro);

    var t = progresso();
    var mexeSozinha = !semMovimento;
    if (!sujo && Math.abs(t - ultimoT) < 0.0004 && !mexeSozinha) return;
    sujo = false; ultimoT = t;

    var p = naParada(t);
    relogio = tempo * 0.001;

    /* A flutuação é o único movimento que a peça faz sozinha — é ela que sai
       quando o sistema pede menos movimento. */
    var boia = mexeSozinha ? Math.sin(relogio * 0.6) * 0.045 : 0;
    var giroBoia = mexeSozinha ? Math.sin(relogio * 0.4) * 0.05 : 0;

    peca.position.x = p.x * meiaLargura * 0.92;
    peca.position.y = p.y * meiaAltura * 0.92 + boia;
    peca.scale.setScalar(p.e * 1.35);
    peca.rotation.x = p.gx;
    peca.rotation.y = p.gy + giroBoia;
    peca.rotation.z = Math.sin(p.gy * 0.5) * 0.12;

    /* `filter: blur()` mantém uma camada de composição ligada para sempre e
       come GPU à toa. Quando o desfoque zera, a propriedade sai da folha em
       vez de ficar em `blur(0px)`. */
    var d = Math.round(p.desfoque * 10) / 10;
    if (d !== desfoqueAtual) {
      desfoqueAtual = d;
      tela.style.filter = d > 0.15 ? 'blur(' + d + 'px)' : '';
    }
    tela.style.opacity = p.op.toFixed(3);

    rend.render(cena, cam);
  }

  window.addEventListener('scroll', function () { sujo = true; }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) rodando = false;
    else if (!rodando) { rodando = true; sujo = true; requestAnimationFrame(quadro); }
  });

  /* ---------- 6. Carga ---------------------------------------------------
     A página não espera por isto: o herói já está legível e bonito só com o
     brilho em CSS. A arcada entra quando chega. */
  fetch(tela.dataset.modelo)
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(function (b) { iniciar(lerGLB(b)); })
    .catch(function () { /* sem a peça, o fundo em CSS continua de pé */ });
})();
