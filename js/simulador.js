/*
 * simulador.js — Gera poses falsas, no mesmo formato do ml5, para testar o
 * jogo SEM câmara (ativa-se abrindo index.html?simular).
 *
 * Serve para desenvolver/depurar (e para demonstrar o jogo num computador sem
 * webcam). NÃO é usado no jogo normal.
 *
 * Teclas: 0 neutro | 1 joelho esq | 2 joelho dir | 3 duas mãos no ar
 *         4 posição T | 5 estrela | 6 braço esq cima | 7 braço dir cima
 *         8 braço esq para o lado | 9 braço dir para o lado
 *         Q posição T com o joelho esquerdo levantado (perna esquerda, no Segue o Ritmo)
 *         A alterna joelhos automaticamente (marcha)
 *         ← → desloca o corpo para a esquerda/direita (escolher coluna)
 */
SOR.simulador = (function () {
  // Esqueleto base em píxeis de uma imagem 640x480 NÃO espelhada:
  // o lado esquerdo da pessoa aparece à DIREITA da imagem (x maior).
  const BASE = {
    nose: [320, 100], left_eye: [332, 90], right_eye: [308, 90],
    left_ear: [345, 98], right_ear: [295, 98],
    left_shoulder: [370, 160], right_shoulder: [270, 160],
    left_elbow: [385, 230], right_elbow: [255, 230],
    left_wrist: [390, 300], right_wrist: [250, 300],
    left_hip: [350, 300], right_hip: [290, 300],
    left_knee: [352, 390], right_knee: [288, 390],
    left_ankle: [354, 470], right_ankle: [286, 470],
  };

  // Alterações à base para cada pose
  const POSES = {
    neutro: {},
    joelhoEsq: { left_knee: [365, 320], left_ankle: [385, 395] },
    joelhoDir: { right_knee: [275, 320], right_ankle: [255, 395] },
    maos: { left_elbow: [395, 110], left_wrist: [400, 45], right_elbow: [245, 110], right_wrist: [240, 45] },
    t: { left_elbow: [440, 162], left_wrist: [510, 165], right_elbow: [200, 162], right_wrist: [130, 165] },
    estrela: {
      left_elbow: [425, 105], left_wrist: [470, 55], right_elbow: [215, 105], right_wrist: [170, 55],
      left_knee: [390, 390], right_knee: [250, 390], left_ankle: [420, 470], right_ankle: [220, 470],
    },
    bracoEsq: { left_elbow: [395, 110], left_wrist: [400, 45] },
    bracoDir: { right_elbow: [245, 110], right_wrist: [240, 45] },
    ladoEsq: { left_elbow: [440, 162], left_wrist: [510, 165] },   // braço esquerdo para o lado
    ladoDir: { right_elbow: [200, 162], right_wrist: [130, 165] },  // braço direito para o lado
  };
  POSES.perna = { ...POSES.t, ...POSES.joelhoEsq };
  const TECLAS = { 0: 'neutro', 1: 'joelhoEsq', 2: 'joelhoDir', 3: 'maos', 4: 't', 5: 'estrela', 6: 'bracoEsq', 7: 'bracoDir', 8: 'ladoEsq', 9: 'ladoDir', q: 'perna', Q: 'perna' };

  let parado = false;   // modo comando: o "corpo" deixa de contar
  let alvo = 'neutro';
  let atual = {};       // posições atuais (interpoladas)
  let marcha = false;   // alternância automática de joelhos
  let deslocAlvo = 0;   // deslocamento lateral pedido (píxeis da imagem)
  let desloc = 0;       // deslocamento lateral atual (suavizado)

  for (const [nome, xy] of Object.entries(BASE)) atual[nome] = [...xy];

  function construirPose() {
    // Junta pequeno ruído para imitar o "tremor" real do MoveNet
    const keypoints = Object.entries(atual).map(([name, [x, y]]) => ({
      name,
      x: x + desloc + (Math.random() - 0.5) * 3,
      y: y + (Math.random() - 0.5) * 3,
      confidence: 0.9,
    }));
    const pose = { keypoints };
    for (const k of keypoints) pose[k.name] = { x: k.x, y: k.y, confidence: k.confidence };
    return pose;
  }

  /** A mesma pessoa mais pequena e chegada para um lado (dx em px da imagem). */
  function aoLado(dx) {
    const pose = construirPose();
    for (const k of pose.keypoints) {
      Object.assign(k, { x: 320 + dx + (k.x - 320) * 0.72, y: 90 + k.y * 0.72 });
      Object.assign(pose[k.name], { x: k.x, y: k.y });
    }
    return pose;
  }

  function iniciar() {
    document.addEventListener('keydown', (e) => {
      if (TECLAS[e.key]) { alvo = TECLAS[e.key]; marcha = false; }
      if (e.key === 'a' || e.key === 'A') marcha = !marcha;
      // A imagem da câmara NÃO está espelhada: ir para a direita do jogador
      // (direita do ecrã) é diminuir o x.
      if (e.key === 'ArrowRight') deslocAlvo = Math.max(-140, deslocAlvo - 140);
      if (e.key === 'ArrowLeft') deslocAlvo = Math.min(140, deslocAlvo + 140);
    });

    let ultimo = performance.now();
    setInterval(() => {
      const t = performance.now();
      const dt = t - ultimo;
      ultimo = t;

      if (marcha) {
        // Ciclo de 1400 ms (~1,4 passos/s, ritmo de marcha real): esq → neutro → dir → neutro
        const fase = Math.floor(t / 350) % 4;
        alvo = ['joelhoEsq', 'neutro', 'joelhoDir', 'neutro'][fase];
      }

      // Aproxima cada keypoint da pose alvo (movimento suave, ~100 ms)
      const k = SOR.utils.fatorSuavizacao(dt, 60);
      desloc += (deslocAlvo - desloc) * k;
      const destino = { ...BASE, ...POSES[alvo] };
      for (const nome of Object.keys(atual)) {
        atual[nome][0] += (destino[nome][0] - atual[nome][0]) * k;
        atual[nome][1] += (destino[nome][1] - atual[nome][1]) * k;
      }
      if (parado) return;
      if (SOR.detetorPose.aDois) SOR.detetorPose.publicarDois([145, -145].map(aoLado), t); // no jogo a dois, os dois fazem o mesmo
      else SOR.detetorPose.publicar(construirPose(), t);
    }, 33); // ~30 deteções por segundo, como a câmara real
  }

  return { iniciar, set parado(v) { parado = !!v; }, get poseAtual() { return alvo; } };
})();
