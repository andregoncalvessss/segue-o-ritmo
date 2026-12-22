/*
 * estrada-temas.js — Temas da Rua Maluca: cada NÍVEL tem um mundo diferente.
 *
 *   1 🌸 Primavera         relva verde, água azul, nenúfares, pétalas a voar
 *   2 🍂 Outono            relva dourada, água verde-azulada, folhas a cair
 *   3 ❄️ Inverno           neve, água gelada com blocos de gelo, pinheiros com neve, neve a cair
 *   4 🔥 Verão escaldante  areia, rio de LAVA com pedras, catos e palmeiras, brasas a subir
 *   5 🍭 Terra dos Doces   relva cor-de-rosa, rio de chocolate com bolachas, chupa-chupas, granulado
 *
 * O tema de cada faixa vem do nível a que ela pertence (as faixas depois de uma
 * meta já são do tema seguinte); o "ambiente" (partículas no ar e cor do
 * nevoeiro) muda quando o jogador passa a meta.
 *
 * As regras do jogo não mudam com o tema: a lava, o gelo e o chocolate
 * funcionam como o rio (só se pisa nas pedras/gelo/bolachas).
 */
SOR.temasRua = (function () {
  const THREE = AFRAME.THREE;
  const sortear = (l) => l[Math.floor(Math.random() * l.length)];
  const aleatorio = (a, b) => a + Math.random() * (b - a);

  const TEMAS = [
    { id: 'primavera', nome: 'Primavera', emoji: '🌸', relva: ['#68c277', '#5db56c'], casa: '#8bd998', lancil: '#c3c8d1', terra: '#8a6a48', margem: '#d8c48e', nevoeiro: '#b9c9e0',
      queda: 'afogar', surpresa: 'iman', agua: { base: '#3fb0ea', clara: 'rgba(255,255,255,0.28)', escura: 'rgba(20,90,150,0.25)' }, pad: 'nenufar',
      estrada: '#4a4e69', plantas: 'normal', tufo: '#4fa85a', flores: ['#ff8fb1', '#ffd23f', '#ffffff'], ambiente: { tipo: 'petalas', cores: ['#ffb3c6', '#ffffff', '#ffd6e0'] } },
    { id: 'outono', nome: 'Outono', emoji: '🍂', relva: ['#bfa452', '#b3984a'], casa: '#d6c078', lancil: '#bfb5a5', terra: '#7d5a38', margem: '#a07a4a', nevoeiro: '#e2cfae',
      queda: 'afogar', surpresa: 'abobora', agua: { base: '#2f8f9a', clara: 'rgba(255,240,200,0.25)', escura: 'rgba(10,60,60,0.3)' }, pad: 'nenufar',
      estrada: '#4f4a5e', bermas: { cor: '#e76f51', tipo: 'folhas' }, plantas: 'outono', tufo: '#a08c3c', flores: ['#e76f51', '#f4a261', '#e9c46a'], ambiente: { tipo: 'folhas', cores: ['#e76f51', '#f4a261', '#e9c46a', '#d1495b'] } },
    { id: 'inverno', nome: 'Inverno', emoji: '❄️', relva: ['#b7cde3', '#aac3dc'], casa: '#d3e2f0', lancil: '#8c9fb5', terra: '#7d94b0', margem: '#dbe8f4', nevoeiro: '#cfdfee',
      queda: 'congelar', surpresa: 'gelo', agua: { base: '#8fd0ee', clara: 'rgba(255,255,255,0.55)', escura: 'rgba(60,130,180,0.25)' }, pad: 'gelo',
      estrada: '#4b566b', bermas: { cor: '#ffffff', tipo: 'neve' }, neveNosCarros: true, plantas: 'neve', tufo: null, flores: null, ambiente: { tipo: 'neve', cores: ['#ffffff'] } },
    { id: 'fogo', nome: 'Verão Escaldante', emoji: '🔥', relva: ['#dbad66', '#cfa059'], casa: '#ecc98c', lancil: '#a98563', terra: '#8f5a35', margem: '#4a3532', nevoeiro: '#ffd3a1',
      queda: 'queimar', surpresa: 'escudo', agua: { base: '#ff5a1f', clara: 'rgba(255,205,70,0.75)', escura: 'rgba(130,15,0,0.55)', espuma: '#ffb52e', brilha: true }, pad: 'pedra',
      estrada: '#3d3433', bermas: { cor: '#c98d5a', tipo: 'pedras' }, bolhas: true, plantas: 'deserto', tufo: '#b8955a', flores: null, ambiente: { tipo: 'brasas', cores: ['#ff9f1c', '#ffd23f', '#ff5a1f'] } },
    { id: 'doces', nome: 'Terra dos Doces', emoji: '🍭', relva: ['#f3a2c3', '#eb94b8'], casa: '#fbc9dc', lancil: '#fff1d6', terra: '#b5654a', margem: '#fff1d6', nevoeiro: '#ffd6e7',
      queda: 'chocolate', surpresa: 'dobrar', agua: { base: '#7b4a2e', clara: 'rgba(255,220,180,0.35)', escura: 'rgba(60,30,15,0.4)' }, pad: 'bolacha',
      estrada: '#6b3f2a', bermas: { cor: '#ff8fab', tipo: 'doces' }, plantas: 'doces', tufo: '#e86a94', flores: ['#ffd23f', '#4cc9f0', '#7ae582', '#ffffff'], ambiente: { tipo: 'granulado', cores: ['#ff5a5f', '#ffd23f', '#4cc9f0', '#7ae582', '#ffffff'] } },
  ];

  const doNivel = (nivel) => TEMAS[Math.min(TEMAS.length, Math.max(1, nivel)) - 1];

  /* ---------------- Geometrias e materiais ---------------- */
  const geo = {
    esfera: new THREE.SphereGeometry(1, 12, 9),
    cone: new THREE.ConeGeometry(1, 1, 8),
    cil: new THREE.CylinderGeometry(1, 1, 1, 10),
    disco: new THREE.CylinderGeometry(1, 1, 1, 22),
    hexagono: new THREE.CylinderGeometry(1, 1, 1, 6),
    rocha: new THREE.DodecahedronGeometry(1, 0),
    toro: new THREE.TorusGeometry(1, 0.3, 8, 18),
    plano: new THREE.PlaneGeometry(1, 1),
    circulo: new THREE.CircleGeometry(1, 16),
    caixa: new THREE.BoxGeometry(1, 1, 1),
    meia: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  };
  const mats = {};
  const toon = (cor) => (mats['t' + cor] = mats['t' + cor] || new THREE.MeshToonMaterial({ color: new THREE.Color(cor) }));
  const basica = (cor) => (mats['b' + cor] = mats['b' + cor] || new THREE.MeshBasicMaterial({ color: new THREE.Color(cor) }));
  const sombraMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false });
  sombraMat.userData.sombraFalsa = true; // sai ao fundir quando há sombras reais

  function malha(g, m, x, y, z, sx = 1, sy = sx, sz = sx) {
    const o = new THREE.Mesh(g, typeof m === 'string' ? toon(m) : m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  }
  function sombra(r) {
    const s = new THREE.Mesh(geo.circulo, sombraMat);
    s.scale.set(r, r, 1);
    s.rotation.x = -Math.PI / 2;
    s.position.set(-0.1, 0.02, -0.1);
    return s;
  }

  /** Materiais do chão de cada tema (partilhados por todas as faixas do tema). */
  const matsChao = {};
  function materiais(tema) {
    if (!matsChao[tema.id]) {
      matsChao[tema.id] = { relvaA: toon(tema.relva[0]), relvaB: toon(tema.relva[1]), casa: toon(tema.casa), estrada: toon(tema.estrada),
        // marcas dos pneus: a cor da estrada um pouco mais escura
        rodado: toon('#' + new THREE.Color(tema.estrada).multiplyScalar(0.82).getHexString()),
        lancil: toon(tema.lancil), terra: toon(tema.terra), margem: toon(tema.margem),
        espuma: new THREE.MeshBasicMaterial({ color: tema.agua.espuma || '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }) };
    }
    return matsChao[tema.id];
  }

  /** Textura do rio (riscas que correm) de cada tema; a lava tem cores quentes. */
  const texturas = {};
  function texturaRio(tema) {
    if (!texturas[tema.id]) {
      const A = tema.agua;
      const tela = document.createElement('canvas');
      tela.width = 256; tela.height = 64;
      const c = tela.getContext('2d');
      c.fillStyle = A.base; c.fillRect(0, 0, 256, 64);
      c.fillStyle = A.clara;
      for (let k = 0; k < (A.brilha ? 14 : 9); k++) {
        const x = Math.random() * 256, y = 4 + Math.random() * 56, w = 25 + Math.random() * 55, h = A.brilha ? 2 + Math.random() * 4 : 3;
        c.fillRect(x, y, w, h); c.fillRect(x - 256, y, w, h);
      }
      c.fillStyle = A.escura;
      for (let k = 0; k < 7; k++) { const x = Math.random() * 256, y = Math.random() * 64; c.fillRect(x, y, 40 + Math.random() * 40, 3); c.fillRect(x - 256, y, 40, 3); }
      const t = new THREE.CanvasTexture(tela);
      t.wrapS = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      texturas[tema.id] = t;
    }
    const t = texturas[tema.id].clone();
    t.needsUpdate = true;
    return t;
  }

  /** Material do rio de uma faixa (a lava "brilha": não é afetada pela luz). */
  function materialRio(tema, textura) {
    const m = tema.agua.brilha ? new THREE.MeshBasicMaterial({ map: textura }) : new THREE.MeshToonMaterial({ map: textura });
    m.userData.proprio = true; // cada rio tem o seu: apaga-se com a faixa (SOR.libertar)
    return m;
  }

  /* ---------------- Onde se pisa no rio ---------------- */
  function criarPad(tema, x, raio, comEnfeite) {
    const g = new THREE.Group();
    if (tema.pad === 'gelo') {          // bloco de gelo hexagonal
      g.add(malha(geo.hexagono, '#e8f6ff', 0, 0.04, 0, raio, 0.09, raio));
      g.add(malha(geo.hexagono, '#ffffff', 0, 0.09, 0, raio * 0.7, 0.01, raio * 0.7));
      if (comEnfeite) g.add(malha(geo.cone, '#ffffff', raio * 0.3, 0.18, -raio * 0.2, 0.08, 0.2, 0.08)); // pingente
    } else if (tema.pad === 'pedra') {  // pedra escura sobre a lava
      const p = malha(geo.rocha, '#5c5552', 0, 0.06, 0, raio, 0.16, raio * 0.9);
      p.rotation.y = Math.random() * 3;
      g.add(p);
      g.add(malha(geo.rocha, '#7a716c', raio * 0.1, 0.14, 0.05, raio * 0.55, 0.08, raio * 0.5));
    } else if (tema.pad === 'bolacha') { // bolacha com pepitas de chocolate
      g.add(malha(geo.disco, '#e0a960', 0, 0.04, 0, raio, 0.08, raio));
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + Math.random() * 0.4, r = raio * (0.25 + Math.random() * 0.5);
        g.add(malha(geo.esfera, '#5b3520', Math.cos(a) * r, 0.09, Math.sin(a) * r, 0.05, 0.03, 0.05));
      }
    } else {                            // nenúfar
      g.add(malha(geo.disco, '#3fa34d', 0, 0.03, 0, raio, 0.05, raio));
      g.add(malha(geo.disco, '#5cc263', 0, 0.06, 0, raio * 0.75, 0.01, raio * 0.75));
      if (comEnfeite) g.add(malha(geo.esfera, '#ff8fb1', raio * 0.3, 0.1, -raio * 0.2, 0.09, 0.07, 0.09));
    }
    g.position.x = x;
    g.userData.fase = Math.random() * Math.PI * 2;
    return g;
  }

  /* ---------------- Plantas de cada tema (fora das colunas) ---------------- */
  const PLANTAS_TEMA = {
    neve() { // pinheiro com neve, ou boneco de neve
      const g = new THREE.Group();
      if (Math.random() < 0.2) {
        g.add(malha(geo.esfera, '#ffffff', 0, 0.38, 0, 0.4));
        g.add(malha(geo.esfera, '#ffffff', 0, 0.92, 0, 0.29));
        g.add(malha(geo.esfera, '#ffffff', 0, 1.33, 0, 0.21));
        const nariz = malha(geo.cone, '#ff8c1a', 0, 1.33, 0.26, 0.04, 0.18, 0.04);
        nariz.rotation.x = Math.PI / 2;
        g.add(nariz);
        g.add(malha(geo.cil, '#1b1b1b', 0, 1.6, 0, 0.15, 0.25, 0.15));
        const cachecol = malha(geo.toro, '#e63946', 0, 1.15, 0, 0.2, 0.2, 0.25);
        cachecol.rotation.x = Math.PI / 2;
        g.add(cachecol);
      } else {
        g.add(malha(geo.cil, '#6b4226', 0, 0.3, 0, 0.12, 0.6, 0.12));
        [[0.85, 1.0, 0.95], [0.65, 0.9, 1.5], [0.42, 0.8, 2.0]].forEach(([r, h, y]) => {
          g.add(malha(geo.cone, sortear(['#1f6b48', '#24845a']), 0, y, 0, r, h, r));
          g.add(malha(geo.cone, '#e6f0fa', 0, y + h * 0.2, 0, r * 0.74, h * 0.62, r * 0.74));
        });
      }
      g.add(sombra(0.8));
      return g;
    },
    deserto() { // cato, palmeira ou rocha
      const g = new THREE.Group();
      const r = Math.random();
      if (r < 0.45) {
        const verde = sortear(['#4f9d4a', '#5cad55']);
        g.add(malha(geo.cil, verde, 0, 0.7, 0, 0.2, 1.4, 0.2));
        g.add(malha(geo.esfera, verde, 0, 1.4, 0, 0.2));
        for (const lado of [-1, 1]) {
          if (Math.random() < 0.8) {
            const braco = malha(geo.cil, verde, lado * 0.32, 0.75, 0, 0.13, 0.25, 0.13);
            braco.rotation.z = Math.PI / 2;
            g.add(braco);
            g.add(malha(geo.cil, verde, lado * 0.44, 1.0, 0, 0.12, 0.5, 0.12));
            g.add(malha(geo.esfera, verde, lado * 0.44, 1.25, 0, 0.12));
          }
        }
        if (Math.random() < 0.4) g.add(malha(geo.esfera, '#ff5a8a', 0, 1.6, 0, 0.09));
      } else if (r < 0.8) {
        for (let k = 0; k < 5; k++) g.add(malha(geo.cil, '#a5733f', Math.sin(k * 0.3) * 0.08 * k, 0.22 + k * 0.4, 0, 0.12 - k * 0.012, 0.42, 0.12 - k * 0.012));
        for (let k = 0; k < 6; k++) {
          const folha = malha(geo.esfera, sortear(['#3a9d4f', '#4caf50']), 0, 2.15, 0, 0.75, 0.06, 0.2);
          folha.rotation.y = (k / 6) * Math.PI * 2;
          folha.rotation.z = -0.35;
          folha.position.x = 0.4 * Math.cos((k / 6) * Math.PI * 2);
          folha.position.z = -0.4 * Math.sin((k / 6) * Math.PI * 2);
          g.add(folha);
        }
        g.add(malha(geo.esfera, '#6b4226', 0.1, 2.05, 0.05, 0.09));
      } else {
        const p = malha(geo.rocha, sortear(['#c98d5a', '#b97a4a']), 0, 0.3, 0, 0.6, 0.4, 0.55);
        p.rotation.y = Math.random() * 3;
        g.add(p);
      }
      g.add(sombra(0.7));
      return g;
    },
    doces() { // chupa-chupa, algodão-doce ou bengala
      const g = new THREE.Group();
      const r = Math.random();
      if (r < 0.45) {
        g.add(malha(geo.cil, '#ffffff', 0, 0.8, 0, 0.05, 1.6, 0.05));
        const disco = malha(geo.disco, sortear(['#ff5a8a', '#4cc9f0', '#ffd23f', '#7ae582']), 0, 1.75, 0, 0.55, 0.12, 0.55);
        disco.rotation.x = Math.PI / 2;
        g.add(disco);
        const espiral = malha(geo.toro, '#ffffff', 0, 1.75, 0.07, 0.3, 0.3, 0.3);
        g.add(espiral);
      } else if (r < 0.8) {
        g.add(malha(geo.cil, '#fff3e0', 0, 0.55, 0, 0.05, 1.1, 0.05));
        const cor = sortear(['#ffafcc', '#cdb4db', '#a2d2ff']);
        g.add(malha(geo.esfera, cor, 0, 1.35, 0, 0.6, 0.55, 0.6));
        g.add(malha(geo.esfera, cor, 0.35, 1.2, 0.1, 0.35));
        g.add(malha(geo.esfera, cor, -0.3, 1.25, -0.1, 0.35));
      } else {
        for (let k = 0; k < 7; k++) g.add(malha(geo.cil, k % 2 ? '#e63946' : '#ffffff', 0, 0.12 + k * 0.22, 0, 0.09, 0.22, 0.09));
        const curva = malha(geo.toro, '#e63946', 0.2, 1.65, 0, 0.2, 0.2, 0.3);
        g.add(curva);
      }
      g.add(sombra(0.6));
      return g;
    },
  };

  /* ---------------- Adereços: o que dá a cada tema um cenário próprio ---------------- */
  const ADERECOS = {
    primavera: [
      function canteiro() {
        const g = new THREE.Group();
        g.add(malha(geo.caixa, '#a9785a', 0, 0.1, 0, 1.5, 0.2, 0.7));
        g.add(malha(geo.caixa, '#5b4030', 0, 0.2, 0, 1.36, 0.04, 0.56));
        const cor = sortear(['#ff6f9c', '#ffd23f', '#b86bff', '#ff7a59']);
        for (let k = 0; k < 10; k++) {
          const x = -0.56 + (k % 5) * 0.28, z = k < 5 ? -0.14 : 0.14;
          g.add(malha(geo.cil, '#3f9a52', x, 0.3, z, 0.02, 0.2, 0.02));
          g.add(malha(geo.esfera, k % 2 ? cor : '#ffffff', x, 0.42, z, 0.1, 0.07, 0.1));
        }
        return g;
      },
      function banco() {
        const g = new THREE.Group();
        for (const z of [-0.14, 0.02, 0.18]) g.add(malha(geo.caixa, '#b9753f', 0, 0.34, z, 1.3, 0.05, 0.13));
        for (const y of [0.52, 0.68]) g.add(malha(geo.caixa, '#b9753f', 0, y, -0.24, 1.3, 0.12, 0.05));
        for (const x of [-0.5, 0.5]) g.add(malha(geo.caixa, '#4a5160', x, 0.17, 0, 0.07, 0.34, 0.44));
        return g;
      },
      function toco() {
        const g = new THREE.Group();
        g.add(malha(geo.cil, '#7a4f2c', 0, 0.2, 0, 0.34, 0.4, 0.34));
        g.add(malha(geo.cil, '#e2bd86', 0, 0.405, 0, 0.29, 0.02, 0.29));
        g.add(malha(geo.cil, '#fff3e0', 0.42, 0.1, 0.2, 0.05, 0.2, 0.05));
        g.add(malha(geo.meia, '#e63946', 0.42, 0.18, 0.2, 0.16, 0.12, 0.16));
        return g;
      },
    ],
    outono: [
      function aboboras() {
        const g = new THREE.Group();
        for (const [x, z, t] of [[0, 0, 0.36], [0.55, 0.12, 0.25], [-0.42, 0.2, 0.2]]) {
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            g.add(malha(geo.esfera, k % 2 ? '#f07f1d' : '#de6a12', x + Math.cos(a) * t * 0.42, t * 0.72, z + Math.sin(a) * t * 0.42, t * 0.68, t * 0.72, t * 0.68));
          }
          g.add(malha(geo.cil, '#5f7d34', x, t * 1.5, z, t * 0.13, t * 0.4, t * 0.13));
        }
        return g;
      },
      function fardo() {
        const g = new THREE.Group();
        const f = malha(geo.disco, '#dcae45', 0, 0.45, 0, 0.45, 0.9, 0.45);
        f.rotation.x = Math.PI / 2;
        g.add(f);
        for (const z of [-0.46, 0.46]) {
          const t = malha(geo.disco, '#b98a2c', 0, 0.45, z, 0.3, 0.02, 0.3);
          t.rotation.x = Math.PI / 2;
          g.add(t);
        }
        return g;
      },
      function monteDeFolhas() {
        const g = new THREE.Group();
        for (let k = 0; k < 9; k++) {
          const a = k * 0.9, d = 0.12 + (k % 3) * 0.16;
          g.add(malha(geo.esfera, sortear(['#d9542f', '#ef9135', '#e3b83c', '#b8432f']), Math.cos(a) * d, 0.12 + (k % 2) * 0.07, Math.sin(a) * d, 0.28, 0.15, 0.24));
        }
        return g;
      },
    ],
    inverno: [
      function iglu() {
        const g = new THREE.Group();
        g.add(malha(geo.meia, '#dcebf8', 0, 0, 0, 0.85, 0.78, 0.85));
        const t = malha(geo.cil, '#c4d9ec', 0, 0.16, 0.8, 0.34, 0.55, 0.34);
        t.rotation.x = Math.PI / 2;
        g.add(t);
        const porta = malha(geo.cil, '#34506e', 0, 0.15, 1.08, 0.25, 0.02, 0.25);
        porta.rotation.x = Math.PI / 2;
        g.add(porta);
        return g;
      },
      function cristais() {
        const g = new THREE.Group();
        for (const [x, z, h, t] of [[0, 0, 1.0, 0.1], [0.26, 0.1, 0.7, -0.3], [-0.25, 0.05, 0.6, 0.32], [0.05, 0.28, 0.4, 0]]) {
          const c = malha(geo.cone, sortear(['#7cc4ee', '#5aaee2', '#a3d9f7']), x, h * 0.45, z, 0.15, h, 0.15);
          c.rotation.z = t;
          g.add(c);
        }
        return g;
      },
      function troncoComNeve() {
        const g = new THREE.Group();
        const t = malha(geo.cil, '#6b4a34', 0, 0.2, 0, 0.2, 1.3, 0.2);
        t.rotation.z = Math.PI / 2;
        g.add(t);
        g.add(malha(geo.esfera, '#f4f9fe', 0, 0.38, 0, 0.62, 0.09, 0.19));
        return g;
      },
    ],
    fogo: [
      function vulcao() {
        const g = new THREE.Group();
        g.add(malha(geo.cone, '#5a4038', 0, 0.55, 0, 0.95, 1.1, 0.95));
        g.add(malha(geo.cil, '#ff7a1f', 0, 0.86, 0, 0.32, 0.12, 0.32));
        g.add(malha(geo.cil, basica('#ffc53d'), 0, 0.93, 0, 0.24, 0.03, 0.24));
        for (const a of [0.4, 2.3, 4.4]) {
          const f = malha(geo.caixa, basica('#ff6a1a'), Math.cos(a) * 0.6, 0.5, Math.sin(a) * 0.6, 0.1, 0.75, 0.05);
          f.rotation.set(0, -a, 0.72);
          g.add(f);
        }
        return g;
      },
      function guardaSol() {
        const g = new THREE.Group();
        g.add(malha(geo.cil, '#f4f4f4', 0, 0.75, 0, 0.035, 1.5, 0.035));
        g.add(malha(geo.cone, '#e63946', 0, 1.5, 0, 0.85, 0.34, 0.85));
        g.add(malha(geo.cone, '#ffffff', 0, 1.585, 0, 0.56, 0.24, 0.56));
        g.add(malha(geo.cone, '#e63946', 0, 1.65, 0, 0.28, 0.14, 0.28));
        g.add(malha(geo.caixa, '#2a9dc4', 0.55, 0.02, 0.35, 0.5, 0.04, 0.95));
        return g;
      },
      function rochaQuente() {
        const g = new THREE.Group();
        g.add(malha(geo.rocha, '#54413c', 0, 0.26, 0, 0.55, 0.42, 0.48));
        g.add(malha(geo.rocha, '#69524a', 0.45, 0.15, 0.15, 0.28, 0.24, 0.28));
        g.add(malha(geo.disco, basica('#ff7a1f'), 0.1, 0.02, 0.05, 0.7, 0.03, 0.6));
        return g;
      },
    ],
    doces: [
      function donut() {
        const g = new THREE.Group();
        const cor = sortear(['#ff6fa5', '#7b4a2e', '#8fd9f0']);
        const m = malha(geo.toro, '#e0a45c', 0, 0.62, 0, 0.46, 0.46, 0.6);
        const c = malha(geo.toro, cor, 0, 0.62, 0.07, 0.46, 0.46, 0.55);
        g.add(m, c);
        for (let k = 0; k < 9; k++) {
          const a = k * 0.7;
          g.add(malha(geo.caixa, sortear(['#ffd23f', '#ffffff', '#7ae582']), Math.cos(a) * 0.46, 0.62 + Math.sin(a) * 0.46, 0.24, 0.09, 0.035, 0.03));
        }
        return g;
      },
      function queque() {
        const g = new THREE.Group();
        g.add(malha(geo.cil, '#d98a4a', 0, 0.22, 0, 0.38, 0.44, 0.38));
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          g.add(malha(geo.caixa, '#fff1d6', Math.cos(a) * 0.37, 0.22, Math.sin(a) * 0.37, 0.06, 0.44, 0.06));
        }
        const cor = sortear(['#ff8fb8', '#a5e3f5', '#fff3e0']);
        g.add(malha(geo.esfera, cor, 0, 0.5, 0, 0.47, 0.2, 0.47));
        g.add(malha(geo.esfera, cor, 0, 0.7, 0, 0.33, 0.17, 0.33));
        g.add(malha(geo.esfera, '#e01e3c', 0, 0.92, 0, 0.11));
        return g;
      },
      function gomas() {
        const g = new THREE.Group();
        const cores = ['#ff4f6d', '#ffb52e', '#4fcf70', '#4bb8f0', '#b86bff'];
        [[0, 0, 0.34], [0.5, 0.15, 0.26], [-0.42, 0.18, 0.24]].forEach(([x, z, t]) => g.add(malha(geo.meia, sortear(cores), x, 0, z, t, t * 1.25, t)));
        return g;
      },
    ],
  };

  /** Um adereço do tema (banco, abóboras, iglu, vulcão, donut…). */
  function criarAdereco(tema, x, z) {
    const g = sortear(ADERECOS[tema.id])();
    g.add(sombra(0.6));
    g.position.set(x, 0, z);
    g.rotation.y = aleatorio(-0.5, 0.5); // quase de frente para a câmara
    return g;
  }

  /** Uma planta do tema, na posição (x, z) da faixa. */
  function criarPlanta(tema, x, z) {
    let g;
    if (PLANTAS_TEMA[tema.plantas]) g = PLANTAS_TEMA[tema.plantas]();
    else if (SOR.cenario && SOR.cenario.plantaAleatoria) {
      let p = SOR.cenario.plantaAleatoria();
      // outono: só árvores de outono, bétulas e arbustos
      if (tema.plantas === 'outono' && !['outono', 'betula', 'arbusto', 'rocha'].includes(p.tipo)) {
        p = { g: SOR.cenario.PLANTAS.outono().g, pequena: false };
      }
      g = p.g;
      g.scale.setScalar(p.pequena ? 0.85 : 0.75 + Math.random() * 0.2);
    } else {
      g = new THREE.Group();
      g.add(malha(geo.cone, '#2a9d55', 0, 1, 0, 0.6, 1.6, 0.6));
    }
    g.rotation.y = Math.random() * Math.PI * 2;
    g.position.set(x, 0, z);
    return g;
  }

  /** Tufos de relva e flores do tema (fora das colunas). */
  function decorarRelva(tema, grupo, alcance) {
    // manchas de outro tom no chão, para a relva não ser uma cor lisa
    for (let k = 0; k < 4; k++) {
      const mancha = malha(geo.circulo, sortear(tema.relva), (Math.random() < 0.5 ? -1 : 1) * aleatorio(3, alcance), 0.006, aleatorio(-0.2, 0.2), aleatorio(0.5, 1.5), aleatorio(0.25, 0.45), 1);
      mancha.rotation.x = -Math.PI / 2;
      grupo.add(mancha);
    }
    for (let k = 0; k < 14; k++) {
      const lado = Math.random() < 0.5 ? -1 : 1;
      const x = lado * aleatorio(2.4, alcance), z = aleatorio(-0.55, 0.55);
      if (tema.id === 'inverno') { // montinhos de neve
        grupo.add(malha(geo.esfera, '#d6e4f2', x, 0, z, aleatorio(0.15, 0.3), 0.12, aleatorio(0.15, 0.3)));
        continue;
      }
      if (Math.random() < 0.7 && tema.tufo) {
        for (let f = 0; f < 3; f++) {
          const folha = malha(geo.cone, tema.tufo, x + (f - 1) * 0.07, 0.12, z, 0.04, 0.26 + Math.random() * 0.12, 0.04);
          folha.rotation.z = (f - 1) * 0.35;
          grupo.add(folha);
        }
      } else if (tema.flores) {
        grupo.add(malha(geo.esfera, sortear(tema.flores), x, 0.07, z, 0.08, 0.06, 0.08));
      }
    }
  }

  /* ---------------- Bermas da estrada (do lado da relva) ----------------
   * Inverno: montes de neve · Outono: folhas caídas · Verão: pedrinhas · Doces: rebuçados. */
  function decorarBerma(tema, grupo, zb, largura) {
    const B = tema.bermas;
    if (!B) return;
    if (B.tipo === 'neve') {
      // monte de neve comprido ao longo da berma: cilindro deitado (o eixo do cilindro é o y,
      // por isso o comprimento vai em y e, rodado 90º, fica ao longo do x)
      const banco = malha(geo.cil, '#d6e4f2', 0, 0.02, zb, 0.1, largura, 0.16);
      banco.rotation.z = Math.PI / 2;
      grupo.add(banco);
    }
    for (let x = -largura / 2; x < largura / 2; x += aleatorio(0.6, 1.4)) {
      if (Math.abs(x) < 2.2 && B.tipo !== 'neve') continue; // não tapar as colunas
      const z = zb + aleatorio(-0.1, 0.1);
      if (B.tipo === 'neve') grupo.add(malha(geo.esfera, '#d6e4f2', x, 0.03, z, aleatorio(0.15, 0.3), aleatorio(0.06, 0.12), aleatorio(0.12, 0.2)));
      else if (B.tipo === 'folhas') { const f = malha(geo.esfera, sortear(['#e76f51', '#f4a261', '#e9c46a']), x, 0.02, z, 0.09, 0.015, 0.05); f.rotation.y = Math.random() * 3; grupo.add(f); }
      else if (B.tipo === 'pedras') grupo.add(malha(geo.rocha, sortear(['#c98d5a', '#a8a29e']), x, 0.04, z, aleatorio(0.06, 0.12)));
      else if (B.tipo === 'doces') grupo.add(malha(geo.esfera, sortear(['#ff5a8a', '#ffd23f', '#4cc9f0', '#7ae582']), x, 0.06, z, 0.07));
    }
  }

  /** Inverno: um "tapete" de neve no tejadilho de cada veículo. */
  function neveNoVeiculo(v) {
    const caixa = new THREE.Box3().setFromObject(v);
    const tam = new THREE.Vector3(); caixa.getSize(tam);
    if (!isFinite(tam.y) || tam.y <= 0) return;
    const topo = caixa.max.y - v.position.y;
    const neve = malha(geo.esfera, '#ffffff', 0, topo, 0, tam.x * 0.35, 0.06, tam.z * 0.36);
    v.add(neve);
  }

  /** Placa de pé ao lado da meta, inclinada para a câmara: anuncia o tema do nível seguinte. */
  function placaProximoTema(proximo) {
    const tela = document.createElement('canvas');
    tela.width = 512; tela.height = 208;
    const c = tela.getContext('2d');
    c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 512, 208);
    c.fillStyle = '#1d3557'; c.fillRect(0, 0, 512, 66);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.font = 'bold 40px "Trebuchet MS", sans-serif';
    c.fillText('A SEGUIR', 256, 36);
    c.fillStyle = '#1d3557';
    const texto = `${proximo.nome} ${proximo.emoji}`;
    let corpo = 64;
    do { c.font = `bold ${corpo}px "Trebuchet MS", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; corpo -= 2; } while (c.measureText(texto).width > 470);
    c.fillText(texto, 256, 140);
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map: t });
    material.userData.proprio = true;
    const g = new THREE.Group();
    const quadro = new THREE.Group();
    quadro.add(malha(geo.caixa, '#1d3557', 0, 0, 0, 2.7, 1.16, 0.08));
    quadro.add(malha(geo.plano, material, 0, 0, 0.045, 2.56, 1.04, 1));
    quadro.position.y = 0.85;
    quadro.rotation.x = -0.8;
    g.add(quadro);
    for (const x of [-1, 1]) g.add(malha(geo.cil, '#7a4f2c', x, 0.4, -0.05, 0.06, 0.8, 0.06));
    return g;
  }

  /* ---------------- Ambiente: partículas no ar à volta da câmara ----------------
   * Um único THREE.Points com cor por partícula; o tipo decide como se mexem:
   *   pétalas/folhas: caem a balançar · neve: cai devagar · brasas: SOBEM e piscam ·
   *   granulado: cai depressa e colorido. */
  function criarAmbiente(n = 700) {
    const pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), vel = new Float32Array(n);
    const caixa = [36, 14, 30];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * caixa[0];
      pos[i * 3 + 1] = Math.random() * caixa[1];
      pos[i * 3 + 2] = (Math.random() - 0.5) * caixa[2];
      vel[i] = 0.6 + Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const tela = document.createElement('canvas');
    tela.width = tela.height = 32;
    const c = tela.getContext('2d');
    const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 32, 32);
    const material = new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(tela), vertexColors: true, transparent: true, depthWrite: false, fog: false });
    const pontos = new THREE.Points(g, material);
    pontos.frustumCulled = false;
    pontos.visible = false;
    let tipo = null;
    return {
      objeto: pontos,
      definir(ambiente) {
        tipo = ambiente ? ambiente.tipo : null;
        pontos.visible = !!tipo;
        if (!tipo) return;
        const cc = new THREE.Color();
        for (let i = 0; i < n; i++) {
          cc.set(sortear(ambiente.cores));
          cor[i * 3] = cc.r; cor[i * 3 + 1] = cc.g; cor[i * 3 + 2] = cc.b;
        }
        g.attributes.color.needsUpdate = true;
        material.size = { neve: 0.2, petalas: 0.15, folhas: 0.2, brasas: 0.12, granulado: 0.12 }[tipo] || 0.15;
        material.blending = tipo === 'brasas' ? THREE.AdditiveBlending : THREE.NormalBlending;
        material.needsUpdate = true;
      },
      animar(dt, tempo, centro) {
        if (!tipo) return;
        const s = dt / 1000;
        const [lx, ly] = caixa;
        for (let i = 0; i < n; i++) {
          const k = i * 3;
          if (tipo === 'brasas') {
            pos[k + 1] += vel[i] * 0.9 * s;
            pos[k] += Math.sin(tempo / 400 + i) * 0.3 * s;
            if (pos[k + 1] > ly) pos[k + 1] = 0;
          } else {
            const queda = { neve: 0.8, petalas: 0.9, folhas: 1.1, granulado: 2.4 }[tipo] || 1;
            pos[k + 1] -= vel[i] * queda * s;
            pos[k] += Math.sin(tempo / (tipo === 'folhas' ? 500 : 800) + i) * (tipo === 'granulado' ? 0.1 : 0.6) * s;
            if (pos[k + 1] < 0) { pos[k + 1] += ly; pos[k] = (Math.random() - 0.5) * lx; }
          }
        }
        g.attributes.position.needsUpdate = true;
        pontos.position.set(centro.x, 0, centro.z);
      },
    };
  }

  return { TEMAS, doNivel, materiais, texturaRio, materialRio, criarPad, criarPlanta, criarAdereco, decorarRelva, decorarBerma, neveNoVeiculo, placaProximoTema, criarAmbiente };
})();
