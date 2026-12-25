/*
 * arcada.js — O cenário do "Segue o Ritmo": uma sala de jogos com luzes néon.
 *
 * O boneco está em cima de um tapete de dança. Atrás dele, um ecrã gigante mostra as cartas com os
 * movimentos e o tempo que falta, e o letreiro por cima diz o que é para fazer. À volta estão as
 * coisas da primeira versão do jogo: as máquinas de arcada (uma por mini jogo), a estante dos
 * troféus, o sofá roxo com dois amigos a ver e os riscos de luz no chão.
 *
 *   const sala = SOR.arcada.criar(elemento);
 *   sala.letreiro('AGORA É A TUA VEZ!', 'vermelho');
 *   sala.cartas(['2maosnoar', 'posicaoT']);  põe as cartas no ecrã, viradas para a frente (devolve os
 *                                            ms até estarem todas no sítio)
 *   sala.tapar();                            vira-as todas: só se vê o "?"
 *   sala.vez(i);                             a carta que é para fazer agora (−1 = nenhuma)
 *   sala.mostrar(i, certa);                  vira a carta i: verde, ou com um X vermelho
 *   sala.espreitar(i);                       vira a carta i para a frente, para ajudar
 *   sala.tempo(k, 'verde' | 'vermelho');     barra do tempo (0..1); a vermelha tem a bomba na ponta
 *   sala.segurar(k);                         pose certa: parte do tempo já feita (0..1)
 *   sala.rebentar();  sala.clarao('#3dff8b');  sala.festejar(forca);  sala.animar(t, dt, batida);  sala.libertar();
 */
SOR.arcada = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, abs, exp, floor, max, min, hypot } = Math;
  const AZUL = '#0d1430', ROSA = '#ff3f9f', CIANO = '#2fd9ff', AMARELO = '#ffd23f', VERDE = '#3dff8b', LARANJA = '#ff9a2e', ROXO = '#a35bff';
  const PAREDE_Z = -4.3;
  const ECRA = { y: 3.2, z: -3.4, l: 10, a: 2.16 };
  const CARTA = { l: 1.24, a: 1.4, passo: 1.6, y: 0.24 };  // y a contar do centro do ecrã
  const BARRA = { l: 8.7, a: 0.27, y: -0.82 };
  const LETREIRO = { y: 4.64, l: 6.7, a: 0.62 };
  const TAPETE = { l: 2.3, f: 1.62, a: 0.12 };
  const suave = (k) => { k = min(1, max(0, k)); return k * k * (3 - 2 * k); };
  const mola = (t) => (t <= 0 ? 0 : 1 - exp(-7 * t) * cos(12 * t)); // chega ao sítio a saltar
  const malha = (geo, cor, luz) => new THREE.Mesh(geo, luz ? new THREE.MeshBasicMaterial({ color: cor }) : new THREE.MeshToonMaterial({ color: cor }));
  /** Marca o que é só desta sala, para sair da memória com ela (SOR.libertar). */
  const meu = (m) => { m.geometry.userData.propria = m.material.userData.proprio = true; return m; };

  /* ======================= Formas ======================= */
  function retangulo(l, a, r, alvo = new THREE.Shape()) {
    const x = l / 2, y = a / 2;
    alvo.moveTo(-x + r, -y); alvo.lineTo(x - r, -y); alvo.quadraticCurveTo(x, -y, x, -y + r);
    alvo.lineTo(x, y - r); alvo.quadraticCurveTo(x, y, x - r, y);
    alvo.lineTo(-x + r, y); alvo.quadraticCurveTo(-x, y, -x, y - r);
    alvo.lineTo(-x, -y + r); alvo.quadraticCurveTo(-x, -y, -x + r, -y);
    return alvo;
  }
  /** Placa de cantos redondos, com a frente em z = fundura / 2. */
  const placa = (l, a, r, fundura) => new THREE.ExtrudeGeometry(retangulo(l, a, r), { depth: fundura, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -fundura / 2);
  /** Caixa fofa, com as arestas todas redondas. */
  function fofo(l, a, f, b = 0.07) {
    return new THREE.ExtrudeGeometry(retangulo(l - 2 * b, a - 2 * b, b), { depth: f - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 4 }).translate(0, 0, b - f / 2);
  }
  const roda = (x, y, r, n = 28) => Array.from({ length: n }, (_, i) => [x + cos((i / n) * 2 * PI) * r, y + sin((i / n) * 2 * PI) * r]);

  /* ======================= Néon =======================
   * Um tubo de luz quase branco com um halo da cor dele à volta: um tubo mais grosso, transparente,
   * que se apaga para as bordas. */
  /** Tubo ao longo de uma linha no plano xy, com os cantos direitos e as pontas redondas. */
  function tubo(linha, r, fechado, lados) {
    const L = linha.filter((p, i) => !i || hypot(p[0] - linha[i - 1][0], p[1] - linha[i - 1][1]) > 1e-4);
    if (fechado && hypot(L[0][0] - L.at(-1)[0], L[0][1] - L.at(-1)[1]) < 1e-4) L.pop();
    const n = L.length, aneis = [], pos = [], nor = [], idx = [];
    const rumo = (a, b) => { const d = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
    L.forEach((p, i) => {
      const antes = fechado || i ? rumo(L[(i + n - 1) % n], p) : rumo(p, L[1]);
      const depois = fechado || i < n - 1 ? rumo(p, L[(i + 1) % n]) : antes;
      const t = [antes[0] + depois[0], antes[1] + depois[1]], d = hypot(...t) || 1;
      t[0] /= d; t[1] /= d;
      const canto = 1 / max(0.6, t[0] * antes[0] + t[1] * antes[1]); // nos cantos alarga, para não ficar mais fino
      const ponta = (sinal) => { for (const a of [1.2, 0.8, 0.4]) aneis.push({ p, t, r: cos(a), fora: sinal * sin(a) }); };
      if (!fechado && !i) ponta(-1);
      aneis.push({ p, t, r: canto, fora: 0 });
      if (!fechado && i === n - 1) { ponta(1); aneis.splice(-3, 3, ...aneis.slice(-3).reverse()); }
    });
    for (const { p, t, r: e, fora } of aneis) for (let k = 0; k < lados; k++) {
      const a = (k / lados) * 2 * PI, c = cos(a), s = sin(a), nx = -t[1] * c, ny = t[0] * c, m = min(1, e);
      pos.push(p[0] + (nx * e + t[0] * fora) * r, p[1] + (ny * e + t[1] * fora) * r, s * m * r);
      nor.push(nx * m + t[0] * fora, ny * m + t[1] * fora, s * m);
    }
    const N = aneis.length, voltas = fechado ? N : N - 1;
    for (let i = 0; i < voltas; i++) for (let k = 0; k < lados; k++) {
      const a = i * lados + k, b = i * lados + ((k + 1) % lados), c = ((i + 1) % N) * lados + k, d = ((i + 1) % N) * lados + ((k + 1) % lados);
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }
  const BRANCO = new THREE.Color('#ffffff');
  function neon(pai, linha, cor, { fechado = false, r = 0.02, halo = 0.12 } = {}) {
    const g = new THREE.Group();
    const luz = malha(tubo(linha, halo, fechado, 12), cor, true);
    luz.userData.halo = true;
    g.add(malha(tubo(linha, r, fechado, 6), new THREE.Color(cor).lerp(BRANCO, 0.66), true), luz);
    pai.add(g);
    return g;
  }
  const criarHalo = () => new THREE.ShaderMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { forca: { value: 1 }, certo: { value: 0 } },
    vertexShader: `uniform float certo; varying vec3 vCor, vN, vV;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vCor = mix(color, vec3(0.02, 1.0, 0.18), certo); vN = normalMatrix * normal; vV = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform float forca; varying vec3 vCor, vN, vV;
      void main() {
        float f = max(0.0, dot(normalize(vN), normalize(vV)));
        gl_FragColor = vec4(vCor, 0.85 * pow(f, 2.6) * forca);
        #include <colorspace_fragment>
      }`,
  });
  /** Junta as malhas do grupo: o que tem luz da cena, os tubos de néon e os halos. */
  function juntar(g, matHalo) {
    g.updateMatrixWorld(true);
    const halos = new THREE.Group(), lista = [], daqui = g.matrixWorld.clone().invert();
    g.traverse((o) => { if (o.userData.halo) lista.push(o); });
    for (const o of lista) { o.removeFromParent(); daqui.clone().multiply(o.matrixWorld).decompose(o.position, o.quaternion, o.scale); halos.add(o); }
    SOR.fundir(g, { volume: false });
    if (lista.length) { SOR.fundir(halos, { brilho: matHalo }); halos.children[0].renderOrder = 10; g.add(halos); }
    return g;
  }

  /* Desenhos de néon: cantos [x, y, raio] numa caixa com 100 de altura (letras.js) */
  const traco = (largura, cantos) => SOR.letras.desenhar(new THREE.Shape(), largura, cantos).getPoints(5).map((v) => [v.x, v.y]);
  const cruz = (x, y, b, l) => [[x - b, y - l, 2], [x + b, y - l, 2], [x + b, y - b, 0.1], [x + l, y - b, 2], [x + l, y + b, 2], [x + b, y + b, 0.1], [x + b, y + l, 2], [x - b, y + l, 2], [x - b, y + b, 0.1], [x - l, y + b, 2], [x - l, y - b, 2], [x - b, y - b, 0.1]];
  const DESENHOS = {
    comando: [[traco(132, [[22, 24, 18], [44, 20, 10], [88, 20, 10], [110, 24, 18], [132, 82, 18], [112, 92, 12], [90, 68, 8], [42, 68, 8], [20, 92, 12], [0, 82, 18]]), CIANO],
      [traco(132, cruz(40, 44, 5, 14)), ROSA], [roda(0.2, 0.0, 0.055, 14), AMARELO], [roda(0.36, 0.13, 0.055, 14), VERDE]],
    coracao: [[traco(98, [[14, 0, 1], [42, 0, 1], [42, 14, 1], [56, 14, 1], [56, 0, 1], [84, 0, 1], [84, 14, 1], [98, 14, 1], [98, 42, 1], [84, 42, 1], [84, 56, 1], [70, 56, 1], [70, 70, 1], [56, 70, 1], [56, 84, 1], [42, 84, 1], [42, 70, 1], [28, 70, 1], [28, 56, 1], [14, 56, 1], [14, 42, 1], [0, 42, 1], [0, 14, 1], [14, 14, 1]]), ROSA]],
    raio: [[traco(70, [[46, 0, 4], [4, 58, 4], [32, 58, 4], [20, 100, 4], [66, 38, 4], [38, 38, 4], [56, 0, 4]]), AMARELO]],
    estrela: [[Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + (i / 10) * 2 * PI, r = i % 2 ? 0.24 : 0.54; return [cos(a) * r, sin(a) * r]; }), LARANJA]],
    nota: [[traco(80, [[22, 6, 5], [76, 0, 5], [76, 74, 12], [66, 88, 12], [48, 82, 12], [48, 66, 12], [64, 62, 4], [64, 26, 4], [34, 30, 4], [34, 80, 12], [24, 96, 12], [6, 90, 12], [6, 74, 12], [22, 70, 4]]), VERDE]],
    joystick: [[roda(0, 0.3, 0.17, 20), ROSA], [[[0, 0.12], [0, -0.26]], CIANO, true], [traco(90, [[8, 76, 8], [82, 76, 8], [90, 98, 6], [0, 98, 6]]), CIANO]],
  };
  function desenho(pai, nome, x, y, z, tam, giro = 0) {
    const g = new THREE.Group();
    for (const [linha, cor, aberta] of DESENHOS[nome]) neon(g, linha, cor, { fechado: !aberta, r: 0.024 / tam, halo: 0.13 / tam });
    g.position.set(x, y, z); g.rotation.z = giro; g.scale.setScalar(tam);
    pai.add(g);
  }

  /* ======================= Letra da v1 =======================
   * A letra de arcada da primeira versão. As maiúsculas com acento vêm mais pequenas do que as
   * outras; aqui escreve-se a letra normal e o acento põe-se por cima, aos quadradinhos. */
  const letra = new FontFace('Arcada', 'url(assets/fontes/ARCADE_N.ttf)');
  document.fonts.add(letra);
  letra.load().catch((e) => console.warn('Letra de arcada não carregada:', e));
  const ACENTOS = { '\u0301': [[3, -2], [4, -3]], '\u0300': [[3, -3], [4, -2]], '\u0302': [[2, -2], [3, -3], [4, -2]], '\u0303': [[1, -2], [2, -3], [3, -2], [4, -3]], '\u0327': [[3, 7], [4, 8], [3, 9]] };
  /** Escreve ao centro de (x, y); F = tamanho da letra. pintar(tipo) recebe a função que desenha. */
  function escrever(g, texto, x, y, F) {
    g.font = `${F}px Arcada, 'Arial Black', sans-serif`;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const letras = [...texto].map((c) => { const [base, acento] = c.normalize('NFD'); return { base, acento, l: g.measureText(base).width }; });
    const q = F / 8, chao = y + 3.5 * q;
    let cx = x - letras.reduce((s, c) => s + c.l, 0) / 2;
    for (const { base, acento, l } of letras) {
      g.fillText(base, cx, chao);
      for (const [ax, ay] of ACENTOS[acento] || []) g.fillRect(cx + ax * q, chao + (ay - 7) * q, q, q);
      cx += l;
    }
  }
  function tela(l, a) {
    const c = document.createElement('canvas');
    c.width = l; c.height = a;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return [c.getContext('2d'), t];
  }

  /* ======================= Sala: parede e chão ======================= */
  const VARYING = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const linha = (g, larg, ...pts) => { g.lineWidth = larg; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); };
  const bola = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
  const PAPEL = [ // papel de parede: símbolos de jogos
    (g) => { linha(g, 0.52, [-0.66, 0], [0.66, 0]); linha(g, 0.52, [0, -0.66], [0, 0.66]); },
    (g) => { for (const [x, y] of [[0, -0.55], [0.55, 0], [0, 0.55], [-0.55, 0]]) bola(g, x, y, 0.27); },
    (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i / 10) * 2 * PI, r = i % 2 ? 0.4 : 0.9; g.lineTo(cos(a) * r, sin(a) * r); } g.fill(); },
    (g) => { bola(g, 0, -0.5, 0.34); linha(g, 0.2, [0, -0.4], [0, 0.5]); linha(g, 0.4, [-0.5, 0.6], [0.5, 0.6]); },
  ];
  function parede() {
    const papel = SOR.azulejo(PAPEL);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 11), new THREE.ShaderMaterial({
      uniforms: { papel: { value: papel }, batida: { value: 0 }, meio: { value: new THREE.Vector2(0, ECRA.y - 4.9) }, lado: { value: new THREE.Vector2(ECRA.l / 2, ECRA.a / 2) } },
      vertexShader: VARYING,
      fragmentShader: `uniform sampler2D papel; uniform float batida; uniform vec2 meio, lado; varying vec2 vP;
        void main() {
          vec3 c = mix(vec3(0.13, 0.07, 0.30), vec3(0.25, 0.12, 0.47), smoothstep(-4.9, 0.5, vP.y));
          c = mix(c, vec3(0.10, 0.05, 0.24), smoothstep(1.0, 5.0, vP.y));
          c += 0.055 * texture2D(papel, vP * 0.42).a;
          float d = length(max(abs(vP - meio) - lado, 0.0)); // luz que sai de trás do ecrã
          c += vec3(1.0, 0.36, 0.55) * exp(-d * 1.7) * (0.42 + 0.10 * batida);
          float r = length((vP - vec2(0.0, -3.9)) * vec2(1.0, 1.1)); // e dos arcos atrás do boneco
          c += vec3(0.16, 0.42, 0.75) * exp(-r * 1.1) * (0.6 + 0.35 * batida);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    m.position.set(0, 4.9, PAREDE_Z);
    return { m: meu(m), papel };
  }

  /** Alcatifa das salas de jogos: riscos, triângulos e bolas de cor num fundo escuro (repete-se). */
  function alcatifa() {
    const T = 1024, [g, t] = tela(T, T), CORES = [ROSA, CIANO, AMARELO, VERDE, ROXO, LARANJA];
    let s = 11; const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647; // sempre o mesmo desenho
    g.fillStyle = '#1b1147'; g.fillRect(0, 0, T, T);
    g.lineCap = g.lineJoin = 'round';
    const FORMAS = [
      (r) => { g.lineWidth = r * 0.34; g.beginPath(); for (let i = -2; i <= 2; i++) g.lineTo(i * r * 0.62, i % 2 ? r * 0.42 : -r * 0.42); g.stroke(); },
      (r) => { g.lineWidth = r * 0.26; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.9, r * 0.6); g.lineTo(-r * 0.9, r * 0.6); g.closePath(); g.stroke(); },
      (r) => { g.lineWidth = r * 0.26; g.beginPath(); g.arc(0, 0, r * 0.62, 0, 2 * PI); g.stroke(); },
      (r) => { g.lineWidth = r * 0.3; g.beginPath(); g.moveTo(-r * 1.2, 0); g.bezierCurveTo(-r * 0.4, -r * 1.3, r * 0.4, r * 1.3, r * 1.2, 0); g.stroke(); },
      (r) => { g.fillRect(-r * 0.9, -r * 0.2, r * 1.8, r * 0.4); g.fillRect(-r * 0.2, -r * 0.9, r * 0.4, r * 1.8); },
      (r) => { g.beginPath(); g.arc(0, 0, r * 0.32, 0, 2 * PI); g.fill(); },
    ];
    const N = 9;
    for (let i = 0; i < N * N; i++) { // um por casa, para não se taparem
      const x = ((i % N) + 0.5 + (acaso() - 0.5) * 0.55) * (T / N), y = (floor(i / N) + 0.5 + (acaso() - 0.5) * 0.55) * (T / N);
      const giro = acaso() * PI * 2, r = 24 + acaso() * 16, cor = CORES[floor(acaso() * 6)], forma = FORMAS[floor(acaso() * 6)];
      for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) { // o que sai de um lado entra no outro
        g.save(); g.translate(x + dx, y + dy); g.rotate(giro);
        g.strokeStyle = g.fillStyle = cor; forma(r); g.restore();
      }
    }
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace; // (o shader do chão trabalha já com as cores do ecrã)
    return t;
  }
  function chao() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 11), new THREE.ShaderMaterial({
      uniforms: { desenho: { value: alcatifa() }, batida: { value: 0 }, onda: { value: 9 }, cor: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: VARYING,
      fragmentShader: `uniform sampler2D desenho; uniform float batida, onda; uniform vec3 cor; varying vec2 vP;
        void main() {
          vec2 p = vP - vec2(0.0, 1.2);          // o boneco está em (0, 0); y cresce para a parede
          float r = length(p * vec2(0.8, 1.0));
          vec3 c = texture2D(desenho, vP / 3.4).rgb;
          c *= 0.34 + 0.55 * exp(-r * 0.42);
          c += vec3(0.20, 0.10, 0.42) * exp(-r * 0.5) * (0.75 + 0.35 * batida);
          c += vec3(0.55, 0.16, 0.38) * exp(-abs(p.y - 3.6) * 1.3) * exp(-max(0.0, abs(p.x) - 4.0)) * 0.55; // reflexo do ecrã
          c += cor * 0.8 * smoothstep(0.34, 0.0, abs(r - onda)) * exp(-onda * 0.75); // onda ao acertar
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    m.rotation.x = -PI / 2;
    m.position.set(0, 0, 1.2);
    return meu(m);
  }

  /** O que está parado na parede e no chão: arcos atrás do boneco, desenhos e riscos de luz. */
  function luzes(g) {
    const parado = new THREE.Group();
    const arco = (r, y) => Array.from({ length: 41 }, (_, i) => { const a = -0.42 + (i / 40) * (PI + 0.84); return [cos(a) * r, y + sin(a) * r]; });
    [[0.72, ROSA], [0.98, LARANJA], [1.24, AMARELO], [1.5, CIANO]].forEach(([r, cor], i) => { neon(parado, arco(r, 0.62), cor, { r: 0.022, halo: 0.13 }).position.z = PAREDE_Z + 0.06 + i * 0.005; });
    neon(parado, [[-15, 0], [15, 0]], CIANO, { r: 0.02, halo: 0.16 }).position.set(0, 0.06, PAREDE_Z + 0.05); // rodapé

    // De cada lado do ecrã (os mais afastados só se veem em janelas largas)
    [['comando', -5.95, 3.75, 0.95, 0.12], ['nota', -5.95, 2.45, 0.78, -0.1], ['coracao', 5.95, 3.75, 0.82, 0.1], ['raio', 5.95, 2.45, 0.92, -0.08],
      ['estrela', -7.6, 3.1, 1.05, 0.1], ['joystick', 7.6, 3.1, 1.1, 0], ['raio', -9.1, 3.7, 0.95, 0.1], ['comando', 9.3, 3.6, 1, -0.1], ['coracao', -9.2, 2.2, 0.8, -0.1], ['nota', 9.2, 2.2, 0.8, 0.1]]
      .forEach(([nome, x, y, tam, giro]) => desenho(parado, nome, x, y, PAREDE_Z + 0.06, tam, giro));

    // Riscos no chão, como na primeira versão: vêm da frente, passam à volta do tapete e vão até às máquinas
    const riscos = new THREE.Group();
    const curva = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(70).map((v) => [v.x, v.y]);
    for (const l of [-1, 1]) [[0, AMARELO], [0.17, ROXO]].forEach(([d, cor]) => {
      neon(riscos, curva([[l * (2.5 + d), -2.6], [l * (1.75 + d), -0.7], [l * (1.55 + d), 0.4], [l * (2.05 + d * 0.8), 1.45], [l * (3.2 + d * 0.3), 1.72 + d], [l * 4.4, 1.9 + d], [l * 6.5, 1.75 + d], [l * 12, 1.8 + d]]), cor, { r: 0.017, halo: 0.1 });
    });
    riscos.rotation.x = -PI / 2; riscos.position.y = 0.012;
    parado.add(riscos);
    g.add(parado);
  }

  /* ======================= Ecrã gigante ======================= */
  const VIDRO = `uniform float tempo, batida, clarao; uniform vec3 corClarao; varying vec2 vP;
    void main() {
      vec2 p = vP;
      vec3 c = mix(vec3(0.07, 0.06, 0.17), vec3(0.15, 0.10, 0.34), smoothstep(-1.1, 1.1, p.y));
      float faixa = smoothstep(0.0, 0.02, abs(fract((p.x + p.y * 0.6) * 0.32 - tempo * 0.035) - 0.5) - 0.25); // riscas largas a andar
      c += vec3(0.05, 0.03, 0.10) * faixa;
      float col = floor(p.x * 3.2); // barras do som, em baixo
      float alto = 0.16 + 0.34 * abs(sin(col * 1.9 + floor(tempo * 3.6) * 2.3)) * (0.55 + 0.45 * batida);
      float barra = step(p.y + 1.08, alto) * step(0.12, fract(p.x * 3.2)) * step(0.3, fract((p.y + 1.08) * 16.0));
      c = mix(c, mix(vec3(0.30, 0.16, 0.72), vec3(0.95, 0.25, 0.62), (p.y + 1.08) * 2.0), barra * 0.5);
      vec2 q = abs(fract(p * 15.0) - 0.5); // quadradinhos do painel de luzes
      c *= 0.80 + 0.24 * smoothstep(0.5, 0.36, max(q.x, q.y));
      c += corClarao * clarao * (0.35 + 0.4 * smoothstep(5.0, 0.0, length(p * vec2(1.0, 2.0))));
      gl_FragColor = vec4(c, 1.0);
    }`;
  function ecraGigante() {
    const g = new THREE.Group(), fixo = new THREE.Group(), { l, a } = ECRA;
    g.position.set(0, ECRA.y, ECRA.z);
    const vidro = meu(new THREE.Mesh(new THREE.ShapeGeometry(retangulo(l, a, 0.2), 6), new THREE.ShaderMaterial({
      uniforms: { tempo: { value: 0 }, batida: { value: 0 }, clarao: { value: 0 }, corClarao: { value: new THREE.Color(0, 1, 0.4) } }, vertexShader: VARYING, fragmentShader: VIDRO,
    })));
    const moldura = malha(placa(l + 0.42, a + 0.42, 0.34, 0.3), '#2b1766'); moldura.position.z = -0.17;
    const dentro = malha(placa(l + 0.14, a + 0.14, 0.25, 0.02), AZUL, true); dentro.position.z = -0.012;
    fixo.add(moldura, dentro);
    const borda = (l2, a2, r) => retangulo(l2, a2, r).getPoints(6).map((v) => [v.x, v.y]);
    neon(fixo, borda(l + 0.42, a + 0.42, 0.34), LARANJA, { fechado: true, r: 0.034, halo: 0.19 });
    neon(fixo, borda(l + 0.1, a + 0.1, 0.24), ROSA, { fechado: true, r: 0.018, halo: 0.09 }).position.z = 0.01;
    for (const x of [-3.4, 3.4]) { // cabos até ao teto
      const c = malha(new THREE.CylinderGeometry(0.03, 0.03, 4, 8), '#4a3a8c'); c.position.set(x, 3.2, -0.2); fixo.add(c);
    }
    // Projetores presos por baixo, virados para o tapete
    const FOCOS = [[-3, ROSA], [-1.75, CIANO], [1.75, AMARELO], [3, VERDE]];
    for (const [x] of FOCOS) {
      const f = malha(new THREE.CylinderGeometry(0.07, 0.1, 0.2, 14), '#3a2a80');
      f.position.set(x, -a / 2 - 0.27, 0.05); f.rotation.set(-0.5, 0, x * 0.12);
      fixo.add(f);
    }
    g.add(vidro, fixo);
    return { g, vidro, fixo, FOCOS };
  }
  /** Feixe de luz: um cone sem fundo, que se apaga à medida que desce. */
  function feixe(cor) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.62, 3.1, 28, 1, true).translate(0, -1.55, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { cor: { value: new THREE.Color(cor) }, forca: { value: 0.3 } },
      vertexShader: 'varying float vY; varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vY = uv.y; vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 cor; uniform float forca; varying float vY; varying vec3 vN, vV;
        void main() {
          float borda = abs(dot(normalize(vN), normalize(vV)));
          gl_FragColor = vec4(cor, forca * pow(vY, 1.4) * pow(borda, 1.5));
          #include <colorspace_fragment>
        }`,
    }));
    m.renderOrder = 11;
    return meu(m);
  }

  /* ======================= Letreiro ======================= */
  const TINTAS = { amarelo: ['#fff7c9', '#ffc21f'], vermelho: ['#ffe3e6', '#ff2f4e'], azul: ['#e2f9ff', '#1fb6ff'], verde: ['#e6ffee', '#22e36b'] };
  function criarLetreiro() {
    const g = new THREE.Group(), fixo = new THREE.Group(), { l, a } = LETREIRO;
    const [c, mapa] = tela(2048, floor(2048 * (a - 0.1) / (l - 0.1)));
    const caixa = malha(placa(l, a, 0.16, 0.16), '#160c38'); caixa.position.z = -0.09;
    fixo.add(caixa);
    neon(fixo, retangulo(l, a, 0.16).getPoints(6).map((v) => [v.x, v.y]), ROXO, { fechado: true, r: 0.026, halo: 0.14 });
    const frente = meu(new THREE.Mesh(new THREE.PlaneGeometry(l - 0.1, a - 0.1), new THREE.MeshBasicMaterial({ map: mapa, transparent: true, fog: false })));
    frente.position.z = 0.02;
    g.add(fixo, frente);
    g.position.set(0, LETREIRO.y, ECRA.z + 0.24);
    let texto = '', tinta = 'amarelo', desde = 0;
    function pintar() {
      const { width: L, height: A } = c.canvas, F = min(A * 0.58, ((L * 0.94) / max(1, [...texto].length)));
      const [clara, forte] = TINTAS[tinta];
      c.clearRect(0, 0, L, A);
      c.shadowColor = forte;
      c.fillStyle = forte;
      for (const b of [46, 22]) { c.shadowBlur = b; escrever(c, texto, L / 2, A / 2 + F * 0.09, F); }
      c.shadowBlur = 0; c.fillStyle = clara;
      escrever(c, texto, L / 2, A / 2 + F * 0.09, F);
      mapa.needsUpdate = true;
    }
    letra.loaded.then(pintar, () => {});
    return {
      g, fixo,
      escrever(novo, cor) { if (novo === texto && cor === tinta) return; texto = novo; tinta = cor; desde = performance.now(); pintar(); },
      animar(batida) { // treme ao ligar e depois respira com a música
        const k = (performance.now() - desde) / 1000;
        frente.material.opacity = k < 0.3 ? (floor(k * 22) % 2 ? 0.25 : 1) : 0.9 + 0.1 * batida;
        const salto = 1 + 0.07 * exp(-7 * k) * cos(16 * k);
        frente.scale.set(salto, salto, 1);
      },
    };
  }

  /* ======================= Cartas ======================= */
  const imagens = {}; // cada desenho carrega-se uma vez
  function pictograma(id) {
    if (!imagens[id]) {
      const [g, t] = tela(512, 512), img = new Image();
      img.onload = () => { // em azul-escuro, como os contornos do jogo
        g.drawImage(img, 0, 0, 512, 512);
        g.globalCompositeOperation = 'source-in'; g.fillStyle = AZUL; g.fillRect(0, 0, 512, 512);
        t.needsUpdate = true;
      };
      img.src = SOR.config.RITMO.MOVIMENTOS.find((m) => m.id === id).img;
      imagens[id] = t;
    }
    return imagens[id];
  }
  let pecasCarta = null; // geometrias e texturas iguais em todas as cartas
  function moldes() {
    if (pecasCarta) return pecasCarta;
    const { l, a } = CARTA, fl = l - 0.13, fa = a - 0.13;
    const uv = (g) => { const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / fl + 0.5, P.getY(i) / fa + 0.5); return g; };
    // Frente branca com a base mais escura (a cor vem do material) e costas roxas com o "?"
    const [f, frente] = tela(128, 146);
    f.fillStyle = '#ffffff'; f.fillRect(0, 0, 128, 146); f.fillStyle = '#d9d2c2'; f.fillRect(0, 132, 128, 14);
    const [c, costas] = tela(512, 584);
    const pintarCostas = () => {
      const d = c.createLinearGradient(0, 0, 0, 584);
      d.addColorStop(0, '#8a4dff'); d.addColorStop(1, '#5a1fd1');
      c.fillStyle = d; c.fillRect(0, 0, 512, 584);
      c.fillStyle = 'rgba(255,255,255,0.13)';
      for (let y = 0; y < 13; y++) for (let x = 0; x < 11; x++) bola(c, x * 52 + (y % 2) * 26, y * 48 + 8, 11);
      c.fillStyle = '#42119f'; c.fillRect(0, 536, 512, 48);
      c.lineJoin = 'round';
      c.shadowColor = AZUL; c.shadowBlur = 0;
      c.fillStyle = AZUL;
      for (const [x, y] of [[-15, 0], [15, 0], [0, -15], [0, 15], [-11, -11], [11, -11], [-11, 11], [11, 11], [0, 30], [11, 26], [-11, 26]]) escrever(c, '?', 256 + x + 14, 282 + y, 330);
      c.fillStyle = '#ffffff';
      escrever(c, '?', 256 + 14, 282, 330);
      costas.needsUpdate = true;
    };
    pintarCostas();
    letra.loaded.then(pintarCostas, () => {});
    pecasCarta = {
      rebordo: placa(l + 0.09, a + 0.09, 0.22, 0.07), corpo: placa(l, a, 0.18, 0.11), face: uv(new THREE.ShapeGeometry(retangulo(fl, fa, 0.13), 6)),
      desenho: new THREE.PlaneGeometry(fa * 0.84, fa * 0.84), frente, costas,
      aura: tubo(retangulo(l + 0.12, a + 0.12, 0.23).getPoints(6).map((v) => [v.x, v.y]), 0.16, true, 12), traco: placa(1.02, 0.2, 0.1, 0.08), tracoFora: placa(1.16, 0.34, 0.17, 0.05),
    };
    // Seta entre duas cartas (o desenho da v1, com contorno de autocolante)
    pecasCarta.seta = SOR.letras.desenhar(new THREE.Shape(), 110, [[0, 28, 8], [50, 28, 5], [50, 0, 8], [110, 50, 10], [50, 100, 8], [50, 72, 5], [0, 72, 8]]);
    const amarelo = new THREE.Color(AMARELO), n = pecasCarta.aura.attributes.position.count;
    pecasCarta.aura.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => amarelo.toArray()).flat(), 3));
    return pecasCarta;
  }
  function criarCarta(id, matHalo) {
    const M = moldes(), g = new THREE.Group(), eixo = new THREE.Group(), Z = 0.0555;
    const basico = (op) => new THREE.MeshBasicMaterial({ fog: false, ...op });
    const face = new THREE.Mesh(M.face, basico({ map: M.frente }));
    const costas = new THREE.Mesh(M.face, basico({ map: M.costas }));
    const figura = new THREE.Mesh(M.desenho, basico({ map: pictograma(id), transparent: true }));
    face.position.z = Z; figura.position.set(0, 0.03, Z + 0.004);
    costas.position.z = -Z; costas.rotation.y = PI;
    eixo.add(new THREE.Mesh(M.rebordo, basico({ color: '#ffffff' })), new THREE.Mesh(M.corpo, basico({ color: AZUL })), face, figura, costas);
    // X de quem não chegou a tempo
    const xis = new THREE.Group();
    for (const a of [-1, 1]) {
      const fora = new THREE.Mesh(M.tracoFora, basico({ color: AZUL })), dentro = new THREE.Mesh(M.traco, basico({ color: a > 0 ? '#ff3b4e' : '#f22b40' }));
      fora.rotation.z = dentro.rotation.z = (a * PI) / 4;
      dentro.position.z = 0.03 + a * 0.002;
      xis.add(fora, dentro);
    }
    xis.position.z = Z + 0.05; xis.visible = false;
    eixo.add(xis);
    const aura = new THREE.Mesh(M.aura, matHalo); // luz à volta da carta que é para fazer agora
    aura.visible = false; aura.renderOrder = 10;
    g.add(eixo, aura);
    return { g, eixo, face, xis, aura, giro: 0, alvo: 0, espera: 0, entra: 0, sai: null, salto: 0, abana: 0 };
  }

  /* ======================= Barra do tempo ======================= */
  function criarBarra() {
    const g = new THREE.Group(), { l, a } = BARRA;
    const anel = retangulo(l + 0.1, a + 0.1, (a + 0.1) / 2); anel.holes.push(retangulo(l, a, a / 2, new THREE.Path()));
    const peca = (geo, cor, z) => { const m = malha(geo, cor, true); m.position.z = z; return m; };
    const fixo = new THREE.Group();
    fixo.add(peca(placa(l + 0.2, a + 0.2, (a + 0.2) / 2, 0.02), '#ffffff', 0.02), peca(placa(l + 0.1, a + 0.1, (a + 0.1) / 2, 0.02), AZUL, 0.035),
      peca(new THREE.ExtrudeGeometry(anel, { depth: 0.03, bevelEnabled: false, curveSegments: 8 }), AZUL, 0.055));
    SOR.fundir(fixo, { volume: false });
    const cheio = meu(new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), new THREE.ShaderMaterial({
      uniforms: { cor: { value: new THREE.Color() }, tempo: { value: 0 }, largo: { value: l } },
      vertexShader: 'varying vec2 vP; uniform float largo; void main() { vP = vec2(uv.x * largo, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 cor; uniform float tempo; varying vec2 vP;
        void main() {
          vec3 c = cor * (vP.y < 0.24 ? 0.72 : 1.0);
          c = mix(c, vec3(1.0), 0.34 * smoothstep(0.48, 0.52, abs(fract(vP.x * 1.7 + vP.y * 0.3 - tempo * 0.6) - 0.5) + 0.25));
          c = mix(c, vec3(1.0), 0.5 * smoothstep(0.80, 0.84, vP.y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    })));
    cheio.position.set(-l / 2, 0, 0.05); cheio.scale.set(1, a, 1);
    const bomba = SOR.premios.criar('bomba');
    bomba.scale.setScalar(1.75); bomba.position.set(0, 0.03, 0.22);
    g.add(fixo, cheio, bomba);
    const CORES = { verde: new THREE.Color(0.24, 0.92, 0.42), vermelho: new THREE.Color(1.0, 0.25, 0.30) };
    let valor = 1, tipo = null;
    return {
      g, bomba,
      por(k, qual) { tipo = k === null ? null : qual; if (k !== null) valor = min(1, max(0, k)); },
      animar(t) {
        g.visible = tipo !== null;
        if (!tipo) return;
        cheio.material.uniforms.cor.value.copy(CORES[tipo]);
        cheio.material.uniforms.tempo.value = t;
        cheio.material.uniforms.largo.value = l * valor;
        cheio.scale.x = max(0.001, l * valor);
        bomba.visible = tipo === 'vermelho';
        if (!bomba.visible) return;
        const pressa = 1 - valor; // quanto menos tempo, mais treme
        bomba.position.x = min(l / 2 - 0.16, max(-l / 2 + 0.16, -l / 2 + l * valor));
        bomba.rotation.z = sin(t * (6 + 22 * pressa)) * (0.08 + 0.16 * pressa);
        bomba.scale.setScalar(1.75 + 0.4 * pressa * abs(sin(t * (4 + 8 * pressa))));
        bomba.userData.faisca.scale.setScalar(0.03 + 0.024 * abs(sin(t * 17)));
      },
    };
  }

  /* ======================= Máquinas de arcada ======================= */
  const JOGO = `uniform float tempo; uniform int tipo; varying vec2 vUv;
    float dentro(vec2 p, vec2 c, vec2 m) { vec2 d = abs(p - c) - m; return step(max(d.x, d.y), 0.0); }
    void main() {
      vec2 p = (floor(vUv * vec2(36.0, 30.0)) + 0.5) / vec2(36.0, 30.0); // píxeis grandes, como nos jogos antigos
      vec3 c = vec3(0.06, 0.05, 0.16);
      if (tipo == 0) { // Rua Maluca: carros a passar e alguém a atravessar
        float f = floor(p.y * 6.0), y = fract(p.y * 6.0), v = (mod(f, 2.0) * 2.0 - 1.0) * (0.16 + 0.05 * f);
        bool relva = mod(f, 3.0) < 0.5;
        c = relva ? vec3(0.35, 0.82, 0.38) : vec3(0.27, 0.28, 0.40);
        if (!relva && fract(p.x * 1.3 + tempo * v + f * 0.37) < 0.27 && abs(y - 0.5) < 0.32) c = f < 3.0 ? vec3(1.0, 0.36, 0.40) : vec3(1.0, 0.82, 0.25);
        float passo = mod(floor(tempo * 1.6), 6.0);
        c = mix(c, vec3(1.0), dentro(p, vec2(0.5, (passo + 0.5) / 6.0), vec2(0.045, 0.06)));
      } else if (tipo == 1) { // Muro Maluco: paredes a chegar, com o buraco ao meio
        float k = fract(tempo * 0.42); vec2 q = p - vec2(0.5, 0.45);
        c = mix(vec3(0.16, 0.10, 0.40), vec3(0.95, 0.45, 0.30), step(q.y, -0.12) * 0.35);
        float t = 0.08 + 0.55 * k * k;
        float muro = dentro(q, vec2(0.0), vec2(t * 1.25, t)), buraco = max(dentro(q, vec2(0.0, -t * 0.25), vec2(t * 0.2, t * 0.75)), dentro(q, vec2(0.0, t * 0.2), vec2(t * 0.75, t * 0.17)));
        vec3 tijolo = mix(vec3(1.0, 0.55, 0.25), vec3(0.85, 0.38, 0.18), step(0.5, fract(p.y * 9.0)));
        c = mix(c, tijolo, muro * (1.0 - buraco));
        c = mix(c, vec3(1.0), max(dentro(q, vec2(0.0, -0.13), vec2(0.03, 0.13)), dentro(q, vec2(0.0, -0.04), vec2(0.12, 0.025))));
      } else if (tipo == 2) { // Chuva de Coisas
        for (int i = 0; i < 6; i++) {
          float n = float(i), y = 1.1 - fract(tempo * (0.22 + 0.03 * n) + n * 0.37) * 1.3;
          vec3 cor = i == 3 ? vec3(0.75, 0.78, 0.95) : mod(n, 2.0) < 0.5 ? vec3(1.0, 0.82, 0.25) : vec3(1.0, 0.45, 0.70);
          c = mix(c, cor, dentro(p, vec2(0.1 + 0.16 * n, y), vec2(0.05, 0.055)));
        }
        c = mix(c, vec3(0.30, 0.85, 1.0), dentro(p, vec2(0.5 + 0.36 * sin(tempo * 1.3), 0.12), vec2(0.13, 0.04)));
      } else { // Segue o Ritmo: barras ao som da música
        float col = floor(p.x * 9.0), alto = 0.2 + 0.65 * abs(sin(col * 1.7 + floor(tempo * 3.6) * 1.9));
        if (fract(p.x * 9.0) > 0.22 && p.y < alto) c = mix(vec3(0.18, 0.90, 0.95), vec3(1.0, 0.25, 0.65), p.y);
      }
      c *= 0.80 + 0.28 * step(0.4, fract(vUv.y * 30.0));
      gl_FragColor = vec4(c, 1.0);
    }`;
  const NOMES = [['RUA MALUCA', '#35c759', '#0f7a34'], ['MURO MALUCO', '#ff8a2b', '#c9500b'], ['CHUVA', '#ff5fa8', '#c22672'], ['RITMO', '#ffc21f', '#e08600']];
  // Silhueta de lado [para a frente, altura]: painel dos botões, ecrã inclinado e letreiro em cima
  const PERFIL = [[-0.32, 0], [0.32, 0], [0.32, 0.72], [0.48, 0.84], [0.45, 0.93], [0.15, 1.0], [0.05, 1.44], [0.27, 1.52], [0.27, 1.78], [-0.32, 1.78]];
  const deLado = (pts, espessura) => {
    const f = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? f.lineTo(x, y) : f.moveTo(x, y))); f.closePath();
    return new THREE.ExtrudeGeometry(f, { depth: espessura, bevelEnabled: false }).rotateY(-PI / 2).translate(espessura / 2, 0, 0);
  };
  function maquinas(g, jogos) {
    const nomes = NOMES.map(([nome, clara, escura]) => {
      const [c, t] = tela(384, 144);
      const pintar = () => {
        const d = c.createLinearGradient(0, 0, 0, 144); d.addColorStop(0, clara); d.addColorStop(1, escura);
        c.fillStyle = d; c.fillRect(0, 0, 384, 144);
        c.fillStyle = 'rgba(255,255,255,0.22)'; for (let i = 0; i < 12; i++) { c.save(); c.translate(192, 72); c.rotate((i / 12) * 2 * PI); c.beginPath(); c.moveTo(0, 0); c.lineTo(300, -34); c.lineTo(300, 34); c.fill(); c.restore(); }
        const partes = nome.split(' '), F = partes.length > 1 ? 56 : 66;
        partes.forEach((s, i) => {
          const y = 76 + (i - (partes.length - 1) / 2) * 62;
          c.fillStyle = AZUL; for (const [x, dy] of [[-5, 0], [5, 0], [0, -5], [0, 5], [-4, 8], [4, 8], [0, 10]]) escrever(c, s, 196 + x, y + dy, F);
          c.fillStyle = '#ffffff'; escrever(c, s, 196, y, F);
        });
        t.needsUpdate = true;
      };
      pintar(); letra.loaded.then(pintar, () => {});
      const m = new THREE.MeshBasicMaterial({ map: t }); m.userData.proprio = true;
      return m;
    });
    const uniTempo = { value: 0 }; // o mesmo relógio para todas
    const ecras = NOMES.map((_, tipo) => { const m = new THREE.ShaderMaterial({ uniforms: { tempo: uniTempo, tipo: { value: tipo } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: JOGO }); m.userData.proprio = true; return m; });
    const L = 0.78, parado = new THREE.Group();
    const tampa = deLado(PERFIL, 0.05), miolo = deLado(PERFIL.map(([z, y]) => [z - 0.03, max(0, y - 0.02)]), L - 0.1);
    const vidro = new THREE.PlaneGeometry(0.6, 0.45), faixa = new THREE.PlaneGeometry(L - 0.1, 0.235);
    vidro.userData.propria = faixa.userData.propria = true;
    for (const { x, z, giro, jogo } of jogos) {
      const m = new THREE.Group(), p = SOR.pincel(m), [, cor, escura] = NOMES[jogo];
      m.add(malha(miolo, '#20143f'));
      for (const l of [-1, 1]) { const s = malha(tampa, cor); s.position.x = l * (L / 2 - 0.025); m.add(s); }
      // Painel com o manípulo e os botões; ranhuras das moedas
      p('caixa', escura, [0, 0.905, 0.3], [L - 0.1, 0.03, 0.33], { rot: [0.23, 0, 0] });
      p('cilindro', '#d5dcea', [-0.19, 0.975, 0.3], [0.014, 0.12, 0.014]);
      p('esfera', '#ff3b4e', [-0.19, 1.045, 0.3], 0.042);
      [['#ffd23f', 0.03, 0.33], ['#4cc9f0', 0.14, 0.27], ['#7ae582', 0.25, 0.33], ['#ff8fc8', 0.14, 0.37]].forEach(([c, bx, bz]) => p('cilindro', c, [bx, 0.93 - (bz - 0.3) * 0.23, bz], [0.036, 0.04, 0.036], { luz: true }));
      p('caixa', '#3a2a66', [0, 0.36, 0.295], [0.4, 0.34, 0.02]);
      for (const l of [-1, 1]) p('caixa', '#ff5a5f', [l * 0.09, 0.42, 0.31], [0.07, 0.09, 0.01], { luz: true });
      // Néon à volta da frente, dos dois lados
      for (const l of [-1, 1]) {
        const n = neon(m, PERFIL.slice(1, 9).map(([a, b], i) => [a + 0.005, i ? b : 0.04]), cor, { r: 0.013, halo: 0.07 });
        n.rotation.y = -PI / 2; n.position.x = l * (L / 2 - 0.025);
      }
      const e = new THREE.Mesh(vidro, ecras[jogo]); e.position.set(0, 1.225, 0.088); e.rotation.x = -0.224;
      const f = new THREE.Mesh(faixa, nomes[jogo]); f.position.set(0, 1.65, 0.245);
      const luz = new THREE.Group(); luz.add(e, f);
      for (const o of [m, luz]) { o.position.set(x, 0, z); o.rotation.y = giro; }
      parado.add(m); g.add(luz);
    }
    g.add(parado);
    return (t) => { uniTempo.value = t; };
  }

  /* ======================= Sofá, troféus e planta ======================= */
  const SOFA = { x: -2.95, z: -0.95, giro: 0.5 };
  function mobilia(g) {
    const parado = new THREE.Group();
    // Sofá roxo com luz nas costuras
    const s = new THREE.Group(), R1 = '#7a35d6', R2 = '#8f4cf0', R3 = '#5f22b5';
    const peca = (geo, cor, x, y, z, rx = 0) => { const m = malha(geo, cor); m.position.set(x, y, z); m.rotation.x = rx; s.add(m); };
    peca(fofo(2.1, 0.34, 0.9, 0.08), R3, 0, 0.2, 0);
    for (const l of [-1, 1]) { peca(fofo(0.84, 0.2, 0.72, 0.08), R2, l * 0.42, 0.43, 0.08); peca(fofo(0.84, 0.56, 0.22, 0.09), R2, l * 0.42, 0.74, -0.3, -0.16); }
    peca(fofo(1.98, 0.78, 0.22, 0.09), R1, 0, 0.62, -0.46, -0.12);
    for (const l of [-1, 1]) {
      peca(fofo(0.24, 0.62, 0.92, 0.09), R1, l * 1.0, 0.34, 0);
      const n = neon(s, [[0.4, 0.1], [0.4, 0.56], [0.32, 0.64], [-0.36, 0.64]], LARANJA, { r: 0.013, halo: 0.065 }); // (perfil do braço)
      n.rotation.y = -PI / 2; n.position.x = l * 1.0 + 0.0; n.position.z = 0.06; n.position.y = 0.015;
    }
    neon(s, [[-0.92, 1.02], [0.92, 1.02]], LARANJA, { r: 0.013, halo: 0.065 }).position.z = -0.5;
    s.position.set(SOFA.x, 0, SOFA.z); s.rotation.y = SOFA.giro;
    parado.add(s);

    // Estante com troféus
    const e = new THREE.Group(), p = SOR.pincel(e);
    p('caixa', '#34207a', [0, 1.0, -0.17], [1.3, 2.0, 0.05]);
    for (const l of [-1, 1]) p('caixa', '#4b30a8', [l * 0.65, 1.0, 0], [0.07, 2.0, 0.4]);
    for (const y of [0.05, 0.72, 1.36, 1.98]) p('caixa', '#4b30a8', [0, y, 0], [1.3, 0.07, 0.4]);
    neon(e, [[-0.6, 1.92], [0.6, 1.92]], ROSA, { r: 0.012, halo: 0.1 }).position.z = -0.1;
    neon(e, [[-0.6, 1.3], [0.6, 1.3]], CIANO, { r: 0.012, halo: 0.1 }).position.z = -0.1;
    const taca = (x, y, k, cor, sombra) => {
      const t = new THREE.Group(), q = SOR.pincel(t);
      q('caixa', '#2a1a55', [0, 0.05, 0], [0.24, 0.1, 0.2]);
      q('cilindro', sombra, [0, 0.12, 0], [0.075, 0.05, 0.075]); q('cilindro', cor, [0, 0.19, 0], [0.026, 0.12, 0.026]);
      q('meia', cor, [0, 0.4, 0], [0.135, 0.17, 0.135], { rot: [PI, 0, 0] }); q('cilindro', sombra, [0, 0.405, 0], [0.148, 0.03, 0.148]);
      for (const l of [-1, 1]) q('aro', cor, [l * 0.14, 0.33, 0], [0.065, 0.07, 0.09]);
      q('bolinha', '#ffffff', [0, 0.32, 0.12], [0.035, 0.035, 0.02], { luz: true });
      t.position.set(x, y, 0.02); t.scale.setScalar(k); e.add(t);
    };
    taca(0, 1.395, 1.05, '#ffc531', '#e89a12');
    taca(-0.38, 0.755, 0.98, '#dfe6f7', '#a9b6d6'); taca(0.02, 0.755, 1.1, '#ffc531', '#e89a12'); taca(0.41, 0.755, 0.9, '#f0955a', '#c46a30');
    [['urso', -0.42, 1.4 + 0.15, 1.35], ['pato', 0.42, 1.4 + 0.17, 1.3], ['presente', -0.34, 0.09 + 0.16, 1.4], ['urso', 0.3, 0.09 + 0.17, 1.5]].forEach(([tipo, x, y, k]) => { const o = SOR.premios.modelo(tipo); o.position.set(x, y, 0.03); o.scale.setScalar(k); e.add(o); });
    e.position.set(4.05, 0, -2.95); e.rotation.y = -0.42;
    parado.add(e);

    // Planta
    const v = new THREE.Group(), q = SOR.pincel(v);
    q('tronco', '#ff8a3c', [0, 0.19, 0], [0.2, 0.38, 0.2], { rot: [PI, 0, 0] }); q('cilindro', '#e46d1f', [0, 0.38, 0], [0.215, 0.06, 0.215]);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 2 * PI * 2.4, tomba = 0.28 + (i / 11) * 0.62, c = 0.34 - i * 0.008;
      const folha = new THREE.Group(), f = SOR.pincel(folha);
      f('esfera', i % 2 ? '#2fbf71' : '#46dd86', [0, c, 0], [0.075, c, 0.024]);
      folha.rotation.set(0, a, tomba, 'YXZ'); folha.position.y = 0.4;
      v.add(folha);
    }
    v.position.set(-4.45, 0, -0.35); v.scale.setScalar(1.25);
    parado.add(v);
    g.add(parado);
  }

  /* ======================= Tapete de dança ======================= */
  function tapete() {
    const g = new THREE.Group(), fixo = new THREE.Group(), { l, f, a } = TAPETE;
    const base = malha(fofo(l + 0.22, f + 0.22, a + 0.06, 0.05), '#4a3a9c'); base.rotation.x = -PI / 2; base.position.y = a / 2 - 0.03;
    fixo.add(base);
    const aro = neon(fixo, retangulo(l + 0.1, f + 0.1, 0.1).getPoints(5).map((v) => [v.x, v.y]), CIANO, { fechado: true, r: 0.018, halo: 0.1 });
    aro.rotation.x = -PI / 2; aro.position.y = a + 0.008;
    // Nove placas: quatro setas, quatro estrelas e a do meio, onde está o boneco
    const [c, mapa] = tela(768, 768);
    mapa.colorSpace = THREE.NoColorSpace;
    c.fillStyle = '#fff'; c.translate(384, 384);
    for (let i = 0; i < 4; i++) {
      c.save(); c.rotate((i * PI) / 2); c.translate(0, -256);
      c.beginPath(); [[0, -78], [82, 8], [34, 8], [34, 76], [-34, 76], [-34, 8], [-82, 8]].forEach(([x, y]) => c.lineTo(x, y)); c.fill();
      c.translate(256, 0); c.beginPath();
      for (let k = 0; k < 10; k++) { const an = -PI / 2 + (k / 10) * 2 * PI, r = k % 2 ? 32 : 70; c.lineTo(cos(an) * r, sin(an) * r); }
      c.fill(); c.restore();
    }
    const topo = meu(new THREE.Mesh(new THREE.PlaneGeometry(l, f), new THREE.ShaderMaterial({
      uniforms: { simbolos: { value: mapa }, batida: { value: 0 }, par: { value: 0 }, sinal: { value: 0 }, cor: { value: new THREE.Color(0, 1, 0) }, cheio: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D simbolos; uniform float batida, par, sinal, cheio; uniform vec3 cor; varying vec2 vUv;
        void main() {
          vec2 casa = floor(vUv * 3.0), q = fract(vUv * 3.0), d = min(q, 1.0 - q);
          float canto = abs(casa.x - 1.0) + abs(casa.y - 1.0); // 0 = meio, 1 = setas, 2 = estrelas
          float dentro = smoothstep(0.03, 0.05, min(d.x, d.y));
          float acesa = canto < 0.5 ? 0.35 : (abs(canto - 1.0) < 0.5 ? mix(batida, 0.0, par) : mix(0.0, batida, par));
          vec3 tinta = canto > 1.5 ? vec3(1.0, 0.80, 0.22) : (casa.y == 1.0 ? vec3(1.0, 0.30, 0.64) : vec3(0.18, 0.80, 1.0));
          if (canto < 0.5) tinta = vec3(0.60, 0.40, 1.0);
          vec3 c = mix(vec3(0.12, 0.08, 0.30), tinta, 0.42 + 0.5 * acesa);
          c = mix(c, vec3(1.0), texture2D(simbolos, vUv).a * (0.62 + 0.38 * acesa));
          c = mix(c, vec3(0.24, 1.0, 0.50), 0.75 * step(length((vUv - 0.5) * vec2(1.0, 0.8)), cheio * 0.72)); // pose certa: enche-se de verde
          c = mix(c, cor, sinal * 0.8);
          gl_FragColor = vec4(mix(vec3(0.05, 0.03, 0.14), c, dentro), 1.0);
        }`,
    })));
    topo.rotation.x = -PI / 2; topo.position.y = a + 0.004;
    g.add(fixo, topo);
    g.position.z = -0.06;
    return { g, fixo, topo };
  }

  /* ======================= Amigos ======================= */
  /** Dois no sofá e dois a jogar nas máquinas; nunca a personagem do jogador. */
  function amigos(pai, sala) {
    const livres = ['avoze', 'avorosa', 'bia', 'gato', 'panda', 'leo'].filter((id) => id !== SOR.personagens.atual.id);
    const c = cos(SOFA.giro), s = sin(SOFA.giro);
    const sentar = (x) => [SOFA.x + x * c + 0.05 * s, -0.27, SOFA.z - x * s + 0.05 * c];
    return [
      { lugar: sentar(-0.42), giro: SOFA.giro + 0.12, acao: 'sofa' }, { lugar: sentar(0.42), giro: SOFA.giro - 0.05, acao: 'sofa' },
      { lugar: [1.9, 0, -2.42], giro: PI + 0.12, acao: 'maquina' }, { lugar: [2.86, 0, -2.2], giro: PI + 0.3, acao: 'maquina' },
    ].map(({ lugar, giro, acao }, i) => {
      const el = document.createElement('a-entity');
      el.setAttribute('avatar-pose', { personagem: livres[i] });
      el.addEventListener('loaded', () => el.components['avatar-pose'].acao(acao, { ciclo: true, sala, atraso: i * 0.37 }));
      pai.appendChild(el);
      el.object3D.position.set(...lugar);
      el.object3D.rotation.y = giro;
      return el;
    });
  }

  /* ======================= Tudo junto ======================= */
  function criar(pai) {
    const g = new THREE.Group(), matHalo = criarHalo(), haloCarta = criarHalo();
    haloCarta.uniforms.forca.value = 1.2;
    const { m: muro, papel } = parede(), piso = chao(), ecra = ecraGigante(), sinal = criarLetreiro(), pista = tapete(), barra = criarBarra();
    const fixo = new THREE.Group(), vidros = new THREE.Group();
    luzes(fixo); mobilia(fixo);
    const lugares = [[1.9, -3.2, -0.1, 3], [2.88, -3.02, -0.24, 0], [5.35, -2.4, -0.62, 1], [-1.9, -3.2, 0.1, 1], [-2.88, -3.06, 0.2, 2], [-3.84, -2.8, 0.34, 0], [-4.72, -2.4, 0.5, 3], [-5.5, -1.85, 0.68, 1], [6.2, -1.8, -0.8, 2]];
    const jogarMaquinas = maquinas(vidros, lugares.map(([x, z, giro, jogo]) => ({ x, z, giro, jogo })));
    fixo.add(vidros.children.at(-1)); // (o que está parado junta-se ao resto; os ecrãs ficam à parte)
    for (const p of [ecra, sinal, pista]) juntar(p.fixo, matHalo);
    juntar(fixo, matHalo);

    const feixes = ecra.FOCOS.map(([x, cor]) => { const f = feixe(cor); f.position.set(x, ECRA.y - ECRA.a / 2 - 0.3, ECRA.z + 0.1); g.add(f); return f; });
    barra.g.position.set(0, BARRA.y, 0.06);
    const mesa = new THREE.Group(); // as cartas em cima do ecrã
    mesa.position.set(0, CARTA.y, 0.13);
    ecra.g.add(barra.g, mesa);
    const efeitos = SOR.premios.efeitos();
    g.add(muro, piso, fixo, vidros, ecra.g, sinal.g, pista.g, efeitos.g);

    const sala = { alegria: 0, tempo: 0 }; // o que os amigos leem
    const elementos = amigos(pai, sala);
    let cartas = [], setas = [], agora = -1, relogio = 0;
    const X = (i, n) => (i - (n - 1) / 2) * CARTA.passo;
    const limparCartas = (lista) => { for (const c of lista) { mesa.remove(c.g); c.g.traverse((o) => { if (o.isMesh && o.material !== haloCarta) o.material.dispose(); }); } };
    const onde = (i) => mesa.localToWorld(new THREE.Vector3(X(i, cartas.length), 0, 0.3));

    const api = {
      g, efeitos, TAPETE_Y: TAPETE.a,
      letreiro: (texto, cor) => sinal.escrever(texto, cor),
      cartas(ids) {
        limparCartas(cartas);
        for (const s of setas) { mesa.remove(s.g); SOR.libertar(s.g); }
        cartas = ids.map((id, i) => {
          const c = criarCarta(id, haloCarta);
          c.x = X(i, ids.length); c.entra = relogio + 0.25 + i * 0.12;
          mesa.add(c.g);
          return c;
        });
        const mats = ids.length > 1 ? SOR.letras.materiais(['#fff36b', '#ffb01c'], '#d9720e') : null;
        setas = cartas.slice(1).map((c, i) => {
          const s = SOR.letras.montar(moldes().seta, mats, { fundura: 0.12, contorno: 0.1, rebordo: 0.2, empurra: 0 });
          s.position.set(c.x - CARTA.passo / 2, 0, 0.03); s.scale.setScalar(0.001);
          mesa.add(s);
          return { g: s, entra: c.entra + 0.06, some: null };
        });
        agora = -1;
        return ids.length ? 600 + ids.length * 120 : 0; // ms até estarem todas no sítio
      },
      /** O que está virado para a frente fica com as costas à mostra (o "?"), uma carta de cada vez. */
      tapar() { cartas.forEach((c, i) => { c.alvo = 1; c.espera = relogio + i * 0.07; }); for (const s of setas) s.some = relogio; },
      vez(i) { agora = i; },
      espreitar(i) { const c = cartas[i]; c.alvo = 0; c.espera = relogio; c.salto = 1; }, // vira-a para a frente, sem dizer se está certa
      mostrar(i, certa) {
        const c = cartas[i];
        c.alvo = 0; c.espera = relogio; c.salto = 1;
        c.face.material.color.set(certa ? '#74ee9b' : '#ffb3ba');
        c.xis.visible = !certa;
        if (!certa) c.abana = 1;
        efeitos.estalar(onde(i), certa ? ['#5dff9b', '#ffffff', '#ffd23f'] : ['#ff3b4e', '#262a3f', '#ffb703'], certa ? 16 : 22);
      },
      tempo: (k, cor) => barra.por(k, cor),
      segurar(k) { pista.topo.material.uniforms.cheio.value = k; haloCarta.uniforms.certo.value = min(1, k * 1.5); },
      /** O rastilho chegou ao fim: a bomba explode. */
      rebentar() {
        const p = barra.bomba.getWorldPosition(new THREE.Vector3());
        efeitos.estalar(p, ['#ff5a5f', '#ffb703', '#262a3f'], 26);
        efeitos.puf(p, ['#8a90a8', '#4a4f68']);
      },
      clarao(cor) { const u = ecra.vidro.material.uniforms; u.corClarao.value.set(cor).convertLinearToSRGB(); u.clarao.value = SOR.calmo.luz; const p = pista.topo.material.uniforms; p.cor.value.copy(u.corClarao.value); p.sinal.value = 1; piso.material.uniforms.cor.value.copy(u.corClarao.value); piso.material.uniforms.onda.value = 0.6; },
      festejar(forca = 1) { sala.alegria = max(sala.alegria, forca); },

      animar(t, dt, batida) {
        const s = dt / 1000, f = ((batida % 1) + 1) % 1, bate = exp(-3.2 * f), par = abs(floor(batida)) % 2;
        relogio += s;
        sala.alegria = max(0, sala.alegria - s / 1.6); sala.tempo = batida;
        const E = ecra.vidro.material.uniforms, P = pista.topo.material.uniforms, C = piso.material.uniforms;
        E.tempo.value = t; E.batida.value = bate * SOR.calmo.luz; E.clarao.value = max(0, E.clarao.value - s * 1.7);
        P.batida.value = bate; P.par.value = par; P.sinal.value = max(0, P.sinal.value - s * 1.9);
        C.batida.value = bate; C.onda.value += s * 5;
        muro.material.uniforms.batida.value = bate;
        matHalo.uniforms.forca.value = 0.72 + 0.4 * bate;
        haloCarta.uniforms.forca.value = 1 + 0.5 * bate;
        feixes.forEach((x, i) => {
          x.material.uniforms.forca.value = (i % 2 === par ? 0.3 + 0.35 * bate : 0.3) + 0.3 * sala.alegria;
          x.rotation.set(-0.72 + 0.12 * sin(t * 0.9 + i), 0, -x.position.x * 0.2 + 0.2 * sin(t * 0.7 + i * 1.9));
        });
        jogarMaquinas(t);
        sinal.animar(bate);
        barra.animar(t);
        efeitos.animar(dt);
        for (const [i, c] of cartas.entries()) {
          const k = mola(relogio - c.entra), vira = relogio >= c.espera ? c.alvo : c.giro;
          c.giro += (vira - c.giro) * SOR.utils.fatorSuavizacao(dt, 85);
          c.salto = max(0, c.salto - s * 2.4); c.abana = max(0, c.abana - s * 1.7);
          const ativa = i === agora, pulo = ativa ? 0.03 + 0.035 * bate : 0;
          c.g.position.set(c.x + sin(relogio * 46) * 0.06 * c.abana, (1 - k) * 2.2 + 0.018 * sin(t * 1.6 + i * 0.9) + pulo, 0.16 * sin(PI * c.giro) * 2 + (ativa ? 0.12 : 0));
          c.g.scale.setScalar((ativa ? 1.05 + 0.02 * bate : 1) * (1 + 0.22 * sin(PI * c.salto)));
          c.eixo.rotation.y = c.giro * PI;
          c.aura.visible = ativa;
        }
        for (const x of setas) {
          const k = x.some === null ? mola(relogio - x.entra) : 1 - suave((relogio - x.some) * 4);
          x.g.scale.setScalar(max(0.001, 0.3 * k * (1 + 0.08 * bate)));
        }
      },
      libertar() {
        limparCartas(cartas);
        for (const s of setas) SOR.libertar(s.g);
        for (const el of elementos) el.remove();
        papel.dispose();
        efeitos.libertar();
        piso.material.uniforms.desenho.value.dispose();
        pista.topo.material.uniforms.simbolos.value.dispose();
        SOR.libertar(g);
        matHalo.dispose(); haloCarta.dispose();
      },
    };
    return api;
  }

  return { criar };
})();
