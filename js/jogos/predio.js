/*
 * predio.js — O cenário do "Limpa-Vidros Maluco": um prédio às fatias, visto de dentro de casa.
 *
 * O ecrã é a janela. Do lado de cá está a sala de cada andar (paredes, cortinas, o que há no parapeito e o
 * gato); do lado de lá, o andaime com o boneco, a cidade e o céu. A cada janela limpa sobe-se ALT metros.
 *
 * A sujidade é uma grelha de casinhas, cada uma com a quantidade que ainda tem (0 a 1), quanto custa a sair e
 * a cor. Vai para o vidro como textura, e o shader desenha-lhe a borda: por isso limpa-se com um traço
 * redondo e certinho, e sabe-se sempre que parte falta.
 *
 *   const predio = SOR.predio.criar({ janelas: 10 });     cena.add(predio.g);
 *   predio.sujar(andar, tipo)          põe o vidro nesse andar, sujo; tipo = um dos SOR.predio.TIPOS
 *   predio.limpar(x0, y0, x1, y1, forca)   passa a esponja (m a partir do meio do vidro); devolve quanto saiu
 *   predio.salpicar(x, y)              uma pinga nova (do pombo)
 *   predio.limpo                       0 a 1: parte da janela que já está limpa
 *   predio.animar(t, dt, y)            y = altura dos pés do boneco
 */
SOR.predio = (function () {
  const THREE = AFRAME.THREE;
  const { PI, abs, ceil, cos, floor, hypot, max, min, random, sin } = Math;
  const ALT = 4.4;                                            // m de andar a andar
  const VIDRO = { larg: 3, alto: 1.8, y: 1.38, z: 0.45 };     // y = meio do vidro, a contar dos pés do boneco
  const GX = 90, GY = 54;                                     // casinhas da grelha
  const entre = (a, b) => a + (b - a) * random();
  const um = (l) => l[floor(random() * l.length)];
  const meu = (m) => { m.geometry.userData.propria = m.material.userData.proprio = true; return m; };
  const montar = (f) => { const g = new THREE.Group(); f(SOR.pincel(g), g); return SOR.fundir(g); };

  /* ======================= O vidro ======================= */
  // cor(es) de cada sujidade e quanto custa a sair (1 = uma passagem)
  const TIPOS = {
    po: { cores: ['#d9c7a3'], custa: 0.8 },
    lama: { cores: ['#8a5a34', '#74492a'], custa: 1.5 },
    pegadas: { cores: ['#7d6a5c'], custa: 1 },
    tinta: { cores: ['#ff5a8f', '#ffd23f', '#4cc9f0', '#6fdc7c', '#b48cff', '#ff9f45'], custa: 1.4 },
    geada: { cores: ['#e6f7ff', '#cfeeff'], custa: 1.1 },
    doce: { cores: ['#7a4326', '#e0457b'], custa: 1.6 },
  };
  function vidro() {
    const N = GX * GY, falta = new Float32Array(N), custa = new Float32Array(N).fill(1), molhado = new Float32Array(N);
    const dados = new Uint8Array(N * 4), tintas = new Uint8Array(N * 4).fill(255);
    const textura = (d) => { const t = new THREE.DataTexture(d, GX, GY); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    const u = { sujo: { value: textura(dados) }, tinta: { value: textura(tintas) }, tempo: { value: 0 }, brilho: { value: -1 }, tam: { value: new THREE.Vector2(VIDRO.larg, VIDRO.alto) } };
    const m = meu(new THREE.Mesh(new THREE.PlaneGeometry(VIDRO.larg, VIDRO.alto), new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec2 vU; uniform sampler2D sujo, tinta; uniform float tempo, brilho; uniform vec2 tam;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float onda(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }
        void main() {
          vec2 p = (vU - 0.5) * tam;
          vec4 s = texture2D(sujo, vU);
          float a = s.r + 0.2 * (onda(p * 11.0) - 0.5) * step(0.02, s.r), px = fwidth(a) + 0.004;
          float ha = smoothstep(0.5 - px, 0.5 + px, a), dentro = smoothstep(0.52, 0.72, a);
          vec3 c = texture2D(tinta, vU + 0.022 * (vec2(onda(p * 9.0), onda(p * 9.0 + 7.0)) - 0.5)).rgb;
          c *= mix(0.72, 1.0, dentro);                                                              // borda mais escura
          vec2 gr = p * 15.0, cg = floor(gr);                                                       // pintinhas
          c = mix(c, c * 0.84, dentro * step(0.5, h2(cg + 9.0)) * smoothstep(0.0, -0.08, length(fract(gr) - 0.5 - 0.4 * (vec2(h2(cg), h2(cg + 5.0)) - 0.5)) - 0.06 - 0.2 * h2(cg + 2.0)));
          c = mix(c, vec3(1.0), 0.32 * dentro * smoothstep(0.62, 0.66, onda(p * 5.0 + 3.0)) * step(0.72, onda(p * 5.0 + vec2(3.3, 2.6)))); // brilho
          float alfa = ha * mix(0.96, 0.86, dentro);                                                 // vê-se o boneco lá atrás

          // Espuma onde a esponja acabou de passar
          float w = s.g;
          for (int k = 0; k < 2; k++) {
            vec2 q = p * (k == 0 ? 9.0 : 15.0) + float(k) * 5.0, ce = floor(q), d = fract(q) - 0.5 + 0.5 * (vec2(h2(ce), h2(ce + 7.0)) - 0.5);
            float r = 0.52 * w * (0.4 + 0.6 * h2(ce + 3.0)), l = length(d), e = fwidth(l) + 0.01, bola = smoothstep(r + e, r - e, l) * step(0.06, w);
            c = mix(c, mix(vec3(0.72, 0.9, 1.0), vec3(1.0), smoothstep(r * 0.95, r * 0.55, l)), bola);
            alfa = max(alfa, bola * 0.92);
          }

          // Reflexos na diagonal e o risco de luz que passa quando a janela fica limpa
          float dg = p.x + p.y * 0.55, limpo = 1.0 - ha;
          float ref = smoothstep(0.02, 0.0, abs(dg + 0.95) - 0.10) + smoothstep(0.02, 0.0, abs(dg + 0.66) - 0.035) + smoothstep(0.02, 0.0, abs(dg - 0.9) - 0.06);
          float luz = brilho < 0.0 ? 0.0 : smoothstep(0.32, 0.0, abs(dg - mix(-2.3, 2.3, brilho)));
          float claro = max(0.13 * min(ref, 1.0) * limpo, 0.85 * luz);
          gl_FragColor = vec4(mix(c, vec3(1.0), claro / max(0.001, max(claro, alfa) + 0.0001) * step(alfa, 0.5) + luz * step(0.5, alfa)), max(alfa, claro));
        }`,
    })));
    m.renderOrder = 1400;
    const v = {
      m, u, total: 1, resta: 0,
      vazio() { falta.fill(0); molhado.fill(0); this.total = 1; this.resta = 0; },
      /** Mancha redonda; cor em [r, g, b]; borda macia para o shader a recortar. */
      mancha(x, y, r, cor, preco, estica = 1, forca = 1) {
        const cx = (x / VIDRO.larg + 0.5) * GX, cy = (y / VIDRO.alto + 0.5) * GY, rx = (r / VIDRO.larg) * GX, ry = (r * estica / VIDRO.alto) * GY;
        for (let j = max(0, floor(cy - ry * 1.4)); j < min(GY, cy + ry * 1.4); j++) for (let i = max(0, floor(cx - rx * 1.4)); i < min(GX, cx + rx * 1.4); i++) {
          const d = hypot((i + 0.5 - cx) / rx, (j + 0.5 - cy) / ry), k = j * GX + i;
          if (d > 1.4) continue;
          const novo = max(0, min(1, 0.5 + (1 - d) * 1.6)) * forca;
          if (novo > falta[k] - 0.02) { tintas.set(cor, k * 4); custa[k] = preco; }
          falta[k] = max(falta[k], novo);
        }
      },
      /** Os braços não chegam aos cantos: aí não há sujidade. */
      arredondar() {
        for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
          const f = (abs((i + 0.5) / GX * 2 - 1) / 0.98) ** 3 + (abs((j + 0.5) / GY * 2 - 1) / 0.96) ** 3;
          falta[j * GX + i] *= max(0, min(1, (1.08 - f) * 6));
        }
      },
      /** Um sítio que ainda falta limpar: o mais perto do meio dos que faltam. */
      ondeFalta() {
        let n = 0, sx = 0, sy = 0, melhor = null, longe = Infinity;
        for (let k = 0; k < N; k++) if (falta[k] > 0.5) { n++; sx += k % GX; sy += floor(k / GX); }
        for (let k = 0; k < N; k++) if (falta[k] > 0.5) { const d = hypot(k % GX - sx / n, floor(k / GX) - sy / n); if (d < longe) { longe = d; melhor = k; } }
        return melhor === null ? null : { x: ((melhor % GX + 0.5) / GX - 0.5) * VIDRO.larg, y: ((floor(melhor / GX) + 0.5) / GY - 0.5) * VIDRO.alto };
      },
      contar() { let n = 0; for (let k = 0; k < N; k++) if (falta[k] > 0.5) n++; this.resta = n; return n; },
      limpar(x0, y0, x1, y1, r, forca) {
        const gx = (x) => (x / VIDRO.larg + 0.5) * GX, gy = (y) => (y / VIDRO.alto + 0.5) * GY, e = VIDRO.larg / GX;
        const ax = gx(x0), ay = gy(y0), bx = gx(x1), by = gy(y1), R = r / e, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
        let saiu = 0;
        for (let j = max(0, floor(min(ay, by) - R)); j < min(GY, max(ay, by) + R); j++) for (let i = max(0, floor(min(ax, bx) - R)); i < min(GX, max(ax, bx) + R); i++) {
          const px = i + 0.5 - ax, py = j + 0.5 - ay, s = max(0, min(1, (px * dx + py * dy) / l2)), d = hypot(px - dx * s, py - dy * s) / R;
          if (d > 1) continue;
          const k = j * GX + i, antes = falta[k], tira = forca * min(1, (1 - d) * 2.6) / custa[k];
          if (antes > 0) { falta[k] = max(0, antes - tira); if (antes > 0.5 && falta[k] <= 0.5) { saiu++; this.resta--; } }
          molhado[k] = max(molhado[k], (1 - d * 0.6) * (antes > 0.3 ? 1 : 0.62));
        }
        return saiu;
      },
      enviar(dt) {
        const seca = dt / 900;
        for (let k = 0; k < N; k++) { if (molhado[k] > 0) molhado[k] = max(0, molhado[k] - seca); dados[k * 4] = falta[k] * 255; dados[k * 4 + 1] = molhado[k] * 255; }
        u.sujo.value.needsUpdate = true;
      },
      pintado() { u.tinta.value.needsUpdate = true; },
      escorrer(k) { for (let i = 0; i < N; i++) falta[i] = max(0, falta[i] - k); }, // o balde de água
    };
    return v;
  }

  const C = new THREE.Color();
  const rgb = (cor) => { C.set(cor).getRGB(C, THREE.SRGBColorSpace); return [C.r * 255, C.g * 255, C.b * 255, 255]; };
  /** Desenha uma janela suja do tipo pedido. */
  function sujar(v, tipo) {
    const { cores, custa } = TIPOS[tipo], cor = (i) => rgb(cores[i % cores.length]), X = 1.3, Y = 0.72;
    v.vazio();
    if (tipo === 'po') { // o vidro todo, com uma cara desenhada a dedo
      for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) v.mancha(-1.3 + i * 0.325, -0.72 + j * 0.36, 0.3, cor(0), custa);
      const risco = (a, b, c, d) => v.limpar(a, b, c, d, 0.085, 3);
      risco(-0.32, 0.3, -0.32, 0.12); risco(0.32, 0.3, 0.32, 0.12);
      for (let i = 0; i < 8; i++) { const a = PI + i * PI / 8, b = a + PI / 8; risco(cos(a) * 0.5, -0.05 + sin(a) * 0.42, cos(b) * 0.5, -0.05 + sin(b) * 0.42); }
    } else if (tipo === 'geada') { // entra pelas beiras
      for (let i = 0; i < 46; i++) { const a = (i / 46) * 2 * PI, k = entre(0.72, 1.02); v.mancha(cos(a) * X * k, sin(a) * Y * k * 1.05, entre(0.16, 0.3), cor(i), custa); }
      for (let i = 0; i < 5; i++) v.mancha(entre(-0.7, 0.7), entre(-0.35, 0.35), entre(0.12, 0.2), cor(i), custa);
    } else if (tipo === 'pegadas') { // alguém andou a passear pelo vidro
      for (const [ax, ay, bx, by] of [[-1.15, -0.55, 1.05, 0.5], [1.15, -0.5, -0.9, 0.6]]) for (let i = 0; i < 5; i++) {
        const k = i / 4, x = ax + (bx - ax) * k + (i % 2 ? 0.1 : -0.1), y = ay + (by - ay) * k + (i % 2 ? -0.1 : 0.1);
        v.mancha(x, y, 0.15, cor(0), custa, 0.85);
        for (const [dx, dy] of [[-0.17, 0.12], [-0.06, 0.21], [0.07, 0.21], [0.18, 0.12]]) v.mancha(x + dx, y + dy, 0.062, cor(0), custa);
      }
    } else { // salpicos grandes, com pingos à volta e a escorrer
      const n = tipo === 'tinta' ? 9 : 7;
      for (let i = 0; i < n; i++) {
        const x = -X * 0.86 + (2 * X * 0.86 * (i + 0.5)) / n + entre(-0.08, 0.08), y = (i % 2 ? 1 : -1) * entre(0.12, 0.5), r = entre(0.24, 0.34), c = cor(tipo === 'tinta' ? i : floor(random() * 2));
        v.mancha(x, y, r, c, custa);
        for (let k = 0; k < 6; k++) { const a = random() * 7, d = r * entre(1.05, 1.5); v.mancha(x + cos(a) * d, y + sin(a) * d, r * entre(0.18, 0.4), c, custa); }
        for (let k = 0; k < 2; k++) { const px = x + entre(-0.5, 0.5) * r; for (let q = 0; q < 4; q++) v.mancha(px, y - r * (0.7 + q * 0.28), r * (0.2 - q * 0.02), c, custa); }
      }
    }
    v.arredondar();
    v.total = max(1, v.contar());
    v.pintado();
  }

  /* ======================= Por dentro ======================= */
  const livro = (p, x, y, z, c, a) => { p('caixa', c, [x, y + a / 2, z], [0.07, a, 0.2]); p('caixa', '#ffffff', [x, y + a * 0.75, z + 0.101], [0.05, 0.03, 0.004]); };
  const vaso = (p, x, z, cor, flor) => {
    p('tronco', cor, [x, 0.53, z], [0.12, 0.18, 0.12], { rot: [PI, 0, 0] });
    for (let i = 0; i < 6; i++) p('bolinha', i % 2 ? '#3fae4c' : '#66cc55', [x + cos(i) * 0.09, 0.72 + (i % 3) * 0.05, z + sin(i) * 0.07], [0.05, 0.12, 0.05], { rot: [0, 0, -cos(i) * 0.7] });
    if (flor) for (let i = 0; i < 3; i++) { const fx = x - 0.09 + i * 0.09, fy = 0.86 + (i % 2) * 0.08; for (let k = 0; k < 5; k++) p('bolinha', flor, [fx + cos(k * 1.257) * 0.045, fy + sin(k * 1.257) * 0.045, z + 0.03], [0.034, 0.034, 0.015]); p('bolinha', '#ffd23f', [fx, fy, z + 0.045], 0.026); }
  };
  // parede, risca (motivo do papel), madeira, cortina e o que há no parapeito
  const SALAS = [
    { parede: '#ffe3b8', risca: '#ffd08a', motivo: 'riscas', madeira: '#ffffff', cortina: ['#ff6b6b', '#ff9a9a'], enfeites(p) { // cozinha
      p('cilindro', '#ff5a5f', [-1.05, 0.56, 0.8], [0.17, 0.24, 0.17]); p('cilindro', '#ffffff', [-1.05, 0.69, 0.8], [0.18, 0.03, 0.18]); p('bolinha', '#ffd23f', [-1.05, 0.73, 0.8], 0.04); for (const l of [-1, 1]) p('aro', '#c4393e', [-1.05 + l * 0.2, 0.58, 0.8], [0.05, 0.05, 0.3]);
      for (const [x, c] of [[0.85, '#ff4f4f'], [1.02, '#ffb03a'], [1.17, '#ff4f4f']]) { p('esfera', c, [x, 0.53, 0.82], 0.085); p('cone', '#3fae4c', [x, 0.62, 0.82], [0.03, 0.05, 0.03]); } } },
    { parede: '#bfe3ff', risca: '#ffffff', motivo: 'estrelas', madeira: '#ffffff', cortina: ['#5b7bf0', '#8fa6ff'], enfeites(p) { // quarto de brincar
      p('esfera', '#c98f4e', [-1.05, 0.58, 0.8], [0.14, 0.16, 0.12]); p('esfera', '#c98f4e', [-1.05, 0.8, 0.8], 0.12); for (const l of [-1, 1]) { p('esfera', '#c98f4e', [-1.05 + l * 0.1, 0.9, 0.8], 0.045); p('bolinha', '#1d2238', [-1.05 + l * 0.045, 0.82, 0.91], 0.016); p('esfera', '#c98f4e', [-1.05 + l * 0.13, 0.5, 0.88], [0.06, 0.06, 0.08]); } p('bolinha', '#f3d9b1', [-1.05, 0.77, 0.9], [0.05, 0.04, 0.03]);
      [['#ff5a5f', 0.8], ['#ffd23f', 1.0], ['#6fdc7c', 1.2]].forEach(([c, x]) => p('caixa', c, [x, 0.53, 0.8], 0.17)); p('caixa', '#4cc9f0', [0.92, 0.7, 0.8], 0.17, { rot: [0, 0.4, 0] }); } },
    { parede: '#d7efd2', risca: '#b9e0b2', motivo: 'riscas', madeira: '#c98f4e', cortina: ['#4fae6a', '#86d39a'], enfeites(p) { // escritório
      ['#ff5a5f', '#4cc9f0', '#ffd23f', '#b48cff', '#ff9f45'].forEach((c, i) => livro(p, -1.22 + i * 0.075, 0.44, 0.8, c, 0.28 + (i % 3) * 0.05));
      p('cilindro', '#ffffff', [0.9, 0.52, 0.82], [0.08, 0.16, 0.08]); p('aro', '#ffffff', [0.99, 0.52, 0.82], [0.045, 0.05, 0.3]); p('cilindro', '#5a3a22', [0.9, 0.6, 0.82], [0.065, 0.005, 0.065]); vaso(p, 1.22, 0.8, '#ff8c5a'); } },
    { parede: '#e2d2ff', risca: '#cdb4ff', motivo: 'bolas', madeira: '#6b4fc9', cortina: ['#ffb03a', '#ffd27a'], enfeites(p) { // sala de música
      p('esfera', '#ff8c3a', [-1.08, 0.6, 0.78], [0.17, 0.17, 0.05]); p('esfera', '#ff8c3a', [-1.08, 0.79, 0.78], [0.12, 0.12, 0.05]); p('cilindro', '#3a2417', [-1.08, 0.66, 0.83], [0.045, 0.01, 0.045], { rot: [PI / 2, 0, 0] }); p('caixa', '#7a4d2c', [-1.08, 1.08, 0.8], [0.045, 0.5, 0.03]); p('caixa', '#3a2417', [-1.08, 1.36, 0.8], [0.08, 0.1, 0.03]);
      p('cilindro', '#ff5a5f', [1.05, 0.56, 0.8], [0.17, 0.2, 0.17]); for (const y of [0.47, 0.65]) p('cilindro', '#ffffff', [1.05, y, 0.8], [0.18, 0.025, 0.18]); p('disco', '#fff3dc', [1.05, 0.665, 0.8], [0.16, 0.01, 0.16]); p('cilindro', '#e3b97a', [1.0, 0.71, 0.86], [0.012, 0.36, 0.012], { rot: [0.2, 0, 1.2] }); } },
    { parede: '#c8f2ee', risca: '#ffffff', motivo: 'azulejos', madeira: '#ffffff', cortina: ['#ff8fc8', '#ffc1e0'], enfeites(p) { // casa de banho
      p('esfera', '#ffd23f', [-1.02, 0.55, 0.8], [0.17, 0.12, 0.12]); p('esfera', '#ffd23f', [-0.92, 0.72, 0.8], 0.095); p('esfera', '#ff8a3d', [-0.82, 0.71, 0.8], [0.055, 0.022, 0.04]); p('bolinha', '#1d2238', [-0.89, 0.75, 0.885], 0.014);
      p('cilindro', '#4cc9f0', [0.95, 0.54, 0.82], [0.075, 0.2, 0.075]); p('cilindro', '#ff5a5f', [0.93, 0.72, 0.82], [0.014, 0.3, 0.014], { rot: [0, 0, 0.2] }); p('cilindro', '#6fdc7c', [0.98, 0.72, 0.82], [0.014, 0.3, 0.014], { rot: [0, 0, -0.2] }); p('caixa', '#ff9fd0', [1.24, 0.48, 0.82], [0.2, 0.08, 0.13]); } },
    { parede: '#ffd9c2', risca: '#ffbf9a', motivo: 'bolas', madeira: '#e0653a', cortina: ['#2ec4b6', '#7fe3da'], enfeites(p) { // florista
      vaso(p, -1.22, 0.8, '#5b7bf0', '#ff5a8f'); vaso(p, -0.92, 0.82, '#ff5a5f', '#ffffff'); vaso(p, 0.92, 0.82, '#ffd23f', '#b48cff'); vaso(p, 1.22, 0.8, '#2ec4b6', '#ff8c3a'); } },
    { parede: '#b9c4f5', risca: '#d5dcff', motivo: 'estrelas', madeira: '#2f3b7a', cortina: ['#6b4fc9', '#9a83e8'], enfeites(p) { // cientista
      for (const [x, c] of [[-1.15, '#6fdc7c'], [-0.85, '#ff8fc8']]) { p('cone', c, [x, 0.55, 0.8], [0.13, 0.22, 0.13]); p('cilindro', '#e9f8ff', [x, 0.72, 0.8], [0.04, 0.14, 0.04]); p('bolinha', c, [x + 0.04, 0.86, 0.8], 0.035, { luz: true }); }
      p('esfera', '#ffffff', [1.05, 0.66, 0.8], 0.15); p('aro', '#ffd23f', [1.05, 0.66, 0.8], [0.24, 0.24, 0.3], { rot: [1.2, 0.3, 0] }); p('cilindro', '#2f3b7a', [1.05, 0.48, 0.8], [0.1, 0.08, 0.1]); } },
  ];
  const JANELA = { x: VIDRO.larg / 2, de: VIDRO.y - VIDRO.alto / 2, ate: VIDRO.y + VIDRO.alto / 2 };
  function sala(p, S, n) {
    const { x: jx, de, ate } = JANELA, z = 0.52, F = 0.6;
    for (const l of [-1, 1]) p('caixa', S.parede, [l * (jx + 1.75), 1.45, z], [3.5, 3.9, 0.16]);
    p('caixa', S.parede, [0, (ate + 3.4) / 2, z], [2 * jx, 3.4 - ate, 0.16]); p('caixa', S.parede, [0, (de - 0.5) / 2, z], [2 * jx, de + 0.5, 0.16]);
    const fora = (x, y) => abs(x) > jx + 0.12 || y > ate + 0.14 || y < de - 0.2, estrela = S.motivo === 'estrelas' && SOR.subida.estrela(0.1);
    if (S.motivo === 'riscas') for (let x = -4.4; x < 4.5; x += 0.55) { if (abs(x) > jx + 0.1) p('caixa', S.risca, [x, 1.45, F], [0.24, 3.9, 0.012]); else { p('caixa', S.risca, [x, (ate + 3.4) / 2, F], [0.24, 3.4 - ate, 0.012]); p('caixa', S.risca, [x, (de - 0.5) / 2, F], [0.24, de + 0.5, 0.012]); } }
    else if (S.motivo === 'azulejos') { for (let x = -4.5; x < 4.6; x += 0.5) if (abs(x) > jx) p('caixa', S.risca, [x, 1.45, F], [0.035, 3.9, 0.012]); else p('caixa', S.risca, [x, (ate + 3.4) / 2, F], [0.035, 3.4 - ate, 0.012]); for (let y = -0.4; y < 3.4; y += 0.5) if (y > ate) p('caixa', S.risca, [0, y, F], [9, 0.035, 0.012]); else for (const l of [-1, 1]) p('caixa', S.risca, [l * (jx + 1.5), y, F], [3, 0.035, 0.012]); }
    else for (let j = 0; j < 8; j++) for (let i = 0; i < 15; i++) { const x = -4.2 + i * 0.6 + (j % 2) * 0.3, y = -0.2 + j * 0.5; if (fora(x, y)) { if (estrela) p(estrela, S.risca, [x, y, F], [0.09, 0.09, 0.05], { rot: [0, 0, i] }); else p('disco', S.risca, [x, y, F], [0.09, 0.01, 0.09], { rot: [PI / 2, 0, 0] }); } }
    // Caixilho, parapeito, varão e cortinas
    for (const l of [-1, 1]) p('caixa', S.madeira, [l * (jx + 0.06), VIDRO.y, F + 0.02], [0.14, VIDRO.alto + 0.26, 0.14]);
    p('caixa', S.madeira, [0, ate + 0.06, F + 0.02], [2 * jx + 0.26, 0.14, 0.14]); p('caixa', S.madeira, [0, de - 0.075, 0.76], [2 * jx + 0.5, 0.09, 0.5]); p('caixa', S.madeira, [0, de - 0.17, 0.6], [2 * jx + 0.2, 0.12, 0.12]);
    p('cilindro', '#8a5a34', [0, ate + 0.3, 0.78], [0.035, 2 * jx + 1.5, 0.035], { rot: [0, 0, PI / 2] });
    for (const l of [-1, 1]) { p('esfera', '#ffd23f', [l * (jx + 0.78), ate + 0.3, 0.78], 0.075); for (let i = 0; i < 6; i++) p('cilindro', S.cortina[i % 2], [l * (jx + 0.1 + i * 0.1), 1.28, 0.78 + (i % 2) * 0.03], [0.062, 2.5, 0.062]); p('caixa', '#ffd23f', [l * (jx + 0.35), 0.95, 0.8], [0.66, 0.07, 0.17]); }
    S.enfeites(p);
    // A laje, com surpresas lá dentro
    p('caixa', '#d8c3a5', [0, -0.75, 0.5], [12, 0.5, 0.2]);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 16; i++) if ((i * 7 + j * 3 + n) % 4) p('caixa', um(['#e08a5f', '#d2744c', '#c9683f']), [-4.4 + i * 0.6 + (j % 2) * 0.3, -0.92 + j * 0.165, 0.61], [0.55, 0.13, 0.03]);
    const s = n % 2 ? -0.9 : 0.8;
    p('disco', '#3a2a20', [s, -0.78, 0.63], [0.24, 0.02, 0.2], { rot: [PI / 2, 0, 0] });
    if (n % 3 === 0) { p('esfera', '#b9bfcc', [s, -0.85, 0.66], [0.13, 0.1, 0.06]); for (const l of [-1, 1]) { p('esfera', '#ffb3cf', [s + l * 0.08, -0.74, 0.66], [0.055, 0.055, 0.02]); p('bolinha', '#1d2238', [s + l * 0.04, -0.83, 0.72], 0.014); } p('fatia', '#ffd23f', [s + 0.4, -0.86, 0.66], [0.16, 0.16, 0.1]); }
    else if (n % 3 === 1) { p('cilindro', '#ffffff', [s, -0.78, 0.66], [0.028, 0.26, 0.028], { rot: [0, 0, 1.2] }); for (const l of [-1, 1]) for (const k of [-1, 1]) p('bolinha', '#ffffff', [s + l * 0.13, -0.78 - l * 0.045 + k * 0.035, 0.66], 0.042); }
    else { p('caixa', '#a5673f', [s, -0.85, 0.66], [0.26, 0.14, 0.08]); p('caixa', '#ffd23f', [s, -0.8, 0.7], [0.06, 0.07, 0.03]); for (let i = 0; i < 5; i++) p('bolinha', '#ffd23f', [s - 0.1 + i * 0.05, -0.75 + (i % 2) * 0.03, 0.67], 0.035, { luz: true }); }
  }

  function terraco(p) { // o último andar: chão de tijoleira, muro baixo, luzes, piscina de borracha e guarda-sol
    p('caixa', '#d8c3a5', [0, -0.75, 0.5], [12, 0.5, 0.2]); p('caixa', '#f0b48a', [0, -0.55, 2], [14, 0.1, 3.2]);
    for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) p('caixa', '#ffd9bd', [-5.2 + i * 0.8, -0.495, 0.95 + j * 0.8], [0.8, 0.02, 0.8]);
    for (const l of [-1, 1]) { p('caixa', '#ffffff', [l * 3.6, -0.15, 0.5], [4.4, 0.7, 0.18]); p('caixa', '#ff8c5a', [l * 3.6, 0.23, 0.5], [4.5, 0.09, 0.28]); p('cilindro', '#ffffff', [l * 2.75, 1.05, 0.6], [0.045, 3, 0.045]); }
    for (let i = 0; i < 15; i++) { const k = i / 14, x = -2.75 + 5.5 * k; p('esfera', ['#ff5a5f', '#ffd23f', '#6fdc7c', '#4cc9f0', '#ff8fc8'][i % 5], [x, 2.62 - 0.42 * sin(PI * k), 0.6], 0.06, { luz: true }); }
    p('disco', '#4cc9f0', [2.55, -0.3, 1.1], [0.85, 0.06, 0.5]); for (let i = 0; i < 3; i++) p('aro', i % 2 ? '#ffffff' : '#ff5a8f', [2.55, -0.42 + i * 0.12, 1.1], [0.88, 0.53, 0.8], { rot: [PI / 2, 0, 0] });
    p('cilindro', '#ffffff', [-2.75, 0.6, 1.1], [0.03, 2.2, 0.03]); for (let i = 0; i < 8; i++) { const a = i * PI / 4; p('cone', i % 2 ? '#ffffff' : '#ff9f45', [-2.75 + cos(a) * 0.36, 1.68, 1.1 + sin(a) * 0.36], [0.34, 0.34, 0.34]); }
  }

  /* ======================= Por fora ======================= */
  function andaime(p) {
    p('caixa', '#c98f4e', [0, -0.06, -0.05], [3, 0.12, 0.85]); for (let i = 0; i < 6; i++) p('caixa', '#a5673f', [-1.25 + i * 0.5, 0.002, -0.05], [0.03, 0.01, 0.85]);
    for (const y of [0.55, 0.95]) p('cilindro', '#ff9f1c', [0, y, -0.44], [0.032, 3, 0.032], { rot: [0, 0, PI / 2] });
    for (const x of [-1.46, 0, 1.46]) p('cilindro', '#ff9f1c', [x, 0.48, -0.44], [0.032, 1, 0.032]);
    for (const l of [-1, 1]) { p('cilindro', '#e9e2d0', [l * 1.46, 32, -0.1], [0.022, 64, 0.022]); p('caixa', '#8d99b3', [l * 1.46, 0.5, -0.1], [0.1, 1.1, 0.1]); p('esfera', '#ff5a5f', [l * 1.46, 1.1, -0.1], 0.07); }
    p('tronco', '#4cc9f0', [-1.02, 1.0, -0.42], [0.16, 0.28, 0.16], { rot: [PI, 0, 0] }); for (const [x, y, r] of [[-1.1, 1.17, 0.1], [-0.95, 1.18, 0.11], [-1.03, 1.24, 0.09], [-0.88, 1.12, 0.05]]) p('esfera', '#ffffff', [x, y, -0.42], r); // balde com espuma
  }
  function nuvem(p) { for (const [x, y, r] of [[0, 0, 1.5], [1.6, -0.25, 1.1], [-1.6, -0.2, 1.15], [0.8, 0.6, 1.1], [-0.7, 0.55, 1], [2.6, -0.5, 0.7], [-2.6, -0.45, 0.7]]) p('esfera', '#ffffff', [x, y, 0], [r, r * 0.8, r * 0.7]); }
  function cidade(topo) {
    const N = 120, m = meu(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      fog: false, uniforms: { horizonte: { value: new THREE.Color() } },
      vertexShader: `varying vec3 vP, vN, vC; varying float vD;
        void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = w.xyz; vN = normal; vC = instanceColor; vec4 q = viewMatrix * w; vD = -q.z; gl_Position = projectionMatrix * q; }`,
      fragmentShader: `varying vec3 vP, vN, vC; varying float vD; uniform vec3 horizonte;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 c = vC * (abs(vN.z) > 0.5 ? 1.0 : vN.y > 0.5 ? 1.08 : 0.8);
          vec2 q = vec2(abs(vN.z) > 0.5 ? vP.x : vP.z, vP.y) / vec2(1.25, 1.55), i = floor(q), f = abs(fract(q) - 0.5);
          float fino = smoothstep(0.5, 0.15, max(fwidth(q.x), fwidth(q.y))), j = step(vN.y, 0.5) * step(f.x, 0.27) * step(f.y, 0.3), aceso = step(0.68, h2(i + floor(vC.xy * 90.0)));
          c = mix(c, mix(c * 0.62 + vec3(0.05, 0.12, 0.2), vec3(1.0, 0.92, 0.6), aceso), j * mix(0.3, 0.6, fino));
          gl_FragColor = vec4(mix(c, horizonte, 0.2 + 0.72 * smoothstep(14.0, 85.0, vD)), 1.0);
        }`,
    }), N));
    const M = new THREE.Matrix4(), cor = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const fila = floor(i / 24), z = -17 - fila * 13 - entre(0, 5), larg = entre(3.4, 6.5), espaco = 24 + fila * 17, x = -espaco + ((i % 24) / 23) * 2 * espaco + entre(-1, 1);
      m.setMatrixAt(i, M.makeScale(larg, entre(0.04, 0.2 + fila * 0.2) * topo + 4, larg).setPosition(x, -5, z));
      m.setColorAt(i, cor.set(um(['#ff9f7a', '#ffd08a', '#8fc7ff', '#c9b3ff', '#9fe0c5', '#ffb3c8', '#f3e3c3', '#9fb4e8'])).convertLinearToSRGB());
    }
    m.frustumCulled = false;
    return m;
  }
  // O céu muda com a altura: manhã na rua, fim da tarde no terraço
  const CEU = `uniform float alt, tempo, aspeto;
    void main() {
      float h = vPos.y * 0.5, a = smoothstep(0.35, 1.0, alt);
      vec3 baixo = mix(vec3(0.86, 0.96, 1.0), vec3(1.0, 0.80, 0.62), a), cima = mix(vec3(0.33, 0.72, 0.96), vec3(0.46, 0.42, 0.86), a);
      vec3 c = mix(baixo, cima, smoothstep(-0.1, 0.62, h));
      vec2 p = vec2(vPos.x * aspeto, vPos.y);
      float d = length(p - vec2(0.9, 0.55 - 0.75 * alt));
      c = mix(c, vec3(1.0, 0.97, 0.80), 0.5 * smoothstep(0.75, 0.15, d)); c = mix(c, mix(vec3(1.0, 0.95, 0.62), vec3(1.0, 0.72, 0.42), a), smoothstep(0.152, 0.146, d));
      for (int i = 0; i < 5; i++) {
        float n = float(i), larga = 0.30 + 0.08 * fract(n * 0.61);
        vec2 q = vec2(mod(p.x - n * 0.93 - tempo * 0.012 * (1.0 + fract(n * 0.37)) + 2.4, 4.8) - 2.4, mod(p.y - 0.25 - 0.45 * fract(n * 0.73) + 1.6 * alt + 1.4, 2.8) - 1.4) / larga;
        float f = min(length(q) - 0.42, min(length(q - vec2(0.45, -0.1)) - 0.28, length(q + vec2(0.46, 0.12)) - 0.25)); f = max(f, -q.y - 0.2);
        c = mix(c, mix(vec3(1.0), baixo, 0.25), 0.85 * smoothstep(0.012, -0.012, f));
      }
      gl_FragColor = vec4(c, 1.0);
    }`;

  /** Está lá fora, mas desenha-se depois do vidro: as esponjas e o pombo têm de se ver mesmo com o vidro sujo. */
  function porCima(o, ordem) {
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.material = m.material.clone();
      m.material.transparent = m.material.userData.proprio = true;
      m.renderOrder = ordem;
    });
  }

  /* ======================= O gato e o pombo ======================= */
  /** Está no parapeito, de costas para nós, a ver a esponja. pata.visible = a dar mais cinco no vidro. */
  function gato() {
    const g = new THREE.Group(), B = '#4a4f6b', L = '#ffffff';
    const corpo = montar((p) => { p('esfera', B, [0, 0.2, 0], [0.18, 0.22, 0.16]); p('esfera', B, [0, 0.09, 0.02], [0.21, 0.11, 0.18]); for (const l of [-1, 1]) p('esfera', L, [l * 0.11, 0.03, -0.1], [0.06, 0.035, 0.08]); p('aro', '#ff5a5f', [0, 0.37, 0], [0.12, 0.12, 0.3], { rot: [PI / 2, 0, 0] }); });
    const cabeca = montar((p) => {
      p('esfera', B, [0, 0.12, 0], [0.18, 0.155, 0.155]);
      for (const l of [-1, 1]) { p('cone', B, [l * 0.115, 0.285, 0], [0.065, 0.13, 0.045], { rot: [0, 0, -l * 0.25] }); p('cone', '#ffb3cf', [l * 0.112, 0.275, 0.022], [0.036, 0.08, 0.03], { rot: [0, 0, -l * 0.25] }); p('bolinha', '#d9ff7a', [l * 0.07, 0.15, 0.135], [0.042, 0.048, 0.02], { luz: true }); p('bolinha', '#1d2238', [l * 0.07, 0.15, 0.152], [0.016, 0.036, 0.012]); for (const k of [-1, 0, 1]) p('caixa', L, [l * 0.19, 0.085 + k * 0.022, 0.1], [0.12, 0.006, 0.006], { rot: [0, 0, l * k * 0.2] }); }
      p('esfera', L, [0, 0.075, 0.12], [0.075, 0.05, 0.05]); p('bolinha', '#ff8fc8', [0, 0.1, 0.168], [0.02, 0.014, 0.012]);
    });
    const cauda = montar((p) => { for (let i = 0; i < 7; i++) p('esfera', i > 5 ? L : B, [sin(i * 0.5) * 0.09, -i * 0.075, 0.02], 0.047 - i * 0.002); });
    const pata = montar((p) => { p('cilindro', B, [0, -0.26, 0], [0.055, 0.52, 0.055]); p('esfera', L, [0, 0, 0], [0.085, 0.08, 0.05]); p('esfera', '#ff8fc8', [0, -0.015, 0.045], [0.04, 0.034, 0.015]); for (const x of [-0.048, -0.016, 0.016, 0.048]) p('bolinha', '#ff8fc8', [x, 0.042 - abs(x) * 0.25, 0.042], 0.014); });
    cabeca.position.y = 0.36; cauda.position.set(0.12, 0.05, 0.17);
    g.add(corpo, cabeca, cauda, pata);
    pata.visible = false;
    return { g, cabeca, cauda, pata };
  }
  function pombo() {
    const g = new THREE.Group(), A = '#9aa6bd', E = '#7f8ca6';
    const corpo = montar((p) => { p('esfera', A, [0, 0, 0], [0.13, 0.14, 0.2]); p('esfera', '#5fae9a', [0, 0.12, 0.12], [0.08, 0.1, 0.08]); p('esfera', A, [0, 0.21, 0.15], 0.085); p('cone', '#ffb03a', [0, 0.2, 0.25], [0.025, 0.07, 0.025], { rot: [PI / 2, 0, 0] }); for (const l of [-1, 1]) { p('bolinha', '#ffffff', [l * 0.055, 0.235, 0.205], 0.034); p('bolinha', '#1d2238', [l * 0.058, 0.235, 0.232], 0.017); p('cilindro', '#ff8a3d', [l * 0.05, -0.17, 0.02], [0.012, 0.09, 0.012]); } p('cone', E, [0, 0, -0.24], [0.09, 0.2, 0.03], { rot: [-PI / 2 - 0.2, 0, 0] }); });
    const asas = [-1, 1].map((l) => { const a = montar((p) => { p('esfera', E, [l * 0.15, 0, 0], [0.17, 0.02, 0.1]); p('esfera', A, [l * 0.27, 0, -0.03], [0.1, 0.016, 0.06]); }); a.position.set(l * 0.09, 0.05, 0); return a; });
    g.add(corpo, ...asas);
    porCima(g, 1430);
    return { g, bater(t, voa) { asas.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (voa ? 0.9 * sin(t * 26) + 0.2 : -1.15); }); } };
  }

  /** Esponja com espuma e o cabo que a segura (do comprimento que for preciso). */
  function esponja(cor) {
    const g = montar((p) => { p('caixa', cor, [0, 0, 0.02], [0.4, 0.26, 0.1]); p('caixa', '#3fae4c', [0, 0, -0.05], [0.42, 0.28, 0.05]); for (const [x, y, r] of [[-0.12, 0.05, 0.035], [0.1, -0.06, 0.028], [0.04, 0.07, 0.022], [-0.04, -0.07, 0.026], [0.15, 0.06, 0.02]]) p('disco', '#e0a21c', [x, y, 0.071], [r, 0.004, r], { rot: [PI / 2, 0, 0] }); for (const [x, y, r] of [[-0.21, -0.1, 0.07], [0.2, 0.11, 0.06], [0.22, -0.08, 0.05], [-0.18, 0.13, 0.05]]) p('esfera', '#ffffff', [x, y, 0.04], r); });
    const cabo = montar((p) => { p('cilindro', '#ffffff', [0, 0, 0], [0.02, 1, 0.02]); });
    porCima(cabo, 1450);
    porCima(g, 1451);
    return { g, cabo };
  }

  /* ======================= Tudo junto ======================= */
  function criar({ janelas }) {
    const g = new THREE.Group(), topo = janelas * ALT, tempo = { value: 0 }, v = vidro(), andares = [];
    const ordem = SALAS.map((_, i) => i).sort(() => random() - 0.5);
    for (let i = 0; i <= janelas; i++) {
      const o = i < janelas ? montar((p) => sala(p, SALAS[ordem[i % SALAS.length]], i)) : montar(terraco);
      o.position.y = i * ALT;
      g.add(o); andares.push(o);
    }
    const horizonte = new THREE.Color(), u = { alt: { value: 0 }, tempo, aspeto: { value: 1.78 } }, ceu = SOR.fundoDeEcra(CEU, u), casas = cidade(topo);
    const plataforma = montar(andaime), molde = montar(nuvem), bichano = gato(), pomba = pombo();
    const chao = meu(new THREE.Mesh(new THREE.PlaneGeometry(260, 200).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#a9d6a0' })));
    chao.position.set(0, -5, -60);
    const nuvens = Array.from({ length: ceil(topo / 5) }, (_, i) => { const n = molde.clone(); n.position.set(entre(-16, 16), 9 + i * 5 + entre(0, 3), -entre(9, 24)); n.scale.setScalar(entre(0.7, 1.3)); n.userData.v = entre(0.15, 0.45); g.add(n); return n; });
    pomba.g.visible = false;
    v.u.tempo = tempo; v.m.material.uniforms.tempo = tempo;
    g.add(ceu, casas, chao, plataforma, v.m, bichano.g, pomba.g);
    return {
      g, topo, vidro: v, gato: bichano, pombo: pomba, plataforma,
      sujar(andar, tipo) { sujar(v, tipo); v.m.position.set(0, andar * ALT + VIDRO.y, VIDRO.z); v.u.brilho.value = -1; v.m.visible = true; },
      limpar(x0, y0, x1, y1, r, forca) { return v.limpar(x0, y0, x1, y1, r, forca); },
      salpicar(x, y) { const c = rgb('#f4f4ee'); v.mancha(x, y, 0.17, c, 1); for (let q = 0; q < 5; q++) v.mancha(x + 0.02, y - 0.13 - q * 0.075, 0.062 - q * 0.007, c, 1); for (let k = 0; k < 5; k++) { const a = random() * 7; v.mancha(x + cos(a) * 0.24, y + sin(a) * 0.2, entre(0.03, 0.06), c, 1); } v.arredondar(); v.contar(); v.pintado(); },
      get limpo() { return max(0, min(1, 1 - v.resta / v.total)); },
      animar(t, dt, y, aspeto) {
        tempo.value = t;
        u.alt.value = min(1, y / topo);
        u.aspeto.value = aspeto;
        const a = max(0, min(1, (u.alt.value - 0.35) / 0.65)); // a mesma cor do horizonte do céu
        casas.material.uniforms.horizonte.value.setRGB(0.86 + 0.14 * a, 0.96 - 0.16 * a, 1 - 0.38 * a);
        chao.material.color.set('#a9d6a0').lerp(horizonte.set('#ffe0c4'), a);
        plataforma.position.y = y;
        andares.forEach((o, i) => { o.visible = abs(i * ALT - y) < ALT * 1.3; });
        for (const n of nuvens) { n.position.x += n.userData.v * dt / 1000; if (n.position.x > 20) n.position.x = -20; n.visible = abs(n.position.y - y) < 22; }
        v.enviar(dt);
      },
      libertar() { v.u.sujo.value.dispose(); v.u.tinta.value.dispose(); casas.dispose(); SOR.libertar(g); SOR.libertar(molde); },
    };
  }

  return { criar, esponja, ALT, VIDRO, TIPOS };
})();
