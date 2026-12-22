/*
 * premios.js — As coisas que caem na "Chuva de Coisas" e os efeitos de as apanhar.
 *
 * Cada coisa é feita de formas simples (pincel.js), junta numa só malha e leva à volta um
 * contorno, como um autocolante: BRANCO nas boas, VERMELHO na bomba. Assim distinguem-se do
 * cenário e umas das outras sem depender só da forma ou da cor.
 *
 *   SOR.premios.BONS                 nomes das coisas boas
 *   SOR.premios.criar('gelado')      a coisa com contorno, pronta a cair (grupo three.js)
 *   SOR.premios.modelo('urso')       só o modelo (as estantes da barraca usam-no)
 *   SOR.premios.engordar(geometria, d)  a mesma forma, d metros maior: serve para desenhar contornos
 *
 *   const efeitos = SOR.premios.efeitos();   grupo.add(efeitos.g);
 *   efeitos.estalar(pos, ['#ffd23f'], 12, 1);  papelinhos e um anel a abrir (1 = tamanho normal)
 *   efeitos.numero('+12', pos, cor, 1);      pontos ganhos, a subir (1 = tamanho normal)
 *   efeitos.puf(pos);                        pó, quando algo cai no chão
 *   efeitos.animar(dt);                      a cada frame
 *   efeitos.libertar();                      ao sair do jogo
 */
SOR.premios = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, max, min, random } = Math;
  const AZUL = '#0d1430';

  /* ======================= Modelos (≈ 26 cm) ======================= */
  const olhos = (p, x, y, z, r = 0.016) => { for (const l of [-1, 1]) p('bolinha', '#1b1b2b', [l * x, y, z], r); };
  const MODELOS = {
    moeda(p) {
      p('cilindro', '#ffc21f', [0, 0, 0], [0.135, 0.05, 0.135], { rot: [PI / 2, 0, 0] });
      for (const l of [-1, 1]) { // as duas faces
        p('cilindro', '#ffe27a', [0, 0, l * 0.022], [0.108, 0.014, 0.108], { rot: [PI / 2, 0, 0] });
        for (let i = 0; i < 5; i++) { // estrela: cinco pontas à volta do centro
          const a = PI / 2 + (i / 5) * PI * 2;
          p('cone', '#f09a00', [cos(a) * 0.038, sin(a) * 0.038, l * 0.03], [0.026, 0.056, 0.008], { rot: [0, 0, a - PI / 2] });
        }
        p('cilindro', '#f09a00', [0, 0, l * 0.03], [0.026, 0.012, 0.026], { rot: [PI / 2, 0, 0] });
      }
    },
    gelado(p) {
      p('cone', '#e8a452', [0, -0.085, 0], [0.075, 0.19, 0.075], { rot: [PI, 0, 0] });
      p('cilindro', '#c97f35', [0, 0.012, 0], [0.08, 0.022, 0.08]);
      p('esfera', '#ff8fc8', [0, 0.06, 0], 0.085);
      p('esfera', '#8be8c8', [0, 0.145, 0], 0.07);
      p('bolinha', '#e8304a', [0, 0.222, 0], 0.028);
      for (const [x, y, z, cor] of [[-0.04, 0.17, 0.052, '#ff5a5f'], [0.036, 0.15, 0.058, '#ffd23f'], [0.045, 0.07, 0.07, '#ffffff'], [-0.045, 0.06, 0.07, '#4cc9f0']]) p('bolinha', cor, [x, y, z], 0.012);
    },
    maca(p) {
      p('esfera', '#ff3b4e', [0, 0, 0], [0.13, 0.12, 0.13]);
      p('bolinha', '#ff9aa4', [-0.05, 0.045, 0.1], [0.03, 0.022, 0.014], { rot: [0, 0, 0.5] });
      p('cilindro', '#7a4a21', [0, 0.135, 0], [0.012, 0.07, 0.012], { rot: [0, 0, -0.2] });
      p('esfera', '#3fbf5e', [0.055, 0.155, 0], [0.055, 0.016, 0.03], { rot: [0, 0, 0.35] });
    },
    melancia(p) { // fatia: meia roda, com a casca para baixo
      const fatia = (cor, r, fundo, y) => p('fatia', cor, [0, y, 0], [r, r, fundo]);
      fatia('#2f9e54', 0.165, 0.062, 0.058);
      fatia('#eafbe0', 0.145, 0.066, 0.06);
      fatia('#ff4d5e', 0.132, 0.07, 0.063);
      for (const l of [-1, 1]) for (const [x, y] of [[-0.07, 0.03], [0, 0.015], [0.07, 0.03], [-0.036, -0.03], [0.036, -0.03]]) p('bolinha', '#2b1b1b', [x, y, l * 0.036], [0.01, 0.015, 0.005]);
    },
    presente(p) {
      p('caixa', '#4cc9f0', [0, -0.03, 0], [0.21, 0.17, 0.21]);
      p('caixa', '#34b3dc', [0, 0.055, 0], [0.235, 0.055, 0.235]);
      for (const [y, h, l] of [[-0.03, 0.168, 0.217], [0.055, 0.062, 0.242]]) { // fita: caixa e tampa
        p('caixa', '#ffd23f', [0, y, 0], [0.05, h, l]);
        p('caixa', '#ffd23f', [0, y, 0], [l, h, 0.05]);
      }
      for (const l of [-1, 1]) p('esfera', '#ffd23f', [l * 0.05, 0.115, 0], [0.055, 0.032, 0.03], { rot: [0, 0, l * 0.5] });
      p('bolinha', '#e0a800', [0, 0.1, 0], 0.024);
    },
    urso(p) {
      p('esfera', '#b9773f', [0, 0, 0], [0.125, 0.115, 0.11]);
      for (const l of [-1, 1]) {
        p('esfera', '#b9773f', [l * 0.09, 0.095, -0.01], 0.045);
        p('bolinha', '#f3b98a', [l * 0.09, 0.095, 0.026], [0.026, 0.026, 0.014]);
        p('bolinha', '#ff9f8a', [l * 0.082, -0.03, 0.085], [0.02, 0.013, 0.01]);
      }
      p('esfera', '#f1d3ac', [0, -0.034, 0.08], [0.056, 0.044, 0.044]);
      p('bolinha', '#3a2417', [0, -0.012, 0.122], [0.018, 0.013, 0.012]);
      olhos(p, 0.045, 0.026, 0.1);
    },
    pato(p) { // de borracha, virado para o lado
      p('esfera', '#ffd23f', [-0.015, -0.055, 0], [0.13, 0.08, 0.09]);
      p('cone', '#ffd23f', [-0.13, -0.01, 0], [0.04, 0.08, 0.04], { rot: [0, 0, 0.9] });
      p('esfera', '#ffd23f', [0.045, 0.06, 0], 0.078);
      p('esfera', '#ff8c2e', [0.13, 0.045, 0], [0.045, 0.018, 0.034]);
      for (const l of [-1, 1]) {
        p('bolinha', '#1b1b2b', [0.075, 0.082, l * 0.062], 0.014);
        p('esfera', '#f5b81f', [-0.03, -0.045, l * 0.08], [0.062, 0.04, 0.02], { rot: [0, 0, 0.25] });
      }
    },
    bomba(p) { // redonda, com cara de má
      p('esfera', '#262a3f', [0, -0.01, 0], 0.132);
      p('bolinha', '#6d7597', [-0.055, 0.06, 0.09], [0.026, 0.018, 0.014], { rot: [0, 0, 0.6] });
      p('cilindro', '#59607a', [0, 0.125, 0], [0.042, 0.04, 0.042]);
      p('cilindro', '#c99a5b', [0.02, 0.17, 0], [0.012, 0.075, 0.012], { rot: [0, 0, -0.45] });
      for (const l of [-1, 1]) {
        p('esfera', '#ffffff', [l * 0.05, 0.005, 0.112], [0.034, 0.036, 0.02]);
        p('bolinha', '#e8304a', [l * 0.044, -0.002, 0.13], 0.014);
        p('caixa', '#262a3f', [l * 0.05, 0.038, 0.13], [0.08, 0.026, 0.02], { rot: [0, 0, l * 0.42] }); // sobrancelhas
      }
      p('caixa', '#ffffff', [0, -0.062, 0.118], [0.07, 0.02, 0.014]);
    },
  };
  const BONS = Object.keys(MODELOS).filter((n) => n !== 'bomba');
  const DE_LADO = { moeda: 'gira', pato: 'embala', melancia: 'embala' }; // como roda ao cair (as outras: embalam um pouco)

  const feitos = {}; // cada modelo constrói-se uma vez: as cópias partilham a geometria
  function modelo(tipo) {
    if (!feitos[tipo]) {
      const g = new THREE.Group();
      MODELOS[tipo](SOR.pincel(g));
      SOR.fundir(g, { volume: false });
      feitos[tipo] = g.children[0];
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(feitos[tipo].geometry, feitos[tipo].material));
    return g;
  }

  /* ======================= Contorno de autocolante ======================= */
  /** A mesma forma, d metros maior para todos os lados (também nos cantos, que continuam fechados). */
  function engordar(geo, d) {
    const P = geo.attributes.position, N = geo.attributes.normal, cantos = new Map();
    const chave = (i) => `${P.getX(i).toFixed(3)}|${P.getY(i).toFixed(3)}|${P.getZ(i).toFixed(3)}`;
    for (let i = 0; i < P.count; i++) { // as faces que se juntam em cada ponto
      const k = chave(i), n = new THREE.Vector3().fromBufferAttribute(N, i);
      if (!cantos.has(k)) cantos.set(k, []);
      const l = cantos.get(k);
      if (!l.some((o) => o.dot(n) > 0.99)) l.push(n);
    }
    for (const [k, l] of cantos) {
      const v = l.reduce((soma, n) => soma.add(n), new THREE.Vector3()).normalize();
      cantos.set(k, v.multiplyScalar(d / max(0.5, min(...l.map((n) => n.dot(v))))));
    }
    const pos = new Float32Array(P.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).add(cantos.get(chave(i))).toArray(pos, i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(geo.index);
    return g;
  }
  // As capas veem-se por dentro (BackSide): só aparece o que sobra à volta. Desenham-se por ordem,
  // depois de todo o cenário (o céu é o 1500): a branca, a azul por cima e, no fim, a própria coisa.
  const ORDEM = 1501;
  const capa = (cor) => new THREE.MeshBasicMaterial({ color: cor, side: THREE.BackSide, fog: false, depthWrite: false });
  const CAPAS = { azul: capa(AZUL), branca: capa('#ffffff'), vermelha: capa('#ff2e43') };
  const contornos = {};
  const FAISCA = { forma: new THREE.SphereGeometry(1, 8, 6), cor: new THREE.MeshBasicMaterial({ color: '#ffb703', fog: false }) };
  function criar(tipo) {
    const g = modelo(tipo);
    const geo = g.children[0].geometry;
    contornos[tipo] = contornos[tipo] || [engordar(geo, 0.017), engordar(geo, 0.036)];
    g.add(new THREE.Mesh(contornos[tipo][0], CAPAS.azul), new THREE.Mesh(contornos[tipo][1], tipo === 'bomba' ? CAPAS.vermelha : CAPAS.branca));
    [ORDEM + 2, ORDEM + 1, ORDEM].forEach((n, i) => { g.children[i].renderOrder = n; });
    g.userData.roda = DE_LADO[tipo] || 'embala';
    if (tipo === 'bomba') { // faísca na ponta do rastilho
      const f = new THREE.Mesh(FAISCA.forma, FAISCA.cor);
      f.position.set(0.037, 0.215, 0);
      f.scale.setScalar(0.04);
      f.renderOrder = ORDEM + 2;
      g.add(f);
      g.userData.faisca = f;
    }
    return g;
  }

  /* ======================= Efeitos ======================= */
  const N_PAPEIS = 90, N_ANEIS = 5, N_NUMEROS = 8;
  const PAPEL = new THREE.PlaneGeometry(0.05, 0.075), ANEL = new THREE.RingGeometry(0.78, 1, 40);
  const texturas = {}; // uma por texto: '+10', '+12', '−15'…
  function texturaNumero(texto, cor) {
    const k = texto + cor;
    if (!texturas[k]) {
      const tela = document.createElement('canvas');
      tela.width = 256; tela.height = 128;
      const g = tela.getContext('2d');
      let corpo = 84;
      do { g.font = `900 ${corpo}px 'Arial Black', 'Arial Rounded MT Bold', sans-serif`; corpo -= 6; } while (corpo > 24 && g.measureText(texto).width > 212); // palavras: letra mais pequena
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const [larg, c] of [[34, '#ffffff'], [20, AZUL]]) { g.lineWidth = larg; g.strokeStyle = c; g.strokeText(texto, 128, 66); }
      g.fillStyle = cor; g.fillText(texto, 128, 66);
      texturas[k] = new THREE.CanvasTexture(tela);
      texturas[k].colorSpace = THREE.SRGBColorSpace;
      const [maisAntiga, ...outras] = Object.keys(texturas); // (há sempre números novos: guardam-se só os últimos 40)
      if (outras.length >= 40) { texturas[maisAntiga].dispose(); delete texturas[maisAntiga]; }
    }
    return texturas[k];
  }

  function efeitos() {
    const g = new THREE.Group();
    const papeis = new THREE.InstancedMesh(PAPEL, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), N_PAPEIS);
    papeis.frustumCulled = false;
    const cor = new THREE.Color();
    const lista = Array.from({ length: N_PAPEIS }, (_, i) => {
      papeis.setColorAt(i, cor.set('#ffffff'));
      return { vida: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), gira: 0, tam: 1 };
    });
    const aneis = Array.from({ length: N_ANEIS }, () => {
      const m = new THREE.Mesh(ANEL, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }));
      m.visible = false; m.userData.vida = 0;
      return m;
    });
    const numeros = Array.from({ length: N_NUMEROS }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
      s.visible = false; s.renderOrder = 1600; s.userData.vida = 0;
      return s;
    });
    g.add(papeis, ...aneis, ...numeros);
    let vezPapel = 0, vezAnel = 0, vezNumero = 0;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), t3 = new THREE.Vector3();

    function largar(pos, cores, n, forca, tam) {
      for (let k = 0; k < n; k++) {
        const i = vezPapel++ % N_PAPEIS, p = lista[i], a = random() * PI * 2, v = forca * (0.5 + random() * 0.8);
        Object.assign(p, { vida: 1, gira: random() * 6, tam });
        p.pos.copy(pos);
        p.vel.set(cos(a) * v, sin(a) * v + forca * 0.5, random() * 0.9);
        papeis.setColorAt(i, cor.set(cores[k % cores.length]));
      }
      papeis.instanceColor.needsUpdate = true;
    }
    return {
      g,
      estalar(pos, cores, n, tamanho = 1) {
        largar(pos, cores, n, 1.7 * tamanho, tamanho);
        const a = aneis[vezAnel++ % N_ANEIS];
        a.position.copy(pos); a.material.color.set(cores[0]); a.visible = true; Object.assign(a.userData, { vida: 1, tamanho });
      },
      puf(pos, cores = ['#fff3dc', '#e9d2b0']) { largar(pos, cores, 7, 0.75, 1.2); },
      numero(texto, pos, corTexto = '#ffd23f', tamanho = 1) {
        const s = numeros[vezNumero++ % N_NUMEROS];
        s.material.map = texturaNumero(texto, corTexto); s.material.needsUpdate = true;
        s.position.copy(pos); s.position.z += 0.25; s.visible = true; Object.assign(s.userData, { vida: 1, tamanho });
      },
      animar(dt) {
        const s = dt / 1000;
        lista.forEach((p, i) => {
          if (p.vida > 0) {
            p.vida = max(0, p.vida - s * 1.5);
            p.vel.y -= 4.6 * s;
            p.pos.addScaledVector(p.vel, s);
          }
          e.set(p.gira + p.vida * 9, p.gira + p.vida * 7, 0);
          papeis.setMatrixAt(i, m4.compose(p.pos, q.setFromEuler(e), t3.setScalar(p.tam * min(1, p.vida * 2.5))));
        });
        papeis.instanceMatrix.needsUpdate = true;
        for (const a of aneis) {
          if (!a.visible) continue;
          a.userData.vida -= s * 2.8;
          a.scale.setScalar((0.12 + 0.3 * (1 - max(0, a.userData.vida)) ** 0.6) * a.userData.tamanho);
          a.material.opacity = max(0, a.userData.vida);
          a.visible = a.userData.vida > 0;
        }
        for (const n of numeros) {
          if (!n.visible) continue;
          const v = (n.userData.vida -= s * 1.25);
          n.position.y += s * 0.42;
          const tam = 0.42 * n.userData.tamanho * (v > 0.85 ? 1 + (1 - v) * 2.2 : 1.33 - (0.85 - v) * 0.25);
          n.scale.set(tam, tam / 2, 1);
          n.material.opacity = min(1, max(0, v) * 3);
          n.visible = v > 0;
        }
      },
      limpar() {
        for (const p of lista) p.vida = 0;
        for (const o of [...aneis, ...numeros]) o.visible = false;
      },
      libertar() {
        papeis.dispose();
        for (const o of g.children) o.material.dispose();
      },
    };
  }

  return { BONS, criar, modelo, engordar, efeitos };
})();
