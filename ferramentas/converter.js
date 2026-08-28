/*
  STL binário -> GLB, com três operações no meio:
    1. separa a arcada (o modelo traz as duas, superior e inferior);
    2. reduz por agrupamento de vértices numa grade (vertex clustering);
    3. solda e escreve GLB com POSITION + índices, SEM normais — elas são
       recalculadas no load, o que tira um terço do arquivo.
*/
const fs = require('fs');

function lerSTL(caminho) {
  const b = fs.readFileSync(caminho);
  const n = b.readUInt32LE(80);
  const tris = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50 + 12;
    for (let k = 0; k < 9; k++) tris[i * 9 + k] = b.readFloatLE(o + k * 4);
  }
  return tris;
}

function caixa(v) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i += 3)
    for (let k = 0; k < 3; k++) {
      if (v[i + k] < mn[k]) mn[k] = v[i + k];
      if (v[i + k] > mx[k]) mx[k] = v[i + k];
    }
  return { mn, mx };
}

/* Fica só com os triângulos cujo centro está de um lado do corte. */
function separar(tris, eixo, corte, acima) {
  const saida = [];
  for (let i = 0; i < tris.length; i += 9) {
    const c = (tris[i + eixo] + tris[i + 3 + eixo] + tris[i + 6 + eixo]) / 3;
    if (acima ? c >= corte : c < corte) for (let k = 0; k < 9; k++) saida.push(tris[i + k]);
  }
  return Float32Array.from(saida);
}

/* Agrupa vértices numa grade de passo `p`: dois vértices na mesma célula viram
   um só, e o triângulo que perde dois vértices para a mesma célula some. */
function reduzir(tris, p) {
  const mapa = new Map(), pos = [], idx = [];
  for (let i = 0; i < tris.length; i += 9) {
    const v = [];
    for (let j = 0; j < 3; j++) {
      const gx = Math.round(tris[i + j * 3] / p);
      const gy = Math.round(tris[i + j * 3 + 1] / p);
      const gz = Math.round(tris[i + j * 3 + 2] / p);
      const c = gx + ',' + gy + ',' + gz;
      let id = mapa.get(c);
      if (id === undefined) {
        id = pos.length / 3;
        mapa.set(c, id);
        /* Guarda o centro da célula, não o vértice original: sem isso a malha
           mantém o relevo antigo e a redução não suaviza nada. */
        pos.push(gx * p, gy * p, gz * p);
      }
      v.push(id);
    }
    if (v[0] !== v[1] && v[1] !== v[2] && v[0] !== v[2]) idx.push(v[0], v[1], v[2]);
  }
  return { pos: Float32Array.from(pos), idx: idx };
}

function centrarEEscalar(pos) {
  const c = caixa(pos);
  const centro = c.mn.map(function (v, i) { return (v + c.mx[i]) / 2; });
  const maior = Math.max(c.mx[0] - c.mn[0], c.mx[1] - c.mn[1], c.mx[2] - c.mn[2]);
  const e = 2 / maior;                        // a maior dimensão vira 2 unidades
  for (let i = 0; i < pos.length; i += 3)
    for (let k = 0; k < 3; k++) pos[i + k] = (pos[i + k] - centro[k]) * e;
  return pos;
}

function escreverGLB(pos, idx, destino) {
  const usaCurto = pos.length / 3 <= 65535;
  const indices = usaCurto ? Uint16Array.from(idx) : Uint32Array.from(idx);
  const sobra = indices.byteLength % 4 ? 4 - indices.byteLength % 4 : 0;
  const bytesIdx = indices.byteLength + sobra;
  const bin = Buffer.alloc(bytesIdx + pos.byteLength);
  Buffer.from(indices.buffer, indices.byteOffset, indices.byteLength).copy(bin, 0);
  Buffer.from(pos.buffer, pos.byteOffset, pos.byteLength).copy(bin, bytesIdx);

  const c = caixa(pos);
  const j = {
    asset: { version: '2.0', generator: 'converter.js (Valieri)' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'arcada' }],
    meshes: [{ name: 'arcada', primitives: [{ attributes: { POSITION: 1 }, indices: 0 }] }],
    accessors: [
      { bufferView: 0, componentType: usaCurto ? 5123 : 5125, count: indices.length, type: 'SCALAR' },
      { bufferView: 1, componentType: 5126, count: pos.length / 3, type: 'VEC3', min: c.mn, max: c.mx }
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: indices.byteLength, target: 34963 },
      { buffer: 0, byteOffset: bytesIdx, byteLength: pos.byteLength, target: 34962 }
    ],
    buffers: [{ byteLength: bin.length }]
  };

  let js = Buffer.from(JSON.stringify(j), 'utf8');
  if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - js.length % 4, 0x20)]);

  const cab = Buffer.alloc(12);
  cab.write('glTF', 0);
  cab.writeUInt32LE(2, 4);
  cab.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4E4F534A, 4);
  const c2 = Buffer.alloc(8); c2.writeUInt32LE(bin.length, 0); c2.writeUInt32LE(0x004E4942, 4);
  fs.writeFileSync(destino, Buffer.concat([cab, c1, js, c2, bin]));
  return fs.statSync(destino).size;
}

// ------------------------------------------------------------------ execução
//
// COMO USAR
//   node ferramentas/converter.js caminho/do/escaneamento.stl
//
// Gera arcada-superior.glb e arcada-inferior.glb ao lado. Foi assim que o
// models/arcada.glb deste site foi feito. Se a clínica exportar o STL do
// escâner intraoral, é só rodar isto em cima do arquivo dela.
const ALVO = 30000;
const tudo = lerSTL(process.argv[2] || 'stl/dente.stl');
const cx = caixa(tudo);
const EIXO = 2;                                  // neste modelo o dente cresce em Z
const meio = (cx.mn[EIXO] + cx.mx[EIXO]) / 2;
const escala = Math.max(cx.mx[0] - cx.mn[0], cx.mx[1] - cx.mn[1], cx.mx[2] - cx.mn[2]);

[['superior', true], ['inferior', false]].forEach(function (par) {
  const parte = separar(tudo, EIXO, meio, par[1]);
  let melhor = null;
  for (let p = escala / 1200; p <= escala / 30; p *= 1.12) {
    const r = reduzir(parte, p);
    if (r.idx.length / 3 <= ALVO) { melhor = r; break; }
  }
  if (!melhor) melhor = reduzir(parte, escala / 40);
  centrarEEscalar(melhor.pos);
  const bytes = escreverGLB(melhor.pos, melhor.idx, 'arcada-' + par[0] + '.glb');
  console.log(par[0].padEnd(9),
    (parte.length / 9).toString().padStart(6), 'tri ->',
    (melhor.idx.length / 3).toString().padStart(6), 'tri |',
    (melhor.pos.length / 3).toString().padStart(6), 'vert |',
    (bytes / 1024).toFixed(0) + ' KB');
});
