/*
 * subida.js — O cenário do "Salto à Lua": a subida do jardim de casa até ao espaço.
 *
 * A altura vai de 0 (o trampolim do jardim) a "topo" (a Lua), em metros. Os objetos estão espalhados por
 * essa altura e só se desenham os que estão perto da câmara. O fundo (céu, sol, nuvens ao longe, estrelas,
 * aurora, Terra e Lua) é pintado por um shader e muda com a altura: dia, pôr do sol, noite, espaço.
 *
 *   const subida = SOR.subida.criar(topo);      cena.add(subida.g);
 *   subida.animar(t, dt, y, x, batida, vento);  y, x = câmara; vento = 0..1 (riscos de velocidade)
 *   subida.porLua(x);                           a Lua onde se aterra, com o cimo em (x, topo)
 *   subida.festa = 1;                           os habitantes da Lua põem-se a saltar
 *   subida.libertar();
 *   SOR.subida.trampolim()                      → { g, usar(tipo), afundar(m), acender(n) }
 *   SOR.subida.tipo(altura 0..1, i)             que trampolim há a essa altura
 *   SOR.subida.estrela()                        geometria de uma estrela (raio 1), virada para a câmara
 */
SOR.subida = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, abs, max, random, exp } = Math;
  const entre = (a, b) => a + (b - a) * random();
  const parte = (v, a, b) => { const k = SOR.utils.limitar((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const srgb = (cor) => new THREE.Color(cor).convertLinearToSRGB(); // (o shader escreve as cores tal como se veem)
  const CHAO = -0.62; // a relva: o trampolim do jardim tem pernas

  /* ======================= Fundo ======================= */
  // [altura, cor em cima, cor em baixo]
  const CORES = [
    [0, '#2f9bf2', '#d4f3ff'], [0.16, '#2a8af0', '#a5e1ff'], [0.33, '#4a7be8', '#ffe3bd'], [0.45, '#5a4fc4', '#ffab86'],
    [0.57, '#2b2a85', '#d678b4'], [0.69, '#141650', '#4f47b0'], [0.84, '#080a2c', '#232468'], [1, '#060720', '#1a1b50'],
  ].map(([a, cima, baixo]) => [a, srgb(cima), srgb(baixo)]);
  // Bancos de nuvens ao longe: [altura, cor]
  const BANCOS = [[0.13, '#ffffff'], [0.27, '#f3faff'], [0.41, '#ffd9cf'], [0.53, '#a58ad8']];

  function fundo(topo) {
    const u = {
      alt: { value: 0 }, sobe: { value: 0 }, tempo: { value: 0 }, aspeto: { value: 1.78 }, fuga: { value: 0 },
      cima: { value: new THREE.Color() }, baixo: { value: new THREE.Color() }, terra: { value: new THREE.Vector3(0, -9, 8) },
      banco: { value: BANCOS.map(([a]) => a * topo) }, corBanco: { value: BANCOS.map(([, c]) => srgb(c)) },
    };
    const m = SOR.fundoDeEcra(`
      uniform float alt, sobe, tempo, aspeto, fuga, banco[${BANCOS.length}]; uniform vec3 cima, baixo, terra, corBanco[${BANCOS.length}];
      float azar(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ruido(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(azar(i), azar(i + vec2(1.0, 0.0)), f.x), mix(azar(i + vec2(0.0, 1.0)), azar(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float monte(float a, float n, float alto) { float k = fract(a * n) - 0.5; return alto * sqrt(max(0.0, 1.0 - 4.0 * k * k)); }
      float estrelas(vec2 p, float n, float corte) {
        vec2 g = p * n, i = floor(g), f = fract(g) - 0.5; float r = azar(i);
        if (r < corte) return 0.0;
        vec2 o = f - 0.6 * vec2(azar(i + 3.1) - 0.5, azar(i + 7.7) - 0.5); float d = length(o);
        float cruz = smoothstep(0.03, 0.0, min(abs(o.x), abs(o.y))) * smoothstep(0.32, 0.0, d) * step(0.97, r);
        return (smoothstep(0.11, 0.03, d) + cruz) * (0.6 + 0.4 * sin(tempo * (1.0 + 3.0 * r) + r * 60.0));
      }
      void main() {
        vec2 p = vec2(vPos.x * aspeto, vPos.y);
        float noite = smoothstep(0.44, 0.66, alt), px = fwidth(p.y) * 1.2;
        vec3 c = mix(baixo, cima, smoothstep(-0.9, 0.85, p.y));

        // Sol: desce até ao horizonte e fica cor de laranja
        vec2 s = p - vec2(-0.62 * aspeto, 0.36 - alt * 1.7);
        float d = length(s), raio = sin(atan(s.y, s.x) * 12.0 + tempo * 0.15), sol = 1.0 - smoothstep(0.48, 0.60, alt);
        raio = smoothstep(-0.4, 0.4, raio / max(fwidth(raio), 0.0001));
        vec3 corSol = mix(vec3(1.0, 0.95, 0.62), vec3(1.0, 0.60, 0.34), smoothstep(0.15, 0.45, alt));
        c = mix(c, vec3(1.0, 0.98, 0.86), sol * 0.20 * raio * smoothstep(1.7, 0.15, d));
        c = mix(c, corSol, sol * 0.5 * smoothstep(0.6, 0.15, d));
        c = mix(c, corSol, sol * smoothstep(px, -px, d - 0.17));
        c = mix(c, vec3(1.0), sol * 0.55 * smoothstep(px, -px, d - 0.135));

        if (noite > 0.0) { // estrelas, Via Láctea e aurora
          float via = smoothstep(0.55, 0.0, abs(p.y * 0.8 + p.x * 0.42 - 0.2));
          c += noite * via * (0.35 + 0.65 * ruido(p * 4.0)) * vec3(0.10, 0.08, 0.24);
          vec2 q = p + vec2(0.0, sobe * 0.010);
          c += noite * (estrelas(q, 8.0, 0.80) + 0.7 * estrelas(q + 5.0, 17.0, 0.85));
          float aurora = smoothstep(0.46, 0.57, alt) * (1.0 - smoothstep(0.72, 0.82, alt));
          for (int i = 0; i < 2; i++) {
            float f = float(i), y = 0.05 + 0.32 * f + 0.15 * sin(p.x * (2.1 - 0.6 * f) + tempo * 0.25 + f) + 0.06 * sin(p.x * 5.3 - tempo * 0.4);
            float k = smoothstep(y - 0.03, y + 0.05, p.y) * smoothstep(y + 0.7, y, p.y) * (0.65 + 0.35 * sin(p.x * 24.0 + 4.0 * sin(p.x * 3.0 + tempo * 0.5)));
            c += aurora * k * 0.5 * mix(vec3(0.12, 0.95, 0.60), vec3(0.55, 0.32, 1.0), smoothstep(y, y + 0.6, p.y));
          }
        }

        // Lua ao longe: cresce com a subida e, perto do fim, passa por cima
        float R = mix(0.09, 0.30, smoothstep(0.0, 0.95, alt));
        vec2 l = (p - vec2(0.2 * aspeto, 0.52 + fuga * 1.6)) / R; float dl = length(l);
        float crateras = smoothstep(0.27, 0.24, length(l - vec2(-0.38, 0.28))) + smoothstep(0.21, 0.18, length(l - vec2(0.34, -0.08)))
          + smoothstep(0.18, 0.15, length(l - vec2(-0.12, -0.52))) + smoothstep(0.14, 0.11, length(l - vec2(0.42, 0.50)));
        vec3 corLua = mix(vec3(1.0, 0.97, 0.86), vec3(0.89, 0.83, 0.70), min(1.0, crateras)) * (1.0 - 0.16 * smoothstep(0.3, 1.3, length(l + vec2(0.35, -0.35))));
        c += noite * vec3(0.42, 0.40, 0.30) * exp(-2.4 * max(0.0, dl - 1.0)) * step(1.0, dl);
        c = mix(c, corLua, smoothstep(1.0 + px / R, 1.0 - px / R, dl) * mix(0.55, 1.0, noite));

        if (noite > 0.0) { // Terra: um arco enorme cá em baixo, que vai encolhendo
          vec2 e = (p - terra.xy) / terra.z; float de = length(e);
          c += noite * vec3(0.22, 0.55, 1.0) * 0.75 * exp(-(de - 1.0) * terra.z * 5.0) * step(1.0, de);
          vec2 uv = e * terra.z * 1.5 + vec2(tempo * 0.012, 3.0);
          vec3 ct = mix(vec3(0.16, 0.50, 0.94), vec3(0.42, 0.80, 0.38), smoothstep(0.52, 0.55, 0.65 * ruido(uv * 2.0) + 0.35 * ruido(uv * 5.0)));
          ct = mix(ct, vec3(1.0), 0.85 * smoothstep(0.60, 0.66, ruido(uv * vec2(2.4, 6.0) + vec2(tempo * 0.03, 9.0))));
          ct *= 1.0 - 0.35 * smoothstep(0.5, 1.0, de) * smoothstep(3.0, 1.0, terra.z);
          c = mix(c, ct, noite * smoothstep(px / terra.z, -px / terra.z, de - 1.0));
        }

        // Colinas do jardim e bancos de nuvens: descem à medida que se sobe
        float chao = -sobe * 0.0358;
        c = mix(c, vec3(0.62, 0.87, 0.74), smoothstep(px, -px, p.y - chao - 0.13 - 0.07 * sin(p.x * 1.9 + 1.0) - 0.04 * sin(p.x * 4.3)));
        c = mix(c, vec3(0.52, 0.82, 0.48), smoothstep(px, -px, p.y - chao - 0.05 - 0.05 * sin(p.x * 2.7 + 4.0) - 0.03 * sin(p.x * 6.1)));
        for (int i = 0; i < ${BANCOS.length}; i++) for (int j = 0; j < 2; j++) {
          float f = float(j), a = p.x * 0.5 + float(i) * 1.7 + f * 0.37 + tempo * 0.004 * (1.0 + f);
          float y = (banco[i] - sobe) * (0.075 + 0.02 * f) - 0.12 * f + monte(a, 3.0, 0.16) + 0.6 * monte(a + 0.3, 7.0, 0.10);
          c = mix(c, corBanco[i] * (0.92 + 0.08 * f), (0.55 + 0.35 * f) * smoothstep(px, -px, p.y - y) * smoothstep(y - 1.0, y - 0.05, p.y));
        }
        gl_FragColor = vec4(c, 1.0);
      }`, u);
    return { m, u };
  }

  /* ======================= Trampolins ======================= */
  function estrela(funda = 0.36) {
    const f = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.48 : 1, a = PI / 2 + i * PI / 5; f[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); }
    f.closePath();
    const g = new THREE.ExtrudeGeometry(f, { depth: funda, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 2 }).translate(0, 0, -funda / 2);
    g.userData.propria = true;
    return g;
  }
  const volta = (n, f) => { for (let i = 0; i < n; i++) f((i / n) * 2 * PI, i); };
  const nuvem = (c1, c2) => (p) => volta(10, (a, i) => p('esfera', i % 2 ? c1 : c2, [cos(a) * 1.02, -0.26 - 0.12 * (i % 2), sin(a) * 0.86], [0.55, 0.42, 0.5]));
  // O que segura cada trampolim (a rede fica em y = 0). aro, rede, desenho = cores
  const TIPOS = {
    jardim: { aro: '#3a86ff', rede: '#27326f', desenho: '#ffd23f', fazer(p) {
      volta(8, (a) => p('cilindro', '#8d99b3', [cos(a) * 1.08, -0.31, sin(a) * 1.08], [0.045, 0.62, 0.045]));
      p('aro', '#8d99b3', [0, -0.56, 0], [1.1, 1.1, 0.4], { rot: [PI / 2, 0, 0] });
    } },
    balao: { aro: '#ff5a5f', rede: '#7a2140', desenho: '#ffd23f', extra: () => { const b = SOR.feira.balao('#ff5a5f', '#ffd23f'); b.position.y = -1.42; return b; } },
    balao2: { aro: '#6fdc7c', rede: '#1d5c49', desenho: '#ffffff', extra: () => { const b = SOR.feira.balao('#4cc9f0', '#ffffff'); b.position.y = -1.42; return b; } },
    nuvem: { aro: '#ff8fc8', rede: '#3f6fd0', desenho: '#ffffff', fazer: nuvem('#ffffff', '#e3f2ff') },
    algodao: { aro: '#ffd23f', rede: '#8a3f9e', desenho: '#ffffff', fazer: nuvem('#ffb3dc', '#ffd3ec') },
    ovni: { aro: '#3fe0c5', rede: '#27326f', desenho: '#7ff0d0', fazer(p) {
      p('esfera', '#b9c4ee', [0, -0.3, 0], [1.55, 0.34, 1.4]); p('esfera', '#7ff0d0', [0, -0.52, 0], [0.75, 0.42, 0.7], { luz: true });
      volta(12, (a) => p('bolinha', '#ffe27a', [cos(a) * 1.47, -0.28, sin(a) * 1.32], 0.1, { luz: true }));
    } },
    rocha: { aro: '#ff9f1c', rede: '#4b2f7a', desenho: '#ffd23f', fazer(p) {
      const pedra = new THREE.DodecahedronGeometry(1, 0);
      pedra.userData.propria = true;
      p(pedra, '#8d7fb5', [0, -0.72, 0], [1.2, 0.78, 1.05], { rot: [0.3, 0.4, 0] });
      for (const [x, y, r] of [[-0.5, -0.62, 0.24], [0.35, -0.85, 0.3], [0.7, -0.45, 0.16]]) p('esfera', '#6f6199', [x, y, 0.82], [r, r * 0.8, 0.1]);
      p(pedra, '#a396cc', [-1.5, -0.9, -0.2], 0.22); p(pedra, '#7a6ba6', [1.55, -1.05, 0.1], 0.17);
    } },
    ouro: { aro: '#ffc21f', rede: '#b84a12', desenho: '#fff3a0', fazer(p) { // mola gigante com asas
      for (let i = 0; i < 4; i++) p('aro', i % 2 ? '#e8ecfa' : '#aeb9dc', [0, -0.24 - i * 0.2, 0], [0.62, 0.62, 0.8], { rot: [PI / 2, 0, 0] });
      p('disco', '#ff9f1c', [0, -1.08, 0], [0.95, 0.18, 0.95]); p('disco', '#ffd23f', [0, -1.0, 0], [1, 0.06, 1]);
      for (const l of [-1, 1]) for (let i = 0; i < 3; i++) p('esfera', i % 2 ? '#fff3c8' : '#ffffff', [l * (1.5 + 0.2 * i), -0.28 + 0.13 * i, 0], [0.52 - 0.1 * i, 0.13, 0.26], { rot: [0, 0, l * (0.35 + 0.2 * i)] });
    } },
  };
  const ZONAS = [[0.2, ['balao', 'balao2']], [0.4, ['nuvem']], [0.6, ['algodao', 'nuvem']], [2, ['ovni', 'rocha']]];
  const tipo = (altura, i) => { const t = ZONAS.find(([ate]) => altura < ate)[1]; return t[i % t.length]; };

  /** Rede em funil: esticada fica plana e, com o peso do boneco, desce ao meio. */
  let geoRede = null, geoEstrela = null;
  function trampolim() {
    const g = new THREE.Group(), feitos = {};
    geoRede = geoRede || new THREE.LatheGeometry([[0.001, -1], [0.3, -0.93], [0.55, -0.62], [0.8, -0.26], [1.04, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 36);
    geoEstrela = geoEstrela || (() => { const e = estrela(0.02); e.userData.propria = false; return e.rotateX(-PI / 2); })();
    const rede = new THREE.Mesh(geoRede, new THREE.MeshToonMaterial({ side: THREE.DoubleSide })), desenho = new THREE.Mesh(geoEstrela, new THREE.MeshBasicMaterial({ fog: false }));
    rede.material.userData.proprio = desenho.material.userData.proprio = true;
    desenho.scale.setScalar(0.42);
    g.add(rede, desenho);
    const lampadas = [0, 1, 2, 3].map((i) => {
      const a = PI * (0.24 + i * 0.173), m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial({ fog: false }));
      m.position.set(-cos(a) * 1.22, 0.02, sin(a) * 1.22);
      m.geometry.userData.propria = m.material.userData.proprio = true;
      g.add(m);
      return m;
    });
    let atual = null;
    return {
      g,
      usar(nome) {
        const T = TIPOS[nome];
        if (!feitos[nome]) {
          const f = new THREE.Group(), p = SOR.pincel(f);
          p('aro', T.aro, [0, 0, 0], [1.13, 1.13, 0.95], { rot: [PI / 2, 0, 0] });
          volta(10, (a) => p('bolinha', '#ffffff', [cos(a) * 1.13, 0.05, sin(a) * 1.13], [0.17, 0.13, 0.17]));
          if (T.fazer) T.fazer(p);
          feitos[nome] = SOR.fundir(f);
          if (T.extra) feitos[nome].add(T.extra());
          g.add(feitos[nome]);
        }
        if (atual) feitos[atual].visible = false;
        atual = nome;
        feitos[nome].visible = true;
        rede.material.color.set(T.rede);
        desenho.material.color.set(T.desenho);
        for (const l of lampadas) l.visible = nome === 'ouro';
        this.acender(0);
        this.afundar(0);
      },
      /** m = quantos metros o meio da rede desce (negativo = vibra para cima). */
      afundar(m) { rede.scale.y = abs(m) < 0.02 ? 0.02 : m; desenho.position.y = 0.035 - m * 0.95; },
      /** Trampolim dourado: acende n das quatro lâmpadas. */
      acender(n) { lampadas.forEach((l, i) => { l.material.color.set(i < n ? '#fff6b0' : '#8a5a1c'); l.scale.setScalar(i < n ? 1.25 : 1); }); },
    };
  }

  /* ======================= Jardim ======================= */
  function jardim() {
    const g = new THREE.Group(), p = SOR.pincel(g), y = CHAO;
    const casa = (x, z, t, parede, telhado, giro = 0) => {
      const c = new THREE.Group(), q = SOR.pincel(c);
      q('caixa', parede, [0, 1.2, 0], [3.4, 2.4, 2.8]); q('prisma', telhado, [0, 2.95, 0], [2.35, 1.15, 3.3]);
      q('caixa', '#8a5a34', [0.7, 0.8, 1.42], [0.75, 1.6, 0.08]); q('caixa', '#8fd8ff', [-0.75, 1.35, 1.42], [0.9, 0.8, 0.08]); q('caixa', '#ffffff', [-0.75, 1.35, 1.45], [0.08, 0.8, 0.08]);
      q('caixa', '#c9653a', [0.95, 3.3, -0.3], [0.42, 1.2, 0.42]);
      c.position.set(x, y, z); c.scale.setScalar(t); c.rotation.y = giro;
      g.add(c);
    };
    const arvore = (x, z, t, cor, forma = 'esfera') => {
      p('cilindro', '#8a5a34', [x, y + 0.8 * t, z], [0.16 * t, 1.6 * t, 0.16 * t]);
      for (const [dx, dy, r] of [[0, 2.3, 1], [-0.65, 1.85, 0.72], [0.65, 1.95, 0.76]]) p(forma, cor, [x + dx * t, y + dy * t, z + 0.1 * dy], r * t);
    };
    p('disco', '#86dd62', [0, y - 0.1, -25], [62, 0.2, 62]);
    for (let i = 0; i < 7; i++) p('caixa', '#93e671', [-9 + i * 3, y + 0.012, -1.4], [1.5, 0.02, 11]); // relva cortada às riscas
    for (let i = 0; i < 44; i++) p('caixa', '#ffffff', [-14 + i * 0.65, y + 0.42, -7.2], [0.3, 0.84 + 0.1 * (i % 2), 0.07]);
    for (const h of [0.3, 0.62]) p('caixa', '#e6edf7', [0, y + h, -7.26], [28.6, 0.1, 0.06]);
    casa(-6.6, -10.6, 1.35, '#fff1d6', '#ff5a5f', 0.25);
    arvore(5.4, -8.6, 1.25, '#4fc25f'); arvore(9.2, -10.5, 1.6, '#3fae53'); arvore(-11.8, -9.4, 1.4, '#6fd066'); arvore(1.4, -11.5, 1.2, '#8fd94f');
    p('disco', '#ffffff', [-4.1, y + 0.14, -2.2], [1.25, 0.3, 1.25]); p('disco', '#4cc9f0', [-4.1, y + 0.2, -2.2], [1.1, 0.3, 1.1]); // piscina
    p('esfera', '#ffd23f', [-4.4, y + 0.44, -2.1], 0.19); p('esfera', '#ffd23f', [-4.3, y + 0.68, -2.05], 0.12); p('cone', '#ff8c2e', [-4.15, y + 0.67, -2.02], [0.05, 0.12, 0.05], { rot: [0, 0, -PI / 2] });
    // Telescópio apontado à Lua
    for (const a of [0, 2.1, 4.2]) p('cilindro', '#8a5a34', [3.6 + cos(a) * 0.28, y + 0.55, -1.8 + sin(a) * 0.28], [0.04, 1.15, 0.04], { rot: [-sin(a) * 0.45, 0, cos(a) * 0.45] });
    p('cilindro', '#3a86ff', [3.6, y + 1.35, -1.8], [0.15, 1.05, 0.15], { rot: [-0.3, 0, -0.75] }); p('cilindro', '#ffffff', [3.97, y + 1.69, -1.92], [0.19, 0.2, 0.19], { rot: [-0.3, 0, -0.75] });
    for (const [x, z, c] of [[-1.9, -5.8, '#ff5a5f'], [-1.2, -6.1, '#ffd23f'], [1.9, -5.9, '#ff8fc8'], [2.6, -6.2, '#ffffff'], [6.6, -5.6, '#b48cff'], [-8.2, -5.9, '#ff8fc8'], [7.3, -6, '#ffd23f']]) { p('cilindro', '#3fae53', [x, y + 0.2, z], [0.03, 0.4, 0.03]); p('bolinha', c, [x, y + 0.45, z], [0.17, 0.17, 0.1]); }
    // A vila à volta, que se vê ao subir
    p('caixa', '#8d99b3', [0, y + 0.02, -17], [120, 0.03, 2.6]); for (let i = -14; i <= 14; i++) p('caixa', '#ffffff', [i * 3.4, y + 0.04, -17], [1.4, 0.03, 0.14]);
    const telhados = ['#ff5a5f', '#3a86ff', '#ffab4a', '#7b3fe4', '#2fb457'], paredes = ['#fff1d6', '#ffe0ec', '#e4f6ff', '#ffffff'];
    [[-22, -23], [-14, -24], [-4, -22], [5, -24], [14, -22], [23, -25], [-29, -33], [-18, -36], [-7, -34], [4, -38], [15, -34], [27, -37], [-36, -47], [-12, -50], [9, -52], [33, -49]]
      .forEach(([x, z], i) => casa(x, z, 1.15, paredes[i % 4], telhados[i % 5], (i % 3 - 1) * 0.3));
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 16 + (i * 7) % 40; arvore(cos(a) * r * 1.1, -20 - abs(sin(a)) * r, 1.1 + (i % 4) * 0.2, ['#4fc25f', '#3fae53', '#7fd45a', '#ffb347'][i % 4], 'bolinha'); }
    p('disco', '#4cc9f0', [19, y + 0.03, -43], [7.5, 0.05, 5]); p('disco', '#ffe3a3', [19, y + 0.02, -43], [8.4, 0.05, 5.8]);
    return SOR.fundir(g);
  }

  /* ======================= Coisas pelo caminho ======================= */
  const olhos = (p, y, z, afasta = 0.13, r = 0.06) => { for (const l of [-1, 1]) p('bolinha', '#1b1b2b', [l * afasta, y, z], [r, r * 1.3, r * 0.6]); };
  const OBJETOS = {
    papagaio(p) { // de papel
      p('caixa', '#ff5a5f', [0, 0, 0], [0.9, 0.9, 0.04], { rot: [0, 0, PI / 4] }); p('caixa', '#ffd23f', [0, 0, 0.02], [0.45, 0.45, 0.04], { rot: [0, 0, PI / 4] });
      for (let i = 0; i < 6; i++) p('prisma', ['#4cc9f0', '#ffd23f', '#6fdc7c'][i % 3], [0.12 * sin(i * 1.4), -0.85 - i * 0.3, 0], [0.13, 0.16, 0.03]);
    },
    castelo(p) {
      volta(11, (a, i) => p('esfera', i % 2 ? '#ffffff' : '#e3f2ff', [cos(a) * 1.9, -0.25, sin(a) * 0.8], [0.95, 0.62, 0.75]));
      p('caixa', '#f6e9ff', [0, 1, -0.2], [2.2, 1.6, 1]); p('caixa', '#7a4a24', [0, 0.75, 0.33], [0.6, 1, 0.06]);
      for (const [x, h, c] of [[-1.25, 2.6, '#ff8fc8'], [1.25, 2.6, '#ff8fc8'], [0, 3.6, '#b48cff']]) { p('cilindro', '#ffffff', [x, h / 2 + 0.1, -0.2], [0.42, h, 0.42]); p('cone', c, [x, h + 0.62, -0.2], [0.62, 1.1, 0.62]); p('caixa', '#5b4aa8', [x, h * 0.72, 0.21], [0.16, 0.34, 0.06]); }
      p('caixa', '#ffd23f', [0.28, 4.95, -0.2], [0.5, 0.28, 0.04]); p('cilindro', '#ffffff', [0, 4.8, -0.2], [0.03, 0.8, 0.03]);
    },
    arcoiris(p) { ['#ff5a5f', '#ffab4a', '#ffe066', '#6fdc7c', '#4cc9f0', '#b48cff'].forEach((c, i) => p(new THREE.TorusGeometry(8.4 - i * 0.62, 0.32, 6, 40, PI), c, [0, 0, 0], 1, { luz: true }).geometry.userData.propria = true); },
    aviao(p) { // de passageiros, a voar para +x
      p('cilindro', '#ffffff', [0, 0, 0], [0.52, 3.6, 0.52], { rot: [0, 0, PI / 2] }); p('esfera', '#ffffff', [1.8, 0, 0], [0.75, 0.52, 0.52]); p('cone', '#ffffff', [-2.3, 0.08, 0], [0.5, 1.1, 0.5], { rot: [0, 0, PI / 2] });
      p('caixa', '#ff5a5f', [0, -0.16, 0], [3.9, 0.14, 1.06]); p('caixa', '#27506e', [2.18, 0.17, 0], [0.3, 0.17, 0.72]);
      p('caixa', '#cfd9ff', [0.1, -0.18, 0], [0.95, 0.09, 5.4], { rot: [0, 0.0, 0] }); p('caixa', '#ff5a5f', [-2.35, 0.72, 0], [0.75, 1.05, 0.1], { rot: [0, 0, 0.35] }); p('caixa', '#cfd9ff', [-2.4, 0.16, 0], [0.55, 0.07, 1.9]);
      for (let i = 0; i < 7; i++) p('bolinha', '#5cc8ff', [-1.3 + i * 0.42, 0.14, 0.5], [0.12, 0.13, 0.05]);
      for (const z of [-1.5, 1.5]) p('cilindro', '#8d99b3', [0.35, -0.42, z], [0.2, 0.75, 0.2], { rot: [0, 0, PI / 2] });
    },
    paraquedista(p) {
      ['#ff5a5f', '#ffffff', '#4cc9f0', '#ffffff', '#ffd23f'].forEach((c, i) => p('meia', c, [(i - 2) * 0.52, 1.75 - 0.13 * abs(i - 2) ** 1.5, 0], [0.46, 0.62, 0.95]));
      for (const x of [-1, -0.4, 0.4, 1]) p('caixa', '#ffffff', [x * 0.55, 1.12, 0], [0.025, 1.5, 0.025], { rot: [0, 0, -x * 0.62] });
    },
    sonda(p) { p('esfera', '#e8ecfa', [0, 1.4, 0], [1.05, 1.2, 1.05]); p('cone', '#cfd6ea', [0, 0.05, 0], [0.42, 0.5, 0.42], { rot: [PI, 0, 0] }); p('caixa', '#8d99b3', [0, -0.75, 0], [0.03, 1.2, 0.03]); p('caixa', '#ff9f1c', [0, -1.45, 0], [0.5, 0.42, 0.42]); p('bolinha', '#ff3d43', [0, -1.18, 0.1], 0.08, { luz: true }); },
    satelite(p) {
      p('caixa', '#ffcf4a', [0, 0, 0], [0.75, 0.9, 0.7]); p('caixa', '#e8ecfa', [0, 0.05, 0.37], [0.45, 0.5, 0.05]);
      for (const l of [-1, 1]) { p('caixa', '#8d99b3', [l * 0.55, 0, 0], [0.4, 0.08, 0.08]); p('caixa', '#3a5bd9', [l * 1.5, 0, 0], [1.6, 0.8, 0.06]); for (let i = 0; i < 4; i++) p('caixa', '#9fb8ff', [l * (0.9 + i * 0.4), 0, 0.035], [0.04, 0.8, 0.02]); }
      p('meia', '#ffffff', [0, 0.6, 0.1], [0.42, 0.24, 0.42], { rot: [PI + 0.4, 0, 0] }); p('bolinha', '#ff3d43', [0, 0.85, 0.2], 0.08, { luz: true });
    },
    estacao(p) {
      p('cilindro', '#e8ecfa', [0, 0, 0], [0.62, 4.4, 0.62], { rot: [0, 0, PI / 2] }); p('cilindro', '#ffffff', [0, 0, 0], [0.5, 2.8, 0.5]); p('esfera', '#ffcf4a', [0, 1.4, 0], 0.52); p('esfera', '#8d99b3', [0, -1.4, 0], 0.5);
      for (const x of [-1.7, 1.7]) p('cilindro', '#8d99b3', [x, 0, 0], [0.67, 0.16, 0.67], { rot: [0, 0, PI / 2] });
      for (const l of [-1, 1]) for (const s of [-1, 1]) { p('caixa', '#3a5bd9', [l * 3.5, s * 1.05, 0], [2.1, 1.5, 0.06]); p('caixa', '#9fb8ff', [l * 3.5, s * 1.05, 0.04], [0.05, 1.5, 0.02]); }
      for (const l of [-1, 1]) p('caixa', '#8d99b3', [l * 2.6, 0, 0], [1.6, 0.1, 0.1]);
      for (let i = 0; i < 5; i++) p('bolinha', '#ffe27a', [-1.2 + i * 0.6, 0.1, 0.6], [0.13, 0.13, 0.05], { luz: true });
    },
    planeta(p) { p('esfera', '#ffab6b', [0, 0, 0], 2.5); for (const [y, h, c] of [[1.0, 0.34, '#ffcf9a'], [0.05, 0.5, '#f0854a'], [-1.2, 0.3, '#ffcf9a']]) { const r = Math.sqrt(6.25 - y * y); p('cilindro', c, [0, y, 0], [r + 0.02, h, r + 0.02]); } for (const [r, c] of [[3.6, '#ffe0b8'], [4.2, '#d98cc0']]) { const a = p(new THREE.TorusGeometry(r, 0.2, 5, 56), c, [0, 0, 0], [1, 1, 0.3], { rot: [PI / 2 - 0.32, 0.22, 0] }); a.geometry.userData.propria = true; } },
    planeta2(p) { p('esfera', '#7fd6ff', [0, 0, 0], 1.5); for (const [x, y, r] of [[-0.5, 0.5, 0.42], [0.55, -0.2, 0.5], [-0.2, -0.8, 0.34]]) p('esfera', '#4aa8ea', [x, y, 1.12], [r, r * 0.6, 0.4]); },
    astronauta(p) {
      p('esfera', '#ffffff', [0, 0, 0], [0.42, 0.5, 0.36]); p('esfera', '#ffffff', [0, 0.72, 0], 0.42); p('esfera', '#27506e', [0, 0.74, 0.14], [0.33, 0.28, 0.31]); p('bolinha', '#ffffff', [-0.13, 0.84, 0.42], [0.07, 0.05, 0.03], { luz: true });
      p('caixa', '#cfd6ea', [0, 0.08, -0.38], [0.62, 0.72, 0.28]); p('caixa', '#ff5a5f', [0, 0.06, 0.34], [0.26, 0.16, 0.06]);
      for (const l of [-1, 1]) { p('cilindro', '#ffffff', [l * 0.55, 0.32, 0.05], [0.13, 0.62, 0.13], { rot: [0, 0, l * -0.9] }); p('esfera', '#ff9f1c', [l * 0.8, 0.52, 0.08], 0.16); p('cilindro', '#ffffff', [l * 0.2, -0.66, 0.05], [0.15, 0.6, 0.15], { rot: [0.3 * l, 0, l * 0.12] }); p('esfera', '#8d99b3', [l * 0.24, -0.98, 0.1 - 0.12 * l], [0.17, 0.12, 0.22]); }
    },
    foguetao(p) {
      p('cilindro', '#ffffff', [0, 0, 0], [0.6, 2.2, 0.6]); p('cone', '#ff5a5f', [0, 1.65, 0], [0.62, 1.15, 0.62]); p('esfera', '#ff5a5f', [0, -1.1, 0], [0.6, 0.3, 0.6]);
      p('disco', '#ffd23f', [0, 0.35, 0.56], [0.33, 0.12, 0.33], { rot: [PI / 2, 0, 0] }); p('disco', '#5cc8ff', [0, 0.35, 0.6], [0.24, 0.12, 0.24], { rot: [PI / 2, 0, 0] });
      volta(3, (a) => p('caixa', '#ff5a5f', [sin(a + 0.5) * 0.72, -0.95, cos(a + 0.5) * 0.72], [0.1, 0.95, 0.62], { rot: [0, a + 0.5, 0] }));
      p('cone', '#ff9f1c', [0, -1.75, 0], [0.42, 1.1, 0.42], { rot: [PI, 0, 0], luz: true }); p('cone', '#ffe27a', [0, -1.6, 0], [0.25, 0.75, 0.25], { rot: [PI, 0, 0], luz: true });
    },
    ovni(p) { p('esfera', '#9fb0ff', [0, 0, 0], [1.5, 0.36, 1.5]); p('esfera', '#dfe5ff', [0, 0.12, 0], [1, 0.3, 1]); volta(10, (a) => p('bolinha', '#ffe27a', [cos(a) * 1.4, 0, sin(a) * 1.4], 0.11, { luz: true })); extraterrestre(p, 0, 0.25, 0, '#6fdc7c'); },
    sorridente(p) { const e = estrela(0.4); p(e, '#ffd23f', [0, 0, 0], 0.75); olhos(p, 0.08, 0.27, 0.17, 0.07); p('arco', '#1b1b2b', [0, -0.08, 0.28], [0.13, 0.11, 0.08], { rot: [0, 0, PI] }); for (const l of [-1, 1]) p('bolinha', '#ff8fc8', [l * 0.3, -0.06, 0.26], [0.09, 0.06, 0.03]); },
  };
  function extraterrestre(p, x, y, z, cor) {
    p('esfera', cor, [x, y + 0.42, z], [0.3, 0.42, 0.28]); p('esfera', cor, [x, y + 0.98, z], [0.4, 0.34, 0.34]);
    for (const l of [-1, 1]) {
      p('esfera', '#ffffff', [x + l * 0.16, y + 1.02, z + 0.26], [0.13, 0.15, 0.1]); p('bolinha', '#1b1b2b', [x + l * 0.15, y + 1.01, z + 0.35], [0.06, 0.08, 0.04]);
      p('cilindro', cor, [x + l * 0.16, y + 1.38, z], [0.03, 0.3, 0.03], { rot: [0, 0, l * -0.35] }); p('bolinha', '#ffd23f', [x + l * 0.22, y + 1.55, z], 0.08, { luz: true });
      p('cilindro', cor, [x + l * 0.4, y + 0.62, z], [0.07, 0.42, 0.07], { rot: [0, 0, l * -0.9] }); p('esfera', cor, [x + l * 0.13, y + 0.05, z + 0.06], [0.13, 0.1, 0.18]);
    }
    p('arco', '#1b1b2b', [x, y + 0.86, z + 0.32], [0.09, 0.06, 0.06], { rot: [0, 0, PI] });
  }
  const fazer = (nome) => { const g = new THREE.Group(); OBJETOS[nome](SOR.pincel(g)); return SOR.fundir(g); };
  // [o quê, altura 0..1, x, z, tamanho, giro, como se mexe]
  const CAMINHO = [
    ['papagaio', 0.045, 5.6, -5, 1, 0.3, 'abana'], ['papagaio', 0.09, -6.8, -7, 1.2, -0.3, 'abana'],
    ['castelo', 0.315, -8.4, -11, 1.5, 0.3, 'boia'], ['arcoiris', 0.2, 1, -17, 1.15, 0, ''],
    ['aviao', 0.24, 0, -10, 1.1, 0, 'passa'], ['aviao', 0.4, 0, -13, 1.4, 0, 'passa'],
    ['paraquedista', 0.36, 6.4, -4.5, 1.15, -0.2, 'boia'], ['sonda', 0.49, -6.2, -6, 1.1, 0, 'boia'], ['sonda', 0.55, 7.6, -10, 1.3, 0, 'boia'],
    ['sorridente', 0.58, 5.6, -5, 1, -0.2, 'boia'], ['satelite', 0.63, -6.6, -7, 1.2, 0.5, 'roda'], ['foguetao', 0.67, 7.4, -8, 1.5, 0, 'sobe'],
    ['astronauta', 0.71, -5.4, -3.6, 1.25, 0.4, 'gira'], ['estacao', 0.755, 7.5, -13, 1.35, -0.3, 'boia'], ['sorridente', 0.77, -7, -8, 1.3, 0.2, 'boia'],
    ['planeta', 0.83, -9.6, -15, 1.25, 0, 'boia'], ['satelite', 0.85, 6.6, -6, 1, -0.5, 'roda'], ['ovni', 0.9, 6.4, -5.4, 1.25, 0, 'ovni'],
    ['planeta2', 0.94, 9.4, -14, 1.2, 0.3, 'boia'], ['sorridente', 0.93, -5.6, -4.6, 0.95, 0.2, 'boia'],
  ];
  const BALOES = [[0.06, 8, -13, '#4cc9f0', '#ffffff'], [0.105, -8.2, -11, '#b48cff', '#ffe066'], [0.15, 7.2, -8, '#ff8fc8', '#ffffff'], [0.2, -7.4, -7.5, '#6fdc7c', '#ffffff'], [0.255, 9.5, -14, '#ff5a5f', '#ffd23f']];

  /** A Lua onde se aterra: pequena e redonda, com bandeira e dois habitantes. O cimo fica em (0, 0, 0). */
  const RAIO_LUA = 3.4;
  function lua() {
    const g = new THREE.Group(), bola = new THREE.Group(), p = SOR.pincel(bola), R = RAIO_LUA;
    const grande = new THREE.SphereGeometry(R, 48, 32);
    grande.userData.propria = true;
    p(grande, '#fff3d0', [0, -R, 0]);
    for (const [a, b, r] of [[0.55, 0.35, 0.62], [-0.62, 0.15, 0.5], [0.1, 0.75, 0.72], [-0.85, 0.8, 0.55], [1.0, 0.95, 0.5], [-0.3, 1.25, 0.6], [0.6, 1.45, 0.45], [1.45, 0.4, 0.5], [-1.45, 0.35, 0.6]]) {
      // a = para o lado, b = para baixo e para a frente
      const n = new THREE.Vector3(sin(a), cos(a) * cos(b + 0.25), cos(a) * sin(b + 0.25) + 0.05).normalize();
      for (const [c, k, s] of [['#ead9a8', 1, 0.985], ['#d8c48e', 0.78, 0.998]]) { const m = p('disco', c, [n.x * R * s, n.y * R * s - R, n.z * R * s], [r * k, 0.08, r * k]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); }
    }
    p('cilindro', '#ffffff', [-1.15, 0.72, -0.4], [0.04, 1.9, 0.04]); p('caixa', '#ff5a5f', [-0.72, 1.4, -0.4], [0.82, 0.5, 0.05]); p('esfera', '#ffcf4a', [-1.15, 1.7, -0.4], 0.09);
    const e = estrela(0.1); p(e, '#ffffff', [-0.72, 1.4, -0.36], 0.17);
    g.add(SOR.fundir(bola));
    const gente = [[0.42, '#6fdc7c'], [-0.62, '#ff8fc8']].map(([a, cor]) => {
      const x = new THREE.Group();
      extraterrestre(SOR.pincel(x), 0, 0, 0, cor);
      const f = SOR.fundir(x);
      f.userData.lugar = [sin(a) * R, cos(a) * R - R, 0.35, -a];
      f.scale.setScalar(0.95);
      g.add(f);
      return f;
    });
    return { g, gente };
  }

  /* ======================= Tudo junto ======================= */
  function criar(topo) {
    const g = new THREE.Group(), ceu = fundo(topo), chao = jardim(), { g: luaG, gente } = lua();
    luaG.visible = false;
    g.add(ceu.m, chao, luaG);
    const coisas = [{ o: chao, y: 0, fixa: true }];
    const juntar = (o, a, x, z, tam, giro, mexe) => {
      const c = { o, x, y: a * topo, z, giro, mexe, f: random() * 9 };
      o.position.set(x, c.y, z); o.scale.setScalar(tam); o.rotation.y = giro;
      coisas.push(c);
      g.add(o);
      return c;
    };
    for (const [nome, ...r] of CAMINHO) juntar(fazer(nome), ...r);
    for (const [a, x, z, c1, c2] of BALOES) juntar(SOR.feira.balao(c1, c2), a, x, z, 1.7, x, 'boia');
    const urso = SOR.premios.modelo('urso'), queda = coisas.find((c) => c.y === 0.36 * topo); // o urso do paraquedas
    urso.scale.setScalar(4); urso.position.y = -0.1;
    queda.o.add(urso);

    // Nuvens: brancas, depois cor de rosa ao pôr do sol e roxas à noite
    const N = 34, BOLAS = 6, nuvens = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshToonMaterial({ emissive: '#8fb0d8', emissiveIntensity: 0.4 }), N * BOLAS);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), cor = new THREE.Color();
    for (let n = 0; n < N; n++) {
      const a = 0.09 + 0.5 * (n + random() * 0.6) / N, z = entre(-15, -3.5), lado = n % 2 ? 1 : -1, x = lado * entre(3.6 - z * 0.25, 7 - z * 0.75), tam = entre(0.65, 1.25) * (1 - z * 0.03);
      for (let i = 0; i < BOLAS; i++) {
        const k = i / (BOLAS - 1) - 0.5, r = tam * (0.95 - abs(k) * 0.95 + 0.2 * random());
        nuvens.setMatrixAt(n * BOLAS + i, M.compose(V.set(x + k * tam * 4, a * topo + 0.25 * r + (i % 2) * 0.12 * tam, z + 0.3 * (i % 2)), Q, S.set(r, r * 0.8, r * 0.8)));
        nuvens.setColorAt(n * BOLAS + i, cor.set('#ffffff').lerp(new THREE.Color('#ffc4bd'), parte(a, 0.3, 0.42)).lerp(new THREE.Color('#8f7fd0'), parte(a, 0.47, 0.58)));
      }
    }
    // Asteroides
    const pedras = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshToonMaterial({ color: '#8d7fb5' }), 34);
    for (let i = 0; i < 34; i++) {
      const z = entre(-15, -3), lado = i % 2 ? 1 : -1, r = entre(0.14, 0.62);
      Q.setFromEuler(new THREE.Euler(random() * 6, random() * 6, 0));
      pedras.setMatrixAt(i, M.compose(V.set(lado * entre(3.8 - z * 0.2, 8 - z * 0.7), entre(0.64, 1.03) * topo, z), Q, S.set(r, r * entre(0.7, 1), r)));
    }
    // Riscos do vento nos saltos gigantes: caem à volta da câmara
    const vento = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 1, 0.03), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }), 30);
    const riscos = Array.from({ length: 30 }, () => ({ x: entre(-7, 7), y: entre(-6, 6), z: entre(-3, 3), l: entre(1.4, 3.4) }));
    Q.identity();
    for (const m of [nuvens, pedras, vento]) { m.geometry.userData.propria = m.material.userData.proprio = true; m.frustumCulled = false; g.add(m); }

    const T = [0, 0, 0]; // Terra: x, y, raio
    return {
      g, festa: 0,
      porLua(x) { luaG.position.set(x, topo, 0); luaG.visible = true; },
      animar(t, dt, y, x, batida, ar = 0) {
        const alt = SOR.utils.limitar(y / topo, 0, 1), u = ceu.u;
        u.alt.value = alt; u.sobe.value = max(0, y); u.tempo.value = t; u.aspeto.value = innerWidth / innerHeight;
        u.fuga.value = parte(alt, 0.9, 0.985);
        const i = max(1, CORES.findIndex(([a]) => a >= alt)), [a0, c0, b0] = CORES[i - 1], [a1, c1, b1] = CORES[i], k = (alt - a0) / (a1 - a0);
        u.cima.value.lerpColors(c0, c1, k); u.baixo.value.lerpColors(b0, b1, k);
        // A Terra encolhe cá em baixo e, já na Lua, vê-se inteira à esquerda
        const perto = parte(alt, 0.93, 1);
        T[2] = 0.5 + 9 * exp(-(alt - 0.5) * 7.2); T[0] = -0.56 * u.aspeto.value * perto; T[1] = -0.66 - T[2] + 0.95 * perto;
        u.terra.value.set(...T);

        for (const c of coisas) {
          const z = c.o.position.z;
          c.o.visible = c.fixa ? y < 30 : abs(c.y - y) < (8 - z) * 0.5 + 6;
          if (!c.o.visible || c.fixa || !c.mexe) continue;
          const s = sin(t * 0.8 + c.f), o = c.o;
          if (c.mexe === 'boia') { o.position.y = c.y + 0.25 * s; o.rotation.z = 0.05 * s; }
          if (c.mexe === 'abana') { o.position.set(c.x + 0.4 * s, c.y + 0.25 * sin(t * 1.7 + c.f), z); o.rotation.z = 0.35 * sin(t * 1.3 + c.f); }
          if (c.mexe === 'passa') { const k = ((t * 0.075 + c.f) % 1) * 2 - 1; o.position.x = k * 21; o.position.y = c.y + 0.5 * k; o.rotation.z = 0.05; }
          if (c.mexe === 'roda') { o.rotation.y = c.giro + t * 0.35; o.rotation.z = 0.25; o.position.y = c.y + 0.2 * s; }
          if (c.mexe === 'gira') { o.rotation.z = t * 0.22 + c.f; o.position.y = c.y + 0.5 * s; }
          if (c.mexe === 'sobe') o.position.y = c.y - 9 + ((t * 2.6 + c.f) % 24); // o foguetão vai e volta a passar
          if (c.mexe === 'ovni') { o.position.set(c.x + 0.7 * sin(t * 0.9), c.y + 0.3 * sin(t * 2.1), z); o.rotation.z = -0.16 * cos(t * 0.9); }
        }
        nuvens.visible = alt < 0.72; pedras.visible = alt > 0.5;
        if (luaG.visible) for (const e of gente) {
          const [ex, ey, ez, giro] = e.userData.lugar, pulo = this.festa * abs(sin(batida * PI));
          e.position.set(ex, ey + 0.5 * pulo, ez); e.rotation.set(0, 0.35 * sin(batida * PI / 2) * this.festa, giro * 0.7);
        }
        vento.visible = ar > 0.02;
        if (vento.visible) {
          vento.material.opacity = 0.5 * ar;
          riscos.forEach((r, n) => { r.y -= dt * 0.026 * (0.6 + ar); if (r.y < -7) { r.y += 14; r.x = entre(-7, 7); } vento.setMatrixAt(n, M.compose(V.set(x + r.x, y + r.y, r.z), Q, S.set(1, r.l * ar, 1))); });
          vento.instanceMatrix.needsUpdate = true;
        }
      },
      libertar() { SOR.libertar(g); g.clear(); },
    };
  }

  return { criar, trampolim, tipo, estrela, extraterrestre };
})();
