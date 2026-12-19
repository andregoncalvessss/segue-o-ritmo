/*
 * audio.js — Som do jogo, com a Web Audio API do browser (sem bibliotecas).
 *
 *  - Efeitos: ficheiros da v1 (clique, acerto, erro, pontuação) e sons gerados
 *    na hora (passo, buzina, sino do comboio, splash, contagem, parede…).
 *  - Música:
 *      'menu'  = somdefundo.mp3 da v1, em ciclo (mapa, menus e Rua Maluca);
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
  let fonteMenu = null, ganhoMenu = null;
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
    mestre.connect(ctx.destination);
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

  function chiado({ t, duracao = 0.1, volume = 0.2, tipo = 'highpass', freq = 6000, freqFim, q = 0.8, destino }) {
    const s = ctx.createBufferSource();
    s.buffer = ruido;
    const f = ctx.createBiquadFilter();
    f.type = tipo; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqFim) f.frequency.exponentialRampToValueAtTime(freqFim, t + duracao);
    const g = ctx.createGain();
    envelope(g, t, 0.003, duracao, volume);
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

  /* Efeitos disponíveis em tocar(nome) */
  const EFEITOS = {
    clique: () => ficheiro('clique', 0.8),
    acerto: () => ficheiro('acerto', 0.9),
    erro: () => ficheiro('erro', 0.7),
    resultado: () => ficheiro('resultado', 0.7),
    passo: (t) => tom({ t, freq: 520, freqFim: 820, duracao: 0.08, volume: 0.18, tipo: 'triangle' }),
    bip: (t) => tom({ t, freq: 660, duracao: 0.14, volume: 0.25 }),
    vai: (t) => { tom({ t, freq: 990, duracao: 0.35, volume: 0.28 }); tom({ t, freq: 1485, duracao: 0.35, volume: 0.08 }); },
    buzina: (t) => {
      tom({ t, freq: 440, duracao: 0.16, volume: 0.15, tipo: 'square', filtro: 1800 });
      tom({ t: t + 0.18, freq: 440, duracao: 0.22, volume: 0.15, tipo: 'square', filtro: 1800 });
      tom({ t, freq: 554, duracao: 0.16, volume: 0.1, tipo: 'square', filtro: 1800 });
      tom({ t: t + 0.18, freq: 554, duracao: 0.22, volume: 0.1, tipo: 'square', filtro: 1800 });
    },
    comboio: (t) => { // sino da passagem de nível: "dlim-dlim"
      for (const d of [0, 0.32, 0.64]) {
        tom({ t: t + d, freq: 1175, duracao: 0.3, volume: 0.14 });
        tom({ t: t + d, freq: 1760, duracao: 0.22, volume: 0.06 });
      }
    },
    splash: (t) => chiado({ t, duracao: 0.45, volume: 0.35, tipo: 'bandpass', freq: 2200, freqFim: 300, q: 1.2 }),
    pow: (t) => { tom({ t, freq: 220, freqFim: 60, duracao: 0.25, volume: 0.35, tipo: 'square', filtro: 900 }); chiado({ t, duracao: 0.15, volume: 0.25, tipo: 'lowpass', freq: 1500 }); },
    parede: (t) => chiado({ t, duracao: 0.35, volume: 0.18, tipo: 'bandpass', freq: 300, freqFim: 2000, q: 1.5 }),
    perfeito: (t) => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tom({ t: t + i * 0.06, freq: f, duracao: 0.18, volume: 0.16, tipo: 'triangle' })),
    boa: (t) => [659.25, 783.99].forEach((f, i) => tom({ t: t + i * 0.08, freq: f, duracao: 0.18, volume: 0.16, tipo: 'triangle' })),
    falhou: (t) => { tom({ t, freq: 330, freqFim: 140, duracao: 0.35, volume: 0.2, tipo: 'sawtooth', filtro: 1200 }); chiado({ t, duracao: 0.2, volume: 0.2, tipo: 'lowpass', freq: 900 }); },
    confirmar: (t) => tom({ t, freq: 880, duracao: 0.1, volume: 0.14, tipo: 'triangle' }),
  };

  function tocar(nome) {
    criar();
    if (!aTocar() || !ligado) return;
    const efeito = EFEITOS[nome];
    if (efeito) efeito(ctx.currentTime + 0.01);
  }
  document.addEventListener('sor-som', (e) => e.detail && tocar(e.detail.nome));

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

  function iniciarRitmo(bpm, t0) {
    pararRitmo();
    criar();
    ritmo = { bpm, t0, passo: null, desvio: null };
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

  /* ======================= Ligações ao resto do jogo ======================= */
  // Eventos que já existem: transformam-se em sons sem mexer nos outros módulos
  const SONS_FLASH = { 'POW!': 'pow', 'SPLASH!': 'splash', 'VAI!': 'vai', 'BIP BIP!': 'buzina', 'EM BREVE!': 'falhou' };
  document.addEventListener('sor-flash', (e) => { const n = SONS_FLASH[e.detail && e.detail.texto]; if (n) tocar(n); });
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
    tocar, musica, abafar, iniciarRitmo, pararRitmo,
    alternar: () => definirLigado(!ligado),
    get ligado() { return ligado; },
    get desbloqueado() { return aTocar(); },
  };
})();
