/*
 * avatar-animacoes.js — As animações do boneco (avatar-pose.js).
 *
 * O boneco imita sempre o jogador; uma animação acrescenta movimento por cima dessa pose.
 * Cada animação é uma função que, em cada instante, preenche um "quadro":
 *
 *   x, y, z      deslocamento do corpo (m)          sx, sy, sz   esticar / achatar
 *   rx, ry, rz   rotação em torno da anca (rad)     sombra       0..1
 *   tinta, forca cor por cima do boneco (queimado, gelado) e quanto (0..1)
 *   tonto        olhos em X                         estrelas     estrelas à volta da cabeça
 *   gelo         0..1: tamanho do bloco de gelo     membros      true = a animação manda nos braços/pernas
 *
 * k = 0..1 (parte da animação já feita); t = segundos desde o início; o = opções.
 * Opções comuns: fica (acaba e fica na última posição), ciclo (repete até acao(null)).
 */
SOR.animacoes = (function () {
  const THREE = AFRAME.THREE;
  const { sin, PI, abs } = Math;
  const fase = (k, a, b) => SOR.utils.limitar((k - a) / (b - a), 0, 1); // parte de k entre a e b
  const suave = (k) => k * k * (3 - 2 * k);
  const trava = (k) => 1 - (1 - k) ** 3;   // começa depressa, acaba devagar
  const arco = (k) => sin(PI * k);         // 0 → 1 → 0

  /* ---------------- Braços e pernas ----------------
   * [para fora, para cima, para a frente], nos dois lados (l = −1 esquerdo, 1 direito).
   * De costas, os ombros ficam trocados (avatar-pose.js): "para fora" é para o lado do ombro. */
  function membro(alvo, nome, l, [fora, cima, frente]) {
    const lado = alvo.linhaOmbros.x < 0 ? -l : l;
    alvo[nome + (l < 0 ? 'Esq' : 'Dir')].set(lado * fora, cima, frente).normalize();
  }
  function membros(q, alvo, f) {
    q.membros = true;
    for (const l of [-1, 1]) {
      const m = f(l);
      for (const nome of ['bracoSup', 'anteBraco', 'coxa', 'canela']) if (m[nome]) membro(alvo, nome, l, m[nome]);
    }
  }
  /** Nos rios vira-se para a câmara (alta e atrás dele) e inclina-se: vê-se a cara e os braços. */
  function pedirAjuda(q, k, voltas = 0) {
    q.ry = PI * (1 + voltas * 2) * suave(k);
    q.rx = -0.62 * suave(k);
  }
  /** Braço a segurar um remo de duas pás: h = altura desta mão (−1 a 1), a = 0..1 com o remo por cima da cabeça. */
  const entre = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
  const pegar = (h, a) => ({ bracoSup: entre([0.42, -0.62 + 0.42 * h, 0.55 + 0.25 * h], [0.5, 1, 0.1], a), anteBraco: entre([0.1 - 0.15 * h, 0.1 + 0.6 * h, 0.85], [0.08, 1, 0.1], a) });
  const PERNAS = { coxa: [0.05, -1, 0], canela: [0, -1, 0] };
  /** Movimentos do Segue o Ritmo: [braço esquerdo, braço direito, pernas]. */
  const BRACOS = { cima: { bracoSup: [0.75, 0.75, 0], anteBraco: [0.05, 1, 0] }, aberto: { bracoSup: [0.6, 1, 0], anteBraco: [0.6, 1, 0] },
    lado: { bracoSup: [1, 0, 0], anteBraco: [1, 0, 0] }, baixo: { bracoSup: [0.15, -1, 0], anteBraco: [0.1, -1, 0.05] } };
  const POSES = {
    '2maosnoar': ['cima', 'cima'], maoDireita: ['baixo', 'lado'], maoEsquerda: ['lado', 'baixo'], pernaEsquerda: ['lado', 'lado', 'joelho'],
    posicaoT: ['lado', 'lado'], MaoEsquerdaLevantada: ['cima', 'baixo'], MaoDireitaLevantada: ['baixo', 'cima'], Estrela: ['aberto', 'aberto', 'afastadas'],
  };
  function fazerPose(q, av, id) {
    const [esq, dir, pernas] = POSES[id];
    membros(q, av.alvo, (l) => ({
      ...BRACOS[l < 0 ? esq : dir],
      coxa: pernas === 'afastadas' ? [0.42, -1, 0] : pernas === 'joelho' && l < 0 ? [0.55, 0.05, 0.85] : PERNAS.coxa,
      canela: pernas === 'afastadas' ? [0.36, -1, 0] : PERNAS.canela,
    }));
  }
  /** Os gestos com que se joga, para o ecrã COMO JOGAR: repetem-se até se pedir outro (t em segundos).
   *  de(t, s) = [de que lado é a vez (−1 ou 1), parte 0..1 desta vez], a trocar de lado a cada s segundos. */
  const de = (t, s) => [Math.floor(t / s) % 2 ? 1 : -1, (t % s) / s];
  const GESTOS = {
    joelhos(q, av, t) {   // levanta um joelho de cada vez, com um saltinho
      const [vez, k] = de(t, 0.75), a = arco(fase(k, 0.05, 0.85));
      q.y = 0.1 * a;
      membros(q, av.alvo, (l) => ({
        bracoSup: [0.35, -0.9, l === vez ? -0.6 * a : 0.7 * a], anteBraco: [0.1, -0.7, 0.25 + 0.6 * a],
        coxa: l === vez ? [0.1, -1 + 1.1 * a, 1.2 * a] : PERNAS.coxa, canela: l === vez ? [0, -1, -0.25 * a] : PERNAS.canela }));
    },
    passo(q, av, t) {     // um passo para um lado, volta, um passo para o outro
      const [vez, k] = de(t, 1.7), a = suave(fase(k, 0.05, 0.3)) - suave(fase(k, 0.55, 0.8)), anda = arco(fase(k, 0.05, 0.3)) + arco(fase(k, 0.55, 0.8));
      q.x = vez * 0.55 * a; q.y = 0.07 * anda; q.rz = -vez * 0.1 * (arco(fase(k, 0.05, 0.3)) - arco(fase(k, 0.55, 0.8)));
      membros(q, av.alvo, () => ({ ...BRACOS.baixo, bracoSup: [0.4, -1, 0], coxa: [0.08 + 0.35 * anda, -1, 0], canela: [0.05 + 0.2 * anda, -1, 0] }));
    },
    braco(q, av, t) {     // um braço no ar de cada vez
      const [vez, k] = de(t, 1.1);
      q.y = 0.05 * arco(k);
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(l === vez && k < 0.8 ? BRACOS.cima : BRACOS.baixo) }));
    },
    inclinar(q, av, t) {  // inclina o tronco para um lado e para o outro
      const r = sin(t * 2.6);
      q.rz = -0.32 * r; q.x = 0.12 * r;
      membros(q, av.alvo, (l) => ({ ...PERNAS, bracoSup: [0.75, -0.7, 0], anteBraco: [-0.75, -0.5, 0.35], coxa: [0.05 + l * 0.3 * r, -1, 0], canela: [l * 0.3 * r, -1, 0] }));
    },
    apontar(q, av, t) {   // um braço para o lado, depois o outro
      const [vez, k] = de(t, 1.6), a = arco(fase(k, 0, 0.2));
      q.y = 0.05 * a; q.rz = -vez * 0.05;
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(l === vez && k < 0.85 ? BRACOS.lado : BRACOS.baixo) }));
    },
    asas(q, av, t) {      // braços abertos como asas: inclina para um lado, para o outro, sobe e desce
      const c = (t / 1.5) % 4, n = Math.floor(c), a = arco(fase(c - n, 0.05, 0.95)), vira = n === 0 ? a : n === 1 ? -a : 0, sobe = n === 2 ? a : n === 3 ? -a : 0;
      q.y = 0.05 + 0.04 * sin(t * 3) + 0.1 * sobe; q.x = vira * 0.2; q.rz = -vira * 0.16;
      membros(q, av.alvo, (l) => { const h = -l * vira * 0.75 + sobe * 0.75; return { ...PERNAS, bracoSup: [1, h, 0], anteBraco: [1, h, 0] }; });
    },
    dirigir(q, av, t) {   // maestro: aponta a cada músico, da esquerda para a direita e de volta
      const passo = [[1, 'lado'], [1, 'aberto'], [0, 'cima'], [-1, 'aberto'], [-1, 'lado'], [0, 'cima']][Math.floor(t / 0.75) % 6];
      q.y = 0.05 * arco((t % 0.75) / 0.75);
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(passo[0] === 0 || l === passo[0] ? BRACOS[passo[1]] : BRACOS.baixo) }));
    },
    correr(q, av, t) {    // corre no lugar e, de repente, faz de estátua
      const k = t % 2.9;
      if (k > 1.75) { q.tinta = PEDRA; q.forca = 0.75 * trava(fase(k, 1.75, 1.95)); fazerPose(q, av, ['posicaoT', 'MaoDireitaLevantada', '2maosnoar'][Math.floor(t / 2.9) % 3]); return; }
      const s = sin(k * 15);
      q.y = 0.07 * abs(Math.cos(k * 15)); q.rx = 0.1;
      membros(q, av.alvo, (l) => ({ bracoSup: [0.3, -0.9, -0.8 * l * s], anteBraco: [0.1, -0.1, 0.9], coxa: [0.06, -1, l * s], canela: [0.04, -1, -0.35 - 0.8 * Math.max(0, -l * s)] }));
    },
    saltar(q, av, t) {    // dobra os joelhos, salta com os braços no ar e faz uma pose lá em cima
      const k = (t % 2) / 2, desce = arco(fase(k, 0, 0.24)), voa = arco(fase(k, 0.2, 0.86)), abre = k > 0.42 && k < 0.7;
      q.y = 0.8 * voa - 0.14 * desce; q.sy = 1 - 0.1 * desce;
      const [sup, ante] = abre ? [[1, 0, 0], [1, 0, 0]] : k > 0.18 && k < 0.8 ? [[0.45, 1, 0], [0.1, 1, 0]] : [[0.4, -1, -0.6 * desce], [0.2, -1, 0.2]];
      membros(q, av.alvo, () => ({ bracoSup: sup, anteBraco: ante, coxa: [abre ? 0.4 : 0.12, -1, desce], canela: [abre ? 0.3 : 0.05, -1, -desce - 0.2 * voa] }));
    },
    remar(q, av, t) {     // rema para um lado e para o outro e, no fim, levanta o remo
      const k = t % 6, a = arco(fase(k, 4.4, 5.9)) > 0.25 ? 1 : 0, s = a ? 0 : sin(t * 5);
      q.ry = 0.3 * s; q.rz = -0.07 * s; q.y = 0.03 * abs(s) + 0.1 * a * abs(sin(t * 8));
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...pegar(l * s, a) }));
    },
    alongar(q, av, t) {   // um braço por cima da cabeça e o tronco a tombar para o outro lado
      const [vez, k] = de(t, 2.6), a = suave(fase(k, 0, 0.3)) - suave(fase(k, 0.75, 1));
      q.rz = vez * 0.24 * a; q.x = -vez * 0.1 * a;
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(l === vez ? { bracoSup: entre(BRACOS.baixo.bracoSup, [0.45, 1, 0], a), anteBraco: entre(BRACOS.baixo.anteBraco, [-0.1, 1, 0], a) } : { bracoSup: [0.75, -0.7, 0], anteBraco: [-0.75, -0.5, 0.35] }) }));
    },
    alumiar(q, av, t) {   // procura no escuro com uma lanterna em cada mão
      q.ry = 0.2 * sin(t * 1.3); q.y = 0.012 * sin(t * 3);
      membros(q, av.alvo, (l) => { const x = 0.45 + 0.4 * sin(t * 1.7 + l), y = 0.15 + 0.5 * sin(t * 2.3 + l * 2); return { ...PERNAS, bracoSup: [x, y - 0.25, 0.8], anteBraco: [x, y, 0.8] }; });
    },
    limpar(q, av, t) {    // esfrega um vidro à frente, uma mão em cada sentido
      q.ry = 0.12 * sin(t * 3.2); q.y = 0.02 * abs(sin(t * 6.4));
      membros(q, av.alvo, (l) => { const a = t * 6.4 + (l > 0 ? 0 : PI), x = sin(a), y = sin(a + PI / 2); return { ...PERNAS, bracoSup: [0.5 + 0.35 * x, 0.1 + 0.45 * y, 0.7], anteBraco: [0.2 + 0.5 * x, 0.6 + 0.5 * y, 0.55] }; });
    },
    cortar(q, av, t) {    // golpes de braço, de cima para baixo, um de cada vez
      const [vez, k] = de(t, 0.85), a = 1.35 - 2.3 * trava(fase(k, 0.25, 0.7));
      q.rz = -vez * 0.1 * arco(fase(k, 0.2, 0.8)); q.y = 0.04 * arco(k);
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(l === vez ? { bracoSup: [Math.cos(a), sin(a), 0.3], anteBraco: [Math.cos(a), sin(a), 0.35] } : BRACOS.baixo) }));
    },
    defender(q, av, t) {  // guarda-redes: atira-se com um braço para um lado e depois para o outro
      const [vez, k] = de(t, 1.3), a = arco(fase(k, 0.08, 0.9));
      q.x = vez * 0.3 * a; q.y = 0.16 * a; q.rz = -vez * 0.42 * a;
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(l === vez && a > 0.2 ? { bracoSup: [1, 0.55, 0], anteBraco: [1, 0.6, 0] } : BRACOS.baixo) }));
    },
    apanhar(q, av, t) {   // salta e estica-se todo para apanhar com uma mão
      const [vez, k] = de(t, 1), a = arco(fase(k, 0.1, 0.75));
      q.y = 0.28 * a; q.rz = -vez * 0.14 * a; q.x = vez * 0.1 * a;
      membros(q, av.alvo, (l) => ({ coxa: [0.15, -1, 0.3 * a], canela: [0.05, -1, -0.5 * a],
        ...(l === vez && a > 0.2 ? BRACOS.aberto : { bracoSup: [0.7, -0.6, 0.2], anteBraco: [0.5, -0.4, 0.5] }) }));
    },
    circuito(q, av, t) { GESTOS[['saltar', 'remar', 'cortar'][Math.floor(t / 2.4) % 3]](q, av, t); }, // um bocadinho de cada jogo
    maos(q, av, t) { q.y = 0.03 * abs(sin(t * 3)); fazerPose(q, av, '2maosnoar'); },
    poses(q, av, t) {     // uma pose diferente a cada 1,2 s
      const k = t / 1.2, lista = ['posicaoT', 'MaoDireitaLevantada', 'Estrela', 'maoEsquerda', '2maosnoar', 'maoDireita'];
      q.y = 0.07 * arco(fase(k % 1, 0, 0.25));
      fazerPose(q, av, lista[Math.floor(k) % lista.length]);
    },
  };
  /** Braços no ar a abanar, cada um no seu tempo. */
  const acudam = (t, vel = 16) => (l) => ({
    bracoSup: [1, 0.55 + 0.45 * sin(t * vel + l), 0.1], anteBraco: [0.45 + 0.5 * sin(t * vel + l * 2), 1, 0.1],
    coxa: [0.15, -1, 0.35 + 0.5 * sin(t * vel + l * 1.5)], canela: [0, -1, -0.3],
  });
  const espalhado = { bracoSup: [1, 0.25, 0], anteBraco: [1, 0.35, 0], coxa: [0.4, -1, 0], canela: [0.35, -1, 0] };

  /** Só com o telemóvel (sem corpo para imitar): as pernas dão a passada em cada salto. */
  function passada(alvo, frente) {
    for (const l of [-1, 1]) {
      const f = l === frente ? 1 : -1;
      membro(alvo, 'coxa', l, [0, -0.75, f > 0 ? 0.9 : -0.35]);
      membro(alvo, 'canela', l, [0, -1, f > 0 ? -0.1 : -0.6]);
      membro(alvo, 'bracoSup', l, [0.35, -0.8, -f * 0.7]);
      membro(alvo, 'anteBraco', l, [0.1, -0.2, 0.9]);
    }
  }

  const MERGULHO = { ms: 1550, agua: 0.27, sai: 0.74 }; // (o muro.js faz saltar a água nestes momentos)
  const CHOCOLATE = '#6b3a20', QUEIMADO = '#26201d', GELADO = '#8fd4ff', FULIGEM = '#3a3a3a', PEDRA = '#b9c4ee';

  const LISTA = {
    /* ======================= Rua Maluca ======================= */

    /** Um veículo bate-lhe: voa a rodar para o lado, cai de costas, fica tonto e levanta-se. */
    atropelar: { ms: 1150, quadro(q, k, t, o, av) {
      const voo = fase(k, 0, 0.42), levanta = o.fica ? 0 : suave(fase(k, 0.74, 0.96));
      const dir = o.dir || 1, deitado = trava(voo) * (1 - levanta);
      q.x = dir * 0.75 * trava(voo) * (1 - levanta);
      q.y = arco(voo) * 1.25 + arco(fase(k, 0.42, 0.56)) * 0.2 + arco(levanta) * 0.25 - 0.6 * deitado;
      q.rz = -dir * 2 * PI * suave(voo);
      q.rx = av.data.deCostas ? deitado * PI / 2 : -deitado * PI / 2; // de barriga para cima
      if (k > 0.42 && k < 0.5) q.sz = 0.8;
      q.tonto = levanta < 0.5;
      q.estrelas = k > 0.42 && levanta < 0.7;
      if (levanta < 0.8) membros(q, av.alvo, voo < 1 ? acudam(t, 22) : () => espalhado);
    } },

    /** Água: cai, esbraceja à tona e vai ao fundo. */
    afogar: { ms: 1500, quadro(q, k, t, o, av) {
      const cai = trava(fase(k, 0, 0.12)), fundo = suave(fase(k, 0.72, 1));
      q.y = -0.62 * cai + sin(t * 9) * 0.09 * cai * (1 - fundo) - 1.6 * fundo;
      pedirAjuda(q, fase(k, 0, 0.16));
      q.rz = sin(t * 7) * 0.16 * cai;
      q.ry += sin(t * 3) * 0.3;
      q.sombra = 0;
      membros(q, av.alvo, acudam(t, 15));
    } },

    /** Rio gelado: arrepia-se, fica dentro de um bloco de gelo e afunda-se com ele. */
    congelar: { ms: 1700, quadro(q, k, t, o, av) {
      const cai = trava(fase(k, 0, 0.1)), bloco = fase(k, 0.34, 0.44), fundo = suave(fase(k, 0.8, 1));
      q.y = -0.5 * cai + sin(t * 4) * 0.05 * bloco - 1.9 * fundo;
      q.x = bloco < 1 ? sin(t * 75) * 0.03 * cai : 0; // a tremer de frio
      pedirAjuda(q, fase(k, 0, 0.14));
      q.rz = 0.14 * sin(t * 2.4) * bloco;
      q.gelo = bloco < 1 ? bloco * 1.15 : 1;
      q.tinta = GELADO; q.forca = 0.75 * fase(k, 0.08, 0.36);
      q.sombra = 0;
      membros(q, av.alvo, () => ({ bracoSup: [0.35, -0.8, 0.5], anteBraco: [-1, 0.25, 0.5], coxa: [0, -1, 0.1], canela: [0, -1, 0] }));
    } },

    /** Lava: dá um pulo com o rabo a arder, fica em carvão e derrete para baixo. */
    queimar: { ms: 1650, quadro(q, k, t, o, av) {
      const pulo = fase(k, 0.07, 0.5), fundo = suave(fase(k, 0.6, 1));
      q.y = -0.3 * trava(fase(k, 0, 0.07)) * (1 - pulo) + arco(pulo) * 1.35 - 0.35 * fase(k, 0.5, 0.56) - 2 * fundo;
      pedirAjuda(q, fase(k, 0.07, 0.5), 1);
      q.rz = sin(t * 34) * 0.1 * (1 - fundo);
      q.tinta = QUEIMADO; q.forca = 0.93 * suave(fase(k, 0.08, 0.5));
      q.tonto = k > 0.5;
      q.sombra = 1 - fase(k, 0.45, 0.5);
      membros(q, av.alvo, acudam(t, 30));
    } },

    /** Rio de chocolate: afunda-se devagar e diz adeus com uma mão. */
    chocolate: { ms: 1750, quadro(q, k, t, o, av) {
      q.y = -0.45 * trava(fase(k, 0, 0.1)) - 0.65 * fase(k, 0.1, 0.7) - 1.3 * suave(fase(k, 0.74, 1));
      pedirAjuda(q, fase(k, 0, 0.16));
      q.rz = sin(t * 3.5) * 0.12;
      q.tinta = CHOCOLATE; q.forca = 0.85 * fase(k, 0.05, 0.6);
      q.sombra = 0;
      membros(q, av.alvo, (l) => (l > 0
        ? { ...PERNAS, bracoSup: [0.9, 0.8, 0], anteBraco: [0.3 + 0.7 * sin(t * 11), 1, 0] }
        : { ...PERNAS, bracoSup: [0.9, 0.1, 0.2], anteBraco: [0.8, 0.5, 0.2] }));
    } },

    /** Volta à relva: cai do céu e sacode-se. */
    voltar: { ms: 750, quadro(q, k, t) {
      const cai = fase(k, 0, 0.42), amortece = arco(fase(k, 0.42, 0.62));
      q.y = 2.2 * (1 - cai * cai);
      q.sy = 1 - 0.3 * amortece; q.sx = q.sz = 1 + 0.18 * amortece;
      q.ry = sin(t * 45) * 0.3 * arco(fase(k, 0.55, 1));
    } },

    /** Passou de nível: pirueta. Não mexe nos braços: o jogador continua a mandar neles. */
    rodopio: { ms: 600, quadro(q, k) { q.ry = 2 * PI * suave(k); q.y = arco(k) * 0.45; } },

    /* ======================= Muro Maluco e Chuva de Coisas ======================= */

    /** A parede empurra-o, dá uma cambalhota até à piscina, vem à tona virado para nós e salta para
     *  a plataforma. Bate na água aos MERGULHO.agua e sai dela aos MERGULHO.sai (partes da animação). */
    mergulhar: { ms: MERGULHO.ms, quadro(q, k, t, o, av) {
      const { agua, sai } = MERGULHO, empurra = fase(k, 0, 0.085), voo = fase(k, 0.085, agua);
      const fora = fase(k, sai, 0.95), dentro = k > agua && k < sai;
      q.z = fora > 0 ? 1.45 * (1 - suave(fora)) : 0.92 * empurra + 0.53 * voo;
      if (fora > 0) q.y = -2.1 * (1 - fora) ** 2 + arco(fora) * 0.75;
      else if (dentro) q.y = -2.7 + 1.0 * trava(fase(k, agua + 0.07, 0.52)) + 0.05 * sin(t * 11) - 0.4 * fase(k, sai - 0.05, sai);
      else q.y = arco(voo) * 0.55 - 2.7 * voo ** 2.2;
      q.rx = fora || dentro ? 0 : -2 * PI * suave(voo);
      q.ry = dentro ? PI : fora > 0 ? PI + PI * suave(fora) : 0;
      q.rz = dentro ? 0.12 * sin(t * 8) : 0;
      const amassa = arco(fase(k, 0, 0.17));
      q.sz = 1 - 0.7 * amassa; q.sx = 1 + 0.22 * amassa;
      q.sy = 1 - 0.28 * arco(fase(k, 0.94, 1));
      q.sombra = k > 0.93 ? 1 : 0;
      q.tonto = k > 0.04 && k < sai;
      q.estrelas = k > 0.5 && k < sai;
      if (k < 0.93) membros(q, av.alvo, k < 0.12 ? () => espalhado : fora > 0 ? () => ({ bracoSup: [0.7, 1, 0], anteBraco: [0.5, 1, 0], coxa: [0.35, -1, 0.3], canela: [0.2, -1, -0.5] }) : acudam(t, 15));
    } },

    /** Voo das Argolas: as pernas vão a abanar atrás do avião; os braços continuam a ser os do jogador. */
    voar: { ms: 1000, quadro(q, k, t, o, av) {
      q.sombra = 0;
      membros(q, av.alvo, (l) => ({ coxa: [0.14, -1, -0.5 + 0.16 * sin(t * 4 + l)], canela: [0.06, -1, -1.1 + 0.25 * sin(t * 4 + l + 0.7)] }));
    } },
    /** Passou a meta: um looping com os braços abertos. */
    looping: { ms: 1050, quadro(q, k, t, o, av) {
      q.sombra = 0; q.rx = 2 * PI * suave(k); q.y = 1.1 * arco(k); q.z = -0.8 * sin(2 * PI * k);
      membros(q, av.alvo, () => ({ bracoSup: [1, 0.1, 0], anteBraco: [1, 0.1, 0], coxa: [0.14, -1, -0.5], canela: [0.06, -1, -1.1] }));
    } },

    /** Marcadores da Baliza Maluca: esperar, correr, chutar (acerta na bola aos 200 ms) e lamentar-se. */
    saltinhos: { ms: 640, quadro(q, k, t, o, av) {
      q.y = 0.08 * arco(k);
      membros(q, av.alvo, () => ({ ...PERNAS, bracoSup: [0.45, -0.85, 0.1], anteBraco: [0.1, -0.2 + 0.2 * arco(k), 0.9] }));
    } },
    correr: { ms: 460, quadro(q, k, t, o, av) {
      const s = sin(2 * PI * k);
      q.y = 0.08 * abs(Math.cos(2 * PI * k)); q.rx = 0.18;
      membros(q, av.alvo, (l) => ({ bracoSup: [0.3, -0.9, -0.8 * l * s], anteBraco: [0.1, -0.1, 0.9], coxa: [0.06, -1, l * s], canela: [0.04, -1, -0.35 - 0.8 * Math.max(0, -l * s)] }));
    } },
    /** Museu Maluco: as pernas correm (o.m.v = 0..1, o.m.passo em rad), os braços continuam a imitar o jogador;
     *  a fazer de estátua fica cor de pedra (o.m.pedra = 0..1). */
    museu: { ms: 1000, quadro(q, k, t, o, av) {
      const { v, passo, pedra } = o.m, s = sin(passo);
      if (pedra > 0.02) { q.tinta = PEDRA; q.forca = 0.8 * pedra; }
      if (v < 0.05) return;
      q.y = 0.075 * v * abs(Math.cos(passo)); q.rx = 0.13 * v;
      for (const l of [-1, 1]) { membro(av.alvo, 'coxa', l, [0.06, -1, 0.95 * v * l * s]); membro(av.alvo, 'canela', l, [0.04, -1, v * (-0.3 - 0.85 * Math.max(0, -l * s))]); }
      q.passada = true;
    } },
    /** Museu Maluco: estátua a fazer uma pose (o.bracos = ['cima' | 'lado' | 'baixo', o mesmo para o braço direito]). */
    estatua: { ms: 1000, quadro(q, k, t, o, av) { membros(q, av.alvo, (l) => ({ ...PERNAS, ...BRACOS[o.bracos[l < 0 ? 0 : 1]] })); } },
    /** Guarda do museu, de costas: anda no lugar, a assobiar e a balançar a lanterna. */
    rondar: { ms: 1100, quadro(q, k, t, o, av) {
      const s = sin(2 * PI * k);
      q.y = 0.05 * abs(Math.cos(2 * PI * k)); q.rz = 0.07 * s;
      membros(q, av.alvo, (l) => ({ bracoSup: [0.25, -1, -0.4 * l * s], anteBraco: [0.08, -1, 0.2 - 0.3 * l * s], coxa: [0.08, -1, 0.5 * l * s], canela: [0.05, -1, -0.15 - 0.45 * Math.max(0, -l * s)] }));
    } },
    /** Guarda do museu: ouviu qualquer coisa! Pára, levanta uma orelha e prepara-se para se virar. */
    desconfiar: { ms: 1600, quadro(q, k, t, o, av) {
      q.y = 0.03 * abs(sin(t * 6)); q.rz = 0.09 * sin(t * 3); q.ry = 0.28 * sin(t * 5);
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(l < 0 ? { bracoSup: [1, 0.25, 0.1], anteBraco: [-0.55, 1, 0.1] } : BRACOS.baixo) }));
    } },
    /** Guarda do museu, virado para nós: varre a sala com a lanterna, de olhos bem abertos. */
    vigiar: { ms: 2700, quadro(q, k, t, o, av) {
      const olha = sin(t * 2.3);
      q.ry = 0.16 * olha; q.rx = 0.06; q.y = 0.012 * sin(t * 4);
      membros(q, av.alvo, (l) => ({ coxa: [0.2, -1, 0], canela: [0.1, -1, 0], ...(l > 0 ? { bracoSup: [0.2, -0.35, 0.9], anteBraco: [0.12 * olha, -0.12, 1] } : { bracoSup: [0.8, -0.7, 0], anteBraco: [-0.75, -0.5, 0.35] }) }));
    } },
    /** Guarda do museu: apanhou alguém! Salta e aponta. */
    apontar: { ms: 900, quadro(q, k, t, o, av) {
      const s = abs(sin(t * 11));
      q.y = 0.13 * s; q.rx = 0.1;
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(l > 0 ? { bracoSup: [0.15, -0.1, 1], anteBraco: [0, 0, 1] } : { bracoSup: [0.7, 0.8, 0], anteBraco: [0.2 + 0.3 * s, 1, 0] }) }));
    } },
    /** Salto à Lua: achata-se no trampolim, estica ao subir, encolhe as pernas lá em cima e dá piruetas; os braços
     *  continuam a imitar o jogador (o.m: v = 0..1 do salto, −1 = sem saltar; achata, giro = 0..1; tipo e lado da pirueta). */
    trampolim: { ms: 1000, quadro(q, k, t, o, av) {
      const { v, achata, giro, tipo, lado } = o.m, sobe = v < 0 ? 0 : 1 - fase(v, 0, 0.3), cimo = v < 0 ? 0 : arco(fase(v, 0.25, 0.9)), volta = 2 * PI * suave(giro);
      q.sy = 1 - 0.26 * achata + 0.1 * sobe; q.sx = q.sz = 1 + 0.14 * achata - 0.05 * sobe;
      q.sombra = 0;
      if (tipo === 'piao') q.ry = 2 * volta; else if (tipo === 'mortal') q.rx = volta; else if (tipo === 'roda') q.rz = -lado * volta;
      const encolhe = Math.max(0.5 * cimo, tipo === 'mortal' ? arco(giro) : 0);
      for (const l of [-1, 1]) {
        membro(av.alvo, 'coxa', l, [0.12 + 0.14 * cimo, -1, 0.6 * achata + 1.1 * encolhe - 0.2 * sobe]);
        membro(av.alvo, 'canela', l, [0.05, -1, -0.6 * achata - 1.1 * encolhe - 0.15 * sobe]);
      }
      q.passada = true;
    } },
    /** Canoa Maluca: sentado, com o remo nas mãos (o.m: t = inclinação do remo, −1 a 1, positiva com a pá esquerda na
     *  água; alto = braços no ar, susto = pancada, festa = ganhou; todos de 0 a 1). */
    remar: { ms: 1000, quadro(q, k, t, o, av) {
      const { t: s, alto, susto, festa } = o.m, torce = s * (1 - alto);
      q.y = -0.62 + 0.09 * festa * abs(sin(t * 7)) + 0.12 * susto;
      q.ry = 0.2 * torce; q.rz = -0.09 * torce + 0.25 * susto * sin(t * 26);
      q.rx = 0.1 - 0.16 * alto;
      q.sombra = 0;
      membros(q, av.alvo, (l) => ({ coxa: [0.16, -0.06, 1], canela: [0.04, -0.12, 1], ...pegar(l * s * (1 - alto), alto) }));
    } },
    chutar: { ms: 560, quadro(q, k, t, o, av) {
      const a = k < 0.2 ? -k / 0.2 : k < 0.42 ? -1 + ((k - 0.2) / 0.22) * 2.3 : 1.3 * (1 - suave(fase(k, 0.42, 1)));
      q.y = 0.06 * arco(k); q.ry = -0.22 * a; q.rx = -0.16 * Math.max(0, a);
      membros(q, av.alvo, (l) => (l > 0
        ? { bracoSup: [0.8, -0.3, -0.5 * a], anteBraco: [0.7, -0.2, 0.2], coxa: [0.06, -1, 1.1 * a], canela: [0.04, -1, a < 0 ? a * 1.3 : 0.9 * a] }
        : { bracoSup: [0.8, -0.2, 0.6 * a], anteBraco: [0.7, 0, 0.3], coxa: [0.12, -1, -0.15], canela: [0.04, -1, -0.1] }));
    } },
    lamentar: { ms: 1500, quadro(q, k, t, o, av) { // mãos na cabeça
      q.rz = 0.09 * sin(t * 6); q.rx = 0.1 + 0.05 * sin(t * 3);
      membros(q, av.alvo, () => ({ bracoSup: [1, 0.45, 0.15], anteBraco: [-0.75, 0.85, 0.1], coxa: [0.12, -1, 0.15], canela: [0.05, -1, -0.2] }));
    } },

    /** Músicos do Maestro Maluco: um gesto por instrumento, e a dormir quando não são chamados. */
    tocarBateria: { ms: 560, quadro(q, k, t, o, av) {
      const s = sin(2 * PI * k);
      q.y = 0.03 * abs(s); q.rz = 0.04 * s;
      membros(q, av.alvo, (l) => ({ ...PERNAS, bracoSup: [0.55, -0.55 + 0.35 * l * s, 0.6], anteBraco: [0.1, -0.1 + 0.8 * l * s, 0.9] }));
    } },
    tocarTrompete: { ms: 1200, quadro(q, k, t, o, av) {
      q.rx = -0.12 + 0.12 * sin(2 * PI * k); q.rz = 0.06 * sin(2 * PI * k);
      membros(q, av.alvo, () => ({ ...PERNAS, bracoSup: [0.5, -0.45, 0.7], anteBraco: [-0.55, 0.65, 0.55] }));
    } },
    tocarTeclas: { ms: 640, quadro(q, k, t, o, av) {
      const s = sin(2 * PI * k);
      q.rz = 0.07 * sin(t * 4.6); q.y = 0.02 * abs(s);
      membros(q, av.alvo, (l) => ({ ...PERNAS, bracoSup: [0.32, -0.8, 0.42], anteBraco: [0.12, 0.08 + 0.28 * l * s, 0.95] }));
    } },
    tocarCordas: { ms: 1120, quadro(q, k, t, o, av) {
      const s = sin(2 * PI * k);
      q.rz = 0.06 * s;
      membros(q, av.alvo, (l) => ({ ...PERNAS, ...(l > 0 ? { bracoSup: [0.55, 0.15, 0.6], anteBraco: [0.1, 0.9, 0.35] } : { bracoSup: [-0.05, -0.65, 0.7], anteBraco: [-0.75 + 0.3 * s, -0.2, 0.6] }) }));
    } },
    dormir: { ms: 3200, quadro(q, k, t, o, av) {
      q.rz = 0.17 + 0.03 * sin(2 * PI * k); q.rx = 0.2; q.y = 0.015 * sin(2 * PI * k);
      membros(q, av.alvo, () => ({ ...PERNAS, ...BRACOS.baixo }));
    } },

    /** Tocou numa bomba: salta para trás, coberto de fuligem. */
    explodir: { ms: 900, quadro(q, k, t, o, av) {
      const p = fase(k, 0, 0.45);
      q.y = arco(p) * 0.4; q.z = -0.35 * arco(fase(k, 0, 0.8));
      q.rx = -0.35 * arco(p); q.rz = sin(t * 30) * 0.12 * (1 - k);
      q.tinta = FULIGEM; q.forca = 0.9 * (1 - suave(fase(k, 0.45, 1)));
      q.tonto = k < 0.6; q.estrelas = k > 0.2 && k < 0.85;
      if (o.noAr) q.sombra = 0;
      if (k < 0.4) membros(q, av.alvo, () => espalhado);
    } },

    /** Acertou ou apanhou: um salto pequeno de contente (o corpo continua livre). */
    toque: { ms: 260, quadro(q, k) { const a = arco(k); q.y = a * 0.08; q.sy = 1 + a * 0.07; q.sx = q.sz = 1 - a * 0.04; } },

    /* ======================= Festejar e poses do menu ======================= */

    festejar: { ms: 1500, quadro(q, k, t, o, av) {
      q.y = abs(sin(t * 7)) * 0.42;
      q.ry = 2 * PI * suave(fase(k, 0.35, 0.75));
      q.sy = 1 - 0.1 * Math.max(0, 0.3 - abs(sin(t * 7)));
      membros(q, av.alvo, (l) => ({
        bracoSup: [0.65, 1, 0], anteBraco: [0.35 + 0.35 * sin(t * 14 + l), 1, 0],
        coxa: [0.3, -1, 0.15], canela: [0.1, -1, -0.35 * abs(sin(t * 7))],
      }));
    } },
    acenar: { ms: 1900, quadro(q, k, t, o, av) {
      q.y = abs(sin(t * 5)) * 0.06; q.rz = -0.06 * arco(k);
      membros(q, av.alvo, (l) => (l > 0
        ? { ...PERNAS, bracoSup: [0.9, 0.5, 0.15], anteBraco: [0.65 * sin(t * 12), 1, 0.1] }
        : { ...PERNAS, bracoSup: [0.75, -0.7, 0], anteBraco: [-0.75, -0.6, 0.35] }));
    } },
    vitoria: { ms: 1500, quadro(q, k, t, o, av) {
      const p = fase(k, 0.08, 0.5);
      q.y = arco(p) * 0.75; q.sy = 1 - 0.25 * arco(fase(k, 0, 0.08)) - 0.2 * arco(fase(k, 0.5, 0.62));
      membros(q, av.alvo, () => ({ bracoSup: [0.7, 1, 0], anteBraco: [0.5, 1, 0],
        coxa: [0.35 + arco(p), -1, 0], canela: [0.25 + arco(p) * 0.6, -1, 0] }));
    } },
    musculo: { ms: 2000, quadro(q, k, t, o, av) {
      const forca = abs(sin(t * 5));
      q.sx = 1 + 0.05 * forca; q.ry = 0.35 * sin(t * 2.5);
      membros(q, av.alvo, () => ({ bracoSup: [1, 0.15 + 0.15 * forca, 0], anteBraco: [-0.25 - 0.25 * forca, 1, 0.1], coxa: [0.25, -1, 0], canela: [0.1, -1, 0] }));
    } },
    dancar: { ms: 2200, quadro(q, k, t, o, av) {
      const r = sin(t * 7);
      q.rz = r * 0.14; q.x = r * 0.12; q.y = abs(r) * 0.07; q.ry = 0.3 * sin(t * 3.5);
      membros(q, av.alvo, (l) => ({
        bracoSup: [0.8, 0.3 + 0.7 * r * l, 0.2], anteBraco: [0.2, 0.9, 0.4],
        coxa: [0.15, -1, 0.3 * Math.max(0, r * l)], canela: [0.05, -1, -0.25 * Math.max(0, r * l)],
      }));
    } },
    rodar: { ms: 1500, quadro(q, k, t, o, av) {
      q.ry = 4 * PI * suave(fase(k, 0.05, 0.8)); q.y = arco(fase(k, 0.05, 0.8)) * 0.5;
      membros(q, av.alvo, () => ({ ...PERNAS, bracoSup: [1, 0.2, 0], anteBraco: [1, 0.35, 0] }));
    } },
    saltitar: { ms: 1800, quadro(q, k, t, o, av) { // agacha-se e salta como um sapo, três vezes
      const c = (k * 3) % 1, ar = arco(fase(c, 0.35, 0.9)), baixo = arco(fase(c, 0, 0.4));
      q.y = ar * 0.42 - baixo * 0.2; q.sy = 1 - 0.18 * baixo + 0.1 * ar;
      membros(q, av.alvo, () => ({ bracoSup: [0.7, -0.6 + ar * 1.6, 0.4], anteBraco: [0.3, -0.6 + ar * 1.6, 0.4],
        coxa: [0.5 + 0.6 * baixo, -1, 0.9 * baixo], canela: [0.1, -1, -0.9 * baixo] }));
    } },
    /** Ecrã inicial: a mesma dança para todos, ao ritmo (o.festa.tempo = batidas desde o início).
     *  Muda de passo a cada 4 batidas; com as mãos do jogador no ar, todos levantam as deles. */
    coreografia: { ms: 1000, quadro(q, k, t, o, av) {
      const b = Math.max(0, o.festa.tempo - o.atraso), passo = Math.floor(b / 4) % 4, c = b % 4;
      const r = sin(PI * b), salto = abs(r), lado = o.lado;
      const pernas = (l) => ({ coxa: [0.18, -1, 0.45 * Math.max(0, r * l)], canela: [0.06, -1, -0.5 * Math.max(0, r * l)] });
      if (o.festa.maos) {
        q.y = salto * 0.16; q.rz = r * 0.06;
        membros(q, av.alvo, (l) => ({ ...pernas(l), bracoSup: [0.4, 1, 0], anteBraco: [0.15 + 0.3 * sin(PI * b * 2 + l), 1, 0] }));
      } else if (passo === 0) {      // braços no ar, de um lado para o outro
        q.y = salto * 0.1; q.x = r * 0.1; q.rz = -r * 0.13;
        membros(q, av.alvo, (l) => ({ ...pernas(l), bracoSup: [0.45 + 0.5 * r * l, 1, 0], anteBraco: [0.15 + 0.7 * r * l, 1, 0] }));
      } else if (passo === 1) {      // um braço aponta ao céu, a outra mão na anca
        const cima = (Math.floor(c) % 2 ? -1 : 1) * lado;
        q.y = abs(sin(PI * b * 2)) * 0.06; q.rz = -cima * 0.16; q.x = cima * 0.07; q.ry = cima * 0.25;
        membros(q, av.alvo, (l) => (l === cima
          ? { bracoSup: [0.9, 1, 0.1], anteBraco: [0.8, 1, 0.1], coxa: [0.45, -1, 0], canela: [0.25, -1, 0] }
          : { bracoSup: [0.8, -0.7, 0], anteBraco: [-0.75, -0.5, 0.35], coxa: [0.12, -1, 0.3], canela: [0, -1, -0.4] }));
      } else if (passo === 2) {      // mãos a rodar à frente, com passos para o lado
        const a = 2 * PI * b;
        q.x = lado * 0.16 * sin(PI * b / 2); q.y = salto * 0.07; q.rz = -lado * 0.1 * sin(PI * b / 2);
        membros(q, av.alvo, (l) => ({ ...pernas(l), bracoSup: [0.5, -0.35, 0.8],
          anteBraco: [-0.75, 0.35 + 0.5 * sin(a + (l > 0 ? PI : 0)), 0.55 + 0.4 * Math.cos(a + (l > 0 ? PI : 0))] }));
      } else {                       // saltos em estrela e uma pirueta
        q.y = salto * 0.34; q.ry = lado * 2 * PI * suave(fase(c, 1.9, 3.6)); q.sy = 1 - 0.1 * Math.max(0, 0.3 - salto) / 0.3;
        membros(q, av.alvo, () => ({ bracoSup: [0.8, 0.2 + salto, 0], anteBraco: [0.7, 0.5 + salto, 0], coxa: [0.12 + 0.4 * salto, -1, 0], canela: [0.08 + 0.3 * salto, -1, 0] }));
      }
    } },
    /** "Como queres jogar?": marca o compasso, sem deixar de imitar o jogador. */
    balancar: { ms: 1070, quadro(q, k) { q.y = 0.05 * abs(sin(2 * PI * k)); q.rz = 0.035 * sin(2 * PI * k); } },
    /** "Como queres jogar?": mostra o telemóvel com uma mão e tem a outra na anca. */
    mostrar: { ms: 2140, quadro(q, k, t, o, av) {
      const r = sin(4 * PI * k);
      q.y = 0.05 * abs(r); q.rz = -0.05 + 0.04 * r;
      membros(q, av.alvo, (l) => (l > 0
        ? { bracoSup: [0.8, 0.1 + 0.08 * r, 0.35], anteBraco: [0.05, 1, 0.25], ...PERNAS }
        : { bracoSup: [0.8, -0.75, -0.1], anteBraco: [-0.75, -0.5, 0.35], coxa: [0.3, -1, 0.05], canela: [0.12, -1, 0] }));
    } },
    /** "Escolhe os movimentos": demonstra um dos movimentos do Segue o Ritmo (o.pose = id em poses.js). */
    posar: { ms: 1500, quadro(q, k, t, o, av) {
      const firme = arco(fase(k, 0, 0.14));
      q.y = firme * 0.06; q.sy = 1 + firme * 0.05;
      fazerPose(q, av, o.pose);
    } },
    /** COMO JOGAR: repete um dos GESTOS (o.gesto). Usa-se com ciclo: true. */
    demonstrar: { ms: 1000, quadro(q, k, t, o, av) { GESTOS[o.gesto](q, av, t); } },
    /* Quem chama é que diz o movimento, em cada frame: mover(q, por), com por(l => ({ bracoSup, anteBraco, coxa, canela })) (aula.js) */
    ensinar: { ms: 1000, quadro(q, k, t, o, av) { o.mover(q, (f) => membros(q, av.alvo, (l) => ({ ...PERNAS, ...f(l) }))); } },
    /** Sala de jogos: sentado no sofá a bater palmas com a música; quando o jogador acerta, vibra.
     *  o.sala = { tempo: batidas da música, alegria: 0..1 } */
    sofa: { ms: 1000, quadro(q, k, t, o, av) {
      const b = o.sala.tempo, bate = abs(sin(PI * b)), feliz = o.sala.alegria > 0.25;
      q.y = feliz ? 0.16 * abs(sin(t * 9 + o.atraso * 6)) : 0.015 * bate;
      q.rz = 0.05 * sin(PI * b + o.atraso * 9);
      q.sombra = 0;
      membros(q, av.alvo, (l) => ({
        coxa: [0.14, -0.1, 1], canela: [0.04, -1, feliz ? 0.5 * sin(t * 12 + l) : 0.12],
        bracoSup: feliz ? [0.5, 1, 0.1] : [0.4, -0.7, 0.65],
        anteBraco: feliz ? [0.25 + 0.4 * sin(t * 13 + l), 1, 0.1] : [-0.72 + 0.75 * bate, 0.35, 0.75],
      }));
    } },
    /** Sala de jogos: de pé, a jogar numa máquina (mãos nos comandos). */
    maquina: { ms: 1000, quadro(q, k, t, o, av) {
      const u = t + o.atraso * 7, feliz = o.sala.alegria > 0.25;
      q.y = feliz ? 0.2 * abs(sin(t * 8 + o.atraso * 6)) : 0.025 * abs(sin(PI * o.sala.tempo));
      q.rz = 0.09 * sin(u * 2.3) * abs(sin(u * 0.7)); q.rx = 0.05;
      membros(q, av.alvo, (l) => (feliz
        ? { ...PERNAS, bracoSup: [0.6, 1, 0], anteBraco: [0.3 + 0.3 * sin(t * 13 + l), 1, 0] }
        : { coxa: [0.14, -1, 0], canela: [0.06, -1, -0.05], bracoSup: [0.22, -0.85, 0.45], anteBraco: [-0.2 + 0.16 * sin(u * (l > 0 ? 13 : 7)), -0.05 + 0.1 * sin(u * 11 * l), 1] }));
    } },
    /** Concurso de televisão: fala ao microfone (mão direita) e aponta para o concorrente. */
    apresentar: { ms: 2600, quadro(q, k, t, o, av) {
      const r = sin(t * 4.8);
      q.y = 0.04 * abs(r); q.rz = 0.045 * r; q.ry = 0.18 * sin(t * 1.3);
      membros(q, av.alvo, (l) => (l > 0
        ? { ...PERNAS, bracoSup: [0.45, -0.62, 0.55], anteBraco: [-0.42, 0.78, 0.55] }
        : { ...PERNAS, bracoSup: [0.8, -0.35 + 0.3 * r, 0.3], anteBraco: [0.75, 0.35 + 0.4 * r, 0.4] }));
    } },
    /** Leva as mãos à cabeça. */
    susto: { ms: 1300, quadro(q, k, t, o, av) {
      const a = trava(fase(k, 0, 0.12)) * (1 - suave(fase(k, 0.85, 1)));
      q.y = 0.2 * arco(fase(k, 0, 0.2)); q.rx = -0.12 * a; q.rz = 0.07 * sin(t * 22) * a;
      membros(q, av.alvo, () => ({ ...PERNAS, bracoSup: [1, 0.45, 0.1], anteBraco: [-0.75, 1, 0.15] }));
    } },
    bambolear: { ms: 2200, quadro(q, k, t, o, av) {
      const r = sin(t * 8);
      q.rz = r * 0.2; q.y = abs(r) * 0.05; q.ry = 0.5 * sin(t * 2.8);
      membros(q, av.alvo, () => ({ ...PERNAS, bracoSup: [0.8, -0.6, 0], anteBraco: [1, -0.05 + 0.3 * abs(r), 0] }));
    } },
  };

  /* ---------------- O quadro de cada instante ---------------- */
  const novoQuadro = () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, sombra: 1,
    tinta: null, forca: 0, tonto: false, estrelas: false, gelo: 0, membros: false });

  function quadro(av, dt) {
    const q = novoQuadro();
    const a = av.animacao;
    if (!a) return q;
    a.t += dt;
    let k = a.t / a.def.ms;
    if (k >= 1) {
      if (a.op.ciclo) k %= 1;
      else if (a.op.fica) k = 1;
      else { av.animacao = null; return q; }
    }
    a.def.quadro(q, k, a.t / 1000, a.op, av);
    return q;
  }

  /* ---------------- Efeitos presos ao boneco: cor, olhos em X, estrelas e gelo ---------------- */
  const caixa = new THREE.BoxGeometry(1, 1, 1), disco = new THREE.CylinderGeometry(1, 1, 0.2, 20), formaEstrela = new THREE.OctahedronGeometry(0.075);
  const [preto, branco, amarelo] = ['#0d1430', '#ffffff', '#ffd23f'].map((color) => new THREE.MeshBasicMaterial({ color }));
  function criarEfeitos(av) {
    const olhos = new THREE.Group(); // dois discos brancos com um X
    olhos.visible = false;
    for (const l of [-1, 1]) {
      const o = new THREE.Group();
      const d = new THREE.Mesh(disco, branco);
      d.rotation.x = PI / 2;
      o.add(d);
      for (const a of [PI / 4, -PI / 4]) {
        const r = new THREE.Mesh(caixa, preto);
        r.scale.set(0.34, 1.7, 0.3); r.rotation.z = a; r.position.z = 0.1;
        o.add(r);
      }
      o.userData.lado = l;
      olhos.add(o);
    }
    av.raiz.add(olhos);

    const estrelas = new THREE.Group();
    estrelas.visible = false;
    for (let i = 0; i < 5; i++) {
      const e = new THREE.Mesh(formaEstrela, i % 2 ? branco : amarelo);
      e.position.set(sin(i / 5 * 2 * PI) * 0.4, 0, Math.cos(i / 5 * 2 * PI) * 0.4);
      estrelas.add(e);
    }
    av.base.add(estrelas);

    const gelo = new THREE.Mesh(caixa, new THREE.MeshToonMaterial({ color: '#bfeaff', transparent: true, opacity: 0.55, depthWrite: false }));
    gelo.visible = false;
    av.giro.add(gelo);

    const alvo = new THREE.Vector3(), cor = new THREE.Color(), limpo = new THREE.Color('#ffffff');
    let forcaAntes = 0;

    /** Mistura a cor de cada peça com a tinta (a cabeça tem a cor nos vértices: multiplica). */
    function pintar(tinta, forca) {
      if (forca === 0 && forcaAntes === 0) return;
      forcaAntes = forca;
      if (tinta) cor.set(tinta);
      for (const { malha, papel } of av.pecas) {
        malha.material.color.set(av.personagem.cores[papel]);
        if (forca) malha.material.color.lerp(cor, forca);
      }
      av.matFundido.color.copy(limpo);
      if (forca) av.matFundido.color.lerp(cor, forca);
    }

    return {
      /** Põe os olhos em X no sítio dos olhos desta personagem (à frente dos óculos, se os tiver). */
      vestir(p, R, frente = 0) {
        const o = p.olhos || SOR.personagens.OLHOS;
        olhos.children.forEach((g) => {
          g.position.set(g.userData.lado * o.x * R, o.y * R, (o.z + o.r + 0.06 + frente) * R);
          g.scale.setScalar(o.r * 1.25 * R);
        });
        av.cabeca.add(olhos);
        forcaAntes = 1;
        pintar(null, 0);
      },
      atualizar(q, dt) {
        pintar(q.tinta, q.forca);
        olhos.visible = q.tonto;
        estrelas.visible = q.estrelas;
        if (q.estrelas) {
          av.cabeca.getWorldPosition(alvo);
          av.base.worldToLocal(alvo);
          estrelas.position.copy(alvo); estrelas.position.y += 0.42;
          estrelas.rotation.y += dt * 0.006;
          for (const e of estrelas.children) e.rotation.y -= dt * 0.012;
        }
        gelo.visible = q.gelo > 0;
        if (gelo.visible) gelo.scale.set(1.15 * q.gelo, 1.95 * q.gelo, 0.85 * q.gelo);
        gelo.position.y = 0.12;
      },
    };
  }

  return { LISTA, GESTOS: Object.keys(GESTOS), MERGULHO, quadro, passada, criarEfeitos };
})();
