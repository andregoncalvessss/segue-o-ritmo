/*
 * main.js — Arranque, fluxo entre menus e mini jogos, e HUD.
 *
 * Fluxo:
 *   Escolha (gestos | comando) →
 *   Menu principal ─ JOGAR → Dificuldade → Modo (de pé / sentado) → Mini jogos → Capa → Jogo
 *                 └ INSTRUÇÕES                                                    Fim → outra vez / menu
 *
 * Cena 3D por trás de cada ecrã:
 *   'espelho'  menus: o boneco de frente imita o jogador, no relvado
 *   'montra'   capa da Rua Maluca: o mundo do jogo mexe-se sozinho
 *   'jogo'     a jogar (boneco de costas)
 *
 * Opções no endereço (úteis para testar):
 *   ?simular                 poses falsas, sem câmara (ver simulador.js)
 *   ?dificuldade=facil       valor inicial da dificuldade (facil | media | dificil)
 *   ?sentado                 começa no modo sentado
 *
 * Teclas de desenvolvimento: S = de pé/sentado | D = debug | R = recomeçar (fim do jogo)
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const simular = params.has('simular');
  let dificuldade = ['facil', 'media', 'dificil'].includes(params.get('dificuldade')) ? params.get('dificuldade') : 'media';
  let modoAtual = params.has('sentado') ? 'sentado' : 'pe';
  // Como se controla o jogo: 'gestos' (só o corpo) ou 'comando' (telemóvel). Escolhido no 1.º ecrã.
  let modoControlo = null;

  const els = {
    estado: $('estado'), estadoMenu: $('estado-menu'), flash: $('flash'),
    mensagem: $('mensagem'), painel: $('painel-estrada'), vidas: $('vidas'), pontos: $('pontos'),
    dica: $('dica-estrada'),
    video: $('video'), canvas: $('esqueleto'), canvasEscolha: $('esqueleto-escolha'),
    debug: $('debug'), avatar: $('avatar'),
    jogoEstrada: $('jogo-estrada'), cenarioEspelho: $('cenario-espelho'),
  };
  const estrada = () => els.jogoEstrada.components['jogo-estrada'];

  if (simular) $('aviso-simular').textContent = 'MODO SIMULAÇÃO';

  /* ---------------- Cena 3D por trás de cada ecrã ---------------- */
  function cena(modo) {
    if (modo === 'espelho') {
      els.jogoEstrada.setAttribute('jogo-estrada', { ativo: false, montra: false });
      els.cenarioEspelho.setAttribute('visible', true);
      els.avatar.setAttribute('avatar-pose', 'deCostas', false);
      els.painel.classList.add('escondido');
    } else if (modo === 'montra') {
      els.cenarioEspelho.setAttribute('visible', false);
      els.jogoEstrada.setAttribute('jogo-estrada', { ativo: false, montra: true, dificuldade, modo: modoAtual });
    } else if (modo === 'jogo') {
      els.cenarioEspelho.setAttribute('visible', false);
      els.avatar.setAttribute('avatar-pose', 'deCostas', true);
      els.painel.classList.remove('escondido');
      els.jogoEstrada.setAttribute('jogo-estrada', { ativo: true, montra: false, dificuldade, modo: modoAtual });
    }
  }

  // Cada ecrã escolhe a sua cena
  SOR.menu.aoMudar = (id) => {
    if (id === 'ecra-rua') cena('montra');
    else if (id && id !== 'ecra-fim') cena('espelho');
    marcarEscolhas();
  };

  /** Pinta de amarelo a dificuldade e o modo escolhidos. */
  function marcarEscolhas() {
    document.querySelectorAll('[data-acao="dificuldade"]').forEach((b) => b.classList.toggle('selecionado', b.dataset.valor === dificuldade));
    document.querySelectorAll('[data-acao="modo"]').forEach((b) => b.classList.toggle('selecionado', b.dataset.valor === modoAtual));
  }

  /* ---------------- Botões dos menus (rato ou mão) ---------------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.ecra button');
    if (!b || b.disabled) return;
    const acao = b.dataset.acao;
    if (acao === 'ir') {
      SOR.menu.mostrar(b.dataset.destino);
    } else if (acao === 'dificuldade') {
      dificuldade = b.dataset.valor;
      SOR.menu.mostrar('ecra-modo');
    } else if (acao === 'modo') {
      modoAtual = b.dataset.valor;
      els.jogoEstrada.setAttribute('jogo-estrada', 'modo', modoAtual);
      SOR.menu.mostrar('ecra-jogos');
    } else if (acao === 'comecar') {
      SOR.menu.mostrar(null);
      cena('jogo');
    } else if (acao === 'repetir') {
      SOR.menu.mostrar(null);
      estrada().comecar();
    }
  });

  /* ---------------- Mensagens grandes ---------------- */
  let temporizadorFlash = null;
  function mostrarFlash(texto) {
    els.flash.textContent = texto;
    els.flash.classList.add('visivel');
    clearTimeout(temporizadorFlash);
    temporizadorFlash = setTimeout(() => els.flash.classList.remove('visivel'), 500);
  }
  document.addEventListener('sor-flash', (e) => mostrarFlash(e.detail.texto));

  /* ---------------- HUD do mini jogo da estrada ---------------- */
  document.addEventListener('sor-hud', (e) => {
    const h = e.detail;
    if (h.estado === 'montra' || h.estado === 'inativo') { els.mensagem.textContent = ''; return; }
    els.vidas.textContent = '❤️'.repeat(Math.max(0, h.vidas)) + '🤍'.repeat(Math.max(0, SOR.config.ESTRADA.VIDAS - h.vidas));
    els.pontos.textContent = h.pontos;
    els.dica.textContent = h.dica + ' para avançar';
    els.mensagem.textContent = h.mensagem || '';
    els.mensagem.classList.toggle('contagem', h.estado === 'contagem');
    // Fim do jogo: botões "Jogar outra vez" e "Menu" por cima do jogo
    if (h.estado === 'fim' && SOR.menu.atual !== 'ecra-fim') SOR.menu.mostrar('ecra-fim');
  });

  /* ---------------- Teclas de desenvolvimento ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.key === 's' || e.key === 'S') {
      modoAtual = modoAtual === 'pe' ? 'sentado' : 'pe';
      els.jogoEstrada.setAttribute('jogo-estrada', 'modo', modoAtual);
      marcarEscolhas();
    }
    if (e.key === 'd' || e.key === 'D') els.debug.classList.toggle('escondido');
    if ((e.key === 'r' || e.key === 'R') && SOR.menu.atual === 'ecra-fim') SOR.menu.mostrar(null);
  });

  /* ---------------- A cada deteção ---------------- */
  let ultimoDebug = 0;
  document.addEventListener('sor-pose', (e) => {
    const { pose, analise, t, largura, altura } = e.detail;
    desenharEsqueleto(els.canvas, pose, largura, altura);
    if (SOR.menu.atual === 'ecra-escolha') desenharEsqueleto(els.canvasEscolha, pose, largura, altura);

    if (!pose) els.estado.textContent = 'Não te vejo… põe-te em frente à câmara';
    else if (!analise) els.estado.textContent = 'Mostra os ombros à câmara';
    else if (modoAtual === 'pe' && !analise.temPernas) els.estado.textContent = 'Afasta-te: preciso de ver os joelhos';
    else els.estado.textContent = 'A ver-te bem ✔';

    if (t - ultimoDebug > 100) {
      ultimoDebug = t;
      const comp = estrada();
      const g = comp && comp.gestor;
      els.debug.textContent =
        `deteções/s: ${simular ? '30 (simulado)' : SOR.detetorPose.deteccoesPorSeg.toFixed(1)}\n` +
        (g ? `gestor: ${g.estado}  candidato: ${g.candidato || '-'}\n` : '') +
        (comp && comp.seletor
          ? `coluna: ${comp.seletor.coluna}  posição: ${(comp.seletor.ultimaPosicao ?? 0).toFixed(2)}  centro: ${comp.seletor.centro.toFixed(2)}\n`
          : '') +
        `poses ativas: ${analise ? SOR.poses.posesAtivas(analise).join(', ') || '-' : '-'}`;
    }
  });

  /* ---------------- Esqueleto 2D na miniatura da câmara ---------------- */
  const LIGACOES = [
    ['left_shoulder', 'right_shoulder'], ['left_hip', 'right_hip'],
    ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'],
    ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'],
    ['left_hip', 'left_knee'], ['left_knee', 'left_ankle'],
    ['right_hip', 'right_knee'], ['right_knee', 'right_ankle'],
  ];
  function desenharEsqueleto(canvas, pose, largura, altura) {
    const ctx = canvas.getContext('2d');
    if (canvas.width !== largura) { canvas.width = largura; canvas.height = altura; }
    ctx.clearRect(0, 0, largura, altura);
    if (simular) { ctx.fillStyle = '#333'; ctx.fillRect(0, 0, largura, altura); }
    if (!pose) return;
    const min = SOR.config.CONFIANCA_MIN;
    ctx.lineWidth = 6; ctx.strokeStyle = '#2ec4b6'; ctx.lineCap = 'round';
    for (const [a, b] of LIGACOES) {
      const p = pose[a], q = pose[b];
      if (!p || !q || p.confidence < min || q.confidence < min) continue;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    ctx.fillStyle = '#ffd23f';
    for (const k of pose.keypoints) {
      if (k.confidence < min) continue;
      ctx.beginPath(); ctx.arc(k.x, k.y, 6, 0, Math.PI * 2); ctx.fill();
    }
  }

  /* ---------------- Arranque ----------------
   * A câmara liga logo ao abrir a página: os menus já se usam com as mãos.
   * Enquanto carrega (ou se falhar), o rato funciona. */
  async function ligarCamara() {
    if (simular) {
      SOR.simulador.iniciar();
      els.estadoMenu.textContent = 'Simulação: tecla 8 = braço esquerdo de lado; rato nos botões';
      return;
    }
    try {
      els.estadoMenu.textContent = 'A ligar a câmara…';
      await SOR.camara.iniciar(els.video);
      els.estadoMenu.textContent = 'A carregar o modelo de poses…';
      SOR.escolha.ligarVideo(els.video.srcObject);
      await SOR.detetorPose.iniciar(els.video);
      els.estadoMenu.textContent = '';
    } catch (erro) {
      console.error(erro);
      els.estadoMenu.textContent = 'Câmara indisponível (' +
        (erro.name === 'NotAllowedError' ? 'sem permissão' : erro.message) + '). Usa o rato.';
    }
  }

  const cenaEl = document.querySelector('a-scene');
  /* ---------------- Gestos ou comando ---------------- */
  function escolherGestos() {
    modoControlo = 'gestos';
    SOR.menu.mostrar('ecra-principal');
  }
  function escolherComando() {
    modoControlo = 'comando';
    SOR.menu.mostrar('ecra-comando-ligado');
    SOR.escolha.enviar({ tipo: 'layout', layout: 'conduzir' });
  }
  // Provisório: mostra o que chega do telemóvel (até o mundo com o carro estar feito)
  document.addEventListener('sor-comando', (e) => {
    const m = e.detail;
    if (SOR.menu.atual !== 'ecra-comando-ligado') return;
    if (m.tipo === 'comando') {
      $('ultimo-comando').textContent =
        `Joystick: x ${m.x.toFixed(2)}  y ${m.y.toFixed(2)}` + (m.a ? '  [A]' : '') + (m.b ? '  [B]' : '');
    } else if (m.tipo === 'botao') {
      $('ultimo-comando').textContent = `Botão: ${m.botao}`;
    }
  });
  // Se o telemóvel se desligar no modo comando, volta à escolha (o mesmo código continua válido)
  document.addEventListener('sor-comando-desligado', () => {
    if (modoControlo === 'comando') { modoControlo = null; SOR.menu.mostrar('ecra-escolha'); }
  });

  const arrancar = () => {
    SOR.menu.mostrar('ecra-escolha');
    SOR.escolha.iniciar({ aoEscolherGestos: escolherGestos, aoEscolherComando: escolherComando });
    ligarCamara();
  };
  if (cenaEl.hasLoaded) arrancar(); else cenaEl.addEventListener('loaded', arrancar);
})();
