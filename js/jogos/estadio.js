/*
 * estadio.js — O cenário da "Baliza Maluca": um estádio cheio num dia de sol.
 *
 * A câmara está dentro da baliza (z = 0), atrás do guarda-redes, a olhar para o campo (−z).
 *
 *   const estadio = SOR.estadio.criar();     cena.add(estadio.g);
 *   estadio.animar(t, dt, batida);           batida = batidas desde o início da música
 *   estadio.festejar(1);  estadio.onda();  estadio.lamentar();
 *   estadio.abanarRede(x, y);                a bola bateu na rede neste ponto
 *   estadio.mostrar(personagem);             quem vai marcar, no ecrã gigante
 *   estadio.libertar();
 *   SOR.estadio.bola()                       a bola de futebol (raio 1)
 */
SOR.estadio = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, floor, exp, random } = Math;
  const MEIA = 1.95, ALTO = 2.5, FUNDO = 1.5;   // baliza: meia largura, altura e profundidade (m)
  const CORES = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#6fdc7c', '#ff8fc8', '#b48cff'];

  /** Bola branca com 12 manchas escuras, nos vértices de um icosaedro. */
  function bola(clara = '#ffffff', escura = '#20253f') {
    const g = new THREE.Group(), p = SOR.pincel(g), v = new THREE.IcosahedronGeometry(1, 0).attributes.position, vistos = new Set();
    p('esfera', clara, [0, 0, 0], 1);
    for (let i = 0; i < v.count; i++) {
      const n = new THREE.Vector3().fromBufferAttribute(v, i).normalize(), chave = n.toArray().map((x) => x.toFixed(2)).join();
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      const m = p('cilindro', escura, n.clone().multiplyScalar(0.93).toArray(), [0.34, 0.16, 0.34]);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    }
    return SOR.fundir(g, { volume: false });
  }

  function relvado() {
    const g = new THREE.Group(), p = SOR.pincel(g), linha = (x, z, l, c) => p('caixa', '#f7fff2', [x, 0.006, z], [l, 0.012, c], { luz: true });
    for (let i = 0; i < 16; i++) p('caixa', i % 2 ? '#6ccf4e' : '#5cc043', [0, -0.05, 4 - i * 2.6], [60, 0.1, 2.6]);
    linha(0, 0, 40, 0.12);                                                             // linha de golo
    for (const [l, c] of [[11, 5.4], [20, 15.2]]) { linha(0, -c, l, 0.12); for (const s of [-1, 1]) linha(s * l / 2, -c / 2, 0.12, c); } // áreas
    p('disco', '#f7fff2', [0, 0.008, -11], [0.16, 0.012, 0.16], { luz: true });
    for (let i = 0; i <= 12; i++) { const a = -0.92 + (i / 12) * 1.84; p('caixa', '#f7fff2', [sin(a) * 6.4, 0.006, -11 - cos(a) * 6.4 + 1.3], [1.02, 0.012, 0.12], { rot: [0, -a, 0], luz: true }); }
    for (const s of [-1, 1]) { p('cilindro', '#ffffff', [s * 17.5, 0.8, 0], [0.04, 1.6, 0.04]); p('caixa', '#ff5a5f', [s * 17.5 + 0.28, 1.42, 0], [0.55, 0.34, 0.03]); }
    return SOR.fundir(g, { volume: false });
  }

  function postes() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    for (const s of [-1, 1]) {
      p('cilindro', '#ffffff', [s * MEIA, ALTO / 2, 0], [0.075, ALTO, 0.075]);
      p('cilindro', '#d7deea', [s * MEIA, ALTO / 2, FUNDO], [0.035, ALTO, 0.035]);
      p('cilindro', '#d7deea', [s * MEIA, ALTO, FUNDO / 2], [0.035, FUNDO, 0.035], { rot: [PI / 2, 0, 0] });
    }
    p('cilindro', '#ffffff', [0, ALTO, 0], [0.075, MEIA * 2 + 0.15, 0.075], { rot: [0, 0, PI / 2] });
    return SOR.fundir(g);
  }

  /** Rede: linhas finas nos lados, em cima e atrás. A de trás incha quando leva com a bola. */
  function rede() {
    const mat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 }), matAtras = mat.clone(), g = new THREE.Group();
    matAtras.opacity = 0.2;
    const quadros = (n, m, ponto) => {
      const L = [];
      for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) L.push(...ponto(i / n, j / m), ...ponto(i / n, (j + 1) / m));
      for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) L.push(...ponto(i / n, j / m), ...ponto((i + 1) / n, j / m));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
      return geo;
    };
    const atras = new THREE.LineSegments(quadros(18, 12, (a, b) => [(a * 2 - 1) * MEIA, b * ALTO, FUNDO]), matAtras);
    g.add(atras, new THREE.LineSegments(quadros(18, 7, (a, b) => [(a * 2 - 1) * MEIA, ALTO, b * FUNDO]), mat));
    for (const s of [-1, 1]) g.add(new THREE.LineSegments(quadros(7, 12, (a, b) => [s * MEIA, b * ALTO, a * FUNDO]), mat));
    const P = atras.geometry.attributes.position, base = P.array.slice();
    let toque = null;
    return {
      g,
      bater(x, y) { toque = { x, y, t: 0 }; },
      animar(dt) {
        if (!toque) return;
        toque.t += dt / 1000;
        matAtras.opacity = 0.2 + 0.7 * exp(-toque.t * 2.2);
        const f = exp(-toque.t * 2.6) * (0.35 + 0.65 * cos(toque.t * 13)) * 0.62;
        for (let i = 0; i < P.count; i++) {
          const dx = base[i * 3] - toque.x, dy = base[i * 3 + 1] - toque.y;
          P.array[i * 3 + 2] = base[i * 3 + 2] + f * exp(-(dx * dx + dy * dy) * 1.6);
        }
        P.needsUpdate = true;
        if (toque.t > 2) toque = null;
      },
      libertar() { g.children.forEach((l) => l.geometry.dispose()); mat.dispose(); matAtras.dispose(); },
    };
  }

  /* Bancadas: ao fundo e dos dois lados. Cada lugar é [x, y, z, para onde olha] */
  const FILAS = 5;
  function bancadas() {
    const g = new THREE.Group(), p = SOR.pincel(g), lugares = [];
    const degrau = (x, z, larg, giro, i) => {
      const c = cos(giro), s = sin(giro), d = 1.15 * i, X = x - s * d, Z = z - c * d;
      p('caixa', i % 2 ? '#3f6fd8' : '#345fc2', [X, 0.7 + i * 0.42, Z], [larg, 1.4 + i * 0.84, 1.16], { rot: [0, giro, 0] });
      const n = floor(larg / 0.95);
      for (let k = 0; k < n; k++) {
        if (random() < 0.08) continue;
        const u = (k - (n - 1) / 2) * 0.95 + (i % 2) * 0.3;
        lugares.push({ x: X + c * u, y: 1.4 + i * 0.84, z: Z - s * u, giro, tam: 1.12 });
      }
    };
    for (let i = 0; i < FILAS; i++) { degrau(0, -31, 40, 0, i); degrau(-19.5, -15, 31, PI / 2, i); degrau(19.5, -15, 31, -PI / 2, i); }
    // Painéis às cores junto ao relvado
    for (let i = 0; i < 14; i++) { p('caixa', CORES[i % 6], [-19.5 + i * 3, 0.5, -29.6], [2.94, 1, 0.12]); p('caixa', '#ffffff', [-19.5 + i * 3, 0.5, -29.53], [1.5, 0.16, 0.02], { luz: true }); }
    for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { p('caixa', CORES[(i + (s > 0 ? 3 : 0)) % 6], [s * 18.2, 0.5, -28 + i * 3], [0.12, 1, 2.94]); p('caixa', '#ffffff', [s * 18.13, 0.5, -28 + i * 3], [0.02, 0.16, 1.5], { luz: true }); }
    // Pala por cima da bancada do fundo, ecrã gigante e torres de luz
    p('caixa', '#ffffff', [0, 9.6, -36.4], [43, 0.35, 7], { rot: [0.12, 0, 0] });
    for (let i = 0; i < 8; i++) p('cilindro', '#dfe6f2', [-19.6 + i * 5.6, 5, -38], [0.16, 9.4, 0.16]);
    p('caixa', '#0d1430', [0, 12.2, -34.5], [9.4, 5, 0.5]); p('caixa', '#ffd23f', [0, 12.2, -34.3], [8.9, 4.5, 0.3]);
    for (const s of [-1, 1]) for (const [x, z] of [[23, -36], [25, -4]]) {
      p('tronco', '#c7d0e0', [s * x, 7, z], [0.42, 14, 0.42]);
      p('caixa', '#8c97ad', [s * x, 14.4, z], [4.2, 2.3, 0.4], { rot: [0.25, -s * 0.5, 0] });
      for (let i = 0; i < 6; i++) p('esfera', '#fffbe0', [s * x + (i % 3 - 1) * 1.25 * cos(0.5), 13.95 + floor(i / 3) * 1, z + 0.35 + s * (i % 3 - 1) * 0.6], [0.44, 0.44, 0.16], { luz: true });
    }
    for (let i = 0; i < 12; i++) p('caixa', CORES[i % 6], [-20.5 + i * 3.75, 11.1, -39], [1.6, 1, 0.05]); // bandeiras no alto da pala
    for (let i = 0; i < 12; i++) p('cilindro', '#ffffff', [-21.3 + i * 3.75, 10.6, -39], [0.05, 2, 0.05]);
    return { g: SOR.fundir(g), lugares };
  }

  function dirigivel() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('esfera', '#ff8fc8', [0, 0, 0], [4.4, 1.5, 1.5]); p('esfera', '#ffffff', [0, 0, 0], [4.42, 0.55, 1.53]);
    p('caixa', '#59607a', [0.2, -1.7, 0], [1.5, 0.55, 0.7]); p('caixa', '#fff6c4', [0.2, -1.62, 0.36], [1.2, 0.22, 0.02], { luz: true });
    for (const r of [0, PI / 2]) p('caixa', '#ffd23f', [-3.7, 0, 0], [1.3, 2.6, 0.12], { rot: [r, 0, 0] });
    return SOR.fundir(g);
  }

  function criar() {
    const g = new THREE.Group(), ceu = SOR.ilhas.ceu(), malha = rede(), { g: obra, lugares } = bancadas(), gente = SOR.publico(lugares), balao = dirigivel();
    const ecra = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 4.1), new THREE.MeshBasicMaterial({ transparent: true, fog: false }));
    ecra.position.set(0, 12.2, -34.1);
    ecra.geometry.userData.propria = ecra.material.userData.proprio = true;
    g.add(ceu, relvado(), postes(), malha.g, obra, gente.malha, balao, ecra);
    const imagens = new THREE.TextureLoader();
    return {
      g, HORIZONTE: '#dff4ff',
      animar(t, dt, batida) {
        ceu.material.uniforms.tempo.value = t;
        gente.animar(t, dt, batida);
        malha.animar(dt);
        balao.position.set(13 * sin(t * 0.05), 17.5 + 0.4 * sin(t * 0.5), -42);
        balao.rotation.y = cos(t * 0.05) > 0 ? 0.12 : PI - 0.12;
        const k = 1 + 0.05 * exp(-4 * (((batida % 1) + 1) % 1));
        ecra.scale.set(k, k, 1);
      },
      festejar(k) { gente.festejar(k); },
      onda() { gente.onda(); },
      lamentar() { gente.rir(); },
      abanarRede(x, y) { malha.bater(x, y); },
      mostrar(p) {
        imagens.load(SOR.retratos.personagem(p), (textura) => {
          textura.colorSpace = THREE.SRGBColorSpace;
          if (ecra.material.map) ecra.material.map.dispose();
          ecra.material.map = textura;
          ecra.material.needsUpdate = true;
        });
      },
      libertar() { malha.libertar(); SOR.libertar(g); },
    };
  }

  return { criar, bola, MEIA, ALTO, FUNDO };
})();
