/*
 * esqueleto.js — Desenha num canvas o corpo que a câmara está a ver (os pontos do ml5): braços e
 * pernas grossos, com contorno, e a cabeça da personagem escolhida por cima da do jogador.
 *
 * É assim que se percebe, de longe, o que o jogo vê: na miniatura da câmara e nos menus (main.js)
 * e no ecrã PREPARA-TE (calibracao.js), que também usa a silhueta.
 *
 *   SOR.esqueleto.desenhar(ctx, pose, { cor: '#7ae582', escala: 1.7 })
 *       escala: 1 = canvas mostrado quase em tamanho real; mais, para se ver bem numa miniatura
 *   SOR.esqueleto.silhueta(largura, altura, 'inteiro' | 'bracos', cor)
 *       canvas com o contorno de uma pessoa e o resto da imagem escurecido: é onde o jogador tem
 *       de caber ('bracos' = mais de perto, da cintura para cima). Com um 5.º argumento true, só o
 *       interior, todo pintado
 */
SOR.esqueleto = (function () {
  const AZUL = '#0d1430', AMARELO = '#ffd23f', VOLTA = Math.PI * 2;
  const LIGACOES = [
    ['left_shoulder', 'right_shoulder'], ['left_hip', 'right_hip'],
    ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'],
    ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'],
    ['left_hip', 'left_knee'], ['left_knee', 'left_ankle'],
    ['right_hip', 'right_knee'], ['right_knee', 'right_ankle'],
  ];
  const JUNTAS = [...new Set(LIGACOES.flat())];
  const cabeca = () => document.querySelector('img.retrato-jogador'); // (retratos.js mantém-na atualizada)

  function desenhar(ctx, pose, { cor = '#4cc9f0', escala = 1 } = {}) {
    if (!pose) return;
    const min = SOR.config.CONFIANCA_MIN, ve = (nome) => !!pose[nome] && pose[nome].confidence >= min;
    ctx.lineCap = ctx.lineJoin = 'round';

    const ossos = new Path2D();
    for (const [a, b] of LIGACOES) {
      if (ve(a) && ve(b)) { ossos.moveTo(pose[a].x, pose[a].y); ossos.lineTo(pose[b].x, pose[b].y); }
    }
    for (const [tinta, grossura] of [[AZUL, 19], [cor, 11]]) {
      ctx.strokeStyle = tinta; ctx.lineWidth = grossura * escala;
      ctx.stroke(ossos);
    }
    for (const nome of JUNTAS) {
      if (!ve(nome)) continue;
      ctx.beginPath();
      ctx.arc(pose[nome].x, pose[nome].y, (nome.endsWith('wrist') ? 17 : 9) * escala, 0, VOLTA);
      ctx.fillStyle = AMARELO; ctx.fill();
      ctx.strokeStyle = AZUL; ctx.lineWidth = 4.5 * escala; ctx.stroke();
    }

    const img = cabeca();
    if (!ve('nose') || !img || !img.naturalWidth) return;
    // Do tamanho da cabeça do jogador: a medida é a largura dos ombros (ou a altura do pescoço, se estiver de lado)
    const e = pose.left_shoulder, d = pose.right_shoulder, n = pose.nose;
    const lado = 1.6 * Math.max(Math.abs(e.x - d.x), Math.abs((e.y + d.y) / 2 - n.y));
    ctx.drawImage(img, n.x - lado / 2, n.y - lado * 0.56, lado, lado);
  }

  /* ---------------- Silhueta ----------------
   * Numa imagem com 480 de altura; x a contar do meio, só do lado direito (o outro é igual).
   * [grossura do traço, pontos] */
  const PERNAS = [[40, [[26, 298], [32, 388], [36, 456]]], [28, [[36, 458], [50, 464]]]];
  const TRONCO = [[46, [[0, 172], [44, 172]]], [54, [[28, 178], [23, 296]]], [30, [[0, 110], [0, 170]]], [60, [[0, 180], [0, 290]]]];
  const FORMAS = {
    inteiro: { zoom: 1, tracos: [...TRONCO, ...PERNAS, [31, [[54, 174], [74, 236], [80, 300]]]] },
    // De perto: os ombros descem, para haver lugar para levantar os braços
    bracos: { zoom: 1.7, tracos: [...TRONCO, ...PERNAS, [31, [[54, 174], [92, 214], [112, 146]]]] },
  };
  const OMBROS = 172, OMBROS_PERTO = 236, CABECA = [92, 35]; // y e raio
  const feitas = {};

  function silhueta(largura, altura, forma, cor, cheia = false) {
    const chave = [largura, altura, forma, cor, cheia].join();
    if (feitas[chave]) return feitas[chave];
    const c = document.createElement('canvas'), g = c.getContext('2d'), { zoom, tracos } = FORMAS[forma];
    c.width = largura; c.height = altura;
    if (!cheia) { g.fillStyle = 'rgba(13,20,48,0.5)'; g.fillRect(0, 0, largura, altura); }
    g.translate(largura / 2, 0);
    g.scale(altura / 480, altura / 480);
    g.translate(0, zoom === 1 ? 0 : OMBROS_PERTO - OMBROS * zoom);
    g.scale(zoom, zoom);
    g.lineCap = g.lineJoin = 'round';

    const carimbar = (tinta, rebordo, modo = 'source-over') => {
      g.globalCompositeOperation = modo;
      g.strokeStyle = g.fillStyle = tinta;
      for (const l of [-1, 1]) {
        for (const [grossura, pontos] of tracos) {
          g.lineWidth = grossura + (rebordo * 2) / zoom;
          g.beginPath();
          for (const [x, y] of pontos) g.lineTo(l * x, y);
          g.stroke();
        }
      }
      g.beginPath(); g.arc(0, CABECA[0], CABECA[1] + rebordo / zoom, 0, VOLTA); g.fill();
    };
    if (cheia) carimbar(cor, 0);
    else { carimbar(AZUL, 13); carimbar(cor, 8); carimbar('#000', 0, 'destination-out'); }
    return (feitas[chave] = c);
  }

  return { desenhar, silhueta };
})();
