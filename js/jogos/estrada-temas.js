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
    { id: 'primavera', nome: 'Primavera', emoji: '🌸', relva: ['#7bd389', '#6cc77c'], casa: '#94e3a6', nevoeiro: '#b9c9e0',
      agua: { base: '#3fb0ea', clara: 'rgba(255,255,255,0.28)', escura: 'rgba(20,90,150,0.25)' }, pad: 'nenufar',
      estrada: '#4a4e69', plantas: 'normal', tufo: '#4fa85a', flores: ['#ff8fb1', '#ffd23f', '#ffffff'], ambiente: { tipo: 'petalas', cores: ['#ffb3c6', '#ffffff', '#ffd6e0'] } },
    { id: 'outono', nome: 'Outono', emoji: '🍂', relva: ['#c9b862', '#bba955'], casa: '#ddd08b', nevoeiro: '#e2cfae',
      agua: { base: '#2f8f9a', clara: 'rgba(255,240,200,0.25)', escura: 'rgba(10,60,60,0.3)' }, pad: 'nenufar',
      estrada: '#4f4a5e', bermas: { cor: '#e76f51', tipo: 'folhas' }, plantas: 'outono', tufo: '#a08c3c', flores: ['#e76f51', '#f4a261', '#e9c46a'], ambiente: { tipo: 'folhas', cores: ['#e76f51', '#f4a261', '#e9c46a', '#d1495b'] } },
    { id: 'inverno', nome: 'Inverno', emoji: '❄️', relva: ['#eef4fb', '#e1eaf4'], casa: '#ffffff', nevoeiro: '#e6eef7',
      agua: { base: '#8fd0ee', clara: 'rgba(255,255,255,0.55)', escura: 'rgba(60,130,180,0.25)' }, pad: 'gelo',
      estrada: '#6f7c90', bermas: { cor: '#ffffff', tipo: 'neve' }, neveNosCarros: true, plantas: 'neve', tufo: null, flores: null, ambiente: { tipo: 'neve', cores: ['#ffffff'] } },
    { id: 'fogo', nome: 'Verão Escaldante', emoji: '🔥', relva: ['#f2cf8a', '#e8c179'], casa: '#f8dfa6', nevoeiro: '#ffd3a1',
      agua: { base: '#ff5a1f', clara: 'rgba(255,230,90,0.75)', escura: 'rgba(130,15,0,0.55)', brilha: true }, pad: 'pedra',
      estrada: '#3d3433', bermas: { cor: '#c98d5a', tipo: 'pedras' }, bolhas: true, plantas: 'deserto', tufo: '#b8955a', flores: null, ambiente: { tipo: 'brasas', cores: ['#ff9f1c', '#ffd23f', '#ff5a1f'] } },
    { id: 'doces', nome: 'Terra dos Doces', emoji: '🍭', relva: ['#ffc8dd', '#ffb3d1'], casa: '#ffe5ef', nevoeiro: '#ffd6e7',
      agua: { base: '#7b4a2e', clara: 'rgba(255,220,180,0.35)', escura: 'rgba(60,30,15,0.4)' }, pad: 'bolacha',
      estrada: '#6b3f2a', bermas: { cor: '#ff8fab', tipo: 'doces' }, plantas: 'doces', tufo: '#ff8fab', flores: ['#ffd23f', '#4cc9f0', '#7ae582', '#ffffff'], ambiente: { tipo: 'granulado', cores: ['#ff5a5f', '#ffd23f', '#4cc9f0', '#7ae582', '#ffffff'] } },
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
  };
  const mats = {};
  const toon = (cor) => (mats['t' + cor] = mats['t' + cor] || new THREE.MeshToonMaterial({ color: new THREE.Color(cor) }));
  const basica = (cor) => (mats['b' + cor] = mats['b' + cor] || new THREE.MeshBasicMaterial({ color: new THREE.Color(cor) }));
  const sombraMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false });

  function malha(g, m, x, y, z, sx = 1, sy = sx, sz = sx) {
    const o = new THREE.Mesh(g, typeof m === 'string' ? toon(m) : m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  }
  function sombra(r) {
    const s = new THREE.Mesh(new THREE.CircleGeometry(r, 16), sombraMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(-0.1, 0.02, -0.1);
    return s;
  }

  /** Materiais do chão de cada tema (partilhados por todas as faixas do tema). */
  const matsChao = {};
  function materiais(tema) {
    if (!matsChao[tema.id]) {
      matsChao[tema.id] = { relvaA: toon(tema.relva[0]), relvaB: toon(tema.relva[1]), casa: toon(tema.casa), estrada: toon(tema.estrada) };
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
    return tema.agua.brilha ? new THREE.MeshBasicMaterial({ map: textura }) : new THREE.MeshToonMaterial({ map: textura });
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
          g.add(malha(geo.cone, '#ffffff', 0, y + h * 0.25, 0, r * 0.6, h * 0.45, r * 0.6));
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
    for (let k = 0; k < 10; k++) {
      const lado = Math.random() < 0.5 ? -1 : 1;
      const x = lado * aleatorio(2.4, alcance), z = aleatorio(-0.55, 0.55);
      if (tema.id === 'inverno') { // montinhos de neve
        grupo.add(malha(geo.esfera, '#ffffff', x, 0, z, aleatorio(0.15, 0.3), 0.12, aleatorio(0.15, 0.3)));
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
      const banco = malha(geo.cil, '#ffffff', 0, 0.02, zb, 0.1, largura, 0.16);
      banco.rotation.z = Math.PI / 2;
      grupo.add(banco);
    }
    for (let x = -largura / 2; x < largura / 2; x += aleatorio(0.6, 1.4)) {
      if (Math.abs(x) < 2.2 && B.tipo !== 'neve') continue; // não tapar as colunas
      const z = zb + aleatorio(-0.1, 0.1);
      if (B.tipo === 'neve') grupo.add(malha(geo.esfera, '#ffffff', x, 0.03, z, aleatorio(0.15, 0.3), aleatorio(0.06, 0.12), aleatorio(0.12, 0.2)));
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

  /** Placa pintada no chão da meta: anuncia o tema do nível seguinte (lê-se de cima). */
  function placaProximoTema(proximo) {
    const tela = document.createElement('canvas');
    tela.width = 512; tela.height = 128;
    const c = tela.getContext('2d');
    c.fillStyle = 'rgba(255,255,255,0.92)';
    c.beginPath(); c.roundRect ? c.roundRect(6, 6, 500, 116, 26) : c.rect(6, 6, 500, 116); c.fill();
    c.lineWidth = 8; c.strokeStyle = '#1d3557'; c.stroke();
    c.fillStyle = '#1d3557'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 30px "Trebuchet MS", sans-serif';
    c.fillText('A SEGUIR', 256, 36);
    c.font = 'bold 46px "Trebuchet MS", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    c.fillText(`${proximo.nome.toUpperCase()} ${proximo.emoji}`, 256, 84);
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    placa.rotation.x = -Math.PI / 2;
    return placa;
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

  return { TEMAS, doNivel, materiais, texturaRio, materialRio, criarPad, criarPlanta, decorarRelva, decorarBerma, neveNoVeiculo, placaProximoTema, criarAmbiente };
})();
