/*
 * frutas.js — O que voa, o que corta e o que enche na "Salada Maluca".
 *
 *   const f = SOR.frutas.criar('melancia');      f.g, f.metades [a, b], f.raio, f.sumo (cor)
 *   f.inteira();                                 junta as metades
 *   f.abrir(angulo, k);                          cortada nesta direção; k = 0..1, quanto já se abriu
 *   SOR.frutas.TIPOS / SOR.frutas.LIXO           nomes do que se corta e do que não se pode cortar
 *   SOR.frutas.rasto(cor)                        a fita de luz atrás da mão: .g, .juntar(x, y, z), .animar(dt)
 *   SOR.frutas.liquidificador()                  .g, .encher(0..1, cor), .animar(t, dt)
 *   SOR.frutas.salpicos()                        manchas de sumo: .g, .bater(x, y, z, cor, tam), .animar(dt)
 */
SOR.frutas = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, min, max, random, hypot } = Math;

  /*
   * Cada fruta são duas metades. raio e alt (altura/raio); casca; camadas = o interior, de fora para
   * dentro: [cor, parte do raio]; sumo = cor dos salpicos; extra(p, r, s) = pormenores de cada metade
   * (s = 1 na de cima e −1 na de baixo).
   */
  const roda = (n, f) => { for (let i = 0; i < n; i++) f((i / n) * PI * 2, i); };
  const folha = (p, x, y, giro, cor = '#4fc15a') => p('esfera', cor, [x, y, 0], [0.055, 0.014, 0.028], { rot: [0, giro, 0.35] });
  const FRUTAS = {
    melancia: { raio: 0.25, alt: 0.94, casca: '#3fae4b', camadas: [['#e9ffd9', 0.95], ['#ff4f62', 0.86]], sumo: '#ff4f62', extra(p, r, s) {
      for (let i = 0; i < 6; i++) p('meia', '#1f7a35', [0, 0, 0], [r * 1.012, r * 0.952, r * 0.17], { rot: [s > 0 ? 0 : PI, i * PI / 6, 0] });
      roda(9, (a) => p('bolinha', '#20253f', [sin(a) * r * 0.55, -s * 0.026, cos(a) * r * 0.55], [0.013, 0.008, 0.02], { rot: [0, a, 0] }));
    } },
    laranja: { raio: 0.17, alt: 1, casca: '#ff9a1f', camadas: [['#fff0cf', 0.95], ['#ffab3d', 0.86]], sumo: '#ff9a1f', extra(p, r, s) {
      roda(8, (a) => p('caixa', '#fff0cf', [sin(a) * r * 0.42, -s * 0.024, cos(a) * r * 0.42], [0.009, 0.006, r * 0.82], { rot: [0, a, 0] }));
      if (s > 0) { p('bolinha', '#3aa64a', [0, r * 0.99, 0], [0.025, 0.012, 0.025]); folha(p, 0.05, r * 1.02, 0.4); }
    } },
    limao: { raio: 0.14, alt: 1.32, casca: '#ffe03a', camadas: [['#fffbd6', 0.94], ['#fff27a', 0.84]], sumo: '#ffe03a', extra(p, r, s) {
      p('esfera', '#ffe03a', [0, s * r * 1.32, 0], [0.04, 0.045, 0.04]);
      roda(8, (a) => p('caixa', '#fffbd6', [sin(a) * r * 0.4, -s * 0.024, cos(a) * r * 0.4], [0.008, 0.006, r * 0.78], { rot: [0, a, 0] }));
    } },
    kiwi: { raio: 0.14, alt: 1.2, casca: '#9b6b3d', camadas: [['#8ed04b', 0.95], ['#aee36a', 0.7], ['#fbffe9', 0.3]], sumo: '#8ed04b', extra(p, r, s) {
      roda(12, (a) => p('bolinha', '#20253f', [sin(a) * r * 0.48, -s * 0.03, cos(a) * r * 0.48], [0.007, 0.006, 0.013], { rot: [0, a, 0] }));
    } },
    maca: { raio: 0.17, alt: 0.95, casca: '#e8343f', camadas: [['#fff6d6', 0.95]], sumo: '#fff0b8', extra(p, r, s) {
      for (const l of [-1, 1]) p('bolinha', '#7a4a26', [l * 0.018, -s * 0.02, 0], [0.011, 0.007, 0.02]);
      if (s > 0) { p('cilindro', '#7a4a26', [0, r * 1.02, 0], [0.011, 0.09, 0.011], { rot: [0, 0, -0.2] }); folha(p, 0.06, r * 1.08, 0); p('esfera', '#ff8a8f', [-0.07, r * 0.62, 0.1], [0.035, 0.045, 0.02]); }
    } },
    ananas: { raio: 0.17, alt: 1.45, casca: '#f2b12b', camadas: [['#ffd84a', 0.94], ['#fff0a0', 0.4]], sumo: '#ffd84a', extra(p, r, s) {
      for (let k = 0; k < 3; k++) roda(9, (a) => p('bolinha', '#c97f14', [sin(a + k * 0.35) * r * cos(0.25 + k * 0.4), s * (0.045 + k * 0.075), cos(a + k * 0.35) * r * cos(0.25 + k * 0.4)], 0.016));
      if (s > 0) for (let k = 0; k < 3; k++) roda(6 - k, (a) => p('cone', k % 2 ? '#5fd077' : '#35a34b', [sin(a) * 0.045, r * 1.45 + 0.05 + k * 0.05, cos(a) * 0.045], [0.026, 0.17, 0.026], { rot: [cos(a) * (0.6 - k * 0.22), 0, -sin(a) * (0.6 - k * 0.22)] }));
    } },
    coco: { raio: 0.17, alt: 1, casca: '#7a4a26', camadas: [['#5d3517', 0.97], ['#ffffff', 0.88], ['#dff3ff', 0.56]], sumo: '#eaf7ff', extra(p, r, s) {
      if (s > 0) roda(3, (a) => p('bolinha', '#3a2110', [sin(a) * 0.05, r * 0.95, cos(a) * 0.05], 0.02));
    } },
    ameixa: { raio: 0.13, alt: 1.08, casca: '#7b3fc4', camadas: [['#ffcf7a', 0.95], ['#a5673f', 0.38]], sumo: '#b06cf0', extra(p, r, s) {
      if (s > 0) { p('cilindro', '#7a4a26', [0, r * 1.1, 0], [0.01, 0.07, 0.01]); folha(p, 0.045, r * 1.14, 0); }
    } },
    morango: { raio: 0.13, alt: 1.15, casca: '#ff3d55', camadas: [['#ff8c9b', 0.94], ['#ffe6ea', 0.45]], sumo: '#ff3d55', extra(p, r, s) {
      for (let k = 0; k < 2; k++) roda(7, (a) => p('bolinha', '#ffe27a', [sin(a + k * 0.45) * r * cos(0.35 + k * 0.45), s * (0.05 + k * 0.05), cos(a + k * 0.45) * r * cos(0.35 + k * 0.45)], [0.008, 0.012, 0.008]));
      if (s > 0) roda(6, (a) => p('cone', '#3aa64a', [sin(a) * 0.05, r * 1.12, cos(a) * 0.05], [0.028, 0.1, 0.012], { rot: [cos(a) * 1.3, 0, -sin(a) * 1.3] }));
    } },
  };
  // O dourado vale o dobro: é um ananás de ouro
  FRUTAS.dourado = { ...FRUTAS.ananas, casca: '#ffd23f', camadas: [['#fff6c4', 0.94], ['#ffd23f', 0.5]], sumo: '#ffd23f' };

  function metade(F, s) {
    const g = new THREE.Group(), p = SOR.pincel(g), r = F.raio;
    p('meia', F.casca, [0, 0, 0], [r, r * F.alt, r], { rot: s > 0 ? [0, 0, 0] : [PI, 0, 0] });
    F.camadas.forEach(([cor, k], i) => p('cilindro', cor, [0, -s * (0.004 + i * 0.006), 0], [r * k, 0.01, r * k]));
    F.extra(p, r, s);
    return SOR.fundir(g);
  }

  /* O que não se pode cortar */
  const LIXOS = {
    bota(p) {
      p('cilindro', '#8a5a34', [-0.03, 0.09, 0], [0.095, 0.24, 0.095]); p('esfera', '#8a5a34', [0.06, -0.06, 0], [0.17, 0.09, 0.1]); p('caixa', '#3a2416', [0.045, -0.145, 0], [0.34, 0.04, 0.19]);
      p('cilindro', '#6b4022', [-0.03, 0.2, 0], [0.105, 0.05, 0.105]); p('esfera', '#ffcf9a', [0.21, -0.05, 0.03], [0.045, 0.04, 0.05]); // a ponta do dedo do pé
      for (let i = 0; i < 3; i++) p('caixa', '#fff3dc', [0.055, 0.1 - i * 0.06, 0.02], [0.02, 0.014, 0.12]);
      for (const [x, y] of [[-0.15, 0.32], [0.02, 0.38], [0.14, 0.27]]) p('bolinha', '#9ed14a', [x, y, 0], [0.03, 0.045, 0.02]);
    },
    espinha(p) {
      p('caixa', '#eef3fb', [0, 0, 0], [0.36, 0.03, 0.03]); for (let i = 0; i < 4; i++) p('caixa', '#eef3fb', [-0.1 + i * 0.075, 0, 0], [0.022, 0.2 - i * 0.03, 0.025]);
      p('esfera', '#eef3fb', [-0.22, 0, 0], [0.1, 0.085, 0.05]); p('bolinha', '#20253f', [-0.24, 0.02, 0.045], 0.022); p('cone', '#eef3fb', [0.21, 0, 0], [0.09, 0.1, 0.02], { rot: [0, 0, PI / 2] });
      for (const [x, y] of [[-0.14, 0.18], [0.03, 0.24], [0.16, 0.16]]) p('bolinha', '#9ed14a', [x, y, 0], [0.028, 0.042, 0.02]);
    },
    meia(p) {
      p('cilindro', '#ff8fc8', [-0.05, 0.08, 0], [0.075, 0.24, 0.075]); p('esfera', '#ff8fc8', [0.03, -0.07, 0], [0.15, 0.08, 0.078]); p('esfera', '#ffffff', [0.13, -0.075, 0], [0.065, 0.07, 0.07]);
      for (const y of [0.02, 0.11]) p('cilindro', '#ffffff', [-0.05, y, 0], [0.079, 0.03, 0.079]); p('esfera', '#7ba23a', [0.02, 0.0, 0.07], [0.035, 0.03, 0.012]);
      for (const [x, y] of [[-0.16, 0.27], [0, 0.31], [0.12, 0.22]]) p('bolinha', '#9ed14a', [x, y, 0], [0.03, 0.045, 0.02]);
    },
  };

  const moldes = {}; // cada fruta desenha-se uma vez; as outras são cópias que partilham a geometria
  function criar(tipo) {
    const g = new THREE.Group(), lixo = !!LIXOS[tipo];
    moldes[tipo] = moldes[tipo] || (lixo ? [(() => { const m = new THREE.Group(); LIXOS[tipo](SOR.pincel(m)); return SOR.fundir(m); })()] : [metade(FRUTAS[tipo], 1), metade(FRUTAS[tipo], -1)]);
    const metades = moldes[tipo].map((m) => m.clone());
    g.add(...metades);
    return {
      g, tipo, lixo, metades, raio: lixo ? 0.17 : FRUTAS[tipo].raio, sumo: lixo ? '#8bbf3a' : FRUTAS[tipo].sumo,
      inteira() { for (const m of metades) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); } },
      /** As metades afastam-se para os dois lados do golpe e viram o interior para a câmara. */
      abrir(angulo, k) {
        g.rotation.set(0, 0, angulo);
        const abre = 1 - (1 - min(1, k * 2.4)) ** 2;
        metades.forEach((m, i) => { const s = i ? -1 : 1; m.position.y = s * (0.03 + 0.34 * k); m.rotation.set(-s * 1.15 * abre, 0, s * k * 1.4); });
      },
    };
  }

  /* ---------------- Rasto da mão: branco ao meio, com cor nas bordas ---------------- */
  function rasto(cor) {
    const N = 16, VIDA = 0.15, pontos = [], pos = new Float32Array(N * 4 * 3), cores = new Float32Array(N * 4 * 3), idx = [];
    const c = new THREE.Color(cor);
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) (j % 3 ? [1, 1, 1] : c.toArray()).forEach((v, k) => { cores[(i * 4 + j) * 3 + k] = v; });
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    geo.setIndex(idx);
    const g = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthTest: false, fog: false }));
    geo.userData.propria = g.material.userData.proprio = true;
    g.frustumCulled = false;
    g.renderOrder = 1590;
    return {
      g,
      juntar(x, y, z) { pontos.unshift({ x, y, z, v: 0 }); if (pontos.length > N) pontos.pop(); },
      animar(dt) {
        for (const p of pontos) p.v += dt / 1000 / VIDA;
        while (pontos.length && pontos[pontos.length - 1].v >= 1) pontos.pop();
        g.visible = pontos.length > 1;
        if (!g.visible) return;
        for (let i = 0; i < N; i++) {
          const p = pontos[min(i, pontos.length - 1)], q = pontos[min(i + 1, pontos.length - 1)], o = pontos[max(0, min(i, pontos.length - 1) - 1)];
          const dx = o.x - q.x, dy = o.y - q.y, d = hypot(dx, dy) || 1, larg = 0.075 * max(0, 1 - p.v) * (i ? 1 : 0.35);
          [1, 0.45, -0.45, -1].forEach((k, j) => { const a = (i * 4 + j) * 3; pos[a] = p.x - (dy / d) * larg * k; pos[a + 1] = p.y + (dx / d) * larg * k; pos[a + 2] = p.z; });
        }
        geo.attributes.position.needsUpdate = true;
      },
      limpar() { pontos.length = 0; g.visible = false; },
    };
  }

  /* ---------------- Manchas de sumo que escorrem e desaparecem ---------------- */
  function salpicos() {
    const tela = document.createElement('canvas'), g2 = tela.getContext('2d'), g = new THREE.Group();
    tela.width = tela.height = 128;
    g2.fillStyle = '#ffffff';
    const bola = (x, y, r) => { g2.beginPath(); g2.arc(x, y, r, 0, PI * 2); g2.fill(); };
    bola(64, 60, 27);
    for (let i = 0; i < 11; i++) { const a = i * 0.571 + 0.2, d = 30 + (i * 37 % 17), r = 6 + (i * 13 % 8); bola(64 + cos(a) * d, 60 + sin(a) * d, r); g2.lineWidth = r * 1.3; g2.strokeStyle = '#ffffff'; g2.beginPath(); g2.moveTo(64, 60); g2.lineTo(64 + cos(a) * d, 60 + sin(a) * d); g2.stroke(); }
    for (const [x, y] of [[52, 104], [76, 98]]) { g2.fillRect(x - 4, 66, 8, y - 66); bola(x, y, 6); } // a escorrer
    const textura = new THREE.CanvasTexture(tela);
    const lista = Array.from({ length: 9 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura, transparent: true, depthWrite: false, fog: false })); s.visible = false; s.userData.v = 1; g.add(s); return s; });
    let vez = 0;
    return {
      g,
      bater(x, y, z, cor, tam = 1) {
        const s = lista[vez++ % lista.length];
        s.position.set(x, y, z); s.material.color.set(cor); s.material.rotation = (random() - 0.5) * 0.9; s.visible = true;
        s.userData = { v: 0, tam: tam * (0.62 + random() * 0.25) };
      },
      animar(dt) {
        for (const s of lista) {
          if (!s.visible) continue;
          const v = (s.userData.v += dt / 1000 / 0.75);
          s.scale.setScalar(s.userData.tam * (0.55 + 0.45 * min(1, v * 9)));
          s.position.y -= dt / 1000 * 0.16;
          s.material.opacity = 0.88 * min(1, (1 - v) * 2.2);
          s.visible = v < 1;
        }
      },
      libertar() { for (const s of lista) s.material.dispose(); textura.dispose(); },
    };
  }

  /* ---------------- Liquidificador: enche com o sumo do que se corta ---------------- */
  function liquidificador() {
    const g = new THREE.Group(), fixo = new THREE.Group(), p = SOR.pincel(fixo);
    p('tronco', '#ff5a5f', [0, 0.14, 0], [0.25, 0.28, 0.25]); p('cilindro', '#ffffff', [0, 0.29, 0], [0.2, 0.05, 0.2]); p('cilindro', '#c93a45', [0, 0.02, 0], [0.265, 0.04, 0.265]);
    for (const [x, c] of [[-0.1, '#ffd23f'], [0, '#6fdc7c'], [0.1, '#4cc9f0']]) p('esfera', c, [x, 0.13, 0.215], [0.033, 0.033, 0.02]);
    p('cilindro', '#ff5a5f', [0, 1.05, 0], [0.235, 0.06, 0.235]); p('cilindro', '#c93a45', [0, 1.11, 0], [0.08, 0.07, 0.08]);
    p('caixa', '#ffffff', [0.29, 0.86, 0], [0.13, 0.05, 0.06]); p('caixa', '#ffffff', [0.29, 0.48, 0], [0.13, 0.05, 0.06]); p('caixa', '#ffffff', [0.34, 0.67, 0], [0.05, 0.42, 0.06]);
    for (let i = 0; i < 3; i++) p('caixa', '#ffffff', [-0.05, 0.52 + i * 0.17, 0.215], [0.08, 0.014, 0.01], { luz: true });
    const meu = (geo, op) => { const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial(op)); geo.userData.propria = m.material.userData.proprio = true; return m; };
    const vidro = meu(new THREE.CylinderGeometry(0.23, 0.18, 0.72, 24, 1, true), { color: '#e6f7ff', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
    const sumo = meu(new THREE.CylinderGeometry(0.205, 0.165, 1, 24).translate(0, 0.5, 0), { color: '#ff9a1f' });
    const espuma = meu(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24), { color: '#fff3dc' });
    vidro.position.y = 0.67; vidro.renderOrder = 2; sumo.position.y = 0.32;
    g.add(SOR.fundir(fixo), sumo, espuma, vidro);
    const cor = new THREE.Color('#ff9a1f'), nova = new THREE.Color();
    let nivel = 0.02, alvo = 0.02, mexe = 0;
    return {
      g,
      encher(k, c) { alvo = max(0.02, min(1, k)); mexe = 1; if (c) cor.lerp(nova.set(c), 0.65); },
      animar(t, dt) {
        const s = dt / 1000;
        mexe = max(0, mexe - s * 1.6);
        nivel += (alvo - nivel) * min(1, s * 5);
        const altura = 0.66 * nivel, onda = mexe * sin(t * 38) * 0.02;
        sumo.scale.y = max(0.001, altura);
        sumo.material.color.copy(cor);
        espuma.material.color.copy(cor).lerp(nova.set('#ffffff'), 0.5);
        const r = 0.84 + 0.2 * nivel;
        espuma.position.set(0, 0.325 + altura, 0); espuma.rotation.set(onda * 4, 0, onda * 5); espuma.scale.set(r, 1, r);
        g.rotation.z = mexe * sin(t * 47) * 0.035;
        g.position.y = (g.userData.y || 0) + mexe * 0.012 * Math.abs(sin(t * 41));
      },
    };
  }

  return { criar, rasto, salpicos, liquidificador, TIPOS: Object.keys(FRUTAS).filter((t) => t !== 'dourado'), LIXO: Object.keys(LIXOS) };
})();
