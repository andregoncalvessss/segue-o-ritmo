/*
 * manequim.js — Uma pessoa desenhada, em frente de uma câmara a fingir.
 *
 * Porquê: o simulador (?simular) inventa os pontos do corpo, por isso não experimenta a parte mais delicada do jogo, que é o
 * modelo (MoveNet) a ver alguém numa imagem. Aqui desenha-se uma pessoa com proporções reais, numa sala, e a imagem segue o
 * caminho da câmara verdadeira: vídeo → worker → modelo → poses → jogo.
 *
 *   ?demo&manequim    o jogador artificial da demonstração mexe o manequim, e é o modelo que tem de perceber o que ele faz
 *   verificar.html    mostra-se ao modelo em quatro poses e mede-se o erro: se o vê bem e a ti não, o problema é a luz ou a
 *                     câmara; se nem a ele o vê, é o computador
 *
 *   SOR.manequim.corpo = { esq, dir, braco, joelhoEsq, joelhoDir }   ângulos dos braços em graus (−90 em baixo, 0 para o
 *                        lado, 90 em cima), quanto estão esticados e quanto sobe cada joelho (0 a 1)
 *   SOR.manequim.desenhar()   → os pontos do corpo certos, para comparar
 *   SOR.manequim.fluxo()      → o "vídeo da câmara"
 */
SOR.manequim = (function () {
  const L = 640, A = 480, { sin, cos, hypot, min, PI } = Math;
  const PELE = [222, 178, 150], CAMISOLA = [196, 62, 86], CALCAS = [52, 70, 96], SAPATOS = [44, 40, 40], CABELO = '#48321f';
  const corpo = { esq: -82, dir: -82, braco: 1, joelhoEsq: 0, joelhoDir: 0 };
  const tela = document.createElement('canvas'), g = tela.getContext('2d');
  tela.width = tela.videoWidth = L; // (videoWidth e videoHeight: o detetor trata-o como um <video>)
  tela.height = tela.videoHeight = A;

  const tom = (cor, k) => `rgb(${cor.map((v) => min(255, v * k)).join()})`;
  const oval = (x, y, l, a, cor) => { g.fillStyle = cor; g.beginPath(); g.ellipse(x, y, l, a, 0, 0, 7); g.fill(); };
  /** Um osso com carne à volta, em três tons para parecer redondo (a luz vem da esquerda). */
  function membro([x1, y1], [x2, y2], r1, r2, cor) {
    const d = hypot(x2 - x1, y2 - y1) || 1, s = y2 - y1 > 0 ? -1 : 1, nx = s * (y2 - y1) / d, ny = -s * (x2 - x1) / d;
    for (const [raio, lado, k] of [[1, 0, 0.8], [0.72, 0.2, 0.94], [0.38, 0.35, 1.08]]) {
      g.fillStyle = tom(cor, k);
      for (let i = 0; i <= 10; i++) { const t = i / 10, r = r1 + (r2 - r1) * t; g.beginPath(); g.arc(x1 + (x2 - x1) * t + nx * r * lado, y1 + (y2 - y1) * t + ny * r * lado, r * raio, 0, 7); g.fill(); }
    }
  }
  function sala() {
    const f = g.createLinearGradient(0, 0, 0, A);
    f.addColorStop(0, '#c2bba8'); f.addColorStop(1, '#a39b88');
    for (const [cor, ...r] of [[f, 0, 0, L, A], ['#8a7058', 0, 380, L, 100], ['#dedcd7', 0, 374, L, 8], ['#e6e4e1', 45, 60, 145, 175], ['#96bed6', 54, 69, 127, 157], ['#805c42', 500, 215, 105, 180]]) { g.fillStyle = cor; g.fillRect(...r); }
  }
  /** Desenha a pessoa (a esquerda dela fica à direita na imagem, como numa câmara) e devolve onde está cada ponto. */
  function desenhar() {
    const p = { nose: [320, 124] };
    sala();
    for (const [nome, s, k] of [['right', -1, corpo.joelhoDir], ['left', 1, corpo.joelhoEsq]]) {
      const anca = [320 + s * 21, 285], joelho = [anca[0] + s * (4 + 6 * k), 367 - 52 * k], pe = [anca[0] + s * (6 + 2 * k), 449 - 62 * k];
      membro(anca, joelho, 19, 13, CALCAS); membro(joelho, pe, 13, 8, CALCAS); membro(pe, [pe[0] + s * 6, pe[1] + 9], 8, 7, SAPATOS);
      Object.assign(p, { [`${nome}_hip`]: anca, [`${nome}_knee`]: joelho, [`${nome}_ankle`]: pe });
    }
    g.fillStyle = tom(CAMISOLA, 0.92);
    g.beginPath();
    for (const [x, y] of [[280, 163], [360, 163], [354, 235], [353, 293], [287, 293], [286, 235]]) g.lineTo(x, y);
    g.fill();
    for (const s of [-1, 1]) membro([320 + s * 14, 177], [320 + s * 12, 279], 26, 24, CAMISOLA);
    membro([320, 157], [320, 143], 11, 11, PELE);
    oval(320, 112, 24, 29, CABELO); oval(320, 119, 19, 25, tom(PELE, 1));
    for (const s of [-1, 1]) { oval(320 + s * 8, 116, 4, 2, '#eeeeee'); oval(320 + s * 8, 116, 2, 2, '#332222'); oval(320 + s * 8, 110, 6, 1.2, CABELO); oval(320 + s * 20, 119, 3, 6, tom(PELE, 0.9)); }
    oval(320, 124, 3, 5, tom(PELE, 0.88)); oval(320, 134, 7, 2, '#b45a5a');
    for (const [nome, s, graus] of [['right', -1, corpo.dir], ['left', 1, corpo.esq]]) {
      const a = graus * PI / 180, b = (graus + (graus > 30 ? 6 : graus < -50 ? -4 : 0)) * PI / 180, e = corpo.braco;
      const ombro = [320 + s * 38, 167], cotovelo = [ombro[0] + s * cos(a) * 62, ombro[1] - sin(a) * 62], pulso = [cotovelo[0] + s * cos(b) * 56 * e, cotovelo[1] - sin(b) * 56 * e];
      const meio = [(ombro[0] + cotovelo[0]) / 2, (ombro[1] + cotovelo[1]) / 2];
      membro(ombro, meio, 15, 13, CAMISOLA); membro(meio, cotovelo, 10, 9, PELE); membro(cotovelo, pulso, 9, 6, PELE); membro(pulso, [pulso[0] + s * cos(b) * 14, pulso[1] - sin(b) * 14], 8, 8, PELE);
      Object.assign(p, { [`${nome}_shoulder`]: ombro, [`${nome}_elbow`]: cotovelo, [`${nome}_wrist`]: pulso });
    }
    return p;
  }
  function fluxo() {
    setInterval(desenhar, 1000 / 30);
    desenhar();
    return tela.captureStream(30);
  }

  /** Mostra o manequim ao modelo em quatro poses. Devolve { erro (px, numa imagem de 640), vistos (0 a 1), ms }. */
  async function experimentar(modelo) {
    let soma = 0, n = 0, vistos = 0, total = 0, ms = 0;
    for (const [esq, dir] of [[-82, -82], [80, 80], [0, 0], [80, -82]]) {
      Object.assign(corpo, { esq, dir, braco: 1 });
      const certo = desenhar();
      let pose = null;
      for (let i = 0; i < 4; i++) { const t = performance.now(); pose = (await modelo.analisar(tela))[0]; ms = performance.now() - t; } // (o modelo alisa os movimentos: precisa de umas imagens para assentar)
      for (const [nome, [x, y]] of Object.entries(certo)) {
        const k = pose && (pose[nome] || pose.keypoints.find((q) => q.name === nome));
        total++;
        if (!k || !(k.confidence >= SOR.config.CONFIANCA_MIN)) continue;
        vistos++;
        soma += hypot(k.x - x, k.y - y); n++;
      }
    }
    return { erro: n ? soma / n : Infinity, vistos: vistos / total, ms };
  }
  return { ativo: new URLSearchParams(location.search).has('manequim'), corpo, desenhar, fluxo, experimentar };
})();
