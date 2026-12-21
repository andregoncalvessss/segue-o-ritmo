/*
 * comando.js — Página do comando no telemóvel (comando.html), estilo "consola":
 * telemóvel deitado, joystick à esquerda, botões redondos grandes à direita.
 *
 * O JOGO decide o que o comando mostra, com mensagens { tipo: 'layout', ... }:
 *   'conduzir'  menu com o carro: joystick + ENTRAR (a) + BUZINA (b)
 *   'rua'       mini jogo Rua Maluca: ◀ ▶ (coluna) + ▲ (avançar)
 *   'lista'     botões com texto, ex.: pausa/fim → { opcoes: [{ id, texto, cor }] }
 *
 * Modo INCLINAR (botão no topo): em vez do joystick, conduz-se inclinando o telemóvel
 * (inclinacao.js). No mapa a inclinação faz de joystick; na Rua Maluca, inclinar para
 * um lado muda de coluna (e é preciso voltar ao meio antes de mudar outra vez).
 * Tocar no nível de bolha põe a posição atual como "parado".
 *
 * Mensagens enviadas ao PC:
 *   { tipo: 'comando', x, y, a, b }   20× por segundo (joystick −1..1, y > 0 = para cima;
 *                                     a/b = botões carregados)
 *   { tipo: 'inclinar', ativo }       o modo INCLINAR foi ligado/desligado (texto de ajuda no PC)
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
  const PREF_INCLINAR = 'segueoritmo2-inclinar';
  let inclinar = false;                  // modo INCLINAR ligado
  let colunaArmada = true;               // Rua Maluca: pode mudar de coluna pela inclinação

  /* ======================= 1) Ligar ======================= */
  const campo = $('codigo');
  if (params.get('codigo')) campo.value = params.get('codigo').replace(/\D/g, '').slice(0, 4);

  $('btn-ligar').addEventListener('click', () => {
    const codigo = campo.value.replace(/\D/g, '');
    if (codigo.length !== 4) { $('estado-ligar').textContent = 'O código tem 4 números.'; return; }
    ecraInteiroDeitado();
    ligar(codigo);
    // Se da última vez se jogou a inclinar, volta a ligar (este toque permite pedir os sensores)
    let pref = false;
    try { pref = localStorage.getItem(PREF_INCLINAR) === 'sim'; } catch (e) { /* sem localStorage */ }
    if (pref) definirInclinar(true);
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
        if (inclinar) ligacao.enviar({ tipo: 'inclinar', ativo: true });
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
    for (const id of ['conduzir', 'rua', 'lista', 'bracos']) $('layout-' + id).classList.toggle('escondido', id !== msg.layout);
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
    if (inclinar) { // no modo INCLINAR, tocar aqui põe a posição atual como "parado"
      SOR.inclinacao.porAZero();
      vibrar(40);
      avisar('Posição "parado" guardada');
      return;
    }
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

  /* ======================= 3b) Modo INCLINAR ======================= */
  const RAIO_BOLHA = 62; // px: até onde a bolha anda dentro do nível
  async function definirInclinar(valor) {
    if (valor) {
      $('btn-inclinar').disabled = true;
      const r = await SOR.inclinacao.ligar();
      $('btn-inclinar').disabled = false;
      if (!r.ok) { avisar(r.erro, 4000); valor = false; }
    } else {
      SOR.inclinacao.desligar();
    }
    inclinar = valor;
    try { localStorage.setItem(PREF_INCLINAR, valor ? 'sim' : 'nao'); } catch (e) { /* sem localStorage */ }
    document.body.classList.toggle('inclinar', valor);
    $('btn-inclinar').setAttribute('aria-pressed', String(valor));
    $('btn-inclinar').textContent = valor ? 'INCLINAR ✔' : 'INCLINAR';
    $('nivel').classList.toggle('escondido', !valor);
    $('joystick').classList.toggle('escondido', valor);
    $('legenda-rua').classList.toggle('escondido', !valor);
    $('legenda-conduzir').textContent = valor
      ? 'Inclina o telemóvel para conduzir · toca aqui para pôr a zero'
      : 'Arrasta para conduzir';
    joy.x = joy.y = 0;
    colunaArmada = true;
    if (ligacao) ligacao.enviar({ tipo: 'inclinar', ativo: valor });
    if (valor) avisar('Segura o telemóvel como gostas: esta posição é o "parado"');
  }
  $('btn-inclinar').addEventListener('click', () => definirInclinar(!inclinar));

  SOR.inclinacao.aoMudar = (x, y) => {
    $('bolha').style.transform = `translate(calc(-50% + ${x * RAIO_BOLHA}px), calc(-50% + ${-y * RAIO_BOLHA}px))`;
    $('nivel').classList.toggle('a-mexer', x !== 0 || y !== 0);
    if (layoutAtual !== 'rua' || !ligacao) return;
    // Rua Maluca: inclinar para um lado = um passo de coluna; voltar ao meio para o próximo
    const C = SOR.config.COMANDO.INCLINACAO;
    if (Math.abs(x) < C.REARMAR) colunaArmada = true;
    if (colunaArmada && Math.abs(x) > C.LIMIAR_COLUNA) {
      colunaArmada = false;
      const id = x > 0 ? 'dir' : 'esq';
      enviarBotao(id);
      const b = document.querySelector(`#layout-rua [data-botao="${id}"]`);
      if (b) { b.classList.add('carregado'); setTimeout(() => b.classList.remove('carregado'), 180); }
    }
  };

  /** Mensagem curta no topo (em vez do título, durante uns segundos). */
  let temporizadorAviso = null;
  function avisar(texto, ms = 2500) {
    const el = $('aviso-topo');
    el.textContent = texto;
    el.classList.add('visivel');
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => el.classList.remove('visivel'), ms);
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

  /* ======================= Braços (Muro / Chuva só com o telemóvel) =======================
   * Cada metade do ecrã é um braço. Pensado para jogar SEM OLHAR (ex.: cardboard):
   *  - o centro do "joystick" é onde o polegar toca (não é preciso acertar num sítio);
   *  - arrastar para cima = braço no ar; para fora = braço de lado; largar = braço em baixo;
   *  - vibra ao entrar numa zona nova (baixo · lado · cima): sente-se a posição na mão.
   * Teclado (para testar no PC): Q/W/E = braço esquerdo em baixo/lado/cima; I/O/P = direito. */
  const bracos = { esq: { x: 0, y: 0 }, dir: { x: 0, y: 0 } };
  const zonaBraco = { esq: 'baixo', dir: 'baixo' };
  const RAIO_BRACO = 70;
  function zonaDe(v) {
    if (Math.hypot(v.x, v.y) < 0.3) return 'baixo';
    if (v.y > 0.55) return 'cima';
    if (v.y < -0.55) return 'baixo';
    return 'lado';
  }
  document.querySelectorAll('.zona-braco').forEach((zonaEl) => {
    const lado = zonaEl.dataset.lado;
    const anel = zonaEl.querySelector('.braco-anel'), manete = zonaEl.querySelector('.braco-manete');
    let dedo = null, centroB = null;
    const mover = (e) => {
      let dx = e.clientX - centroB.x, dy = e.clientY - centroB.y;
      const d = Math.hypot(dx, dy);
      if (d > RAIO_BRACO) { dx *= RAIO_BRACO / d; dy *= RAIO_BRACO / d; }
      bracos[lado] = { x: dx / RAIO_BRACO, y: -dy / RAIO_BRACO };
      manete.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const z = zonaDe(bracos[lado]);
      if (z !== zonaBraco[lado]) {
        zonaBraco[lado] = z;
        vibrar(z === 'cima' ? [25, 30, 25] : z === 'lado' ? 25 : 12); // cima: duas pancadinhas; lado: uma
        zonaEl.dataset.zona = z;
      }
    };
    zonaEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dedo = e.pointerId;
      try { zonaEl.setPointerCapture(e.pointerId); } catch (erro) { /* continua */ }
      centroB = { x: e.clientX, y: e.clientY };
      const r = zonaEl.getBoundingClientRect();
      anel.style.left = `${e.clientX - r.left}px`;
      anel.style.top = `${e.clientY - r.top}px`;
      zonaEl.classList.add('ativo');
      mover(e);
    });
    zonaEl.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) mover(e); });
    ['pointerup', 'pointercancel'].forEach((ev) => zonaEl.addEventListener(ev, (e) => {
      if (e.pointerId !== dedo) return;
      dedo = null;
      bracos[lado] = { x: 0, y: 0 };
      zonaBraco[lado] = 'baixo';
      zonaEl.dataset.zona = 'baixo';
      zonaEl.classList.remove('ativo');
      manete.style.transform = 'translate(-50%, -50%)';
    }));
  });
  const TECLAS_BRACO = { q: ['esq', 0, 0], w: ['esq', -1, 0], e: ['esq', 0, 1], i: ['dir', 0, 0], o: ['dir', 1, 0], p: ['dir', 0, 1] };
  document.addEventListener('keydown', (e) => {
    const k = TECLAS_BRACO[e.key && e.key.toLowerCase()];
    if (k && layoutAtual === 'bracos') bracos[k[0]] = { x: k[1], y: k[2] };
  });

  /* ======================= Envio periódico ======================= */
  setInterval(() => {
    if (ligacao && layoutAtual === 'bracos') ligacao.enviar({ tipo: 'bracos', esq: bracos.esq, dir: bracos.dir });
  }, 1000 / C.ENVIOS_POR_SEG);
  setInterval(() => {
    if (!ligacao || layoutAtual !== 'conduzir') return;
    let x = inclinar ? SOR.inclinacao.x : joy.x;
    let y = inclinar ? SOR.inclinacao.y : joy.y;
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
