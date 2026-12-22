/*
 * corpo-comando.js — "Corpo" do jogador gerado pelo telemóvel (modo COMANDO nos
 * jogos de corpo, ou seja, em todos menos na Rua Maluca).
 *
 * Pensado para jogar SEM OLHAR para o telemóvel (por exemplo com o jogo num
 * cardboard): cada POLEGAR é um braço do boneco.
 *   - metade esquerda do ecrã do telemóvel = braço esquerdo; metade direita = braço direito;
 *   - o "joystick" aparece onde o polegar toca: arrastar para CIMA levanta o braço,
 *     para FORA estica-o para o lado, na diagonal fica a meio; largar = braço em baixo;
 *   - o telemóvel vibra quando o braço muda de zona (baixo / lado / cima), por isso
 *     sente-se a posição sem ver o ecrã.
 *
 * No Segue o Ritmo há também botões para as pernas (levantar o joelho esquerdo, afastar as duas):
 * um toque levanta, outro baixa. O jogo baixa-as depois de cada movimento (baixarPernas), para os
 * polegares só terem de tratar dos braços.
 *
 * Com estes dois vetores constrói-se uma pose com os keypoints do MoveNet (o mesmo
 * formato da câmara, numa imagem 640×480 NÃO espelhada) e publica-se como se viesse
 * da câmara (SOR.detetorPose.publicar), 30× por segundo. Assim o boneco e os jogos
 * funcionam sem saber que é o telemóvel. Enquanto está ligado, as poses da
 * câmara verdadeira são ignoradas (detetor-pose.js).
 *
 * Mensagem do telemóvel: { tipo: 'bracos', esq: { x, y }, dir: { x, y }, perna }
 *   x: −1 (para a esquerda do ecrã) … 1 · y: −1 (baixo) … 1 (cima); { 0, 0 } = sem dedo.
 *   perna: '' (no chão) | 'joelho' | 'afastadas'
 * Mensagem para o telemóvel: { tipo: 'perna', qual: '' } (o jogo baixou as pernas).
 */
SOR.corpoComando = (function () {
  // Esqueleto base (como o simulador): o lado esquerdo da pessoa fica à DIREITA da imagem
  const BASE = {
    nose: [320, 100], left_eye: [332, 90], right_eye: [308, 90],
    left_ear: [345, 98], right_ear: [295, 98],
    left_shoulder: [370, 160], right_shoulder: [270, 160],
    left_hip: [350, 300], right_hip: [290, 300],
    left_knee: [352, 390], right_knee: [288, 390],
    left_ankle: [354, 470], right_ankle: [286, 470],
  };
  const BRACO = 140;                       // comprimento do braço (px na imagem)
  const PERNAS = {                         // o que muda em relação à base
    '': {},
    joelho: { left_knee: [365, 320], left_ankle: [385, 395] },
    afastadas: { left_knee: [390, 390], right_knee: [250, 390], left_ankle: [420, 470], right_ankle: [220, 470] },
  };

  let ativo = false;
  let relogio = null;
  const alvo = { esq: { x: 0, y: 0 }, dir: { x: 0, y: 0 } };   // pedido pelo telemóvel
  const atual = { esq: { x: 0, y: -1 }, dir: { x: 0, y: -1 } }; // direção suavizada do braço
  let perna = '';
  let aBaixar = false;                     // o jogo baixou as pernas e o telemóvel ainda não soube
  const pernas = {};                       // posição suavizada dos joelhos e dos tornozelos
  for (const k of ['left_knee', 'right_knee', 'left_ankle', 'right_ankle']) pernas[k] = [...BASE[k]];

  /** Direção do braço a partir do polegar (sem dedo / pouco empurrado = braço em baixo). */
  function direcao(v) {
    const m = Math.hypot(v.x, v.y);
    if (m < 0.3) return { x: 0, y: -1 };
    return { x: v.x / m, y: v.y / m };
  }

  function construirPose() {
    const kp = {};
    for (const [nome, [x, y]] of Object.entries({ ...BASE, ...pernas })) kp[nome] = { x, y, confidence: 0.95 };
    // Braço: ombro → cotovelo (a meio) → pulso, na direção pedida.
    // Na imagem não espelhada: "para fora" do braço esquerdo = x maior; do direito = x menor.
    // O telemóvel dá x no sentido do ECRÃ (esquerda = −1), por isso: pulso.x = ombro.x − x·L.
    for (const [lado, ombro] of [['esq', 'left'], ['dir', 'right']]) {
      const o = kp[`${ombro}_shoulder`], d = atual[lado];
      kp[`${ombro}_elbow`] = { x: o.x - d.x * BRACO * 0.5, y: o.y - d.y * BRACO * 0.5, confidence: 0.95 };
      kp[`${ombro}_wrist`] = { x: o.x - d.x * BRACO, y: o.y - d.y * BRACO, confidence: 0.95 };
    }
    const pose = { keypoints: Object.entries(kp).map(([name, p]) => ({ name, ...p })) };
    Object.assign(pose, kp);
    return pose;
  }

  function passo() {
    for (const lado of ['esq', 'dir']) {
      const d = direcao(alvo[lado]);
      // Suaviza RODANDO o braço (por ângulo), e quando é preciso dar meia volta
      // (de baixo para cima) roda por FORA do corpo, como um braço a sério.
      const a = Math.atan2(atual[lado].y, atual[lado].x);
      let dif = Math.atan2(d.y, d.x) - a;
      dif = Math.atan2(Math.sin(dif), Math.cos(dif));
      if (Math.abs(dif) > Math.PI - 0.35) dif = (lado === 'esq' ? -1 : 1) * Math.abs(dif); // esq: por x<0; dir: por x>0
      const nova = a + dif * 0.45;
      atual[lado].x = Math.cos(nova);
      atual[lado].y = Math.sin(nova);
    }
    for (const [k, p] of Object.entries(pernas)) {
      const [x, y] = PERNAS[perna][k] || BASE[k];
      p[0] += (x - p[0]) * 0.35;
      p[1] += (y - p[1]) * 0.35;
    }
    SOR.detetorPose.publicar(construirPose(), performance.now(), 'comando');
  }

  document.addEventListener('sor-comando', (e) => {
    const m = e.detail;
    if (!ativo || m.tipo !== 'bracos') return;
    alvo.esq = m.esq || { x: 0, y: 0 };
    alvo.dir = m.dir || { x: 0, y: 0 };
    if (!m.perna) aBaixar = false;
    perna = !aBaixar && PERNAS[m.perna] ? m.perna : '';
  });

  return {
    ligar() {
      if (ativo) return;
      ativo = true;
      alvo.esq = { x: 0, y: 0 }; alvo.dir = { x: 0, y: 0 };
      perna = ''; aBaixar = false;
      relogio = setInterval(passo, 33);
    },
    desligar() {
      ativo = false;
      clearInterval(relogio);
      relogio = null;
    },
    /** Põe as pernas no chão, aqui e no telemóvel. */
    baixarPernas() {
      if (!perna) return;
      perna = '';
      aBaixar = true;
      SOR.escolha.enviar({ tipo: 'perna', qual: '' });
    },
    get ativo() { return ativo; },
  };
})();
