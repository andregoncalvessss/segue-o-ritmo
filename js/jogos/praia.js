/*
 * praia.js — O cenário da "Salada Maluca": um bar de sumos na praia.
 *
 * O boneco está em z = 0, dentro do bar, virado para a câmara (+z). O balcão fica à frente dele e
 * tapa-lhe as pernas; por trás vê-se a areia, o mar e as ilhas (o mar e o céu são os do Voo, ilhas.js).
 *
 *   const praia = SOR.praia.criar();     cena.add(praia.g);
 *   praia.animar(t, batida);             batida = batidas desde o início da música
 *   praia.libertar();
 *   SOR.praia.BALCAO                     altura do balcão (m): a fruta salta de trás dele
 */
SOR.praia = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, exp } = Math;
  const BALCAO = 0.8;
  const CORES = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#6fdc7c', '#ff8fc8', '#ff9f3a'];
  const RAIO = 50, CENTRO = 42;               // a praia é uma "ilha" enorme: a água começa em z = −8

  function guardaSol(p, x, z, cor, giro = 0) {
    p('cilindro', '#ffffff', [x, 1.05, z], [0.045, 2.2, 0.045]);
    for (let i = 0; i < 8; i++) p('meia', i % 2 ? '#ffffff' : cor, [x, 1.95, z], [1.32, 0.62, 0.3], { rot: [0, giro + (i * PI) / 8, 0] });
    p('esfera', '#ffd23f', [x, 2.6, z], 0.09);
    p('caixa', cor, [x + 0.95, -0.02, z + 0.35], [0.8, 0.05, 1.7], { rot: [0, giro, 0] });
    for (let i = -1; i <= 1; i++) p('caixa', '#ffffff', [x + 0.95 + sin(giro) * i * 0.5, 0.01, z + 0.35 + cos(giro) * i * 0.5], [0.8, 0.02, 0.16], { rot: [0, giro, 0] });
  }

  function areia() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('disco', '#efc687', [0, -0.16, CENTRO], [RAIO + 0.7, 0.2, RAIO + 0.7]);
    p('disco', '#ffe2a6', [0, -0.13, CENTRO], [RAIO - 0.3, 0.2, RAIO - 0.3]);
    for (const [x, z, r] of [[-3.6, -4.2, 1.6], [4.4, -3.4, 1.9], [-7.4, -5, 2.4], [8.2, -5.4, 2.2], [0.6, -5.6, 1.4]]) p('esfera', '#ffe9b8', [x, -0.12, z], [r, 0.16, r * 0.7]);
    guardaSol(p, -4.9, -4.9, '#ff5a5f', 0.5); guardaSol(p, 4.5, -5.6, '#4cc9f0', -0.4); guardaSol(p, 9.4, -6.2, '#ffd23f', 0.2); guardaSol(p, -9.8, -5.8, '#6fdc7c', 0.9);
    // Pranchas de surf espetadas na areia
    [[-3.35, -2.9, '#ff8fc8', '#ffffff', 0.12], [-2.75, -3.1, '#4cc9f0', '#ffd23f', -0.08], [3.55, -2.7, '#6fdc7c', '#ff5a5f', -0.12]].forEach(([x, z, c, r, t]) => {
      p('esfera', c, [x, 0.95, z], [0.27, 1.1, 0.05], { rot: [0, 0, t] }); p('esfera', r, [x, 0.95, z + 0.012], [0.07, 1.05, 0.05], { rot: [0, 0, t] });
    });
    // Castelo de areia
    for (const [x, z, h] of [[2.7, -3.9, 0.5], [3.35, -3.9, 0.5], [3.02, -4.15, 0.8]]) { p('tronco', '#f2c97e', [x, h / 2 - 0.05, z], [0.2, h, 0.2]); p('cone', '#e8b45f', [x, h + 0.05, z], [0.22, 0.26, 0.22]); }
    p('caixa', '#f2c97e', [3.02, 0.12, -3.86], [0.6, 0.34, 0.14]); p('cilindro', '#ffffff', [3.02, 1.12, -4.15], [0.012, 0.36, 0.012]); p('caixa', '#ff5a5f', [3.12, 1.22, -4.15], [0.2, 0.13, 0.01]);
    // Bola de praia
    for (let i = 0; i < 6; i++) p('meia', CORES[i], [-1.95, 0.28, -4.4], [0.33, 0.33, 0.075], { rot: [0.3, (i * PI) / 6, 0.5] }), p('meia', CORES[i], [-1.95, 0.28, -4.4], [0.33, 0.33, 0.075], { rot: [0.3 + PI, (i * PI) / 6, 0.5] });
    p('esfera', '#ffffff', [-1.95, 0.28, -4.4], 0.31);
    for (const [x, z, a, t] of [[-6.3, -3.4, 4.2, 1.1], [6.6, -3.9, 4.6, -1.2], [-8.7, -4.4, 5, 0.9], [10.6, -4.8, 4.4, -0.8]]) SOR.ilhas.palmeira(p, x, z, a, t, -0.05);
    return SOR.fundir(g);
  }

  function bar() {
    const g = new THREE.Group(), p = SOR.pincel(g), bambu = (x, y, z, l, rot) => { p('cilindro', '#d9b35c', [x, y, z], [0.065, l, 0.065], { rot }); };
    for (let i = 0; i < 9; i++) p('caixa', i % 2 ? '#c98a52' : '#d99a60', [0, -0.05, -1.3 + i * 0.34], [5.4, 0.1, 0.33]);  // estrado
    for (const s of [-1, 1]) {
      for (const z of [-1.35, 0.35]) { bambu(s * 2.45, 1.5, z, 3.2); for (let i = 0; i < 5; i++) p('cilindro', '#a97f34', [s * 2.45, 0.35 + i * 0.6, z], [0.075, 0.04, 0.075]); }
      // Prateleiras com sumos de todas as cores
      for (let k = 0; k < 3; k++) {
        p('caixa', '#b57a45', [s * 2.12, 0.9 + k * 0.52, -0.5], [0.5, 0.05, 1.3]);
        for (let i = 0; i < 4; i++) { const c = CORES[(i + k * 2 + (s > 0 ? 3 : 0)) % 6], y = 1.03 + k * 0.52, z = -0.96 + i * 0.31; p('tronco', c, [s * 2.1, y, z], [0.085, 0.2, 0.085], { rot: [PI, 0, 0] }); p('cilindro', '#ffffff', [s * 2.1, y + 0.1, z], [0.088, 0.02, 0.088]); p('cilindro', '#ff5a5f', [s * 2.1 + 0.03, y + 0.17, z], [0.01, 0.16, 0.01], { rot: [0, 0, 0.25] }); }
      }
    }
    // Colmo do telhado e bandeirinhas
    for (let i = 0; i < 34; i++) p('cone', i % 3 ? '#e3b34f' : '#c9942f', [-2.8 + i * 0.17, 2.78 - (i % 2) * 0.05, 0.42], [0.1, 0.5, 0.06], { rot: [PI, 0, 0] });
    p('caixa', '#c9942f', [0, 3.06, 0.2], [5.9, 0.3, 0.7]);
    for (let i = 0; i < 17; i++) { const k = i / 16, x = -2.4 + 4.8 * k, y = 2.52 - 0.16 * sin(PI * ((k * 2) % 1)); p('cone', CORES[i % 6], [x, y, 0.46], [0.1, 0.2, 0.012], { rot: [PI, 0, 0] }); }
    // Balcão
    p('caixa', '#a5673f', [0, BALCAO / 2 - 0.05, 1.15], [5.6, BALCAO - 0.1, 0.4]);
    for (let i = 0; i < 14; i++) p('caixa', i % 2 ? '#ff8c5a' : '#fff3dc', [-2.6 + i * 0.4, BALCAO / 2 - 0.04, 1.36], [0.39, BALCAO - 0.12, 0.03]);
    p('caixa', '#e0a565', [0, BALCAO - 0.03, 1.15], [5.8, 0.07, 0.56]); p('caixa', '#c98a52', [0, BALCAO - 0.08, 1.4], [5.8, 0.06, 0.06]);
    // Tábua, taça de fruta e um coco com palhinha
    p('caixa', '#fff3dc', [0.05, BALCAO + 0.025, 1.15], [0.7, 0.04, 0.34]);
    p('fatia', '#4cc9f0', [1.35, BALCAO + 0.24, 1.12], [0.34, 0.24, 0.34]);
    for (const [x, y, z, c, r] of [[1.2, 0.27, 1.14, '#ff9a1f', 0.12], [1.42, 0.27, 1.06, '#e8343f', 0.12], [1.32, 0.38, 1.16, '#ffe03a', 0.1], [1.52, 0.28, 1.2, '#6fdc7c', 0.09], [1.12, 0.29, 1.02, '#7b3fc4', 0.08]]) p('esfera', c, [x, BALCAO + y, z], r);
    p('esfera', '#7a4a26', [-0.78, BALCAO + 0.12, 1.2], 0.13); p('cilindro', '#ffffff', [-0.78, BALCAO + 0.21, 1.2], [0.1, 0.03, 0.1]); p('cilindro', '#ff5a5f', [-0.74, BALCAO + 0.32, 1.2], [0.013, 0.26, 0.013], { rot: [0, 0, -0.3] });
    p('cilindro', '#ffffff', [-0.85, BALCAO + 0.3, 1.18], [0.008, 0.2, 0.008], { rot: [0, 0, 0.35] }); p('cone', '#ff8fc8', [-0.89, BALCAO + 0.4, 1.18], [0.11, 0.07, 0.11], { rot: [0, 0, 0.35] });
    return SOR.fundir(g);
  }

  function veleiro(cor) {
    const g = new THREE.Group(), p = SOR.pincel(g), vela = new THREE.BufferGeometry();
    vela.setAttribute('position', new THREE.Float32BufferAttribute([0.08, 0.7, 0, 0.08, 3.7, 0, 1.6, 0.7, 0, 0.08, 0.7, 0, 1.6, 0.7, 0, 0.08, 3.7, 0], 3));
    vela.computeVertexNormals(); vela.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); vela.userData.propria = true;
    p('fatia', cor, [0, 0.55, 0], [1.5, 0.75, 0.6]); p('caixa', '#fff3dc', [0, 0.56, 0], [2.9, 0.07, 0.6]); p('cilindro', '#a5673f', [0, 2.1, 0], [0.05, 3.3, 0.05]);
    p(vela, '#ffffff', [0, 0, 0]); p(vela, cor, [0, 0.35, 0.02], [-0.62, 0.72, 1]);
    return SOR.fundir(g);
  }

  function criar() {
    const g = new THREE.Group(), ceu = SOR.ilhas.ceu(), { m: agua, u } = SOR.ilhas.mar();
    agua.position.y = -0.14;
    u.olho.value.set(0, 1.6, 3.6);
    u.sombra.value.set(0, 900, 1);
    const longe = [['praia', -17, -44], ['farol', 21, -52], ['praia', 4, -78]].map(([tipo, x, z], i) => {
      const i3 = SOR.ilhas.ilha(tipo);
      i3.position.set(x, -0.1, z);
      i3.scale.setScalar(1.5);
      u.ilhas.value[i + 1].set(x, z, i3.userData.r * 1.5);
      return i3;
    });
    u.ilhas.value[0].set(0, CENTRO, RAIO);
    const barcos = [veleiro('#ff5a5f'), veleiro('#ffd23f')];
    barcos[0].position.set(-7.5, -0.35, -25); barcos[1].position.set(10, -0.35, -33);
    g.add(ceu, agua, areia(), bar(), ...longe, ...barcos);
    return {
      g, HORIZONTE: SOR.ilhas.HORIZONTE,
      animar(t, batida) {
        ceu.material.uniforms.tempo.value = t;
        u.tempo.value = t;
        barcos.forEach((b, i) => { b.rotation.z = 0.06 * sin(t * 1.1 + i * 2); b.position.y = -0.35 + 0.08 * sin(t * 1.4 + i); b.position.x += (i ? -0.0022 : 0.003); });
        longe[0].scale.y = 1.5 * (1 + 0.02 * exp(-4 * (((batida % 1) + 1) % 1)));
      },
      libertar() { SOR.libertar(g); },
    };
  }

  return { criar, BALCAO };
})();
