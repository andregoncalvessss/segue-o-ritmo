/*
 * mundo.js — Menu em forma de MUNDO: uma pequena ilha vista de cima, com uma
 * estrada e um carro que o jogador conduz até às "paragens" (zonas):
 *   Instruções · Garagem (dificuldade e modo) · Rua Maluca · Muro Maluco · Chuva de Coisas
 *
 * Duas formas de conduzir (schema "controlo"):
 *   'comando' — joystick do telemóvel: o carro vira para onde o joystick aponta
 *               (cima = para longe da câmara) e anda conforme o quanto se empurra.
 *               Botão A (ENTRAR) entra na zona; B (BUZINA) buzina.
 *   'gestos'  — braço DIREITO esticado para o lado = andar para a direita,
 *               braço ESQUERDO = para a esquerda (o ecrã está em espelho).
 *               O carro anda só pela estrada. Ficar PARADO numa zona durante
 *               MUNDO.TEMPO_PARADO_MS entra nela.
 *
 * Uso: <a-entity mundo-menu="ativo: true; controlo: comando"></a-entity>
 * Eventos emitidos no document:
 *   'sor-mundo' { tipo: 'zona', zona }      o carro entrou/saiu de uma zona (zona pode ser null)
 *   'sor-mundo' { tipo: 'entrar', zona }    o jogador escolheu a zona
 *   'sor-mundo' { tipo: 'buzina' }
 * Lê 'sor-comando' (telemóvel) e 'sor-pose' (corpo).
 *
 * Tudo é feito com formas simples (three.js), como os veículos da Rua Maluca.
 */
(function () {
  const THREE = AFRAME.THREE;
  const cfg = () => SOR.config.MUNDO;
  const emitir = (detail) => document.dispatchEvent(new CustomEvent('sor-mundo', { detail }));

  /* As zonas ficam ao longo da estrada (eixo x). bloqueada = "em breve". */
  const ZONAS = [
    { id: 'instrucoes', nome: 'INSTRUÇÕES', desc: 'Como se joga', x: -22, cor: '#4cc9f0' },
    { id: 'garagem', nome: 'GARAGEM', desc: 'Dificuldade e modo (de pé ou sentado)', x: -11, cor: '#9aa0a6' },
    { id: 'rua', nome: 'RUA MALUCA', desc: 'Atravessa estradas, comboios e rios', x: 11, cor: '#ffd23f' },
    { id: 'muro', nome: 'MURO MALUCO', desc: 'Imita a pose antes de a parede chegar (joga-se com o corpo)', x: 21, cor: '#ff5a5f' },
    { id: 'chuva', nome: 'CHUVA DE COISAS', desc: 'Apanha moedas e frutas com as mãos e foge das bombas', x: 31, cor: '#8338ec' },
  ];

  /* ---------------- Ajudas de construção ---------------- */
  const mats = {};
  const mat = (cor) => (mats[cor] = mats[cor] || new THREE.MeshToonMaterial({ color: new THREE.Color(cor) }));
  const caixa = new THREE.BoxGeometry(1, 1, 1);
  const esfera = new THREE.SphereGeometry(1, 16, 12);
  const cilindro = new THREE.CylinderGeometry(1, 1, 1, 16);
  const cone = new THREE.ConeGeometry(1, 1, 8);

  function malha(geo, m, x, y, z, sx = 1, sy = 1, sz = 1) {
    const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  }

  function sombra(largura, comprimento) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(largura, comprimento),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
    s.rotation.x = -Math.PI / 2;
    s.position.y = 0.03;
    return s;
  }

  function arvore(x, z, escala = 1) {
    const g = new THREE.Group();
    g.add(malha(cilindro, '#8d5524', 0, 0.35, 0, 0.14, 0.7, 0.14));
    g.add(malha(cone, Math.random() < 0.5 ? '#2a9d55' : '#38b26b', 0, 1.35, 0, 0.75, 1.6, 0.75));
    const s = sombra(1.4, 1.4); s.position.x = -0.2; g.add(s);
    g.position.set(x, 0, z);
    g.scale.setScalar(escala);
    return g;
  }

  /** Placa com texto desenhado num canvas (usa a fonte arcade da v1). */
  function placa(texto, sub, cor) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 200;
    const textura = new THREE.CanvasTexture(canvas);
    const desenhar = () => {
      const c = canvas.getContext('2d');
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, 512, 200);
      c.lineWidth = 14; c.strokeStyle = '#000'; c.strokeRect(7, 7, 498, 186);
      c.fillStyle = cor; c.fillRect(14, 14, 484, 26);
      c.fillStyle = '#000'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let tam = 46;
      do { c.font = `${tam}px Arcade, monospace`; tam -= 2; } while (c.measureText(texto).width > 460);
      c.fillText(texto, 256, sub ? 100 : 115);
      if (sub) { c.font = '26px Arcade, monospace'; c.fillStyle = '#b8343a'; c.fillText(sub, 256, 160); }
      textura.needsUpdate = true;
    };
    desenhar();
    // A fonte pode ainda não estar carregada: volta a desenhar quando estiver
    if (document.fonts) document.fonts.load('40px Arcade').then(desenhar).catch(() => {});
    const g = new THREE.Group();
    g.add(malha(cilindro, '#6b4f2a', -1.1, 0.7, 0, 0.07, 1.4, 0.07));
    g.add(malha(cilindro, '#6b4f2a', 1.1, 0.7, 0, 0.07, 1.4, 0.07));
    const quadro = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.0), new THREE.MeshBasicMaterial({ map: textura }));
    quadro.position.set(0, 1.55, 0.05);
    g.add(quadro);
    g.add(malha(caixa, '#000', 0, 1.55, 0, 2.7, 1.1, 0.06));
    return g;
  }

  /* ---------------- Adereços de cada zona ---------------- */
  const ADERECOS = {
    instrucoes(g) { // livro aberto gigante com um "?"
      g.add(malha(caixa, '#1d3557', -0.75, 0.25, 0, 1.4, 0.18, 1.9));
      g.add(malha(caixa, '#1d3557', 0.75, 0.25, 0, 1.4, 0.18, 1.9));
      const p1 = malha(caixa, '#fffdf0', -0.72, 0.38, 0, 1.3, 0.1, 1.8); p1.rotation.z = 0.12; g.add(p1);
      const p2 = malha(caixa, '#fffdf0', 0.72, 0.38, 0, 1.3, 0.1, 1.8); p2.rotation.z = -0.12; g.add(p2);
      const ponto = malha(esfera, '#4cc9f0', 0, 1.6, 0, 0.35, 0.35, 0.35); ponto.userData.flutuar = true; g.add(ponto);
    },
    garagem(g) { // pequena garagem com telhado e portão
      g.add(malha(caixa, '#e9ecef', 0, 1.0, -0.3, 3.2, 2.0, 2.4));
      const telhado = malha(caixa, '#ff5a5f', 0, 2.15, -0.3, 3.5, 0.3, 2.7); g.add(telhado);
      g.add(malha(caixa, '#6c757d', 0, 0.8, 0.92, 2.0, 1.6, 0.05));
      for (let i = 0; i < 4; i++) g.add(malha(caixa, '#495057', 0, 0.2 + i * 0.4, 0.95, 2.0, 0.05, 0.02));
      g.add(malha(cilindro, '#212529', 1.9, 0.25, 0.8, 0.3, 0.5, 0.3)); // pneu encostado
    },
    rua(g) { // passadeira com dois carrinhos e um semáforo
      g.add(malha(caixa, '#4a4e69', 0, 0.03, 0, 4.0, 0.04, 1.8));
      for (let i = -3; i <= 3; i++) g.add(malha(caixa, '#ffffff', i * 0.5, 0.06, 0, 0.28, 0.02, 1.5));
      const c1 = SOR.veiculos.criar('carro'); c1.scale.setScalar(0.6); c1.position.set(-1.6, 0, -0.45); g.add(c1);
      const c2 = SOR.veiculos.criar('carro'); c2.scale.setScalar(0.6); c2.position.set(1.6, 0, 0.45); c2.rotation.y = Math.PI; g.add(c2);
      g.add(malha(cilindro, '#333', 2.4, 0.9, -0.9, 0.06, 1.8, 0.06));
      g.add(malha(caixa, '#222', 2.4, 1.9, -0.9, 0.3, 0.75, 0.25));
      [['#ff3030', 2.12], ['#ffd23f', 1.9], ['#3ddc84', 1.68]].forEach(([cor, y]) =>
        g.add(malha(esfera, new THREE.MeshBasicMaterial({ color: cor }), 2.4, y, -0.76, 0.08, 0.08, 0.04)));
    },
    muro(g) { // parede de tijolos com um buraco em forma de pessoa
      const tijolo = '#c8553d';
      g.add(malha(caixa, tijolo, -1.25, 1.1, 0, 1.0, 2.2, 0.4));
      g.add(malha(caixa, tijolo, 1.25, 1.1, 0, 1.0, 2.2, 0.4));
      g.add(malha(caixa, tijolo, 0, 2.0, 0, 1.5, 0.4, 0.4));
      g.add(malha(caixa, tijolo, -0.55, 0.9, 0, 0.4, 1.0, 0.4)); // "braços" do buraco
      g.add(malha(caixa, tijolo, 0.55, 0.9, 0, 0.4, 1.0, 0.4));
      for (let y = 0.3; y < 2.2; y += 0.45) g.add(malha(caixa, '#9c3f2b', 0, y, 0.21, 3.5, 0.04, 0.01));
    },
    chuva(g) { // nuvem com coisas a cair
      [[0, 0, 0.8], [0.8, -0.1, 0.65], [-0.8, -0.15, 0.6], [0.3, 0.35, 0.6]].forEach(([x, y, r]) =>
        g.add(malha(esfera, '#ffffff', x, 2.6 + y, 0, r, r * 0.8, r)));
      const cores = ['#ffd23f', '#ff5a5f', '#3ddc84', '#4cc9f0'];
      for (let i = 0; i < 6; i++) {
        const o = malha(esfera, cores[i % 4], -0.9 + i * 0.36, 1.5, (i % 2) * 0.3, 0.12, 0.12, 0.12);
        o.userData.cair = { fase: i * 0.37 };
        g.add(o);
      }
    },
  };

  /* ---------------- O carro do jogador ---------------- */
  function criarCarro() {
    const g = new THREE.Group();
    const corpo = new THREE.Group(); // separado para saltar/inclinar sem mexer na posição
    corpo.add(malha(caixa, '#ff5a5f', 0, 0.42, 0, 1.7, 0.42, 0.95));                // carroçaria
    corpo.add(malha(caixa, '#ffffff', 0, 0.64, 0, 1.72, 0.04, 0.25));               // risca
    corpo.add(malha(caixa, '#bde0fe', 0.25, 0.78, 0, 0.12, 0.3, 0.85));             // para-brisas
    corpo.add(malha(caixa, '#2b2d42', -0.25, 0.7, 0, 0.5, 0.2, 0.75));              // banco
    // O boneco ao volante (cabeça e boné como o avatar)
    corpo.add(malha(esfera, '#ffcf9e', -0.25, 1.08, 0, 0.27, 0.27, 0.27));
    corpo.add(malha(esfera, '#2ec4b6', -0.25, 1.2, 0, 0.29, 0.18, 0.29));
    corpo.add(malha(caixa, '#2ec4b6', -0.02, 1.13, 0, 0.25, 0.05, 0.3));            // pala do boné
    corpo.add(malha(esfera, '#000', -0.03, 1.1, 0.1, 0.035, 0.035, 0.035));
    corpo.add(malha(esfera, '#000', -0.03, 1.1, -0.1, 0.035, 0.035, 0.035));
    const farol = new THREE.MeshBasicMaterial({ color: '#fff6c2' });
    corpo.add(malha(caixa, farol, 0.86, 0.45, 0.3, 0.04, 0.12, 0.2));
    corpo.add(malha(caixa, farol, 0.86, 0.45, -0.3, 0.04, 0.12, 0.2));
    g.add(corpo);
    g.userData.corpo = corpo;
    g.userData.rodas = [];
    for (const [x, z] of [[0.55, 0.5], [0.55, -0.5], [-0.55, 0.5], [-0.55, -0.5]]) {
      const r = malha(cilindro, '#222', x, 0.22, z, 0.22, 0.16, 0.22);
      r.rotation.x = Math.PI / 2;
      g.add(r);
      g.userData.rodas.push(r);
    }
    const s = sombra(2.0, 1.2); s.position.x = -0.1; g.add(s);
    return g;
  }

  /* ======================= Componente ======================= */
  AFRAME.registerComponent('mundo-menu', {
    schema: {
      ativo: { type: 'boolean', default: false },
      controlo: { type: 'string', default: 'gestos', oneOf: ['gestos', 'comando'] },
    },

    init() {
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.grupo.visible = false;
      this.el.object3D.add(this.grupo);
      this.construir();

      // Estado do carro (mantém-se entre visitas ao mapa)
      this.pos = new THREE.Vector3(0, 0, 0);
      this.direcao = 0;      // ângulo (rad); 0 = virado para +x
      this.vel = 0;          // m/s (sempre ≥ 0: o carro anda para onde está virado)
      this.zona = null;
      this.zonaBloqueada = null; // zona onde acabou de estar: só conta depois de sair dela
      this.paradoDesde = null;
      this.saltoAte = 0;

      this.entrada = { x: 0, y: 0, gestoDir: false, gestoEsq: false };
      this.aoComando = (e) => this.receberComando(e.detail);
      this.aoPose = (e) => this.receberPose(e.detail);
      document.addEventListener('sor-comando', this.aoComando);
      document.addEventListener('sor-pose', this.aoPose);
    },

    remove() {
      document.removeEventListener('sor-comando', this.aoComando);
      document.removeEventListener('sor-pose', this.aoPose);
    },

    update(antigo) {
      if (this.data.ativo && !antigo.ativo) this.mostrar();
      if (!this.data.ativo && antigo.ativo) this.esconder();
    },

    /* ---------------- Construção da ilha ---------------- */
    construir() {
      const g = this.grupo;
      // Mar, areia e relva
      const mar = malha(new THREE.PlaneGeometry(400, 400), '#5ec2f0', 0, -0.35, 0);
      mar.rotation.x = -Math.PI / 2;
      g.add(mar);
      g.add(malha(caixa, '#ffe8a3', 2.5, -0.2, 0, 76, 0.3, 27));
      g.add(malha(caixa, '#7bd389', 2.5, -0.15, 0, 74, 0.3, 25));
      // Estrada principal com risca tracejada
      g.add(malha(caixa, '#4a4e69', 2.5, 0.01, 0, 72, 0.02, 3.2));
      for (let x = -32; x <= 37; x += 2) g.add(malha(caixa, '#ffffff', x, 0.025, 0, 1.0, 0.01, 0.12));
      g.add(malha(caixa, '#ffffff', 2.5, 0.025, 1.5, 72, 0.01, 0.08));
      g.add(malha(caixa, '#ffffff', 2.5, 0.025, -1.5, 72, 0.01, 0.08));

      // Paragens: círculo colorido na estrada + placa + adereço atrás
      this.zonas = ZONAS.map((z) => {
        const zg = new THREE.Group();
        zg.position.set(z.x, 0, 0);
        const disco = malha(cilindro, z.cor, 0, 0.03, 0, cfg().RAIO_ZONA * 0.75, 0.02, cfg().RAIO_ZONA * 0.75);
        zg.add(disco);
        const anel = new THREE.Mesh(new THREE.RingGeometry(cfg().RAIO_ZONA * 0.75, cfg().RAIO_ZONA * 0.88, 32),
          new THREE.MeshBasicMaterial({ color: '#ffffff' }));
        anel.rotation.x = -Math.PI / 2; anel.position.y = 0.05;
        zg.add(anel);
        const p = placa(z.nome, z.bloqueada ? 'EM BREVE' : null, z.cor);
        p.position.set(0, 0, -2.4);
        zg.add(p);
        const ad = new THREE.Group();
        ad.position.set(0, 0, -5.2);
        ADERECOS[z.id](ad);
        zg.add(ad);
        g.add(zg);
        return { ...z, grupo: zg, anel, aderecos: ad };
      });

      // Ponto de partida
      g.add(malha(caixa, '#ffffff', 0, 0.03, 0, 0.12, 0.01, 3.0));

      // Árvores e flores (longe da estrada e das zonas)
      const livre = (x) => ZONAS.every((z) => Math.abs(z.x - x) > 3.2);
      for (let x = -32; x <= 37; x += 2.6) {
        if (Math.random() < 0.75) g.add(arvore(x + Math.random(), 5 + Math.random() * 5, 0.8 + Math.random() * 0.5));
        if (livre(x) && Math.random() < 0.6) g.add(arvore(x + Math.random(), -4.5 - Math.random() * 6, 0.8 + Math.random() * 0.5));
      }
      const flores = ['#ff5a5f', '#ffd23f', '#ffffff', '#c77dff'];
      for (let i = 0; i < 70; i++) {
        const x = -33 + Math.random() * 71, z = (Math.random() < 0.5 ? 1 : -1) * (2.4 + Math.random() * 9);
        g.add(malha(esfera, flores[i % 4], x, 0.06, z, 0.09, 0.09, 0.09));
      }

      this.carro = criarCarro();
      g.add(this.carro);
    },

    /* ---------------- Mostrar / esconder ---------------- */
    mostrar() {
      const C = cfg();
      const cam = this.camaraEl;
      this.vistaOriginal = {
        posicao: cam.object3D.position.clone(),
        rotacao: cam.object3D.quaternion.clone(),
        fov: cam.getAttribute('camera').fov,
        fog: { ...this.el.sceneEl.getAttribute('fog') },
      };
      cam.setAttribute('camera', 'fov', C.CAMARA_FOV);
      this.el.sceneEl.setAttribute('fog', { near: C.NEVOEIRO.perto, far: C.NEVOEIRO.longe });
      this.grupo.visible = true;
      this.ligarSonsParagens(true);
      this.vel = 0;
      this.entrada.x = this.entrada.y = 0;
      this.zonaBloqueada = this.zonaEm(this.pos); // não entra logo na zona de onde veio
      this.paradoDesde = null;
      this.foco = null;
      this.posicionarCamara(1000);
      this.atualizarZona(true);
    },

    esconder() {
      this.grupo.visible = false;
      this.ligarSonsParagens(false);
      const v = this.vistaOriginal;
      if (v) {
        this.camaraEl.object3D.position.copy(v.posicao);
        this.camaraEl.object3D.quaternion.copy(v.rotacao);
        this.camaraEl.setAttribute('camera', 'fov', v.fov);
        this.el.sceneEl.setAttribute('fog', v.fog);
      }
    },

    /**
     * Som posicional das paragens (som-3d.js): cada paragem tem um som em ciclo, posto
     * atrás da placa. Como o "ouvinte" anda com a câmara, ao conduzir ouve-se mais a
     * paragem de que o carro se aproxima, e do lado em que ela está.
     */
    ligarSonsParagens(ligar) {
      if (!SOR.som3d) return;
      if (ligar && !this.sonsParagens) {
        const mapa = SOR.config.SOM.POSICIONAL.MAPA;
        this.sonsParagens = this.zonas.filter((z) => mapa[z.id])
          .map((z) => SOR.som3d.criar(mapa[z.id], { pai: this.el, posicao: [z.x, 1.2, -4.5] }));
      }
      for (const el of this.sonsParagens || []) {
        if (ligar) SOR.som3d.tocar(el); else SOR.som3d.parar(el);
      }
    },

    /* ---------------- Entradas ---------------- */
    receberComando(m) {
      if (!this.data.ativo || this.data.controlo !== 'comando') return;
      if (m.tipo === 'comando') { this.entrada.x = m.x; this.entrada.y = m.y; }
      if (m.tipo === 'botao' && m.botao === 'a') this.entrar();
      if (m.tipo === 'botao' && m.botao === 'b') this.buzinar();
    },

    receberPose({ analise }) {
      if (!this.data.ativo || this.data.controlo !== 'gestos') return;
      this.entrada.gestoDir = SOR.poses.verificarPose(analise, 'bracoDirLado');
      this.entrada.gestoEsq = SOR.poses.verificarPose(analise, 'bracoEsqLado');
    },

    /** Teclado (para testar no PC): setas conduzem, Enter entra, Espaço buzina. */
    teclado(teclas) { this.teclas = teclas; },

    entrar() {
      if (!this.zona) return;
      if (this.zona.bloqueada) {
        document.dispatchEvent(new CustomEvent('sor-flash', { detail: { texto: 'EM BREVE!' } }));
        this.saltoAte = performance.now() + 300;
        return;
      }
      emitir({ tipo: 'entrar', zona: this.zona });
    },

    buzinar() {
      this.saltoAte = performance.now() + 300;
      document.dispatchEvent(new CustomEvent('sor-flash', { detail: { texto: 'BIP BIP!' } }));
      emitir({ tipo: 'buzina' });
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!this.data.ativo || !dt) return;
      dt = Math.min(dt, 100);
      const s = dt / 1000;
      const C = cfg();
      const agora = performance.now();
      const t = this.teclas || {};

      let velAlvo = 0;
      if (this.data.controlo === 'comando') {
        // Joystick (ou setas): direção no chão; cima = para longe da câmara (−z)
        let jx = this.entrada.x, jy = this.entrada.y;
        if (t.ArrowLeft) jx = -1; if (t.ArrowRight) jx = 1;
        if (t.ArrowUp) jy = 1; if (t.ArrowDown) jy = -1;
        const forca = Math.min(1, Math.hypot(jx, jy));
        if (forca > 0.15) {
          const alvo = Math.atan2(jy, jx);
          let d = alvo - this.direcao;
          d = Math.atan2(Math.sin(d), Math.cos(d)); // caminho mais curto
          this.direcao += SOR.utils.limitar(d, -C.VIRAGEM * s, C.VIRAGEM * s);
          // Só acelera a fundo quando já está quase virado para onde se quer ir
          velAlvo = forca * C.VEL_MAX * Math.max(0.25, Math.cos(d));
        }
      } else {
        // Gestos: braço direito → direita (+x), esquerdo → esquerda; só pela estrada
        const dir = (this.entrada.gestoDir || t.ArrowRight ? 1 : 0) - (this.entrada.gestoEsq || t.ArrowLeft ? 1 : 0);
        if (dir !== 0) {
          const alvo = dir > 0 ? 0 : Math.PI;
          let d = Math.atan2(Math.sin(alvo - this.direcao), Math.cos(alvo - this.direcao));
          this.direcao += SOR.utils.limitar(d, -C.VIRAGEM * s, C.VIRAGEM * s);
          velAlvo = C.VEL_GESTOS * Math.max(0.2, Math.cos(d));
        }
        this.pos.z += (0 - this.pos.z) * SOR.utils.fatorSuavizacao(dt, 200); // volta ao meio da estrada
      }

      // Acelerar / travar suavemente
      const dv = velAlvo - this.vel;
      this.vel += SOR.utils.limitar(dv, -C.ACELERACAO * s, C.ACELERACAO * s);
      this.pos.x += Math.cos(this.direcao) * this.vel * s;
      this.pos.z -= Math.sin(this.direcao) * this.vel * s;
      this.pos.x = SOR.utils.limitar(this.pos.x, C.LIMITES.x[0], C.LIMITES.x[1]);
      this.pos.z = SOR.utils.limitar(this.pos.z, C.LIMITES.z[0], C.LIMITES.z[1]);
      if (this.pos.x === C.LIMITES.x[0] || this.pos.x === C.LIMITES.x[1]) this.vel *= 0.5;

      // Carro: posição, direção, rodas a girar, pequeno salto (buzina) e balanço ao virar
      this.carro.position.copy(this.pos);
      this.carro.rotation.y = this.direcao;
      for (const r of this.carro.userData.rodas) r.rotation.y -= this.vel * s / 0.22;
      const salto = agora < this.saltoAte ? Math.sin((1 - (this.saltoAte - agora) / 300) * Math.PI) * 0.35 : 0;
      this.carro.userData.corpo.position.y = salto + Math.abs(Math.sin(tempo / 90)) * 0.02 * Math.min(1, this.vel);

      this.atualizarZona(false);
      this.animarAderecos(tempo);
      this.posicionarCamara(dt);
    },

    zonaEm(p) {
      let melhor = null;
      for (const z of this.zonas) {
        const d = Math.hypot(p.x - z.x, p.z);
        if (d < cfg().RAIO_ZONA && (!melhor || d < melhor.d)) melhor = { z, d };
      }
      return melhor ? melhor.z : null;
    },

    /** Deteta a entrada/saída de zonas e, nos gestos, conta o tempo parado. */
    atualizarZona(forcar) {
      const z = this.zonaEm(this.pos);
      if (z !== this.zona || forcar) {
        this.zona = z;
        this.paradoDesde = null;
        if (this.zonaBloqueada && z !== this.zonaBloqueada) this.zonaBloqueada = null;
        emitir({ tipo: 'zona', zona: z });
        this.mostrarPlaca();
      }
      // Anel da zona a "pulsar" quando o carro está lá
      for (const zz of this.zonas) {
        const k = zz === z ? 1 + Math.sin(performance.now() / 150) * 0.06 : 1;
        zz.anel.scale.set(k, k, 1);
      }
      if (this.data.controlo !== 'gestos' || !z || z.bloqueada || z === this.zonaBloqueada) { this.progresso(0); return; }
      const agora = performance.now();
      if (this.vel < 0.25) {
        if (this.paradoDesde === null) this.paradoDesde = agora;
        const p = Math.min(1, (agora - this.paradoDesde) / cfg().TEMPO_PARADO_MS);
        this.progresso(p);
        if (p >= 1) { this.paradoDesde = null; this.zonaBloqueada = z; this.entrar(); }
      } else {
        this.paradoDesde = null;
        this.progresso(0);
      }
    },

    /* ---------------- Placa HTML (nome da zona e o que fazer) ---------------- */
    mostrarPlaca() {
      const el = document.getElementById('placa-mapa');
      if (!el) return;
      const z = this.zona;
      el.classList.toggle('escondido', !z);
      if (!z) return;
      el.style.setProperty('--cor-zona', z.cor);
      document.getElementById('placa-nome').textContent = z.nome;
      document.getElementById('placa-desc').textContent = z.bloqueada ? 'Em breve!' : z.desc;
      document.getElementById('placa-acao').textContent = z.bloqueada ? ''
        : this.data.controlo === 'comando' ? 'Carrega em ENTRAR no telemóvel'
        : z === this.zonaBloqueada ? 'Anda um pouco e volta para entrar outra vez'
        : 'Fica parado aqui para entrar';
    },

    progresso(p) {
      const el = document.getElementById('placa-progresso');
      if (el) el.style.width = `${Math.round(p * 100)}%`;
    },

    animarAderecos(tempo) {
      for (const z of this.zonas) {
        z.aderecos.traverse((o) => {
          if (o.userData.flutuar) o.position.y = 1.6 + Math.sin(tempo / 400) * 0.15;
          if (o.userData.cair) o.position.y = 2.2 - (((tempo / 1000) + o.userData.cair.fase) % 1) * 2.1;
        });
      }
    },

    posicionarCamara(dt) {
      const cam = this.camaraEl.object3D;
      const C = cfg();
      const focoAlvo = new THREE.Vector3(this.pos.x, 0, this.pos.z - 1.5);
      const posAlvo = focoAlvo.clone().add(new THREE.Vector3(...C.CAMARA_DESLOCAMENTO));
      if (!this.foco) { this.foco = focoAlvo.clone(); cam.position.copy(posAlvo); }
      const k = SOR.utils.fatorSuavizacao(dt, 180);
      this.foco.lerp(focoAlvo, k);
      cam.position.lerp(posAlvo, k);
      // (o mesmo truque da Rua Maluca: a câmara olha para −z)
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(this.foco));
    },
  });

  SOR.mundo = { ZONAS };
})();
