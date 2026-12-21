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
 * Cenário (mundo-cenario.js): terreno até ao horizonte (colinas, montanhas, lago,
 * floresta ao longe), vários tipos de árvores e arbustos (com colisão), marcas dos
 * pneus na estrada e mini-mapa. O carro deita fumo pelo escape.
 * A câmara vai mais baixa, para se ver o céu e o horizonte.
 *
 * Tudo é feito com formas simples (three.js), como os veículos da Rua Maluca.
 */
(function () {
  const THREE = AFRAME.THREE;
  const cfg = () => SOR.config.MUNDO;
  const emitir = (detail) => document.dispatchEvent(new CustomEvent('sor-mundo', { detail }));

  /* As zonas ficam ao longo da estrada (eixo x). bloqueada = "em breve". */
  const ZONAS = [
    { id: 'instrucoes', nome: 'INSTRUÇÕES', emoji: '📖', desc: 'Como se joga', x: -22, cor: '#4cc9f0' },
    { id: 'garagem', nome: 'GARAGEM', emoji: '🔧', desc: 'Dificuldade e modo (de pé ou sentado)', x: -11, cor: '#9aa0a6' },
    { id: 'rua', nome: 'RUA MALUCA', emoji: '🚦', desc: 'Atravessa estradas, comboios e rios', x: 11, cor: '#ffd23f' },
    { id: 'muro', nome: 'MURO MALUCO', emoji: '🧱', desc: 'Imita a pose antes de a parede chegar (joga-se com o corpo)', x: 21, cor: '#ff5a5f' },
    { id: 'chuva', nome: 'CHUVA DE COISAS', emoji: '🌧️', desc: 'Apanha moedas e frutas com as mãos e foge das bombas', x: 31, cor: '#8338ec' },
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
    SOR.fundir(g, { volume: false }); // (o quadro com o texto fica à parte)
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
    const farolim = new THREE.MeshBasicMaterial({ color: '#ff3030' });
    corpo.add(malha(caixa, farolim, -0.86, 0.48, 0.3, 0.04, 0.1, 0.18));
    corpo.add(malha(caixa, farolim, -0.86, 0.48, -0.3, 0.04, 0.1, 0.18));
    const tubo = malha(cilindro, '#6c757d', -0.9, 0.28, -0.3, 0.06, 0.22, 0.06); // tubo de escape
    tubo.rotation.z = Math.PI / 2;
    corpo.add(tubo);
    SOR.fundir(corpo, { volume: false });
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
      this.vel = 0;          // m/s no sentido para onde está virado (negativa só ao ressaltar num choque)
      this.zona = null;
      this.zonaBloqueada = null; // zona onde acabou de estar: só conta depois de sair dela
      this.paradoDesde = null;
      this.saltoAte = 0;
      this.ultimoChoque = 0;
      this.arranqueAte = 0;   // fumo mais escuro logo a seguir a arrancar
      this.viragem = 0;       // rad/s (marcas mais fortes nas curvas)
      this.aceleracao = 0;    // m/s² (marcas mais fortes a arrancar/travar)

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
      const C = cfg();
      const [xMin, xMax] = C.LIMITES.x;
      const meioX = (xMin + xMax) / 2;
      // Obstáculos para o carro: círculos { x, z, r } (árvores, arbustos, adereços)
      this.obstaculos = [];

      // Terreno até ao horizonte: relva, colinas, montanhas, lago e floresta ao longe
      this.terreno = SOR.cenario.terreno(C.LIMITES);
      g.add(this.terreno);
      // Céu do mapa (degradê, nuvens e sol desenhado; não muda a luz)
      this.ceu = SOR.cenario.ceu({ horizonte: C.NEVOEIRO.cor });
      g.add(this.ceu.grupo);
      // O que está parado vai para blocos de BLOCO × BLOCO metros, cada um fundido numa só
      // malha no fim: poucos desenhos, e os blocos fora do ecrã nem são desenhados.
      const BLOCO = 14, blocos = new Map();
      const parado = (o, x, z = 0) => {
        const k = `${Math.floor(x / BLOCO)},${Math.floor(z / BLOCO + 0.5)}`;
        if (!blocos.has(k)) blocos.set(k, new THREE.Group());
        blocos.get(k).add(o);
      };
      // Estrada principal (continua para lá da área de jogo) com risca tracejada
      g.add(malha(caixa, '#4a4e69', meioX, 0.01, 0, 260, 0.02, 3.2));
      for (let x = meioX - 128; x <= meioX + 128; x += 2) parado(malha(caixa, '#ffffff', x, 0.025, 0, 1.0, 0.01, 0.12), x);
      g.add(malha(caixa, '#ffffff', meioX, 0.025, 1.5, 260, 0.01, 0.08));
      g.add(malha(caixa, '#ffffff', meioX, 0.025, -1.5, 260, 0.01, 0.08));
      // Marcas dos pneus (canvas transparente por cima da estrada)
      this.marcas = new SOR.cenario.Marcas(xMin - 4, xMax + 4, -1.6, 1.6, 20);
      g.add(this.marcas.malha);
      // Marcas na relva: relva pisada (verde-acastanhado), abaixo da estrada e apagam-se mais devagar
      const [zMinM, zMaxM] = C.LIMITES.z;
      this.marcasRelva = new SOR.cenario.Marcas(xMin - 3, xMax + 3, zMinM - 3, zMaxM + 3, 12,
        { altura: 0.008, cor: '74,92,38', apagar: 0.02 });
      g.add(this.marcasRelva.malha);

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
        // funde o que está parado; o que flutua ou cai continua à parte
        const animados = ad.children.filter((o) => o.userData.flutuar || o.userData.cair);
        ad.remove(...animados);
        SOR.fundir(ad, { volume: false });
        if (animados.length) ad.add(...animados);
        zg.add(ad);
        this.obstaculos.push({ x: z.x, z: -5.2, r: 1.9, cor: z.cor }); // o carro não atravessa o adereço
        g.add(zg);
        return { ...z, grupo: zg, anel, animados };
      });

      // Ponto de partida
      g.add(malha(caixa, '#ffffff', 0, 0.03, 0, 0.12, 0.01, 3.0));

      // Árvores e arbustos variados (com colisão), longe da estrada e das paragens
      const [zMin, zMax] = C.LIMITES.z;
      const livre = (x, z, r) =>
        Math.abs(z) > 3 &&                                                           // fora da estrada
        ZONAS.every((zz) => !(Math.abs(zz.x - x) < 5 && z < -1 && z > -8.5)) &&      // não tapa placas/adereços
        this.obstaculos.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 1.2);
      let tentativas = 0, plantas = 0;
      while (plantas < C.PLANTAS && tentativas++ < 1500) {
        const x = xMin - 2 + Math.random() * (xMax - xMin + 4);
        const z = zMin - 2 + Math.random() * (zMax - zMin + 4);
        // a sul da estrada (entre a câmara e o carro) só plantas baixas, para não tapar o carro
        const p = SOR.cenario.plantaAleatoria(z > 0 && z < 13);
        const escala = (p.pequena ? 1.1 : 1.35) * (0.8 + Math.random() * 0.4);
        if (!livre(x, z, p.r * escala)) continue;
        p.g.position.set(x, 0, z);
        p.g.scale.setScalar(escala);
        parado(p.g, x, z);
        this.obstaculos.push({ x, z, r: p.r * escala, cor: p.pequena ? '#3f8f4f' : '#1f6b40' });
        plantas++;
      }
      const flores = ['#ff5a5f', '#ffd23f', '#ffffff', '#c77dff'];
      for (let i = 0; i < 110; i++) {
        const x = xMin + Math.random() * (xMax - xMin), z = (Math.random() < 0.5 ? 1 : -1) * (2.4 + Math.random() * (zMax - 2));
        parado(malha(esfera, flores[i % 4], x, 0.06, z, 0.09, 0.09, 0.09), x, z);
      }
      for (const b of blocos.values()) g.add(SOR.fundir(b, { volume: false }));

      this.carro = criarCarro();
      g.add(this.carro);
      this.criarFumo();
    },

    /* ---------------- Fumo do escape ----------------
     * Um "monte" de bolinhas reaproveitadas: cada uma nasce no tubo de escape,
     * sobe, cresce e desaparece. Sai mais fumo quanto mais depressa o carro vai
     * (e de vez em quando com o carro parado, como um motor ao ralenti). */
    criarFumo() {
      const geo = new THREE.SphereGeometry(1, 10, 8);
      this.fumo = [];
      for (let i = 0; i < 40; i++) {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#e9ecef', transparent: true, opacity: 0, depthWrite: false }));
        m.visible = false;
        m.userData = { vida: 0, duracao: 1, vel: new THREE.Vector3() };
        this.grupo.add(m);
        this.fumo.push(m);
      }
      this.proximoFumo = 0;
    },

    soltarFumo(agora) {
      const p = this.fumo.find((m) => !m.visible);
      if (!p) return;
      // Posição do tubo de escape (atrás, à direita) em coordenadas do mundo
      const tubo = this.carro.localToWorld(new THREE.Vector3(-0.98, 0.28, -0.3));
      this.grupo.worldToLocal(tubo);
      p.position.copy(tubo);
      const tras = new THREE.Vector3(-Math.cos(this.direcao), 0, Math.sin(this.direcao));
      p.userData.vel.copy(tras.multiplyScalar(0.8 + this.vel * 0.15))
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.7 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4));
      p.userData.vida = 0;
      p.userData.duracao = 700 + Math.random() * 500;
      p.userData.escuro = this.vel > cfg().VEL_MAX * 0.7 || agora < this.arranqueAte;
      p.material.color.set(p.userData.escuro ? '#9aa0a6' : '#e9ecef');
      p.visible = true;
    },

    animarFumo(dt, agora) {
      const s = dt / 1000;
      // Ritmo: ao ralenti uma baforada a cada ~0,5 s; a andar, até 25 por segundo
      const rapidez = Math.abs(this.vel);
      const intervalo = rapidez > 0.3 ? Math.max(40, 160 - rapidez * 18) : 480;
      if (agora >= this.proximoFumo) { this.soltarFumo(agora); this.proximoFumo = agora + intervalo; }
      for (const p of this.fumo) {
        if (!p.visible) continue;
        const u = p.userData;
        u.vida += dt;
        const k = u.vida / u.duracao;
        if (k >= 1) { p.visible = false; continue; }
        p.position.addScaledVector(u.vel, s);
        u.vel.multiplyScalar(1 - 1.5 * s); // abranda no ar
        p.scale.setScalar(0.12 + k * 0.5);
        p.material.opacity = (u.escuro ? 0.75 : 0.6) * (1 - k);
      }
    },

    /** Distância (até à superfície) de um ponto a um obstáculo: círculo {r} ou caixa {hx, hz}. */
    distanciaA(o, x, z) {
      if (o.r !== undefined) return Math.hypot(x - o.x, z - o.z) - o.r;
      const dx = Math.max(Math.abs(x - o.x) - o.hx, 0), dz = Math.max(Math.abs(z - o.z) - o.hz, 0);
      return Math.hypot(dx, dz);
    },

    /**
     * Colisões melhores: o carro é visto como DOIS círculos (frente e trás), por isso
     * bate com a frente, com a traseira ou de lado, como um carro comprido.
     * Para cada contacto, o carro é empurrado para fora; depois a velocidade perde a
     * parte que "entra" no obstáculo e ressalta um pouco (coeficiente RESSALTO):
     * se bater de raspão desliza ao longo dele, se bater de frente recua.
     */
    colidir() {
      const RAIO = 0.55, AFASTAMENTO = 0.5, RESSALTO = 0.35;
      const fx = Math.cos(this.direcao), fz = -Math.sin(this.direcao);
      const normal = new THREE.Vector2();
      let bateu = false;
      for (let iter = 0; iter < 2; iter++) {
        for (const lado of [AFASTAMENTO, -AFASTAMENTO]) {
          for (const o of this.obstaculos) {
            const cx = this.pos.x + fx * lado, cz = this.pos.z + fz * lado;
            // ponto do obstáculo mais perto do círculo do carro
            let qx, qz, raioO = 0;
            if (o.r !== undefined) { qx = o.x; qz = o.z; raioO = o.r; } else {
              qx = SOR.utils.limitar(cx, o.x - o.hx, o.x + o.hx);
              qz = SOR.utils.limitar(cz, o.z - o.hz, o.z + o.hz);
            }
            let dx = cx - qx, dz = cz - qz;
            let d = Math.hypot(dx, dz);
            const pen = raioO + RAIO - d;
            if (pen <= 0) continue;
            if (d < 1e-4) { dx = this.pos.x - o.x; dz = this.pos.z - o.z; d = Math.hypot(dx, dz) || 1; }
            this.pos.x += (dx / d) * pen;
            this.pos.z += (dz / d) * pen;
            normal.x += dx / d; normal.y += dz / d;
            bateu = true;
          }
        }
      }
      if (!bateu) return;
      normal.normalize();
      // Velocidade do carro no chão → tira a parte que vai contra o obstáculo
      let vx = fx * this.vel, vz = fz * this.vel;
      const vn = vx * normal.x + vz * normal.y;
      if (vn < 0) {
        vx -= (1 + RESSALTO) * vn * normal.x;
        vz -= (1 + RESSALTO) * vn * normal.y;
        this.vel = vx * fx + vz * fz; // pode ficar negativa: o carro recua um bocadinho
        const agora = performance.now();
        if (-vn > 2.2 && agora > this.ultimoChoque + 600) {
          this.ultimoChoque = agora;
          this.saltoAte = agora + 250;
          if (SOR.audio) SOR.audio.tocar('pow');
          document.dispatchEvent(new CustomEvent('sor-flash', { detail: { texto: 'TOINC!' } }));
          emitir({ tipo: 'choque' });
        }
      }
    },

    /* ---------------- Marcas dos pneus na estrada ---------------- */
    animarMarcas(agora) {
      const c = Math.cos(this.direcao), sn = Math.sin(this.direcao);
      const rodas = [[-0.55, 0.42], [-0.55, -0.42], [0.55, 0.42], [0.55, -0.42]].map(([lx, lz]) =>
        [this.pos.x + lx * c + lz * sn, this.pos.z - lx * sn + lz * c]);
      const rapidez = Math.abs(this.vel);
      // marcas mais fortes ao arrancar/travar a fundo e nas curvas apertadas
      const forca = Math.min(0.7, 0.32 + Math.abs(this.aceleracao || 0) * 0.03 + Math.abs(this.viragem || 0) * 0.05 * rapidez / 4);
      if (this.rodasAntes && rapidez > 0.2) {
        rodas.forEach(([x, z], i) => {
          const [xa, za] = this.rodasAntes[i];
          if (Math.hypot(x - xa, z - za) >= 1.5) return;
          const f = i < 2 ? forca : forca * 0.6;
          // na estrada: borracha escura; fora dela: relva pisada (um pouco mais larga)
          if (Math.abs(z) < 1.6 && Math.abs(za) < 1.6) this.marcas.marca(xa, za, x, z, 0.2, f);
          else this.marcasRelva.marca(xa, za, x, z, 0.26, Math.min(0.6, f + 0.1));
        });
      }
      this.rodasAntes = rodas;
      this.marcas.atualizar(agora);
      this.marcasRelva.atualizar(agora);
    },

    /* ---------------- Mini-mapa ---------------- */
    desenharMinimapa(tempo) {
      if (tempo - (this.ultimoMinimapa || 0) < 66) return; // ~15× por segundo chega
      this.ultimoMinimapa = tempo;
      const cv = document.getElementById('minimapa');
      if (!cv) return;
      SOR.cenario.desenharMinimapa(cv, {
        limites: cfg().LIMITES, zonas: this.zonas, obstaculos: this.obstaculos,
        lago: this.terreno.userData.lago, zonaAtual: this.zona, tempo,
        carro: { x: this.pos.x, z: this.pos.z, direcao: this.direcao },
      });
      const leg = document.getElementById('minimapa-legenda');
      if (leg) leg.textContent = this.zona ? `📍 ${this.zona.nome}` : '📍 A conduzir…';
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
      // near maior = mais precisão de profundidade (sem "tremer" entre estrada, riscas e marcas)
      this.vistaOriginal.near = cam.getAttribute('camera').near;
      this.vistaOriginal.far = cam.getAttribute('camera').far;
      cam.setAttribute('camera', { near: 0.3, far: 700 });
      this.el.sceneEl.setAttribute('fog', { near: C.NEVOEIRO.perto, far: C.NEVOEIRO.longe, color: C.NEVOEIRO.cor });
      this.grupo.visible = true;
      this.ligarSonsParagens(true);
      this.vel = 0;
      this.entrada.x = this.entrada.y = 0;
      this.zonaBloqueada = this.zonaEm(this.pos); // não entra logo na zona de onde veio
      this.paradoDesde = null;
      this.rodasAntes = null;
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
        this.camaraEl.setAttribute('camera', { fov: v.fov, near: v.near, far: v.far });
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

      // Acelerar / travar suavemente (ao arrancar sai uma baforada mais escura)
      if (Math.abs(this.vel) < 0.3 && velAlvo > 1) this.arranqueAte = agora + 350;
      const direcaoAntes = this.direcao, velAntes = this.vel;
      const dv = velAlvo - this.vel;
      this.vel += SOR.utils.limitar(dv, -C.ACELERACAO * s, C.ACELERACAO * s);
      this.pos.x += Math.cos(this.direcao) * this.vel * s;
      this.pos.z -= Math.sin(this.direcao) * this.vel * s;
      this.pos.x = SOR.utils.limitar(this.pos.x, C.LIMITES.x[0], C.LIMITES.x[1]);
      this.pos.z = SOR.utils.limitar(this.pos.z, C.LIMITES.z[0], C.LIMITES.z[1]);
      if (this.pos.x === C.LIMITES.x[0] || this.pos.x === C.LIMITES.x[1]) this.vel *= 0.5;

      // Carro: posição, direção, rodas a girar, pequeno salto (buzina) e balanço ao virar
      this.colidir();
      let dDir = this.direcao - direcaoAntes;
      dDir = Math.atan2(Math.sin(dDir), Math.cos(dDir));
      this.viragem += (dDir / s - this.viragem) * 0.3;
      this.aceleracao += ((this.vel - velAntes) / s - this.aceleracao) * 0.3;
      this.carro.position.copy(this.pos);
      this.carro.rotation.y = this.direcao;
      for (const r of this.carro.userData.rodas) r.rotation.y -= this.vel * s / 0.22;
      const salto = agora < this.saltoAte ? Math.sin((1 - (this.saltoAte - agora) / 300) * Math.PI) * 0.35 : 0;
      this.carro.userData.corpo.position.y = salto + Math.abs(Math.sin(tempo / 90)) * 0.02 * Math.min(1, Math.abs(this.vel));

      this.atualizarZona(false);
      this.animarAderecos(tempo);
      this.posicionarCamara(dt);
      this.animarFumo(dt, agora);
      this.animarMarcas(agora);
      if (this.terreno.userData.animar) this.terreno.userData.animar(tempo); // água do lago
      this.ceu.animar(dt, this.camaraEl.object3D.position);
      this.desenharMinimapa(tempo);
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
      if (Math.abs(this.vel) < 0.25) {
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
        z.animados.forEach((o) => {
          if (o.userData.flutuar) o.position.y = 1.6 + Math.sin(tempo / 400) * 0.15;
          if (o.userData.cair) o.position.y = 2.2 - (((tempo / 1000) + o.userData.cair.fase) % 1) * 2.1;
        });
      }
    },

    posicionarCamara(dt) {
      const cam = this.camaraEl.object3D;
      const C = cfg();
      // Olha bem para lá do carro: com a câmara mais baixa vê-se o horizonte e o céu
      const focoAlvo = new THREE.Vector3(this.pos.x, 0, this.pos.z - C.CAMARA_FOCO_FRENTE);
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
