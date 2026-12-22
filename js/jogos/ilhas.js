/*
 * ilhas.js — O cenário do "Voo das Argolas": um mar cheio de ilhas, visto de um avião de cartão.
 *
 * O voo é sempre em frente (−z). As ilhas, os balões e as nuvens que ficam para trás voltam a
 * aparecer lá à frente, noutro sítio, por isso o mar nunca acaba e o número de objetos é sempre o
 * mesmo. O céu e o mar são pintados por shaders e andam com a câmara.
 *
 *   const ilhas = SOR.ilhas.criar();      cena.add(ilhas.g);
 *   ilhas.comecar();                      espalha tudo à volta da partida (z = 0)
 *   ilhas.animar(t, dt, x, y, z, vel);    posição do avião e velocidade (m/s)
 *   ilhas.porMeta(z);                     onde fica o arco da chegada
 *   ilhas.libertar();
 *   SOR.ilhas.ceu()                       só o céu com as nuvens (também no estádio)
 *   SOR.ilhas.mar()                       só o mar { m, u }: u.ilhas = [x, z, raio] de onde há costa (também na praia)
 */
SOR.ilhas = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, abs, PI, floor, max, min, random } = Math;
  const HORIZONTE = '#dff4ff';
  const N_ILHAS = 16, PASSO = 13;          // ilhas ao mesmo tempo e distância entre elas (m)
  const N_NUVENS = 26, BOLAS = 5, LONGE = 210;
  const entre = (a, b) => a + (b - a) * random();

  /* ======================= Céu ======================= */
  function ceu() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tempo: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vDir; uniform float tempo;
        // Banco de nuvens de banda desenhada: arcos encostados uns aos outros ao longo do horizonte
        float monte(float a, float n, float alto) { float u = fract(a * n) - 0.5; return alto * sqrt(max(0.0, 1.0 - 4.0 * u * u)); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y, a = atan(d.x, -d.z) / 6.2832;
          vec3 c = mix(vec3(0.875, 0.957, 1.0), vec3(0.47, 0.84, 1.0), smoothstep(0.0, 0.16, h));
          c = mix(c, vec3(0.15, 0.56, 0.95), smoothstep(0.12, 0.62, h));

          vec3 sol = normalize(vec3(-0.42, 0.36, -1.0));
          float s = distance(d, sol);
          vec3 lado = normalize(cross(sol, vec3(0.0, 1.0, 0.0))), cima = cross(lado, sol);
          float ang = atan(dot(d, cima), dot(d, lado)), raio = sin(ang * 12.0 + tempo * 0.12);
          raio = smoothstep(-0.4, 0.4, raio / max(fwidth(raio), 0.0001));
          c = mix(c, vec3(1.0, 0.98, 0.85), 0.30 * raio * smoothstep(0.62, 0.10, s));
          c = mix(c, vec3(1.0, 0.97, 0.80), 0.55 * smoothstep(0.32, 0.08, s));
          c = mix(c, vec3(1.0, 0.95, 0.62), smoothstep(0.094, 0.090, s));
          c = mix(c, vec3(1.0), smoothstep(0.078, 0.074, s));

          float px = fwidth(h) + 0.0005, v = tempo * 0.0006;
          float longe = 0.035 + monte(a + v, 13.0, 0.055) + 0.6 * monte(a + v + 0.03, 31.0, 0.045);
          c = mix(c, vec3(0.80, 0.93, 1.0), smoothstep(px, -px, h - longe));
          float perto = 0.004 + monte(a - v * 2.0 + 0.2, 9.0, 0.050) + 0.7 * monte(a - v * 2.0, 23.0, 0.040);
          c = mix(c, mix(vec3(0.875, 0.957, 1.0), vec3(1.0), smoothstep(0.0, 0.05, h)), smoothstep(px, -px, h - perto));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    m.geometry.userData.propria = m.material.userData.proprio = true;
    m.frustumCulled = false;
    m.renderOrder = 1500; // só pinta o que ficou livre
    return m;
  }

  /* ======================= Mar ======================= */
  function mar() {
    const u = { tempo: { value: 0 }, olho: { value: new THREE.Vector3() }, sombra: { value: new THREE.Vector3() },
      ilhas: { value: Array.from({ length: N_ILHAS }, () => new THREE.Vector3(0, 0, -999)) } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(460, 460).rotateX(-PI / 2), new THREE.ShaderMaterial({
      uniforms: u, fog: false,
      vertexShader: 'varying vec2 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `
        varying vec2 vP; uniform float tempo; uniform vec3 olho, sombra; uniform vec3 ilhas[${N_ILHAS}];
        void main() {
          vec2 p = vP;
          float longe = distance(p, olho.xz), t = tempo;
          float costa = 99.0;
          for (int i = 0; i < ${N_ILHAS}; i++) costa = min(costa, distance(p, ilhas[i].xy) - ilhas[i].z);
          costa += 0.35 * sin(atan(p.x, p.y) * 3.0 + p.x * 1.3) * sin(p.y * 1.7);

          // Manchas largas, água clara ao pé das ilhas
          float mancha = sin(p.x * 0.10 + sin(p.y * 0.07 + t * 0.10) * 1.6) * sin(p.y * 0.09 - t * 0.06);
          vec3 c = mix(vec3(0.05, 0.60, 0.88), vec3(0.07, 0.68, 0.92), smoothstep(-0.2, 0.2, mancha));
          c = mix(vec3(0.27, 0.87, 0.90), c, smoothstep(1.2, 3.6, costa));

          // Riscos brancos das ondas e espuma a ir e vir na areia
          float o = sin(p.x * 0.95 + sin(p.y * 0.50 + t * 0.9) * 1.5) * sin(p.y * 1.10 + sin(p.x * 0.42 - t * 0.7) * 1.4);
          float nitido = fwidth(o) + 0.02;
          c = mix(c, vec3(0.80, 0.97, 1.0), 0.75 * smoothstep(0.90 - nitido, 0.90 + nitido, o) * smoothstep(75.0, 20.0, longe));
          float onda = costa - 0.55 - 0.35 * sin(t * 1.5 + p.x * 0.4);
          c = mix(c, vec3(1.0), smoothstep(0.30, 0.22, abs(onda)) * 0.85);
          c = mix(c, vec3(1.0), smoothstep(0.35, 0.25, costa) * 0.9);

          c *= 1.0 - 0.26 * smoothstep(1.0, 0.72, length((p - sombra.xy) * vec2(1.0, 1.25)) / sombra.z); // sombra do avião
          c = mix(c, vec3(0.875, 0.957, 1.0), smoothstep(45.0, 165.0, longe));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    m.geometry.userData.propria = m.material.userData.proprio = true;
    m.frustumCulled = false;
    m.renderOrder = 1400;
    return { m, u };
  }

  /* ======================= Ilhas ======================= */
  const base = (p, r, areia = '#ffe3a3', relva = '#7ed957') => {
    p('tronco', areia, [0, 0.05, 0], [r, 0.7, r]);
    p('tronco', relva, [0, 0.62, 0], [r * 0.76, 0.6, r * 0.76]);
    p('meia', relva, [0, 0.9, 0], [r * 0.547, r * 0.13, r * 0.547]);
  };
  function palmeira(p, x, z, alto = 2.6, tomba = 0.5, y = 0.9) {
    const n = 5, a = random() * PI * 2;
    let px = x, pz = z;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), e = tomba * k * k;
      px = x + cos(a) * e; pz = z + sin(a) * e;
      p('tronco', i % 2 ? '#a9713c' : '#c08a4e', [px, y + (alto / n) * (i + 0.5), pz], [0.17 - 0.05 * k, alto / n + 0.04, 0.17 - 0.05 * k]);
    }
    for (let i = 0; i < 7; i++) {
      const b = (i / 7) * PI * 2 + a, c = 0.62;
      p('bolinha', i % 2 ? '#38a84f' : '#55c95f', [px + cos(b) * c, y + alto - 0.06, pz + sin(b) * c], [0.78, 0.07, 0.24], { rot: [0, -b, -0.42] });
    }
    for (const b of [0.6, 2.8]) p('bolinha', '#7a4a24', [px + cos(b) * 0.16, y + alto - 0.12, pz + sin(b) * 0.16], 0.12);
  }
  function casa(p, x, z, giro, parede, telhado, tam = 1, y = 0.98) {
    const c = cos(giro), s = sin(giro), em = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    const caixa = (cor, dx, dy, dz, l, a, f, luz) => { const [X, Z] = em(dx * tam, dz * tam); p('caixa', cor, [X, y + dy * tam, Z], [l * tam, a * tam, f * tam], { rot: [0, giro, 0], luz }); };
    caixa(parede, 0, 0.45, 0, 1.1, 1, 1);
    const [X, Z] = em(0, 0);
    p('prisma', telhado, [X, y + 1.16 * tam, Z], [0.8 * tam, 0.62 * tam, 1.2 * tam], { rot: [0, giro, 0] });
    caixa('#7a4a24', 0, 0.3, 0.51, 0.26, 0.6, 0.04);
    for (const l of [-1, 1]) caixa('#fff6c4', l * 0.34, 0.55, 0.51, 0.2, 0.24, 0.04, true);
    caixa('#ffffff', 0.3, 1.45, -0.2, 0.16, 0.44, 0.16);
  }
  const pedra = (p, x, y, z, r, cor = '#9aa6b8') => p('bolinha', cor, [x, y, z], [r, r * 0.8, r * 0.9], { rot: [x, z, 0.3] });

  const TIPOS = {
    praia: { r: 3.4, fazer(p) {
      base(p, 3.4);
      palmeira(p, -0.7, -0.4, 3.2, 0.9); palmeira(p, 0.9, 0.3, 2.4, -0.7);
      p('cilindro', '#ffffff', [2.2, 1.1, 1.1], [0.035, 1.5, 0.035]);
      p('cone', '#ff5a5f', [2.2, 1.85, 1.1], [0.95, 0.42, 0.95]); p('cone', '#ffffff', [2.2, 1.98, 1.1], [0.5, 0.24, 0.5]);
      p('caixa', '#4cc9f0', [1.7, 0.47, 1.7], [0.5, 0.05, 1.1], { rot: [0, 0.7, 0] });
      p('caixa', '#a5642f', [-1.7, 0.9, 1.2], [0.7, 0.4, 0.45], { rot: [0, 0.5, 0] });          // arca do tesouro
      p('caixa', '#ffd23f', [-1.7, 1.13, 1.2], [0.62, 0.08, 0.38], { rot: [0, 0.5, 0], luz: true });
      p('caixa', '#7a4a24', [-1.78, 1.32, 1.05], [0.72, 0.4, 0.1], { rot: [-0.5, 0.5, 0] });
    } },
    farol: { r: 3, fazer(p) {
      base(p, 3);
      for (const [x, y, z, r] of [[-1.9, 0.5, 1.2, 0.7], [2, 0.5, 0.9, 0.6], [1.2, 0.4, 2, 0.5], [-2, 0.4, -1, 0.6]]) pedra(p, x, y, z, r);
      for (let i = 0; i < 6; i++) p('cilindro', i % 2 ? '#ffffff' : '#ff4d5a', [0, 1.35 + i * 0.72, 0], [0.86 - i * 0.075, 0.73, 0.86 - i * 0.075]);
      p('disco', '#2b2d42', [0, 5.42, 0], [0.78, 0.1, 0.78]);
      p('cilindro', '#fff3a0', [0, 5.78, 0], [0.34, 0.62, 0.34], { luz: true });
      p('cone', '#ff4d5a', [0, 6.4, 0], [0.62, 0.62, 0.62]);
      casa(p, 1.35, -0.3, 0.5, '#ffffff', '#ff8c2e', 0.85);
    } },
    aldeia: { r: 4.2, fazer(p) {
      base(p, 4.2);
      casa(p, -1.6, 0.4, 0.5, '#fff1d6', '#ff5a5f', 1.15); casa(p, 0.2, -1.2, -0.1, '#cfeeff', '#3a5bd9', 1.3, 1.1); casa(p, 1.8, 0.6, -0.6, '#ffe0ec', '#7b3fe4', 1.05);
      for (const [x, z] of [[-0.3, 1.5], [2.6, -0.9], [-2.6, -0.8]]) { p('cilindro', '#8a5a34', [x, 1.2, z], [0.1, 0.7, 0.1]); p('esfera', '#3fae53', [x, 1.95, z], [0.62, 0.7, 0.62]); }
      for (let i = 0; i < 4; i++) p('caixa', '#b9803f', [0.3, 0.34, 3.4 + i * 0.5], [0.95, 0.08, 0.42]);
    } },
    vulcao: { r: 4.4, fazer(p) {
      base(p, 4.4, '#8f7a6a', '#6cc04a');
      p('tronco', '#7a5546', [0, 2, 0], [2.9, 2.6, 2.9]); p('tronco', '#694638', [0, 4, 0], [2.05, 1.7, 2.05]);
      p('disco', '#ff7a1a', [0, 4.86, 0], [1.3, 0.1, 1.3], { luz: true });
      p('disco', '#ffd23f', [0, 4.9, 0], [0.8, 0.1, 0.8], { luz: true });
      for (const [a, d] of [[0.4, 1], [2.3, 0.7], [4.2, 0.9]]) p('caixa', '#ff7a1a', [cos(a) * 1.78, 4.1, sin(a) * 1.78], [0.3 * d, 1.75, 0.42 * d], { rot: [0, -a, 0.33], luz: true });
      for (const [x, y, z, r] of [[0.2, 5.8, 0, 0.7], [0.8, 6.7, 0.2, 0.95], [0.3, 7.8, 0, 1.2]]) p('esfera', '#f3ecea', [x, y, z], r);
      palmeira(p, 3, 1.4, 1.9, 0.5, 0.4); palmeira(p, -2.9, 1.6, 2.2, -0.6, 0.4);
    } },
    castelo: { r: 3.8, fazer(p) {
      base(p, 3.8);
      p('caixa', '#e9edf5', [0, 1.7, 0], [2.6, 1.5, 2.2]);
      for (let i = -2; i <= 2; i++) p('caixa', '#e9edf5', [i * 0.58, 2.6, 1.02], [0.32, 0.34, 0.2]);
      for (const [x, z] of [[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.1], [1.4, 1.1]]) {
        p('cilindro', '#ffffff', [x, 2, z], [0.5, 2.6, 0.5]); p('cone', '#ff5fa8', [x, 3.75, z], [0.66, 1, 0.66]);
      }
      p('cilindro', '#ffffff', [0, 3.2, -0.2], [0.72, 3, 0.72]); p('cone', '#7b3fe4', [0, 5.4, -0.2], [0.94, 1.5, 0.94]);
      p('caixa', '#ffd23f', [0.3, 6.35, -0.2], [0.6, 0.32, 0.04]); p('cilindro', '#ffffff', [0, 6.2, -0.2], [0.03, 0.9, 0.03]);
      p('caixa', '#7a4a24', [0, 1.4, 1.11], [0.7, 0.95, 0.06]); p('cilindro', '#7a4a24', [0, 1.87, 1.11], [0.35, 0.06, 0.35], { rot: [PI / 2, 0, 0] });
    } },
    gelo: { r: 3.8, fazer(p) {
      p('tronco', '#bfe6ff', [0, 0.05, 0], [3.8, 0.8, 3.8]); p('tronco', '#ffffff', [0, 0.6, 0], [3.1, 0.5, 3.1]);
      p('meia', '#eef9ff', [-0.6, 0.82, -0.3], [1.3, 1.15, 1.3]); p('cilindro', '#d5eefc', [-0.6, 1.02, 1.0], [0.5, 0.7, 0.5], { rot: [PI / 2, 0, 0] });
      p('cilindro', '#27506e', [-0.6, 1.0, 1.36], [0.34, 0.02, 0.34], { rot: [PI / 2, 0, 0] });
      for (const [x, z, h] of [[1.7, -0.8, 1], [2.1, 0.5, 0.75], [-2.3, -1.2, 0.9]]) {
        p('cilindro', '#7a4a24', [x, 1, z], [0.12, 0.5, 0.12]);
        for (let i = 0; i < 3; i++) p('cone', i === 2 ? '#ffffff' : '#2f9e73', [x, 1.5 + i * 0.52 * h, z], [(0.78 - i * 0.2) * h, 0.8 * h, (0.78 - i * 0.2) * h]);
      }
      for (const [x, z] of [[0.75, 1.5], [1.35, 1.9]]) { // pinguins
        p('esfera', '#262a3f', [x, 1.2, z], [0.27, 0.38, 0.25]); p('bolinha', '#ffffff', [x, 1.15, z + 0.1], [0.2, 0.29, 0.18]);
        p('esfera', '#262a3f', [x, 1.62, z], 0.2); p('cone', '#ff9f1c', [x, 1.6, z + 0.24], [0.07, 0.16, 0.07], { rot: [PI / 2, 0, 0] });
        for (const l of [-1, 1]) p('bolinha', '#ffffff', [x + l * 0.08, 1.68, z + 0.16], 0.05);
      }
    } },
    arco: { r: 3.6, fazer(p) {
      for (const l of [-1, 1]) {
        p('tronco', '#c58a5a', [l * 2.2, 1.4, 0], [1.25, 3.6, 1.15]); p('esfera', '#b97a4a', [l * 2.35, 0.3, 0.2], [1.5, 0.7, 1.4]);
        p('esfera', '#7ed957', [l * 2.1, 4.35, 0], [1.05, 0.42, 1]);
      }
      p('caixa', '#c58a5a', [0, 3.7, 0], [3.8, 0.9, 1.5]); p('esfera', '#7ed957', [0, 4.2, 0], [2.3, 0.36, 0.95]);
      for (const x of [-1.2, 0.3, 1.5]) p('bolinha', '#55c95f', [x, 3.4, 0.78], [0.14, 0.62, 0.1]);
    } },
    barco: { r: 1.7, boia: true, fazer(p) {
      p('caixa', '#a5642f', [0, 0.45, 0], [1.5, 0.9, 3.4]); p('caixa', '#8a4f22', [0, 0.95, -1.45], [1.6, 0.7, 0.9]); p('cunha', '#a5642f', [0, 0.45, 2.1], [1, 0.9, 1.5], { rot: [0, -PI / 2, 0] });
      p('caixa', '#ffd23f', [0, 0.78, 0], [1.56, 0.1, 3.42]);
      for (const [z, h] of [[0.7, 3.4], [-0.8, 4.1]]) {
        p('cilindro', '#7a4a24', [0, 0.8 + h / 2, z], [0.07, h, 0.07]);
        for (let i = 0; i < 4; i++) p('caixa', i % 2 ? '#ff5a5f' : '#ffffff', [0, 1.75 + i * h * 0.16, z + 0.12], [2.3 - i * 0.22, h * 0.162, 0.08]);
      }
      p('caixa', '#262a3f', [0.32, 5.1, -0.8], [0.62, 0.38, 0.04]); p('bolinha', '#ffffff', [0.32, 5.12, -0.77], [0.1, 0.1, 0.03]);
    } },
    baleia: { r: 1.9, boia: true, fazer(p) {
      p('esfera', '#3f7fd6', [0, 0.35, 0], [1.35, 1.05, 2.1]); p('esfera', '#eaf5ff', [0, 0.05, 0.25], [1.2, 0.8, 1.9]);
      p('esfera', '#3f7fd6', [0, 0.75, -2.2], [0.5, 0.42, 0.9], { rot: [0.5, 0, 0] });
      for (const l of [-1, 1]) {
        p('esfera', '#3f7fd6', [l * 0.55, 1.35, -2.85], [0.62, 0.12, 0.34], { rot: [0.4, l * 0.5, l * 0.3] });
        p('bolinha', '#ffffff', [l * 1.05, 0.7, 1.05], 0.17); p('bolinha', '#1d2238', [l * 1.13, 0.71, 1.15], 0.1);
      }
      for (const [x, y, r] of [[0, 1.75, 0.13], [0, 2.2, 0.15], [-0.28, 2.6, 0.2], [0.28, 2.6, 0.2], [0, 2.72, 0.22]]) p('bolinha', '#d8f4ff', [x, y, 0.2], [r, r * 1.5, r], { luz: true });
    } },
  };

  function ilha(tipo) {
    const g = new THREE.Group();
    TIPOS[tipo].fazer(SOR.pincel(g));
    SOR.fundir(g);
    g.userData = { tipo, r: TIPOS[tipo].r, boia: !!TIPOS[tipo].boia };
    return g;
  }

  /* ======================= Pista e chegada ======================= */
  function pista() {
    const g = new THREE.Group(), p = SOR.pincel(g), Y = 1.72;
    for (let i = 0; i < 16; i++) p('caixa', i % 2 ? '#c98f4e' : '#b67d3f', [0, Y, 4.6 - i * 0.6], [3.4, 0.14, 0.56]);
    for (let i = 0; i < 6; i++) p('caixa', '#ffffff', [0, Y + 0.076, 3.6 - i * 1.4], [0.16, 0.01, 0.7]);
    for (const l of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        p('cilindro', '#8a5a34', [l * 1.5, 0.7, 4.2 - i * 2.8], [0.14, 2.6, 0.14]);
        p('cone', '#ff7a1a', [l * 1.42, Y + 0.32, 3 - i * 2.2], [0.17, 0.5, 0.17]); p('cilindro', '#ffffff', [l * 1.42, Y + 0.3, 3 - i * 2.2], [0.115, 0.09, 0.115]);
      }
      p('cilindro', '#ffffff', [l * 1.75, Y + 1.5, -4.4], [0.05, 3, 0.05]);
    }
    for (let i = 0; i < 4; i++) p('cone', i % 2 ? '#ffffff' : '#ff5a5f', [2.05 + i * 0.34, Y + 2.85, -4.4], [0.3 - i * 0.05, 0.36, 0.3 - i * 0.05], { rot: [0, 0, PI / 2] }); // manga de vento
    return SOR.fundir(g);
  }

  function meta() {
    const g = new THREE.Group(), p = SOR.pincel(g), R = 4.6, CORES = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#6fdc7c', '#ff8fc8', '#b48cff'];
    for (let i = 0; i <= 26; i++) {
      const a = -0.35 + (i / 26) * (PI + 0.7);
      p('esfera', CORES[i % 6], [cos(a) * R, sin(a) * R, i % 2 ? 0.22 : -0.22], [0.5, 0.56, 0.5]);
    }
    for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) p('caixa', (i + j) % 2 ? '#1d2238' : '#ffffff', [-2.93 + i * 0.45, 3.5 + j * 0.45, 0.1], [0.45, 0.45, 0.06]);
    return SOR.fundir(g);
  }

  /* ======================= Tudo junto ======================= */
  function criar() {
    const g = new THREE.Group(), abobada = ceu(), { m: agua, u } = mar(), partida = pista(), chegada = meta();
    const tipos = Object.keys(TIPOS);
    const ilhas = Array.from({ length: N_ILHAS }, (_, i) => {
      const o = i < tipos.length ? ilha(tipos[i]) : null;
      return o || ilha(tipos[floor(random() * tipos.length)]);
    }).sort(() => random() - 0.5);
    const baloes = [['#ff5a5f', '#ffd23f'], ['#4cc9f0', '#ffffff'], ['#b48cff', '#ffe066'], ['#6fdc7c', '#ffffff']].map(([a, b]) => SOR.feira.balao(a, b));

    const nuvens = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshToonMaterial({ color: '#ffffff', emissive: '#a9c8e6', emissiveIntensity: 0.55 }), N_NUVENS * BOLAS);
    nuvens.geometry.userData.propria = nuvens.material.userData.proprio = true;
    nuvens.frustumCulled = false;
    const ceuNuvens = Array.from({ length: N_NUVENS }, () => ({ z: 0 }));

    // Gaivotas: duas asas a bater; cada bando voa um pouco mais devagar do que o avião
    const asa = new THREE.BufferGeometry();
    asa.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.16, 0.42, 0.16, 0.02, 0.42, 0.16, 0.02, 0.42, 0.16, -0.16, 0.95, 0.04, -0.2,
      0, 0, -0.16, 0, 0, 0.16, -0.42, 0.16, 0.02, -0.42, 0.16, -0.16, -0.42, 0.16, 0.02, -0.95, 0.04, -0.2], 3));
    asa.computeVertexNormals();
    const gaivotas = new THREE.InstancedMesh(asa, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), 12);
    gaivotas.geometry.userData.propria = gaivotas.material.userData.proprio = true;
    gaivotas.frustumCulled = false;
    const bandos = [{ x: -7, y: 6, z: -40 }, { x: 8, y: 8, z: -95 }];

    // Riscos do vento
    const vento = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.022, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), 26);
    vento.geometry.userData.propria = vento.material.userData.proprio = true;
    vento.frustumCulled = false;
    const riscos = Array.from({ length: 26 }, () => ({ x: entre(-9, 9), y: entre(-3.4, 5), z: entre(-45, 5) }));

    g.add(abobada, agua, partida, chegada, nuvens, gaivotas, vento, ...ilhas, ...baloes);
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), esc = new THREE.Vector3();
    let ladoIlha = 1;

    function porIlha(o, z) {
      ladoIlha *= -1;
      const { r, boia } = o.userData, tam = entre(0.95, 1.35), perto = r * tam + 7.5;
      o.position.set(ladoIlha * (perto + 13 * random() ** 1.4), 0, z + entre(-3, 3));
      o.rotation.y = boia ? entre(-0.6, 0.6) + (random() < 0.5 ? PI : 0) : entre(-0.7, 0.7);
      o.scale.setScalar(tam);
    }
    function porNuvem(n, z) {
      const c = ceuNuvens[n], lado = random() < 0.5 ? -1 : 1, tam = entre(0.8, 1.9);
      c.z = z;
      const x = lado * entre(9, 46), y = entre(5, 19);
      for (let i = 0; i < BOLAS; i++) {
        const k = i - (BOLAS - 1) / 2;
        nuvens.setMatrixAt(n * BOLAS + i, mat.compose(v.set(x + k * tam * 1.05, y + (i % 2 ? 0.45 : 0) * tam, z + entre(-0.4, 0.4) * tam), q.identity(), esc.set(1.25, 0.95 - abs(k) * 0.17, 1).multiplyScalar(tam)));
      }
      nuvens.instanceMatrix.needsUpdate = true;
    }

    return {
      g, HORIZONTE,
      comecar() {
        ilhas.forEach((o, i) => porIlha(o, -8 - i * PASSO));
        ceuNuvens.forEach((_, n) => porNuvem(n, 10 - (n / N_NUVENS) * LONGE));
        baloes.forEach((b, i) => b.position.set((i % 2 ? 1 : -1) * entre(11, 20), entre(7, 12), -30 - i * 50));
        chegada.visible = false;
      },
      porMeta(z) { chegada.position.set(0, 3.6, z); chegada.visible = true; },
      animar(t, dt, x, y, z, vel) {
        abobada.position.set(0, 0, z);
        abobada.material.uniforms.tempo.value = u.tempo.value = t;
        agua.position.set(0, 0, z);
        u.olho.value.set(x, y, z + 4);
        u.sombra.value.set(x, z, 0.8 + y * 0.07);
        partida.visible = z > -30;
        ilhas.forEach((o, i) => {
          if (o.position.z > z + 16) porIlha(o, o.position.z - N_ILHAS * PASSO);
          if (o.userData.boia) { o.position.y = 0.12 * sin(t * 1.3 + i); o.rotation.z = 0.05 * sin(t * 1.1 + i * 2); o.rotation.x = 0.04 * sin(t * 0.9 + i); }
          u.ilhas.value[i].set(o.position.x, o.position.z, o.userData.r * o.scale.x);
        });
        ceuNuvens.forEach((c, n) => { if (c.z > z + 14) porNuvem(n, c.z - LONGE); });
        baloes.forEach((b, i) => {
          if (b.position.z > z + 14) b.position.set((i % 2 ? 1 : -1) * entre(11, 20), entre(7, 12), b.position.z - 200);
          b.position.y += sin(t * 0.6 + i * 2) * dt * 0.0003;
          b.rotation.y = t * 0.1 + i;
        });
        const s = dt / 1000;
        bandos.forEach((b, n) => {
          b.z -= max(2, vel * 0.55) * s;
          if (b.z > z + 10) Object.assign(b, { x: (random() < 0.5 ? -1 : 1) * entre(5, 11), y: entre(4, 9), z: z - entre(70, 130) });
          for (let i = 0; i < 6; i++) {
            const k = floor((i + 1) / 2) * (i % 2 ? 1 : -1);
            gaivotas.setMatrixAt(n * 6 + i, mat.compose(v.set(b.x + k * 1.2, b.y + 0.25 * sin(t * 2 + i), b.z + abs(k) * 0.9), q.identity(), esc.set(0.8, 0.8 * (0.4 + 1.5 * sin(t * 9 + i * 1.7 + n)), 0.8)));
          }
        });
        gaivotas.instanceMatrix.needsUpdate = true;
        const comprido = min(3.2, vel * 0.26);
        vento.visible = vel > 2;
        riscos.forEach((r, i) => {
          r.z += vel * 1.25 * s;
          if (r.z > 5) Object.assign(r, { x: entre(-9, 9), y: entre(-3.4, 5), z: r.z - 50 });
          vento.setMatrixAt(i, mat.compose(v.set(x * 0.8 + r.x + (r.x < 0 ? -1.6 : 1.6), max(0.4, y + r.y), z + r.z), q.setFromEuler(e.set(0, 0, 0)), esc.set(1, 1, comprido)));
        });
        vento.instanceMatrix.needsUpdate = true;
      },
      libertar() { SOR.libertar(g); },
    };
  }

  return { criar, ilha, ceu, mar, palmeira, HORIZONTE };
})();
