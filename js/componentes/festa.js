/*
 * festa.js — Componente A-Frame: o cenário do ecrã inicial.
 *
 * As oito personagens dançam a mesma coreografia (avatar-animacoes.js) num campo com colinas, uma
 * aldeia, um moinho e os carros do jogo a passar. Por cima, o logótipo em letras 3D (letras.js)
 * salta ao mesmo ritmo, à frente dos raios de sol. Se o jogador levantar as duas mãos em frente à
 * câmara (é assim que se começa sem rato), as personagens levantam-nas com ele.
 *
 *   const festa = document.getElementById('festa').components['festa-inicio'];
 *   festa.abrir();   festa.fechar();
 *
 * É construído ao abrir e apagado ao fechar: só se vê uma vez por sessão.
 */
(function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, abs, exp, floor, max, min } = Math;
  const BPM = 112;
  const FOV = 33, CAMARA_Y = 1.75, CAMARA_Z = 10, SUBIR = 0.045; // a câmara aponta um pouco para cima
  const MEIA = Math.tan((FOV * PI) / 360); // meia altura do que se vê, por metro de distância

  /** Marca o que é só deste ecrã, para sair da memória ao fechar (SOR.libertar). */
  const meu = (m) => { m.geometry.userData.propria = true; m.material.userData.proprio = true; return m; };

  /* ======================= Céu com raios ======================= */
  const PINTURA = `
    uniform float tempo, aspeto, batida;
    void main() {
      vec2 p = (vPos - vec2(0.0, 0.42)) * vec2(aspeto, 1.0);
      float r = length(p), a = atan(p.y, p.x), h = vPos.y * 0.5 + 0.5;
      vec3 c = mix(vec3(1.0, 0.94, 0.74), vec3(0.42, 0.84, 1.0), smoothstep(0.46, 0.7, h));
      c = mix(c, vec3(0.09, 0.50, 0.93), smoothstep(0.62, 1.08, h));
      float raio = sin(a * 13.0 + tempo * 0.28);
      raio = smoothstep(-0.6, 0.6, raio / max(fwidth(raio), 0.0001));
      vec3 sol = vec3(1.0, 0.98, 0.84);
      c = mix(c, sol, raio * (0.32 + 0.1 * batida) * smoothstep(2.4, 0.2, r));
      c = mix(c, sol, 0.8 * smoothstep(1.15, 0.05, r));
      gl_FragColor = vec4(c, 1.0);
    }`;
  const criarCeu = () => SOR.fundoDeEcra(PINTURA, { tempo: { value: 0 }, aspeto: { value: 1 }, batida: { value: 0 } });

  /* ======================= Campo ======================= */
  /** Riscas de relva cortada, na diagonal. */
  function relva(c1, c2) {
    const tela = document.createElement('canvas');
    tela.width = 128; tela.height = 4;
    const g = tela.getContext('2d');
    g.fillStyle = c1; g.fillRect(0, 0, 64, 4);
    g.fillStyle = c2; g.fillRect(64, 0, 64, 4);
    const t = new THREE.CanvasTexture(tela);
    t.wrapS = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshToonMaterial({ map: t });
  }

  /** Uma colina vista de frente: o cimo segue altura(x) em z e a encosta desce até à câmara. */
  function colina(altura, z, { fundura, desce, risca, material }) {
    const W = 26, C = 90, L = 8, pos = [], uv = [], idx = [];
    for (let l = 0; l <= L; l++) {
      const s = l / L;
      for (let c = 0; c <= C; c++) {
        const x = -W + (2 * W * c) / C;
        pos.push(x, altura(x) - desce * s ** 1.6, z + fundura * s);
        uv.push((x + s * fundura * 0.35) / risca, s);
      }
    }
    for (let l = 0; l < L; l++) for (let c = 0; c < C; c++) {
      const a = l * (C + 1) + c, b = a + C + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return meu(new THREE.Mesh(g, material));
  }

  const LONGE = (x) => 4.4 + 0.8 * sin(x * 0.16 + 0.6) + 0.35 * sin(x * 0.4);      // colina da aldeia
  const ESTRADA = (x) => 3.02 + 0.28 * sin(x * 0.27 + 2.2);                          // colina dos carros
  const Z_LONGE = -20, Z_ESTRADA = -9;

  function casa(p, x, y, z, { cor = '#fff8ec', telha = '#f2743f', l = 1.3, h = 1.1 } = {}) {
    p('caixa', cor, [x, y + h / 2, z], [l, h, l * 0.9]);
    p('caixa', '#4cb4f5', [x, y + 0.09, z], [l * 1.03, 0.18, l * 0.93]); // rodapé azul
    p('prisma', telha, [x, y + h + 0.24 * l, z], [l * 0.7, l * 0.5, l * 1.05]);
    p('caixa', '#8a4b2a', [x - l * 0.18, y + h * 0.3, z + l * 0.46], [l * 0.24, h * 0.6, 0.04]);
    p('caixa', '#7fd0ff', [x + l * 0.22, y + h * 0.55, z + l * 0.46], [l * 0.24, l * 0.24, 0.04]);
  }

  function campo() {
    const g = new THREE.Group();
    g.add(colina(LONGE, Z_LONGE, { fundura: 6, desce: 6, risca: 3.4, material: relva('#57c3a0', '#4fb795') }));
    g.add(colina(ESTRADA, Z_ESTRADA, { fundura: 7, desce: 3.6, risca: 2.2, material: relva('#7fdc6e', '#6fce60') }));

    // Prado da frente: um planeta pequeno, com as personagens em cima
    const prado = new THREE.Mesh(new THREE.SphereGeometry(30, 90, 40, 0, PI * 2, 0, 0.6), relva('#95e87a', '#83db6b'));
    const { position: sitio, uv } = prado.geometry.attributes; // riscas direitas, a apontar para o horizonte
    for (let i = 0; i < sitio.count; i++) uv.setXY(i, (sitio.getX(i) + sitio.getZ(i) * 0.35) / 2.6, 0);
    prado.position.y = -30;
    g.add(meu(prado));

    // Estrada inclinada para a câmara, com traços brancos e corretor às cores
    const estrada = new THREE.Group(), p = SOR.pincel(estrada);
    for (let x = -24; x < 24; x += 0.8) {
      const y = ESTRADA(x + 0.4), a = Math.atan(ESTRADA(x + 0.8) - ESTRADA(x));
      p('caixa', '#4a4e69', [x + 0.4, y - 0.12, Z_ESTRADA + 0.5], [0.86, 0.1, 1.9], { rot: [0.5, 0, a] });
      p('caixa', floor(x / 0.8) % 2 ? '#ffffff' : '#ff5a5f', [x + 0.4, y - 0.58, Z_ESTRADA + 1.36], [0.84, 0.16, 0.2], { rot: [0.5, 0, a] });
      if (floor(x / 0.8) % 2) p('caixa', '#ffffff', [x + 0.4, y - 0.05, Z_ESTRADA + 0.53], [0.5, 0.1, 0.1], { rot: [0.5, 0, a] });
    }
    g.add(SOR.fundir(estrada, { volume: false }));

    // Aldeia, árvores e moinho
    const vila = new THREE.Group(), v = SOR.pincel(vila), P = SOR.cenario.PLANTAS;
    for (const [x, op] of [[-13.6, {}], [-11.9, { cor: '#ffe7b8', telha: '#e8543f', h: 1.5 }], [-10.1, { l: 1.15 }], [-16.2, { cor: '#ffd9e6' }], [15.6, { cor: '#ffe7b8' }]]) {
      casa(v, x, LONGE(x) - 0.15, Z_LONGE + 0.4, op);
    }
    const plantar = (nome, x, y, z, e) => { const { g: a } = P[nome](); a.position.set(x, y, z); a.scale.setScalar(e); vila.add(a); };
    [['redonda', -15, 1.1], ['cipreste', -12.8, 0.9], ['redonda', -8.4, 1.2], ['pinheiro', -6.6, 1.1], ['redonda', 6.4, 1.1], ['pinheiro', 8, 1.2], ['cipreste', 13.6, 1], ['redonda', 17.2, 1.2], ['outono', -18.4, 1.2]]
      .forEach(([n, x, e]) => plantar(n, x, LONGE(x) - 0.2, Z_LONGE + 0.6, e));
    [['arbustoFlor', -9.2, 1.1], ['arbusto', -6.8, 1.3], ['arbustoFlor', -3.6, 1.1], ['arbusto', 4.4, 1.2], ['arbustoFlor', 7.4, 1.3], ['arbusto', 10, 1.1]]
      .forEach(([n, x, e]) => plantar(n, x, ESTRADA(x) - 1.25, Z_ESTRADA + 2.6, e));
    const mx = 11, my = LONGE(11) - 0.2;
    v('tronco', '#ffffff', [mx, my + 1.2, Z_LONGE + 0.5], [0.95, 2.4, 0.95]);
    v('tronco', '#4cb4f5', [mx, my + 0.2, Z_LONGE + 0.5], [0.98, 0.4, 0.98]);
    v('cone', '#e8543f', [mx, my + 2.85, Z_LONGE + 0.5], [0.95, 0.95, 0.95]);
    v('caixa', '#8a4b2a', [mx, my + 0.55, Z_LONGE + 1.4], [0.42, 0.8, 0.1]);
    g.add(SOR.fundir(vila, { volume: false }));
    const velas = new THREE.Group(), w = SOR.pincel(velas);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2;
      w('caixa', '#8a5a34', [cos(a) * 0.85, sin(a) * 0.85, 0], [1.7, 0.08, 0.06], { rot: [0, 0, a] });
      w('caixa', '#fff3cf', [cos(a) * 1.05 - sin(a) * 0.24, sin(a) * 1.05 + cos(a) * 0.24, 0.02], [1.15, 0.42, 0.04], { rot: [0, 0, a] });
    }
    w('esfera', '#ffd23f', [0, 0, 0.05], 0.16);
    SOR.fundir(velas, { volume: false });
    velas.position.set(mx, my + 2.35, Z_LONGE + 1.6);
    g.add(velas);
    return { g, velas };
  }

  function nuvem(tam) {
    const g = new THREE.Group(), p = SOR.pincel(g);
    for (const [x, y, r] of [[-1.25, -0.05, 0.62], [-0.5, 0.3, 0.86], [0.45, 0.18, 0.98], [1.3, -0.08, 0.66]]) {
      p('esfera', '#cfeaff', [x, y - 0.1, -0.12], [r, r * 0.82, r * 0.5], { luz: true });
      p('esfera', '#ffffff', [x, y, 0], [r * 0.97, r * 0.8, r * 0.5], { luz: true });
    }
    SOR.fundir(g, { volume: false });
    g.scale.setScalar(tam);
    return g;
  }

  /* ======================= Personagens ======================= */
  // [quem, parte da meia largura do ecrã, z]: os da frente nas pontas, os de trás ao pé do botão
  const PAR = [
    ['leo', -0.62, 1.1], ['gato', -0.9, 0.5], ['avoze', -0.75, -1.5], ['sapo', -0.5, -1.2],
    ['bia', 0.62, 1.1], ['panda', 0.9, 0.5], ['avorosa', 0.75, -1.5], ['pinguim', 0.5, -1.2],
  ];
  const chao = (x, z) => Math.sqrt(900 - x * x - z * z) - 30; // altura do prado

  /* ======================= Logótipo ======================= */
  /** O disco de vinil que roda dentro do O. */
  function vinil() {
    const T = 256, M = T / 2, tela = document.createElement('canvas');
    tela.width = tela.height = T;
    const g = tela.getContext('2d');
    const roda = (r, cor) => { g.fillStyle = cor; g.beginPath(); g.arc(M, M, r, 0, PI * 2); g.fill(); };
    roda(M, '#171a2e');
    g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 2;
    for (let r = 66; r < M; r += 9) { g.beginPath(); g.arc(M, M, r, 0, PI * 2); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.22)'; // dois reflexos
    for (const a of [0.5, 0.5 + PI]) { g.beginPath(); g.moveTo(M, M); g.arc(M, M, M, a, a + 0.42); g.fill(); }
    roda(58, '#ff5a5f'); roda(44, '#ffd23f'); roda(12, '#171a2e');
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.29, 40), new THREE.MeshBasicMaterial({ map: t, fog: false }));
    m.position.z = 0.02;
    return meu(m);
  }

  function criarLogo() {
    const g = new THREE.Group(), pecas = []; // pecas: { obj, sitio, giro, entra (s), fase }
    const por = (letras, desvio, entra, passo) => letras.forEach((l, i) => {
      l.position.add(desvio);
      pecas.push({ obj: l, sitio: l.position.clone(), giro: l.rotation.z, tam: l.scale.x, entra: entra + i * passo, fase: i * 0.16 });
    });
    const cima = SOR.letras.palavra('SEGUE O', { cor: ['#ffffff', '#bfe9ff'], lado: '#4f9fe0', arco: 0.42, junto: 0.07 });
    cima.letras.forEach((l) => { l.position.multiplyScalar(0.62); l.scale.setScalar(0.62); });
    por(cima.letras, new THREE.Vector3(-0.72, 0.98, 0), 0.15, 0.06);
    const baixo = SOR.letras.palavra('RITMO', { cor: ['#fff36b', '#ff9d1c'], lado: '#d95f0e', arco: 0.16, junto: 0.08 });
    baixo.letras.forEach((l, i) => { l.rotation.z += [0.05, -0.04, 0.03, -0.03, 0.05][i]; l.scale.setScalar(1.12); l.position.x *= 1.12; });
    por(baixo.letras, new THREE.Vector3(-0.72, -0.12, 0.12), 0.5, 0.09);
    const disco = vinil();
    baixo.letras[4].add(disco);

    // O 2 numa estrela, maior do que as letras
    const pontas = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * PI * 2, r = i % 2 ? 78 : 104;
      return [cos(a) * r, 50 + sin(a) * r, 7];
    });
    const estrela = SOR.letras.montar(SOR.letras.desenhar(new THREE.Shape(), 0, pontas), SOR.letras.materiais(['#ff8a8e', '#f0373f'], '#a81d2c'), { fundura: 0.16, empurra: 0 });
    const dois = SOR.letras.palavra('2', { cor: ['#ffffff', '#ffe58a'], lado: '#e0a800', rebordo: 0.076, empurra: 0 }).letras[0];
    dois.position.set(0, 0, 0.3); dois.scale.setScalar(1.22);
    const selo = new THREE.Group();
    selo.add(estrela, dois);
    selo.position.set(2.62, 0.2, 0.75); // à frente das letras: cola-se por cima do O
    selo.rotation.z = -0.14;
    pecas.push({ obj: selo, sitio: selo.position.clone(), giro: selo.rotation.z, tam: 1, entra: 1.05, fase: 0, selo: true });
    g.add(cima.grupo, baixo.grupo, selo);
    return { g, pecas, disco, estrela };
  }

  /* ======================= Componente ======================= */
  const CONFETES = 90, CORES = ['#ffd23f', '#ff5a5f', '#4cc9f0', '#6fdc7c', '#ff8fc8', '#ffffff'];
  // [forma, cor, x (parte da meia largura), y, z, tamanho]
  const NO_AR = [['nota', '#ffffff', -0.8, 3.2, -1, 0.17], ['nota', '#ffd23f', 0.83, 3.35, -1, 0.17], ['estrela', '#ffd23f', -0.93, 4.35, -1, 0.14],
    ['estrela', '#ffffff', 0.93, 4.2, -1, 0.13], ['nota', '#ff8fc8', -0.36, 2.35, -1.5, 0.12], ['nota', '#6fdc7c', 0.34, 2.3, -1.5, 0.12]];
  const mola = (t) => (t <= 0 ? 0 : 1 - exp(-6.5 * t) * cos(13 * t)); // chega ao sítio a saltar

  AFRAME.registerComponent('festa-inicio', {
    init() {
      this.aberta = false;
      this.festa = { tempo: 0, maos: false }; // o que a coreografia lê
      this.aoReceberPose = (e) => { this.festa.maos = SOR.poses.verificarPose(e.detail.analise, 'maosNoAr'); };
      this.aoMexerRato = (e) => { this.rato = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }; };
    },

    abrir() {
      if (this.aberta) return;
      this.aberta = true;
      this.devolver = SOR.vista.tomar({ fov: FOV, near: 0.5, far: 80, ceu: false, chao: '#cdeec0', nevoeiro: { near: 24, far: 90, color: '#bfe9ff' } });
      this.camara = document.getElementById('camara').getObject3D('camera');
      const cam = document.getElementById('camara').object3D;
      cam.position.set(0, CAMARA_Y, CAMARA_Z);
      cam.rotation.set(SUBIR, 0, 0);
      this.inicio = performance.now();
      this.festa.tempo = 0;
      this.rato = { x: 0, y: 0 };

      const g = (this.grupo = new THREE.Group());
      this.el.setObject3D('festa', g);
      this.ceu = criarCeu();
      const { g: relvado, velas } = campo();
      this.velas = velas;
      this.logo = criarLogo();
      this.nuvens = [[-9, 7.4, -17, 1.5], [9.5, 8, -18, 1.7], [-3.5, 5.9, -21, 1.2], [4.5, 6.3, -22, 1.1], [15, 6.4, -20, 1.3], [-15.5, 6.8, -20, 1.4]]
        .map(([x, y, z, t], i) => { const n = nuvem(t); n.position.set(x, y, z); n.userData.vel = 0.12 + (i % 3) * 0.05; return n; });
      this.ar = NO_AR.map(([forma, cor, f, y, z, tam], i) => ({ obj: SOR.flutuante(forma, cor), f, y, z, tam, fase: i * 1.7 }));
      this.carros = SOR.carros.LISTA.map((c, i) => {
        const carro = SOR.carros.criar(c, SOR.personagens.LISTA[(i * 3 + 2) % SOR.personagens.LISTA.length]);
        carro.scale.setScalar(1.2);
        carro.rotation.x = 0.16;
        return carro;
      });
      this.criarConfetes();
      g.add(this.ceu, relvado, this.logo.g, ...this.nuvens, ...this.ar.map((a) => a.obj), ...this.carros, this.confetes);
      this.criarDancarinos();
      this.enquadrar();
      this.tick(this.inicio, 1); // já tudo no sítio na primeira imagem
      document.addEventListener('sor-pose', this.aoReceberPose);
      window.addEventListener('pointermove', this.aoMexerRato);
    },

    fechar() {
      if (!this.aberta) return;
      this.aberta = false;
      document.removeEventListener('sor-pose', this.aoReceberPose);
      window.removeEventListener('pointermove', this.aoMexerRato);
      for (const d of this.dancarinos) d.el.remove();
      SOR.libertar(this.grupo);
      this.el.removeObject3D('festa');
      this.grupo = this.logo = this.carros = this.dancarinos = null;
      this.devolver();
    },

    criarDancarinos() {
      this.dancarinos = PAR.map(([id, f, z], i) => {
        const el = document.createElement('a-entity');
        el.setAttribute('avatar-pose', { personagem: id });
        el.addEventListener('loaded', () => el.components['avatar-pose'].acao('coreografia',
          { ciclo: true, festa: this.festa, lado: Math.sign(f), atraso: (i % 4) * 0.06 }));
        this.el.appendChild(el);
        const base = new THREE.Group(), cor = SOR.personagens.LISTA.find((p) => p.id === id).cor;
        const p = SOR.pincel(base);
        p('disco', '#ffffff', [0, 0.03, 0], [0.62, 0.06, 0.62]);
        const luz = p('disco', cor, [0, 0.045, 0], [0.54, 0.06, 0.54], { luz: true });
        this.grupo.add(base);
        return { el, base, luz, cor: new THREE.Color(cor), f, z, fase: i };
      });
    },

    criarConfetes() {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.15), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), CONFETES);
      m.frustumCulled = false;
      this.papeis = Array.from({ length: CONFETES }, (_, i) => {
        m.setColorAt(i, new THREE.Color(CORES[i % CORES.length]));
        return { x: Math.random() * 2 - 1, y: Math.random() * 7, z: -3 + Math.random() * 6, vel: 0.35 + Math.random() * 0.4, fase: Math.random() * 6 };
      });
      this.confetes = meu(m);
    },

    /** Põe cada coisa no sítio conforme a forma da janela. */
    enquadrar() {
      this.aspeto = this.camara.aspect;
      this.ceu.material.uniforms.aspeto.value = this.aspeto;
      const meiaLargura = (z) => (CAMARA_Z - z) * MEIA * this.aspeto;
      for (const d of this.dancarinos) {
        const x = d.f * meiaLargura(d.z);
        d.base.position.set(x, chao(x, d.z), d.z);
        d.el.object3D.position.set(x, chao(x, d.z) + 0.085, d.z);
        d.el.object3D.rotation.y = -d.f * 0.35; // viram-se um pouco para o meio
      }
      for (const a of this.ar) a.x = a.f * meiaLargura(a.z);
      const z = 1.4, tam = min(0.74, this.aspeto * 0.43);
      this.logo.g.position.set(0, CAMARA_Y + SUBIR * (CAMARA_Z - z) + 0.45 * (CAMARA_Z - z) * MEIA, z);
      this.logo.g.userData.tam = tam;
    },

    tick(tempo, dt) {
      if (!this.aberta || !dt) return;
      if (this.camara.aspect !== this.aspeto) this.enquadrar();
      const t = tempo / 1000, s = min(dt, 100) / 1000, aberto = (performance.now() - this.inicio) / 1000;
      this.festa.tempo += (s * BPM) / 60;
      const b = this.festa.tempo, bate = exp(-4 * (b % 1)); // 1 em cada batida, a desaparecer
      const u = this.ceu.material.uniforms;
      u.tempo.value = t; u.batida.value = bate;

      this.animarLogo(aberto, b, s);
      this.velas.rotation.z = -t * 0.8;
      for (const n of this.nuvens) { n.position.x += n.userData.vel * s; if (n.position.x > 22) n.position.x = -22; }
      this.animarCarros(t, b);
      for (const d of this.dancarinos) { // as luzes do chão acendem à vez
        const k = 1 + 0.07 * bate;
        d.base.scale.set(k, 1, k);
        const acesa = (floor(b) + d.fase) % 2 === 0 ? 0.55 * bate : 0;
        d.luz.material.color.copy(d.cor).lerp(new THREE.Color('#ffffff'), acesa);
      }
      this.ar.forEach((a, i) => {
        a.obj.position.set(a.x + sin(t * 0.7 + a.fase) * 0.08, a.y + sin(t * 1.3 + a.fase) * 0.12, a.z);
        a.obj.rotation.set(0, sin(t * 0.9 + a.fase) * 0.6, sin(t * 0.6 + a.fase) * 0.3);
        a.obj.scale.setScalar(a.tam * (1 + 0.12 * bate) * max(0.001, mola(aberto - 1.2 - i * 0.08)));
      });
      this.animarConfetes(t, s, aberto);
    },

    animarLogo(aberto, b, s) {
      const { g, pecas, disco, estrela } = this.logo;
      const choque = max(0, aberto - 1.28); // o 2 bate e o resto abana
      const abana = choque > 0 && choque < 0.6 ? exp(-7 * choque) * sin(choque * 55) * 0.05 : 0;
      g.scale.setScalar(g.userData.tam);
      g.rotation.set(this.rato.y * 0.07 - 0.05, this.rato.x * 0.12, 0.035 + abana);
      disco.rotation.z -= s * 2.4;
      estrela.rotation.z += s * 0.25;
      for (const p of pecas) {
        const e = aberto - p.entra, m = mola(e), o = p.obj;
        if (p.selo) { // vem de frente, enorme
          const k = e <= 0 ? 0.001 : 1 + 2.6 * max(0, 1 - e / 0.22) ** 2 - 0.12 * exp(-7 * max(0, e - 0.22)) * cos(20 * e);
          o.scale.setScalar(k * (1 + 0.05 * exp(-4 * (b % 1))));
          o.rotation.z = p.giro + 0.06 * sin(PI * b);
          continue;
        }
        const c = (((b - p.fase) % 2) + 2) % 2, pulo = c < 1 && aberto > 1.9 ? sin(PI * c) : 0; // onda de saltos, batida sim, batida não
        const achata = c >= 1 && c < 1.35 && aberto > 1.9 ? sin(PI * (c - 1) / 0.35) * 0.1 : 0;
        o.position.set(p.sitio.x, p.sitio.y + (1 - m) * 3.2 + pulo * 0.13, p.sitio.z);
        o.rotation.set(-pulo * 0.12, 0, p.giro + (1 - m) * 0.5);
        o.scale.set(p.tam * (1 + achata * 0.7), p.tam * (1 - achata + pulo * 0.04), p.tam);
        o.visible = e > 0;
      }
    },

    animarCarros(t, b) {
      const L = (CAMARA_Z - Z_ESTRADA) * MEIA * this.aspeto + 1.6, n = this.carros.length;
      this.carros.forEach((c, i) => {
        const x = ((t * 1.9 + (i * 2 * L) / n) % (2 * L)) - L;
        const y = ESTRADA(x), a = Math.atan(ESTRADA(x + 0.5) - ESTRADA(x - 0.5));
        c.position.set(x, y, Z_ESTRADA + 0.45);
        c.rotation.z = a;
        const { corpo, rodas } = c.userData, salta = abs(sin(PI * (b + i * 0.5)));
        corpo.position.y = salta * 0.09;
        corpo.rotation.z = 0.05 * sin(PI * 2 * (b + i * 0.5));
        for (const r of rodas) r.gira.rotation.y = -t * 7;
      });
    },

    animarConfetes(t, s, aberto) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), tam = new THREE.Vector3(1, 1, 1);
      const largura = CAMARA_Z * MEIA * this.aspeto * 1.25;
      this.papeis.forEach((p, i) => {
        p.y -= p.vel * s;
        if (p.y < -0.6) p.y = 6.4;
        pos.set(p.x * largura + sin(t * 1.4 + p.fase) * 0.2, p.y, p.z);
        q.setFromEuler(e.set(t * 2.2 + p.fase, t * 1.7 + p.fase * 2, 0));
        this.confetes.setMatrixAt(i, m.compose(pos, q, tam));
      });
      this.confetes.instanceMatrix.needsUpdate = true;
      this.confetes.visible = aberto > 1.25; // começam a cair com o choque do 2
    },
  });
})();
