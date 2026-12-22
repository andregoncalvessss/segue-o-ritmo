/*
 * mundo-cenario.js — Cenário do mapa (usado por mundo.js):
 *   - vários tipos de árvores e arbustos (pinheiro, árvore redonda, cipreste,
 *     bétula, árvore de outono, arbusto, arbusto com flores, rocha, cogumelo);
 *   - terreno à volta: relva até ao horizonte, colinas, montanhas, um lago e uma
 *     floresta ao longe (desenhada com InstancedMesh: centenas de árvores em
 *     poucos desenhos, para não pesar);
 *   - marcas dos pneus na estrada (desenhadas num canvas transparente por cima
 *     da estrada, que se vão apagando devagar);
 *   - mini-mapa (canvas no canto do ecrã).
 * Tudo com formas simples (three.js), no estilo do resto do jogo.
 */
SOR.cenario = (function () {
  const THREE = AFRAME.THREE;

  /* ---------------- Geometrias e materiais partilhados ---------------- */
  const geo = {
    esfera: new THREE.SphereGeometry(1, 14, 10),
    cone: new THREE.ConeGeometry(1, 1, 8),
    cilindro: new THREE.CylinderGeometry(1, 1, 1, 10),
    caixa: new THREE.BoxGeometry(1, 1, 1),
    rocha: new THREE.DodecahedronGeometry(1, 0),
  };
  const mats = {};
  const toon = (cor) => (mats[cor] = mats[cor] || new THREE.MeshToonMaterial({ color: new THREE.Color(cor) }));

  function malha(g, cor, x, y, z, sx = 1, sy = sx, sz = sx) {
    const o = new THREE.Mesh(g, typeof cor === 'string' ? toon(cor) : cor);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  }

  const materialSombra = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false });
  materialSombra.userData.sombraFalsa = true;
  function sombra(r) {
    const s = new THREE.Mesh(new THREE.CircleGeometry(r, 16), materialSombra);
    s.rotation.x = -Math.PI / 2;
    s.position.set(-0.15, 0.02, 0.1);
    return s;
  }
  const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

  /** A mesma cor com uma pequena variação (tom, saturação, luz): cada árvore fica única. */
  function variar(cor, forca = 1) {
    const c = new THREE.Color(cor);
    c.offsetHSL((Math.random() - 0.5) * 0.03 * forca, (Math.random() - 0.5) * 0.12 * forca, (Math.random() - 0.5) * 0.08 * forca);
    // arredonda para poucas variantes (menos materiais diferentes)
    return '#' + c.getHex().toString(16).padStart(6, '0').replace(/(.)./g, '$1$1');
  }

  /* ======================= Árvores e arbustos =======================
   * Cada função devolve { g: grupo, r: raio de colisão (antes da escala) }. */
  const PLANTAS = {
    pinheiro() {
      const g = new THREE.Group();
      g.add(malha(geo.cilindro, variar('#7a4a24'), 0, 0.35, 0, 0.15, 0.7, 0.15));
      // andares do escuro (em baixo) para o claro (em cima), como luz a bater no topo
      const verdes = sortear([['#1b6b45', '#24845a', '#35a06b'], ['#245c48', '#2f7d5e', '#46a27a'], ['#1f7a4a', '#2a9d55', '#52b788']]);
      [[1.0, 1.1, 1.05], [0.78, 1.0, 1.65], [0.52, 0.9, 2.2]].forEach(([r, h, y], i) =>
        g.add(malha(geo.cone, variar(verdes[i]), 0, y, 0, r, h, r)));
      g.add(sombra(1.0));
      return { g, r: 0.7 };
    },
    redonda() { // copa redonda em dois tons (mais clara em cima)
      const g = new THREE.Group();
      g.add(malha(geo.cilindro, variar('#6b4226'), 0, 0.55, 0, 0.14, 1.1, 0.14));
      const [escuro, claro] = sortear([['#2f8f4e', '#5cc46f'], ['#3a9d4f', '#7ad47a'], ['#2b7f55', '#4fb87a']]).map((c) => variar(c));
      g.add(malha(geo.esfera, escuro, 0, 1.5, 0, 0.88, 0.72, 0.88));
      g.add(malha(geo.esfera, escuro, 0.48, 1.32, 0.2, 0.5));
      g.add(malha(geo.esfera, escuro, -0.42, 1.36, -0.25, 0.48));
      g.add(malha(geo.esfera, claro, -0.12, 1.88, 0.12, 0.55, 0.42, 0.55));
      g.add(sombra(0.85));
      return { g, r: 0.5 };
    },
    cipreste() { // alto e estreito, verde-escuro com ponta mais clara
      const g = new THREE.Group();
      g.add(malha(geo.cilindro, '#5c3b22', 0, 0.25, 0, 0.1, 0.5, 0.1));
      g.add(malha(geo.esfera, variar('#1e6b3f'), 0, 1.6, 0, 0.42, 1.45, 0.42));
      g.add(malha(geo.esfera, variar('#2f8a55'), 0.05, 2.3, 0.05, 0.25, 0.7, 0.25));
      g.add(sombra(0.5));
      return { g, r: 0.35 };
    },
    betula() { // tronco branco com riscas e copa verde-clara em dois tons
      const g = new THREE.Group();
      g.add(malha(geo.cilindro, '#f1f1ee', 0, 0.85, 0, 0.11, 1.7, 0.11));
      for (let y = 0.3; y < 1.6; y += 0.33) g.add(malha(geo.caixa, '#2b2d42', 0, y, 0.09, 0.08, 0.035, 0.05));
      g.add(malha(geo.esfera, variar('#86c95f'), 0, 2.0, 0, 0.6, 0.8, 0.6));
      g.add(malha(geo.esfera, variar('#b5e48c'), 0.25, 2.25, 0.12, 0.35));
      g.add(malha(geo.esfera, variar('#a7dd82'), 0.3, 1.75, 0.15, 0.4));
      g.add(sombra(0.65));
      return { g, r: 0.3 };
    },
    outono() { // copa quente em dois tons
      const g = new THREE.Group();
      g.add(malha(geo.cilindro, variar('#6b4226'), 0, 0.55, 0, 0.14, 1.1, 0.14));
      const [escuro, claro] = sortear([['#e76f51', '#f4a261'], ['#e9a23b', '#f6d365'], ['#d1495b', '#ee8959'], ['#f08a24', '#ffc15e']]).map((c) => variar(c, 0.6));
      g.add(malha(geo.esfera, escuro, 0, 1.5, 0, 0.82, 0.68, 0.82));
      g.add(malha(geo.esfera, escuro, -0.4, 1.3, 0.25, 0.45));
      g.add(malha(geo.esfera, claro, 0.1, 1.85, 0.1, 0.5, 0.38, 0.5));
      g.add(sombra(0.8));
      return { g, r: 0.5 };
    },
    arbusto() {
      const g = new THREE.Group();
      const [escuro, claro] = sortear([['#2f8f4e', '#55b86a'], ['#3a9a5b', '#6cc77c'], ['#2b7f55', '#4fb07a']]).map((c) => variar(c));
      [[0, 0.32, 0, 0.42], [0.36, 0.26, 0.1, 0.32], [-0.34, 0.25, -0.05, 0.3]].forEach(([x, y, z, r]) =>
        g.add(malha(geo.esfera, escuro, x, y, z, r)));
      g.add(malha(geo.esfera, claro, 0.05, 0.55, 0.05, 0.26, 0.18, 0.26));
      g.add(sombra(0.65));
      return { g, r: 0.5 };
    },
    arbustoFlor() { // arbusto com flores
      const g = new THREE.Group();
      const verde = variar('#3f8f4f');
      [[0, 0.3, 0, 0.4], [0.32, 0.24, 0.15, 0.3], [-0.3, 0.24, 0.1, 0.28]].forEach(([x, y, z, r]) =>
        g.add(malha(geo.esfera, verde, x, y, z, r)));
      const flor = sortear(['#ff8fab', '#ffffff', '#ffd23f', '#c77dff', '#ff595e']);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.53, r = 0.22 + (i % 3) * 0.08;
        g.add(malha(geo.esfera, flor, Math.cos(a) * r, 0.42 + (i % 2) * 0.12, Math.sin(a) * r, 0.065));
      }
      g.add(sombra(0.6));
      return { g, r: 0.45 };
    },
    rocha() {
      const g = new THREE.Group();
      const r = malha(geo.rocha, variar(sortear(['#8d99ae', '#9a8c98', '#a8a29e'])), 0, 0.28, 0, 0.55, 0.38, 0.5);
      r.rotation.y = Math.random() * 3;
      g.add(r);
      g.add(malha(geo.esfera, variar('#6a994e'), 0.1, 0.5, 0.05, 0.28, 0.08, 0.24)); // musgo
      g.add(sombra(0.6));
      return { g, r: 0.45 };
    },
    cogumelo() { // cogumelo gigante (vermelho com pintas)
      const g = new THREE.Group();
      g.add(malha(geo.cilindro, '#fff3e0', 0, 0.3, 0, 0.12, 0.6, 0.12));
      g.add(malha(geo.esfera, '#e63946', 0, 0.62, 0, 0.38, 0.22, 0.38));
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26;
        g.add(malha(geo.esfera, '#ffffff', Math.cos(a) * 0.2, 0.74, Math.sin(a) * 0.2, 0.05));
      }
      g.add(sombra(0.4));
      return { g, r: 0.3 };
    },
  };
  const PESOS = [['pinheiro', 3], ['redonda', 2.5], ['cipreste', 1.2], ['betula', 1.4], ['outono', 1.2],
    ['arbusto', 2.4], ['arbustoFlor', 1.6], ['rocha', 1], ['cogumelo', 0.5]];
  const PEQUENAS = ['arbusto', 'arbustoFlor', 'rocha', 'cogumelo'];

  /** Uma planta ao calhas (segundo os pesos), com rotação aleatória. */
  function plantaAleatoria(soBaixas = false) {
    const pesos = soBaixas ? PESOS.filter(([t]) => PEQUENAS.includes(t)) : PESOS;
    let r = Math.random() * pesos.reduce((s, [, p]) => s + p, 0);
    let tipo = pesos[0][0];
    for (const [t, p] of pesos) { if ((r -= p) <= 0) { tipo = t; break; } }
    const p = PLANTAS[tipo]();
    p.g.rotation.y = Math.random() * Math.PI * 2;
    p.tipo = tipo;
    p.pequena = PEQUENAS.includes(tipo);
    return p;
  }

  /* ======================= Lago =======================
   * Água "low-poly": uma grelha cortada em forma de elipse, com ondas suaves (os
   * vértices sobem e descem) e faces planas que brilham de forma diferente cada uma
   * (MeshPhong com flatShading). Por baixo, um fundo mais escuro dá profundidade
   * através da água transparente. À volta: areia, espuma a "respirar", seixos,
   * juncos, nenúfares a boiar e brilhos que piscam na água. */
  function criarLago(cx, cz, rx, rz) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const deitar = (m) => { m.rotation.x = -Math.PI / 2; return m; };
    const elipse = (rxx, rzz, cor, y) => deitar(malha(new THREE.CircleGeometry(1, 48), cor, 0, y, 0, rxx, rzz, 1));

    // areia só na margem (um anel: assim não se vê areia através da água)
    const anelAreia = deitar(new THREE.Mesh(new THREE.RingGeometry(0.93, 1.13, 64), toon('#f2dfa0')));
    anelAreia.scale.set(rx, rz, 1);
    anelAreia.position.y = 0.0;
    g.add(anelAreia);
    // fundo em "degraus" de azul: mais escuro no meio (parece mais fundo através da água)
    g.add(elipse(rx * 0.96, rz * 0.96, '#4fb3dc', -0.05));
    g.add(elipse(rx * 0.72, rz * 0.7, '#2f8fc4', -0.1));
    g.add(elipse(rx * 0.45, rz * 0.42, '#1f6fa5', -0.15));

    // superfície: grelha 48×28 com os vértices de fora "puxados" para a borda da elipse
    const agua = new THREE.PlaneGeometry(2 * rx, 2 * rz, 48, 28);
    const pos = agua.attributes.position;
    const base = [];
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i);
      const d = Math.hypot(x / rx, y / rz);
      if (d > 1) { x /= d; y /= d; }
      pos.setXY(i, x, y);
      base.push({ x, y, borda: d >= 0.98 });
    }
    const matAgua = new THREE.MeshPhongMaterial({
      // emissive azul: a luz verde do chão da cena não tinge a água de verde
      color: '#2fa4ef', emissive: '#0b4a80', emissiveIntensity: 0.45,
      specular: '#ffffff', shininess: 80, flatShading: true, transparent: true, opacity: 0.75,
    });
    const superficie = deitar(new THREE.Mesh(agua, matAgua));
    superficie.position.y = 0.06;
    g.add(superficie);

    // espuma na borda (anel branco que "respira")
    const espuma = deitar(new THREE.Mesh(new THREE.RingGeometry(0.97, 1.05, 64),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false })));
    espuma.scale.set(rx, rz, 1);
    espuma.position.y = 0.08;
    g.add(espuma);

    // seixos, juncos e nenúfares
    const margem = new THREE.Group(); // seixos e juncos: parados, fundidos numa só malha
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, k = 1.02 + Math.random() * 0.1;
      const p = malha(geo.rocha, variar('#a8a29e'), Math.cos(a) * rx * k, 0.06, Math.sin(a) * rz * k, 0.12 + Math.random() * 0.15, 0.08, 0.12 + Math.random() * 0.12);
      p.rotation.y = Math.random() * 3;
      margem.add(p);
    }
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const jx = Math.cos(a) * rx * 0.97, jz = Math.sin(a) * rz * 0.97;
      for (let k = 0; k < 6; k++) {
        const h = 0.7 + Math.random() * 0.7;
        const j = malha(geo.cilindro, variar('#4f7d3a'), jx + (Math.random() - 0.5) * 0.6, h / 2, jz + (Math.random() - 0.5) * 0.6, 0.03, h, 0.03);
        j.rotation.z = (Math.random() - 0.5) * 0.3;
        margem.add(j);
        if (k % 2 === 0) margem.add(malha(geo.cilindro, '#7a4a24', j.position.x, h - 0.05, j.position.z, 0.06, 0.22, 0.06));
      }
    }
    g.add(SOR.fundir(margem, { volume: false }));
    const nenufares = [];
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, d = 0.35 + Math.random() * 0.55;
      const n = new THREE.Group();
      n.position.set(Math.cos(a) * rx * d, 0.1, Math.sin(a) * rz * d);
      const folhaN = deitar(malha(new THREE.CircleGeometry(1, 16, 0.4, Math.PI * 1.75), variar('#3f9b4f'), 0, 0, 0, 0.35 + Math.random() * 0.25));
      folhaN.rotation.z = Math.random() * 6;
      n.add(folhaN);
      if (i % 3 === 0) n.add(malha(geo.esfera, sortear(['#ffafcc', '#ffffff', '#ffd6e0']), 0.05, 0.08, 0.05, 0.1, 0.08, 0.1));
      n.userData.fase = Math.random() * 6;
      SOR.fundir(n, { volume: false });
      g.add(n);
      nenufares.push(n);
    }

    // brilhos na água (losangos brancos que aparecem e desaparecem)
    const brilhos = [];
    const matBrilho = () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 18; i++) {
      const b = deitar(new THREE.Mesh(new THREE.CircleGeometry(0.18, 4), matBrilho()));
      b.scale.set(1.8, 0.6, 1);
      b.userData = { fase: Math.random() * 10, vel: 0.6 + Math.random() };
      const a = Math.random() * Math.PI * 2, d = Math.random() * 0.85;
      b.position.set(Math.cos(a) * rx * d, 0.12, Math.sin(a) * rz * d);
      g.add(b);
      brilhos.push(b);
    }

    return {
      grupo: g,
      animar(tempo) {
        const t = tempo / 1000;
        // ondas: soma de duas ondas a viajar em direções diferentes (a borda fica parada)
        for (let i = 0; i < pos.count; i++) {
          const b = base[i];
          const z = b.borda ? 0 : Math.sin(b.x * 0.8 + t * 1.6) * 0.06 + Math.sin(b.y * 1.1 - t * 1.2) * 0.05;
          pos.setZ(i, z);
        }
        pos.needsUpdate = true;
        espuma.material.opacity = 0.45 + Math.sin(t * 1.5) * 0.2;
        const k = 1 + Math.sin(t * 1.5) * 0.008;
        espuma.scale.set(rx * k, rz * k, 1);
        for (const n of nenufares) n.position.y = 0.1 + Math.sin(t * 1.3 + n.userData.fase) * 0.025;
        for (const b of brilhos) {
          const v = Math.sin(t * b.userData.vel * 2 + b.userData.fase);
          b.visible = v > 0.85; // apagado não se desenha
          if (b.visible) b.material.opacity = (v - 0.85) / 0.15 * 0.9;
        }
      },
    };
  }

  /* ======================= Céu do mapa (skybox) =======================
   * Só imagem, SEM luz: não muda a iluminação da cena.
   *  - cúpula enorme pintada por dentro com um degradê (claro no horizonte, da cor
   *    do nevoeiro, e azul forte em cima); escreve profundidade, por isso tapa o
   *    céu-foto da cena enquanto o mapa está aberto;
   *  - nuvens de desenho animado (bolas brancas com a parte de baixo acinzentada);
   *  - um sol desenhado (disco com brilho).
   * Acompanha a câmara: parece infinitamente longe. */
  function ceu({ raio = 420, horizonte = '#cfe3f2', meio = '#7cc3f2', topo = '#3a86d8', nuvens = 16 } = {}) {
    const g = new THREE.Group();
    const geoCeu = new THREE.SphereGeometry(raio, 48, 24);
    const cores = [];
    const cH = new THREE.Color(horizonte), cM = new THREE.Color(meio), cT = new THREE.Color(topo), c = new THREE.Color(), v = new THREE.Vector3();
    const pos = geoCeu.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      const h = Math.max(0, v.y);
      if (h < 0.25) c.copy(cH).lerp(cM, h / 0.25); else c.copy(cM).lerp(cT, Math.min(1, (h - 0.25) / 0.6));
      cores.push(c.r, c.g, c.b);
    }
    geoCeu.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    const cupula = new THREE.Mesh(geoCeu, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
    cupula.renderOrder = 900; // no fim: só pinta onde nada a tapa (e antes do céu-foto, que ela esconde)
    g.add(cupula);

    // Sol desenhado (sem luz): disco amarelo-claro com um halo suave
    const tex = (() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      const x = cv.getContext('2d');
      const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, 'rgba(255,252,235,1)'); gr.addColorStop(0.22, 'rgba(255,245,200,1)');
      gr.addColorStop(0.3, 'rgba(255,230,150,0.55)'); gr.addColorStop(1, 'rgba(255,230,150,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
      return new THREE.CanvasTexture(cv);
    })();
    const sol = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false, depthWrite: false, transparent: true }));
    const az = THREE.MathUtils.degToRad(32), el = THREE.MathUtils.degToRad(12);
    sol.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(raio * 0.9);
    sol.scale.set(90, 90, 1);
    g.add(sol);

    // Nuvens: a maior parte em frente (onde a câmara olha), entre 7º e 18º acima do horizonte
    const geoN = new THREE.SphereGeometry(1, 14, 10);
    const branco = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
    const sombraN = new THREE.MeshBasicMaterial({ color: '#dde8f3', fog: false });
    const matNuvem = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const listaNuvens = [];
    for (let i = 0; i < nuvens; i++) {
      const n = new THREE.Group();
      const partes = 3 + Math.floor(Math.random() * 3);
      const r = 9 + Math.random() * 7;
      for (let k = 0; k < partes; k++) {
        const x = (k - (partes - 1) / 2) * r * 1.15, rr = r * (k === Math.floor(partes / 2) ? 1.35 : 0.8 + Math.random() * 0.3);
        const baixo = new THREE.Mesh(geoN, sombraN);      // parte de baixo acinzentada
        baixo.position.set(x, -rr * 0.18, 0); baixo.scale.set(rr, rr * 0.55, rr * 0.7);
        const cima = new THREE.Mesh(geoN, branco);
        cima.position.set(x, rr * 0.05, 1); cima.scale.set(rr * 0.95, rr * 0.72, rr * 0.7);
        n.add(baixo, cima);
      }
      SOR.fundir(n, { brilho: matNuvem });
      const d = raio * (0.62 + Math.random() * 0.25);
      const a = (Math.random() - 0.5) * 2.2 + (i % 5 === 0 ? Math.PI : 0);
      const elev = THREE.MathUtils.degToRad(7 + Math.random() * 11);
      n.position.set(Math.sin(a) * d, Math.tan(elev) * d, -Math.cos(a) * d);
      n.lookAt(0, n.position.y, 0); // viradas para o centro (para a câmara)
      n.userData = { a, d, vel: (0.006 + Math.random() * 0.01) * (Math.random() < 0.5 ? 1 : -1) };
      g.add(n);
      listaNuvens.push(n);
    }

    return {
      grupo: g,
      /** Segue a câmara e faz as nuvens andar devagar à volta. */
      animar(dt, posCamara) {
        g.position.copy(posCamara);
        const s = dt / 1000;
        for (const n of listaNuvens) {
          n.userData.a += n.userData.vel * s;
          n.position.x = Math.sin(n.userData.a) * n.userData.d;
          n.position.z = -Math.cos(n.userData.a) * n.userData.d;
          n.lookAt(0, n.position.y, 0);
        }
      },
    };
  }

  /* ======================= Terreno à volta ======================= */

  /**
   * Relva até ao horizonte, colinas, montanhas, lago e floresta ao longe. A câmara olha sempre
   * para norte (−z): o que ficaria atrás dela não se faz.
   */
  function terreno(limites) {
    const g = new THREE.Group();
    const [x0, x1] = limites.x, [z0, z1] = limites.z;
    const meioX = (x0 + x1) / 2;

    // Relva enorme com cores a variar suavemente (cores por vértice: nada se sobrepõe,
    // por isso não há "piscar"). Mistura de verde escuro, verde vivo e verde-amarelado.
    const chaoGeo = new THREE.PlaneGeometry(900, 900, 160, 160);
    const cores = [];
    const escuro = new THREE.Color('#5fb466'), vivo = new THREE.Color('#7fd27b'), amarelado = new THREE.Color('#a9dc7c');
    const c = new THREE.Color();
    const pos = chaoGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // o plano ainda não está deitado: x = x do mundo, y = −z do mundo
      const x = pos.getX(i), z = -pos.getY(i);
      const ruido = (Math.sin(x * 0.06) + Math.sin(z * 0.08 + 1.7) + Math.sin((x + z) * 0.035 + 0.4) + Math.sin((x - z) * 0.11)) / 4;
      const t = SOR.utils.limitar(0.5 + ruido * 0.9 + (Math.random() - 0.5) * 0.12, 0, 1);
      if (t < 0.5) c.copy(escuro).lerp(vivo, t * 2); else c.copy(vivo).lerp(amarelado, (t - 0.5) * 2);
      cores.push(c.r, c.g, c.b);
    }
    chaoGeo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    const chao = new THREE.Mesh(chaoGeo, new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true }));
    chao.rotation.x = -Math.PI / 2;
    chao.position.y = -0.02;
    chao.renderOrder = 500; // depois das árvores e da estrada, que o tapam
    g.add(chao);

    // Lago (fora da zona onde o carro anda)
    const lagoX = meioX + 14, lagoZ = z0 - 16;
    const RX = 13.5, RZ = 7.8;
    g.userData.lago = { x: lagoX, z: lagoZ, rx: RX, rz: RZ };
    const lago = criarLago(lagoX, lagoZ, RX, RZ);
    g.add(lago.grupo);

    // Tufos de relva (InstancedMesh: milhares de folhinhas num só desenho), longe da estrada e do lago
    const tufos = [];
    for (let t = 0; t < 6000 && tufos.length < 1200; t++) {
      const x = meioX + (Math.random() - 0.5) * 130, z = Math.random() * 70 - 45;
      if (Math.abs(z) < 2.3) continue;
      if (((x - lagoX) / (RX + 1.8)) ** 2 + ((z - lagoZ) / (RZ + 1.8)) ** 2 < 1) continue;
      for (let k = 0; k < 3; k++) tufos.push({ x: x + (Math.random() - 0.5) * 0.25, z: z + (Math.random() - 0.5) * 0.25, a: (k - 1) * 0.35 });
    }
    const folha = new THREE.ConeGeometry(0.06, 1, 4);
    folha.translate(0, 0.5, 0);
    const relva = new THREE.InstancedMesh(folha, new THREE.MeshToonMaterial({ color: '#ffffff' }), tufos.length);
    const verdesTufo = ['#4fa85a', '#5fb866', '#76c96f', '#8fd47a'].map((h) => new THREE.Color(h));
    const mT = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), ss = new THREE.Vector3(), pp = new THREE.Vector3();
    tufos.forEach((t, i) => {
      ee.set(0, Math.random() * 3, t.a);
      qq.setFromEuler(ee);
      const alt = 0.25 + Math.random() * 0.25;
      mT.compose(pp.set(t.x, 0, t.z), qq, ss.set(1, alt, 1));
      relva.setMatrixAt(i, mT);
      relva.setColorAt(i, verdesTufo[Math.floor(Math.random() * verdesTufo.length)]);
    });
    g.add(relva);

    g.userData.animar = (tempo) => lago.animar(tempo);

    // Colinas suaves à volta da área de jogo (fundidas com as montanhas)
    const relevo = new THREE.Group();
    const verdesColina = ['#6cc77c', '#5fb870', '#7bd389', '#58a86a'];
    for (let i = 0; i < 24; i++) {
      const a = Math.PI * (1 + Math.random());
      const r = 45 + Math.random() * 45;
      const x = meioX + Math.cos(a) * r * 1.3, z = Math.sin(a) * r;
      const larg = 8 + Math.random() * 14;
      if (z > -larg * 0.8 - 2 || !SOR.vida.livre(x, z, larg * 0.8)) continue; // não tapa a estrada nem a linha do comboio
      relevo.add(malha(geo.esfera, sortear(verdesColina), x, -larg * 0.25, z, larg, larg * (0.35 + Math.random() * 0.2), larg * 0.8));
    }

    // Montanhas ao longe (cones de poucas faces, com o topo de rocha). A encosta acaba onde a
    // rocha começa: dois cones um sobre o outro teriam faces no mesmo sítio e ficavam a piscar.
    const encosta = new THREE.CylinderGeometry(0.36, 1, 0.64, 6, 1, true);
    const rocha = new THREE.ConeGeometry(0.36, 0.36, 6, 1, true);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + Math.random() * 0.2;
      const r = 140 + Math.random() * 40;
      const x = meioX + Math.cos(a) * r * 1.2, z = Math.sin(a) * r;
      if (z > 40) continue;
      const alt = 9 + Math.random() * 10, larg = 22 + Math.random() * 16; // baixas: deixam ver o céu
      const monte = malha(encosta, sortear(['#5c8a6e', '#6b9080', '#4f7a63']), x, alt * 0.32 - 1, z, larg, alt, larg);
      monte.rotation.y = Math.random() * 3;
      relevo.add(monte);
      const topo = malha(rocha, '#a3a9b5', x, alt * 0.82 - 1, z, larg, alt, larg);
      topo.rotation.y = monte.rotation.y;
      relevo.add(topo);
    }
    g.add(SOR.fundir(relevo, { volume: false }));

    // Floresta ao longe: InstancedMesh (3 desenhos para centenas de árvores)
    const pontos = [];
    for (let t = 0; t < 2000 && pontos.length < 260; t++) {
      const x = meioX + (Math.random() - 0.5) * 220, z = -3 - Math.random() * 77;
      const dentro = x > x0 - 6 && x < x1 + 6 && z > z0 - 4 && z < z1 + 4;
      const noLago = ((x - lagoX) / 16) ** 2 + ((z - lagoZ) / 10) ** 2 < 1;
      if (!dentro && !noLago && SOR.vida.livre(x, z, 1.6)) pontos.push({ x, z, e: 1.2 + Math.random() * 1.6, cone: Math.random() < 0.6 });
    }
    const troncos = new THREE.InstancedMesh(geo.cilindro, toon('#6b4226'), pontos.length);
    const nCones = pontos.filter((p) => p.cone).length;
    // cor branca no material + cor por instância (cada árvore ao longe com o seu verde)
    const cones = new THREE.InstancedMesh(geo.cone, new THREE.MeshToonMaterial({ color: '#ffffff' }), nCones);
    const copas = new THREE.InstancedMesh(geo.esfera, new THREE.MeshToonMaterial({ color: '#ffffff' }), pontos.length - nCones);
    const verdesLonge = ['#22704a', '#2a7d4f', '#2f8f5a', '#3a9d4f', '#4caf50'].map((h) => new THREE.Color(h));
    const quentesLonge = ['#e9a23b', '#e76f51', '#f4a261'].map((h) => new THREE.Color(h));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p3 = new THREE.Vector3();
    let ic = 0, is = 0;
    pontos.forEach((p, i) => {
      m4.compose(p3.set(p.x, 0.4 * p.e, p.z), q, s.set(0.15 * p.e, 0.8 * p.e, 0.15 * p.e));
      troncos.setMatrixAt(i, m4);
      if (p.cone) {
        m4.compose(p3.set(p.x, 1.7 * p.e, p.z), q, s.set(0.9 * p.e, 2.2 * p.e, 0.9 * p.e));
        cones.setColorAt(ic, sortear(verdesLonge));
        cones.setMatrixAt(ic++, m4);
      } else {
        m4.compose(p3.set(p.x, 1.5 * p.e, p.z), q, s.set(0.85 * p.e, 0.8 * p.e, 0.85 * p.e));
        copas.setColorAt(is, Math.random() < 0.15 ? sortear(quentesLonge) : sortear(verdesLonge));
        copas.setMatrixAt(is++, m4);
      }
    });
    g.add(troncos, cones, copas);
    return g;
  }

  /* ======================= Marcas dos pneus =======================
   * Um canvas TRANSPARENTE deitado por cima de uma zona retangular do chão. As marcas
   * são riscos; de vez em quando apaga-se um pouco de tudo (modo "destination-out"),
   * por isso as marcas desaparecem devagar. Há duas camadas (ver mundo.js):
   *   - estrada: riscos escuros de borracha, por cima do alcatrão;
   *   - relva:   riscos de relva pisada (verde-acastanhado), um pouco acima do chão
   *              e POR BAIXO da estrada (que os tapa).
   * opcoes: { altura (m), cor 'r,g,b', apagar (opacidade apagada a cada 0,5 s) } */
  class Marcas {
    constructor(x0, x1, z0, z1, pxPorMetro = 20, opcoes = {}) {
      Object.assign(this, { x0, x1, z0, z1, k: pxPorMetro });
      this.cor = opcoes.cor || '20,20,28';
      this.apagar = opcoes.apagar ?? 0.035;
      this.canvas = document.createElement('canvas');
      this.canvas.width = Math.round((x1 - x0) * pxPorMetro);
      this.canvas.height = Math.round((z1 - z0) * pxPorMetro);
      this.ctx = this.canvas.getContext('2d');
      this.textura = new THREE.CanvasTexture(this.canvas);
      this.malha = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0),
        new THREE.MeshBasicMaterial({ map: this.textura, transparent: true, depthWrite: false }));
      this.malha.rotation.x = -Math.PI / 2;
      this.malha.position.set((x0 + x1) / 2, opcoes.altura ?? 0.045, (z0 + z1) / 2);
      this.ultimoApagar = 0;
      this.sujo = false;
    }

    dentro(x, z) { return x > this.x0 && x < this.x1 && z > this.z0 && z < this.z1; }

    /** Risco de (xa,za) a (xb,zb), em metros. Só desenha dentro da zona. */
    marca(xa, za, xb, zb, largura = 0.2, forca = 0.35) {
      if (!this.dentro(xa, za) || !this.dentro(xb, zb)) return;
      const c = this.ctx, k = this.k;
      c.strokeStyle = `rgba(${this.cor},${forca})`;
      c.lineWidth = largura * k;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo((xa - this.x0) * k, (za - this.z0) * k);
      c.lineTo((xb - this.x0) * k, (zb - this.z0) * k);
      c.stroke();
      this.sujo = true;
      this.porApagar = Math.ceil(5 / this.apagar); // passagens até não sobrar nada visível
    }

    atualizar(agora) {
      if (this.porApagar > 0 && agora - this.ultimoApagar > 500) { // sem marcas não há nada para apagar nem enviar
        this.porApagar--;
        this.ultimoApagar = agora;
        const c = this.ctx;
        c.globalCompositeOperation = 'destination-out';
        c.fillStyle = `rgba(0,0,0,${this.apagar})`;
        c.fillRect(0, 0, this.canvas.width, this.canvas.height);
        c.globalCompositeOperation = 'source-over';
        this.sujo = true;
      }
      if (this.sujo && agora - (this.ultimoEnvio || 0) > 60) {
        this.textura.needsUpdate = true;
        this.ultimoEnvio = agora;
        this.sujo = false;
      }
    }
  }

  /* ======================= Mini-mapa =======================
   * Desenha num canvas (com o dobro da resolução, para ficar nítido):
   * relva, lago, estrada, árvores, paragens (círculo da cor + emoji), o carro
   * (seta) com o "cone de visão" da câmara, e a paragem onde está, realçada.
   * O mapa anda com o carro; a barra de baixo mostra a estrada toda, com todas as paragens. */
  function desenharMinimapa(canvas, { limites, zonas, obstaculos, lago, carro, zonaAtual, tempo, vida }) {
    const c = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const esc = 6.6, meia = W / 2 / esc, [x0, x1] = [limites.x[0] - 6, limites.x[1] + 6];
    const centro = Math.max(x0 + meia, Math.min(x1 - meia, carro.x));
    const px = (x) => W / 2 + (x - centro) * esc, pz = (z) => H * 0.56 + z * esc;

    c.clearRect(0, 0, W, H);
    // relva com vinheta
    const fundo = c.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.7);
    fundo.addColorStop(0, '#8ee07a'); fundo.addColorStop(1, '#5fb870');
    c.fillStyle = fundo; c.fillRect(0, 0, W, H);
    // lago
    if (lago) {
      c.fillStyle = '#5ec2f0';
      c.beginPath(); c.ellipse(px(lago.x), pz(lago.z), lago.rx * esc, lago.rz * esc, 0, 0, Math.PI * 2); c.fill();
    }
    // limites onde o carro anda (tracejado)
    c.setLineDash([6, 6]); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2;
    c.strokeRect(px(limites.x[0]), pz(limites.z[0]), (limites.x[1] - limites.x[0]) * esc, (limites.z[1] - limites.z[0]) * esc);
    c.setLineDash([]);
    // estrada
    c.fillStyle = '#4a4e69'; c.fillRect(0, pz(-1.6), W, pz(1.6) - pz(-1.6));
    c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.setLineDash([8, 8]);
    c.beginPath(); c.moveTo(0, pz(0)); c.lineTo(W, pz(0)); c.stroke(); c.setLineDash([]);
    // linha do comboio, e o comboio quando passa
    const linha = pz(SOR.vida.LINHA);
    c.strokeStyle = '#80603f'; c.lineWidth = 7; c.setLineDash([3, 5]);
    c.beginPath(); c.moveTo(0, linha); c.lineTo(W, linha); c.stroke(); c.setLineDash([]);
    if (vida.comboio !== null) { c.fillStyle = '#ff5a5f'; c.fillRect(px(vida.comboio) - 6.8 * esc, linha - 5, 13.6 * esc, 10); }
    // árvores e arbustos
    for (const o of obstaculos) {
      c.fillStyle = o.cor || '#2a7d4f';
      c.beginPath(); c.arc(px(o.x), pz(o.z), Math.max(2, o.r * esc * 0.9), 0, Math.PI * 2); c.fill();
    }
    // paragens: círculo da cor, emoji por cima, nome curto por baixo
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const z of zonas) {
      const aqui = zonaAtual === z;
      const r = (aqui ? 15 + Math.sin(tempo / 150) * 2 : 12);
      c.fillStyle = z.cor; c.strokeStyle = aqui ? '#ffffff' : '#1d3557'; c.lineWidth = aqui ? 5 : 3;
      c.beginPath(); c.arc(px(z.x), pz(0), r, 0, Math.PI * 2); c.fill(); c.stroke();
      // ícone num "balão" branco por cima da paragem
      c.fillStyle = '#ffffff'; c.strokeStyle = '#1d3557'; c.lineWidth = 2;
      c.beginPath(); c.arc(px(z.x), pz(0) - 40, 21, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(px(z.x) - 7, pz(0) - 21); c.lineTo(px(z.x) + 7, pz(0) - 21); c.lineTo(px(z.x), pz(0) - 13); c.closePath(); c.fill();
      c.font = '26px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      c.fillStyle = '#000';
      if (z.emoji) c.fillText(z.emoji, px(z.x), pz(0) - 38);
      if (z.id === SOR.carteira.jogoDoDia) { // o jogo do dia: moedas a dobrar
        c.fillStyle = '#ffd23f'; c.strokeStyle = '#0d1430'; c.lineWidth = 3;
        c.beginPath(); c.arc(px(z.x) + 19, pz(0) - 58, 13, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#0d1430'; c.font = '900 14px "Arial Black", Arial, sans-serif'; c.fillText('×2', px(z.x) + 19, pz(0) - 57);
      }
      if (aqui) { // nome só da paragem onde o carro está
        c.font = 'bold 18px "Trebuchet MS", sans-serif';
        c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,0.7)';
        c.strokeText(z.nome, px(z.x), pz(0) + 30);
        c.fillStyle = '#ffd23f'; c.fillText(z.nome, px(z.x), pz(0) + 30);
      }
    }
    // moedas por apanhar
    c.fillStyle = '#ffd23f'; c.strokeStyle = '#0d1430'; c.lineWidth = 2;
    for (const m of vida.moedas) { c.beginPath(); c.arc(px(m.x), pz(m.z), 5, 0, Math.PI * 2); c.fill(); c.stroke(); }
    // cone de visão da câmara (para onde se está a olhar)
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.beginPath(); c.moveTo(px(carro.x), pz(carro.z) + 12);
    c.lineTo(px(carro.x - 14), pz(carro.z - 14)); c.lineTo(px(carro.x + 14), pz(carro.z - 14)); c.closePath(); c.fill();
    // carro: seta vermelha com contorno branco
    c.save();
    c.translate(px(carro.x), pz(carro.z));
    c.rotate(-carro.direcao);
    c.fillStyle = '#e63946'; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(13, 0); c.lineTo(-9, 9); c.lineTo(-4, 0); c.lineTo(-9, -9); c.closePath();
    c.fill(); c.stroke();
    c.restore();
    // a estrada toda: uma pinta por paragem e o carro
    const bx = (x) => 26 + (x - x0) / (x1 - x0) * (W - 52), by = H - 17;
    c.lineCap = 'round';
    c.strokeStyle = '#0d1430'; c.lineWidth = 24; c.beginPath(); c.moveTo(20, by); c.lineTo(W - 20, by); c.stroke();
    c.strokeStyle = '#4a5488'; c.lineWidth = 4; c.beginPath(); c.moveTo(20, by); c.lineTo(W - 20, by); c.stroke();
    c.lineCap = 'butt';
    for (const z of zonas) { c.fillStyle = z.cor; c.beginPath(); c.arc(bx(z.x), by, zonaAtual === z ? 9 : 7, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#e63946'; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(bx(carro.x), by - 2); c.lineTo(bx(carro.x) - 9, by - 19); c.lineTo(bx(carro.x) + 9, by - 19); c.closePath(); c.fill(); c.stroke();
  }

  return { PLANTAS, plantaAleatoria, sombra, terreno, ceu, Marcas, desenharMinimapa };
})();
