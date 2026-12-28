/*
 * plateia-ensaio.js — VER UM ENSAIO: a plateia sem ninguém a jogar, para quem não tem código.
 *
 * Um boneco faz exercícios sozinho no palco. Serve para experimentar a plateia (e a realidade aumentada) sem precisar de
 * outra pessoa com o jogo aberto. As mensagens são iguais às que o jogo manda (plateia.js), por isso o resto da página
 * não sabe que é a fingir. 'plateia.html?ensaio' abre logo aqui.
 */
SOR.ensaio = (function () {
  const { sin, cos, PI, max, min } = Math;
  // Cada passo: ângulos dos braços em graus (-90 = para baixo, 0 = para o lado, 90 = para cima) e quanto sobe cada joelho (0 a 1)
  const PASSOS = [
    { e: -80, d: -80 }, { e: 80, d: 80, diz: 'BOA!' }, { e: -80, d: -80 }, { e: 80, d: -80 }, { e: -80, d: 80 }, { e: 0, d: 0, diz: 'PERFEITO!' },
    { e: -60, d: 40, je: 1 }, { e: 40, d: -60, jd: 1 }, { e: -60, d: 40, je: 1 }, { e: 40, d: -60, jd: 1, diz: 'BOA!' }, { e: 0, d: 0 }, { e: 80, d: 80, diz: 'PERFEITO!' },
  ];
  const PASSO_MS = 1150, MUDA_MS = 480;
  let relogio = null, inicio = 0, pontos = 0, dito = -1;

  /** Os 13 pontos do corpo, pela ordem de SOR.PONTOS_PLATEIA, na imagem de 640 × 480 da câmara (a esquerda de quem joga fica à direita). */
  function corpo({ e, d, je, jd, balanco }) {
    const y = balanco * 5, braco = (s, a, raio) => { const r = a * PI / 180; return [320 + s * (50 + cos(r) * raio), 160 + y - sin(r) * raio]; };
    const perna = (s, k) => [[320 + s * 30, 300 + y], [320 + s * (32 + 4 * k), 390 - 78 * k], [320 + s * (34 + 2 * k), 470 - 88 * k]];
    const [qe, ke, te] = perna(1, je), [qd, kd, td] = perna(-1, jd);
    return [[320, 100 + y], [370, 160 + y], [270, 160 + y], braco(1, e, 70), braco(-1, d, 70), braco(1, e, 140), braco(-1, d, 140), qe, qd, ke, kd, te, td].flat().map(Math.round);
  }
  function comecar(receber) {
    parar();
    inicio = performance.now();
    pontos = 0;
    dito = -1;
    const palco = () => receber({ tipo: 'palco', nome: 'AVÓ ROSA', personagem: 'avorosa', usa: {}, jogo: { nome: 'ENSAIO', cor: '#ff5a5f' }, fase: 'jogar', pontos, estrelas: null, dois: false, ensaio: true });
    palco();
    relogio = setInterval(() => {
      const t = performance.now() - inicio, i = Math.floor(t / PASSO_MS), agora = PASSOS[i % PASSOS.length], antes = PASSOS[(i + PASSOS.length - 1) % PASSOS.length];
      const x = min(1, (t % PASSO_MS) / MUDA_MS), k = x * x * (3 - 2 * x), entre = (c) => (antes[c] || 0) + ((agora[c] || 0) - (antes[c] || 0)) * k;
      receber({ tipo: 'pose', p: corpo({ e: entre('e'), d: entre('d'), je: max(0, entre('je')), jd: max(0, entre('jd')), balanco: sin(t / PASSO_MS * PI * 2) }) });
      if (x === 1 && dito !== i) { dito = i; pontos += 50; palco(); if (agora.diz) receber({ tipo: 'lance', texto: agora.diz }); }
    }, SOR.config.PLATEIA.DE_QUANTO_MS);
  }
  function parar() { clearInterval(relogio); relogio = null; calor = 0; }

  /** O palmómetro (no jogo quem faz estas contas é plateia.js). */
  let calor = 0;
  function palmas(receber) {
    const P = SOR.config.PLATEIA.PALMOMETRO, antes = calor;
    calor = min(1, calor + 1 / P.CHEIO);
    receber({ tipo: 'palmometro', v: calor, rubro: calor > 0.999 && antes < 0.999 });
    if (!antes) (function descer() {
      if (!calor) return;
      calor = max(0, calor - 0.25 * 1000 / P.ESVAZIA_MS);
      receber({ tipo: 'palmometro', v: calor });
      setTimeout(descer, 250);
    })();
  }
  return { comecar, parar, palmas, get aberto() { return relogio !== null; } };
})();
