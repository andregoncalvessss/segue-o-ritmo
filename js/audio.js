/*
 * audio.js — Som do jogo, com a Web Audio API do browser (sem bibliotecas).
 *
 *  - Efeitos: ficheiros da v1 (clique, acerto, erro, pontuação) e sons gerados
 *    na hora (passo, buzina, sino do comboio, splash, contagem, parede…).
 *  - Música:
 *      'menu'  = somdefundo.mp3 da v1, em ciclo (mapa, menus, Rua Maluca e Segue o Ritmo);
 *      ritmo   = batida gerada em tempo real (bateria, baixo, acordes) a um BPM
 *                escolhido. É usada no Muro Maluco: as paredes chegam NA batida,
 *                e a dificuldade muda o andamento (BPM) da música.
 *  - Autoplay: o browser só deixa tocar som depois de um clique ou de uma tecla
 *    na página. O primeiro clique/tecla em qualquer sítio liga o som; até lá o
 *    botão do som (canto superior direito) pisca. O jogo funciona igual sem som.
 *  - Ligar/desligar: botão do canto, botão SOM na pausa ou tecla M. A escolha
 *    fica guardada no browser (localStorage).
 *
 * Uso pelos outros módulos (sem dependerem deste ficheiro):
 *   document.dispatchEvent(new CustomEvent('sor-som', { detail: { nome: 'passo' } }))
 * ou diretamente:  SOR.audio.tocar('passo')
 */
SOR.audio = (function () {
  const cfg = () => SOR.config.SOM;
  const CHAVE = 'segueoritmo2-som';

  let ctx = null, mestre = null, busMusica = null, busEfeitos = null, ruido = null;
  let ligado = true;
  try { ligado = localStorage.getItem(CHAVE) !== 'desligado'; } catch (e) { /* sem localStorage */ }

  const buffers = {};       // nome → AudioBuffer (ficheiros)
  let musicaPedida = null;  // 'menu' | null
  let fonteMenu = null, ganhoMenu = null, inicioMenu = 0;
  let abafada = false;      // pausa: a música baixa
  let ritmo = null;         // { bpm, t0, passo, desvio, relogio }

  /* ======================= Contexto e desbloqueio ======================= */
  function criar() {
    if (ctx) return true;
    const Classe = window.AudioContext || window.webkitAudioContext;
    if (!Classe) return false;
    ctx = new Classe();
    mestre = ctx.createGain();
    mestre.gain.value = ligado ? cfg().VOLUME_GERAL : 0;
    mestre.connect(limitador());
    busMusica = ctx.createGain(); busMusica.connect(mestre);
    busEfeitos = ctx.createGain(); busEfeitos.gain.value = cfg().VOLUME_EFEITOS; busEfeitos.connect(mestre);
    // 1 s de ruído branco, para pratos, tarola, splash e "vento"
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ctx.onstatechange = () => { atualizarBotao(); aplicarMusica(); };
    carregarFicheiros();
    return true;
  }

  /** Muitos sons ao mesmo tempo podem passar do máximo: os picos arredondam-se em vez de estalarem. */
  function limitador() {
    const entrada = ctx.createGain(), limite = ctx.createWaveShaper(), curva = new Float32Array(2049);
    entrada.gain.value = 0.5; // a curva vai de −2 a 2: até 0,7 não mexe em nada
    for (let i = 0; i < curva.length; i++) {
      const x = (i / 1024 - 1) * 2, a = Math.abs(x);
      curva[i] = a < 0.7 ? x : Math.sign(x) * (0.7 + 0.29 * Math.tanh((a - 0.7) / 0.29));
    }
    limite.curve = curva;
    entrada.connect(limite); limite.connect(ctx.destination);
    return entrada;
  }

  async function carregarFicheiros() {
    for (const [nome, ficheiro] of Object.entries(cfg().FICHEIROS)) {
      try {
        const resposta = await fetch(ficheiro);
        const dados = await resposta.arrayBuffer();
        buffers[nome] = await new Promise((ok, falha) => ctx.decodeAudioData(dados, ok, falha));
        if (nome === 'musicaMenu') aplicarMusica();
      } catch (erro) {
        console.warn('Som não carregado:', ficheiro, erro);
      }
    }
  }

  const aTocar = () => !!ctx && ctx.state === 'running';

  /** Página escondida (acordado.js): cala tudo; ao voltar, continua de onde estava. */
  function adormecer(sim) {
    if (!ctx) return;
    (sim ? ctx.suspend() : ctx.resume()).catch(() => {});
  }

  /** Chamado no primeiro clique/tecla (e no botão do som). */
  function desbloquear() {
    if (!criar()) return;
    if (ctx.state === 'suspended') ctx.resume().then(() => { atualizarBotao(); aplicarMusica(); }).catch(() => {});
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
    document.addEventListener(ev, desbloquear, { capture: true, passive: true }));

  /* ======================= Ligar / desligar ======================= */
  function definirLigado(valor) {
    ligado = !!valor;
    try { localStorage.setItem(CHAVE, ligado ? 'ligado' : 'desligado'); } catch (e) { /* sem localStorage */ }
    if (mestre) mestre.gain.setTargetAtTime(ligado ? cfg().VOLUME_GERAL : 0, ctx.currentTime, 0.05);
    atualizarBotao();
    document.dispatchEvent(new CustomEvent('sor-som-mudou', { detail: { ligado } }));
  }

  function atualizarBotao() {
    const b = document.getElementById('btn-som');
    if (!b) return;
    const bloqueado = !aTocar();
    b.classList.toggle('desligado', !ligado);
    b.classList.toggle('bloqueado', ligado && bloqueado);
    const texto = !ligado ? 'Ligar o som (M)' : bloqueado ? 'Clica para ligar o som' : 'Desligar o som (M)';
    b.title = texto;
    b.setAttribute('aria-label', texto);
  }

  /* ======================= Música do menu (ficheiro em ciclo) ======================= */
  function aplicarMusica() {
    if (!ctx) return;
    const querMenu = musicaPedida === 'menu' && aTocar() && buffers.musicaMenu;
    if (querMenu && !fonteMenu) {
      ganhoMenu = ctx.createGain();
      ganhoMenu.gain.value = 0;
      ganhoMenu.connect(busMusica);
      fonteMenu = ctx.createBufferSource();
      fonteMenu.buffer = buffers.musicaMenu;
      fonteMenu.loop = true;
      fonteMenu.connect(ganhoMenu);
      fonteMenu.start();
      inicioMenu = ctx.currentTime;
    }
    if (!querMenu && fonteMenu) {
      const f = fonteMenu, g = ganhoMenu;
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      setTimeout(() => { try { f.stop(); } catch (e) { /* já parou */ } g.disconnect(); }, 800);
      fonteMenu = ganhoMenu = null;
    }
    if (ganhoMenu) {
      const alvo = cfg().VOLUME_MUSICA_MENU * (abafada ? 0.35 : 1);
      ganhoMenu.gain.setTargetAtTime(alvo, ctx.currentTime, 0.25);
    }
  }

  /** 'menu' ou null. (O ritmo do Muro Maluco é à parte: iniciarRitmo/pararRitmo.) */
  function musica(nome) {
    musicaPedida = nome;
    criar();
    aplicarMusica();
  }

  /** Em que batida vai a música do menu, para as luzes piscarem com ela (null = não está a tocar). */
  function batidaMenu() {
    if (!fonteMenu || !aTocar()) return null;
    const { bpm, primeira } = cfg().MUSICA_MENU;
    return ((((ctx.currentTime - inicioMenu) % buffers.musicaMenu.duration) - primeira) * bpm) / 60;
  }

  function abafar(valor) {
    abafada = !!valor;
    aplicarMusica();
  }

  /* ======================= Instrumentos (sons gerados) ======================= */
  function envelope(no, t, ataque, duracao, pico) {
    no.gain.setValueAtTime(0.0001, t);
    no.gain.exponentialRampToValueAtTime(pico, t + ataque);
    no.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
  }

  function tom({ t, freq, freqFim, tipo = 'sine', duracao = 0.15, ataque = 0.005, volume = 0.3, destino, filtro }) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, t);
    if (freqFim) o.frequency.exponentialRampToValueAtTime(freqFim, t + duracao);
    envelope(g, t, ataque, duracao, volume);
    let saida = o;
    if (filtro) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filtro;
      o.connect(f); saida = f;
    }
    saida.connect(g);
    g.connect(destino || busEfeitos);
    o.start(t);
    o.stop(t + duracao + 0.05);
  }

  /** Saída de um efeito que se ouve de um lado: -1 = esquerda, 0 = ao meio, 1 = direita. */
  function deLado(x) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, x));
    p.connect(busEfeitos);
    return p;
  }

  function chiado({ t, duracao = 0.1, ataque = 0.003, volume = 0.2, tipo = 'highpass', freq = 6000, freqFim, q = 0.8, destino }) {
    const s = ctx.createBufferSource();
    s.buffer = ruido;
    const f = ctx.createBiquadFilter();
    f.type = tipo; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqFim) f.frequency.exponentialRampToValueAtTime(freqFim, t + duracao);
    const g = ctx.createGain();
    envelope(g, t, ataque, duracao, volume);
    s.connect(f); f.connect(g); g.connect(destino || busEfeitos);
    s.start(t, Math.random() * 0.5);
    s.stop(t + duracao + 0.05);
  }

  function ficheiro(nome, volume = 1) {
    if (!buffers[nome]) return;
    const s = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = volume;
    s.buffer = buffers[nome];
    s.connect(g); g.connect(busEfeitos);
    s.start();
  }

  /** Palmas: centenas de estalidos curtos ao acaso, que começam depressa e vão rareando. */
  function palmas(t, volume, duracao, pessoas) {
    const taxa = ctx.sampleRate, b = ctx.createBuffer(1, Math.round(taxa * duracao), taxa), d = b.getChannelData(0);
    for (let k = 0; k < pessoas; k++) {
      const quando = duracao * (0.02 + 0.93 * Math.random() ** 1.5), inicio = Math.floor(quando * taxa), n = Math.floor(taxa * 0.022);
      const forca = (0.3 + 0.7 * Math.random()) * (1 - quando / duracao) ** 0.6, tom = 900 + Math.random() * 1300;
      for (let i = 0; i < n && inicio + i < d.length; i++) {
        const s = i / taxa;
        d[inicio + i] += forca * Math.exp(-s * 260) * ((Math.random() * 2 - 1) * 0.75 + Math.sin(2 * Math.PI * tom * s) * 0.45);
      }
    }
    const fonte = ctx.createBufferSource(), g = ctx.createGain();
    fonte.buffer = b;
    g.gain.value = volume;
    fonte.connect(g); g.connect(busEfeitos);
    fonte.start(t);
  }
  /** Muitas vozes ao mesmo tempo a dizer uma vogal, a subir ou a descer de tom. */
  function coro(t, { de, ate, duracao, volume, vogal }) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + duracao * 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t + duracao);
    g.connect(busEfeitos);
    const filtros = vogal.map((f) => { const x = ctx.createBiquadFilter(); x.type = 'bandpass'; x.frequency.value = f; x.Q.value = 4.5; x.connect(g); return x; });
    for (let i = 0; i < 9; i++) {
      const o = ctx.createOscillator(), f = 0.72 + 0.62 * Math.random(), atraso = Math.random() * 0.09;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(de * f, t + atraso);
      o.frequency.linearRampToValueAtTime(ate * f, t + duracao);
      for (const x of filtros) o.connect(x);
      o.start(t + atraso); o.stop(t + duracao + 0.05);
    }
  }

  /* Efeitos disponíveis em tocar(nome). Os volumes foram medidos, para o que diz se acertaste ou falhaste
   * se ouvir sempre por cima da música e nenhum som do dia a dia (passos, botões) cansar. */
  const EFEITOS = {
    clique: () => ficheiro('clique', 0.8),
    acerto: () => ficheiro('acerto', 0.9),
    erro: () => ficheiro('erro', 0.7),
    resultado: () => ficheiro('resultado', 0.7),
    passo: (t) => tom({ t, freq: 520, freqFim: 820, duracao: 0.08, volume: 0.34, tipo: 'triangle' }),
    bip: (t) => tom({ t, freq: 660, duracao: 0.14, volume: 0.42 }),
    vai: (t) => { tom({ t, freq: 990, duracao: 0.35, volume: 0.36 }); tom({ t, freq: 1485, duracao: 0.35, volume: 0.1 }); },
    buzina: (t) => {
      tom({ t, freq: 440, duracao: 0.16, volume: 0.15, tipo: 'square', filtro: 1800 });
      tom({ t: t + 0.18, freq: 440, duracao: 0.22, volume: 0.15, tipo: 'square', filtro: 1800 });
      tom({ t, freq: 554, duracao: 0.16, volume: 0.1, tipo: 'square', filtro: 1800 });
      tom({ t: t + 0.18, freq: 554, duracao: 0.22, volume: 0.1, tipo: 'square', filtro: 1800 });
    },
    turbo: (t) => { chiado({ t, duracao: 0.55, volume: 0.3, tipo: 'bandpass', freq: 900, q: 0.7 }); tom({ t, freq: 90, freqFim: 330, duracao: 0.45, volume: 0.2, tipo: 'sawtooth', filtro: 1200 }); },
    comboio: (t) => { // sino da passagem de nível: "dlim-dlim"
      for (const d of [0, 0.32, 0.64]) {
        tom({ t: t + d, freq: 1175, duracao: 0.3, volume: 0.14 });
        tom({ t: t + d, freq: 1760, duracao: 0.22, volume: 0.06 });
      }
    },
    splash: (t) => { // o corpo a bater na água, a água a saltar e uns pingos
      tom({ t, freq: 260, freqFim: 70, duracao: 0.22, volume: 0.4 });
      chiado({ t, duracao: 0.7, volume: 0.9, tipo: 'bandpass', freq: 2600, freqFim: 420, q: 0.8 });
      [1250, 1650, 1400].forEach((f, i) => tom({ t: t + 0.34 + i * 0.12, freq: f, freqFim: f * 1.5, duracao: 0.07, volume: 0.08 }));
    },
    gelo: (t) => { chiado({ t, duracao: 0.3, volume: 0.42, tipo: 'bandpass', freq: 2200, freqFim: 600 }); [2093, 2637, 3136, 2794].forEach((f, i) => tom({ t: t + 0.35 + i * 0.07, freq: f, duracao: 0.25, volume: 0.12 })); },
    queimar: (t) => { chiado({ t, duracao: 1.1, volume: 0.36, tipo: 'bandpass', freq: 5200, freqFim: 1400, q: 0.7 }); tom({ t: t + 0.05, freq: 380, freqFim: 1150, duracao: 0.4, volume: 0.18, tipo: 'triangle' }); },
    glup: (t) => [0, 0.28, 0.6].forEach((d, i) => tom({ t: t + d, freq: 170 - i * 25, freqFim: 420 - i * 60, duracao: 0.16, volume: 0.4 })),
    pow: (t) => { tom({ t, freq: 220, freqFim: 60, duracao: 0.25, volume: 0.48, tipo: 'square', filtro: 900 }); chiado({ t, duracao: 0.15, volume: 0.4, tipo: 'lowpass', freq: 1500 }); },
    parede: (t) => chiado({ t, duracao: 0.45, ataque: 0.12, volume: 0.7, tipo: 'bandpass', freq: 400, freqFim: 2400, q: 0.9 }), // passa por ti
    perfeito: (t) => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tom({ t: t + i * 0.06, freq: f, duracao: 0.18, volume: 0.32, tipo: 'triangle' })),
    boa: (t) => [659.25, 783.99].forEach((f, i) => tom({ t: t + i * 0.08, freq: f, duracao: 0.18, volume: 0.34, tipo: 'triangle' })),
    falhou: (t) => { tom({ t, freq: 330, freqFim: 140, duracao: 0.35, volume: 0.42, tipo: 'sawtooth', filtro: 1200 }); chiado({ t, duracao: 0.2, volume: 0.4, tipo: 'lowpass', freq: 900 }); },
    aplausos: (t) => palmas(t, 0.3, 1.1, 90),
    ovacao: (t) => { palmas(t, 0.42, 2.4, 340); coro(t, { de: 330, ate: 400, duracao: 1.5, volume: 0.16, vogal: [760, 1250] }); },
    ohh: (t) => coro(t, { de: 300, ate: 205, duracao: 1.05, volume: 0.24, vogal: [430, 820] }),
    confirmar: (t) => tom({ t, freq: 880, duracao: 0.1, volume: 0.28, tipo: 'triangle' }),
    moeda: (t, n = 0) => { // cada moeda seguida toca uma nota acima
      const f = 987.77 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][n % 10] / 12);
      tom({ t, freq: f, duracao: 0.09, volume: 0.13, tipo: 'square', filtro: 4200 });
      tom({ t: t + 0.07, freq: f * 1.335, duracao: 0.3, volume: 0.13, tipo: 'square', filtro: 4200 });
    },
    entrada: (t, n = 0) => { const f = [523.25, 783.99, 1046.5, 880, 659.25][n % 5]; tom({ t, freq: f, duracao: 0.22, volume: 0.24, tipo: 'triangle' }); tom({ t: t + 0.05, freq: f * 1.5, duracao: 0.2, volume: 0.12, tipo: 'sine' }); }, // Maestro: o músico entrou
    desafina: (t) => { for (const [f, g] of [[247, 150], [233, 139]]) tom({ t, freq: f, freqFim: g, duracao: 0.34, volume: 0.13, tipo: 'sawtooth', filtro: 1300 }); }, // ...ou enganou-se
    remate: (t) => { tom({ t, freq: 190, freqFim: 48, duracao: 0.17, volume: 0.62 }); chiado({ t, duracao: 0.05, volume: 0.3, tipo: 'bandpass', freq: 1100, q: 0.8 }); },
    luva: (t) => { chiado({ t, duracao: 0.075, volume: 0.5, tipo: 'bandpass', freq: 820, q: 0.7 }); tom({ t, freq: 280, freqFim: 120, duracao: 0.1, volume: 0.42, tipo: 'triangle' }); },
    golpe: (t) => chiado({ t, duracao: 0.15, ataque: 0.05, volume: 0.62, tipo: 'bandpass', freq: 1300, freqFim: 3400, q: 1.3 }), // a espada a cortar o ar
    salto: (t) => tom({ t, freq: 280, freqFim: 640, duracao: 0.08, volume: 0.24 }),
    corte: (t, n = 1) => { // cada corte seguido soa um pouco mais agudo
      const f = 392 * 2 ** (Math.min(12, n - 1) / 12);
      chiado({ t, duracao: 0.08, volume: 0.4, tipo: 'bandpass', freq: 4200, freqFim: 1300, q: 0.9 });
      chiado({ t: t + 0.03, duracao: 0.13, volume: 0.42, tipo: 'lowpass', freq: 1300 });
      tom({ t: t + 0.015, freq: f, freqFim: f * 1.5, duracao: 0.12, volume: 0.32, tipo: 'triangle' });
    },
    ploc: (t) => tom({ t, freq: 240, freqFim: 90, duracao: 0.16, volume: 0.3 }),
    nojo: (t) => { tom({ t, freq: 185, freqFim: 66, duracao: 0.45, volume: 0.4, tipo: 'sawtooth', filtro: 720 }); tom({ t: t + 0.08, freq: 131, freqFim: 58, duracao: 0.4, volume: 0.24, tipo: 'square', filtro: 480 }); chiado({ t, duracao: 0.2, volume: 0.35, tipo: 'lowpass', freq: 700 }); },
    sumo: (t) => { // o liquidificador a rodar e o copo a ficar pronto
      for (const f of [108, 113]) tom({ t, freq: f, freqFim: f * 2.3, ataque: 0.05, duracao: 0.5, volume: 0.13, tipo: 'sawtooth', filtro: 1500 });
      [1046.5, 1318.5, 1568].forEach((f, i) => tom({ t: t + 0.44 + i * 0.07, freq: f, duracao: 0.26, volume: 0.2, tipo: 'triangle' }));
    },
    conta: (t, n = 1) => { const f = 118 * 1.19 ** n; tom({ t, freq: f * 1.6, freqFim: f, duracao: 0.24, volume: 0.6 }); chiado({ t, duracao: 0.05, volume: 0.22, tipo: 'bandpass', freq: 900 }); }, // tambor: um, dois, três
    alto: (t) => { for (const f of [220, 311.1, 466.2]) tom({ t, freq: f, freqFim: f * 0.985, duracao: 0.5, volume: 0.13, tipo: 'sawtooth', filtro: 2400 }); tom({ t, freq: 92, freqFim: 46, duracao: 0.3, volume: 0.55 }); chiado({ t, duracao: 0.35, volume: 0.16, tipo: 'highpass', freq: 5200 }); }, // "tcham!"
    coracao: (t, n = 0) => [0, 0.17].forEach((d, i) => tom({ t: t + d, freq: 74 - i * 8, freqFim: 40, duracao: 0.13, volume: (i ? 0.4 : 0.55) * (0.7 + 0.5 * Math.min(1, n)) })),
    apito: (t) => { for (const [d, n] of [[0, 4], [0.19, 11]]) for (let i = 0; i < n; i++) tom({ t: t + d + i * 0.032, freq: i % 2 ? 2480 : 2140, duracao: 0.045, volume: 0.26, tipo: 'square', filtro: 4200 }); },
    rugido: (t) => { // um dinossauro bem disposto
      for (const [f, v] of [[92, 0.3], [139, 0.2], [185, 0.12]]) tom({ t, freq: f, freqFim: f * 1.75, ataque: 0.09, duracao: 0.42, volume: v, tipo: 'sawtooth', filtro: 900 });
      for (const [f, v] of [[161, 0.32], [240, 0.18]]) tom({ t: t + 0.36, freq: f, freqFim: f * 0.42, duracao: 0.85, volume: v, tipo: 'sawtooth', filtro: 1100 });
      chiado({ t: t + 0.05, duracao: 1.05, ataque: 0.3, volume: 0.3, tipo: 'bandpass', freq: 520, q: 0.8 });
    },
    mola: (t, n = 1) => { // "boing": uma mola a tremer, mais aguda quanto melhor o salto (0 = falhou)
      const f = [92, 150, 196][n];
      tom({ t, freq: f, freqFim: f * (n ? 3 : 1.35), duracao: n ? 0.3 : 0.17, volume: 0.42, tipo: 'triangle' });
      if (n) for (let i = 0; i < 6; i++) tom({ t: t + 0.06 + i * 0.045, freq: f * (i % 2 ? 2.7 : 3.7), freqFim: f * (i % 2 ? 3.7 : 2.7), duracao: 0.055, volume: 0.13 * (1 - i / 7), tipo: 'triangle' });
    },
    truque: (t, n = 0) => [0, 4, 7, 12, 16, 19].forEach((s, i) => tom({ t: t + i * 0.042, freq: 523.25 * 2 ** ((s + n * 2) / 12), duracao: 0.17, volume: 0.24, tipo: 'triangle' })),
    lancar: (t) => { chiado({ t, duracao: 1.3, ataque: 0.35, volume: 0.42, tipo: 'bandpass', freq: 320, freqFim: 4200 }); tom({ t, freq: 88, freqFim: 880, ataque: 0.04, duracao: 1.05, volume: 0.24, tipo: 'sawtooth', filtro: 1500 }); tom({ t, freq: 120, freqFim: 40, duracao: 0.35, volume: 0.5 }); },
    bolha: (t) => tom({ t, freq: 430, freqFim: 1050, duracao: 0.1, volume: 0.3 }),
    remada: (t, n = 1) => { // a pá a entrar na água; no ritmo (n = ±2) ouve-se também uma nota
      chiado({ t, duracao: 0.2, ataque: 0.03, volume: 0.34, tipo: 'bandpass', freq: 780, freqFim: 2100, q: 0.9 });
      tom({ t, freq: 290, freqFim: 540, duracao: 0.09, volume: 0.13 });
      if (n * n > 1) tom({ t, freq: n > 0 ? 783.99 : 659.25, duracao: 0.14, volume: 0.15, tipo: 'triangle' });
    },
    toc: (t) => { tom({ t, freq: 240, freqFim: 128, duracao: 0.12, volume: 0.55, tipo: 'triangle' }); tom({ t: t + 0.02, freq: 620, freqFim: 420, duracao: 0.06, volume: 0.22, tipo: 'triangle' }); chiado({ t, duracao: 0.05, volume: 0.28, tipo: 'lowpass', freq: 1200 }); },
    banana: (t, n = 1) => [0, 0.05].forEach((d, i) => tom({ t: t + d, freq: 587.33 * 2 ** (([0, 2, 4, 7, 9, 12, 14, 16][(n - 1) % 8] + i * 12) / 12), duracao: 0.12, volume: 0.2 - i * 0.08, tipo: 'triangle' })),
    cascata: (t) => { chiado({ t, duracao: 1.9, ataque: 0.45, volume: 0.55, tipo: 'lowpass', freq: 420, freqFim: 2000 }); tom({ t, freq: 1050, freqFim: 340, ataque: 0.08, duracao: 0.85, volume: 0.13 }); },
    esfrega: (t, alto = 0) => { // a esponja a chiar no vidro: mais agudo quanto mais alta vai a mão
      const f = 1050 + 420 * alto + 160 * Math.random(), sobe = Math.random() < 0.5 ? 1.3 : 0.78;
      tom({ t, freq: f, freqFim: f * sobe, ataque: 0.02, duracao: 0.1, volume: 0.07 });
      chiado({ t, duracao: 0.13, ataque: 0.03, volume: 0.16, tipo: 'bandpass', freq: 1900, freqFim: 1900 * sobe, q: 1.1 });
    },
    brilha: (t, n = 0) => { // vidro limpo: com o combo, a última nota sobe
      [1046.5, 1318.5, 1568, 2093 * 2 ** (Math.min(5, Math.max(0, n - 1)) * 2 / 12)].forEach((f, i) => tom({ t: t + i * 0.055, freq: f, duracao: i > 2 ? 0.45 : 0.14, volume: 0.24, tipo: 'triangle' }));
      chiado({ t: t + 0.16, duracao: 0.4, ataque: 0.05, volume: 0.09, tipo: 'highpass', freq: 7000 });
    },
    sobe: (t) => { // o andaime a subir: a roldana a rodar
      tom({ t, freq: 196, freqFim: 392, ataque: 0.06, duracao: 0.85, volume: 0.2, tipo: 'triangle' });
      for (let i = 0; i < 9; i++) chiado({ t: t + i * 0.092, duracao: 0.03, volume: 0.13, tipo: 'bandpass', freq: 1500 + i * 90, q: 3 });
    },
    miau: (t, contente = 0) => { // contente = 1: depois do "dá mais cinco"
      const f = contente ? 760 : 620;
      tom({ t, freq: f, freqFim: f * 1.5, ataque: 0.05, duracao: 0.17, volume: 0.24, tipo: 'sawtooth', filtro: 1900 });
      tom({ t: t + 0.14, freq: f * 1.5, freqFim: f * (contente ? 1.25 : 0.8), ataque: 0.02, duracao: contente ? 0.18 : 0.34, volume: 0.24, tipo: 'sawtooth', filtro: 1500 });
    },
    pombo: (t) => { // "cruu cruu" e as asas
      for (const d of [0, 0.3]) { tom({ t: t + d, freq: 330, freqFim: 430, ataque: 0.04, duracao: 0.11, volume: 0.34 }); tom({ t: t + d + 0.1, freq: 430, freqFim: 340, duracao: 0.16, volume: 0.34 }); }
      for (let i = 0; i < 6; i++) chiado({ t: t + i * 0.085, duracao: 0.05, ataque: 0.015, volume: 0.16, tipo: 'bandpass', freq: 900, q: 0.8 });
    },
    fantasma: (t, lado = 0) => { // um risinho, do lado onde ele está
      const d = deLado(lado);
      for (let i = 0; i < 4; i++) for (const [k, v] of [[1, 0.32], [2.01, 0.08]]) tom({ t: t + i * 0.13, freq: (640 - i * 45) * k, freqFim: (640 - i * 45) * 1.35 * k, ataque: 0.03, duracao: 0.1, volume: v, destino: d });
      chiado({ t, duracao: 0.5, ataque: 0.2, volume: 0.08, tipo: 'bandpass', freq: 800, q: 2, destino: d });
    },
    apanha: (t, n = 1) => { // aspirado pela lanterna, com um "plim" que sobe com o combo
      const f = 1046.5 * 2 ** ((Math.min(7, Math.max(0, n - 1)) * 2) / 12);
      tom({ t, freq: 300, freqFim: 1500, ataque: 0.02, duracao: 0.26, volume: 0.22 });
      chiado({ t, duracao: 0.34, ataque: 0.12, volume: 0.22, tipo: 'bandpass', freq: 500, freqFim: 3200, q: 1.4 });
      tom({ t: t + 0.3, freq: f, duracao: 0.3, volume: 0.22, tipo: 'triangle' });
      tom({ t: t + 0.36, freq: f * 1.5, duracao: 0.34, volume: 0.18, tipo: 'triangle' });
    },
    buu: (t, lado = 0) => { const d = deLado(lado); for (const k of [1, 1.01, 1.5]) tom({ t, freq: 330 * k, freqFim: 165 * k, ataque: 0.05, duracao: 0.55, volume: 0.2, tipo: 'sawtooth', filtro: 900, destino: d }); },
    morcego: (t, lado = 0) => {
      const d = deLado(lado);
      for (let i = 0; i < 5; i++) tom({ t: t + i * 0.09, freq: 2600 + 300 * (i % 2), freqFim: 3400, ataque: 0.008, duracao: 0.05, volume: 0.14, destino: d });
      for (let i = 0; i < 9; i++) chiado({ t: t + i * 0.07, duracao: 0.05, ataque: 0.015, volume: 0.18, tipo: 'bandpass', freq: 700, q: 0.8, destino: d });
    },
    porta: (t) => { for (let i = 0; i < 14; i++) tom({ t: t + i * 0.049, freq: 190 + i * 16 + (i % 2) * 24, duracao: 0.04, ataque: 0.008, volume: 0.17, tipo: 'sawtooth', filtro: 1300 }); }, // a ranger
    interruptor: (t) => {
      chiado({ t, duracao: 0.03, volume: 0.32, tipo: 'bandpass', freq: 3000, q: 2 });
      tom({ t: t + 0.05, freq: 880, duracao: 0.35, volume: 0.18, tipo: 'triangle' });
      tom({ t: t + 0.11, freq: 1318.5, duracao: 0.4, volume: 0.18, tipo: 'triangle' });
    },
    rei: (t) => { // três acordes de órgão
      [[110, 130.8, 164.8], [103.8, 130.8, 174.6], [110, 130.8, 164.8]].forEach((a, i) => a.forEach((f) => tom({ t: t + i * 0.3, freq: f * 2, tipo: 'square', ataque: 0.02, duracao: i === 2 ? 0.9 : 0.24, volume: 0.12, filtro: 1400 })));
    },
    argola: (t, n = 1) => { // duas notas a subir, cada vez mais agudas enquanto dura o combo
      const f = 523.25 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, n - 1)] / 12);
      tom({ t, freq: f, duracao: 0.16, volume: 0.3, tipo: 'triangle' });
      tom({ t: t + 0.08, freq: f * 1.5, duracao: 0.42, volume: 0.27, tipo: 'triangle' });
      tom({ t: t + 0.08, freq: f * 3, duracao: 0.3, volume: 0.07 });
      chiado({ t, duracao: 0.3, volume: 0.1, tipo: 'bandpass', freq: 1300, q: 0.7 });
    },
    poder: (t) => { [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tom({ t: t + i * 0.055, freq: f, duracao: 0.22, volume: 0.19, tipo: 'triangle' })); chiado({ t: t + 0.1, duracao: 0.5, volume: 0.09, tipo: 'highpass', freq: 5000 }); },
    comprar: (t) => { [1318.5, 1760].forEach((f, i) => { tom({ t: t + i * 0.09, freq: f, duracao: 0.5, volume: 0.17, tipo: 'triangle' }); tom({ t: t + i * 0.09, freq: f * 2.76, duracao: 0.2, volume: 0.05, tipo: 'sine' }); }); chiado({ t, duracao: 0.06, volume: 0.16, tipo: 'highpass', freq: 3500 }); }, // caixa registadora
    ovelha: (t) => { // "mééé": uma voz a tremer
      const g = ctx.createGain(), o = ctx.createOscillator(), treme = ctx.createOscillator(), forca = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.34, t + 0.06); g.gain.linearRampToValueAtTime(0.0001, t + 0.6);
      g.connect(busEfeitos);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(285, t + 0.6);
      treme.frequency.value = 11; forca.gain.value = 26; treme.connect(forca); forca.connect(o.frequency);
      for (const f of [620, 1750]) { const x = ctx.createBiquadFilter(); x.type = 'bandpass'; x.frequency.value = f; x.Q.value = 4; o.connect(x); x.connect(g); }
      for (const x of [o, treme]) { x.start(t); x.stop(t + 0.65); }
    },
    'fim-poder': (t) => [659.25, 523.25, 392].forEach((f, i) => tom({ t: t + i * 0.09, freq: f, duracao: 0.16, volume: 0.22, tipo: 'triangle' })),
    escudo: (t) => { tom({ t, freq: 900, freqFim: 220, duracao: 0.22, volume: 0.4, tipo: 'triangle' }); [2637, 3520, 3136].forEach((f, i) => tom({ t: t + 0.04 + i * 0.05, freq: f, duracao: 0.2, volume: 0.09 })); },
    apanhar: (t) => { tom({ t, freq: 392, freqFim: 784, duracao: 0.12, volume: 0.48, tipo: 'triangle' }); tom({ t: t + 0.08, freq: 1174.7, duracao: 0.16, volume: 0.24, tipo: 'triangle' }); },
  };

  function tocar(nome, n) {
    criar();
    if (!aTocar() || !ligado) return;
    const efeito = EFEITOS[nome];
    if (!efeito) return;
    try { efeito(ctx.currentTime + 0.01, n); } catch (e) { console.error(`Som "${nome}" (${n}):`, e); } // um som que falhe não pode parar o jogo
  }
  document.addEventListener('sor-som', (e) => e.detail && tocar(e.detail.nome, e.detail.n));

  /* ======================= Música com ritmo (Muro Maluco) =======================
   * Agendamento com antecedência (técnica "lookahead"): a cada 25 ms marcam-se no
   * relógio do áudio as notas dos próximos 250 ms. Assim o ritmo não treme, mesmo
   * que o jogo atrase alguns frames.
   *
   * A batida 0 acontece no instante t0 (performance.now(), em ms), o MESMO relógio
   * que o jogo usa para as paredes: é isso que as põe a chegar na batida.
   * O compasso 0 é a contagem (só um "tique" em cada batida: 3, 2, 1, VAI).
   */
  const ACORDES = [ // Dó – Sol – Lá menor – Fá (I–V–vi–IV), notas em Hz
    { baixo: 130.81, notas: [261.63, 329.63, 392.0] },
    { baixo: 98.0, notas: [196.0, 246.94, 293.66] },
    { baixo: 110.0, notas: [220.0, 261.63, 329.63] },
    { baixo: 87.31, notas: [174.61, 220.0, 261.63] },
  ];

  const ANTECEDENCIA_MS = 250;

  /** estilo: 'pop' (Muro Maluco), 'feira' (Chuva de Coisas), 'voo' (Voo das Argolas), 'estadio' (Baliza Maluca e Bombeiros Malucos), 'maestro', 'praia' (Salada Maluca), 'museu', 'lua', 'canoa', 'vidros', 'mansao', 'aula' ou 'calma' (sessão guiada). */
  function iniciarRitmo(bpm, t0, estilo = 'pop') {
    pararRitmo();
    criar();
    ritmo = { bpm, t0, tocarCompasso: ESTILOS[estilo], passo: null, desvio: null };
    ritmo.relogio = setInterval(agendarRitmo, 25);
    agendarRitmo();
  }

  function pararRitmo() {
    if (ritmo) clearInterval(ritmo.relogio);
    ritmo = null;
  }

  /** Diferença entre o relógio do áudio (s) e o performance.now() (s). */
  function desvioRelogios() {
    if (ctx.getOutputTimestamp) {
      const ts = ctx.getOutputTimestamp();
      if (ts.performanceTime) return ts.contextTime - ts.performanceTime / 1000;
    }
    return ctx.currentTime - performance.now() / 1000;
  }

  function agendarRitmo() {
    if (!ritmo || !aTocar()) { if (ritmo) ritmo.desvio = null; return; }
    if (ritmo.desvio === null) ritmo.desvio = desvioRelogios();
    const msPasso = 60000 / ritmo.bpm / 2; // colcheias: 2 passos por batida
    const agora = performance.now();
    if (ritmo.passo === null) ritmo.passo = Math.max(0, Math.ceil((agora - ritmo.t0) / msPasso));
    for (;;) {
      const tPerf = ritmo.t0 + ritmo.passo * msPasso;
      if (tPerf > agora + ANTECEDENCIA_MS) break;
      const t = tPerf / 1000 + ritmo.desvio;
      // Uma nota um pouco atrasada (o browser engasgou) ainda toca; muito atrasada, salta-se
      if (t > ctx.currentTime - 0.06 && ligado) tocarPasso(ritmo.passo, Math.max(t, ctx.currentTime), msPasso / 1000);
      ritmo.passo++;
    }
  }

  function tocarPasso(passo, t, dur) {
    const bus = busMusica;
    const V = cfg().VOLUME_RITMO;
    const batida = Math.floor(passo / 2);
    const compasso = Math.floor(batida / 4);
    const naBatida = passo % 2 === 0;
    const posicao = batida % 4;

    if (compasso === 0) { // contagem: tique de madeira em cada batida
      if (naBatida) tom({ t, freq: posicao === 3 ? 1568 : 1046.5, duracao: 0.06, volume: 0.25 * V, tipo: 'triangle', destino: bus });
      return;
    }
    const acorde = ACORDES[(compasso - 1) % ACORDES.length];
    ritmo.tocarCompasso({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde });
  }

  function estiloPop({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    // Bombo nas batidas 1 e 3, palmas na 2 e 4, prato de choque nos contratempos
    if (naBatida && (posicao === 0 || posicao === 2)) {
      tom({ t, freq: 150, freqFim: 48, duracao: 0.16, volume: 0.55 * V, destino: bus });
      chiado({ t, duracao: 0.012, volume: 0.12 * V, tipo: 'highpass', freq: 3000, destino: bus });
    }
    if (naBatida && (posicao === 1 || posicao === 3)) chiado({ t, duracao: 0.13, volume: 0.22 * V, tipo: 'bandpass', freq: 1700, q: 0.9, destino: bus });
    chiado({ t, duracao: naBatida ? 0.03 : 0.05, volume: (naBatida ? 0.05 : 0.09) * V, tipo: 'highpass', freq: 7500, destino: bus });

    // Baixo: fundamental na batida, oitava no contratempo
    tom({ t, freq: naBatida ? acorde.baixo : acorde.baixo * 2, tipo: 'sawtooth', duracao: dur * 0.9, volume: 0.13 * V, filtro: 700, destino: bus });

    // Acorde suave no início de cada compasso
    if (passo % 8 === 0) {
      for (const f of acorde.notas) tom({ t, freq: f, tipo: 'triangle', ataque: 0.04, duracao: dur * 7.5, volume: 0.045 * V, filtro: 1800, destino: bus });
    }
    // Arpejo (melodia) em compassos alternados de 4 em 4
    if (Math.floor((compasso - 1) / 4) % 2 === 1) {
      const ordem = [0, 1, 2, 1];
      tom({ t, freq: acorde.notas[ordem[passo % 4]] * 2, tipo: 'sine', duracao: dur * 0.8, volume: 0.05 * V, destino: bus });
    }
  }

  /* Órgão de feira: baixo e acorde à vez ("um-pá, um-pá") e uma melodia por cima.
   * Melodia: meios-tons acima do Dó, uma nota por colcheia (null = pausa), 8 compassos. */
  const MELODIA_FEIRA = [
    [4, null, 7, 4, 12, null, 7, null], [2, null, 7, 2, 11, null, 7, null], [0, null, 4, 9, 12, null, 9, null], [5, 9, 12, 9, 5, null, 4, 2],
    [4, null, 7, 12, 16, null, 12, null], [14, 12, 11, 7, 2, null, 7, null], [9, null, 12, 9, 16, 14, 12, 9], [5, null, 9, null, 7, 5, 4, 2],
  ];
  function estiloFeira({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    if (naBatida && posicao % 2 === 0) {
      tom({ t, freq: posicao ? acorde.baixo * 0.75 : acorde.baixo, tipo: 'triangle', duracao: dur * 1.5, volume: 0.34 * V, destino: bus });
      tom({ t, freq: 130, freqFim: 50, duracao: 0.13, volume: 0.35 * V, destino: bus });
    }
    if (naBatida && posicao % 2 === 1) {
      for (const f of acorde.notas) tom({ t, freq: f * 2, tipo: 'square', duracao: dur * 0.7, volume: 0.028 * V, filtro: 2600, destino: bus });
      chiado({ t, duracao: 0.09, volume: 0.13 * V, tipo: 'bandpass', freq: 2600, q: 0.8, destino: bus });
    }
    if (!naBatida) chiado({ t, duracao: 0.035, volume: 0.06 * V, tipo: 'highpass', freq: 8000, destino: bus });
    const nota = MELODIA_FEIRA[(compasso - 1) % 8][passo % 8];
    if (nota === null) return;
    const f = 523.25 * 2 ** (nota / 12); // dois tubos do órgão, um deles uma oitava acima
    tom({ t, freq: f, tipo: 'square', ataque: 0.012, duracao: dur * 1.15, volume: 0.05 * V, filtro: 3200, destino: bus });
    tom({ t, freq: f * 2.004, tipo: 'triangle', ataque: 0.012, duracao: dur * 1.15, volume: 0.05 * V, destino: bus });
  }

  /* Voo: leve e aberto. Bombo só a marcar, dedilhado que sobe e desce e uma flauta a cantar por cima. */
  const MELODIA_VOO = [
    [16, null, null, 14, 12, null, 7, null], [14, null, null, 12, 11, null, 7, null], [12, null, 16, null, 19, null, null, 16], [17, null, 16, null, 14, null, 12, null],
    [16, null, null, 19, 24, null, 19, null], [23, null, 19, null, 14, null, null, null], [12, null, 16, null, 21, null, 19, 16], [17, null, 21, null, 19, null, 14, null],
  ];
  function estiloVoo({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    if (naBatida) tom({ t, freq: 120, freqFim: 46, duracao: 0.14, volume: (posicao % 2 ? 0.2 : 0.42) * V, destino: bus });
    if (!naBatida) chiado({ t, duracao: 0.045, volume: 0.07 * V, tipo: 'highpass', freq: 6500, destino: bus });
    if (naBatida && posicao % 2) chiado({ t, duracao: 0.1, volume: 0.1 * V, tipo: 'bandpass', freq: 2100, q: 0.8, destino: bus });
    if (passo % 4 === 0) tom({ t, freq: acorde.baixo, tipo: 'triangle', duracao: dur * 3.4, volume: 0.27 * V, destino: bus });
    if (passo % 8 === 0) for (const f of acorde.notas) tom({ t, freq: f, tipo: 'triangle', ataque: 0.12, duracao: dur * 7.8, volume: 0.05 * V, destino: bus });
    tom({ t, freq: acorde.notas[[0, 1, 2, 1, 2, 1, 0, 1][passo % 8]] * 2, tipo: 'triangle', duracao: dur * 1.3, volume: 0.075 * V, destino: bus });
    const nota = MELODIA_VOO[(compasso - 1) % 8][passo % 8];
    if (nota === null || (compasso - 1) % 16 < 2) return; // entra ao terceiro compasso
    tom({ t, freq: 523.25 * 2 ** (nota / 12), tipo: 'sine', ataque: 0.035, duracao: dur * 2.2, volume: 0.13 * V, destino: bus });
    tom({ t, freq: 1046.5 * 2 ** (nota / 12), tipo: 'sine', ataque: 0.05, duracao: dur * 1.6, volume: 0.03 * V, destino: bus });
  }

  /* Estádio: batucada da claque (surdo, tamborim e palmas) com metais a responder. */
  const TAMBORIM = [1, 0, 1, 1, 0, 1, 0, 1], PALMAS = [0, 0, 0, 0, 1, 0, 1, 1];
  const MELODIA_ESTADIO = [
    [12, null, 12, null, 16, null, 19, null], [19, null, 16, 14, null, null, null, null], [12, null, 12, null, 16, null, 21, null], [19, null, 17, null, 14, null, null, null],
    [12, null, 16, null, 19, null, 24, null], [23, null, 19, null, 14, null, 16, null], [21, null, 19, null, 16, null, 14, null], [12, null, null, 12, 12, null, null, null],
  ];
  function estiloEstadio({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    const c = passo % 8, forte = posicao % 2 === 1;
    if (naBatida) tom({ t, freq: forte ? 96 : 128, freqFim: forte ? 54 : 84, duracao: forte ? 0.3 : 0.16, volume: (forte ? 0.55 : 0.28) * V, destino: bus });
    chiado({ t, duracao: 0.035, volume: (naBatida ? 0.05 : 0.09) * V, tipo: 'highpass', freq: 5200, destino: bus });
    if (TAMBORIM[c]) tom({ t, freq: 940, freqFim: 760, duracao: 0.045, volume: 0.09 * V, tipo: 'triangle', destino: bus });
    if (PALMAS[c] && compasso % 2 === 0) chiado({ t, duracao: 0.1, volume: 0.2 * V, tipo: 'bandpass', freq: 1500, q: 0.9, destino: bus });
    if (c === 0 || c === 3 || c === 6) for (const f of acorde.notas) tom({ t, freq: f, tipo: 'sawtooth', duracao: dur * 0.8, volume: 0.03 * V, filtro: 1500, destino: bus });
    if (naBatida) tom({ t, freq: acorde.baixo, tipo: 'triangle', duracao: dur * 1.4, volume: 0.2 * V, destino: bus });
    const nota = MELODIA_ESTADIO[(compasso - 1) % 8][c];
    if (nota === null || (compasso - 1) % 16 >= 12) return; // de vez em quando fica só a batucada
    tom({ t, freq: 523.25 * 2 ** (nota / 12), tipo: 'sawtooth', ataque: 0.02, duracao: dur * 1.2, volume: 0.05 * V, filtro: 2400, destino: bus });
    tom({ t, freq: 261.63 * 2 ** (nota / 12), tipo: 'square', ataque: 0.02, duracao: dur * 1.2, volume: 0.03 * V, filtro: 1800, destino: bus });
  }

  /* Maestro: cinco camadas, uma por músico, cada uma com o seu volume. Só se ouvem as que o maestro
   * mandou entrar (camada(i, true)); por baixo fica um tique de madeira, para nunca se perder a batida. */
  const camadas = [];
  function nodoCamada(i) {
    if (!camadas[i]) { camadas[i] = ctx.createGain(); camadas[i].gain.value = 0; camadas[i].connect(busMusica); }
    return camadas[i];
  }
  function camada(i, toca) {
    criar();
    nodoCamada(i).gain.setTargetAtTime(toca ? 1 : 0, ctx.currentTime, toca ? 0.015 : 0.09);
  }
  const MELODIA_MAESTRO = [ // semitons acima de Dó, 8 colcheias por compasso
    [7, null, 4, null, 7, null, 12, null], [11, null, 7, null, 2, null, null, null], [12, null, 9, null, 12, null, 16, null], [14, null, 12, null, 9, null, null, null],
    [7, 9, 7, 4, 7, null, 12, null], [14, null, 11, null, 7, null, null, null], [16, null, 14, 12, 9, null, 12, null], [9, null, 5, null, 7, null, null, null],
  ];
  function estiloMaestro({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    const c = passo % 8, [bateria, trompete, piano, xilofone, baixo] = [0, 1, 2, 3, 4].map(nodoCamada);
    if (naBatida) tom({ t, freq: posicao ? 1046.5 : 1318.5, duracao: 0.04, volume: 0.07 * V, tipo: 'triangle', destino: bus });
    // Bateria
    if (c === 0 || c === 4 || c === 5) tom({ t, freq: 150, freqFim: 46, duracao: 0.16, volume: (c === 5 ? 0.3 : 0.5) * V, destino: bateria });
    if (c === 2 || c === 6) { chiado({ t, duracao: 0.13, volume: 0.24 * V, tipo: 'bandpass', freq: 1800, q: 0.8, destino: bateria }); tom({ t, freq: 210, freqFim: 150, duracao: 0.08, volume: 0.16 * V, destino: bateria }); }
    chiado({ t, duracao: naBatida ? 0.03 : 0.055, volume: (naBatida ? 0.05 : 0.09) * V, tipo: 'highpass', freq: 7200, destino: bateria });
    // Trompete: a melodia
    const nota = MELODIA_MAESTRO[(compasso - 1) % 8][c];
    if (nota !== null) for (const [f, v, filtro] of [[523.25, 0.06, 2600], [261.63, 0.035, 1500]]) tom({ t, freq: f * 2 ** (nota / 12), tipo: 'sawtooth', ataque: 0.025, duracao: dur * 1.7, volume: v * V, filtro, destino: trompete });
    // Piano: acordes sincopados
    if (c === 0 || c === 3 || c === 6) for (const f of acorde.notas) { tom({ t, freq: f, tipo: 'triangle', duracao: dur * 2.4, volume: 0.085 * V, destino: piano }); tom({ t, freq: f * 2, tipo: 'sine', duracao: dur * 1.2, volume: 0.035 * V, destino: piano }); }
    // Xilofone: arpejo lá em cima
    const x = acorde.notas[[0, 2, 1, 2, 0, 2, 1, 2][c]] * 4;
    tom({ t, freq: x, tipo: 'sine', duracao: 0.16, volume: 0.1 * V, destino: xilofone }); tom({ t, freq: x * 3.93, tipo: 'sine', duracao: 0.04, volume: 0.035 * V, destino: xilofone });
    // Contrabaixo: anda entre a tónica, a quinta e a oitava
    if (naBatida) { const f = acorde.baixo * [1, 1.5, 2, 1.5][posicao] * (acorde.baixo > 120 ? 0.5 : 1); tom({ t, freq: f * 1.02, freqFim: f, tipo: 'triangle', duracao: dur * 1.8, volume: 0.34 * V, destino: baixo }); tom({ t, freq: f * 2, tipo: 'triangle', duracao: dur, volume: 0.1 * V, destino: baixo }); }
  }

  /* Praia: calipso. Maracas sempre a andar, clave de madeira, baixo sincopado e um tambor de aço a cantar. */
  const CLAVE = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0];
  const MELODIA_PRAIA = [
    [12, null, 16, null, null, 19, null, 16], [14, null, 19, null, null, 23, null, 19], [12, null, 16, null, null, 21, null, 16], [17, null, 21, null, 19, null, 17, null],
    [16, 16, null, 14, null, 12, null, 7], [11, 11, null, 14, null, 11, null, 7], [12, null, 9, null, 12, null, 16, null], [17, null, 14, null, 12, null, null, null],
  ];
  function estiloPraia({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    const c = passo % 8;
    chiado({ t, duracao: naBatida ? 0.04 : 0.07, ataque: 0.012, volume: (naBatida ? 0.06 : 0.11) * V, tipo: 'highpass', freq: 6200, destino: bus });
    if (CLAVE[passo % 16]) tom({ t, freq: 1850, freqFim: 1700, duracao: 0.05, volume: 0.1 * V, tipo: 'triangle', destino: bus });
    if (naBatida) tom({ t, freq: 128, freqFim: 48, duracao: 0.15, volume: (posicao % 2 ? 0.22 : 0.45) * V, destino: bus });
    if (c === 3 || c === 6 || c === 7) tom({ t, freq: c === 3 ? 330 : 262, freqFim: c === 3 ? 250 : 200, duracao: 0.09, volume: 0.13 * V, destino: bus }); // conga
    if (c === 0 || c === 3 || c === 6) { const f = acorde.baixo * (c === 3 ? 1.5 : 1); tom({ t, freq: f, tipo: 'triangle', duracao: dur * 2, volume: 0.3 * V, destino: bus }); }
    if (!naBatida) for (const f of acorde.notas) tom({ t, freq: f * 2, tipo: 'triangle', duracao: dur * 0.55, volume: 0.045 * V, destino: bus });
    const nota = MELODIA_PRAIA[(compasso - 1) % 8][c];
    if (nota === null) return;
    const f = 523.25 * 2 ** (nota / 12); // tambor de aço: a oitava e a quinta por cima apagam-se mais depressa
    for (const [k, v, d] of [[1, 0.12, 0.42], [2.004, 0.07, 0.24], [3.01, 0.025, 0.12]]) tom({ t, freq: f * k, tipo: 'sine', ataque: 0.004, duracao: d, volume: v * V, destino: bus });
  }

  /* Museu: em bicos de pés. Contrabaixo e xilofone abafado em Lá menor, com estalos de dedos na 2 e na 4. */
  const BAIXO_MUSEU = [[0, null, 7, null, 0, null, 6, null], [5, null, 8, null, 7, null, 4, null], [0, null, 7, null, 3, null, 6, null], [5, 5, null, 4, null, 3, 2, -1]];
  const MELODIA_MUSEU = [
    [0, null, 3, null, 2, null, null, null], [0, null, 3, 2, 0, null, -1, null], [0, 2, 3, null, 7, null, 6, null], [null, null, 5, null, 4, null, null, null],
    [12, null, 10, null, 8, null, 7, null], [5, null, 3, null, 2, null, -1, null], [0, null, null, 0, 3, null, 2, null], [-1, null, 2, null, 0, null, null, null],
  ];
  function estiloMuseu({ passo, t, dur, bus, V, compasso, naBatida, posicao }) {
    const c = passo % 8, corda = (f, v, d) => { tom({ t, freq: f * 1.015, freqFim: f, tipo: 'triangle', duracao: d, volume: v * V, destino: bus }); chiado({ t, duracao: 0.012, volume: v * 0.25 * V, tipo: 'bandpass', freq: f * 8, destino: bus }); };
    if (naBatida && posicao % 2) { chiado({ t, duracao: 0.035, volume: 0.3 * V, tipo: 'bandpass', freq: 2700, q: 2.2, destino: bus }); tom({ t, freq: 1500, freqFim: 900, duracao: 0.03, volume: 0.07 * V, destino: bus }); }
    if (!naBatida) chiado({ t, duracao: 0.025, volume: 0.035 * V, tipo: 'highpass', freq: 7500, destino: bus });
    const b = BAIXO_MUSEU[(compasso - 1) % 4][c], m = MELODIA_MUSEU[(compasso - 1) % 8][c];
    if (b !== null) corda(110 * 2 ** (b / 12), 0.42, dur * 0.95);
    if (m !== null) { corda(440 * 2 ** (m / 12), 0.16, dur * 0.8); tom({ t, freq: 1760 * 2 ** (m / 12), duracao: 0.05, volume: 0.035 * V, destino: bus }); }
  }

  /* Salto à Lua: cada salto dura um compasso. A música sobe com o boneco, por camadas (camada(0..3)): uquelele e
   * assobio no jardim, harpa nas nuvens, cordas ao pôr do sol e sintetizador no espaço. */
  const MELODIA_LUA = [ // semitons acima de Dó
    [7, null, 9, 7, 4, null, null, 0], [2, null, 4, 2, -1, null, null, -5], [0, null, 4, 7, 9, null, 7, null], [9, null, 12, null, 9, null, null, null],
    [7, null, 9, 7, 12, null, null, 7], [14, null, 11, 7, 2, null, null, 2], [4, null, 7, 4, 9, null, 7, 4], [5, null, 9, 12, 14, null, null, null],
  ];
  function estiloLua({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    const c = passo % 8, [jardim, nuvens, cordas, espaco] = [0, 1, 2, 3].map(nodoCamada), nota = MELODIA_LUA[(compasso - 1) % 8][c], semitons = (n) => 523.25 * 2 ** (n / 12);
    // Ritmo, sempre: bombo no salto, palmas leves e, na última batida, dois toques a subir ("agora!")
    if (c === 0) { tom({ t, freq: 165, freqFim: 44, duracao: 0.24, volume: 0.62 * V, destino: bus }); tom({ t, freq: acorde.baixo * 0.75, freqFim: acorde.baixo * 2, tipo: 'triangle', duracao: 0.24, volume: 0.24 * V, destino: bus }); }
    if (c === 4) tom({ t, freq: 140, freqFim: 48, duracao: 0.15, volume: 0.34 * V, destino: bus });
    if (naBatida && posicao % 2) chiado({ t, duracao: 0.09, volume: 0.15 * V, tipo: 'bandpass', freq: 1900, q: 0.9, destino: bus });
    if (!naBatida) chiado({ t, duracao: 0.04, volume: 0.07 * V, tipo: 'highpass', freq: 7600, destino: bus });
    if (c > 5) tom({ t, freq: c === 6 ? 880 : 1174.7, duracao: 0.08, volume: 0.13 * V, tipo: 'triangle', destino: bus });
    if (c) tom({ t, freq: acorde.baixo * [1, 1, 1.5, 1, 1, 1.5, 2, 1.5][c], tipo: 'triangle', duracao: dur * 0.9, volume: (naBatida ? 0.24 : 0.1) * V, destino: bus });
    // Jardim: uquelele nos contratempos e assobio
    if (!naBatida) acorde.notas.forEach((f, i) => tom({ t: t + i * 0.012, freq: f * 2, tipo: 'triangle', duracao: 0.16, volume: 0.075 * V, destino: jardim }));
    if (nota !== null) { tom({ t, freq: semitons(nota) * 1.96, freqFim: semitons(nota) * 2, ataque: 0.03, duracao: dur * 1.5, volume: 0.1 * V, destino: jardim }); tom({ t, freq: semitons(nota), tipo: 'triangle', duracao: dur, volume: 0.05 * V, destino: bus }); }
    // Nuvens: harpa, duas notas por passo
    for (const m of [0, 1]) { const i = (passo * 2 + m) % 6, f = acorde.notas[i % 3] * (i < 3 ? 2 : 4); tom({ t: t + m * dur / 2, freq: f, duracao: 0.32, volume: 0.055 * V, destino: nuvens }); }
    // Pôr do sol: cordas
    if (c === 0) for (const f of acorde.notas) for (const d of [0.997, 1.004]) tom({ t, freq: f * d, tipo: 'sawtooth', ataque: 0.35, duracao: dur * 8.3, volume: 0.04 * V, filtro: 1100, destino: cordas });
    // Espaço: sintetizador a borbulhar e uma voz de outro planeta
    tom({ t, freq: acorde.notas[[0, 1, 2, 1, 0, 2, 1, 2][c]] * (c > 3 ? 4 : 2), tipo: 'square', duracao: dur * 0.55, volume: 0.05 * V, filtro: 1500 + 180 * (passo % 16), destino: espaco });
    if (nota !== null) tom({ t, freq: semitons(nota) * 0.94, freqFim: semitons(nota), ataque: 0.06, duracao: dur * 1.9, volume: 0.13 * V, destino: espaco });
  }

  /* Canoa Maluca: tambores da selva. Um tambor grave em cada batida, à vez (um para cada lado do remo), e uma marimba
   * a cantar. A flauta entra com o combo, os metais em primeiro lugar e as palmas na reta da meta. */
  const MELODIA_CANOA = [ // semitons acima de Dó
    [0, null, 4, 7, null, 4, 7, null], [2, null, 7, 11, null, 7, 2, null], [0, null, 4, 9, null, 4, 9, 7], [0, null, 5, 9, null, 5, 7, 5],
    [7, 7, null, 4, 7, null, 12, null], [11, 11, null, 7, 11, null, 14, null], [12, null, 9, null, 12, 9, 4, null], [9, null, 7, 5, 4, null, 2, null],
  ];
  const FLAUTA_CANOA = [[7, 4], [11, 7], [9, 12], [9, 5], [12, 16], [14, 11], [16, 12], [12, 14]]; // duas notas por compasso
  function estiloCanoa({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    const c = passo % 8, [marimba, flauta, metais, palmas] = [0, 1, 2, 3].map(nodoCamada), semitons = (n) => 523.25 * 2 ** (n / 12);
    V *= 0.88; // (os tambores soavam mais alto do que as outras músicas)
    if (naBatida) { // tumbas: grave à esquerda, um pouco mais agudo à direita
      const f = posicao % 2 ? 104 : 84;
      tom({ t, freq: f * 1.7, freqFim: f * 0.55, duracao: 0.2, volume: 0.56 * V, destino: bus });
      chiado({ t, duracao: 0.03, volume: 0.12 * V, tipo: 'lowpass', freq: 1800, destino: bus });
    }
    if (c === 3 || c === 5 || c === 7) tom({ t, freq: c === 5 ? 310 : 392, freqFim: c === 5 ? 240 : 310, duracao: 0.07, volume: 0.17 * V, tipo: 'triangle', destino: bus }); // bongos
    chiado({ t, duracao: naBatida ? 0.03 : 0.06, ataque: 0.01, volume: (naBatida ? 0.05 : 0.09) * V, tipo: 'highpass', freq: 6800, destino: bus });
    if (c === 0 || c === 3 || c === 6) tom({ t, freq: acorde.baixo * (c === 3 ? 1.5 : 1), tipo: 'triangle', duracao: dur * 1.8, volume: 0.28 * V, destino: bus });
    const nota = MELODIA_CANOA[(compasso - 1) % 8][c];
    if (nota !== null) for (const [k, v, d] of [[1, 0.15, 0.24], [3.93, 0.05, 0.05]]) tom({ t, freq: semitons(nota) * k, ataque: 0.002, duracao: d, volume: v * V, destino: marimba });
    if (c === 0 || c === 4) { const f = semitons(FLAUTA_CANOA[(compasso - 1) % 8][c / 4]) * 2; tom({ t, freq: f * 0.94, freqFim: f, ataque: 0.05, duracao: dur * 3.4, volume: 0.07 * V, destino: flauta }); chiado({ t, duracao: dur * 2, ataque: 0.05, volume: 0.03 * V, tipo: 'bandpass', freq: f, q: 5, destino: flauta }); }
    if (c === 2 || c === 3 || c === 6) for (const f of acorde.notas) tom({ t, freq: f * 2, tipo: 'sawtooth', ataque: 0.012, duracao: dur * (c === 6 ? 1.3 : 0.6), volume: 0.055 * V, filtro: 2300, destino: metais });
    if (naBatida) for (const d of [0, 0.012]) chiado({ t: t + d, duracao: 0.08, volume: 0.17 * V, tipo: 'bandpass', freq: 1700, q: 0.9, destino: palmas });
    if (c === 7) tom({ t, freq: 1318.5, duracao: 0.07, volume: 0.08 * V, tipo: 'triangle', destino: palmas });
  }

  /* Limpa-Vidros Maluco: trabalhar a cantar. Tuba e estalinhos de dedos, a esponja a chiar nos contratempos e um
   * xilofone. O assobio entra ao fim de um quarto do prédio, os metais a meio e as palmas perto do terraço. */
  const MELODIA_VIDROS = [ // semitons acima de Dó
    [4, null, 7, null, 12, null, 7, 4], [2, null, 7, null, 11, null, 7, null], [0, null, 4, null, 9, null, 4, 0], [5, null, 9, null, 12, 9, 5, null],
    [7, 7, null, 7, 4, null, 0, null], [11, 11, null, 11, 7, null, 2, null], [12, null, 9, null, 4, null, 9, null], [9, null, 5, null, 7, null, 11, null],
  ];
  const ASSOBIO_VIDROS = [[16, 12], [14, 11], [12, 16], [17, 21], [19, 16], [19, 14], [16, 12], [17, 14]]; // duas notas por compasso
  function estiloVidros({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    const c = passo % 8, [xilofone, assobio, metais, palmas] = [0, 1, 2, 3].map(nodoCamada), semitons = (n) => 523.25 * 2 ** (n / 12);
    if (c === 0 || c === 4) { // tuba: fundamental e quinta
      const f = acorde.baixo * (c ? 1.5 : 1);
      tom({ t, freq: f * 1.12, freqFim: f, tipo: 'triangle', ataque: 0.01, duracao: dur * 1.7, volume: 0.4 * V, destino: bus });
      tom({ t, freq: 130, freqFim: 48, duracao: 0.13, volume: 0.36 * V, destino: bus });
    }
    if (naBatida && posicao % 2) { chiado({ t, duracao: 0.045, volume: 0.34 * V, tipo: 'bandpass', freq: 2300, q: 2.2, destino: bus }); tom({ t, freq: 1500, freqFim: 900, duracao: 0.03, volume: 0.1 * V, destino: bus }); } // dedos
    if (!naBatida) chiado({ t, duracao: dur * 0.85, ataque: dur * 0.3, volume: 0.13 * V, tipo: 'bandpass', freq: c % 4 === 1 ? 2100 : 3600, freqFim: c % 4 === 1 ? 3600 : 2100, q: 1.6, destino: bus }); // esponja: vai e vem
    const nota = MELODIA_VIDROS[(compasso - 1) % 8][c];
    if (nota !== null) for (const [k, v, d] of [[1, 0.16, 0.2], [3, 0.06, 0.07], [6.1, 0.03, 0.03]]) tom({ t, freq: semitons(nota) * k, ataque: 0.002, duracao: d, volume: v * V, destino: xilofone });
    if (c === 0 || c === 4) { const f = semitons(ASSOBIO_VIDROS[(compasso - 1) % 8][c / 4]); tom({ t, freq: f * 0.95, freqFim: f, ataque: 0.06, duracao: dur * 3.5, volume: 0.1 * V, destino: assobio }); chiado({ t, duracao: dur * 2.6, ataque: 0.05, volume: 0.03 * V, tipo: 'bandpass', freq: f, q: 9, destino: assobio }); }
    if (c === 1 || c === 3 || c === 6) for (const f of acorde.notas) tom({ t, freq: f * 2, tipo: 'sawtooth', ataque: 0.01, duracao: dur * (c === 6 ? 1.2 : 0.5), volume: 0.055 * V, filtro: 2200, destino: metais });
    if (naBatida && posicao % 2) for (const d of [0, 0.011]) chiado({ t: t + d, duracao: 0.09, volume: 0.2 * V, tipo: 'bandpass', freq: 1600, q: 0.9, destino: palmas });
    if (c % 2 === 1) tom({ t, freq: 2093 * (c % 4 === 1 ? 1 : 1.25), duracao: 0.08, volume: 0.045 * V, tipo: 'triangle', destino: palmas });
  }

  /* Mansão Maluca: mistério a brincar, em Lá menor. Um baixo em bicos de pés, o tiquetaque de um relógio e um xilofone
   * de ossos. O órgão entra na segunda sala, uma nota que desliza (como um teremim) na terceira e a bateria na quarta. */
  const BAIXO_MANSAO = [0, 0, 5, -5, -4, 5, -5, 0];
  const MELODIA_MANSAO = [ // semitons acima de Lá
    [0, null, 3, null, 7, null, 8, 7], [0, 3, 7, 3, 12, null, 11, null], [5, null, 8, null, 12, null, 8, 5], [11, null, 7, null, 2, null, 4, null],
    [8, null, 12, null, 15, null, 12, null], [5, 8, 12, 8, 5, null, 3, null], [11, 11, null, 11, 8, null, 7, null], [12, null, 7, null, 0, null, null, null],
  ];
  const TEREMIM_MANSAO = [[12, 15], [19, 15], [17, 20], [16, 14], [15, 20], [17, 12], [14, 11], [12, 7]]; // duas notas por compasso
  function estiloMansao({ passo, t, dur, bus, V, compasso, naBatida, posicao }) {
    const c = passo % 8, k = (compasso - 1) % 8, raiz = BAIXO_MANSAO[k], [ossos, orgao, teremim, bateria] = [0, 1, 2, 3].map(nodoCamada), nota = (n, base = 440) => base * 2 ** (n / 12);
    if (naBatida) { // baixo: fundamental e quinta
      const f = nota(raiz + (posicao % 2 ? 7 : 0), 110);
      tom({ t, freq: f * 1.06, freqFim: f, tipo: 'triangle', ataque: 0.006, duracao: 0.24, volume: 0.44 * V, destino: bus });
      tom({ t, freq: f * 2, tipo: 'triangle', ataque: 0.004, duracao: 0.1, volume: 0.12 * V, destino: bus });
    }
    chiado({ t, duracao: 0.025, volume: (naBatida ? 0.24 : 0.13) * V, tipo: 'bandpass', freq: naBatida ? 2600 : 1900, q: 7, destino: bus }); // tiquetaque
    const n = MELODIA_MANSAO[k][c];
    if (n !== null) for (const [m, v, d] of [[1, 0.19, 0.16], [2.76, 0.08, 0.07], [5.4, 0.04, 0.03]]) tom({ t, freq: nota(n) * m, ataque: 0.002, duracao: d, volume: v * V, destino: ossos });
    if (c === 1 || c === 3 || c === 7) for (const i of [0, raiz === -5 || raiz === -4 ? 4 : 3, 7]) { // acordes do órgão nos contratempos
      tom({ t, freq: nota(raiz + i, 220), tipo: 'square', ataque: 0.012, duracao: dur * 0.75, volume: 0.045 * V, filtro: 1500, destino: orgao });
      tom({ t, freq: nota(raiz + i), ataque: 0.012, duracao: dur * 0.75, volume: 0.04 * V, destino: orgao });
    }
    if (c === 0 || c === 4) { // duas vozes quase iguais, para a nota tremer
      const f = nota(TEREMIM_MANSAO[k][c / 4]);
      for (const d of [1, 1.0065]) tom({ t, freq: f * 0.9 * d, freqFim: f * d, ataque: 0.09, duracao: dur * 3.7, volume: 0.06 * V, destino: teremim });
    }
    if (naBatida && posicao % 2) chiado({ t, duracao: 0.1, volume: 0.22 * V, tipo: 'bandpass', freq: 1500, q: 0.8, destino: bateria });
    if (c === 0 || c === 3 || c === 4) tom({ t, freq: 140, freqFim: 46, duracao: 0.14, volume: 0.32 * V, destino: bateria });
    if (!naBatida) chiado({ t, duracao: 0.035, volume: 0.09 * V, freq: 7500, destino: bateria });
  }

  /* Aquecimento: marcha leve, com contrabaixo, escovinhas e uma marimba a cantar. Dá o tempo sem pressa. */
  const MELODIA_AULA = [ // semitons acima de Dó
    [7, null, 4, 7, 12, null, null, null], [11, null, 7, 11, 14, null, null, null], [9, null, 12, 9, 16, null, 12, null], [14, null, 12, null, 9, null, 5, null],
    [7, null, 4, 7, 12, null, 16, null], [14, null, 11, 7, 11, null, null, null], [12, 12, null, 9, 4, null, 9, null], [5, null, 9, null, 11, null, 7, null],
  ];
  function estiloAula({ passo, t, dur, bus, V, compasso, naBatida, posicao, acorde }) {
    if (naBatida) tom({ t, freq: posicao % 2 ? acorde.baixo * 1.5 : acorde.baixo, tipo: 'triangle', ataque: 0.012, duracao: dur * 1.5, volume: 0.36 * V, destino: bus });
    if (naBatida && posicao % 2 === 0) tom({ t, freq: 118, freqFim: 48, duracao: 0.12, volume: 0.28 * V, destino: bus });
    chiado({ t, duracao: naBatida && posicao % 2 ? 0.11 : 0.04, volume: (naBatida && posicao % 2 ? 0.12 : 0.05) * V, tipo: 'bandpass', freq: 5200, q: 0.6, destino: bus });
    if (!naBatida) for (const f of acorde.notas) tom({ t, freq: f * 2, tipo: 'triangle', ataque: 0.008, duracao: dur * 0.6, volume: 0.035 * V, destino: bus });
    const nota = MELODIA_AULA[(compasso - 1) % 8][passo % 8];
    if (nota === null) return;
    const f = 523.25 * 2 ** (nota / 12);
    for (const [k, v, d] of [[1, 0.17, 0.3], [4, 0.035, 0.09]]) tom({ t, freq: f * k, ataque: 0.003, duracao: d, volume: v * V, destino: bus });
  }

  /* Alongamentos: acordes compridos que respiram, uma harpa muito espaçada e nenhuma bateria. */
  function estiloCalma({ passo, t, dur, bus, V, compasso, acorde }) {
    const c = passo % 8;
    if (c === 0) {
      tom({ t, freq: acorde.baixo, tipo: 'sine', ataque: 0.5, duracao: dur * 9, volume: 0.24 * V, destino: bus });
      for (const f of acorde.notas) for (const d of [0.998, 1.003]) tom({ t, freq: f * d, tipo: 'triangle', ataque: 0.9, duracao: dur * 9, volume: 0.05 * V, filtro: 1300, destino: bus });
    }
    if (c % 2 === 0) tom({ t, freq: acorde.notas[[0, 1, 2, 1][c / 2]] * (compasso % 2 ? 2 : 4), ataque: 0.01, duracao: 1.3, volume: 0.075 * V, destino: bus });
  }

  const ESTILOS = { aula: estiloAula, calma: estiloCalma, pop: estiloPop, feira: estiloFeira, voo: estiloVoo, estadio: estiloEstadio, maestro: estiloMaestro, praia: estiloPraia, museu: estiloMuseu, lua: estiloLua, canoa: estiloCanoa, vidros: estiloVidros, mansao: estiloMansao };

  /* ======================= Ligações ao resto do jogo ======================= */
  // Eventos que já existem: transformam-se em sons sem mexer nos outros módulos
  const SONS_FLASH = { atropelar: 'pow', afogar: 'splash', congelar: 'gelo', queimar: 'queimar', chocolate: 'glup', vai: 'vai', corre: 'vai', buzina: 'buzina', turbo: 'turbo', bloqueado: 'falhou', poder: 'poder', ovelha: 'ovelha' }; // (pelo tipo da mensagem)
  document.addEventListener('sor-flash', (e) => { const n = SONS_FLASH[e.detail.tipo]; if (n) tocar(n); });
  document.addEventListener('saltar', () => tocar('passo'));

  let ultimoHud = {};
  document.addEventListener('sor-hud', (e) => {
    const h = e.detail || {};
    if (h.estado === 'contagem' && h.mensagem !== ultimoHud.mensagem && /^[123]$/.test(h.mensagem || '') && !h.ritmo) tocar('bip');
    if (h.estado === 'fim' && ultimoHud.estado !== 'fim') tocar('resultado');
    ultimoHud = h;
  });
  document.addEventListener('sor-mundo', (e) => { if (e.detail.tipo === 'entrar') tocar('clique'); });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.ecra button')) tocar('clique'); });

  /* Botão do canto e tecla M */
  document.addEventListener('DOMContentLoaded', () => {
    const b = document.getElementById('btn-som');
    if (b) b.addEventListener('click', () => {
      // Se o som ainda estava bloqueado pelo browser, este clique só o liga
      if (ligado && !aTocar()) { desbloquear(); return; }
      definirLigado(!ligado);
    });
    atualizarBotao();
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'm' || e.key === 'M') && !e.repeat && !e.ctrlKey && !e.metaKey) definirLigado(!ligado);
  });

  return {
    tocar, musica, batidaMenu, abafar, adormecer, iniciarRitmo, pararRitmo, camada,
    alternar: () => definirLigado(!ligado),
    get ligado() { return ligado; },
    get desbloqueado() { return aTocar(); },
  };
})();
