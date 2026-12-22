/*
 * galeria.js — O cenário do "Museu Maluco": um museu à noite, com o luar a entrar pelas janelas.
 *
 * O boneco está sempre em z = 0, virado para −z: quem anda é o museu. O corredor é feito de troços de
 * 8 m que, ao passarem para trás da câmara, voltam a aparecer lá ao fundo, por isso nunca acaba. No fim
 * da corrida está o esqueleto do dinossauro, a quem falta um osso.
 *
 *   const galeria = SOR.galeria.criar();      cena.add(galeria.g);
 *   galeria.andar(metros, falta);             metros já andados e quantos faltam até ao dinossauro
 *   galeria.falha(vetor);                     onde falta o osso
 *   galeria.encaixar();                       o osso chega ao sítio e o dinossauro começa a dançar
 *   galeria.animar(t, dt, batida);
 *   galeria.libertar();
 *   SOR.galeria.osso()                        o osso que o boneco leva às costas
 *   SOR.galeria.pedestal()                    pedestal com rodas, para as estátuas que aparecem no caminho
 *   SOR.galeria.dinossauro()                  o esqueleto sozinho (no mapa)
 */
SOR.galeria = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, abs, exp, max, min, PI } = Math;
  const TROCO = 8, N = 7, PAREDE = 4.3, TETO = 5.3, NOITE = '#1c2560';
  const OSSO = '#fff3d6', PEDRA = '#dfe5ff', PEDRA2 = '#b9c3ee', OURO = '#ffcf4a';

  /* ======================= Ossos ======================= */
  const CIMA = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  /** Osso do ponto a ao ponto b, com um nó em cada ponta. */
  function ligar(p, a, b, r, nos = 1.6, cor = OSSO) {
    D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = D.length();
    E.setFromQuaternion(Q.setFromUnitVectors(CIMA, D.normalize()));
    p('cilindro', cor, [0, 1, 2].map((i) => (a[i] + b[i]) / 2), [r, l, r], { rot: [E.x, E.y, E.z] });
    for (const c of [a, b]) p('esfera', cor, c, r * nos);
  }
  function osso() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('cilindro', OSSO, [0, 0, 0], [0.065, 0.66, 0.065]);
    for (const y of [-0.35, 0.35]) for (const x of [-0.07, 0.07]) p('esfera', OSSO, [x, y, 0], 0.098);
    return SOR.fundir(g);
  }

  /** O tiranossauro, virado para +z. A canela direita só aparece quando chega o osso. */
  function dinossauro() {
    const g = new THREE.Group(), parte = (pai, pos, f) => { const h = new THREE.Group(); h.position.set(...pos); f(SOR.pincel(h)); SOR.fundir(h); pai.add(h); return h; };
    const corpo = parte(g, [0, 0, 0], (p) => {
      const COLUNA = [[0, 1.95, -0.4], [0, 2.2, -0.02], [0, 2.5, 0.32], [0, 2.82, 0.6], [0, 3.12, 0.82], [0, 3.38, 1.0]];
      COLUNA.forEach((c, i) => { if (i) ligar(p, COLUNA[i - 1], c, 0.095, 1.5); p('cone', OSSO, [0, c[1] + 0.17, c[2] - 0.12], [0.06, 0.24, 0.06], { rot: [-0.7, 0, 0] }); });
      [[2.02, 0.02, 0.4], [2.26, 0.3, 0.44], [2.52, 0.56, 0.4], [2.76, 0.78, 0.32]].forEach(([y, z, r]) => p('aro', OSSO, [0, y - 0.16, z + 0.1], [r, r * 1.12, r], { rot: [-0.75, 0, 0] }));
      for (const s of [-1, 1]) {
        p('esfera', OSSO, [s * 0.24, 1.92, -0.38], [0.2, 0.24, 0.3]);
        ligar(p, [s * 0.36, 1.88, -0.36], [s * 0.5, 1.18, 0.26], 0.12);
        if (s > 0) ligar(p, [0.5, 1.18, 0.26], [0.46, 0.52, -0.26], 0.085);
        ligar(p, [s * 0.46, 0.52, -0.26], [s * 0.48, 0.14, 0.08], 0.075);
        for (const d of [-1, 0, 1]) p('cone', OSSO, [s * 0.48 + d * 0.13, 0.08, 0.3 - abs(d) * 0.05], [0.06, 0.4, 0.06], { rot: [PI / 2, 0, -d * 0.4] });
      }
    });
    const canela = parte(g, [-0.48, 0.85, 0], (p) => ligar(p, [-0.02, 0.33, 0.26], [0.02, -0.33, -0.26], 0.085));
    const cauda = parte(g, [0, 1.95, -0.45], (p) => { const C = [[0, 0, 0], [0, 0.02, -0.55], [0, 0.14, -1.08], [0, 0.36, -1.55], [0, 0.68, -1.95], [0, 1.06, -2.2]]; C.forEach((c, i) => { if (i) ligar(p, C[i - 1], c, 0.1 - i * 0.014, 1.45); }); });
    const cabeca = parte(g, [0, 3.38, 1.02], (p) => {
      p('esfera', OSSO, [0, 0.2, 0.22], [0.36, 0.33, 0.42]); p('caixa', OSSO, [0, 0.16, 0.72], [0.46, 0.34, 0.62]); p('esfera', OSSO, [0, 0.2, 1.02], [0.24, 0.16, 0.12]);
      for (const s of [-1, 1]) {
        p('esfera', '#20253f', [s * 0.25, 0.3, 0.42], [0.1, 0.12, 0.12]); p('esfera', '#8dff9a', [s * 0.3, 0.3, 0.47], 0.045, { luz: true }); p('esfera', '#20253f', [s * 0.1, 0.28, 1.06], 0.04);
        for (let i = 0; i < 4; i++) p('cone', '#ffffff', [s * 0.18, -0.07, 0.52 + i * 0.14], [0.05, 0.16, 0.05], { rot: [PI, 0, 0] });
      }
    });
    const maxilar = parte(cabeca, [0, -0.02, 0.16], (p) => { p('caixa', OSSO, [0, -0.16, 0.46], [0.38, 0.1, 0.84]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p('cone', '#ffffff', [s * 0.14, -0.05, 0.5 + i * 0.14], [0.04, 0.13, 0.04]); });
    const bracos = [-1, 1].map((s) => parte(g, [s * 0.34, 2.62, 0.82], (p) => { ligar(p, [0, 0, 0], [s * 0.1, -0.28, 0.12], 0.045); ligar(p, [s * 0.1, -0.28, 0.12], [s * 0.04, -0.2, 0.42], 0.04); for (const d of [-1, 1]) p('cone', OSSO, [s * 0.04 + d * 0.05, -0.18, 0.5], [0.025, 0.14, 0.025], { rot: [PI / 2, 0, 0] }); }));
    maxilar.rotation.x = 0.22;
    return {
      g, canela,
      /** k = 0 parado, 1 a dançar ao ritmo da música. */
      dancar(k, batida, t) {
        const s = sin(batida * PI), pulo = abs(s);
        corpo.position.y = 0; g.position.y = (g.userData.y || 0) + 0.12 * k * pulo; g.rotation.z = 0.07 * k * s;
        cabeca.rotation.set(0.16 * k * pulo + 0.02 * sin(t), 0.25 * k * sin(batida * PI / 2) + 0.05 * sin(t * 0.6), 0);
        maxilar.rotation.x = 0.16 + 0.03 * sin(t * 1.3) + 0.34 * k * pulo;
        cauda.rotation.set(0, 0.12 * sin(t * 0.9) + 0.5 * k * s, 0);
        bracos.forEach((b, i) => { b.rotation.x = -0.9 * k * abs(sin(batida * PI + i * PI / 2)); });
      },
    };
  }

  /* ======================= Peças expostas (viradas para +z) ======================= */
  function base(p, h = 0.85) {
    p('caixa', PEDRA, [0, h / 2, 0], [0.92, h, 0.92]); p('caixa', PEDRA2, [0, h, 0], [1.08, 0.1, 1.08]); p('caixa', PEDRA2, [0, 0.06, 0], [1.08, 0.12, 1.08]);
    p('caixa', OURO, [0, h * 0.58, 0.47], [0.42, 0.17, 0.02]);
  }
  const PECAS = {
    armadura(p) {
      base(p, 0.3);
      for (const s of [-1, 1]) {
        p('cilindro', '#aab6d6', [s * 0.14, 0.7, 0], [0.1, 0.72, 0.1]); p('esfera', '#8f9cc2', [s * 0.14, 0.42, 0.07], [0.12, 0.08, 0.19]); p('esfera', '#dfe7fb', [s * 0.14, 0.76, 0.06], 0.1);
        p('esfera', '#dfe7fb', [s * 0.36, 1.6, 0], 0.16); p('cilindro', '#aab6d6', [s * 0.42, 1.34, 0.06], [0.08, 0.46, 0.08], { rot: [-0.25, 0, 0] }); p('esfera', '#8f9cc2', [s * 0.43, 1.1, 0.13], 0.1);
      }
      p('tronco', '#c5d0ec', [0, 1.34, 0], [0.32, 0.62, 0.22], { rot: [PI, 0, 0] }); p('caixa', OURO, [0, 1.04, 0], [0.48, 0.07, 0.34]);
      p('esfera', '#dfe7fb', [0, 1.9, 0], [0.21, 0.25, 0.22]); p('caixa', '#20253f', [0, 1.92, 0.19], [0.26, 0.05, 0.06]); for (const x of [-0.06, 0, 0.06]) p('caixa', '#20253f', [x, 1.81, 0.2], [0.018, 0.08, 0.04]);
      for (let i = 0; i < 4; i++) p('esfera', '#ff5a5f', [0, 2.17 + i * 0.05, -0.02 - i * 0.09], [0.05, 0.13, 0.1]);
      p('cilindro', '#a5673f', [0.5, 1.4, 0.2], [0.028, 2.2, 0.028]); p('cone', '#dfe7fb', [0.5, 2.6, 0.2], [0.07, 0.24, 0.07]); p('caixa', '#ff5a5f', [0.67, 2.26, 0.2], [0.32, 0.22, 0.015]);
      p('disco', '#4c6fe0', [-0.42, 1.12, 0.26], [0.27, 0.05, 0.27], { rot: [PI / 2, 0, 0] }); p('disco', OURO, [-0.42, 1.12, 0.29], [0.12, 0.05, 0.12], { rot: [PI / 2, 0, 0] });
    },
    sarcofago(p) {
      base(p, 0.22);
      p('esfera', '#f2b632', [0, 1.12, 0], [0.42, 0.98, 0.3]); p('caixa', '#d99a1c', [0, 0.3, 0], [0.6, 0.14, 0.44]);
      for (let i = 0; i < 4; i++) { const y = 0.52 + i * 0.17, r = 0.42 * Math.sqrt(1 - ((y - 1.12) / 0.98) ** 2); p('cilindro', i % 2 ? '#e0353b' : '#2f6fd0', [0, y, 0], [r * 1.015, 0.07, r * 0.735]); }
      p('esfera', '#2f6fd0', [0, 1.78, -0.03], [0.38, 0.4, 0.27]); for (let i = 0; i < 3; i++) p('cilindro', '#ffcf4a', [0, 1.62 + i * 0.13, -0.03], [0.385 - i * 0.02, 0.045, 0.275]);
      p('esfera', '#f6cf9a', [0, 1.76, 0.12], [0.24, 0.27, 0.16]); for (const s of [-1, 1]) { p('esfera', '#20253f', [s * 0.09, 1.79, 0.27], [0.045, 0.028, 0.02]); p('cilindro', '#f2b632', [s * 0.15, 1.27, 0.25], [0.055, 0.42, 0.055], { rot: [0, 0, s * 0.95] }); }
      p('cilindro', '#2f6fd0', [0, 1.45, 0.24], [0.045, 0.2, 0.045]); p('cone', '#ffcf4a', [0, 2.2, 0.14], [0.05, 0.2, 0.05]);
    },
    gato(p) {
      base(p, 0.8);
      p('esfera', '#2b3056', [0, 1.14, -0.08], [0.24, 0.32, 0.28]); p('esfera', '#2b3056', [0, 1.6, 0.06], [0.19, 0.18, 0.18]); p('cilindro', '#2b3056', [0, 1.4, 0.0], [0.13, 0.26, 0.13]); p('cilindro', OURO, [0, 1.42, 0.02], [0.145, 0.07, 0.145]);
      for (const s of [-1, 1]) { p('cone', '#2b3056', [s * 0.11, 1.81, 0.04], [0.07, 0.2, 0.05]); p('esfera', '#8dff9a', [s * 0.075, 1.63, 0.21], [0.035, 0.04, 0.02], { luz: true }); p('cilindro', '#2b3056', [s * 0.1, 1.04, 0.16], [0.055, 0.42, 0.055]); p('esfera', '#2b3056', [s * 0.1, 0.89, 0.2], [0.07, 0.045, 0.1]); }
      p('esfera', '#ff8fc8', [0, 1.575, 0.235], [0.025, 0.018, 0.02]); p('cilindro', '#2b3056', [0.3, 1.08, -0.2], [0.04, 0.5, 0.04], { rot: [0.2, 0, -0.5] });
    },
    vaso(p) {
      base(p);
      p('tronco', '#d9702f', [0, 1.05, 0], [0.2, 0.24, 0.2]); p('esfera', '#e8853f', [0, 1.38, 0], [0.34, 0.36, 0.34]); p('cilindro', '#e8853f', [0, 1.78, 0], [0.13, 0.24, 0.13]); p('cilindro', '#d9702f', [0, 1.91, 0], [0.21, 0.06, 0.21]);
      p('cilindro', '#2b3056', [0, 1.38, 0], [0.345, 0.13, 0.345]); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; p('cone', '#ffd9a0', [sin(a) * 0.34, 1.38, cos(a) * 0.34], [0.045, 0.1, 0.02], { rot: [0, a, 0] }); }
      for (const s of [-1, 1]) p('aro', '#d9702f', [s * 0.27, 1.68, 0], [0.13, 0.17, 0.16]);
    },
    globo(p) {
      base(p, 0.6);
      p('esfera', '#4cc9f0', [0, 1.36, 0], 0.46); for (const [x, y, z, r] of [[0.16, 1.52, 0.33, 0.2], [-0.24, 1.3, 0.3, 0.17], [0.3, 1.18, 0.2, 0.15], [-0.1, 1.68, 0.2, 0.16], [0.02, 1.02, 0.24, 0.13]]) p('esfera', '#6fdc7c', [x, y, z], [r, r * 0.8, r * 0.7]);
      p('aro', OURO, [0, 1.36, 0], [0.55, 0.55, 0.3], { rot: [0, 0.5, 0.4] }); p('cilindro', '#a5673f', [0, 0.78, 0], [0.09, 0.3, 0.09]); p('disco', '#a5673f', [0, 0.68, 0], [0.3, 0.06, 0.3]);
    },
    diamante(p) {
      base(p); p('disco', '#e0353b', [0, 0.93, 0], [0.4, 0.08, 0.4]);
      p('cone', '#8be9ff', [0, 1.2, 0], [0.3, 0.42, 0.3], { rot: [PI, 0, 0], luz: true }); p('tronco', '#c9f6ff', [0, 1.48, 0], [0.3, 0.14, 0.3], { luz: true });
      for (const [x, y, z] of [[0.24, 1.68, 0.15], [-0.28, 1.36, 0.2], [0.05, 1.8, 0]]) for (const r of [0, PI / 2]) p('caixa', '#ffffff', [x, y, z], [0.15, 0.022, 0.022], { rot: [0, 0, r + 0.2], luz: true });
    },
    meteorito(p) {
      base(p, 0.6);
      p('esfera', '#5b4a86', [0, 1.02, 0], [0.48, 0.36, 0.4]); p('esfera', '#6d5a9e', [0.16, 1.18, 0.1], [0.28, 0.24, 0.26]); for (const [x, y, z, r] of [[-0.22, 1.12, 0.3, 0.09], [0.12, 0.98, 0.38, 0.07], [0.26, 1.3, 0.28, 0.06]]) p('esfera', '#3a2d5e', [x, y, z], [r, r, r * 0.5]);
      for (const [x, y, z, a, h] of [[-0.12, 1.42, 0.05, 0.3, 0.36], [0.05, 1.5, 0, -0.1, 0.46], [0.24, 1.44, 0, -0.5, 0.32]]) p('cone', '#7dffb0', [x, y, z], [0.08, h, 0.08], { rot: [0, 0, a], luz: true });
    },
    foguetao(p) {
      base(p, 0.6);
      p('cilindro', '#ffffff', [0, 1.4, 0], [0.22, 0.86, 0.22]); p('cone', '#ff5a5f', [0, 2.05, 0], [0.22, 0.46, 0.22]); p('cilindro', '#ff5a5f', [0, 1.08, 0], [0.226, 0.1, 0.226]);
      p('esfera', '#4cc9f0', [0, 1.55, 0.17], [0.1, 0.1, 0.08]); p('aro', '#8f9cc2', [0, 1.55, 0.21], [0.11, 0.11, 0.1]); p('tronco', '#8f9cc2', [0, 0.9, 0], [0.17, 0.14, 0.17]);
      for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + 0.5; p('caixa', '#ff5a5f', [sin(a) * 0.3, 0.94, cos(a) * 0.3], [0.05, 0.42, 0.26], { rot: [0, a, 0] }); }
    },
  };
  // [esquerda, direita] de cada troço
  const TROCOS = [['armadura', 'vaso'], ['sarcofago', 'gato'], ['globo', 'foguetao'], ['diamante', 'armadura'], ['gato', 'sarcofago'], ['meteorito', 'globo'], ['vaso', 'diamante']];

  /* ======================= O corredor ======================= */
  function janela(p, s, z) {
    const x = s * PAREDE;
    p('caixa', PEDRA2, [x, 2.55, z], [0.16, 2.5, 1.6]); p('cilindro', PEDRA2, [x, 3.8, z], [0.8, 0.16, 0.8], { rot: [0, 0, PI / 2] });
    p('caixa', '#2a47b8', [x - s * 0.05, 2.55, z], [0.12, 2.3, 1.36], { luz: true }); p('cilindro', '#2a47b8', [x - s * 0.05, 3.7, z], [0.68, 0.12, 0.68], { rot: [0, 0, PI / 2], luz: true });
    p('esfera', '#fff6c8', [x - s * 0.1, 3.5, z - 0.12], [0.03, 0.27, 0.27], { luz: true }); for (const [y, d, r] of [[2.7, 0.4, 0.035], [2.2, -0.35, 0.03], [3.05, -0.5, 0.04], [1.8, 0.2, 0.03]]) p('bolinha', '#ffffff', [x - s * 0.1, y, z + d], r, { luz: true });
    p('caixa', PEDRA, [x - s * 0.12, 2.95, z], [0.05, 2.9, 0.07]); for (const y of [2.1, 3.1]) p('caixa', PEDRA, [x - s * 0.12, y, z], [0.05, 0.07, 1.4]); p('caixa', PEDRA, [x - s * 0.1, 1.3, z], [0.34, 0.12, 1.8]);
  }

  function troco([esq, dir], i) {
    const g = new THREE.Group(), p = SOR.pincel(g), M = -TROCO / 2;
    // Chão de mármore e passadeira com losangos
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) p('caixa', (a + b) % 2 ? '#8390d6' : '#6f7cc4', [-3.58 + a * 1.433, -0.05, -0.667 - b * 1.333], [1.433, 0.1, 1.333]);
    p('caixa', OURO, [0, 0.005, M], [2.7, 0.02, TROCO]); p('caixa', '#c92f4d', [0, 0.012, M], [2.46, 0.02, TROCO]);
    for (let b = 0; b < 4; b++) p('caixa', '#e2526d', [0, 0.018, -1 - b * 2], [0.8, 0.02, 0.8], { rot: [0, PI / 4, 0] });
    // Teto e paredes, com lambril em baixo e friso dourado
    p('caixa', '#2b3577', [0, TETO + 0.05, M], [PAREDE * 2 + 0.6, 0.1, TROCO]); for (const z of [-0.2, -4.2]) p('caixa', '#3d4a97', [0, TETO - 0.12, z], [PAREDE * 2, 0.24, 0.36]);
    for (const s of [-1, 1]) {
      p('caixa', '#4d5fbd', [s * (PAREDE + 0.1), 3.2, M], [0.2, 4.3, TROCO]); p('caixa', '#37469a', [s * (PAREDE + 0.08), 0.55, M], [0.24, 1.1, TROCO]);
      p('caixa', OURO, [s * (PAREDE - 0.03), 1.12, M], [0.08, 0.07, TROCO]); p('caixa', OURO, [s * (PAREDE - 0.03), TETO - 0.35, M], [0.08, 0.08, TROCO]); p('caixa', '#27326f', [s * (PAREDE - 0.06), 0.1, M], [0.12, 0.2, TROCO]);
      // Coluna na junção com o troço seguinte
      const x = s * (PAREDE - 0.28);
      p('cilindro', PEDRA, [x, 2.6, 0], [0.24, 5, 0.24]); for (let k = 0; k < 8; k++) { const a = k * PI / 4; p('cilindro', PEDRA2, [x + sin(a) * 0.225, 2.6, cos(a) * 0.225], [0.035, 4.6, 0.035]); }
      p('caixa', PEDRA2, [x, 0.14, 0], [0.72, 0.28, 0.72]); p('cilindro', PEDRA, [x, 0.34, 0], [0.32, 0.14, 0.32]); p('caixa', PEDRA2, [x, TETO - 0.34, 0], [0.72, 0.24, 0.72]); p('cilindro', PEDRA, [x, TETO - 0.54, 0], [0.32, 0.16, 0.32]);
      // Uma peça por lado, a olhar para quem vem na passadeira
      const h = new THREE.Group();
      h.position.set(s * 2.72, 0, M); h.rotation.y = -s * 0.75;
      PECAS[s < 0 ? esq : dir](SOR.pincel(h));
      g.add(h);
      // Cordão de veludo à frente
      for (const z of [M - 0.95, M + 0.95]) { p('cilindro', OURO, [s * 1.78, 0.42, z], [0.035, 0.84, 0.035]); p('esfera', OURO, [s * 1.78, 0.88, z], 0.065); p('disco', OURO, [s * 1.78, 0.03, z], [0.15, 0.05, 0.15]); }
      for (let k = 0; k < 7; k++) { const u = (k + 0.5) / 7; p('esfera', '#e0353b', [s * 1.78, 0.78 - 0.24 * sin(PI * u), M - 0.95 + 1.9 * u], [0.035, 0.05, 0.16]); }
    }
    janela(p, i % 2 ? 1 : -1, -1.95); janela(p, i % 2 ? 1 : -1, -6.05);
    SOR.fundir(g);
    // Luar: um feixe por troço, da janela para a passadeira
    const s = i % 2 ? 1 : -1, luar = SOR.feixe('#86a8ff', 1.35, 6.2, { forca: 0.3 });
    luar.position.set(s * (PAREDE - 0.1), 4, -1.95);
    luar.quaternion.setFromUnitVectors(CIMA, D.set(-s * 3.6, -4, 1.4).normalize());
    g.add(luar);
    return g;
  }

  /** Quadro com a cara de uma das personagens, como um retrato antigo. */
  function quadro(p, personagem, s, z) {
    const g = new THREE.Group(), pinta = SOR.pincel(g), x = s * (PAREDE - 0.02);
    pinta('caixa', OURO, [x, 2.75, z], [0.12, 1.86, 1.62]); pinta('caixa', '#d99a1c', [x - s * 0.03, 2.75, z], [0.12, 1.66, 1.42]); pinta('caixa', personagem.cor, [x - s * 0.05, 2.75, z], [0.12, 1.5, 1.26]);
    SOR.fundir(g);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24), new THREE.MeshBasicMaterial({ transparent: true, color: '#dfe3ff' }));
    m.geometry.userData.propria = m.material.userData.proprio = true;
    m.material.map = new THREE.TextureLoader().load(SOR.retratos.personagem(personagem));
    m.material.map.colorSpace = THREE.SRGBColorSpace;
    m.position.set(x - s * 0.12, 2.72, z); m.rotation.y = -s * PI / 2;
    g.add(m);
    g.userData.textura = m.material.map;
    return g;
  }

  /** Pedestal com rodas: a estátua anda sempre à frente do jogador, por isso vem num carrinho. */
  function pedestal() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('disco', PEDRA, [0, 0.36, 0], [0.56, 0.4, 0.56]); p('disco', OURO, [0, 0.55, 0], [0.62, 0.07, 0.62]); p('disco', OURO, [0, 0.18, 0], [0.62, 0.07, 0.62]);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; p('cilindro', '#3a4160', [sin(a) * 0.45, 0.08, cos(a) * 0.45], [0.08, 0.08, 0.08], { rot: [0, 0, PI / 2] }); }
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; p('caixa', PEDRA2, [sin(a) * 0.55, 0.36, cos(a) * 0.55], [0.12, 0.3, 0.04], { rot: [0, a, 0] }); }
    return SOR.fundir(g);
  }

  function criar() {
    const g = new THREE.Group(), fundo = SOR.fundoDeEcra('uniform vec3 cor; void main() { gl_FragColor = vec4(cor, 1.0); }', { cor: { value: new THREE.Color(NOITE).convertLinearToSRGB() } });
    const trocos = TROCOS.map(troco), quadros = [];
    const caras = SOR.personagens.LISTA;
    trocos.forEach((t, i) => [-2, -6].forEach((z, k) => { const q = quadro(null, caras[(i * 2 + k) % caras.length], i % 2 ? -1 : 1, z); quadros.push(q); t.add(q); }));
    const dino = dinossauro(), sala = new THREE.Group(), chao = new THREE.Group(), p = SOR.pincel(chao);
    p('disco', PEDRA2, [0, 0.12, 0], [2.7, 0.24, 2.7]); p('disco', OURO, [0, 0.25, 0], [2.72, 0.06, 2.72]); p('disco', '#5a4fb0', [0, 0.29, 0], [2.5, 0.04, 2.5]);
    p('caixa', PEDRA, [0, 0.62, 2.45], [1.5, 0.5, 0.12], { rot: [-0.3, 0, 0] }); p('caixa', OURO, [0, 0.63, 2.52], [1.3, 0.34, 0.04], { rot: [-0.3, 0, 0] });
    dino.g.userData.y = 0.3; dino.g.rotation.y = -0.5;
    const luzes = [-1, 1].map((s) => { const f = SOR.feixe('#ffe7a0', 1.7, 6.4, { forca: 0.42 }); f.position.set(s * 2.9, 5.2, 1.6); f.quaternion.setFromUnitVectors(CIMA, D.set(-s * 2.6, -4, -1.6).normalize()); return f; });
    dino.canela.visible = false;
    sala.add(SOR.fundir(chao), dino.g, ...luzes);
    g.add(fundo, ...trocos, sala);
    let encaixe = 0, danca = 0;
    return {
      g, HORIZONTE: NOITE, sala,
      andar(metros, falta) {
        trocos.forEach((t, i) => { const volta = N * TROCO; t.position.z = 12 - ((((12 + i * TROCO - metros) % volta) + volta) % volta); });
        sala.position.z = -falta - 9;
        sala.visible = falta < 40;
      },
      /** Onde está a perna a que falta o osso. */
      falha: (v) => dino.canela.getWorldPosition(v),
      encaixar() { encaixe = 0.001; dino.canela.visible = true; },
      animar(t, dt, batida) {
        if (encaixe) { encaixe = min(1, encaixe + dt / 420); dino.canela.scale.setScalar(1 + 0.9 * (1 - encaixe) * abs(cos(encaixe * 7))); if (encaixe === 1) danca = min(1, danca + dt / 500); }
        dino.dancar(danca, batida, t);
        luzes.forEach((l, i) => { l.material.uniforms.forca.value = 0.4 + 0.3 * danca * exp(-3 * (((batida + i * 0.5) % 1 + 1) % 1)); });
      },
      libertar() { for (const q of quadros) q.userData.textura.dispose(); SOR.libertar(g); },
    };
  }

  return { criar, osso, pedestal, dinossauro, PECAS: Object.keys(PECAS) };
})();
