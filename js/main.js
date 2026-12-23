(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Menu no celular */
  var botaoMenu = $('.botao-menu');
  var navegacao = $('#navegacao');

  function abrirMenu(abrir) {
    botaoMenu.setAttribute('aria-expanded', String(abrir));
    botaoMenu.textContent = abrir ? 'Fechar' : 'Menu';
    navegacao.classList.toggle('aberta', abrir);
  }
  botaoMenu.addEventListener('click', function () {
    abrirMenu(botaoMenu.getAttribute('aria-expanded') !== 'true');
  });
  navegacao.addEventListener('click', function (e) {
    if (e.target.closest('a')) abrirMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && botaoMenu.getAttribute('aria-expanded') === 'true') {
      abrirMenu(false);
      botaoMenu.focus();
    }
  });

  /* Linha de maré: passa pelo centro de cada etapa e se enche com a rolagem */
  var percurso = $('.percurso');
  var svg = $('.mare');
  var guia = $('.mare-guia');
  var agua = $('.mare-agua');
  var comprimento = 0;

  function desenharMare() {
    var base = percurso.getBoundingClientRect();
    var estreito = window.matchMedia('(max-width: 860px)').matches;
    var pontos = Array.prototype.map.call(percurso.querySelectorAll('.no'), function (no) {
      var r = no.getBoundingClientRect();
      return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
    });
    var inicio = { x: estreito ? pontos[0].x : base.width / 2, y: 0 };
    var fim = { x: estreito ? pontos[0].x : base.width / 2, y: base.height };
    var todos = [inicio].concat(pontos, [fim]);
    var d = 'M' + inicio.x + ' ' + inicio.y;

    for (var i = 1; i < todos.length; i++) {
      var a = todos[i - 1];
      var b = todos[i];
      var h = b.y - a.y;
      var onda = (i % 2 ? 1 : -1) * (estreito ? 14 : 60);
      d += ' C' + (a.x + onda) + ' ' + (a.y + h * 0.5) + ' ' +
           (b.x + onda) + ' ' + (b.y - h * 0.5) + ' ' + b.x + ' ' + b.y;
    }

    svg.setAttribute('viewBox', '0 0 ' + base.width + ' ' + base.height);
    guia.setAttribute('d', d);
    agua.setAttribute('d', d);
    comprimento = agua.getTotalLength();
    agua.style.strokeDasharray = comprimento;
    encherMare();
  }

  function encherMare() {
    if (menosMovimento.matches) {
      agua.style.strokeDashoffset = 0;
      return;
    }
    var r = percurso.getBoundingClientRect();
    var avanco = Math.min(1, Math.max(0, (window.innerHeight * 0.7 - r.top) / r.height));
    agua.style.strokeDashoffset = comprimento * (1 - avanco);
  }

  var quadroPendente = false;
  window.addEventListener('scroll', function () {
    if (quadroPendente) return;
    quadroPendente = true;
    requestAnimationFrame(function () {
      quadroPendente = false;
      encherMare();
    });
  }, { passive: true });

  if ('ResizeObserver' in window) {
    new ResizeObserver(desenharMare).observe(percurso);
  } else {
    window.addEventListener('resize', desenharMare);
    desenharMare();
  }
  menosMovimento.addEventListener('change', encherMare);

  /* Reserva (demonstração: nada é enviado nem armazenado) */
  var form = $('#form-reserva');
  var confirmacao = $('#confirmacao');
  var resumo = $('#resumo-erros');
  var campoData = $('#data');
  var campoHorario = $('#horario');
  var campos = ['data', 'horario', 'pessoas', 'nome', 'contato'].map(function (id) { return $('#' + id); });
  var tentouEnviar = false;

  var JANTAR = ['19:00', '19:30', '20:00', '20:30', '21:00'];
  var ALMOCO = ['12:30', '13:00', '13:30', '14:00'];

  function doisDigitos(n) { return String(n).padStart(2, '0'); }

  function hojeISO() {
    var d = new Date();
    return d.getFullYear() + '-' + doisDigitos(d.getMonth() + 1) + '-' + doisDigitos(d.getDate());
  }

  function diaDaSemana(iso) {
    var p = iso.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).getDay();
  }

  function horariosDisponiveis(iso) {
    var lista = diaDaSemana(iso) === 0 ? ALMOCO : JANTAR;
    if (iso !== hojeISO()) return lista;
    var agora = new Date();
    var hora = doisDigitos(agora.getHours()) + ':' + doisDigitos(agora.getMinutes());
    return lista.filter(function (h) { return h > hora; });
  }

  function erroDaData(iso) {
    if (!iso) return 'Informe uma data.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Informe uma data válida.';
    if (iso < hojeISO()) return 'Essa data já passou. Escolha de hoje em diante.';
    if (diaDaSemana(iso) === 1) return 'Fechamos às segundas. Escolha outro dia.';
    if (!horariosDisponiveis(iso).length) return 'Os horários de hoje já passaram. Escolha outro dia.';
    return '';
  }

  function atualizarHorarios() {
    var iso = campoData.value;
    var anterior = campoHorario.value;
    var valida = !erroDaData(iso);
    var lista = valida ? horariosDisponiveis(iso) : [];
    campoHorario.length = 0;
    campoHorario.add(new Option(valida ? 'Escolha' : 'Escolha uma data válida primeiro', ''));
    lista.forEach(function (h) { campoHorario.add(new Option(h.replace(':', 'h'), h)); });
    if (lista.indexOf(anterior) !== -1) campoHorario.value = anterior;
  }

  function contatoValido(v) {
    if (v.indexOf('@') !== -1) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    var digitos = v.replace(/\D/g, '');
    return /^[\d\s()+.-]+$/.test(v) && digitos.length >= 10 && digitos.length <= 13;
  }

  function mensagemDe(campo) {
    var v = campo.value.trim();
    switch (campo.id) {
      case 'data':
        if (campo.validity.badInput) return 'Informe uma data válida.';
        return erroDaData(v);
      case 'horario': return v ? '' : 'Escolha um horário.';
      case 'pessoas': return v ? '' : 'Escolha o número de pessoas, de 1 a 8.';
      case 'nome': return v.length >= 2 ? '' : 'Informe seu nome.';
      default: return contatoValido(v) ? '' : 'Informe um e-mail ou um telefone com DDD.';
    }
  }

  function validar(campo) {
    var msg = mensagemDe(campo);
    campo.setAttribute('aria-invalid', String(!!msg));
    $('#erro-' + campo.id).textContent = msg;
    return msg;
  }

  function montarResumo() {
    var lista = resumo.querySelector('ul');
    lista.textContent = '';
    campos.forEach(function (campo) {
      var msg = $('#erro-' + campo.id).textContent;
      if (!msg) return;
      var item = document.createElement('li');
      var link = document.createElement('a');
      link.href = '#' + campo.id;
      link.textContent = msg;
      link.addEventListener('click', function (e) {
        e.preventDefault();
        campo.focus();
      });
      item.appendChild(link);
      lista.appendChild(item);
    });
    resumo.hidden = !lista.children.length;
  }

  campoData.min = hojeISO();
  campoData.addEventListener('change', atualizarHorarios);

  campos.forEach(function (campo) {
    campo.addEventListener('change', function () {
      if (!tentouEnviar && campo !== campoData) return;
      validar(campo);
      if (tentouEnviar) montarResumo();
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    tentouEnviar = true;
    var escolhido = campoHorario.value;
    atualizarHorarios();
    if (escolhido !== campoHorario.value) campoHorario.value = '';

    var erros = campos.map(validar).filter(Boolean);
    montarResumo();
    if (erros.length) {
      resumo.focus();
      return;
    }

    var p = campoData.value.split('-');
    var pessoas = Number($('#pessoas').value);
    var restricoes = $('#restricoes').value.trim();
    $('#confirmacao-texto').textContent =
      $('#nome').value.trim() + ', simulamos uma mesa para ' + pessoas +
      (pessoas === 1 ? ' pessoa' : ' pessoas') + ' em ' + p[2] + '/' + p[1] + '/' + p[0] +
      ', às ' + campoHorario.value.replace(':', 'h') + '.' +
      (restricoes ? ' Restrições anotadas: ' + restricoes : '');
    form.reset();
    reiniciar();
    form.hidden = true;
    confirmacao.hidden = false;
    confirmacao.focus();
  });

  function reiniciar() {
    tentouEnviar = false;
    resumo.hidden = true;
    campos.forEach(function (campo) {
      campo.removeAttribute('aria-invalid');
      $('#erro-' + campo.id).textContent = '';
    });
    atualizarHorarios();
  }

  $('#nova-reserva').addEventListener('click', function () {
    $('#confirmacao-texto').textContent = '';
    confirmacao.hidden = true;
    form.hidden = false;
    campoData.min = hojeISO();
    campoData.focus();
  });

  form.querySelector('[type="submit"]').disabled = false;
})();
