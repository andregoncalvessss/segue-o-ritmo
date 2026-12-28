/*
 * passeio360.js — O mundo que aparece no vídeo 360º do Passeio de Balão (assets/360/passeio.mp4).
 *
 * É uma Viana do Castelo de brincar, vista de um balão ao fim da tarde: a foz do Lima, a ponte Eiffel com o comboio, o casario,
 * o navio-hospital no cais, a praia do Cabedelo com as velas de kitesurf e o templo de Santa Luzia no alto do monte.
 *
 * Porquê um vídeo e não a cena ao vivo: são milhares de casas, pinheiros e ondas com sombras, e um telemóvel dentro de uns óculos
 * de cartão não os desenhava duas vezes (uma por olho) sem soluços. Em vídeo, qualquer aparelho os mostra.
 *
 * Abre-se em ferramentas/passeio360.html, que mostra o passeio ao vivo. Para filmar, ferramentas/filmar_passeio.py pede as
 * imagens uma a uma (window.imagem360(i)) e junta-as com o ffmpeg. Tudo o que se mexe dá uma volta certa em DURACAO segundos:
 * o fim do vídeo encaixa no princípio.
 */
SOR.passeio360 = (function () {
  const THREE = AFRAME.THREE, { sin, cos, PI, abs, min, max, hypot, exp, floor } = Math, VOLTA = 2 * PI;
  const DURACAO = 40;
  let semente = 7;
  const acaso = (a = 0, b = 1) => { semente = (semente * 16807) % 2147483647; return a + (semente / 2147483647) * (b - a); };
  const um = (lista) => lista[floor(acaso(0, lista.length))];
  const suave = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  /* ---------------- Terreno: x para nascente, −z para norte ---------------- */
  const costa = (z) => -150 + 16 * sin(z * 0.021 + 1) + (z > 60 ? (z - 60) * 0.12 : 0);      // onde acaba a terra e começa o mar
  const margemN = (x) => 18 + 5 * sin(x * 0.03) + 7 * suave(120, 330, x), margemS = (x) => 88 + 6 * sin(x * 0.026 + 2) - 12 * suave(150, 360, x);
  function altura(x, z) {
    const mar = suave(-7, 16, x - costa(z)), rio = z > margemN(x) && z < margemS(x) ? -1 : min(1, min(abs(z - margemN(x)), abs(z - margemS(x))) / 9);
    let h = -2.2 + 4.4 * mar;
    if (rio < 0) h = min(h, -2.2); else h = min(h, -0.4 + 2.6 * rio);
    const monte = (cx, cz, r, a) => a * exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
    if (z < margemN(x)) h += (monte(15, -215, 92, 74) + monte(150, -270, 120, 62) + monte(-95, -290, 90, 44) + monte(290, -190, 110, 56)) * suave(12, 70, margemN(x) - z) * mar;
    else h += (monte(120, 320, 130, 40) + monte(290, 250, 120, 46) + monte(-10, 380, 110, 26)) * suave(10, 90, z - margemS(x)) * mar;
    return h;
  }
  const naVila = (x, z) => x > -118 && x < 100 && z < margemN(x) - 9 && z > -92 + 0.0006 * (x + 10) ** 2;

  function terreno() {
    const N = 450, L = 900, g = new THREE.PlaneGeometry(L, L, N, N).rotateX(-PI / 2), p = g.attributes.position, cor = new Float32Array(p.count * 3), c = new THREE.Color(), d = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = altura(x, z), mancha = 0.5 + 0.5 * sin(x * 0.07 + 2 * sin(z * 0.05)) * sin(z * 0.06);
      p.setY(i, h);
      const areia = z > 80 ? 26 : z < -30 ? 10 : 5, perto = x - costa(z);
      if (h < 1.0 || (perto < areia && h < 6)) c.set('#f6dfa4');
      else if (naVila(x, z)) c.set('#dccfb2');
      else c.set('#8fc55a').lerp(d.set('#5fa84c'), mancha).lerp(d.set('#3f7f46'), suave(12, 46, h));
      c.toArray(cor, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.receiveShadow = true;
    return m;
  }

  /* ---------------- Água ---------------- */
  function agua(sol) {
    return new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200).rotateX(-PI / 2), new THREE.ShaderMaterial({
      uniforms: { fase: { value: 0 }, sol: { value: sol.clone().normalize() }, olho: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 vM; void main() { vM = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vM, 1.0); }',
      fragmentShader: `varying vec3 vM; uniform float fase; uniform vec3 sol, olho;
        // ondas em direções diferentes; cada uma dá um número inteiro de voltas por passeio
        vec2 onda(vec2 p, vec2 d, float f, float voltas, float a) { return d * a * cos(dot(p, d) * f + fase * voltas); }
        void main() {
          vec2 p = vM.xz; float longe = length(vM - olho), fino = 1.0 / (1.0 + longe * 0.012);
          vec2 n = onda(p, vec2(0.95, 0.31), 0.21, 22.0, 0.07) + onda(p, vec2(0.6, -0.8), 0.34, 29.0, 0.06) + onda(p, vec2(-0.3, 0.95), 0.62, 41.0, 0.06) * fino
                 + onda(p, vec2(0.8, 0.6), 1.3, 63.0, 0.07) * fino + onda(p, vec2(0.2, -0.98), 2.1, 80.0, 0.06) * fino;
          vec3 N = normalize(vec3(-n.x, 1.0, -n.y)), V = normalize(olho - vM), R = reflect(-V, N);
          float f = 0.04 + 0.96 * pow(1.0 - max(0.0, dot(N, V)), 4.0);
          vec3 fundo = mix(vec3(0.02, 0.30, 0.46), vec3(0.05, 0.47, 0.56), 0.5 + 0.5 * sin(p.x * 0.017 + 1.6 * sin(p.y * 0.021)));
          vec3 ceu = mix(vec3(1.0, 0.78, 0.55), vec3(0.42, 0.66, 0.92), smoothstep(0.0, 0.5, R.y));
          vec3 c = mix(fundo, ceu, f * 0.8);
          float b = max(0.0, dot(R, sol));
          c += vec3(1.0, 0.76, 0.45) * (0.30 * pow(b, 18.0) + 0.75 * smoothstep(0.975, 0.998, b));
          // traços claros nas ondas de perto, como num desenho
          float risco = sin(p.x * 0.42 + 1.7 * sin(p.y * 0.23 + fase * 9.0) + fase * 7.0) * sin(p.y * 0.95 + 0.8 * sin(p.x * 0.31) - fase * 13.0);
          c = mix(c, vec3(0.80, 0.95, 0.97), 0.5 * smoothstep(0.90, 0.97, risco) * smoothstep(260.0, 60.0, longe));
          c = mix(c, vec3(0.93, 0.74, 0.62), 1.0 - exp(-longe * longe * 1.1e-6));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
  }
  /** Espuma nas praias: linhas claras que vão e vêm. */
  function espuma() {
    const pts = [];
    for (let z = -330; z <= 420; z += 3) if (z < 10 || z > 96) pts.push([costa(z), z]);
    const faixas = [0, 1, 2].map(() => {
      const pos = [], idx = [];
      pts.forEach(([x, z], i) => { pos.push(x, 0.12, z, x - 1.6 - 1.1 * sin(z * 0.4), 0.12, z); if (i && z - pts[i - 1][1] < 4) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, side: THREE.DoubleSide }));
    });
    return { g: faixas, animar(k) { faixas.forEach((f, i) => { const u = (k * 6 + i / 3) % 1; f.position.x = -13 + 14 * u; f.material.opacity = 0.85 * sin(PI * u); }); } };
  }

  /* ---------------- Construções ---------------- */
  const caixaG = new THREE.BoxGeometry(1, 1, 1), telhadoG = new THREE.CylinderGeometry(0.001, 0.7071, 1, 4, 1).rotateY(PI / 4), coneG = new THREE.ConeGeometry(1, 1, 7), bolaG = new THREE.IcosahedronGeometry(1, 2), copaG = new THREE.IcosahedronGeometry(1, 1);
  /** Muitas cópias da mesma forma: [x, y, z, tamanho x, y, z, rotação, cor]. */
  function muitas(geo, lista, mat = new THREE.MeshLambertMaterial()) {
    const m = new THREE.InstancedMesh(geo, mat, lista.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    lista.forEach(([x, y, z, sx, sy, sz, r = 0, cor = '#ffffff'], i) => { m.setMatrixAt(i, M.compose(P.set(x, y, z), q.setFromAxisAngle(Y, r), S.set(sx, sy, sz))); m.setColorAt(i, c.set(cor)); });
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }

  function vila() {
    const paredes = [], telhados = [], janelas = [], PAREDE = ['#ffffff', '#fff6e2', '#ffe9c2', '#f7f3ea', '#ffd9cf', '#d9ecf7', '#fff2a8', '#e6f3da'], TELHA = ['#e0693c', '#d65a34', '#ea7d4a', '#c9502f'];
    const casa = (x, z, l, f, a, r) => {
      const y = altura(x, z), cor = um(PAREDE);
      paredes.push([x, y + a / 2, z, l, a, f, r, cor]);
      telhados.push([x, y + a + 0.75, z, l * 1.14, 1.5, f * 1.14, r, um(TELHA)]);
      for (const s of [-1, 1]) for (let andar = 0.55; andar < a / 2.1; andar++) for (let i = -1; i <= 1; i++) {
        const u = i * l * 0.29, w = s * (f / 2 + 0.03);
        janelas.push([x + u * cos(r) + w * sin(r), y + andar * 2.1 + 0.25, z - u * sin(r) + w * cos(r), l * 0.13, 1, 0.08, r, '#4a6685']);
      }
    };
    for (let z = -86; z < 14; z += 9.2) for (let x = -114; x < 98; x += 8.4) {
      const px = x + acaso(-1.2, 1.2), pz = z + acaso(-1, 1);
      if (!naVila(px, pz) || !naVila(px, pz + 6) || hypot(px + 4, pz + 22) < 13 || acaso() < 0.07) continue;
      casa(px, pz, acaso(5, 7), acaso(4.4, 6), um([4.4, 4.4, 6.4, 6.4, 8.6]), acaso(-0.06, 0.06) + 0.12 * sin(px * 0.02));
    }
    for (let i = 0; i < 120; i++) { // Darque e as casas soltas da outra margem
      const x = acaso(-20, 260), z = margemS(x) + acaso(16, 95);
      if (abs(x - 112) > 7 && hypot(x - 60, z - 150) > 20) casa(x, z, acaso(5, 7), acaso(4.4, 6), um([4.4, 4.4, 6.4]), acaso(-0.5, 0.5));
    }
    return [muitas(caixaG, paredes), muitas(telhadoG, telhados), muitas(caixaG, janelas)];
  }

  /** Praça da República: chafariz ao centro e a casa dos arcos. */
  function praca() {
    const g = new THREE.Group(), p = SOR.pincel(g), y = altura(-4, -22);
    p('disco', '#efe3c6', [0, 0.12, 0], [10.5, 0.24, 10.5]); p('disco', '#cfc3a4', [0, 0.4, 0], [2.6, 0.5, 2.6]); p('disco', '#7fd3ee', [0, 0.68, 0], [2.3, 0.06, 2.3]); p('cilindro', '#cfc3a4', [0, 1.6, 0], [0.3, 2.4, 0.3]); p('disco', '#cfc3a4', [0, 2.3, 0], [1.2, 0.2, 1.2]); p('esfera', '#cfc3a4', [0, 3.2, 0], 0.5);
    p('caixa', '#d8cdb0', [0, 4.2, -10.5], [13, 6.4, 4.4]);
    for (const i of [-1, 0, 1]) { p('caixa', '#6b5f49', [i * 3.7, 2.4, -8.25], [2.2, 3, 0.2]); p('meia', '#6b5f49', [i * 3.7, 3.85, -8.3], [1.1, 1.1, 0.14]); p('caixa', '#4a6685', [i * 3.7, 6, -8.25], [1.2, 1.4, 0.16]); }
    for (let i = 0; i < 9; i++) p('caixa', '#d8cdb0', [-6 + i * 1.5, 7.8, -8.6], [0.8, 0.9, 0.5]);
    g.position.set(-4, y, -22);
    return SOR.fundir(g, { volume: false });
  }

  /** O templo de Santa Luzia: cúpula grande ao centro, quatro torreões e as rosáceas. */
  function santaLuzia() {
    const g = new THREE.Group(), p = SOR.pincel(g), GR = '#ece6d8', ES = '#cfc7b4', CU = '#dfe5e6';
    p('caixa', ES, [0, 1, 0], [34, 2, 30]); for (let i = 0; i < 6; i++) p('caixa', GR, [0, -0.6 - i * 0.7, 16 + i * 1.6], [15 + i, 0.8, 1.8]);
    p('caixa', GR, [0, 8, 0], [17, 13, 17]);
    for (const [x, z, r] of [[0, 9.2, 0], [0, -9.2, 0], [9.2, 0, PI / 2], [-9.2, 0, PI / 2]]) {
      p('caixa', GR, [x, 7, z], [x ? 4 : 11, 11, z ? 4 : 11]); p('cilindro', GR, [x, 12.5, z], [5.5, 4, 5.5], { rot: [PI / 2, 0, r] });
      const f = 2.06, dx = x ? Math.sign(x) * f : 0, dz = z ? Math.sign(z) * f : 0;
      p('cilindro', '#5d7fa6', [x + dx, 11.4, z + dz], [3.3, 0.1, 3.3], { rot: [PI / 2, 0, r] }); p('aro', '#ffffff', [x + dx * 1.02, 11.4, z + dz * 1.02], [3.3, 3.3, 1.4], { rot: [0, r, 0] });
      for (let k = 0; k < 6; k++) { const a = (k * PI) / 6; p('caixa', '#ffffff', [x + dx * 1.03, 11.4, z + dz * 1.03], r ? [0.14, 6.4, 0.24] : [0.24, 6.4, 0.14], { rot: r ? [a, 0, 0] : [0, 0, a] }); }
      for (const s of [-1, 0, 1]) p('caixa', '#6b5f49', [x + dx * 1.01 + (x ? 0 : s * 3), 3.7, z + dz * 1.01 + (z ? 0 : s * 3)], x ? [0.14, 3.6, 1.6] : [1.6, 3.6, 0.14]);
    }
    p('cilindro', GR, [0, 17.5, 0], [7.4, 6, 7.4]); for (let i = 0; i < 16; i++) { const a = (i / 16) * VOLTA; p('caixa', '#5d7fa6', [sin(a) * 7.42, 17.6, cos(a) * 7.42], [1.2, 3.6, 0.14], { rot: [0, a, 0] }); }
    p('disco', ES, [0, 20.7, 0], [8, 0.6, 8]); p('meia', CU, [0, 20.9, 0], [7.5, 7.8, 7.5]); p('cilindro', GR, [0, 29.4, 0], [1.4, 2.6, 1.4]); p('meia', CU, [0, 30.6, 0], 1.6); p('caixa', '#ffe08a', [0, 33.4, 0], [0.26, 2.6, 0.26]); p('caixa', '#ffe08a', [0, 33.7, 0], [1.4, 0.26, 0.26]);
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      p('caixa', GR, [x * 9, 9, z * 9], [4.6, 15, 4.6]); p('cilindro', GR, [x * 9, 18, z * 9], [2, 4, 2]); p('meia', CU, [x * 9, 20, z * 9], [2.3, 2.8, 2.3]); p('cone', '#ffe08a', [x * 9, 23.4, z * 9], [0.24, 1.6, 0.24]);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * VOLTA; p('caixa', '#6b5f49', [x * 9 + sin(a) * 2.02, 18, z * 9 + cos(a) * 2.02], [0.8, 2.4, 0.1], { rot: [0, a, 0] }); }
    }
    g.position.set(8, altura(8, -196) + 1.2, -196);
    g.scale.setScalar(1.18);
    return SOR.fundir(g, { volume: false });
  }

  /** Ponte Eiffel: dois tabuleiros numa treliça de ferro, em cima dos pilares de pedra. */
  const PONTE_X = 112, PONTE_Y = 12;
  function ponte() {
    const g = new THREE.Group(), p = SOR.pincel(g), a = margemN(PONTE_X) - 22, b = margemS(PONTE_X) + 24, L = b - a, FE = '#7f98a6', ES = '#5f7886', viga = (x, y1, z1, y2, z2, e = 0.4) => { const d = hypot(y2 - y1, z2 - z1); p('caixa', FE, [x, (y1 + y2) / 2, (z1 + z2) / 2], [e, e, d], { rot: [-Math.atan2(y2 - y1, z2 - z1), 0, 0] }); };
    p('caixa', '#59616c', [0, PONTE_Y + 7.6, (a + b) / 2], [8.4, 0.7, L]); p('caixa', '#b9c4cc', [0, PONTE_Y, (a + b) / 2], [6.4, 0.6, L]);
    for (const s of [-1, 1]) {
      p('caixa', ES, [s * 3.6, PONTE_Y + 0.2, (a + b) / 2], [0.7, 1, L]); p('caixa', ES, [s * 3.6, PONTE_Y + 7, (a + b) / 2], [0.7, 0.9, L]); p('caixa', '#ffffff', [s * 4.1, PONTE_Y + 8.9, (a + b) / 2], [0.12, 0.14, L]);
      const n = Math.round(L / 7);
      for (let i = 0; i < n; i++) { const z = a + (i / n) * L, w = a + ((i + 1) / n) * L; viga(s * 3.6, PONTE_Y + 0.4, z, PONTE_Y + 6.8, w); viga(s * 3.6, PONTE_Y + 6.8, z, PONTE_Y + 0.4, w); p('caixa', FE, [s * 3.6, PONTE_Y + 3.6, z], [0.44, 6.6, 0.44]); p('caixa', '#59616c', [s * 4.1, PONTE_Y + 8.4, z], [0.12, 1, 0.12]); }
    }
    for (let i = 0; i < 7; i++) { const z = a + 8 + (i / 6) * (L - 16); p('caixa', '#cbbf9f', [0, PONTE_Y / 2 - 1.6, z], [7.4, PONTE_Y + 2.8, 3]); p('caixa', '#b5a988', [0, PONTE_Y - 0.7, z], [8.6, 0.8, 4]); }
    // Os encontros de pedra, compridos: é de lá de dentro que o comboio sai e é lá que entra
    for (const s of [-1, 1]) { const z = s < 0 ? a - 21 : b + 21; p('caixa', '#d8cdb0', [0, PONTE_Y / 2 + 3, z], [9, PONTE_Y + 9, 42]); p('caixa', '#59616c', [0, PONTE_Y + 7.6, z], [8.4, 0.72, 42.4]); for (let i = 0; i < 5; i++) for (const l of [-1, 1]) { p('caixa', '#8d8468', [l * 4.52, 6, z - 16 + i * 8], [0.1, 8, 4.4]); p('meia', '#8d8468', [l * 4.52, 9.9, z - 16 + i * 8], [0.05, 2.2, 2.2]); } }
    g.position.x = PONTE_X;
    const comboio = new THREE.Group(), q = SOR.pincel(comboio);
    for (let i = 0; i < 4; i++) { q('caixa', i ? '#ffffff' : '#ffd23f', [0, 1.9, i * 9.4], [2.7, 2.7, 9]); q('caixa', '#2f8f5a', [0, 1, i * 9.4], [2.76, 0.8, 9.02]); q('caixa', '#33506b', [0, 2.3, i * 9.4], [2.78, 0.9, 7.6]); }
    const c = SOR.fundir(comboio, { volume: false });
    return { g: [SOR.fundir(g, { volume: false }), c], animar(k) { const u = (k + 0.62) % 1; c.position.set(PONTE_X, PONTE_Y + 0.3, b + 3 - u * 2.6 * (L + 45)); c.visible = c.position.z > a - 41; } };
  }

  /** O navio-hospital branco, no cais, e os barcos do rio. */
  function barcos() {
    const navio = new THREE.Group(), p = SOR.pincel(navio);
    p('caixa', '#ffffff', [0, 2, 0], [34, 4, 6.4]); p(new THREE.ExtrudeGeometry(new THREE.Shape([[0, -3.2], [9, 0], [0, 3.2]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 4.4, bevelEnabled: false }).rotateX(-PI / 2), '#ffffff', [16.9, 0, 0]); p('caixa', '#d64545', [0, 0.35, 0], [34.2, 0.8, 6.5]); p('caixa', '#2f7fc2', [0, 3, 0], [34.2, 0.35, 6.5]);
    p('caixa', '#fff6e2', [-2, 5.4, 0], [20, 3, 5]); p('caixa', '#ffffff', [3, 8, 0], [8, 2.4, 4.4]); p('caixa', '#4a6685', [7.05, 8.2, 0], [0.1, 1, 3.6]); p('cilindro', '#ffd23f', [-3, 9.4, 0], [1.4, 5, 1.4]); p('cilindro', '#33415c', [-3, 11.6, 0], [1.44, 0.8, 1.44]);
    for (const x of [12, -13]) p('cilindro', '#e7c98f', [x, 9, 0], [0.18, 12, 0.18]); for (let i = 0; i < 9; i++) p('caixa', '#4a6685', [-10 + i * 2, 5.6, 0], [0.9, 0.9, 5.06]);
    navio.position.set(-72, 0.2, margemN(-72) + 7);
    const vela = (c1, c2) => { const g = new THREE.Group(), q = SOR.pincel(g); q('caixa', c1, [0, 0.5, 0], [5, 1, 1.8]); q('cone', c1, [3.2, 0.5, 0], [0.7, 1.8, 0.9], { rot: [0, 0, -PI / 2] }); q('cilindro', '#e7c98f', [0.3, 4.4, 0], [0.08, 7.6, 0.08]);
      const t = new THREE.Shape(); t.moveTo(0, 0); t.lineTo(3.6, 0); t.lineTo(0, 6.4); const s = new THREE.ShapeGeometry(t), a = new THREE.Mesh(s, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide })), b = new THREE.Mesh(s, new THREE.MeshLambertMaterial({ color: c2, side: THREE.DoubleSide })); a.position.set(0.5, 1.4, 0); b.position.set(0.1, 1.4, 0); b.scale.x = -0.75; const f = SOR.fundir(g, { volume: false }); f.add(a, b); f.traverse((o) => { o.castShadow = true; }); return f; };
    const frota = [['#d64545', '#ffd23f', -190, 40, 26, 0], ['#2f7fc2', '#ff8fc8', -230, -40, 34, 0.35], ['#2f8f5a', '#ffb14a', -215, 150, 30, 0.7], ['#ffffff', '#4cc9f0', -260, 60, 44, 0.15], ['#7a4ad0', '#ffffff', -20, 54, 20, 0.5], ['#d64545', '#ffffff', 45, 50, 14, 0.8]].map(([a, b, x, z, r, f]) => ({ g: vela(a, b), x, z, r, f }));
    return { g: [SOR.fundir(navio, { volume: false }), ...frota.map((b) => b.g)], animar(k) { for (const { g, x, z, r, f } of frota) { const a = (k + f) * VOLTA; g.position.set(x + cos(a) * r, 0.1 + 0.18 * sin(k * VOLTA * 12 + f * 9), z + sin(a) * r * 0.35); g.rotation.set(0.05 * sin(k * VOLTA * 9 + f), -Math.atan2(cos(a) * 0.35, -sin(a)), 0.04 * sin(k * VOLTA * 11 + f * 5)); } } };
  }

  /** Cabedelo: guarda-sóis na areia e as velas de kitesurf no ar. */
  function praia() {
    const g = new THREE.Group(), p = SOR.pincel(g), CORES = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#ff8fc8', '#6fdc7c', '#ffffff', '#b48cff'];
    for (let i = 0; i < 70; i++) { const z = acaso(108, 330), x = costa(z) + acaso(7, 21), y = altura(x, z); p('cilindro', '#ffffff', [x, y + 1.1, z], [0.06, 2.2, 0.06]); p('cone', um(CORES), [x, y + 2.3, z], [1.6, 0.8, 1.6]); p('caixa', um(CORES), [x + 1.6, y + 0.12, z + 0.6], [1.9, 0.1, 0.9]); }
    const velas = CORES.concat(CORES).slice(0, 11).map((cor, i) => {
      const v = new THREE.Group(), m = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.62, 6, 18, 2.3).scale(1, 1, 1.5), new THREE.MeshLambertMaterial({ color: cor })); m.rotation.z = 0.42; m.castShadow = true;
      const b = new THREE.Mesh(caixaG, new THREE.MeshLambertMaterial({ color: '#ffffff' })); b.scale.set(1.5, 0.12, 0.5);
      const e = new THREE.Mesh(new THREE.CircleGeometry(1, 12).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 })); e.scale.set(3, 1, 0.7);
      v.add(m); return { v, m, b, e, x: -178 - (i % 4) * 17, z: 118 + i * 17, f: i * 0.37, r: 11 + (i % 3) * 4 };
    });
    return { g: [SOR.fundir(g, { volume: false }), ...velas.flatMap(({ v, b, e }) => [v, b, e])], animar(k) { for (const { v, b, e, x, z, f, r } of velas) { const a = (k * 3 + f) * VOLTA, bx = x + cos(a) * r, bz = z + sin(a) * r * 0.6; b.position.set(bx, 0.3, bz); e.position.set(bx + sin(a) * 2, 0.16, bz); v.position.set(bx + 9, 13 + 2 * sin(a * 2), bz - 3); v.rotation.set(0, 0.4 * sin(a), 0.3 * cos(a)); } } };
  }

  function arvores() {
    const troncos = [], copas = [], pinhos = [], redondas = [];
    for (let i = 0; i < 9500; i++) {
      const x = acaso(-170, 430), z = acaso(-430, 430), h = altura(x, z);
      if (h < 2 || x - costa(z) < 24 || naVila(x, z) || naVila(x, z + 9) || hypot(x - 8, z + 190) < 33 || (abs(x - PONTE_X) < 9 && z > -52 && z < 160)) continue;
      const mata = h > 8 || (z > 100 && x < -10), k = acaso(0.8, 1.35);
      if (!mata && acaso() < 0.82) continue;
      if (acaso() < (z > 100 ? 0.8 : 0.45)) { pinhos.push([x, h + 3.1 * k, z, 1.9 * k, 5 * k, 1.9 * k, acaso(0, 6), um(['#2f7a4a', '#3a8a50', '#29693f'])]); pinhos.push([x, h + 5 * k, z, 1.35 * k, 3.8 * k, 1.35 * k, acaso(0, 6), um(['#3f9558', '#357f4b'])]); } else redondas.push([x, h + 3.4 * k, z, 2.2 * k, 2.4 * k, 2.2 * k, acaso(0, 6), um(['#5aa84a', '#6cb84f', '#4c9a4a', '#86bf4a', '#e09a3c'])]);
      troncos.push([x, h + 0.9 * k, z, 0.3 * k, 2.2 * k, 0.3 * k, 0, '#7a5638']);
    }
    for (let x = -112; x < 96; x += 6.5) { const z = margemN(x) - 5.5, h = altura(x, z); redondas.push([x, h + 3, z, 1.7, 1.9, 1.7, 0, '#6cb84f']); troncos.push([x, h + 0.9, z, 0.22, 2, 0.22, 0, '#7a5638']); } // a alameda junto ao rio
    return [muitas(caixaG, troncos), muitas(coneG, pinhos), muitas(copaG, redondas, new THREE.MeshLambertMaterial({ flatShading: true }))].concat(copas);
  }

  function eolicas() {
    const g = new THREE.Group(), p = SOR.pincel(g), pas = [];
    for (const [x, z] of [[150, -285], [186, -262], [118, -306], [285, -205], [318, -180]]) {
      const y = altura(x, z); p('tronco', '#ffffff', [x, y + 15, z], [0.9, 32, 0.9]); p('caixa', '#ffffff', [x, y + 31.4, z + 0.6], [1.5, 1.5, 3.4]);
      const h = new THREE.Group(), q = SOR.pincel(h); for (let i = 0; i < 3; i++) { const a = (i / 3) * VOLTA; q('caixa', '#ffffff', [sin(a) * 7.4, cos(a) * 7.4, 0], [0.8, 14, 0.2], { rot: [0, 0, -a] }); } q('esfera', '#ffffff', [0, 0, 0.2], 0.9);
      const f = SOR.fundir(h, { volume: false }); f.position.set(x, y + 31.4, z + 2.6); pas.push(f);
    }
    return { g: [SOR.fundir(g, { volume: false }), ...pas], animar(k) { pas.forEach((f, i) => { f.rotation.z = -(k * 9 + i * 0.13) * VOLTA; }); } };
  }

  function noAr() {
    const baloes = [['#ff5a5f', '#ffd23f', 90, 74, -40, 5, 0], ['#4cc9f0', '#ffffff', -60, 88, -110, 7, 0.4], ['#b48cff', '#ffe066', 210, 66, 60, 5, 0.7], ['#6fdc7c', '#ffffff', -120, 60, 160, 5.4, 0.2], ['#ff8fc8', '#ffffff', 40, 96, 190, 6, 0.55]].map(([a, b, x, y, z, t, f]) => { const g = SOR.feira.balao(a, b); g.scale.setScalar(t); return { g, x, y, z, f }; });
    const nuvens = [], bolas = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * VOLTA + acaso(-0.1, 0.1), R = acaso(330, 620), y = acaso(120, 210), k = acaso(12, 24); for (let j = 0; j < 13; j++) bolas.push([cos(a) * R + acaso(-2.4, 2.4) * k * -sin(a), y + acaso(-0.25, 0.35) * k, sin(a) * R + acaso(-2.4, 2.4) * k * cos(a), k * acaso(0.5, 1), k * acaso(0.4, 0.75), k * acaso(0.5, 1), 0, '#ffffff']); }
    const mn = muitas(bolaG, bolas, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffd9bd', emissiveIntensity: 0.55, fog: false })); mn.castShadow = mn.receiveShadow = false; nuvens.push(mn);
    const asa = new THREE.Shape(); asa.moveTo(0, 0); asa.quadraticCurveTo(0.9, 0.7, 2, 0.1); asa.quadraticCurveTo(1, 0.25, 0, -0.25);
    const ag = new THREE.ShapeGeometry(asa), am = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8a94a8', side: THREE.DoubleSide });
    const gaivotas = Array.from({ length: 16 }, (_, i) => { const g = new THREE.Group(), a = new THREE.Mesh(ag, am), b = new THREE.Mesh(ag, am); b.scale.x = -1; const c = new THREE.Mesh(bolaG, am); c.scale.set(0.24, 0.2, 0.75); g.add(a, b, c); return { g, a, b, f: i * 0.41, r: 16 + (i % 5) * 7, x: [-40, -90, 20, 60][i % 4], z: [40, 90, 10, 60][i % 4], y: 34 + (i % 6) * 4 }; });
    return { g: [...baloes.map((b) => b.g), ...nuvens, ...gaivotas.map((x) => x.g)], animar(k) {
      for (const { g, x, y, z, f } of baloes) { const a = (k + f) * VOLTA; g.position.set(x + 14 * cos(a), y + 5 * sin(a * 2), z + 10 * sin(a)); g.rotation.y = a; }
      for (const { g, a, b, f, r, x, z, y } of gaivotas) { const w = (k * 3 + f) * VOLTA, bate = 0.45 * sin((k * 40 + f) * VOLTA) * (0.4 + 0.6 * abs(sin(w))); g.position.set(x + cos(w) * r, y + 3 * sin(w * 2), z + sin(w) * r); g.rotation.set(0, -w, 0); a.rotation.y = bate; b.rotation.y = -bate; }
    } };
  }

  /** Serras ao longe, a toda a volta menos do lado do mar. */
  function serras() {
    const lista = [];
    for (let f = 0; f < 2; f++) for (let i = 0; i < 26; i++) { const a = -2.2 + (i / 25) * 4.4, R = 620 + f * 210 + acaso(-30, 30); lista.push([cos(a) * R, -14, sin(a) * R, acaso(95, 150), acaso(60, 96) + f * 34, acaso(95, 150), 0, f ? '#8fa9c4' : '#7fa58a']); }
    const m = muitas(bolaG, lista); m.castShadow = m.receiveShadow = false;
    return m;
  }

  function ceu(sol) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sol: { value: sol.clone().normalize() } },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 sol;
        void main() {
          vec3 d = normalize(vD); float s = max(0.0, dot(d, sol)), h = max(0.0, d.y);
          vec3 c = mix(vec3(1.0, 0.80, 0.60), vec3(0.62, 0.80, 0.95), smoothstep(0.0, 0.28, h)); c = mix(c, vec3(0.24, 0.50, 0.86), smoothstep(0.18, 0.95, h));
          c = mix(c, vec3(1.0, 0.66, 0.42), 0.55 * pow(s, 5.0) * (1.0 - h)); c += vec3(1.0, 0.72, 0.4) * (0.35 * pow(s, 60.0)); c = mix(c, vec3(1.0, 0.97, 0.84), smoothstep(0.9975, 0.9985, s));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }` }));
    m.frustumCulled = false;
    return m;
  }

  /* ---------------- Tudo junto ---------------- */
  /** Por onde vai o balão: uma volta fechada por cima do rio e da vila, sem nunca rodar (quem está de óculos não enjoa). */
  const caminho = (k, alvo) => { const a = k * VOLTA; return alvo.set(-14 + 96 * cos(a), 47 + 9 * sin(a * 2 + 0.6), 22 + 52 * sin(a)); };

  function criar() {
    const cena = new THREE.Scene(), sol = new THREE.Vector3(-330, 150, 120);
    cena.fog = new THREE.FogExp2('#efc9a6', 0.00115);
    const luz = new THREE.DirectionalLight('#ffe0b0', 3.1), geral = new THREE.HemisphereLight('#cfe6ff', '#c9a27a', 1.65);
    luz.position.copy(sol); luz.castShadow = true; luz.shadow.mapSize.set(4096, 4096); luz.shadow.bias = -0.0006; luz.shadow.normalBias = 0.5;
    Object.assign(luz.shadow.camera, { left: -260, right: 260, top: 200, bottom: -200, near: 40, far: 900 });
    const mar = agua(sol), partes = [espuma(), ponte(), barcos(), praia(), eolicas(), noAr()];
    cena.add(ceu(sol), luz, luz.target, geral, terreno(), mar, serras(), ...vila(), praca(), santaLuzia(), ...arvores(), ...partes.flatMap((x) => x.g));
    cena.traverse((o) => { if (o.isMesh && o.material.isMeshToonMaterial) { o.material = new THREE.MeshLambertMaterial({ vertexColors: true }); o.castShadow = o.receiveShadow = true; } });
    for (const x of partes) for (const o of x.g) if (o !== partes[1].g[0]) o.traverse((q) => { q.castShadow = false; }); // (o que se mexe não faz sombra: assim basta calculá-las uma vez)
    const olho = new THREE.Vector3();
    return { cena, olho, animar(k) { for (const x of partes) x.animar(k); caminho(k, olho); mar.material.uniforms.fase.value = k * VOLTA; mar.material.uniforms.olho.value.copy(olho); mar.position.set(olho.x, 0, olho.z); } };
  }
  return { criar, caminho, DURACAO };
})();
