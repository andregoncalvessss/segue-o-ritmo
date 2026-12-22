/*
 * rio.js — O cenário da "Canoa Maluca": um rio às curvas pelo meio da selva, com cascatas.
 *
 * Os sítios medem-se em metros de rio: s = quanto já se desceu e x = quanto se está para a direita do
 * meio. O jogo pensa em linha reta e lugar() transforma (s, x) num ponto do mundo, com as curvas e as
 * descidas. O rio e as margens são duas fitas contínuas; as plantas e as ruínas são tufos já prontos,
 * repetidos ao longo delas (só se desenham os que estão à vista). O céu e a água são shaders.
 *
 *   const rio = SOR.rio.criar({ metros: 480, cascatas: [150, 300] });    cena.add(rio.g);
 *   rio.lugar(s, x, alvo)             ponto à tona da água (alvo = Vector3 onde o escrever)
 *   rio.giro(s) · rio.altura(s)       para onde vai o rio (rotation.y) e a que altura está a água
 *   rio.animar(t, dt, s, canoas)      canoas = [{ s, x, v }] que deixam rasto (até 4)
 *   rio.semaforo(n)                   luzes da partida: 1 a 3 vermelhas, 4 = verde
 *   rio.festejar() · rio.onda() · rio.libertar()
 *   SOR.rio.canoa(cor, risca, proa)   canoa de 3,4 m virada para −z; proa: 'pato', 'sapo', 'tucano' ou 'gato'
 *   SOR.rio.remo(cor)                 remo de duas pás, ao comprido em x
 *   SOR.rio.OBSTACULOS / .banana()    modelos do que se encontra no caminho
 */
SOR.rio = (function () {
  const THREE = AFRAME.THREE;
  const { abs, atan, cos, floor, max, min, random, sin, PI } = Math;
  const HORIZONTE = '#d6f5e3';
  const MARGEM = 5.3;                          // m do meio do rio até à terra
  const QUEDA = { alto: 3.2, comp: 5.5 };      // m: cada cascata
  const LONGE = 112, PERTO = 16;               // m: até onde se veem as margens, à frente e atrás
  const PARTIDA = 15;                          // m: o pórtico fica à frente de quem espera, para se ver o semáforo
  const entre = (a, b) => a + (b - a) * random();
  const um = (l) => l[floor(random() * l.length)];
  const suave = (v, a, b) => { const k = max(0, min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const meu = (m) => { m.geometry.userData.propria = m.material.userData.proprio = true; return m; };

  /* ======================= Por onde passa o rio ======================= */
  function percurso(cascatas) {
    const curva = (s) => suave(s, 6, 70) * (7 * sin(s / 37) + 3.4 * sin(s / 17 + 1.3)); // a partida é a direito
    const altura = (s) => cascatas.reduce((y, c) => y - QUEDA.alto * suave(s, c, c + QUEDA.comp), 0);
    const giro = (s) => -atan(curva(s + 0.5) - curva(s - 0.5));
    return {
      altura, giro,
      ingreme: (s) => altura(s - 0.4) - altura(s + 0.4),
      lugar(s, x, alvo) { const a = giro(s); return alvo.set(curva(s) + x * cos(a), altura(s), -s - x * sin(a)); },
    };
  }

  /** Fita ao longo do rio: uma fila de vértices por cada s. ponto(s, i) devolve [x, altura, …]. */
  function fita(filas, colunas, P, ponto, cadaVertice) {
    const pos = [], idx = [], v = new THREE.Vector3();
    filas.forEach((s, f) => {
      for (let i = 0; i < colunas; i++) {
        const [x, y] = ponto(s, i);
        P.lugar(s, x, v);
        pos.push(v.x, v.y + y, v.z);
        cadaVertice(s, i, x);
        if (f && i) { const a = f * colunas + i, b = a - colunas; idx.push(b - 1, a, a - 1, b - 1, b, a); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  }

  /* ======================= Margens ======================= */
  // Do lado do rio para fora: [m do meio do rio, altura, cor]
  const PERFIL = [[4.8, -0.6, '#b8925a'], [5.6, 0.1, '#ecd398'], [6.6, 0.4, '#a5d65c'], [9.5, 1, '#80c652'], [15, 2.1, '#5bae49'], [24, 5, '#3f9145'], [42, 11, '#2f7d49']];
  function margem(filas, P, lado) {
    const cores = [], c = new THREE.Color(), rocha = new THREE.Color('#8f8a78');
    const g = fita(filas, PERFIL.length, P, (s, i) => {
      const n = lado > 0 ? i : PERFIL.length - 1 - i, [x, y] = PERFIL[n];
      return [lado * x, y + (n > 2 ? (0.3 + 0.1 * n) * sin(s * 0.21 + n * 1.9 + lado) : 0)];
    }, (s, i) => {
      const n = lado > 0 ? i : PERFIL.length - 1 - i;
      c.set(PERFIL[n][2]).lerp(rocha, n < 5 ? min(0.85, P.ingreme(s) * 2) : 0);
      const k = 0.93 + 0.1 * sin(s * 0.55 + n * 2.3 + lado * 2);
      cores.push(c.r * k, c.g * k, c.b * k);
    });
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    g.computeVertexNormals();
    const m = meu(new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true })));
    m.frustumCulled = false;
    m.renderOrder = 1000;
    return m;
  }

  /* ======================= Água ======================= */
  function agua(filas, P, cascatas) {
    const rio = [], queda = [], X = [-6.2, -3, 0, 3, 6.2];
    const g = fita(filas, X.length, P, (s, i) => [X[i], 0], (s, i) => { rio.push(X[i], s); queda.push(min(1, P.ingreme(s) * 2.2)); });
    g.setAttribute('rio', new THREE.Float32BufferAttribute(rio, 2));
    g.setAttribute('queda', new THREE.Float32BufferAttribute(queda, 1));
    const u = {
      tempo: { value: 0 }, canoas: { value: Array.from({ length: 4 }, () => new THREE.Vector3(-99, 0, 0)) },
      bases: { value: Array.from({ length: 4 }, (_, i) => (cascatas[i] === undefined ? -99 : cascatas[i] + QUEDA.comp)) },
      nevoa: { value: new THREE.Vector3(0.839, 0.961, 0.89) }, // = HORIZONTE
    };
    const m = meu(new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: u, fog: false,
      vertexShader: `attribute vec2 rio; attribute float queda; varying vec2 vR; varying float vQ, vD;
        void main() { vR = rio; vQ = queda; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `
        varying vec2 vR; varying float vQ, vD;
        uniform float tempo, bases[4]; uniform vec3 canoas[4], nevoa;
        float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float u = vR.x, v = vR.y, t = tempo, a = abs(u), px = fwidth(u) + 0.002, fino = smoothstep(0.22, 0.03, px);
          vec3 c = mix(vec3(0.05, 0.58, 0.72), vec3(0.15, 0.75, 0.78), smoothstep(0.8, 4.6, a + 0.5 * sin(v * 0.21) + 0.3 * sin(v * 0.53 + 1.0)));

          // Traços compridos que vão com a corrente
          for (int i = 0; i < 2; i++) {
            float larg = i == 0 ? 0.66 : 1.03, col = floor(u / larg), r = h1(col + float(i) * 37.0);
            float comp = 7.0 + 6.0 * r, q = (v - t * (3.2 + 2.0 * r)) / comp + r * 9.0, r2 = h1(floor(q) * 3.7 + col * 11.0 + float(i));
            vec2 d = vec2(u - (col + 0.5 + 0.2 * sin(v * 0.9 + r * 6.0)) * larg, (fract(q) - 0.5) * comp);
            float dist = length(vec2(d.x, max(abs(d.y) - 0.4 - 1.3 * r2, 0.0)));
            c = mix(c, vec3(0.58, 0.94, 0.92), 0.8 * fino * step(0.45, r2) * smoothstep(px, -px, dist - 0.05));
          }

          // Espuma ao longo das margens
          float b = 5.42 - a + 0.16 * sin(v * 1.35 + t * 1.6 + sign(u)) + 0.1 * sin(v * 3.1 - t * 2.1);
          c = mix(c, vec3(0.55, 0.92, 0.88), 0.6 * smoothstep(0.95 + px, 0.95 - px, b));
          c = mix(c, vec3(1.0), smoothstep(0.34 + px, 0.34 - px, b));

          // Cascatas: fios de água a cair e um remoinho de espuma lá em baixo
          float fio = h1(floor(u * 3.4)), cai = abs(fract(v * 0.42 - t * (1.7 + fio) + fio * 5.0) - 0.5) * 2.0;
          c = mix(c, mix(vec3(0.45, 0.88, 0.95), vec3(1.0), smoothstep(0.42, 0.5, cai)), smoothstep(0.1, 0.5, vQ));
          for (int i = 0; i < 4; i++) {
            float f = v - bases[i] + 1.2;
            if (f < 0.0 || f > 9.0) continue;
            for (int k = 0; k < 2; k++) {
              vec2 p = vec2(u + 0.25 * sin(v * 1.7 + t), v - t * 2.6) * (k == 0 ? 0.9 : 1.7) + float(k) * 3.3, cel = floor(p), q = fract(p) - 0.5;
              q += 0.36 * (vec2(h2(cel + 3.0), h2(cel + 9.0)) - 0.5);
              float raio = 0.55 * h2(cel) * smoothstep(8.0, 0.5, f) + 0.5 * smoothstep(2.6, 0.6, f);
              c = mix(c, vec3(1.0), 0.92 * smoothstep(0.04, -0.04, length(q * vec2(1.0, 1.25)) - raio));
            }
          }

          // Rasto em V e sombra de cada canoa
          for (int i = 0; i < 4; i++) {
            vec3 k = canoas[i];
            float atras = k.x - v, du = abs(u - k.y), forca = clamp(k.z / 6.0, 0.0, 1.0);
            if (atras < -3.0 || atras > 9.0) continue;
            c *= 1.0 - 0.3 * smoothstep(1.05, 0.85, length(vec2(du / 0.72, atras / 2.0)));
            float v1 = smoothstep(0.085, 0.045, abs(du - 0.46 - 0.2 * atras) - 0.006 * atras) * smoothstep(-0.9, 0.2, atras) * smoothstep(6.0, 1.0, atras);
            vec2 pe = vec2(u + 0.13 * sin(v * 2.3), v - t * 1.4) * vec2(4.6, 3.1), ce = floor(pe); // bolhas que ficam para trás
            float risca = smoothstep(0.05, -0.05, length((fract(pe) - 0.5 + 0.5 * (vec2(h2(ce + 3.0), h2(ce + 9.0)) - 0.5)) * vec2(1.0, 1.4)) - 0.42 * h2(ce)) * smoothstep(0.42, 0.3, du) * smoothstep(1.3, 1.8, atras) * smoothstep(6.5, 1.8, atras);
            c = mix(c, vec3(1.0), forca * max(0.85 * v1, 0.8 * risca));
          }

          // Brilhos em losango
          vec2 g = vec2(u * 0.8, v * 0.55 - t * 1.1), cg = floor(g), dg = abs(fract(g) - 0.5);
          float pisca = max(0.0, sin(t * 2.5 + h2(cg) * 40.0));
          c = mix(c, vec3(1.0), fino * step(0.86, h2(cg + 7.0)) * step(dg.x * 1.5 + dg.y, 0.13 * pisca));
          gl_FragColor = vec4(mix(c, nevoa, smoothstep(44.0, 108.0, vD)), 1.0);
        }`,
    })));
    m.frustumCulled = false;
    m.renderOrder = 1001;
    return { m, u };
  }

  /* ======================= Céu ======================= */
  function ceu() {
    const m = meu(new THREE.Mesh(new THREE.SphereGeometry(140, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tempo: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vDir; uniform float tempo;
        float monte(float a, float n, float alto) { float u = fract(a * n) - 0.5; return alto * sqrt(max(0.0, 1.0 - 4.0 * u * u)); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y, a = atan(d.x, -d.z), px = fwidth(h) + 0.0005;
          vec3 c = mix(vec3(0.839, 0.961, 0.89), vec3(0.48, 0.87, 0.95), smoothstep(0.02, 0.24, h));
          c = mix(c, vec3(0.13, 0.60, 0.92), smoothstep(0.2, 0.7, h));
          vec3 sol = normalize(vec3(0.46, 0.44, -1.0));
          float s = distance(d, sol);
          c = mix(c, vec3(1.0, 0.98, 0.78), 0.55 * smoothstep(0.42, 0.1, s));
          c = mix(c, vec3(1.0, 0.95, 0.60), smoothstep(0.104, 0.1, s));
          c = mix(c, vec3(1.0), smoothstep(0.086, 0.082, s));

          // Nuvens altas, um vulcão a fumegar e duas serras
          for (int i = 0; i < 5; i++) {
            float n = float(i), larga = 0.16 + 0.05 * fract(n * 0.61);
            vec2 q = vec2(mod(a - n * 1.257 - tempo * 0.004 * (1.0 + fract(n * 0.37)) + 3.1416, 6.2832) - 3.1416, h - 0.36 - 0.13 * fract(n * 0.73)) / larga;
            float nuvem = min(length(q) - 0.5, min(length(q - vec2(0.52, -0.12)) - 0.34, length(q + vec2(0.55, 0.14)) - 0.31));
            nuvem = max(nuvem, -q.y - 0.24);
            c = mix(c, mix(vec3(0.84, 0.95, 1.0), vec3(1.0), smoothstep(-0.2, 0.05, q.y)), smoothstep(px, -px, nuvem * larga));
          }
          float v = a + 0.36, cone = 0.235 - 0.58 * max(abs(v) - 0.055, 0.0) - 0.05 * abs(v), cratera = 0.232 + 0.008 * sin(a * 90.0);
          for (int i = 0; i < 4; i++) {
            float k = fract(tempo * 0.035 + float(i) * 0.25), raio = 0.018 + 0.05 * k;
            c = mix(c, vec3(1.0, 0.96, 0.93), 0.85 * (1.0 - k) * smoothstep(px, -px, length(vec2(v - 0.10 * k * k - 0.012 * sin(float(i) * 3.0), h - 0.23 - 0.2 * k)) - raio));
          }
          float serra = max(0.085 + 0.035 * sin(a * 3.3 + 1.0) + 0.02 * sin(a * 8.7), min(cone, cratera));
          vec3 corSerra = mix(vec3(0.60, 0.86, 0.83), vec3(0.45, 0.76, 0.80), smoothstep(0.03, 0.2, h));
          corSerra = mix(corSerra, vec3(1.0, 0.55, 0.30), step(0.205 + 0.016 * abs(fract(a * 22.0) - 0.5), h) * step(abs(v), 0.12));
          c = mix(c, corSerra, smoothstep(px, -px, h - serra));
          float perto = 0.03 + 0.02 * sin(a * 5.0 + 2.0) + monte(a, 6.0, 0.022) + monte(a + 0.07, 11.0, 0.014);
          c = mix(c, mix(vec3(0.72, 0.92, 0.82), vec3(0.42, 0.75, 0.62), smoothstep(-0.01, 0.07, h)), smoothstep(px, -px, h - perto));
          gl_FragColor = vec4(c, 1.0);
        }`,
    })));
    m.frustumCulled = false;
    m.renderOrder = 1500;
    return m;
  }

  /* ======================= Plantas e ruínas =======================
   * Cada tufo está desenhado em volta da origem e virado para o rio (+x). */
  const VERDES = ['#3fae4c', '#58c653'];
  const FOLHA = new THREE.SphereGeometry(1, 6, 4), BOLA = new THREE.SphereGeometry(1, 13, 9); // há muitas: têm poucos triângulos
  function feto(p, x, z, tam = 1) {
    for (let i = 0; i < 6; i++) {
      const b = (i / 6) * PI * 2 + x;
      p(FOLHA, i % 2 ? '#3fae4c' : '#66cc55', [x + cos(b) * 0.34 * tam, 0.3 * tam, z + sin(b) * 0.34 * tam], [0.44 * tam, 0.06, 0.15 * tam], { rot: [0, -b, 0.55] });
    }
  }
  function flor(p, x, z, cor, tam = 1, y = 0.55) {
    p('cilindro', '#3f9a45', [x, y * tam / 2, z], [0.045, y * tam, 0.045]);
    for (let i = 0; i < 5; i++) { const b = (i / 5) * PI * 2; p(FOLHA, cor, [x + 0.05, y * tam + cos(b) * 0.17 * tam, z + sin(b) * 0.17 * tam], [0.07 * tam, 0.16 * tam, 0.13 * tam], { rot: [b, 0, 0] }); }
    p(FOLHA, '#ffd23f', [x + 0.1, y * tam, z], 0.09 * tam);
  }
  function pedra(p, x, y, z, r, cor = '#9a9c98') {
    p(BOLA, cor, [x, y, z], [r, r * 0.8, r * 0.95], { rot: [x, z, 0.3] });
    p(BOLA, '#7bbf57', [x - 0.04, y + r * 0.3, z], [r * 0.82, r * 0.58, r * 0.8]);
  }
  function copa(p, x, y, z, r) {
    p(BOLA, '#2f9a4c', [x, y, z], [r, r * 0.6, r]);
    p(BOLA, '#4fbb52', [x + r * 0.12, y + r * 0.22, z + r * 0.1], [r * 0.8, r * 0.48, r * 0.8]);
  }

  const TUFOS = {
    palmeiras(p) { SOR.ilhas.palmeira(p, 0.8, -0.8, 3.7, 1.1, 0); SOR.ilhas.palmeira(p, -1.2, 1, 4.9, 0.9, 0); feto(p, 1.5, 1.1); feto(p, -0.2, -2); flor(p, 1.9, -0.1, '#ff5a8f'); },
    arvore(p) {
      p('tronco', '#8a5a3a', [0, 3, 0], [0.6, 6, 0.6]);
      for (let i = 0; i < 5; i++) { const b = i * 1.26; p('cone', '#754a2e', [cos(b) * 0.55, 0.6, sin(b) * 0.55], [0.3, 1.7, 0.3], { rot: [sin(b) * 0.4, 0, -cos(b) * -0.4] }); }
      p('cilindro', '#8a5a3a', [1.5, 5, 0.2], [0.17, 3.6, 0.17], { rot: [0, 0, -1.25] });
      copa(p, -0.4, 6.8, 0, 2.5); copa(p, 1.2, 6.1, 1.6, 1.7); copa(p, 0.6, 6.2, -1.9, 1.8); copa(p, 3, 5.9, 0.2, 1.5);
      for (let i = 0; i < 6; i++) { const z = -2 + i * 0.8, c = 1.1 + (i % 3) * 0.6; p('cilindro', '#4f9a3d', [1.7 + 0.5 * sin(i * 3), 5.6 - c / 2, z], [0.035, c, 0.035]); p('bolinha', '#6fcf57', [1.7 + 0.5 * sin(i * 3), 5.6 - c, z], [0.09, 0.14, 0.09]); }
      feto(p, 1.1, 0.8, 1.2);
    },
    bananeira(p) {
      for (const [x, z, a] of [[0, 0, 2.1], [0.9, 1.3, 1.6]]) {
        p('tronco', '#a8c95a', [x, a / 2, z], [0.16, a, 0.16]);
        for (let i = 0; i < 8; i++) { const b = (i / 8) * PI * 2 + x, d = i % 2 ? 0.35 : 0.75; p(FOLHA, VERDES[i % 2], [x + cos(b) * 0.72, a + 0.5 - d * 0.5, z + sin(b) * 0.72], [0.92, 0.05, 0.27], { rot: [0, -b, 0.35 - d] }); }
        for (let i = 0; i < 6; i++) p(FOLHA, i % 2 ? '#ffd23f' : '#ffe37a', [x + 0.27 + 0.1 * cos(i * 2.1), a - 0.25 - floor(i / 3) * 0.2, z + 0.12 * sin(i * 2.1)], [0.06, 0.16, 0.06], { rot: [0, 0, 0.3] });
      }
      feto(p, 1.7, 0, 1.1); feto(p, -0.6, -1.2);
    },
    totem(p) {
      const caras = [['#c08a4e', '#ff5a5f'], ['#a9713c', '#2ec4b6'], ['#c99657', '#ffd23f']];
      caras.forEach(([madeira, tinta], i) => {
        const y = 0.75 + i * 1.35;
        p('cilindro', madeira, [0, y, 0], [0.55, 1.3, 0.55]);
        p('cilindro', tinta, [0, y + 0.6, 0], [0.6, 0.14, 0.6]);
        for (const l of [-1, 1]) {
          p('bolinha', '#ffffff', [0.46, y + 0.2, l * 0.22], [0.13, 0.17, 0.17]); p('bolinha', '#1d2238', [0.57, y + 0.18, l * 0.21], 0.075);
          p('caixa', tinta, [0.47, y + 0.42, l * 0.22], [0.14, 0.09, 0.3], { rot: [l * 0.35, 0, 0] });
          if (i === 1) p('caixa', tinta, [0, y + 0.1, l * 0.95], [0.12, 0.5, 0.95], { rot: [l * 0.5, 0, 0] });
        }
        p('bolinha', tinta, [0.58, y - 0.02, 0], [0.13, 0.13, 0.11]);
        p('caixa', '#6b2f2a', [0.5, y - 0.32, 0], [0.12, 0.22, 0.62]);
        for (let k = 0; k < 4; k++) p('caixa', '#ffffff', [0.56, y - 0.25, -0.21 + k * 0.14], [0.05, 0.1, 0.09]);
      });
      for (let i = 0; i < 5; i++) p('cone', ['#ff5a5f', '#ffd23f', '#2ec4b6'][i % 3], [0, 4.55, -0.44 + i * 0.22], [0.12, 0.9 - abs(i - 2) * 0.16, 0.12], { rot: [(i - 2) * 0.24, 0, 0] });
      feto(p, 0.9, 1.1); feto(p, 0.7, -1.2); flor(p, 1.3, 0.5, '#ff8fc8');
    },
    ruina(p) {
      for (let i = 0; i < 5; i++) p('caixa', i % 2 ? '#b3ac97' : '#c4bda6', [-1.4 - i * 0.35, 0.35 + i * 0.75, 0], [6 - i * 1.05, 0.78, 7 - i * 1.15]);
      p('caixa', '#a49d88', [-2.9, 4.6, 0], [1.7, 1.5, 2.1]); p('caixa', '#2b2f45', [-2.03, 4.4, 0], [0.1, 1.1, 0.9]); p('caixa', '#c4bda6', [-2.9, 5.5, 0], [2.2, 0.35, 2.6]);
      for (let i = 0; i < 9; i++) p('caixa', '#d6cfb8', [1.75 - i * 0.42, 0.2 + i * 0.44, 0], [0.5, 0.44, 1.5]);
      for (const [x, y, z, r] of [[1.2, 0.75, 2.2, 0.6], [0.3, 1.5, -1.9, 0.5], [-0.8, 3, 1.6, 0.55], [-2.9, 5.75, -0.7, 0.7]]) p('esfera', '#6fbf50', [x, y, z], [r, r * 0.35, r]);
      for (const l of [-1, 1]) { p('cilindro', '#c4bda6', [2.1, 0.9, l * 1.7], [0.26, 1.8, 0.26]); p('caixa', '#d6cfb8', [2.1, 1.85, l * 1.7], [0.7, 0.2, 0.7]); p('esfera', '#ffb03a', [2.1, 2.15, l * 1.7], [0.2, 0.32, 0.2], { luz: true }); }
    },
    rochas(p) { pedra(p, 0.4, 0.4, 0, 0.9); pedra(p, -0.8, 0.5, 1.1, 1.2, '#8b8f90'); pedra(p, 1.2, 0.15, 1.3, 0.5); feto(p, 1.3, -0.9); feto(p, 0.2, 2.1, 1.2); flor(p, 1.7, 0.5, '#ffb03a', 1.1); },
    flores(p) {
      flor(p, 0.7, 0, '#ff5a8f', 2.1, 0.75); flor(p, -0.2, 1.2, '#b48cff', 1.7, 0.8); flor(p, 1.1, 1.5, '#ff7a3d', 1.4); flor(p, 0.1, -1.3, '#ffffff', 1.5);
      feto(p, 1.4, -0.8, 1.2); feto(p, -0.6, 0.2, 1.4); feto(p, 0.5, 2.2);
    },
    cogumelos(p) {
      for (const [x, z, a, r, c] of [[0, 0, 1.6, 1, '#ff5a5f'], [1.1, 1, 0.8, 0.55, '#ff9f45'], [0.8, -1.1, 1, 0.65, '#ff5a5f']]) {
        p('tronco', '#fff3dc', [x, a / 2, z], [r * 0.3, a, r * 0.3]); p('meia', c, [x, a - 0.1, z], [r, r * 0.75, r]); p('cilindro', '#ffe3bd', [x, a - 0.1, z], [r * 0.97, 0.06, r * 0.97]);
        for (let i = 0; i < 6; i++) { const b = i * 1.05; p(FOLHA, '#ffffff', [x + cos(b) * r * 0.66, a - 0.1 + r * 0.53, z + sin(b) * r * 0.66], [r * 0.15, r * 0.1, r * 0.15]); }
      }
      feto(p, 1.7, -0.1); feto(p, -0.9, 1.2, 1.2);
    },
    mata(p) { // o fundo da selva: copas redondas umas atrás das outras
      for (const [x, y, z, r] of [[0, 2.4, -3.2, 2.7], [-1.4, 3.6, 0.2, 3.1], [0.4, 2.2, 3, 2.5], [-3.6, 5.2, -2, 3.2], [-3.4, 5, 2.8, 3]]) p('bolinha', um(['#2f8f4c', '#3a9f4e', '#48ad50', '#2a8558']), [x, y, z], [r, r * 0.86, r]);
    },
  };

  function macaco(p) { // pendurado por um braço: a origem é a mão
    const C = '#8a5a34', B = '#f0c79a';
    p('cilindro', '#4f9a3d', [0, 1.6, 0], [0.04, 3.4, 0.04]);
    p('cilindro', C, [0.05, -0.36, 0], [0.075, 0.8, 0.075], { rot: [0, 0, 0.14] });
    p('esfera', C, [0.02, -1.05, 0], [0.27, 0.34, 0.24]); p('esfera', B, [0.02, -1.07, 0.1], [0.19, 0.25, 0.17]);
    p('esfera', C, [0.12, -0.62, 0.06], 0.27); p('esfera', B, [0.12, -0.66, 0.17], [0.2, 0.17, 0.18]);
    for (const l of [-1, 1]) {
      p('esfera', C, [0.12 + l * 0.27, -0.6, 0.02], [0.1, 0.1, 0.05]); p('bolinha', '#1d2238', [0.12 + l * 0.08, -0.58, 0.32], [0.035, 0.05, 0.03]);
      p('cilindro', C, [0.02 + l * 0.18, -1.45, 0.06], [0.07, 0.5, 0.07], { rot: [-0.3, 0, l * 0.25] }); p('esfera', B, [0.02 + l * 0.24, -1.7, 0.16], [0.09, 0.06, 0.13]);
    }
    p('cilindro', C, [-0.3, -0.95, 0.08], [0.06, 0.55, 0.06], { rot: [0, 0, -0.9] });
    p('bolinha', '#c4553d', [0.12, -0.74, 0.34], [0.07, 0.03, 0.02]);
    p('aro', C, [-0.1, -1.35, -0.3], 0.2, { rot: [0, PI / 2, 0] });
  }

  /* ======================= Pontes e arcos ======================= */
  function ponte(p) {
    for (let i = 0; i < 25; i++) { const k = i / 24, x = -7.2 + 14.4 * k, y = 4.4 - 0.9 * sin(PI * k); p('caixa', i % 2 ? '#b67d3f' : '#c98f4e', [x, y, 0], [0.5, 0.1, 1.3]); }
    for (const z of [-0.6, 0.6]) {
      for (let i = 0; i < 12; i++) { const k = (i + 0.5) / 12, x = -7.2 + 14.4 * k, y = 5.3 - 0.9 * sin(PI * k), inc = -0.9 * PI * cos(PI * k) / 14.4; p('cilindro', '#e3c48b', [x, y, z], [0.05, 1.24, 0.05], { rot: [0, 0, PI / 2 + inc] }); if (i % 2) p('cilindro', '#e3c48b', [x, y - 0.45, z], [0.03, 0.9, 0.03]); }
      for (const l of [-1, 1]) { p('cilindro', '#8a5a34', [l * 7.2, 3.1, z], [0.16, 6.2, 0.16]); p('esfera', '#ff5a5f', [l * 7.2, 6.3, z], 0.22); }
    }
    for (let i = 0; i < 9; i++) p('cone', ['#ff5a5f', '#ffd23f', '#2ec4b6', '#ff8fc8'][i % 4], [-4.8 + i * 1.2, 3.2 - 0.9 * sin(PI * (0.17 + i * 0.083)) + 0.85, 0.68], [0.24, 0.5, 0.03], { rot: [PI, 0, 0] });
  }
  function portico(p, chegada) {
    for (const l of [-1, 1]) {
      for (let i = 0; i < 6; i++) p('cilindro', i % 2 ? '#8fc25a' : '#a9d56b', [l * 5.6, 0.5 + i, 0], [0.2, 1.02, 0.2]);
      for (let i = 0; i < 5; i++) p('aro', '#6f9f3f', [l * 5.6, 1 + i, 0], [0.21, 0.21, 0.4], { rot: [PI / 2, 0, 0] });
      feto(p, l * 5.9, 0.5, 1.3); flor(p, l * 5.4, 0.9, chegada ? '#ff5a8f' : '#ffd23f', 1.6);
      p('esfera', '#ffd23f', [l * 5.6, 6.2, 0], 0.34);
    }
    if (chegada) for (let i = 0; i < 22; i++) for (let j = 0; j < 3; j++) p('caixa', (i + j) % 2 ? '#1d2238' : '#ffffff', [-5.25 + i * 0.5, 4.75 + j * 0.42, 0], [0.5, 0.42, 0.12]);
    else {
      p('caixa', '#0d1430', [0, 5.2, 0], [11, 1.5, 0.1]); p('caixa', '#ff7a3d', [0, 5.2, 0.05], [10.7, 1.25, 0.1]);
      for (let i = 0; i < 4; i++) p('disco', '#0d1430', [-2.55 + i * 1.7, 5.2, 0.1], [0.52, 0.05, 0.52], { rot: [PI / 2, 0, 0] }); // (as luzes são postas em criar)
    }
  }

  /* ======================= O que se encontra no rio ======================= */
  const espuma = (p, r, z = r) => { p('disco', '#ffffff', [0, 0.02, 0], [r, 0.03, z]); p('disco', '#9fe9e6', [0, 0.01, 0], [r + 0.16, 0.03, z + 0.16]); };
  const olho = (p, x, y, z, r = 0.12) => { p('bolinha', '#ffffff', [x, y, z], r); p('bolinha', '#1d2238', [x, y + 0.02, z + r * 0.72], r * 0.52); };
  const OBSTACULOS = {
    /** Pedras com musgo. */
    pedra(p) { espuma(p, 1.02, 0.95); p(BOLA, '#8f9496', [0, 0.16, 0], [0.82, 0.72, 0.78]); p(BOLA, '#a7abab', [0.42, 0.12, 0.42], [0.42, 0.4, 0.4]); p(BOLA, '#7f8688', [-0.5, 0.05, 0.3], [0.4, 0.34, 0.4]); p(BOLA, '#76bf55', [-0.05, 0.5, -0.04], [0.62, 0.42, 0.58]); feto(p, -0.05, -0.1, 0.6); },
    /** Tronco caído: ocupa o rio desde a margem (a ponta está na origem e vai para +x). */
    tronco(p) {
      p('disco', '#9fe9e6', [2.6, 0.01, 0], [2.95, 0.03, 0.72]); p('disco', '#ffffff', [2.6, 0.02, 0], [2.8, 0.03, 0.56]);
      p('cilindro', '#8a5a34', [2.7, 0.22, 0], [0.4, 5.6, 0.4], { rot: [0, 0, PI / 2] });
      for (const [r, c] of [[0.41, '#e3b97a'], [0.3, '#c98f4e'], [0.18, '#e3b97a'], [0.08, '#c98f4e']]) p('cilindro', c, [-0.1 - (0.45 - r) * 0.04, 0.22, 0], [r, 0.04, r], { rot: [0, 0, PI / 2] });
      for (const [x, z] of [[1, 0.2], [2.3, -0.15], [3.6, 0.15]]) p(BOLA, '#6fbf50', [x, 0.5, z], [0.6, 0.18, 0.36]);
      p('cilindro', '#7a4d2c', [1.6, 0.75, 0], [0.11, 0.8, 0.11], { rot: [0, 0, 0.5] }); p('bolinha', '#58c653', [1.4, 1.15, 0], [0.25, 0.12, 0.2]);
      p(BOLA, '#ff5a5f', [2.9, 0.74, 0.1], [0.2, 0.13, 0.2]); p('cilindro', '#fff3dc', [2.9, 0.66, 0.1], [0.07, 0.16, 0.07]);
    },
    /** Jacaré a nadar (virado para +x). */
    jacare(p) {
      p('disco', '#9fe9e6', [0, 0.01, 0], [1.75, 0.03, 0.6]);
      p(BOLA, '#4fa64a', [-0.35, 0.08, 0], [0.95, 0.27, 0.42]); p(BOLA, '#5fbb55', [0.62, 0.15, 0], [0.42, 0.25, 0.34]);
      p('caixa', '#5fbb55', [1.2, 0.14, 0], [0.9, 0.16, 0.42]); p('caixa', '#c9e39a', [1.2, 0.03, 0], [0.86, 0.08, 0.38]);
      for (let i = 0; i < 5; i++) for (const l of [-1, 1]) p('cone', '#ffffff', [0.92 + i * 0.16, 0.07, l * 0.2], [0.035, 0.1, 0.035], { rot: [PI, 0, 0] });
      for (const l of [-1, 1]) { p(BOLA, '#5fbb55', [0.62, 0.36, l * 0.17], 0.14); p('bolinha', '#ffffff', [0.71, 0.4, l * 0.18], 0.1); p('bolinha', '#1d2238', [0.79, 0.41, l * 0.18], [0.04, 0.07, 0.04]); p('bolinha', '#3f8a3f', [1.6, 0.25, l * 0.11], 0.06); }
      for (let i = 0; i < 8; i++) p('cone', '#3f8a3f', [0.35 - i * 0.26, 0.36 - i * 0.03, 0], [0.09, 0.2, 0.12]);
      for (let i = 0; i < 4; i++) p(BOLA, '#4fa64a', [-1.15 - i * 0.24, 0.07, 0], [0.3, 0.17 - i * 0.03, 0.22 - i * 0.045]);
    },
    /** Hipopótamo: só a cabeça e as costas (virado para +z). */
    hipopotamo(p) {
      const C = '#a893c4', E = '#8d79ab';
      espuma(p, 1.02, 1.2);
      p(BOLA, E, [0, 0.1, -0.62], [0.72, 0.42, 0.72]); p(BOLA, C, [0, 0.36, 0], [0.56, 0.5, 0.52]); p(BOLA, C, [0, 0.24, 0.52], [0.6, 0.38, 0.44]);
      for (const l of [-1, 1]) { p(BOLA, C, [l * 0.3, 0.8, -0.02], 0.17); olho(p, l * 0.3, 0.85, 0.08, 0.13); p(BOLA, E, [l * 0.46, 0.8, -0.24], [0.12, 0.15, 0.07]); p('bolinha', '#6b5a8a', [l * 0.22, 0.5, 0.86], [0.09, 0.07, 0.06]); p('caixa', '#ffffff', [l * 0.2, 0.1, 0.94], [0.12, 0.14, 0.06]); p('bolinha', '#ff9fc4', [l * 0.42, 0.42, 0.8], [0.11, 0.07, 0.05]); }
    },
  };

  function banana() {
    const g = new THREE.Group(), p = SOR.pincel(g), arco = new THREE.TorusGeometry(0.26, 0.085, 8, 12, 2.1);
    p(arco, '#ffd23f', [0.02, 0.1, 0], 1, { rot: [0, 0, -PI * 0.83] });
    p('bolinha', '#7a5a24', [-0.23, 0.0, 0], [0.05, 0.05, 0.05]); p('bolinha', '#9fae3a', [0.19, -0.13, 0], [0.07, 0.07, 0.06]);
    SOR.fundir(g);
    arco.dispose();
    return g;
  }

  const sombreado = (geo, uniforms, fragmentShader) => meu(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader })));
  /** Remoinho: uma espiral de espuma. */
  function remoinho(tempo) {
    return sombreado(new THREE.PlaneGeometry(4, 4).rotateX(-PI / 2), { tempo }, `varying vec2 vP; uniform float tempo;
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x), px = fwidth(r);
        float e = sin(a * 3.0 + 11.0 * sqrt(r) + tempo * 5.0), linha = smoothstep(0.15, 0.45, e);
        vec3 c = mix(vec3(0.03, 0.36, 0.55), vec3(0.09, 0.62, 0.74), smoothstep(0.0, 0.9, r));
        c = mix(c, vec3(1.0), linha * smoothstep(0.1, 0.3, r));
        gl_FragColor = vec4(c, smoothstep(0.99, 0.99 - px * 2.0 - 0.06, r + 0.05 * e));
      }`);
  }
  /** Corrente rápida: setas a correr rio abaixo. */
  function corrente(tempo) {
    return sombreado(new THREE.PlaneGeometry(2.1, 5.4).rotateX(-PI / 2), { tempo }, `varying vec2 vP; uniform float tempo;
      void main() {
        vec2 q = abs(vP) - vec2(0.86, 0.94); float caixa = length(max(q * vec2(1.0, 2.6), 0.0)) - 0.12, px = fwidth(caixa);
        float s = fract(vP.y * 2.1 - abs(vP.x) * 0.62 - tempo * 1.9), seta = smoothstep(0.0, 0.05, s) * smoothstep(0.52, 0.47, s) * step(abs(vP.x), 0.72);
        vec3 c = mix(vec3(1.0, 0.55, 0.10), vec3(1.0, 0.93, 0.40), seta);
        c = mix(c, vec3(1.0), smoothstep(-0.075, -0.06, caixa));
        gl_FragColor = vec4(c, 0.93 * smoothstep(px, -px, caixa));
      }`);
  }

  /* ======================= Canoas ======================= */
  const L = 1.7;
  const larg = (u) => 0.52 * max(0, 1 - abs(u) ** 2.6) ** 0.7, borda = (u) => 0.36 + 0.34 * abs(u) ** 3.2, fundo = (u) => 0.46 * max(0, 1 - abs(u) ** 3) ** 0.6;
  function malhado(linhas, colunas, ponto) { // superfície ponto(i, j) → [x, y, z], com i e j de 0 a 1
    const pos = [], idx = [];
    for (let i = 0; i <= linhas; i++) for (let j = 0; j <= colunas; j++) {
      pos.push(...ponto(i / linhas, j / colunas));
      if (i && j) { const a = i * (colunas + 1) + j, b = a - colunas - 1; idx.push(b - 1, a - 1, a, b - 1, a, b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function canoa(cor, risca, proa) {
    const g = new THREE.Group(), p = SOR.pincel(g), geos = [];
    const com = (geo, c) => { geos.push(geo); p(geo, c, [0, 0, 0]); };
    const casco = (u, f, fora = 1) => [larg(u) * cos(f) * fora, borda(u) - fundo(u) * sin(f) * fora, u * L * (1 + (fora - 1) * 0.3)];
    com(malhado(30, 10, (i, j) => casco(i * 2 - 1, j * PI)), cor);
    // Dentes pintados dos dois lados
    for (let n = 0; n < 9; n++) for (const l of [0, 1]) {
      const a = -0.8 + n * 0.178, f = (k) => (l ? PI - k : k);
      com(malhado(4, 3, (i, j) => casco(a + 0.165 * (l ? 1 - i : i), f(0.1 + j * 0.62 * (1 - abs(i * 2 - 1))), 1.02)), risca);
    }
    com(malhado(24, 2, (i, j) => { const u = i * 1.9 - 0.95; return [larg(u) * 0.95 * (j * 2 - 1), borda(u) - 0.05, u * L]; }), '#b67d3f');
    const pontos = [];
    for (let i = 0; i <= 14; i++) pontos.push([larg(-1 + i / 7), borda(-1 + i / 7), (-1 + i / 7) * L]);
    for (let i = 13; i > 0; i--) pontos.push([-larg(-1 + i / 7), borda(-1 + i / 7), (-1 + i / 7) * L]);
    com(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos.map((q) => new THREE.Vector3(...q)), true), 60, 0.042, 6, true), '#ffffff');
    p('cilindro', '#4a2c1a', [0, 0.32, 0.12], [0.3, 0.03, 0.34]); p('aro', risca, [0, 0.33, 0.12], [0.31, 0.35, 0.3], { rot: [PI / 2, 0, 0] });
    for (const z of [-0.75, -1.05, 0.95]) p('caixa', '#8a5a34', [0, 0.35 + (abs(z) > 1 ? 0.03 : 0), z], [larg(z / L) * 1.9, 0.05, 0.13]);

    // Figura da proa e bandeirinha atrás
    const Y = 0.98, Z = -L - 0.02, cara = { pato: '#ffd23f', sapo: '#6fdc7c', tucano: '#23283f', gato: '#ff9f45' }[proa];
    p('cilindro', cara, [0, 0.76, Z + 0.06], [0.11, 0.42, 0.11], { rot: [0.25, 0, 0] }); p('esfera', cara, [0, Y, Z], [0.21, 0.2, 0.21]);
    for (const l of [-1, 1]) {
      if (proa === 'sapo') p('esfera', cara, [l * 0.12, Y + 0.17, Z - 0.02], 0.09);
      const y = proa === 'sapo' ? Y + 0.19 : Y + 0.05;
      p('bolinha', '#ffffff', [l * 0.12, y, Z - 0.13], 0.07); p('bolinha', '#1d2238', [l * 0.13, y, Z - 0.18], 0.038);
      if (proa === 'gato') p('cone', cara, [l * 0.12, Y + 0.22, Z], [0.075, 0.15, 0.06]);
    }
    if (proa === 'pato') p('esfera', '#ff8a3d', [0, Y - 0.05, Z - 0.22], [0.12, 0.045, 0.13]);
    if (proa === 'tucano') { p('esfera', '#ff8a3d', [0, Y - 0.02, Z - 0.3], [0.075, 0.09, 0.24]); p('esfera', '#ff5a5f', [0, Y - 0.05, Z - 0.5], [0.05, 0.055, 0.08]); p('esfera', '#ffffff', [0, Y - 0.12, Z - 0.09], [0.13, 0.1, 0.12]); }
    if (proa === 'sapo') p('esfera', '#ffe9a8', [0, Y - 0.09, Z - 0.1], [0.15, 0.08, 0.13]);
    if (proa === 'gato') p('bolinha', '#ff8fc8', [0, Y - 0.02, Z - 0.2], [0.035, 0.026, 0.03]);
    p('cilindro', '#ffffff', [0, 0.86, L - 0.08], [0.022, 0.44, 0.022]); p('cone', risca, [0, 0.98, L + 0.12], [0.1, 0.36, 0.02], { rot: [PI / 2, 0, 0] });
    SOR.fundir(g);
    for (const x of geos) x.dispose();
    return g;
  }

  function remo(cor) {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('cilindro', '#e3b97a', [0, 0, 0], [0.032, 1.9, 0.032], { rot: [0, 0, PI / 2] });
    for (const l of [-1, 1]) { p('esfera', cor, [l * 1.13, 0, 0], [0.29, 0.13, 0.035]); p('esfera', '#ffffff', [l * 1.29, 0, 0], [0.14, 0.1, 0.038]); p('cilindro', '#0d1430', [l * 0.83, 0, 0], [0.04, 0.07, 0.04], { rot: [0, 0, PI / 2] }); }
    return SOR.fundir(g);
  }

  /* ======================= Tudo junto ======================= */
  function criar({ metros, cascatas }) {
    const g = new THREE.Group(), P = percurso(cascatas), v = new THREE.Vector3(), tempo = { value: 0 };
    const filas = [];
    for (let s = -26; s < metros + 120; s += cascatas.some((c) => s > c - 1.2 && s < c + QUEDA.comp + 1) ? 0.5 : 2) filas.push(s);
    const abobada = ceu(), { m: rio, u } = agua(filas, P, cascatas);
    g.add(margem(filas, P, -1), margem(filas, P, 1), rio, abobada);
    u.tempo = tempo; rio.material.uniforms.tempo = tempo; abobada.material.uniforms.tempo = tempo;

    const moldes = Object.fromEntries(Object.entries(TUFOS).map(([nome, f]) => { const m = new THREE.Group(); f(SOR.pincel(m)); return [nome, SOR.fundir(m)]; }));
    const fixos = []; // { o, s }: só se veem os que estão perto
    /** Põe um objeto na margem (d = m do meio do rio, com sinal), virado para a água. */
    const plantar = (o, s, d, tam = 1, giro = 0) => {
      const chao = PERFIL.findIndex(([x]) => x >= abs(d)), [x0, y0] = PERFIL[chao - 1], [x1, y1] = PERFIL[chao];
      P.lugar(s, d, v);
      o.position.set(v.x, v.y + y0 + (y1 - y0) * (abs(d) - x0) / (x1 - x0) - 0.12, v.z);
      o.rotation.y = P.giro(s) + (d > 0 ? PI : 0) + giro;
      o.scale.setScalar(tam);
      o.updateMatrix(); o.matrixAutoUpdate = false;
      g.add(o);
      fixos.push({ o, s });
      return o;
    };
    const longeDaQueda = (s, m) => cascatas.every((c) => s < c - m || s > c + QUEDA.comp + m);
    for (const l of [-1, 1]) {
      let antes = '';
      for (let s = -14 + (l > 0 ? 3 : 0); s < metros + 95; s += entre(5.2, 7.4)) {
        let nome;
        do nome = longeDaQueda(s, 2) ? um(['palmeiras', 'palmeiras', 'arvore', 'bananeira', 'bananeira', 'totem', 'rochas', 'flores', 'cogumelos', 'arvore']) : 'rochas'; while (nome === antes && nome !== 'rochas');
        antes = nome;
        plantar(moldes[nome].clone(), s, l * (nome === 'arvore' ? entre(8.6, 10) : entre(7, 9.3)), entre(0.9, 1.25), (nome === 'totem' ? l * 0.9 : 0) + entre(-0.35, 0.35)); // (os totens olham para quem vem aí)
      }
      for (let s = -20; s < metros + 100; s += 7.5) plantar(moldes.mata.clone(), s, l * entre(14.5, 17.5), entre(0.95, 1.3), entre(-0.3, 0.3));
      for (const c of cascatas) for (const d of [-1.5, 0.8, 3]) plantar(moldes.rochas.clone(), c + d, l * entre(5.7, 6.3), entre(1.1, 1.5), entre(-1, 1)); // as cascatas passam entre rochas
    }
    [0.2, 0.62, 0.9].forEach((k, i) => plantar(moldes.ruina.clone(), metros * k, (i % 2 ? 1 : -1) * 12.5, 1.15)); // templos

    const arcos = [[PARTIDA, false], [metros, true]].map(([s, chegada]) => { const o = new THREE.Group(); portico(SOR.pincel(o), chegada); return [SOR.fundir(o), s]; });
    const pontes = [0.14, 0.45, 0.8].map((k) => { let s = metros * k; while (!longeDaQueda(s, 9)) s += 6; const o = new THREE.Group(); ponte(SOR.pincel(o)); return [SOR.fundir(o), s]; });
    for (const [o, s] of [...arcos, ...pontes]) { P.lugar(s, 0, o.position); o.rotation.y = P.giro(s); g.add(o); fixos.push({ o, s }); }

    const luzes = [0, 1, 2, 3].map((i) => { // semáforo da partida: três vermelhas e uma verde
      const m = meu(new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: '#39405e' })));
      m.position.set(-2.55 + i * 1.7, 5.2, 0.15);
      arcos[0][0].add(m);
      return m.material;
    });

    // Público nas duas margens, na partida e na chegada
    const lugares = [];
    for (const [de, ate] of [[-6, 20], [metros - 14, metros + 12]]) for (let s = de; s < ate; s += 1.3) for (const l of [-1, 1]) for (const f of [0, 1]) {
      const d = l * (6.35 + f * 0.95 + entre(-0.15, 0.15));
      P.lugar(s + f * 0.65, d, v);
      lugares.push({ x: v.x, y: v.y + 0.3 + f * 0.16, z: v.z, giro: P.giro(s) + (l > 0 ? -PI / 2 : PI / 2) });
    }
    const gente = SOR.publico(lugares);
    gente.malha.frustumCulled = false;
    g.add(gente.malha);

    // Macacos a baloiçar em lianas, peixes a saltar e araras
    const molde = new THREE.Group(); macaco(SOR.pincel(molde)); SOR.fundir(molde);
    const macacos = Array.from({ length: max(4, floor(metros / 70)) }, (_, i) => {
      const o = molde.clone(), s = 30 + i * 70, l = i % 2 ? 1 : -1;
      P.lugar(s, l * 4.7, o.position); o.position.y += 3.9; o.rotation.y = P.giro(s);
      g.add(o); fixos.push({ o, s });
      return o;
    });
    const mp = new THREE.Group(), pp = SOR.pincel(mp);
    pp('esfera', '#ff8a3d', [0, 0, 0], [0.14, 0.2, 0.36]); pp('cone', '#ffd23f', [0, 0, 0.44], [0.17, 0.26, 0.05], { rot: [-PI / 2, 0, 0] }); pp('cone', '#ffd23f', [0, 0.2, 0], [0.04, 0.2, 0.14]);
    for (const l of [-1, 1]) { pp('bolinha', '#ffffff', [l * 0.1, 0.05, -0.24], 0.055); pp('bolinha', '#1d2238', [l * 0.13, 0.05, -0.26], 0.03); }
    SOR.fundir(mp);
    const peixes = [0, 1, 2].map((i) => { const o = mp.clone(); o.visible = false; g.add(o); return { o, s: 0, x: 0, l: 1, t: -i * 1.3 }; });
    const asa = new THREE.BufferGeometry();
    asa.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, 0, 0, -0.3, 0.5, 0.18, 0.02, 0.5, 0.18, 0.05, 0.5, 0.18, -0.2, 1.05, 0.05, -0.25,
      0, 0, -0.3, 0, 0, 0.3, -0.5, 0.18, 0.02, -0.5, 0.18, -0.2, -0.5, 0.18, 0.05, -1.05, 0.05, -0.25, 0.08, 0, 0.3, -0.08, 0, 0.3, 0, 0.02, 0.95], 3));
    asa.computeVertexNormals();
    const araras = meu(new THREE.InstancedMesh(asa, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 10)), corA = new THREE.Color();
    for (let i = 0; i < 10; i++) araras.setColorAt(i, corA.set(['#ff4d55', '#2f8bff', '#ffc93d', '#2fc46b'][i % 4]));
    araras.frustumCulled = false;
    g.add(araras);
    const bandos = [{ s: 40, x: -6, y: 7 }, { s: 95, x: 7, y: 9 }];
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), esc = new THREE.Vector3();

    return {
      g, HORIZONTE, MARGEM, QUEDA, tempo, ...P, plantar,
      semaforo(n) { luzes.forEach((m, i) => m.color.set(n > i && (n < 4 || i === 3) ? (i === 3 ? '#7dff6b' : '#ff4d55') : '#39405e')); },
      festejar(k = 1) { gente.festejar(k); },
      onda() { gente.onda(); },
      animar(t, dt, s, canoas, batida) {
        const seg = dt / 1000;
        tempo.value = t;
        P.lugar(s, 0, abobada.position);
        for (const f of fixos) f.o.visible = f.s > s - PERTO && f.s < s + LONGE;
        canoas.forEach((c, i) => u.canoas.value[i].set(c.s, c.x, c.v));
        gente.malha.visible = s < 40 || s > metros - LONGE;
        if (gente.malha.visible) gente.animar(t, dt, batida);
        macacos.forEach((o, i) => { if (o.visible) o.rotation.z = 0.5 * sin(t * 1.7 + i * 2); });
        for (const f of peixes) {
          f.t += seg;
          if (f.t > 1) Object.assign(f, { t: -entre(0.8, 3), s: s + entre(9, 26), x: entre(-3.4, 3.4), l: random() < 0.5 ? -1 : 1 });
          f.o.visible = f.t > 0;
          if (!f.o.visible) continue;
          P.lugar(f.s, f.x + f.l * (f.t - 0.5) * 2.2, f.o.position);
          f.o.position.y += 4.4 * f.t * (1 - f.t) - 0.15;
          f.o.rotation.set((f.t - 0.5) * 2.3, P.giro(f.s) - f.l * PI / 2, 0, 'YXZ');
        }
        bandos.forEach((b, n) => {
          b.s += 5.5 * seg;
          if (b.s < s - 8) Object.assign(b, { s: s + entre(60, 100), x: (random() < 0.5 ? -1 : 1) * entre(3, 9), y: entre(5.5, 9) });
          for (let i = 0; i < 5; i++) {
            const k = floor((i + 1) / 2) * (i % 2 ? 1 : -1);
            P.lugar(b.s - abs(k) * 1.4, b.x + k * 1.5, v); v.y += b.y + 0.3 * sin(t * 2 + i);
            araras.setMatrixAt(n * 5 + i, mat.compose(v, q.setFromEuler(e.set(0, P.giro(b.s), 0)), esc.set(0.9, 0.9 * (0.4 + 1.6 * sin(t * 10 + i * 1.7 + n)), 0.9)));
          }
        });
        araras.instanceMatrix.needsUpdate = true;
      },
      libertar() { SOR.libertar(g); for (const m of [...Object.values(moldes), molde, mp]) SOR.libertar(m); },
    };
  }

  /** Monta um dos OBSTACULOS (ou outro desenho feito com o pincel) numa só malha. */
  function modelo(nome) { const m = new THREE.Group(); OBSTACULOS[nome](SOR.pincel(m)); return SOR.fundir(m); }

  return { criar, canoa, remo, modelo, banana, remoinho, corrente, OBSTACULOS, TUFOS, HORIZONTE, MARGEM };
})();
