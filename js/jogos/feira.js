/*
 * feira.js — O cenário da "Chuva de Coisas": uma feira popular ao pôr do sol.
 *
 * O boneco está no palco de uma barraca de prémios, com toldo às riscas, lâmpadas a piscar ao
 * ritmo, estantes com peluches e duas garras (como as das máquinas) de onde caem as coisas.
 * Atrás: o público aos saltos, a roda gigante, o carrossel, a tenda do circo, a montanha-russa,
 * as bancas, os balões e o fogo de artifício.
 *
 *   const feira = SOR.feira.criar();     cena.add(feira.g);
 *   feira.animar(t, dt, batida);         batida = batidas desde o início da música
 *   feira.festejar(1);                   o público salta; com 2, há também fogo de artifício
 *   feira.garras[0]                      { g, abrir(0..1) }: quem as mexe é o jogo (chuva.js)
 *   feira.libertar();
 *   SOR.feira.rodaGigante() e SOR.feira.balao(cor1, cor2) também se usam no mapa (mundo-vida.js)
 */
SOR.feira = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, abs, exp, floor, max, min, random } = Math;
  const CHAO = -0.7; // o palco é mais alto do que o recinto
  const HORIZONTE = '#ffb98a';

  /* ======================= Céu ======================= */
  const CEU = `
    uniform float tempo, aspeto;
    float acaso(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec2 p = vPos * vec2(aspeto, 1.0);
      float h = vPos.y * 0.5 + 0.5;
      vec3 c = mix(vec3(1.0, 0.76, 0.52), vec3(1.0, 0.49, 0.56), smoothstep(0.5, 0.68, h));
      c = mix(c, vec3(0.60, 0.30, 0.78), smoothstep(0.62, 0.88, h));
      c = mix(c, vec3(0.24, 0.17, 0.60), smoothstep(0.82, 1.08, h));

      // Sol a pôr-se por trás do palco, com raios largos
      vec2 q = p - vec2(0.0, 0.02);
      float r = length(q), a = atan(q.y, q.x);
      float raio = sin(a * 14.0 + tempo * 0.15);
      raio = smoothstep(-0.7, 0.7, raio / max(fwidth(raio), 0.0001));
      c = mix(c, vec3(1.0, 0.90, 0.66), raio * 0.20 * smoothstep(1.7, 0.2, r));
      c = mix(c, vec3(1.0, 0.94, 0.74), 0.8 * smoothstep(0.75, 0.0, r));

      // Estrelas a cintilar, só no alto
      vec2 g = p * 13.0, casa = floor(g);
      float s = acaso(casa);
      vec2 centro = vec2(acaso(casa + 3.1), acaso(casa + 7.7)) * 0.6 + 0.2;
      float brilho = step(0.72, s) * smoothstep(0.10, 0.0, length(fract(g) - centro)) * (0.55 + 0.45 * sin(tempo * 2.0 + s * 40.0));
      c = mix(c, vec3(1.0), brilho * smoothstep(0.70, 0.95, h));
      gl_FragColor = vec4(c, 1.0);
    }`;

  /* ======================= Peças que se repetem ======================= */
  /** Cone, cilindro ou esfera às riscas verticais: n gomos de duas cores. */
  function gomos(geo, n, c1, c2) {
    const g = geo.toNonIndexed(), P = g.attributes.position, cores = [new THREE.Color(c1), new THREE.Color(c2)];
    const cor = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i += 3) { // cada triângulo é de um só gomo
      const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3;
      const k = floor(((Math.atan2(z, x) / (PI * 2) + 1) % 1) * n) % 2;
      for (let j = 0; j < 3; j++) cores[k].toArray(cor, (i + j) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    return new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true }));
  }
  const saia = (rCima, rBaixo, h, n, c1, c2) => gomos(new THREE.CylinderGeometry(rCima, rBaixo, h, n * 2, 1, true), n, c1, c2);

  /** Lâmpadas, alternadas em dois grupos que piscam à vez (as cores mudam em animar). */
  const lampadas = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: '#fff1a8', fog: false }));
  const luzes = (pai, pontos, r) => SOR.lampadas(pai, pontos, r, lampadas);
  /** Pontos de uma grinalda pendurada entre a e b. */
  function grinalda(a, b, n, cai) {
    return Array.from({ length: n + 1 }, (_, i) => {
      const k = i / n;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - cai * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
    });
  }
  function fio(p, pontos, r = 0.012) {
    for (let i = 1; i < pontos.length; i++) {
      const a = new THREE.Vector3(...pontos[i - 1]), b = new THREE.Vector3(...pontos[i]);
      const m = p('caixa', '#3b2a5c', a.clone().lerp(b, 0.5).toArray(), [r, r, a.distanceTo(b)]);
      m.lookAt(b);
    }
  }

  /* ======================= Barraca (palco, toldo e estantes) ======================= */
  function barraca() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    for (let i = -9; i <= 9; i++) p('caixa', i % 2 ? '#e09a58' : '#d58a48', [i * 0.42, -0.06, 0.3], [0.41, 0.12, 4]); // tábuas
    p('caixa', '#8c4a2c', [0, -0.42, -1.66], [8, 0.6, 0.12]);
    p('caixa', '#ff5a5f', [0, -0.03, -1.72], [8, 0.16, 0.1]);
    // Tapete redondo onde está o boneco
    p('disco', '#fff3cf', [0, 0.004, 0], [1.02, 0.012, 1.02]);
    p('disco', '#e8405a', [0, 0.01, 0], [0.94, 0.012, 0.94]);
    p('disco', '#ffd23f', [0, 0.014, 0], [0.6, 0.012, 0.6]);
    p('disco', '#e8405a', [0, 0.018, 0], [0.54, 0.012, 0.54]);

    for (const l of [-1, 1]) {
      for (let i = 0; i < 15; i++) p('cilindro', i % 2 ? '#ffffff' : '#ff5a5f', [l * 2.6, 0.12 + i * 0.23, 0.35], [0.075, 0.23, 0.075]); // postes
      p('cilindro', '#ffd23f', [l * 2.6, 0.05, 0.35], [0.13, 0.1, 0.13]);
      // Estante com prémios
      const x = l * 2.5;
      for (const y of [0.5, 1.12]) p('caixa', '#fff3cf', [x, y, -1.25], [1.6, 0.07, 0.42]);
      for (const dx of [-0.74, 0.74]) p('caixa', '#c97b3d', [x + dx, 0.62, -1.25], [0.07, 1.26, 0.36]);
      p('caixa', '#b8623a', [x, 0.6, -1.44], [1.5, 1.2, 0.04]);
      const PREMIOS = l < 0 ? [['urso', 'presente', 'pato'], ['presente', 'pato', 'urso']] : [['pato', 'urso', 'presente'], ['urso', 'presente', 'pato']];
      PREMIOS.forEach((linha, n) => linha.forEach((tipo, i) => {
        const o = SOR.premios.modelo(tipo);
        o.position.set(x + (i - 1) * 0.5, (n ? 1.12 : 0.5) + 0.2, -1.2);
        o.scale.setScalar(1.45);
        if (tipo === 'pato') o.rotation.y = -l * 0.6 + (l > 0 ? PI : 0);
        g.add(o);
      }));
    }

    // Sanefa do toldo: riscas com a ponta redonda
    const L = 0.36, Z = 0.86;
    for (let i = -10; i <= 10; i++) {
      const cor = i % 2 ? '#ffffff' : '#ff4d5e';
      p('caixa', cor, [i * L, 3.17, Z], [L, 0.5, 0.05]);
      p('cilindro', cor, [i * L, 2.92, Z], [L / 2, 0.05, L / 2], { rot: [PI / 2, 0, 0] });
    }
    p('caixa', '#ffd23f', [0, 2.955, Z + 0.02], [8, 0.045, 0.06]);
    // Calhas das garras
    for (const z of SOR.config.CHUVA.GARRAS_Z) p('caixa', '#59607a', [0, 2.86, z], [5.2, 0.045, 0.05]);

    // Balões atados aos postes
    for (const l of [-1, 1]) {
      [['#ffd23f', -0.17, 0.5, 0], ['#4cc9f0', 0.16, 0.56, 0.05], ['#ff8fc8', 0, 0.78, -0.05]].forEach(([cor, dx, dy, dz]) => {
        p('esfera', cor, [l * 2.6 + dx, 1.3 + dy, 0.5 + dz], [0.15, 0.18, 0.15]);
        p('cone', cor, [l * 2.6 + dx, 1.3 + dy - 0.185, 0.5 + dz], [0.03, 0.04, 0.03]);
      });
    }
    SOR.fundir(g, { volume: false });
    luzes(g, Array.from({ length: 41 }, (_, i) => [(i - 20) * 0.18, 2.955, Z + 0.06]), 0.03);
    luzes(g, Array.from({ length: 33 }, (_, i) => [(i - 16) * 0.24, 0.0, -1.78]), 0.045);
    luzes(g, Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * PI * 2; return [cos(a) * 0.98, 0.024, sin(a) * 0.98]; }), 0.024);
    return g;
  }

  /** Garra: carrinho na calha, cabo e três dedos que abrem. */
  function garra(cor) {
    const g = new THREE.Group(), corpo = new THREE.Group(), p = SOR.pincel(corpo);
    p('caixa', cor, [0, 0.44, 0], [0.2, 0.09, 0.13]);
    p('caixa', '#59607a', [0, 0.27, 0], [0.022, 0.3, 0.022]);
    p('meia', cor, [0, 0.07, 0], [0.085, 0.085, 0.085]);
    p('cilindro', '#ffffff', [0, 0.062, 0], [0.092, 0.026, 0.092]);
    p('cilindro', '#59607a', [0, 0.04, 0], [0.07, 0.03, 0.07]);
    SOR.fundir(corpo, { volume: false });
    g.add(corpo);
    const dedos = [0.5, 0.5 + (PI * 2) / 3, 0.5 + (PI * 4) / 3].map((a) => {
      const eixo = new THREE.Group(), dedo = new THREE.Group(), d = SOR.pincel(dedo);
      d('caixa', '#d5dcea', [0.055, -0.055, 0], [0.15, 0.026, 0.036], { rot: [0, 0, -0.75] });
      d('caixa', '#d5dcea', [0.088, -0.165, 0], [0.14, 0.026, 0.036], { rot: [0, 0, -1.87] });
      SOR.fundir(dedo, { volume: false });
      eixo.rotation.y = a;
      dedo.position.set(0.055, 0.03, 0);
      eixo.add(dedo);
      g.add(eixo);
      return dedo;
    });
    return { g, abrir(k) { for (const d of dedos) d.rotation.z = 0.75 * k; } };
  }

  /* ======================= Público ======================= */
  const PELES = ['#ffd9b0', '#f1b98a', '#c98a5b', '#8a5a3a'], ROUPAS = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#6fdc7c', '#ff8fc8', '#b48cff', '#ffffff'];
  const CABELOS = ['#3a2417', '#6b4226', '#f0b43c', '#1f1f2e', '#c4552d'];
  function publico() {
    const lugares = [];
    for (let fila = 0; fila < 3; fila++) for (let i = 0; i < 13; i++) {
      lugares.push({ x: (i - 6 + (fila % 2) * 0.5) * 0.62 + (random() - 0.5) * 0.18, z: -2.75 - fila * 0.62 + (random() - 0.5) * 0.16, h: 0.94 + random() * 0.24, fase: random() * PI * 2, forca: 0.6 + random() * 0.7 });
    }
    const n = lugares.length, g = new THREE.Group();
    const varios = (geo, quantos, corDe) => {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshToonMaterial(), quantos), c = new THREE.Color();
      for (let i = 0; i < quantos; i++) m.setColorAt(i, c.set(corDe(i)));
      m.frustumCulled = false;
      g.add(m);
      return m;
    };
    const um = (l) => l[floor(random() * l.length)];
    const peles = lugares.map(() => um(PELES)), roupas = lugares.map(() => um(ROUPAS));
    const corpos = varios(new THREE.CapsuleGeometry(0.17, 0.36, 4, 10), n, (i) => roupas[i]);
    const cabecas = varios(new THREE.SphereGeometry(0.19, 14, 10), n, (i) => peles[i]);
    const cabelos = varios(new THREE.SphereGeometry(0.202, 14, 6, 0, PI * 2, 0, PI * 0.47), n, () => um(CABELOS));
    const olhos = varios(new THREE.SphereGeometry(0.025, 6, 5), n * 2, () => '#1b1b2b');
    const bracos = varios(new THREE.CapsuleGeometry(0.05, 0.3, 3, 6), n * 2, (i) => peles[floor(i / 2)]);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), um3 = new THREE.Vector3(1, 1, 1);
    let alegria = 0;
    return {
      g,
      animar(t, dt, batida) {
        alegria = max(0, alegria - dt / 1400);
        lugares.forEach((l, i) => {
          const salto = abs(sin(PI * batida + l.fase * 0.12)) * (0.05 + 0.24 * alegria * l.forca);
          const y = CHAO + l.h + salto, tomba = sin(t * 1.6 + l.fase) * 0.09;
          e.set(0, tomba * 2, tomba); q.setFromEuler(e);
          corpos.setMatrixAt(i, m.compose(v.set(l.x, y - 0.5, l.z), q, um3));
          cabecas.setMatrixAt(i, m.compose(v.set(l.x - tomba * 0.4, y, l.z), q, um3));
          e.set(-0.22, tomba * 2, tomba); q.setFromEuler(e);
          cabelos.setMatrixAt(i, m.compose(v.set(l.x - tomba * 0.4, y + 0.015, l.z - 0.012), q, um3));
          for (const lado of [-1, 1]) {
            const j = i * 2 + (lado > 0 ? 1 : 0);
            olhos.setMatrixAt(j, m.compose(v.set(l.x - tomba * 0.4 + lado * 0.062 + tomba * 0.2, y + 0.02, l.z + 0.18), q.identity(), um3));
            const ar = min(1, alegria * 1.4) * l.forca; // braços em baixo → no ar
            const a = 0.5 + 2.1 * ar + sin(t * 9 + l.fase + lado) * 0.25 * ar;
            q.setFromEuler(e.set(0, 0, lado * a));
            bracos.setMatrixAt(j, m.compose(v.set(l.x + lado * (0.17 + 0.17 * sin(a)), y - 0.34 - 0.17 * cos(a), l.z + 0.03), q, um3));
          }
        });
        for (const o of [corpos, cabecas, cabelos, olhos, bracos]) o.instanceMatrix.needsUpdate = true;
      },
      festejar(k) { alegria = max(alegria, k); },
    };
  }

  /* ======================= Diversões ======================= */
  const RODA = { x: 9.2, y: 4.3, z: -15, r: 4.5, n: 12 };
  function rodaGigante() {
    const g = new THREE.Group(), fixo = new THREE.Group(), p = SOR.pincel(fixo);
    g.position.set(RODA.x, RODA.y, RODA.z);
    for (const z of [-0.75, 0.75]) for (const l of [-1, 1]) p('caixa', '#ffffff', [l * 1.15, -2.5, z], [0.2, 5.5, 0.2], { rot: [0, 0, l * 0.43] });
    p('cilindro', '#ffd23f', [0, 0, 0], [0.42, 1.9, 0.42], { rot: [PI / 2, 0, 0] });
    p('caixa', '#b48cff', [0, -4.85, 0], [4.4, 0.35, 2.4]);
    g.add(SOR.fundir(fixo, { volume: false }));

    const gira = new THREE.Group(), aros = new THREE.Group(), a = SOR.pincel(aros);
    const pontos = [];
    for (const z of [-0.5, 0.5]) {
      const aro = new THREE.Mesh(new THREE.TorusGeometry(RODA.r, 0.075, 6, 60), new THREE.MeshToonMaterial({ color: '#ff5a8c' }));
      aro.position.z = z; aros.add(aro);
      const dentro = new THREE.Mesh(new THREE.TorusGeometry(RODA.r * 0.62, 0.045, 6, 48), new THREE.MeshToonMaterial({ color: '#4cc9f0' }));
      dentro.position.z = z; aros.add(dentro);
      for (let i = 0; i < RODA.n; i++) {
        const an = (i / RODA.n) * PI * 2;
        a('caixa', '#ffffff', [cos(an) * RODA.r / 2, sin(an) * RODA.r / 2, z], [RODA.r, 0.055, 0.055], { rot: [0, 0, an] });
      }
    }
    for (let i = 0; i < 48; i++) { const an = (i / 48) * PI * 2; pontos.push([cos(an) * RODA.r, sin(an) * RODA.r, 0.62]); }
    for (let i = 0; i < RODA.n; i++) for (const k of [0.3, 0.45, 0.8]) { const an = (i / RODA.n) * PI * 2; pontos.push([cos(an) * RODA.r * k, sin(an) * RODA.r * k, 0.58]); }
    gira.add(SOR.fundir(aros, { volume: false }));
    luzes(gira, pontos, 0.085);
    const cabines = Array.from({ length: RODA.n }, (_, i) => {
      const c = new THREE.Group(), k = SOR.pincel(c), cor = ['#ffd23f', '#4cc9f0', '#ff5a5f', '#6fdc7c'][i % 4];
      k('caixa', cor, [0, -0.72, 0], [0.86, 0.46, 0.74]);
      k('caixa', '#ffffff', [0, -0.52, 0], [0.9, 0.07, 0.78]);
      k('meia', cor, [0, -0.18, 0], [0.52, 0.26, 0.46]);
      for (const l of [-1, 1]) k('caixa', '#ffffff', [l * 0.36, -0.34, 0], [0.05, 0.36, 0.05]);
      k('esfera', PELES[i % 4], [0.1, -0.37, 0.05], 0.13);
      gira.add(SOR.fundir(c, { volume: false }));
      return c;
    });
    g.add(gira);
    return { g, animar(t) {
      gira.rotation.z = t * 0.12;
      cabines.forEach((c, i) => {
        const an = (i / RODA.n) * PI * 2;
        c.position.set(cos(an) * RODA.r, sin(an) * RODA.r, 0);
        c.rotation.z = -t * 0.12 + 0.12 * sin(t * 1.3 + i); // sempre direitas, a baloiçar
      });
    } };
  }

  function carrossel() {
    const g = new THREE.Group(), fixo = new THREE.Group(), p = SOR.pincel(fixo);
    g.position.set(4.9, CHAO, -8.4);
    p('disco', '#ff8fc8', [0, 0.14, 0], [1.95, 0.28, 1.95]);
    p('disco', '#fff3cf', [0, 0.3, 0], [1.85, 0.05, 1.85]);
    p('cilindro', '#ffd23f', [0, 1.4, 0], [0.42, 2.2, 0.42]);
    p('esfera', '#ffd23f', [0, 3.62, 0], 0.16);
    g.add(SOR.fundir(fixo, { volume: false }));
    const gira = new THREE.Group(), topo = new THREE.Group();
    const cone = saia(0.05, 2.15, 0.95, 12, '#ff5a8c', '#ffffff'); cone.position.y = 3.05;
    const aba = saia(2.15, 2.15, 0.28, 24, '#ffd23f', '#ff5a8c'); aba.position.y = 2.44;
    topo.add(cone, aba);
    gira.add(SOR.fundir(topo, { volume: false }));
    luzes(gira, Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * PI * 2; return [cos(a) * 2.17, 2.58, sin(a) * 2.17]; }), 0.05);
    const cavalos = ['#ffffff', '#4cc9f0', '#ffd23f', '#b48cff', '#6fdc7c', '#ff9f45', '#ffffff'].map((cor, i, l) => {
      const c = new THREE.Group(), k = SOR.pincel(c), a = (i / l.length) * PI * 2;
      k('cilindro', '#ffd23f', [0, 0.35, 0], [0.028, 2.1, 0.028]);
      k('esfera', cor, [0, 0, 0], [0.34, 0.17, 0.15]);
      k('esfera', cor, [0.3, 0.24, 0], [0.11, 0.24, 0.1], { rot: [0, 0, -0.5] });
      k('esfera', cor, [0.44, 0.4, 0], [0.17, 0.09, 0.085], { rot: [0, 0, -0.35] });
      for (const [x, z] of [[-0.2, -0.08], [-0.2, 0.08], [0.2, -0.08], [0.2, 0.08]]) k('cilindro', cor, [x, -0.24, z], [0.04, 0.3, 0.04], { rot: [0, 0, x * 2.4] });
      k('caixa', '#ff5a5f', [0, 0.15, 0], [0.22, 0.07, 0.26]);
      SOR.fundir(c, { volume: false });
      c.position.set(cos(a) * 1.4, 1.1, sin(a) * 1.4);
      c.rotation.y = -a - PI / 2;
      gira.add(c);
      return c;
    });
    g.add(gira);
    return { g, animar(t) {
      gira.rotation.y = -t * 0.55;
      cavalos.forEach((c, i) => { c.position.y = 1.12 + 0.22 * sin(t * 2.4 + i * 1.8); });
    } };
  }

  /** Tudo o que está parado: tenda do circo, bancas, árvores, postes e o chão. */
  function recinto() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    // Tenda do circo
    const tenda = new THREE.Group();
    tenda.position.set(-9, CHAO, -13);
    const lados = saia(3.3, 3.3, 2.3, 16, '#ffffff', '#ff4d5e'); lados.position.y = 1.15;
    const aba = saia(3.75, 3.75, 0.34, 32, '#ffd23f', '#ff4d5e'); aba.position.y = 2.32;
    const teto = saia(0.75, 3.75, 1.5, 16, '#ffffff', '#ff4d5e'); teto.position.y = 3.24;
    const bico = saia(0.05, 0.75, 1.0, 16, '#ffffff', '#ff4d5e'); bico.position.y = 4.49;
    tenda.add(lados, aba, teto, bico);
    const q = SOR.pincel(tenda);
    q('caixa', '#3b2a5c', [0.9, 0.8, 3.2], [1.5, 1.6, 0.3], { rot: [0, 0.28, 0] });
    q('cilindro', '#ffffff', [0, 5.3, 0], [0.05, 0.8, 0.05]);
    q('caixa', '#4cc9f0', [0.32, 5.5, 0], [0.6, 0.36, 0.03]);
    g.add(tenda);

    // Bancas: gelados e pipocas
    for (const [x, z, cor, giro, doce] of [[-4.9, -7.2, '#4cc9f0', 0.35, 'gelado'], [-7.6, -7.8, '#ffd23f', 0.5, 'pipocas'], [8, -8.6, '#6fdc7c', -0.45, 'gelado']]) {
      const b = new THREE.Group(), k = SOR.pincel(b);
      b.position.set(x, CHAO, z); b.rotation.y = giro;
      k('caixa', '#fff3cf', [0, 0.45, 0], [1.7, 0.9, 1]);
      k('caixa', cor, [0, 0.16, 0], [1.74, 0.3, 1.04]);
      k('caixa', '#3b2a5c', [0, 1.3, -0.35], [1.6, 0.85, 0.1]);
      for (const l of [-1, 1]) k('caixa', '#ffffff', [l * 0.8, 1.3, 0.4], [0.07, 0.9, 0.07]);
      for (let i = -3; i <= 3; i++) {
        k('caixa', i % 2 ? '#ffffff' : cor, [i * 0.27, 1.86, 0.12], [0.27, 0.07, 1.25], { rot: [0.28, 0, 0] });
        k('cilindro', i % 2 ? '#ffffff' : cor, [i * 0.27, 1.68, 0.72], [0.135, 0.05, 0.135], { rot: [PI / 2, 0, 0] });
      }
      if (doce === 'gelado') { const o = SOR.premios.modelo('gelado'); o.scale.setScalar(4.4); o.position.set(0, 2.75, 0); b.add(o); } else {
        k('caixa', '#ffffff', [0, 2.35, 0], [0.6, 0.8, 0.5]);
        for (const l of [-1, 0, 1]) k('caixa', '#ff5a5f', [l * 0.22, 2.35, 0.01], [0.1, 0.81, 0.52]);
        for (const [a, c, d] of [[-0.18, 2.84, 0.05], [0.16, 2.86, 0], [0, 2.98, 0.06], [-0.02, 2.82, 0.18], [0.24, 2.8, 0.14], [-0.26, 2.78, -0.06]]) k('esfera', '#fff6d0', [a, c, d], 0.17);
      }
      g.add(b);
    }

    // Árvores, candeeiros e grinaldas
    const P = SOR.cenario.PLANTAS;
    for (const [nome, x, z, e] of [['redonda', -13.5, -11, 1.5], ['redonda', -4.3, -13.5, 1.3], ['cipreste', -2.6, -17, 1.5], ['redonda', 1.6, -18, 1.4], ['cipreste', 3.6, -16, 1.4], ['redonda', 14.6, -12, 1.6], ['cipreste', 13, -16, 1.7], ['redonda', -16, -16, 1.8]]) {
      const a = P[nome]().g; a.position.set(x, CHAO, z); a.scale.setScalar(e); g.add(a);
    }
    const postes = [[-6.2, -5.6], [6.4, -5.4], [-3.2, -10.5], [2.6, -11]];
    for (const [x, z] of postes) {
      p('cilindro', '#59607a', [x, CHAO + 1.7, z], [0.055, 3.4, 0.055]);
      p('esfera', '#fff1a8', [x, CHAO + 3.5, z], 0.2, { luz: true });
    }
    const topo = CHAO + 3.25;
    const fios = [[[-2.6, 2.9, 0.3], [-6.2, topo, -5.6], 18, 0.5], [[2.6, 2.9, 0.3], [6.4, topo, -5.4], 18, 0.5], [[-6.2, topo, -5.6], [-3.2, topo, -10.5], 12, 0.4], [[6.4, topo, -5.4], [2.6, topo, -11], 14, 0.4], [[-3.2, topo, -10.5], [2.6, topo, -11], 16, 0.5]]
      .map((f) => grinalda(...f));
    for (const f of fios) fio(p, f);

    // Chão, com caminhos de terra
    p('caixa', '#58b98a', [0, CHAO - 0.05, -30], [120, 0.1, 57]);
    p('caixa', '#f0c08c', [0, CHAO + 0.005, -6.2], [30, 0.02, 3.2]);
    p('caixa', '#f0c08c', [0, CHAO + 0.004, -14], [2.6, 0.02, 16]);
    SOR.fundir(g, { volume: false });
    luzes(g, fios.flat(), 0.055);
    luzes(g, Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * PI * 2; return [-9 + cos(a) * 3.8, CHAO + 2.52, -13 + sin(a) * 3.8]; }), 0.075);
    return g;
  }

  function montanhaRussa() {
    const g = new THREE.Group(), p = SOR.pincel(g), Z = -31;
    const curva = new THREE.CatmullRomCurve3([[-24, 0.6], [-18, 1.2], [-13, 6.2], [-8.5, 1.4], [-4, 4.6], [0.5, 1.2], [5, 5.2], [9.5, 1.6], [14, 7], [19, 1.4], [25, 0.8]].map(([x, y]) => new THREE.Vector3(x, CHAO + y, Z)));
    for (const [dy, cor, r] of [[0, '#ff5a8c', 0.13], [-0.42, '#ffd23f', 0.08]]) {
      const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 130, r, 5), new THREE.MeshToonMaterial({ color: cor }));
      tubo.position.y = dy;
      g.add(tubo);
    }
    for (let i = 1; i < 46; i++) {
      const v = curva.getPointAt(i / 46), h = v.y - CHAO - 0.4;
      if (h > 0.2) p('caixa', '#fff3cf', [v.x, CHAO + h / 2, Z - 0.1], [0.1, h, 0.1]);
    }
    SOR.fundir(g, { volume: false });
    const carros = ['#4cc9f0', '#ffd23f', '#6fdc7c', '#ff5a5f'].map((cor, i) => {
      const c = new THREE.Group(), k = SOR.pincel(c);
      k('caixa', cor, [0, 0.42, 0], [1.05, 0.5, 0.8]);
      if (!i) k('esfera', cor, [0.5, 0.42, 0], [0.4, 0.25, 0.4]);
      for (const l of [-1, 1]) k('esfera', PELES[(i + l + 4) % 4], [l * 0.24, 0.85, 0.1], 0.2);
      g.add(SOR.fundir(c, { volume: false }));
      return c;
    });
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    return { g, animar(t) {
      carros.forEach((c, i) => {
        const u = ((t * 0.055 - i * 0.024) % 1 + 1) % 1;
        curva.getPointAt(u, a); curva.getPointAt(min(1, u + 0.004), b);
        c.position.copy(a);
        c.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
      });
    } };
  }

  /** Balão de ar quente, com cesto. */
  function balaoGrande(c1, c2) {
    const g = new THREE.Group(), perfil = [[0.02, 1.5], [0.62, 1.36], [1.12, 0.88], [1.26, 0.3], [1.08, -0.32], [0.62, -0.98], [0.3, -1.3]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(gomos(new THREE.LatheGeometry(perfil.reverse(), 32), 16, c1, c2));
    const p = SOR.pincel(g);
    p('caixa', '#b8763c', [0, -1.95, 0], [0.5, 0.38, 0.5]);
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) p('caixa', '#5c3b22', [x * 0.24, -1.55, z * 0.24], [0.03, 0.6, 0.03]);
    return SOR.fundir(g, { volume: false });
  }

  /* ======================= Fogo de artifício ======================= */
  const N_FOGO = 220;
  function fogo() {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 5), new THREE.MeshBasicMaterial({ fog: false }), N_FOGO);
    m.frustumCulled = false;
    const L = Array.from({ length: N_FOGO }, () => ({ vida: 0, pos: new THREE.Vector3(0, -50, 0), vel: new THREE.Vector3() }));
    const mat = new THREE.Matrix4(), c = new THREE.Color(), fila = [];
    for (let i = 0; i < N_FOGO; i++) m.setColorAt(i, c.set('#ffffff'));
    let vez = 0;
    function rebentar(x, y, cor) {
      const n = 44;
      for (let k = 0; k < n; k++) {
        const i = vez++ % N_FOGO, p = L[i], a = (k / n) * PI * 2, v = k % 2 ? 5.4 : 3.3;
        p.vida = 1; p.pos.set(x, y, -20); p.vel.set(cos(a) * v, sin(a) * v, 0);
        m.setColorAt(i, c.set(k % 2 ? cor : '#ffffff'));
      }
      m.instanceColor.needsUpdate = true;
    }
    return {
      g: m,
      lancar(n = 3) { for (let i = 0; i < n; i++) fila.push({ em: i * 0.28, x: (random() * 2 - 1) * 8, y: 6.2 + random() * 2.6, cor: ROUPAS[floor(random() * 6)] }); },
      animar(dt) {
        const s = dt / 1000;
        for (const f of [...fila]) if ((f.em -= s) <= 0) { rebentar(f.x, f.y, f.cor); fila.splice(fila.indexOf(f), 1); }
        L.forEach((p, i) => {
          if (p.vida > 0) { p.vida = max(0, p.vida - s * 0.75); p.vel.multiplyScalar(exp(-s * 1.5)); p.vel.y -= 1.4 * s; p.pos.addScaledVector(p.vel, s); }
          const e = min(1, p.vida * 1.6);
          m.setMatrixAt(i, mat.makeScale(e, e, e).setPosition(p.pos));
        });
        m.instanceMatrix.needsUpdate = true;
      },
    };
  }

  /* ======================= Tudo junto ======================= */
  function criar() {
    const g = new THREE.Group();
    const ceu = SOR.fundoDeEcra(CEU, { tempo: { value: 0 }, aspeto: { value: 1 } });
    const partes = [rodaGigante(), carrossel(), montanhaRussa()], gente = publico(), foguetes = fogo();
    const garras = [garra('#ff5a5f'), garra('#4cc9f0')];
    const baloes = [[balaoGrande('#ff5a5f', '#ffd23f'), -10.5, 7.6, -23], [balaoGrande('#4cc9f0', '#ffffff'), 20, 9.4, -27]];
    g.add(ceu, recinto(), barraca(), ...partes.map((p) => p.g), gente.g, foguetes.g, ...garras.map((x) => x.g), ...baloes.map(([b]) => b));
    const ACESA = new THREE.Color('#fff6c4'), APAGADA = new THREE.Color('#e08a2e');
    const camara = document.getElementById('camara').getObject3D('camera');
    // O que foi feito para esta cena sai da memória com ela (SOR.libertar)
    g.traverse((o) => { if (o.isMesh && !o.material.userData.proprio && o !== ceu) o.geometry.userData.propria = true; });

    return {
      g, garras, HORIZONTE,
      animar(t, dt, batida) {
        ceu.material.uniforms.tempo.value = t;
        ceu.material.uniforms.aspeto.value = camara.aspect;
        const f = ((batida % 1) + 1) % 1, par = abs(floor(batida)) % 2;
        lampadas.forEach((l, i) => l.color.copy(APAGADA).lerp(ACESA, i === par ? 1 - 0.35 * f : 0.25 * f));
        for (const p of partes) p.animar(t);
        gente.animar(t, dt, batida);
        foguetes.animar(dt);
        baloes.forEach(([b, x, y, z], i) => { b.position.set(x + sin(t * 0.1 + i * 2) * 1.2, y + sin(t * 0.35 + i) * 0.35, z); b.rotation.y = t * 0.08; });
      },
      festejar(forca) { gente.festejar(min(1, forca)); if (forca >= 2) foguetes.lancar(3); },
      libertar() { SOR.libertar(g); },
    };
  }

  return { criar, rodaGigante, balao: balaoGrande };
})();
