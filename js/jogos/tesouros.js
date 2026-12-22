/*
 * tesouros.js — As moedas e as surpresas da Rua Maluca.
 *
 * As moedas aparecem em RASTOS: umas quantas faixas seguidas, quase sempre na mesma coluna, que
 * mostram um caminho (nos rios, só onde se pode pisar). Quem apanha um rasto inteiro ganha mais.
 *
 * Cada tema tem a sua SURPRESA, que aparece numa faixa segura uma ou duas vezes por nível:
 *   iman     Primavera     as moedas vêm ter com o jogador
 *   abobora  Outono        rebenta em moedas
 *   gelo     Inverno       o trânsito fica parado dentro de cubos de gelo (e empurra-se com um toque)
 *   escudo   Verão         uma bolha que aguenta o próximo choque ou queda
 *   dobrar   Doces         cada moeda vale duas
 *
 *   const t = SOR.tesouros.criar(jogo);     jogo = o componente jogo-estrada
 *   t.recomecar();                          jogo novo
 *   t.semear(faixa); t.retirar(faixa);      ao criar e ao apagar cada faixa
 *   t.animar(dt, tempo, aJogar);            a cada frame
 *   t.dar('iman')                           liga um poder (ou rebenta a abóbora)
 *   t.tem('escudo'), t.gastar('escudo')     poderes ligados
 *   t.atirar(veiculo, faixa)                manda um veículo pelo ar
 *   t.chuva(n)                              n moedas que saltam do jogador e voltam para ele
 *
 * Emite 'sor-poderes' { lista: [{ id, resta }] } (resta: 1 → 0; null = até ser preciso).
 */
SOR.tesouros = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, min, max, random, floor } = Math;
  const AZUL = '#0d1430';
  const cfg = () => SOR.config.ESTRADA.TESOUROS;
  const inteiro = (a, b) => a + floor(random() * (b - a + 1));
  const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));

  /* ======================= Surpresas ======================= */
  const PODERES = {
    iman: { grito: 'ÍMAN!', voz: 'Íman! As moedas vêm ter contigo.', cor: '#ff5a5f' },
    abobora: { grito: 'ABÓBORA!', voz: 'Uma abóbora cheia de moedas!', cor: '#ff9a2e' },
    gelo: { grito: 'CONGELA!', voz: 'O trânsito congelou. Aproveita!', cor: '#4cc9f0' },
    escudo: { grito: 'ESCUDO!', voz: 'Escudo! Aguenta o próximo choque.', cor: '#5b8cff' },
    dobrar: { grito: 'A DOBRAR!', voz: 'Agora cada moeda vale duas!', cor: '#ff6fb5' },
  };

  /** Brasão: a forma do escudo, com a grossura pedida e maior para fora d metros. */
  function brasao(d, fundo) {
    const f = new THREE.Shape(), l = 0.27 + d, c = 0.3 + d;
    f.moveTo(0, c + 0.03);
    f.quadraticCurveTo(-l * 0.6, c * 0.98, -l, c * 0.72);
    f.quadraticCurveTo(-l * 1.08, -c * 0.42, 0, -c * 1.12);
    f.quadraticCurveTo(l * 1.08, -c * 0.42, l, c * 0.72);
    f.quadraticCurveTo(l * 0.6, c * 0.98, 0, c + 0.03);
    return new THREE.ExtrudeGeometry(f, { depth: fundo, curveSegments: 10, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).translate(0, 0, -fundo / 2);
  }
  function estrela(p, cor, [x, y, z], r) {
    for (let i = 0; i < 5; i++) {
      const a = PI / 2 + (i / 5) * PI * 2;
      p('cone', cor, [x + cos(a) * r * 0.52, y + sin(a) * r * 0.52, z], [r * 0.36, r * 0.96, r * 0.14], { rot: [0, 0, a - PI / 2] });
    }
    p('cilindro', cor, [x, y, z], [r * 0.38, r * 0.2, r * 0.38], { rot: [PI / 2, 0, 0] });
  }

  const CONTORNO = new THREE.MeshBasicMaterial({ color: AZUL, side: THREE.BackSide });

  /* Cada modelo tem ≈ 0,7 m, está centrado na origem e virado para +z */
  const MODELOS = {
    iman(p) {
      p('arco', '#ff3b4e', [0, -0.06, 0], 0.2, { rot: [0, 0, PI] });
      for (const l of [-1, 1]) {
        p('cilindro', '#ff3b4e', [l * 0.2, 0.05, 0], [0.076, 0.22, 0.076]);
        p('cilindro', '#f3f6ff', [l * 0.2, 0.225, 0], [0.079, 0.14, 0.079]);
        p('bolinha', '#ff9aa4', [l * 0.2 - 0.03, 0.03, 0.062], [0.016, 0.07, 0.012]);
        // raios a sair das pontas
        for (const [x, y, r] of [[-0.06, 0.37, 0.5], [0.05, 0.4, -0.35]]) p('caixa', '#ffd23f', [l * 0.2 + x, y, 0], [0.03, 0.1, 0.03], { rot: [0, 0, r], luz: true });
      }
    },
    abobora(p) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2;
        p('esfera', i % 2 ? '#ff8a1f' : '#ff9d3a', [sin(a) * 0.13, -0.06, cos(a) * 0.13], [0.155, 0.225, 0.155]);
      }
      for (const l of [-1, 1]) p('cone', '#3a1d08', [l * 0.095, 0, 0.272], [0.05, 0.075, 0.03]);
      p('meia', '#3a1d08', [0, -0.1, 0.25], [0.12, 0.085, 0.05], { rot: [PI, 0, 0] });
      for (const l of [-1, 1]) p('caixa', '#ff9d3a', [l * 0.045, -0.105, 0.293], [0.035, 0.03, 0.02]);
      // sem tampa: está cheia de moedas
      for (const [x, y, z, r] of [[-0.09, 0.19, 0.03, 0.35], [0.08, 0.2, 0.05, -0.3], [0, 0.24, -0.02, 0.05]]) {
        p('cilindro', '#ffc21f', [x, y, z], [0.1, 0.035, 0.1], { rot: [PI / 2 - 0.25, 0, r] });
        p('cilindro', '#ffe27a', [x, y, z + 0.01], [0.075, 0.04, 0.075], { rot: [PI / 2 - 0.25, 0, r] });
      }
    },
    gelo(p) { // cristal de neve
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2, s = sin(a), c = cos(a);
        p('caixa', '#8fdcff', [s * 0.16, c * 0.16, 0], [0.07, 0.32, 0.07], { rot: [0, 0, -a] });
        for (const l of [-1, 1]) p('caixa', '#c9f1ff', [s * 0.22 + cos(a) * l * 0.055, c * 0.22 - sin(a) * l * 0.055, 0], [0.045, 0.15, 0.055], { rot: [0, 0, -a - l * 0.85] });
        p('bolinha', '#ffffff', [s * 0.33, c * 0.33, 0], 0.045);
      }
      p('cilindro', '#ffffff', [0, 0, 0], [0.085, 0.1, 0.085], { rot: [PI / 2, 0, 0] });
    },
    escudo(p) {
      p(brasao(0.045, 0.07), '#f3f6ff', [0, 0, 0]);
      p(brasao(0, 0.1), '#3f7bff', [0, 0, 0]);
      p(brasao(-0.045, 0.115), '#6fa0ff', [0, 0, 0]);
      estrela(p, '#ffd23f', [0, 0.02, 0.075], 0.15);
    },
    dobrar(p) { // duas moedas, uma à frente da outra (o ×2 vai por cima)
      for (const [x, y, z] of [[0.09, -0.1, -0.08], [-0.09, -0.14, 0.02]]) {
        p('cilindro', '#ff6fb5', [x, y, z], [0.225, 0.07, 0.225], { rot: [PI / 2, 0, 0] });
        p('cilindro', '#ffb3d6', [x, y, z + 0.012], [0.178, 0.072, 0.178], { rot: [PI / 2, 0, 0] });
        estrela(p, '#ff4fa3', [x, y, z + 0.05], 0.12);
      }
    },
  };
  function modelo(id) {
    const g = new THREE.Group();
    MODELOS[id](SOR.pincel(g));
    SOR.fundir(g, { volume: false });
    for (const m of [...g.children]) { // o mesmo contorno das moedas: o que se apanha tem sempre contorno
      const c = new THREE.Mesh(SOR.premios.engordar(m.geometry, 0.024), CONTORNO);
      c.geometry.userData.propria = true;
      g.add(c);
    }
    if (id === 'dobrar') {
      const { grupo } = SOR.letras.palavra('×2', { cor: ['#fff06b', '#ffb31a'], lado: '#e07a00', junto: 0.02, fundura: 0.2 });
      grupo.scale.setScalar(0.4);
      grupo.position.set(0, 0.13, 0.16);
      g.add(grupo);
    }
    return g;
  }

  /** Raios de luz a rodar atrás da surpresa. */
  let raios = null;
  function texturaRaios() {
    if (raios) return raios;
    const T = 256, tela = document.createElement('canvas');
    tela.width = tela.height = T;
    const g = tela.getContext('2d');
    g.translate(T / 2, T / 2);
    for (let i = 0; i < 12; i++) {
      g.rotate(PI / 6);
      const r = T * (i % 2 ? 0.5 : 0.4), d = g.createLinearGradient(0, 0, 0, -r);
      d.addColorStop(0.2, 'rgba(255,240,150,0.95)'); d.addColorStop(1, 'rgba(255,240,150,0)');
      g.fillStyle = d;
      g.beginPath(); g.moveTo(-5, 0); g.lineTo(-T * 0.055, -r); g.lineTo(T * 0.055, -r); g.lineTo(5, 0); g.fill();
    }
    const m = g.createRadialGradient(0, 0, 0, 0, 0, T * 0.34);
    m.addColorStop(0, 'rgba(255,255,235,0.95)'); m.addColorStop(1, 'rgba(255,240,150,0)');
    g.fillStyle = m; g.fillRect(-T / 2, -T / 2, T, T);
    raios = new THREE.CanvasTexture(tela);
    raios.colorSpace = THREE.SRGBColorSpace;
    return raios;
  }

  /** Uma face do cubo de gelo: arestas claras e dois reflexos. */
  function texturaGelo() {
    const T = 128, tela = document.createElement('canvas');
    tela.width = tela.height = T;
    const g = tela.getContext('2d');
    g.fillStyle = 'rgba(150,220,255,0.42)'; g.fillRect(0, 0, T, T);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (const [x, l] of [[26, 20], [54, 8]]) { g.beginPath(); g.moveTo(x + 34, 0); g.lineTo(x + 34 + l, 0); g.lineTo(x + l - 26, T); g.lineTo(x - 26, T); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 11; g.strokeRect(0, 0, T, T);
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* ======================= Na rua ======================= */
  const MAX_MOEDAS = 72, MAX_GELO = 90;
  const ALTO = 0.46, INCLINADA = -0.6; // altura das moedas e quanto se deitam, viradas para a câmara

  function criar(jogo) {
    const C = SOR.config.ESTRADA;
    const g = new THREE.Group();
    jogo.el.object3D.add(g);

    // Todas as moedas num só desenho, com um contorno para se verem bem em qualquer chão
    const forma = SOR.premios.modelo('moeda').children[0];
    const desenho = new THREE.InstancedMesh(forma.geometry, forma.material, MAX_MOEDAS);
    const capa = new THREE.InstancedMesh(SOR.premios.engordar(forma.geometry, 0.016), CONTORNO, MAX_MOEDAS);
    desenho.castShadow = true;
    // Cubos de gelo à volta dos veículos
    const gelos = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: texturaGelo(), transparent: true, depthWrite: false }), MAX_GELO);
    for (const m of [desenho, capa, gelos]) { m.frustumCulled = false; m.count = 0; g.add(m); }

    // A bolha do escudo: só se veem as bordas e um reflexo
    const bolha = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, forca: { value: 1 } },
      vertexShader: 'varying vec3 vN, vP; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vP = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec3 vN, vP; uniform float t, forca;
        void main() {
          vec3 n = normalize(vN);
          float borda = pow(1.0 - abs(dot(n, normalize(vP))), 1.8);
          float brilho = smoothstep(0.93, 0.97, dot(n, normalize(vec3(-0.45, 0.6, 0.65))));
          float onda = 0.08 * sin(n.y * 9.0 - t * 4.0);
          gl_FragColor = vec4(mix(vec3(0.42, 0.68, 1.0), vec3(1.0), borda * 0.6 + brilho), (0.16 + onda + borda * 0.85 + brilho * 0.8) * forca);
        }`,
      transparent: true, depthWrite: false,
    }));
    bolha.scale.set(0.82, 1.08, 0.82);
    bolha.visible = false;
    bolha.renderOrder = 600;
    // Anéis a fechar em volta dos pés, quando o íman está ligado
    const aneis = [0, 1, 2].map(() => {
      const a = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: '#ff5a5f', transparent: true, depthWrite: false }));
      a.rotation.x = -PI / 2; a.visible = false;
      return a;
    });
    g.add(bolha, ...aneis);
    const efeitos = SOR.premios.efeitos();
    g.add(efeitos.g);

    let moedas = [], surpresas = [], poderes = new Map(), noAr = []; // (no ar: veículos atirados para longe)
    let rasto = null, pausa = 0, alvo = 0, seguidas = 0, ultima = -Infinity, avisado = 0;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), t3 = new THREE.Vector3();
    const chao = (tipo) => (tipo === 'relva' ? 0 : C.ALTURAS[tipo] + (tipo === 'estrada' ? 0 : 0.09));
    const zDe = (i) => -i * C.TAM_FAIXA;

    /* ---------------- Semear ---------------- */
    function recomecar() {
      for (const s of surpresas) tirarSurpresa(s);
      for (const b of noAr) if (b.v.parent) b.v.parent.remove(b.v);
      moedas = []; surpresas = []; noAr = [];
      poderes.clear();
      rasto = null; pausa = 0; seguidas = 0;
      alvo = inteiro(...cfg().SURPRESA_EM);
      bolha.visible = false;
      for (const a of aneis) a.visible = false;
      efeitos.limpar();
      avisar();
    }

    const moeda = (i, x, y, z, extra) => ({ i, x, y, z, fase: i * 0.55, estado: 'parada', t: 0, ...extra });

    function semear(faixa) {
      const i = faixa.indice, T = cfg(), nivel = jogo.nivelDaFaixa(i);
      if (i < T.COMECO || jogo.eMeta(i)) return;
      let livres = [-1, 0, 1];
      // A surpresa do tema, na primeira faixa segura a partir do alvo
      if (i >= alvo && faixa.tipo === 'relva') {
        const c = SOR.utils.escolherAleatorio(livres);
        porSurpresa(i, c, SOR.temasRua.doNivel(nivel).surpresa);
        livres = livres.filter((l) => l !== c);
        const base = nivel * C.NIVEIS.FAIXAS_POR_NIVEL, outra = i + inteiro(...T.OUTRA_DAI_A);
        alvo = nivel > 1 && outra < base - 1 && random() < T.OUTRA ? outra : base + inteiro(...T.SURPRESA_EM);
      }
      if (!rasto && --pausa <= 0) rasto = { faltam: inteiro(...T.RASTO), coluna: SOR.utils.escolherAleatorio([-1, 0, 1]), postas: 0, apanhadas: 0, id: i };
      if (!rasto) return;
      if (faixa.tipo === 'rio') livres = [faixa.caminho]; // a coluna que tem onde pisar até ao fim do rio
      // Segue pela mesma coluna; de vez em quando muda para a do lado
      let c = rasto.coluna;
      if (random() < T.MUDAR) c = max(-1, min(1, c + (random() < 0.5 ? -1 : 1)));
      if (!livres.includes(c)) c = livres.sort((a, b) => Math.abs(a - rasto.coluna) - Math.abs(b - rasto.coluna))[0];
      if (c === undefined) return;
      rasto.coluna = c;
      rasto.postas++;
      moedas.push(moeda(i, c * C.LARGURA_COLUNA, chao(faixa.tipo) + ALTO, zDe(i), { rasto, pad: faixa.tipo === 'rio' ? faixa.padPorColuna.get(c) : null }));
      if (--rasto.faltam <= 0) { rasto.completo = true; rasto = null; pausa = inteiro(...T.PAUSA); }
    }

    function porSurpresa(i, c, id) {
      const o = new THREE.Group(), luz = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaRaios(), transparent: true, depthWrite: false }));
      const aro = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 36), new THREE.MeshBasicMaterial({ color: PODERES[id].cor, transparent: true, depthWrite: false }));
      const coisa = modelo(id);
      coisa.scale.setScalar(1.4);
      coisa.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      luz.scale.setScalar(2.6); luz.position.set(0, 0.8, -0.35); luz.renderOrder = 590;
      aro.rotation.x = -PI / 2; aro.position.y = 0.03;
      o.add(luz, aro, coisa);
      o.position.set(c * C.LARGURA_COLUNA, 0, zDe(i));
      g.add(o);
      surpresas.push({ i, id, o, luz, aro, coisa, x: o.position.x, fase: random() * 6 });
    }
    function tirarSurpresa(s) {
      g.remove(s.o);
      SOR.libertar(s.coisa);
      s.luz.material.dispose(); s.aro.material.dispose(); s.aro.geometry.dispose();
    }

    function retirar(faixa) {
      moedas = moedas.filter((m) => m.i !== faixa.indice || m.estado !== 'parada');
      surpresas = surpresas.filter((s) => { if (s.i === faixa.indice) tirarSurpresa(s); return s.i !== faixa.indice; });
    }

    /* ---------------- Apanhar ---------------- */
    function apanhar(m) {
      const agora = performance.now(), vale = tem('dobrar') ? 2 : 1;
      m.estado = 'apanhada'; m.t = 0;
      seguidas = agora - ultima < 2600 ? seguidas + 1 : 0;
      ultima = agora;
      jogo.moedas += vale;
      SOR.carteira.juntar(vale);
      emitir('sor-som', { nome: 'moeda', n: min(seguidas, 9) });
      emitir('sor-vibrar', { ms: 25 });
      for (let k = 0; k < 4; k++) {
        const a = random() * PI * 2;
        jogo.emitir(m.x, m.y + 0.2, m.z, cos(a) * 1.5, 1.6 + random() * 1.4, sin(a) * 1.5, 0.05, 420, k % 2 ? '#ffd23f' : '#fff6c9', 6);
      }
      if (vale > 1) efeitos.numero('+2', v3.set(m.x, m.y + 0.7, m.z), '#ff8fc8', 2);
      const r = m.rasto;
      if (r && ++r.apanhadas === r.postas && r.completo && r.postas > 2) {
        jogo.moedas += cfg().BONUS_RASTO;
        SOR.carteira.juntar(cfg().BONUS_RASTO);
        efeitos.numero(`+${cfg().BONUS_RASTO}`, v3.set(jogo.posAvatar.x, 2.1, jogo.posAvatar.z - 1.2), '#ffd23f', 3);
        emitir('sor-som', { nome: 'boa' });
      }
      jogo.enviarHud();
    }

    /** O jogador apanhou uma surpresa. */
    function dar(id) {
      const P = PODERES[id];
      efeitos.estalar(v3.set(jogo.posAvatar.x, 0.9, jogo.posAvatar.z), [P.cor, '#ffffff', '#ffd23f'], 26, 2.2);
      jogo.gritar('poder', [P.grito], 1.9);
      emitir('sor-voz', { texto: P.voz, chave: `poder-${id}`, repetirMs: 45000 });
      jogo.boneco().acao('rodopio');
      if (id === 'abobora') chuva(cfg().ABOBORA);
      else poderes.set(id, { ms: cfg().MS[id], t: 0 });
      if (id === 'gelo') emitir('sor-som', { nome: 'gelo' });
      avisar();
    }

    /** n moedas que saltam do jogador (ou de outro ponto) e voltam para ele. */
    function chuva(n, x = jogo.posAvatar.x, z = jogo.posAvatar.z) {
      for (let k = 0; k < n && moedas.length < MAX_MOEDAS; k++) {
        const a = (k / n) * PI * 2 + random() * 0.5, v = 1.3 + random() * 1.1;
        moedas.push(moeda(-1, x, 0.9, z, { fase: random() * 6, estado: 'solta', vel: new THREE.Vector3(cos(a) * v, 4.4 + random() * 1.8, sin(a) * v), espera: 520 + k * 70 }));
      }
    }

    /* ---------------- Poderes ---------------- */
    const tem = (id) => poderes.has(id);
    function gastar(id) {
      if (!poderes.delete(id)) return false;
      if (id === 'escudo') {
        efeitos.estalar(v3.set(jogo.posAvatar.x, 1.1, jogo.posAvatar.z), ['#9cc2ff', '#ffffff', '#5b8cff'], 24, 2.2);
        emitir('sor-som', { nome: 'escudo' });
      }
      if (id === 'gelo') derreter();
      avisar();
      return true;
    }
    function avisar() {
      avisado = 0;
      emitir('sor-poderes', { lista: [...poderes].map(([id, p]) => ({ id, resta: p.ms ? max(0, 1 - p.t / p.ms) : null })) });
    }

    /** O gelo parte-se: cristais a saltar dos veículos que estão perto. */
    function derreter() {
      emitir('sor-som', { nome: 'gelo' });
      for (const f of jogo.faixas.values()) {
        if (f.tipo !== 'estrada') continue;
        for (const v of f.carros) {
          delete v.userData.gelo;
          if (Math.abs(v.position.x) > 9 || Math.abs(f.indice - jogo.linha) > 7) continue;
          for (let k = 0; k < 3; k++) jogo.emitir(v.position.x + (random() - 0.5) * 1.4, 0.6 + random() * 0.6, f.grupo.position.z + (random() - 0.5) * 0.8, (random() - 0.5) * 3, 1.5 + random() * 2, (random() - 0.5) * 2, 0.08, 620, k ? '#c9f1ff' : '#ffffff');
        }
      }
    }

    /** Atira um veículo ao ar (congelado ou contra o escudo). */
    function atirar(v, f) {
      f.carros = f.carros.filter((c) => c !== v);
      noAr.push({ v, t: 0, vel: new THREE.Vector3((v.position.x >= jogo.posAvatar.x ? 1 : -1) * (5 + random() * 3), 7.5 + random() * 2, -4 - random() * 3), giro: new THREE.Vector3(random() * 8 - 4, random() * 6 - 3, random() * 8 - 4) });
      emitir('sor-som', { nome: 'pow' });
      efeitos.estalar(v3.set(v.position.x, 0.9, f.grupo.position.z), ['#ffffff', '#ffd23f', '#9cc2ff'], 18, 2.2);
      jogo.gritar('atropelar', ['PIMBA!', 'PUM!', 'TOMA!'], 1.6, v.position.x >= jogo.posAvatar.x ? 1 : -1);
    }

    /* ---------------- A cada frame ---------------- */
    function animar(dt, tempo, aJogar) {
      const s = dt / 1000, A = jogo.posAvatar;
      if (aJogar) {
        for (const [id, p] of poderes) {
          p.t += dt;
          if (p.ms && p.t >= p.ms) { gastar(id); if (id !== 'gelo') emitir('sor-som', { nome: 'fim-poder' }); }
        }
        avisado += dt;
        if (avisado > 100 && poderes.size) avisar();
      } else if (jogo.estado === 'fim' && poderes.size) { // acabou: o trânsito volta a andar
        if (tem('gelo')) derreter();
        poderes.clear();
        avisar();
      }
      const iman = tem('iman'), podeApanhar = aJogar && !jogo.queda;

      /* Moedas */
      const gordas = tem('dobrar') ? 2.15 : 1.75;
      let n = 0;
      moedas = moedas.filter((m) => {
        m.t += dt;
        let tam = gordas, giro = tempo / 380 + m.fase, y = m.y + sin(tempo / 420 + m.fase) * 0.05;
        if (m.estado === 'parada') {
          if (m.pad) y += m.pad.position.y;
          if (podeApanhar) {
            if (Math.abs(m.x - A.x) < 0.6 && Math.abs(m.z - A.z) < 0.75) apanhar(m);
            else if (iman && m.i >= jogo.linha - 1 && m.i <= jogo.linha + cfg().ALCANCE_IMAN) { m.estado = 'voa'; m.t = 0; m.y = y; }
          }
        } else if (m.estado === 'solta') { // salta, cai e fica à espera de ser puxada
          m.vel.y -= 13 * s;
          m.x += m.vel.x * s; m.y += m.vel.y * s; m.z += m.vel.z * s;
          if (m.y < ALTO && m.vel.y < 0) { m.y = ALTO; m.vel.set(m.vel.x * 0.4, m.vel.y * -0.45, m.vel.z * 0.4); }
          y = m.y; giro *= 2;
          if (m.t > m.espera) { m.estado = 'voa'; m.t = 0; }
        } else if (m.estado === 'voa') { // cada vez mais depressa
          const k = SOR.utils.fatorSuavizacao(dt, max(30, 260 - m.t * 0.42));
          m.x += (A.x - m.x) * k; m.y += (A.y + 0.9 - m.y) * k; m.z += (A.z - m.z) * k;
          y = m.y; giro *= 3;
          if (podeApanhar && Math.hypot(m.x - A.x, m.z - A.z) < 0.5) apanhar(m);
        } else { // apanhada: sobe a rodar e desaparece
          const k = m.t / 360;
          if (k >= 1) return false;
          y = m.y + 1.15 * (1 - (1 - k) ** 2);
          giro = m.fase + k * 14;
          tam = gordas * (k < 0.55 ? 1 + k * 0.4 : 1.22 * (1 - (k - 0.55) / 0.45));
        }
        if (n < MAX_MOEDAS) {
          q.setFromEuler(e.set(INCLINADA, giro % (PI * 2), 0, 'XYZ'));
          m4.compose(v3.set(m.x, y, m.z), q, t3.setScalar(max(0.001, tam)));
          desenho.setMatrixAt(n, m4); capa.setMatrixAt(n, m4);
          n++;
        }
        return true;
      });
      desenho.count = capa.count = n;
      desenho.instanceMatrix.needsUpdate = capa.instanceMatrix.needsUpdate = true;

      /* Surpresas */
      surpresas = surpresas.filter((o) => {
        const t = tempo / 1000 + o.fase;
        o.coisa.position.y = 0.8 + sin(t * 2.4) * 0.07;
        o.coisa.rotation.set(-0.5, sin(t * 1.7) * 0.45, sin(t * 2.4) * 0.05);
        o.luz.material.rotation = t * 0.5;
        o.luz.material.opacity = 0.75 + sin(t * 4) * 0.15;
        o.aro.scale.setScalar(1 + 0.18 * sin(t * 5));
        if (!podeApanhar || Math.abs(o.x - A.x) > 0.6 || Math.abs(zDe(o.i) - A.z) > 0.7) return true;
        dar(o.id);
        tirarSurpresa(o);
        return false;
      });

      /* Escudo e íman, à volta do jogador */
      bolha.visible = tem('escudo') && jogo.avatarEl.object3D.visible;
      if (bolha.visible) {
        bolha.position.set(A.x, A.y + jogo.boneco().base.position.y + 0.92, A.z);
        bolha.material.uniforms.t.value = tempo / 1000;
      }
      aneis.forEach((a, k) => {
        a.visible = iman && aJogar;
        if (!a.visible) return;
        const f = (tempo / 900 + k / 3) % 1;
        a.position.set(A.x, 0.05, A.z);
        a.scale.setScalar(2.3 - f * 1.9);
        a.material.color.set(k % 2 ? '#5b8cff' : '#ff5a5f');
        a.material.opacity = 0.85 * sin(f * PI);
      });

      gelar(dt);
      noAr = noAr.filter((b) => {
        b.t += dt;
        b.vel.y -= 15 * s;
        b.v.position.addScaledVector(b.vel, s);
        b.v.rotation.x += b.giro.x * s; b.v.rotation.y += b.giro.y * s; b.v.rotation.z += b.giro.z * s;
        if (b.t < 1500) return true;
        if (b.v.parent) b.v.parent.remove(b.v);
        return false;
      });
      efeitos.animar(dt);
    }

    /** Cubos de gelo do tamanho de cada veículo: crescem quando congelam. */
    const caixa = new THREE.Box3();
    function gelar(dt) {
      let n = 0;
      const p = poderes.get('gelo');
      if (p) {
        const falta = p.ms - p.t, tremer = falta < 1200 ? sin(p.t / 18) * 0.035 : 0; // quase a derreter
        for (const f of jogo.faixas.values()) {
          if (f.tipo !== 'estrada') continue;
          for (const v of f.carros) {
            if (n >= MAX_GELO || Math.abs(v.position.x) > 26) continue;
            const u = v.userData;
            if (!u.gelo) {
              caixa.setFromObject(v);
              u.gelo = { h: caixa.max.y - f.grupo.position.y + 0.14, l: u.metade * 2 + 0.24, f: min(1.16, caixa.max.z - caixa.min.z + 0.24), k: 0 };
            }
            const c = u.gelo;
            c.k = min(1, c.k + dt / 260);
            const cresce = c.k * (1 + 0.25 * sin(c.k * PI));
            m4.compose(v3.set(v.position.x + tremer, f.grupo.position.y + (c.h * cresce) / 2, f.grupo.position.z), q.identity(), t3.set(c.l, max(0.01, c.h * cresce), c.f));
            gelos.setMatrixAt(n++, m4);
          }
        }
        gelos.instanceMatrix.needsUpdate = true;
      }
      gelos.count = n;
    }

    function parar() {
      recomecar();
      desenho.count = capa.count = gelos.count = 0;
    }

    return { recomecar, semear, retirar, animar, dar, tem, gastar, chuva, atirar, parar, get moedas() { return moedas; }, get surpresas() { return surpresas; } };
  }

  return { criar, modelo, PODERES };
})();
