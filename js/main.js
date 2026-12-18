/*
 * main.js — Arranque do jogo e HUD.
 *
 * Até haver menu (Passo 3), o jogo escolhe-se pelo endereço:
 *   index.html                      → Rua Maluca (mini jogo da estrada), dificuldade média
 *   index.html?dificuldade=facil    → facil | media | dificil
 *   index.html?sentado              → modo mobilidade reduzida (só braços)
 *   index.html?jogo=espelho         → modo espelho do Passo 1 (contador de passos)
 *   index.html?simular              → poses falsas, sem câmara (ver simulador.js)
 *
 * Teclas de desenvolvimento: S = de pé/sentado | D = debug | R = recomeçar (fim do jogo)
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const simular = params.has('simular');
  const jogo = params.get('jogo') === 'espelho' ? 'espelho' : 'estrada';
  const dificuldade = ['facil', 'media', 'dificil'].includes(params.get('dificuldade')) ? params.get('dificuldade') : 'media';
  let modoAtual = params.has('sentado') ? 'sentado' : 'pe';

  const els = {
    inicio: $('ecra-inicio'), botao: $('btn-comecar'), estado: $('estado'),
    passos: $('num-passos'), contador: $('contador'), modo: $('modo'), flash: $('flash'),
    mensagem: $('mensagem'), painel: $('painel-estrada'), vidas: $('vidas'), pontos: $('pontos'),
    dica: $('dica-estrada'),
    video: $('video'), canvas: $('esqueleto'), debug: $('debug'), avatar: $('avatar'),
    jogoEstrada: $('jogo-estrada'), cenarioEspelho: $('cenario-espelho'),
  };

  if (simular) $('aviso-simular').textContent = 'MODO SIMULAÇÃO';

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
    els.vidas.textContent = '❤️'.repeat(Math.max(0, h.vidas)) + '🤍'.repeat(Math.max(0, SOR.config.ESTRADA.VIDAS - h.vidas));
    els.pontos.textContent = h.pontos;
    els.dica.textContent = h.dica + ' para avançar';

    els.mensagem.textContent = h.mensagem || '';
    if (h.estado === 'fim') {
      const sub = document.createElement('small');
      sub.textContent = '🙌 Levanta as duas mãos durante 1 segundo para jogar outra vez';
      els.mensagem.appendChild(sub);
    }
    els.mensagem.classList.toggle('contagem', h.estado === 'contagem');
  });

  /* ---------------- Modo espelho (Passo 1): contador de gestos ---------------- */
  let passos = 0;
  let gestorEspelho = null;
  function criarGestorEspelho() {
    const m = SOR.poses.modos[modoAtual];
    gestorEspelho = new SOR.DetetorGestos({
      gestos: m.gestos,
      eNeutro: m.eNeutro,
      aoDisparar: (id) => {
        passos++;
        els.passos.textContent = passos;
        els.avatar.emit('saltar');
        mostrarFlash(id.endsWith('Esq') ? 'ESQUERDA!' : 'DIREITA!');
      },
    });
  }

  function atualizarModo() {
    els.modo.textContent = `Modo: ${SOR.poses.modos[modoAtual].nome} (tecla S muda)`;
    if (jogo === 'espelho') criarGestorEspelho();
    else els.jogoEstrada.setAttribute('jogo-estrada', 'modo', modoAtual);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 's' || e.key === 'S') {
      modoAtual = modoAtual === 'pe' ? 'sentado' : 'pe';
      atualizarModo();
    }
    if (e.key === 'd' || e.key === 'D') els.debug.classList.toggle('escondido');
  });

  /* ---------------- A cada deteção ---------------- */
  let ultimoDebug = 0;
  document.addEventListener('sor-pose', (e) => {
    const { pose, analise, t, largura, altura } = e.detail;
    if (gestorEspelho) gestorEspelho.atualizar(analise, t);
    desenharEsqueleto(pose, largura, altura);

    if (!pose) els.estado.textContent = 'Não te vejo… põe-te em frente à câmara';
    else if (!analise) els.estado.textContent = 'Mostra os ombros à câmara';
    else if (modoAtual === 'pe' && !analise.temPernas) els.estado.textContent = 'Afasta-te: preciso de ver os joelhos';
    else els.estado.textContent = 'A ver-te bem ✔';

    if (t - ultimoDebug > 100) {
      ultimoDebug = t;
      const comp = els.jogoEstrada.components['jogo-estrada'];
      const g = jogo === 'espelho' ? gestorEspelho : comp && comp.gestor;
      els.debug.textContent =
        `deteções/s: ${simular ? '30 (simulado)' : SOR.detetorPose.deteccoesPorSeg.toFixed(1)}\n` +
        (g ? `gestor: ${g.estado}  candidato: ${g.candidato || '-'}\n` : '') +
        (jogo === 'estrada' && comp && comp.seletor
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
  const ctx = els.canvas.getContext('2d');
  function desenharEsqueleto(pose, largura, altura) {
    if (els.canvas.width !== largura) { els.canvas.width = largura; els.canvas.height = altura; }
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

  /* ---------------- Arranque ---------------- */
  function iniciarJogo() {
    if (jogo === 'espelho') {
      els.contador.classList.remove('escondido');
      criarGestorEspelho();
      return;
    }
    // Rua Maluca: boneco de costas, sem o cenário do espelho
    els.contador.classList.add('escondido');
    els.painel.classList.remove('escondido');
    els.cenarioEspelho.setAttribute('visible', false);
    els.avatar.setAttribute('avatar-pose', 'deCostas', true);
    els.jogoEstrada.setAttribute('jogo-estrada', { ativo: true, montra: false, dificuldade, modo: modoAtual });
  }

  // Menu inicial: na Rua Maluca, o mundo do jogo passa atrás do título
  if (jogo === 'estrada') {
    const cena = document.querySelector('a-scene');
    const ligarMontra = () => {
      els.cenarioEspelho.setAttribute('visible', false);
      els.jogoEstrada.setAttribute('jogo-estrada', { montra: true, dificuldade, modo: modoAtual });
    };
    if (cena.hasLoaded) ligarMontra(); else cena.addEventListener('loaded', ligarMontra);
  }

  atualizarModo();
  els.botao.addEventListener('click', async () => {
    els.inicio.classList.add('escondido');
    document.body.classList.remove('menu-aberto');
    if (simular) {
      SOR.simulador.iniciar();
      iniciarJogo();
      return;
    }
    try {
      els.estado.textContent = 'A ligar a câmara…';
      await SOR.camara.iniciar(els.video);
      els.estado.textContent = 'A carregar o modelo de poses…';
      await SOR.detetorPose.iniciar(els.video);
      iniciarJogo();
    } catch (erro) {
      console.error(erro);
      els.estado.textContent = 'Erro: ' + (erro.name === 'NotAllowedError' ? 'sem permissão para a câmara' : erro.message);
    }
  });
})();
