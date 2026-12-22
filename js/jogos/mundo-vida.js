/*
 * mundo-vida.js — O que se mexe no mapa, para parecer um sítio onde vive gente:
 *
 *   - um comboio que passa entre as paragens e o lago, a deitar fumo;
 *   - um moinho e umas casas, a roda gigante da feira e dois balões de ar quente;
 *   - ao longe, dois modelos glTF (modelos.js): um pinhal atrás do lago e as tendas da feira;
 *   - um bando de pássaros, borboletas, e patos e um barco no lago;
 *   - ovelhas que pastam e fogem do carro;
 *   - em cada paragem, uma personagem que acena quando o carro se aproxima;
 *   - moedas na estrada: uma fila nova depois de cada jogo;
 *   - duas moedas grandes a rodar por cima da placa do jogo do dia (carteira.js).
 *
 *   const vida = SOR.vida.criar({ limites, lago, zonas, obstaculos });   grupo.add(vida.g);
 *   vida.animar(dt, tempo, carro)   a cada frame; carro = { x, z, vel }
 *   vida.buzina(x, z)               as ovelhas assustam-se e as personagens respondem
 *   vida.aoEntrar()                 ao abrir o mapa: põe moedas novas se houve um jogo
 *   vida.moedas                     onde estão as moedas (mini-mapa)
 *   SOR.vida.livre(x, z, r)         há espaço para uma árvore ou uma colina? (mundo-cenario.js)
 *
 * Cada peça é uma só malha (fundir.js): mexer nelas custa muito pouco.
 */
SOR.vida = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, abs, max, min, random, floor, hypot, ceil } = Math;
  const AZUL = '#0d1430';
  const acaso = (a, b) => a + random() * (b - a);
  const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));

  const LINHA = -20.6;                       // z da linha do comboio
  const MOINHO = { x: -31, z: -11.5, r: 1.9 }, RODA = { x: 36, z: -15.5, r: 3 }, TENDAS = { x: 46, z: -29 };
  const CASAS = [[-26, -14.5, '#fff3dc', '#ff5a5f'], [-16.5, -14, '#d9f0ff', '#4c7bd9'], [-5.6, -14.8, '#ffe3ec', '#a35bff'], [45.8, -14.2, '#fff3dc', '#35a06b']];

  /** Uma peça feita de formas simples, junta numa só malha. */
  function peca(desenhar) {
    const g = new THREE.Group();
    desenhar(SOR.pincel(g), g);
    return SOR.fundir(g, { volume: false });
  }

  /* ======================= Fumo ======================= */
  /** Bolas brancas que sobem, crescem e encolhem até desaparecer: um só desenho para todas. */
  function fumo(n) {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), new THREE.MeshToonMaterial({ color: '#ffffff' }), n);
    m.frustumCulled = false;
    const bolas = Array.from({ length: n }, () => ({ t: 9, x: 0, y: 0, z: 0, tam: 1 })), m4 = new THREE.Matrix4();
    let vez = 0;
    return {
      g: m,
      soltar(x, y, z, tam) { Object.assign(bolas[vez++ % n], { t: 0, x, y, z, tam }); },
      animar(s) {
        bolas.forEach((b, i) => {
          b.t += s;
          const r = max(1e-4, b.tam * sin(PI * min(1, (b.t / 2.4) ** 0.6)));
          m.setMatrixAt(i, m4.makeScale(r, r, r).setPosition(b.x + sin(b.t * 2 + i) * 0.1, b.y + b.t * 1.1, b.z));
        });
        m.instanceMatrix.needsUpdate = true;
      },
    };
  }

  /* ======================= Comboio ======================= */
  function comboio(meioX, nuvens) {
    const VEL = 9, LONGE = 96, PAUSA = [5, 12];
    const g = new THREE.Group();
    g.position.z = LINHA;
    g.add(peca((p) => { // via: gravilha, travessas e carris
      p('caixa', '#c4b299', [meioX, 0.02, 0], [260, 0.05, 1.8]);
      for (let x = -130; x < 130; x += 1.1) p('caixa', '#80603f', [meioX + x, 0.07, 0], [0.32, 0.08, 1.35]);
      for (const l of [-1, 1]) p('caixa', '#707a8f', [meioX, 0.15, l * 0.42], [260, 0.08, 0.09]);
    }));
    const c = SOR.veiculos.criar('comboio');
    c.position.y = 0.17;
    c.visible = false;
    g.add(c);
    let x = 0, lado = 1, espera = 1.5, puf = 0;
    return {
      g,
      get x() { return c.visible ? x : null; },
      animar(s) {
        if (!c.visible) {
          if ((espera -= s) > 0) return;
          lado = random() < 0.5 ? 1 : -1;
          x = meioX - lado * LONGE;
          c.rotation.y = lado > 0 ? 0 : PI;
          c.visible = true;
        }
        x += lado * VEL * s;
        c.position.x = x;
        c.position.y = 0.17 + abs(sin(x * 1.4)) * 0.03;
        if ((puf -= s) <= 0) { puf = 0.16; nuvens.soltar(x + lado * 5.55, 2, LINHA, 0.5); }
        if (abs(x - meioX) > LONGE) { c.visible = false; espera = acaso(...PAUSA); }
      },
    };
  }

  /* ======================= Moinho e casas ======================= */
  function moinho() {
    const g = peca((p, grupo) => {
      p('tronco', '#fff8ea', [0, 2.1, 0], [1.35, 4.2, 1.35]);
      for (const y of [0.35, 4.1]) p('cilindro', '#e4744f', [0, y, 0], y < 1 ? [1.38, 0.3, 1.38] : [1.05, 0.2, 1.05]);
      p('cone', '#e4744f', [0, 4.8, 0], [1.25, 1.3, 1.25]);
      p('caixa', '#8b5a34', [0, 0.72, 1.24], [0.72, 1.35, 0.14]);
      for (const [x, y] of [[0, 2.45], [-0.45, 3.25], [0.45, 3.25]]) p('caixa', '#4c86b8', [x, y, 1.22 - y * 0.07], [0.34, 0.42, 0.1], { rot: [-0.09, 0, 0] });
      const s = SOR.cenario.sombra(1.9); grupo.add(s);
    });
    g.position.set(MOINHO.x, 0, MOINHO.z);
    const velas = peca((p) => {
      p('cilindro', '#8b5a34', [0, 0, 0], [0.2, 0.5, 0.2], { rot: [PI / 2, 0, 0] });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * PI * 2, em = (x, y) => [cos(a) * x - sin(a) * y, sin(a) * x + cos(a) * y, 0.1];
        p('caixa', '#8b5a34', em(0, 1.25), [0.11, 2.5, 0.08], { rot: [0, 0, a] });
        p('caixa', '#fffdf4', em(0.33, 1.5), [0.55, 1.85, 0.04], { rot: [0, 0, a] });
        for (let k = 0; k < 4; k++) p('caixa', '#d6b88c', em(0.33, 0.75 + k * 0.5), [0.55, 0.05, 0.07], { rot: [0, 0, a] });
      }
    });
    velas.position.set(0, 4.05, 1.35);
    g.add(velas);
    return { g, animar(t) { velas.rotation.z = -t * 0.7; } };
  }

  function casas() {
    return peca((p, grupo) => {
      for (const [x, z, parede, telhado] of CASAS) {
        const E = 1.25, c = (forma, cor, [a, b, d], [l, h, f]) => p(forma, cor, [x + a * E, b * E, z + d * E], [l * E, h * E, f * E]);
        c('caixa', parede, [0, 0.95, 0], [2.6, 1.9, 2.1]);
        c('prisma', parede, [0, 2.2, 0], [1.48, 0.88, 2.1]);
        for (const l of [-1, 1]) p('caixa', telhado, [x + l * 0.78 * E, 2.42 * E, z], [2.05 * E, 0.2 * E, 2.6 * E], { rot: [0, 0, -l * 0.72] });
        c('caixa', '#b5654a', [0.85, 2.95, -0.4], [0.36, 1, 0.36]);
        c('caixa', '#8b5a34', [0, 0.6, 1.06], [0.6, 1.2, 0.08]);
        c('bolinha', '#ffd23f', [0.18, 0.6, 1.12], [0.05, 0.05, 0.05]);
        for (const l of [-1, 1]) { c('caixa', '#ffffff', [l * 0.86, 1.1, 1.06], [0.6, 0.6, 0.06]); c('caixa', '#7cc9f2', [l * 0.86, 1.1, 1.08], [0.46, 0.46, 0.06]); }
        c('cilindro', '#ffffff', [0, 2.15, 1.05], [0.24, 0.24, 0.08]);
        const s = SOR.cenario.sombra(2.5); s.position.x += x; s.position.z += z; grupo.add(s);
      }
    });
  }

  /** Modelos glTF: aparecem assim que acabam de carregar (sem eles, o mapa fica igual, só com menos coisas). */
  function aoLonge() {
    const g = new THREE.Group();
    for (const [nome, x, z, tam, giro] of [['tendas', TENDAS.x, TENDAS.z, 1.15, 0.3], ['floresta', -4, -44, 1.6, PI], ['floresta', 13, -46, 1.7, 0], ['floresta', 30, -47, 1.6, PI / 2]]) {
      SOR.modelos.copia(nome).then((o) => {
        o.position.set(x, 0, z);
        o.scale.setScalar(tam);
        o.rotation.y = giro;
        g.add(o);
      }).catch(() => {});
    }
    return g;
  }

  /* ======================= No céu: pássaros e balões ======================= */
  /** Bichos com asas: cada asa é um triângulo, e todos ficam na mesma geometria. */
  function asas(cores) {
    const pos = new Float32Array(cores.length * 18), cor = new Float32Array(cores.length * 18), c = new THREE.Color();
    cores.forEach((h, i) => { c.set(h); for (let k = 0; k < 6; k++) c.toArray(cor, i * 18 + k * 3); });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    return {
      g: m,
      /** Põe o bicho i em (x, y, z), virado para rumo, com as asas levantadas `bate` radianos. */
      por(i, x, y, z, rumo, tam, bate) {
        const fx = cos(rumo), fz = -sin(rumo), sobe = sin(bate) * tam, abre = cos(bate) * tam;
        for (const l of [0, 1]) {
          const s = l ? 1 : -1, o = i * 18 + l * 9;
          pos.set([x + fx * tam * 0.42, y, z + fz * tam * 0.42, x - fx * tam * 0.36, y, z - fz * tam * 0.36,
            x - fz * abre * s - fx * tam * 0.2, y + sobe, z + fx * abre * s - fz * tam * 0.2], o);
        }
        geo.attributes.position.needsUpdate = true;
      },
    };
  }

  function passaros(meioX) {
    const N = 7, bando = asas(Array(N).fill('#33415f'));
    let x = 0, lado = 1, y = 12, z = -45, espera = 2;
    bando.g.visible = false;
    return {
      g: bando.g,
      animar(s, t) {
        if (!bando.g.visible) {
          if ((espera -= s) > 0) return;
          lado = random() < 0.5 ? 1 : -1; x = meioX - lado * 95; y = acaso(11, 14); z = acaso(-55, -40);
          bando.g.visible = true;
        }
        x += lado * 5.5 * s;
        for (let i = 0; i < N; i++) { // em V, atrás do primeiro
          const k = ceil(i / 2), l = i % 2 ? 1 : -1;
          bando.por(i, x - lado * k * 1.5, y + sin(t * 0.9 + i) * 0.35 + k * 0.12, z + l * k * 1.5, lado > 0 ? 0 : PI, 0.85, sin(t * 7 + i * 0.8) * 0.65);
        }
        if (abs(x - meioX) > 100) { bando.g.visible = false; espera = acaso(6, 14); }
      },
    };
  }

  function borboletas(zonas) {
    const CORES = ['#ff8fc8', '#ffd23f', '#ffffff', '#7cd8ff', '#c9a6ff', '#ffa85c', '#ff8fc8', '#ffffff'], b = asas(CORES);
    const L = CORES.map((_, i) => ({ x: zonas[i % zonas.length].x + acaso(3, 7), z: i % 2 ? acaso(3, 5.5) : acaso(-4, -2.6), f: random() * 9 }));
    return { g: b.g, animar(t) {
      L.forEach(({ x, z, f }, i) => { // andam às voltas, com um voo aos soluços
        const a = t * 0.45 + f, px = x + sin(a) * 1.6 + sin(a * 2.7) * 0.4, pz = z + cos(a * 0.8) * 0.8;
        b.por(i, px, 0.75 + sin(t * 2.1 + f) * 0.22 + sin(t * 5 + f) * 0.06, pz, atan(a), 0.17, 0.35 + sin(t * 17 + f) * 0.95);
      });
    } };
  }
  const atan = (a) => Math.atan2(sin(a * 0.8) * 0.64, cos(a) * 1.6); // para onde a borboleta vai

  function baloes() {
    const L = [[SOR.feira.balao('#ff5a5f', '#ffd23f'), -9, 9.6, -36, 1.5], [SOR.feira.balao('#4cc9f0', '#ffffff'), 25, 13, -56, 1.8]];
    const g = new THREE.Group();
    for (const [b, , , , tam] of L) { b.scale.setScalar(tam); g.add(b); }
    return { g, animar(t) {
      L.forEach(([b, x, y, z], i) => { b.position.set(x + sin(t * 0.06 + i * 2) * 6, y + sin(t * 0.35 + i) * 0.5, z); b.rotation.y = t * 0.1; });
    } };
  }

  /* ======================= No lago ======================= */
  function nadadores(lago) {
    const g = new THREE.Group(), triangulo = (l, h) => new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [l, 0], [0, h]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.04, bevelEnabled: false });
    const barco = peca((p) => {
      p('meia', '#ff5a5f', [0, 0.45, 0], [1.6, 0.6, 0.62], { rot: [PI, 0, 0] });
      p('cilindro', '#ffffff', [0, 0.47, 0], [1.62, 0.1, 0.64]);
      p('cilindro', '#c99a63', [0, 0.53, 0], [1.42, 0.04, 0.5]);
      p('cilindro', '#8b5a34', [0.1, 1.9, 0], [0.05, 2.9, 0.05]);
      p(triangulo(-1.25, 2.3), '#fffdf4', [0, 0.85, 0], 1); p(triangulo(1.05, 1.9), '#ffd23f', [0.2, 0.85, 0], 1);
      p(triangulo(0.42, 0.26), '#4cc9f0', [0.1, 3.1, 0], 1);
    });
    const frota = [{ o: barco, r: 0.62, v: 0.05, f: 2.4, y: 0.02, e: 1 }];
    for (const [r, f, e] of [[0.4, 0, 4.2], [0.43, -0.22, 2.7], [0.46, -0.38, 2.7], [0.78, 3.5, 4]]) frota.push({ o: SOR.premios.modelo('pato'), r, v: 0.09, f, y: 0.11 * e, e });
    for (const { o, e } of frota) { o.scale.setScalar(e); g.add(o); }
    return { g, animar(t) {
      for (const { o, r, v, f, y } of frota) {
        const a = t * v + f;
        o.position.set(lago.x + cos(a) * lago.rx * r, y + sin(t * 1.7 + f) * 0.05, lago.z - sin(a) * lago.rz * r);
        o.rotation.set(0, Math.atan2(cos(a) * lago.rz, -sin(a) * lago.rx), sin(t * 1.4 + f) * 0.05);
      }
    } };
  }

  /* ======================= Ovelhas ======================= */
  function ovelhas({ limites, obstaculos }) {
    const modelo = (la, pele) => peca((p, grupo) => {
      p('esfera', la, [0, 0.58, 0], [0.42, 0.31, 0.31]);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; p('esfera', la, [cos(a) * 0.3, 0.6 + (i % 2) * 0.1, sin(a) * 0.2], 0.19); }
      p('esfera', la, [0.06, 0.82, 0], 0.2);
      p('esfera', pele, [0.47, 0.7, 0], [0.19, 0.16, 0.13], { rot: [0, 0, -0.35] });
      p('esfera', la, [0.4, 0.86, 0], [0.13, 0.1, 0.13]);
      for (const l of [-1, 1]) {
        p('esfera', pele, [0.38, 0.76, l * 0.18], [0.05, 0.035, 0.1], { rot: [l * 0.4, 0, 0] });
        p('bolinha', '#ffffff', [0.57, 0.75, l * 0.075], 0.042); p('bolinha', '#1b1b2b', [0.6, 0.75, l * 0.08], 0.022);
        for (const x of [-0.2, 0.2]) p('cilindro', pele, [x, 0.17, l * 0.14], [0.05, 0.34, 0.05]);
      }
      grupo.add(SOR.cenario.sombra(0.5));
    });
    const branca = modelo('#ffffff', '#3b3350'), preta = modelo('#56506b', '#f2b8a0'), rosa = modelo('#ff9fce', '#3b3350');
    const g = new THREE.Group();
    const cabe = (x, z) => abs(z) > 2.8 && x > limites.x[0] && x < limites.x[1] && z > limites.z[0] && z < limites.z[1] - 5 &&
      obstaculos.every((o) => hypot(o.x - x, o.z - z) > (o.r || 0) + 0.55);
    // Um rebanho a sul da estrada (à frente do carro, vê-se bem) e outro a norte
    const L = [];
    for (const [cx, cz, modelos] of [[-6, 5.6, [branca, preta, branca, branca]], [26, 6, [branca, rosa, branca]], [-33, 5.4, [branca, branca]], [45, -7.5, [branca, preta]]]) {
      for (const m of modelos) {
        let x = cx, z = cz;
        for (let k = 0; k < 40; k++) { x = cx + acaso(-3.4, 3.4); z = cz + acaso(-1.6, 1.6); if (cabe(x, z) && L.every((o) => hypot(o.x - x, o.z - z) > 1.1)) break; }
        const o = m.clone();
        g.add(o);
        L.push({ o, x, z, casa: [x, z], rumo: random() * PI * 2, vel: 0, muda: random() * 3, medo: 0, passo: 0 });
      }
    }
    let ultimoGrito = -9;
    function assustar(b, x, z) { b.medo = 0.9 + random() * 0.4; b.vel = 3.4; b.rumo = Math.atan2(-(b.z - z), b.x - x) + acaso(-0.5, 0.5); }
    function gritar(b, t) {
      if (t - ultimoGrito < 5) return;
      ultimoGrito = t;
      emitir('sor-flash', { tipo: 'ovelha', texto: 'MÉÉÉ!', pos: { x: b.x, y: 1.5, z: b.z } });
    }
    return {
      g,
      animar(s, t, carro) {
        for (const b of L) {
          if (b.medo > 0) { b.medo -= s; if (b.medo <= 0) { b.vel = 0; b.muda = 1.2; } }
          else if (abs(carro.vel) > 1 && hypot(b.x - carro.x, b.z - carro.z) < (abs(carro.z) > 2 ? 3.4 : 5.2)) { assustar(b, carro.x, carro.z); gritar(b, t); }
          else if ((b.muda -= s) <= 0) { // ora pasta, ora anda um bocado; nunca vai para muito longe
            const longe = hypot(b.x - b.casa[0], b.z - b.casa[1]) > 3;
            b.vel = b.vel ? 0 : 0.55;
            b.muda = b.vel ? acaso(1, 2.4) : acaso(1.5, 5);
            if (b.vel) b.rumo = longe ? Math.atan2(b.z - b.casa[1], b.casa[0] - b.x) : random() * PI * 2;
          }
          if (b.vel) {
            const nx = b.x + cos(b.rumo) * b.vel * s, nz = b.z - sin(b.rumo) * b.vel * s;
            if (cabe(nx, nz)) { b.x = nx; b.z = nz; } else b.rumo += 2.2 * s * 8; // dá a volta ao obstáculo
            b.passo += s * (b.medo > 0 ? 13 : 7);
          }
          const pulo = b.vel ? abs(sin(b.passo)) : 0;
          b.o.position.set(b.x, pulo * (b.medo > 0 ? 0.42 : 0.07), b.z);
          let d = b.rumo - b.o.rotation.y; d = Math.atan2(sin(d), cos(d));
          b.o.rotation.y += d * min(1, s * 8);
          b.o.rotation.z = b.vel ? sin(b.passo) * 0.1 : -0.1 * max(0, sin(t * 0.8 + b.casa[0])); // a pastar, baixa a cabeça
        }
      },
      buzina(x, z, t) {
        const perto = L.filter((b) => hypot(b.x - x, b.z - z) < 10);
        for (const b of perto) assustar(b, x, z);
        if (perto.length) { ultimoGrito = -9; gritar(perto[0], t); }
      },
    };
  }

  /* ======================= Quem espera em cada paragem ======================= */
  const BAIXO = { braco: [0.24, -1, 0], anteBraco: [0.1, -1, 0.15] };
  const POSES = [BAIXO, ...[0.7, -0.35].map((x) => (l) => (l === 1 ? { braco: [0.85, 0.6, 0.1], anteBraco: [x, 1, 0.1] } : BAIXO))]; // parado e os dois lados do aceno

  function gente(zonas) {
    const g = new THREE.Group();
    const lugares = ['garagem', 'rua', 'muro', 'instrucoes', 'ritmo', 'chuva', 'voo', 'baliza', 'maestro', 'salada', 'museu', 'lua', 'canoa', 'vidros', 'mansao'].map((id) => {
      const lugar = new THREE.Group(), x = zonas.find((z) => z.id === id).x;
      lugar.position.set(x + 2.2, 0, -2.5);
      lugar.rotation.y = -0.25;
      g.add(lugar);
      return { x, lugar, quem: null, figuras: [], festa: 0 };
    });
    return {
      g,
      /** Quem joga e quem está no pódio não aparece aqui outra vez, a não ser que falte gente. */
      trocar() {
        const eu = SOR.personagens.atual.id, podio = SOR.ranking.tabela('geral').slice(0, 3).map((l) => l.personagem);
        const lista = SOR.personagens.LISTA.filter((p) => p.id !== eu).sort((a, b) => podio.includes(a.id) - podio.includes(b.id));
        lugares.forEach((L, i) => {
          const p = lista[i % lista.length];
          if (L.quem === p.id) return;
          L.quem = p.id;
          SOR.libertar(L.lugar);
          L.lugar.clear();
          L.figuras = POSES.map((pose) => SOR.personagens.figura(p, pose));
          L.lugar.add(...L.figuras, SOR.cenario.sombra(0.42));
        });
      },
      animar(s, t, carro) {
        for (const L of lugares) {
          L.festa = max(0, L.festa - s);
          const longe = hypot(carro.x - L.x, carro.z), acena = longe < 6 || L.festa > 0, salta = longe < 1.9 || L.festa > 0;
          const qual = acena ? 1 + (floor(t * 3.4) % 2) : 0;
          L.figuras.forEach((f, i) => { f.visible = i === qual; f.position.y = salta ? abs(sin(t * 7.5)) * 0.26 : 0; });
          L.lugar.scale.set(0.85, 0.85 * (1 + 0.014 * sin(t * 2.3 + L.x)), 0.85); // respira
        }
      },
      buzina(x) { for (const L of lugares) if (abs(L.x - x) < 14) L.festa = 1.2; },
    };
  }

  /* ======================= Moedas na estrada ======================= */
  function moedas(zonas) {
    const N = SOR.config.MUNDO.MOEDAS, forma = SOR.premios.modelo('moeda').children[0], g = new THREE.Group();
    const cara = new THREE.InstancedMesh(forma.geometry, new THREE.MeshBasicMaterial({ vertexColors: true }), N); // cor viva, também de lado
    const capa = new THREE.InstancedMesh(SOR.premios.engordar(forma.geometry, 0.011), new THREE.MeshBasicMaterial({ color: AZUL, side: THREE.BackSide }), N);
    for (const m of [cara, capa]) { m.frustumCulled = false; g.add(m); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), tam = new THREE.Vector3();
    let L = [], seguidas = 0;
    return {
      g,
      get lista() { return L.filter((m) => m.t === null); },
      /** Uma fila entre duas paragens: num dos dois troços mais perto do carro, para se ver logo, mas nunca debaixo dele. */
      por(carroX) {
        const vaos = zonas.slice(1).map((z, i) => (zonas[i].x + z.x) / 2).filter((x) => abs(x - carroX) > N * 0.55 + 1)
          .sort((a, b) => abs(a - carroX) - abs(b - carroX));
        const x = vaos[floor(random() * 2)];
        L = Array.from({ length: N }, (_, i) => ({ x: x + (i - (N - 1) / 2) * 1.05, z: 0, f: i * 0.55, t: null }));
        seguidas = 0;
      },
      animar(s, t, carro) {
        L = L.filter((m) => m.t === null || (m.t += s) < 0.4);
        L.forEach((m, i) => {
          if (m.t === null && abs(m.x - carro.x) < 1 && abs(m.z - carro.z) < 1.1) { // apanhada: sobe a rodar e desaparece
            m.t = 0;
            SOR.carteira.juntar(1);
            emitir('sor-som', { nome: 'moeda', n: min(seguidas++, 9) });
          }
          const k = m.t === null ? 0 : m.t / 0.4;
          q.setFromEuler(e.set(-0.25, t * 2.6 + m.f + k * 12, 0));
          m4.compose(v.set(m.x, 0.62 + sin(t * 2.4 + m.f) * 0.07 + 1.9 * k, m.z), q, tam.setScalar(2.4 * (k < 0.6 ? 1 : max(0.01, 1 - (k - 0.6) / 0.4))));
          cara.setMatrixAt(i, m4); capa.setMatrixAt(i, m4);
        });
        cara.count = capa.count = L.length;
        cara.instanceMatrix.needsUpdate = capa.instanceMatrix.needsUpdate = true;
      },
    };
  }

  function moedasDoDia(zonas) {
    const g = new THREE.Group(), z = zonas.find((q) => q.id === SOR.carteira.jogoDoDia), forma = SOR.premios.modelo('moeda').children[0].geometry;
    const cara = new THREE.MeshBasicMaterial({ vertexColors: true }), borda = new THREE.MeshBasicMaterial({ color: AZUL, side: THREE.BackSide }), capa = SOR.premios.engordar(forma, 0.011);
    for (const lado of [-1, 1]) {
      const m = new THREE.Group();
      m.add(new THREE.Mesh(forma, cara), new THREE.Mesh(capa, borda));
      m.position.set(z.x + lado * 0.72, 0, -2.4);
      m.scale.setScalar(3.2);
      g.add(m);
    }
    return { g, animar(t) { g.children.forEach((m, i) => { m.rotation.y = t * 2.2 + i * 0.5; m.position.y = 2.95 + sin(t * 2.4 + i * 1.6) * 0.1; }); } };
  }

  /* ======================= Tudo junto ======================= */
  function criar({ limites, lago, zonas, obstaculos }) {
    const meioX = (limites.x[0] + limites.x[1]) / 2, g = new THREE.Group();
    // O carro não atravessa as casas, o moinho nem a roda
    obstaculos.push({ ...MOINHO, cor: '#fff8ea' }, { ...RODA, cor: '#ff5a8c' }, ...CASAS.map(([x, z, , cor]) => ({ x, z, r: 2, cor })));
    const nuvens = fumo(40), trem = comboio(meioX, nuvens), moi = moinho(), roda = SOR.feira.rodaGigante();
    roda.g.position.set(RODA.x, 5, RODA.z);
    const ceu = [passaros(meioX), baloes()], voo = borboletas(zonas), agua = nadadores(lago), gado = ovelhas({ limites, obstaculos }), povo = gente(zonas), fila = moedas(zonas), dia = moedasDoDia(zonas);
    g.add(nuvens.g, trem.g, moi.g, casas(), aoLonge(), roda.g, ...ceu.map((c) => c.g), voo.g, agua.g, gado.g, povo.g, fila.g, dia.g);

    let houveJogo = true, puf = 0, vez = 0; // (a primeira vez também tem moedas)
    document.addEventListener('sor-hud', (e) => { if (e.detail && e.detail.estado === 'fim') houveJogo = true; });
    return {
      g,
      get moedas() { return fila.lista; },
      get comboio() { return trem.x; },
      aoEntrar(carroX) {
        povo.trocar();
        if (houveJogo) { houveJogo = false; fila.por(carroX); }
      },
      buzina(x, z) { gado.buzina(x, z, performance.now() / 1000); povo.buzina(x); },
      animar(dt, tempo, carro) {
        const s = dt / 1000, t = tempo / 1000;
        trem.animar(s); moi.animar(t); roda.animar(t);
        ceu[0].animar(s, t); ceu[1].animar(t);
        voo.animar(t); agua.animar(t);
        gado.animar(s, performance.now() / 1000, carro);
        povo.animar(s, t, carro);
        fila.animar(s, t, carro); dia.animar(t);
        if ((puf -= s) <= 0) { // as chaminés das casas, à vez
          puf = 0.16;
          const [x, z] = CASAS[vez++ % CASAS.length];
          nuvens.soltar(x + 1.06, 4.3, z - 0.5, 0.3);
        }
        nuvens.animar(s);
      },
    };
  }

  /** As árvores ao longe não crescem na linha do comboio, e as colinas também a deixam livre. */
  const livre = (x, z, r) => abs(z - LINHA) > r + 1.2 && hypot(x - RODA.x, z - RODA.z) > r + 4 && hypot(x - TENDAS.x, z - TENDAS.z) > r + 6;

  return { criar, livre, LINHA };
})();
