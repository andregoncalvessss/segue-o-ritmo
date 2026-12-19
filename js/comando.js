/*
 * comando.js — Página do comando no telemóvel (comando.html), estilo "consola":
 * telemóvel deitado, joystick à esquerda, botões redondos grandes à direita.
 *
 * O JOGO decide o que o comando mostra, com mensagens { tipo: 'layout', ... }:
 *   'conduzir'  menu com o carro: joystick + ENTRAR (a) + BUZINA (b)
 *   'rua'       mini jogo Rua Maluca: ◀ ▶ (coluna) + ▲ (avançar)
 *   'lista'     botões com texto, ex.: pausa/fim → { opcoes: [{ id, texto, cor }] }
 *
 * Mensagens enviadas ao PC:
 *   { tipo: 'comando', x, y, a, b }   20× por segundo (joystick −1..1, y > 0 = para cima;
 *                                     a/b = botões carregados)
 *   { tipo: 'botao', botao }          no momento em que se carrega num botão
 *                                     ('a' | 'b' | 'esq' | 'dir' | 'cima' | 'pausa' | id da lista)
 *   { tipo: 'pong', t }               resposta ao 'ping' (mede o atraso)
 * Mensagens recebidas: 'layout', 'ping', 'vibrar' { ms }.
 *
 * No computador (para testar): setas = joystick (ou ◀ ▶ ▲ na rua), Enter = a, Espaço = b.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const C = SOR.config.COMANDO;
  const params = new URLSearchParams(location.search);

  let ligacao = null;
  let layoutAtual = 'conduzir';
  const joy = { x: 0, y: 0 };            // joystick tátil
  const carregados = { a: false, b: false };
  const teclas = {};

  /* ======================= 1) Ligar ======================= */
  const campo = $('codigo');
  if (params.get('codigo')) campo.value = params.get('codigo').replace(/\D/g, '').slice(0, 4);

  $('btn-ligar').addEventListener('click', () => {
    const codigo = campo.value.replace(/\D/g, '');
    if (codigo.length !== 4) { $('estado-ligar').textContent = 'O código tem 4 números.'; return; }
    ecraInteiroDeitado();
    ligar(codigo);
  });

  function ligar(codigo) {
    $('ecra-ligar').classList.add('escondido');
    $('ecra-comando').classList.remove('escondido');
    document.body.classList.add('no-comando');
    $('titulo-layout').textContent = `A ligar ao jogo ${codigo}…`;
    manterEcraLigado();

    ligacao = SOR.ligacao.ligarAoJogo(codigo, {
      aoLigar() {
        $('estado-ligacao').classList.add('ligado');
        $('titulo-layout').textContent = `Jogo ${codigo}`;
        vibrar(80);
      },
      aoMensagem(msg) {
        if (msg.tipo === 'ping') ligacao.enviar({ tipo: 'pong', t: msg.t });
        else if (msg.tipo === 'vibrar') vibrar(msg.ms || 60);
        else if (msg.tipo === 'layout') mostrarLayout(msg);
      },
      aoDesligar() { voltarAoInicio('O jogo desligou-se. Liga outra vez.'); },
      aoErro(texto) { voltarAoInicio(texto); },
    });
  }

  function voltarAoInicio(texto) {
    if (ligacao) ligacao.fechar();
    ligacao = null;
    $('estado-ligacao').classList.remove('ligado');
    $('ecra-comando').classList.add('escondido');
    $('ecra-ligar').classList.remove('escondido');
    document.body.classList.remove('no-comando');
    $('estado-ligar').textContent = texto;
  }

  /* ======================= 2) Layouts ======================= */
  function mostrarLayout(msg) {
    layoutAtual = msg.layout;
    if (msg.titulo) $('titulo-layout').textContent = msg.titulo;
    for (const id of ['conduzir', 'rua', 'lista']) $('layout-' + id).classList.toggle('escondido', id !== msg.layout);
    if (msg.layout === 'lista') {
      const lista = $('layout-lista');
      lista.innerHTML = '';
      for (const o of msg.opcoes || []) {
        const b = document.createElement('button');
        b.className = `pilula grande ${o.cor || 'verde'}`;
        b.textContent = o.texto;
        b.dataset.botao = o.id;
        lista.appendChild(b);
        ligarBotao(b);
      }
    }
    soltarTudo();
    vibrar(25);
  }

  /* ======================= 3) Joystick (flutuante) =======================
   * Toca em qualquer sítio da metade esquerda: o joystick aparece aí e a manete
   * segue o dedo (até RAIO px do centro). x/y vão de −1 a 1; y positivo = para cima. */
  const RAIO = 60;
  const zona = $('zona-joystick');
  let dedoJoy = null;
  let centro = null;

  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dedoJoy = e.pointerId;
    try { zona.setPointerCapture(e.pointerId); } catch (erro) { /* o dedo continua a contar na mesma */ }
    const r = zona.getBoundingClientRect();
    centro = { x: e.clientX, y: e.clientY };
    $('joystick').style.left = `${e.clientX - r.left}px`;
    $('joystick').style.top = `${e.clientY - r.top}px`;
    $('joystick').classList.add('ativo');
    moverManete(e);
  });
  zona.addEventListener('pointermove', (e) => { if (e.pointerId === dedoJoy) moverManete(e); });
  ['pointerup', 'pointercancel'].forEach((ev) => zona.addEventListener(ev, (e) => {
    if (e.pointerId !== dedoJoy) return;
    dedoJoy = null;
    joy.x = joy.y = 0;
    $('manete').style.transform = 'translate(-50%, -50%)';
    $('joystick').classList.remove('ativo');
  }));

  function moverManete(e) {
    let dx = e.clientX - centro.x, dy = e.clientY - centro.y;
    const d = Math.hypot(dx, dy);
    if (d > RAIO) { dx *= RAIO / d; dy *= RAIO / d; }
    joy.x = dx / RAIO;
    joy.y = -dy / RAIO;
    if (Math.hypot(joy.x, joy.y) < C.ZONA_MORTA) joy.x = joy.y = 0;
    $('manete').style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  /* ======================= 4) Botões ======================= */
  function ligarBotao(b) {
    const id = b.dataset.botao;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('carregado');
      if (id in carregados) carregados[id] = true;
      enviarBotao(id);
    });
    const soltar = () => { b.classList.remove('carregado'); if (id in carregados) carregados[id] = false; };
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, soltar));
  }
  document.querySelectorAll('[data-botao]').forEach(ligarBotao);
  $('btn-pausa').addEventListener('click', () => enviarBotao('pausa'));

  function enviarBotao(id) {
    if (ligacao) ligacao.enviar({ tipo: 'botao', botao: id });
    vibrar(20);
  }

  function soltarTudo() {
    carregados.a = carregados.b = false;
    joy.x = joy.y = 0;
    document.querySelectorAll('.carregado').forEach((b) => b.classList.remove('carregado'));
  }

  /* ======================= 5) Teclado (testar no computador) ======================= */
  document.addEventListener('keydown', (e) => {
    if (e.target === campo || e.repeat) return;
    teclas[e.key] = true;
    if (layoutAtual === 'rua') {
      const mapa = { ArrowLeft: 'esq', ArrowRight: 'dir', ArrowUp: 'cima' };
      if (mapa[e.key]) enviarBotao(mapa[e.key]);
    }
    if (e.key === 'Enter') enviarBotao('a');
    if (e.key === ' ') enviarBotao('b');
  });
  document.addEventListener('keyup', (e) => { teclas[e.key] = false; });

  /* ======================= Envio periódico ======================= */
  setInterval(() => {
    if (!ligacao || layoutAtual !== 'conduzir') return;
    let x = joy.x, y = joy.y;
    if (teclas.ArrowLeft) x = -1;
    if (teclas.ArrowRight) x = 1;
    if (teclas.ArrowUp) y = 1;
    if (teclas.ArrowDown) y = -1;
    ligacao.enviar({
      tipo: 'comando', x, y,
      a: carregados.a || !!teclas.Enter,
      b: carregados.b || !!teclas[' '],
    });
  }, 1000 / C.ENVIOS_POR_SEG);

  /* ======================= Utilitários ======================= */
  function vibrar(ms) { if (navigator.vibrate) navigator.vibrate(ms); } // (o iPhone ignora)

  async function manterEcraLigado() {
    // Evita que o ecrã se desligue enquanto se joga
    try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch (e) { /* sem problema */ }
  }

  async function ecraInteiroDeitado() {
    // Android: ecrã inteiro + fixar na horizontal. (O iPhone não deixa: aparece o aviso para rodar.)
    try {
      if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (e) { /* não suportado: o aviso "roda o telemóvel" trata disso */ }
  }
})();
