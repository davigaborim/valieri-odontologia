/*
  main.js — o encanamento: entrada dos blocos, links de WhatsApp e medição.

  Nada aqui é essencial. Sem este arquivo a página continua inteira e legível,
  e os botões viram âncoras para a seção da clínica, onde os telefones estão
  escritos por extenso.
*/
(function () {
  'use strict';

  var dados = window.VALIERI || {};

  /* O inline do <head> armou um cronômetro de segurança para o caso de este
     arquivo não chegar. Chegou: desarma. */
  if (window.__seguranca) clearTimeout(window.__seguranca);

  /* ---------- 1. Entrada dos blocos ------------------------------------- */

  var aparecer = document.querySelectorAll('.reveal');

  if (!('IntersectionObserver' in window)) {
    [].forEach.call(aparecer, function (el) { el.classList.add('is-vista', 'is-limpo'); });
  } else {
    var olho = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (!entrada.isIntersecting) return;
        var el = entrada.target;
        el.classList.add('is-vista');
        olho.unobserve(el);

        /* Tira o filtro quando a entrada acaba: `filter` mantém uma camada de
           composição ligada para sempre e amolece o texto na GPU. */
        el.addEventListener('transitionend', function aoFim() {
          el.removeEventListener('transitionend', aoFim);
          setTimeout(function () { el.classList.add('is-limpo'); }, 300);
        });
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

    [].forEach.call(aparecer, function (el) { olho.observe(el); });
  }

  /* ---------- 2. Telefone e WhatsApp: um número, um lugar --------------- */

  function medir(nome, props) {
    if (window.plausible) window.plausible(nome, { props: props });
    if (window.dataLayer) {
      var pacote = { event: nome };
      for (var k in props) if (props.hasOwnProperty(k)) pacote[k] = props[k];
      window.dataLayer.push(pacote);
    }
  }

  /* Dígitos crus viram texto na tela por uma função só: o `tel:`, o `wa.me` e
     o que está escrito no rodapé saem todos daqui. */
  function formataNumero(digitos) {
    var n = String(digitos).replace(/\D/g, '').replace(/^55/, '');
    var ddd = n.slice(0, 2), resto = n.slice(2);
    var meio = resto.length > 8 ? 5 : 4;   // celular tem 9 dígitos, fixo tem 8
    return '(' + ddd + ') ' + resto.slice(0, meio) + '-' + resto.slice(meio);
  }

  [].forEach.call(document.querySelectorAll('[data-tel]'), function (elo) {
    if (!dados.telefone) return;
    elo.href = 'tel:+' + dados.telefone;
    elo.textContent = formataNumero(dados.telefone);
  });

  [].forEach.call(document.querySelectorAll('[data-zap]'), function (elo) {
    if (!dados.whatsapp) return;

    /*
      Três formas de montar o recado, da mais específica para a mais geral:
      o texto escrito no próprio botão, o nome do tratamento, ou o recado
      padrão. É o que faz a recepção receber "quero avaliar um implante" em
      vez de "oi".
    */
    var recado = elo.dataset.zapRecado ||
      (elo.dataset.zapServico ? (dados.recadoServico || '') + elo.dataset.zapServico + '.' : '') ||
      dados.recado || '';

    elo.href = 'https://wa.me/' + dados.whatsapp + '?text=' + encodeURIComponent(recado);
    elo.target = '_blank';
    elo.rel = 'noopener';

    if (elo.hasAttribute('data-zap-texto')) {
      elo.textContent = elo.getAttribute('data-zap-texto') + formataNumero(dados.whatsapp);
    }

    elo.addEventListener('click', function () {
      /* Metade da conversa de renovação da manutenção está neste evento. */
      medir('zap', { origem: elo.dataset.zapServico || (elo.className.indexOf('boia') >= 0 ? 'boia' : 'botao') });
    });
  });

  /* ---------- 3. Ano do rodapé ------------------------------------------ */

  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();

  /* ---------- 4. Medição ------------------------------------------------ */

  if (dados.medicao && dados.medicao.plausivel) {
    var s = document.createElement('script');
    s.defer = true;
    s.src = 'https://plausible.io/js/script.js';
    s.setAttribute('data-domain', dados.medicao.plausivel);
    document.head.appendChild(s);
  }
})();
