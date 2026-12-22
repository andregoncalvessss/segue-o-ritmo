/*
 * estrada.js — Mini jogo 1: "RUA MALUCA".
 * Género "atravessar a estrada", com nome, personagem e arte originais.
 *
 * Uso:  <a-entity jogo-estrada="ativo: true; dificuldade: media; modo: pe"></a-entity>
 *       (o boneco é o elemento #avatar; a câmara é #camara)
 *
 * Regras:
 *  - Cada gesto (joelho levantado, ou braço no modo sentado) avança UMA faixa.
 *  - Passar o corpo para a esquerda/direita escolhe uma de 3 colunas.
 *  - Faixas: relva (segura), estrada (veículos), linha de comboio (sinal pisca
 *    e passa um comboio muito rápido) e rio (só se pisa nos nenúfares).
 *  - Veículo ou comboio → perde uma vida (3 no total).
 *  - Cair à água → perde uma vida e volta à última margem segura.
 *  - Pontos = faixas avançadas, níveis passados e moedas. A velocidade sobe com as faixas.
 *  - Sem jogador na câmara → pausa automática (justo para o jogador).
 *  - Fim do jogo → botões "Jogar outra vez" e "Menu" (main.js), ou tecla R.
 *
 * Comunicação com o HUD (main.js) por eventos no document:
 *   'sor-hud'   { jogo, estado, faixas, moedas, pontos, vidas, mensagem, dica }
 *   'sor-flash' { tipo, texto, … } (mensagem grande: ver mensagens.js)
 *
 * Os veículos e faixas são criados diretamente em three.js (e não com
 * <a-entity>), porque há dezenas a aparecer/desaparecer: é mais leve.
 * Os modelos dos veículos (e quais andam em cada tema) estão em veiculos.js.
 */
(function () {
  const THREE = AFRAME.THREE;
  const cfg = () => SOR.config.ESTRADA;
  const aleatorio = (min, max) => min + Math.random() * (max - min);

  /* --------- Geometrias e materiais partilhados (criados uma vez) --------- */
  let REC = null;
  function recursos() {
    if (REC) return REC;
    const mat = (c) => new THREE.MeshToonMaterial({ color: new THREE.Color(c) });
    REC = {
      plano: new THREE.PlaneGeometry(1, 1),
      caixa: new THREE.BoxGeometry(1, 1, 1),
      cil: new THREE.CylinderGeometry(1, 1, 1, 8),
      m: {
        madeiraEscura: mat('#7f532b'), poste: mat('#5c636e'), branco: mat('#f4f4f4'),
        brita: mat('#9a8f82'), carril: mat('#b9bec6'),
        ciclovia: mat('#a8503f'), xadrez: mat('#1d3557'),
        agua: mat('#5ec2f0'),
        luzAcesa: new THREE.MeshBasicMaterial({ color: '#ff2a2a' }), luzApagada: new THREE.MeshBasicMaterial({ color: '#4a1414' }),
        luzPoste: new THREE.MeshBasicMaterial({ color: '#fff3b0' }),
        sombra: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }),
      },
      circulo: new THREE.CircleGeometry(1, 20),
      anel: new THREE.RingGeometry(0.84, 1, 28),
      aviso: new THREE.MeshBasicMaterial({ color: '#ff5a5f', transparent: true, opacity: 0.8, depthWrite: false }),
      // Laje onde se pisa: quadrado de cantos redondos, rente ao chão
      laje: (() => {
        const f = new THREE.Shape(), a = 0.5, q = 0.16;
        f.moveTo(-a + q, -a); f.lineTo(a - q, -a); f.quadraticCurveTo(a, -a, a, -a + q);
        f.lineTo(a, a - q); f.quadraticCurveTo(a, a, a - q, a); f.lineTo(-a + q, a);
        f.quadraticCurveTo(-a, a, -a, a - q); f.lineTo(-a, -a + q); f.quadraticCurveTo(-a, -a, -a + q, -a);
        return new THREE.ShapeGeometry(f, 5);
      })(),
      esfera: new THREE.SphereGeometry(1, 10, 8),
      // Símbolo de bicicleta (desenhado em canvas, branco sobre transparente)
      simboloBicicleta: (() => {
        const tela = document.createElement('canvas');
        tela.width = tela.height = 128;
        const c = tela.getContext('2d');
        c.strokeStyle = c.fillStyle = '#f4f4f4';
        c.lineWidth = 7;
        c.lineCap = c.lineJoin = 'round';
        const roda = (x) => { c.beginPath(); c.arc(x, 80, 22, 0, Math.PI * 2); c.stroke(); };
        roda(34); roda(94);
        c.beginPath();                       // quadro
        c.moveTo(34, 80); c.lineTo(56, 48); c.lineTo(84, 48); c.lineTo(94, 80);
        c.moveTo(56, 48); c.lineTo(66, 80); c.lineTo(34, 80);
        c.moveTo(66, 80); c.lineTo(84, 48);
        c.moveTo(84, 48); c.lineTo(80, 34); c.lineTo(92, 34); // guiador
        c.moveTo(56, 48); c.lineTo(52, 38);
        c.stroke();
        c.fillRect(42, 33, 20, 7);           // selim
        const tex = new THREE.CanvasTexture(tela);
        tex.colorSpace = THREE.SRGBColorSpace;
        return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      })(),
      // Risca tracejada como textura repetida: 1 malha por estrada em vez de dezenas
      riscaTracejada: (() => {
        const tela = document.createElement('canvas');
        tela.width = 64; tela.height = 8;
        const ctx = tela.getContext('2d');
        ctx.fillStyle = '#f1f1f1';
        ctx.fillRect(0, 0, 32, 8); // metade branca, metade transparente
        const tex = new THREE.CanvasTexture(tela);
        tex.wrapS = THREE.RepeatWrapping;
        tex.repeat.set(SOR.config.ESTRADA.LARGURA_MUNDO / 2, 1); // um traço a cada 2 m
        tex.colorSpace = THREE.SRGBColorSpace;
        return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
      })(),
    };
    REC.m.sombra.userData.sombraFalsa = true;
    return REC;
  }

  /** Malha simples com posição e escala. */
  function malha(geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  }

  /** Escolhe um tipo de veículo segundo os pesos de config.js. */
  function sortearTipoVeiculo() {
    const tipos = Object.entries(cfg().VEICULOS);
    let r = Math.random() * tipos.reduce((s, [, v]) => s + v.peso, 0);
    for (const [tipo, v] of tipos) {
      r -= v.peso;
      if (r <= 0) return tipo;
    }
    return tipos[0][0];
  }

  /** Poste de luz: coluna, braço sobre a estrada e candeeiro aceso. dirEstrada = +1/−1 (z). */
  function criarPoste(x, z, dirEstrada) {
    const R = recursos();
    const g = new THREE.Group();
    g.add(malha(R.cil, R.m.poste, 0, 1.1, 0, 0.06, 2.2, 0.06));                     // coluna
    g.add(malha(R.caixa, R.m.poste, 0, 2.18, dirEstrada * 0.3, 0.08, 0.06, 0.66));  // braço
    g.add(malha(R.caixa, R.m.poste, 0, 2.12, dirEstrada * 0.6, 0.22, 0.1, 0.3));    // candeeiro
    g.add(malha(R.caixa, R.m.luzPoste, 0, 2.06, dirEstrada * 0.6, 0.18, 0.03, 0.24)); // lâmpada
    const s = malha(R.circulo, R.m.sombra, -0.05, 0.025, 0, 0.14, 0.14, 1);
    s.rotation.x = -Math.PI / 2;
    g.add(s);
    g.position.set(x, 0, z);
    return g;
  }

  /** Sorteia uma chave de um objeto { chave: { peso } }. */
  function sortearPorPeso(tabela) {
    const itens = Object.entries(tabela);
    let r = Math.random() * itens.reduce((s, [, v]) => s + v.peso, 0);
    for (const [chave, v] of itens) {
      r -= v.peso;
      if (r <= 0) return chave;
    }
    return itens[0][0];
  }

  /**
   * Linha de comboio: brita, travessas de madeira
   * e dois carris ao longo do eixo x.
   */
  function criarCarris(grupo) {
    const R = recursos();
    const C = cfg();
    for (let x = -C.ALCANCE_DETALHES; x <= C.ALCANCE_DETALHES; x += 0.8) grupo.add(malha(R.caixa, R.m.madeiraEscura, x, 0.03, 0, 0.24, 0.06, 1.1));
    for (const z of [-0.32, 0.32]) grupo.add(malha(R.caixa, R.m.carril, 0, 0.08, z, C.LARGURA_MUNDO, 0.06, 0.06));
  }

  /**
   * Sinal de passagem de nível: poste, cruz branca e duas luzes vermelhas.
   */
  function criarSinal(x, z) {
    const R = recursos();
    const g = new THREE.Group();
    g.add(malha(R.cil, R.m.poste, 0, 0.8, 0, 0.05, 1.6, 0.05));
    for (const ang of [0.7, -0.7]) {
      const braco = malha(R.caixa, R.m.branco, 0, 1.45, 0.04, 0.7, 0.1, 0.03);
      braco.rotation.z = ang;
      g.add(braco);
    }
    g.add(malha(R.caixa, R.m.poste, 0, 1.08, 0.04, 0.5, 0.18, 0.06));     // caixa das luzes
    SOR.fundir(g);
    // As luzes ficam à parte: piscam trocando entre os materiais aceso e apagado
    const luzes = [-0.14, 0.14].map((lx) => malha(R.esfera, R.m.luzApagada, lx, 1.08, 0.09, 0.07, 0.07, 0.04));
    g.add(...luzes);
    g.position.set(x, 0, z);
    g.userData.luzes = luzes;
    return g;
  }

  // O que se lê quando o jogador é apanhado: uma palavra ao acaso, conforme o tipo de veículo
  // (ou o modelo, se tiver palavras só suas)…
  const PANCADAS = {
    carro: ['POW!', 'PIMBA!', 'PUM!'],
    camiao: ['CATRAPUM!', 'PUMBA!'],
    mota: ['ZÁS!', 'PAF!'],
    bicicleta: ['TRRIM!', 'BONC!'],
    comboio: ['TRAU!', 'CATRAPUM!'],
    policia: ['NINÓNI!', 'APANHADO!'], bombeiros: ['NINÓNI!', 'PUMBA!'],
    autocarro: ['PÓ-PÓ!', 'PUMBA!'], trator: ['PUTPUTPUM!', 'CATRAPUM!'], limpaneves: ['FLOC!', 'PLOF!'],
    gelados: ['DLIM-DLÃO!', 'SPLOT!'], bolo: ['NHAM!', 'SPLOT!'], queque: ['NHAM!', 'PLOF!'], rebucado: ['CROC!', 'POING!'],
    motaneve: ['VRUM!', 'FLOC!'], motadonut: ['POING!', 'NHAM!'],
  };
  // …e em cada tipo de queda (a animação e a mensagem têm o mesmo nome), com a cor dos salpicos
  // e até que altura chega o boneco (m): a mensagem fica por cima
  const QUEDAS = {
    afogar: { textos: ['SPLASH!', 'TCHIBUM!', 'CHAPE!'], cores: ['#bfe9ff', '#ffffff'], alto: 2.1 },
    congelar: { textos: ['BRRR!', 'QUE FRIO!'], cores: ['#a5e3ff', '#ffffff'], alto: 2.3 },
    queimar: { textos: ['QUENTE!', 'AI AI AI!'], cores: ['#ff9f1c', '#ffd23f'], alto: 3.2 },
    chocolate: { textos: ['GLUP!', 'QUE DOCE!'], cores: ['#6b3a20', '#a0643c'], alto: 2.1 },
  };

  AFRAME.registerComponent('jogo-estrada', {
    schema: {
      ativo: { type: 'boolean', default: false },
      // Montra: o mundo mexe-se sozinho atrás do menu inicial (sem jogador nem regras)
      montra: { type: 'boolean', default: false },
      dificuldade: { type: 'string', default: 'media', oneOf: ['facil', 'media', 'dificil'] },
      modo: { type: 'string', default: 'pe', oneOf: ['pe', 'sentado'] },
      // 'gestos' = joga-se com o corpo; 'comando' = com o telemóvel (▲ avança, ◀ ▶ coluna)
      controlo: { type: 'string', default: 'gestos', oneOf: ['gestos', 'comando'] },
    },

    init() {
      this.mundo = new THREE.Group();
      this.el.object3D.add(this.mundo);
      // Chão de fundo grande que acompanha o jogador: tapa a metade de baixo
      // do céu 360º atrás e dos lados das faixas (some no nevoeiro ao longe). A cor vem do tema (aplicarTema)
      this.chaoFundo = malha(recursos().plano, new THREE.MeshToonMaterial(), 0, -0.6, 0, 200, 200, 1);
      this.chaoFundo.rotation.x = -Math.PI / 2;
      this.chaoFundo.renderOrder = 500; // depois das faixas, que o tapam quase todo
      this.chaoFundo.visible = false;
      this.el.object3D.add(this.chaoFundo);
      // Partículas no ar do tema (pétalas, folhas, neve, brasas, granulado)
      this.ambiente = SOR.temasRua.criarAmbiente();
      this.el.object3D.add(this.ambiente.objeto);
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.estado = 'inativo';
      this.criarParticulas();

      this.aoReceberPose = (e) => this.receberPose(e.detail);
      document.addEventListener('sor-pose', this.aoReceberPose);
      this.aoTeclar = (e) => {
        if ((e.key === 'r' || e.key === 'R') && this.estado === 'fim') this.comecar();
      };
      document.addEventListener('keydown', this.aoTeclar);
    },

    update(antigo) {
      // Modo (de pé / sentado) pode mudar a meio: recria os controlos
      this.criarControlos();
      if (this.data.ativo && !antigo.ativo) this.comecar();
      if (!this.data.ativo && antigo.ativo) this.parar();
      if (!this.data.ativo && this.data.montra && this.estado === 'inativo') this.iniciarMontra();
      if (!this.data.ativo && !this.data.montra && this.estado === 'montra') this.parar();
    },

    /** Montra do menu: gera o mundo e põe a câmara a avançar devagar, sem boneco. */
    iniciarMontra() {
      this.comecar();
      this.relvasPorGerar = 0;
      this.avatarEl.object3D.visible = false;
      this.inicioMontra = performance.now();
      this.mudarEstado('montra', '');
    },

    /** Avança a "câmara de passeio" da montra e vai criando/apagando faixas. */
    avancarMontra(dt) {
      const C = cfg();
      const t = (performance.now() - this.inicioMontra) / 1000;
      this.posAvatar.z -= C.MONTRA_VELOCIDADE * dt / 1000;
      this.posAvatar.x = Math.sin(t * 0.25) * 1.5; // balança um pouco para os lados
      const linha = Math.floor(-this.posAvatar.z / C.TAM_FAIXA);
      if (linha > this.linha) {
        this.linha = linha;
        this.gerarFaixasAte(this.linha + C.FAIXAS_FRENTE);
        this.apagarFaixasAtras();
      }
      this.chaoFundo.position.z = this.posAvatar.z;
    },

    remove() {
      document.removeEventListener('sor-pose', this.aoReceberPose);
      document.removeEventListener('keydown', this.aoTeclar);
      this.el.object3D.remove(this.mundo);
    },

    criarControlos() {
      const modo = SOR.poses.modos[this.data.modo];
      this.gestor = new SOR.DetetorGestos({
        gestos: modo.gestos,
        eNeutro: modo.eNeutro,
        aoDisparar: () => this.avancar(),
      });
      const centroAntigo = this.seletor ? this.seletor.centro : 0.5;
      this.seletor = new SOR.SeletorColuna({
        limiar: cfg().LIMIAR_COLUNA[this.data.modo],
        histerese: cfg().HISTERESE_COLUNA,
      });
      this.seletor.centro = centroAntigo;
    },

    /* ======================= Ciclo de jogo ======================= */

    /** (Re)começa um jogo: limpa o mundo e entra em "preparar". */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      // Vista deste jogo: campo de visão mais fechado e nevoeiro mais longe
      // (guarda os valores da cena para os repor em parar())
      if (!this.vistaOriginal) {
        this.vistaOriginal = {
          posicao: this.camaraEl.object3D.position.clone(),
          rotacao: this.camaraEl.object3D.quaternion.clone(),
          fov: this.camaraEl.getAttribute('camera').fov,
          near: this.camaraEl.getAttribute('camera').near,
          fog: { ...this.el.sceneEl.getAttribute('fog') },
        };
      }
      // near maior = mais precisão na profundidade: as linhas pintadas no chão não piscam ao longe
      this.camaraEl.setAttribute('camera', { fov: C.CAMARA_FOV, near: 0.5 });
      this.ligarSombras(true);
      this.el.sceneEl.setAttribute('fog', { near: C.NEVOEIRO.perto, far: C.NEVOEIRO.longe });
      // Apaga faixas antigas
      this.calarComboios();
      for (const f of (this.faixas || new Map()).values()) this.apagarFaixa(f);
      this.faixas = new Map();
      this.ultimaGerada = -1 - C.FAIXAS_ATRAS; // também há relva atrás do ponto de partida
      this.relvasPorGerar = 3; // as primeiras faixas são seguras
      this.segTipo = null;      // tipo do segmento atual (estrada / comboio / rio)
      this.segRestantes = 0;
      this.caminhoRio = null;
      this.ultimaLinhaSegura = 0;

      this.linha = 0;
      this.coluna = 0;
      this.vidas = C.VIDAS;
      this.pontos = 0;
      this.nivel = 1;
      this.invulneravelAte = 0;
      this.tremerAte = 0;
      this.queda = null;
      this.boneco().acao(null);
      this.inicioPasso = -Infinity;
      this.posAvatar = new THREE.Vector3(0, 0, 0);
      this.ultimaPoseT = performance.now();
      this.gestor.reiniciar();

      this.moedas = 0;
      this.tesouros = this.tesouros || SOR.tesouros.criar(this);
      this.tesouros.recomecar();
      this.aquecer();
      this.gerarFaixasAte(C.FAIXAS_FRENTE);
      this.chaoFundo.visible = true;
      this.aplicarTema(1);
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.visible = true;
      this.posicionarCamara(1000, true);

      if (this.data.controlo === 'comando') {
        // Com o telemóvel não é preciso esperar pela posição neutra do corpo
        this.inicioContagem = performance.now();
        this.mudarEstado('contagem', '3');
      } else {
        this.mudarEstado('preparar', SOR.poses.modos[this.data.modo].nome === 'de pé'
          ? 'Fica de pé, parado, com os joelhos visíveis'
          : 'Fica sentado, com os braços em baixo');
        this.calibrado = false;
        if (this.data.ativo) this.prepararCorpo();
      }
    },

    /**
     * Prepara os shaders antes de começar. Sem isto, a primeira vez que aparecia um rio, a
     * lava ou um comboio, o jogo parava um instante para os compilar. Cria-se uma faixa de
     * cada tipo fora do mundo e guarda-se: enquanto existir, o browser não deita fora os shaders.
     */
    aquecer() {
      if (this.aquecidas) return;
      const N = cfg().NIVEIS.FAIXAS_POR_NIVEL;
      this.aquecidas = [
        this.criarFaixa(1, 'rio', 'relva'),            // água
        this.criarFaixa(3 * N + 1, 'rio', 'relva'),    // lava
        this.criarFaixa(1, 'comboio', 'relva'),
        this.criarFaixa(N, 'relva', 'estrada'),        // meta com a placa
        this.criarFaixa(1, 'estrada', 'estrada'),
      ];
      const { renderer, object3D } = this.el.sceneEl;
      const camara = this.camaraEl.getObject3D('camera');
      if (camara) renderer.compile(object3D, camara);
      for (const f of this.aquecidas) this.mundo.remove(f.grupo);
      this.caminhoRio = null;
    },

    /** Ecrã PREPARA-TE (calibracao.js): confirma que a câmara vê o jogador antes da contagem. */
    prepararCorpo() {
      if (!SOR.calibracao) { this.calibrado = true; return; }
      SOR.calibracao.iniciar({ jogo: 'rua', modo: this.data.modo, aoPronto: () => { this.calibrado = true; } });
    },

    /** Botões do telemóvel: 'cima' avança, 'esq'/'dir' mudam de coluna. */
    comandoBotao(botao) {
      if (this.data.controlo !== 'comando' || this.estado !== 'jogar') return;
      if (botao === 'cima') this.avancar();
      if (botao === 'esq') this.coluna = Math.max(-1, this.coluna - 1);
      if (botao === 'dir') this.coluna = Math.min(1, this.coluna + 1);
    },

    /** Pausa (botão do telemóvel ou gesto): o mundo congela até continuar(). */
    pausar() {
      if (!['jogar', 'contagem', 'preparar', 'pausa-auto'].includes(this.estado)) return false;
      if (this.estado === 'preparar' && SOR.calibracao) SOR.calibracao.terminar();
      this.calarComboios();
      this.estadoAntesPausa = this.estado === 'pausa-auto' ? 'jogar' : this.estado;
      this.mudarEstado('pausa', '');
      return true;
    },

    continuar() {
      if (this.estado !== 'pausa') return;
      // Depois de uma pausa há sempre uma contagem curta, para o jogador se preparar
      this.ultimaPoseT = performance.now();
      this.invulneravelAte = performance.now() + cfg().CONTAGEM_MS + 500;
      if (this.estadoAntesPausa === 'preparar') {
        this.mudarEstado('preparar', this.mensagem);
        if (!this.calibrado) this.prepararCorpo();
        return;
      }
      this.inicioContagem = performance.now();
      this.mudarEstado('contagem', '3');
    },

    /** Sai do jogo (ou da montra): apaga o mundo e devolve a câmara e o boneco ao menu. */
    parar() {
      if (this.estado === 'preparar' && SOR.calibracao) SOR.calibracao.terminar();
      this.calarComboios();
      this.tesouros.parar();
      this.chaoFundo.visible = false;
      this.ambiente.definir(null);
      for (const f of (this.faixas || new Map()).values()) this.apagarFaixa(f);
      this.faixas = new Map();
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.visible = true;
      this.foco = null;
      this.queda = null;
      this.boneco().acao(null);
      if (this.vistaOriginal) {
        this.camaraEl.object3D.position.copy(this.vistaOriginal.posicao);
        this.camaraEl.object3D.quaternion.copy(this.vistaOriginal.rotacao);
        this.camaraEl.setAttribute('camera', { fov: this.vistaOriginal.fov, near: this.vistaOriginal.near });
        this.ligarSombras(false);
        this.el.sceneEl.setAttribute('fog', this.vistaOriginal.fog);
      }
      this.mudarEstado('inativo', '');
    },

    mudarEstado(estado, mensagem) {
      if (estado === 'fim') this.calarComboios();
      this.estado = estado;
      this.mensagem = mensagem;
      // Pausa a meio de uma queda: o boneco espera com o resto do jogo
      this.boneco().congelado = !!this.queda && !['jogar', 'fim', 'inativo'].includes(estado);
      this.enviarHud();
    },

    /** O componente do boneco (para lhe pedir animações). */
    boneco() { return this.avatarEl.components['avatar-pose']; },

    /** Chamado por cada gesto confirmado. */
    avancar() {
      if (this.estado !== 'jogar') return;
      if (this.queda) {
        // Na água não se avança; depois de ser atropelado, só quando já se está a levantar
        if (this.queda.t < this.queda.livreEm) return;
        this.queda = null;
        this.boneco().acao(null);
      }
      this.linha++;
      if (this.data.controlo !== 'comando') document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'rua' } })); // (progresso.js)
      this.pontos = Math.max(this.pontos, this.linha);
      const f = this.faixas.get(this.linha);
      if (!f || f.tipo !== 'rio') this.ultimaLinhaSegura = this.linha;
      this.inicioPasso = performance.now();
      this.avatarEl.emit('saltar');
      this.efeitoPoeira();
      this.gerarFaixasAte(this.linha + cfg().FAIXAS_FRENTE);
      this.apagarFaixasAtras();
      if (this.eMeta(this.linha) && this.linha / cfg().NIVEIS.FAIXAS_POR_NIVEL >= this.nivel) this.subirNivel();
      if (this.estado === 'jogar') this.enviarHud();
    },

    /* ---------------- Partículas (poeira, salpicos, estrelas, confettis) ----------------
     * Bolinhas reaproveitadas: cada uma tem velocidade, gravidade e tempo de vida. */
    criarParticulas() {
      const geo = new THREE.SphereGeometry(1, 8, 6);
      this.particulas = [];
      for (let i = 0; i < 90; i++) {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
        m.visible = false;
        m.userData = { vel: new THREE.Vector3(), vida: 0, duracao: 1, tam: 0.1, g: 9.8 };
        this.el.object3D.add(m);
        this.particulas.push(m);
      }
    },

    emitir(x, y, z, vx, vy, vz, tam, duracao, cor, gravidade = 9.8) {
      const p = this.particulas.find((m) => !m.visible);
      if (!p) return;
      p.position.set(x, y, z);
      Object.assign(p.userData, { vida: 0, duracao, tam, g: gravidade });
      p.userData.vel.set(vx, vy, vz);
      p.material.color.set(cor);
      p.material.opacity = 1;
      p.scale.setScalar(tam);
      p.visible = true;
    },

    animarParticulas(dt) {
      const s = dt / 1000;
      for (const p of this.particulas) {
        if (!p.visible) continue;
        const u = p.userData;
        u.vida += dt;
        const k = u.vida / u.duracao;
        if (k >= 1) { p.visible = false; continue; }
        u.vel.y -= u.g * s;
        p.position.addScaledVector(u.vel, s);
        if (p.position.y < u.tam * 0.4) { p.position.y = u.tam * 0.4; u.vel.y *= -0.3; u.vel.x *= 0.7; u.vel.z *= 0.7; }
        p.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      }
    },

    /** Poeira a cada salto (nos pés do boneco). */
    efeitoPoeira() {
      const { x, z } = this.posAvatar;
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * Math.PI * 2;
        this.emitir(x + Math.cos(a) * 0.2, 0.08, z + Math.sin(a) * 0.2, Math.cos(a) * 1.2, 0.6 + Math.random() * 0.6, Math.sin(a) * 1.2,
          0.07 + Math.random() * 0.05, 450, Math.random() < 0.5 ? '#f1e3c6' : '#ffffff', 2);
      }
    },

    /** Salpicos ao cair ao rio (água, gelo, lava ou chocolate). */
    efeitoSalpicos(x, z, [clara, escura]) {
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 2;
        this.emitir(x, 0.1, z, Math.cos(a) * v, 2.5 + Math.random() * 2.5, Math.sin(a) * v,
          0.06 + Math.random() * 0.06, 800, Math.random() < 0.6 ? clara : escura);
      }
    },

    /** Estrelas amarelas num choque. */
    efeitoEstrelas() {
      const { x, z } = this.posAvatar;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        this.emitir(x, 0.8, z, Math.cos(a) * 2.2, 1.5 + Math.random(), Math.sin(a) * 2.2, 0.08, 650, i % 2 ? '#ffd23f' : '#ffffff', 3);
      }
    },

    /** Confettis ao subir de nível. */
    efeitoConfettis() {
      const { x, z } = this.posAvatar;
      const cores = ['#ff5a5f', '#ffd23f', '#3ddc84', '#4cc9f0', '#c77dff', '#ffffff'];
      for (let i = 0; i < 45; i++) {
        const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 2.5;
        this.emitir(x, 1.2, z, Math.cos(a) * v, 3.5 + Math.random() * 3, Math.sin(a) * v, 0.07, 1500, cores[i % cores.length], 6);
      }
    },

    /* ---------------- Níveis: uma meta (com bandeiras) a cada FAIXAS_POR_NIVEL faixas ---------------- */
    eMeta(i) { return i > 0 && i % cfg().NIVEIS.FAIXAS_POR_NIVEL === 0; },

    /** Ambiente do tema do nível: partículas no ar, cor do nevoeiro e do chão de fundo. */
    aplicarTema(nivel) {
      const tema = SOR.temasRua.doNivel(nivel);
      this.ambiente.definir(tema.ambiente);
      this.el.sceneEl.setAttribute('fog', 'color', tema.nevoeiro);
      this.chaoFundo.material.color.set(tema.relva[1]);
    },

    /** Nível a que pertence a faixa i (a meta fecha o nível; a faixa a seguir já é do seguinte). */
    nivelDaFaixa(i) {
      const N = cfg().NIVEIS;
      return Math.min(N.MAX, Math.max(1, Math.floor((i - 1) / N.FAIXAS_POR_NIVEL) + 1));
    },

    /** Valores de dificuldade (config NIVEIS.PROGRESSAO) para a faixa i. */
    progressao(i) {
      const P = cfg().NIVEIS.PROGRESSAO;
      return P[Math.min(P.length, this.nivelDaFaixa(i)) - 1];
    },

    /** Chegou a uma meta: sobe de nível (veículos mais rápidos). As vidas não se recuperam. */
    subirNivel() {
      const N = cfg().NIVEIS;
      const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));
      emitir('sor-som', { nome: 'perfeito' });
      if (this.nivel >= N.MAX) {
        this.nivel = N.MAX;
        this.moedas += cfg().TESOUROS.VITORIA;
        SOR.carteira.juntar(cfg().TESOUROS.VITORIA);
        this.efeitoConfettis();
        this.boneco().acao('festejar', { ciclo: true });
        this.mudarEstado('fim', `Ganhaste! Completaste os ${N.MAX} níveis! 🏁`);
        return;
      }
      this.nivel++;
      this.efeitoConfettis();
      this.tesouros.chuva(cfg().TESOUROS.META);
      this.boneco().acao('rodopio');
      const tema = SOR.temasRua.doNivel(this.nivel);
      this.aplicarTema(this.nivel);
      emitir('sor-flash', { tipo: 'nivel', texto: `NÍVEL ${this.nivel}`, nivel: this.nivel, tema });
    },

    /** Tocou num veículo: perde uma vida, a não ser que o trânsito esteja congelado ou que tenha o escudo. */
    chocar(v) {
      const f = this.faixas.get(this.linha), T = this.tesouros;
      const naEstrada = f.tipo === 'estrada';
      if (naEstrada && T.tem('gelo')) { T.atirar(v, f); return; }
      if (performance.now() < this.invulneravelAte) return;
      if (T.gastar('escudo')) {
        this.invulneravelAte = performance.now() + cfg().INVULNERAVEL_MS;
        if (naEstrada) T.atirar(v, f);
        else this.gritar('poder', ['BOING!'], 1.9);
        return;
      }
      this.perderVida(naEstrada ? f.tipoVeiculo : 'comboio', f.dir, v.userData.modelo);
    },

    /** Um veículo (carro, camiao, mota, bicicleta ou comboio) apanhou o jogador; dir = para que lado ia (1 ou −1). */
    perderVida(veiculo, dir = 1, modelo = veiculo) {
      this.efeitoEstrelas();
      this.tirarVida();
      this.gritar('atropelar', PANCADAS[modelo] || PANCADAS[veiculo], 1.2, -dir);
      this.cair('atropelar', { dir, livreEm: 850 });
    },

    tirarVida() {
      this.vidas--;
      this.tremerAte = performance.now() + 350;
      this.enviarHud();
    },

    /** Mensagem de banda desenhada junto ao boneco: por cima da altura y ou para um dos lados (−1 ou 1). */
    gritar(tipo, textos, y, lado = 0) {
      const { x, z } = this.posAvatar;
      document.dispatchEvent(new CustomEvent('sor-flash', {
        detail: { tipo, texto: SOR.utils.escolherAleatorio(textos), pos: { x, y, z }, lado },
      }));
    },

    /**
     * Começa uma queda: o boneco faz a animação (avatar-animacoes.js) e só no fim dela é que
     * o jogo segue (ou acaba, se era a última vida). O relógio anda com o jogo, por isso pára na pausa.
     *   livreEm: ms a partir dos quais o jogador já pode avançar; voltarA: faixa para onde regressa.
     */
    cair(acao, { dir = 1, livreEm = Infinity, voltarA = null } = {}) {
      const morreu = this.vidas <= 0;
      this.queda = { acao, t: 0, ms: SOR.animacoes.LISTA[acao].ms, livreEm: morreu ? Infinity : livreEm, voltarA, morreu, x: this.posAvatar.x };
      this.invulneravelAte = performance.now() + this.queda.ms + cfg().INVULNERAVEL_MS;
      this.boneco().acao(acao, { dir, fica: morreu || voltarA !== null });
    },

    animarQueda(dt) {
      const q = this.queda;
      q.t += dt;
      this.efeitosQueda(q, dt);
      if (q.t < q.ms) return;
      this.queda = null;
      if (q.morreu) {
        this.mudarEstado('fim', `Fim do jogo! Avançaste ${this.pontos} faixas (nível ${this.nivel || 1}).`);
        return;
      }
      this.invulneravelAte = performance.now() + cfg().INVULNERAVEL_MS;
      if (q.voltarA !== null) this.voltarPara(q.voltarA);
    },

    /** Aparece logo na faixa segura (cai do céu), em vez de deslizar por cima da água. */
    voltarPara(linha) {
      this.linha = linha;
      this.posAvatar.set(this.coluna * cfg().LARGURA_COLUNA, 0, -this.linha * cfg().TAM_FAIXA);
      this.boneco().acao('voltar');
      this.efeitoPoeira();
      this.enviarHud(); // o boneco da barra recua com o jogador
    },

    /** Partículas enquanto cai: gotas, fogo e fumo, cristais ou chocolate. */
    efeitosQueda(q, dt) {
      const { z } = this.posAvatar, x = q.x, k = q.t / q.ms, A = Math.random;
      const muitos = (porSegundo) => A() < porSegundo * dt / 1000;
      if (q.acao === 'afogar' && muitos(26)) {
        this.emitir(x + (A() - 0.5) * 0.9, 0.05, z + (A() - 0.5) * 0.7, (A() - 0.5) * 2, 1.5 + A() * 2, (A() - 0.5) * 2, 0.05 + A() * 0.05, 600, A() < 0.6 ? '#bfe9ff' : '#ffffff');
      } else if (q.acao === 'congelar' && k > 0.3 && k < 0.75 && muitos(16)) {
        this.emitir(x + (A() - 0.5) * 1.3, 0.3 + A() * 1.4, z + 0.5, (A() - 0.5) * 0.6, 0.5, 0.3, 0.05, 700, A() < 0.5 ? '#ffffff' : '#a5e3ff', 1);
      } else if (q.acao === 'queimar') {
        const y = this.boneco().base.position.y;
        if (k < 0.65 && muitos(60)) this.emitir(x + (A() - 0.5) * 0.4, Math.max(0.1, y + 0.3 + A() * 0.5), z + (A() - 0.5) * 0.4, (A() - 0.5) * 0.8, 1 + A(), (A() - 0.5) * 0.8, 0.09 + A() * 0.09, 450, ['#ffd23f', '#ff9f1c', '#ff5a1f'][Math.floor(A() * 3)], -2);
        if (k > 0.45 && muitos(15)) this.emitir(x + (A() - 0.5) * 0.5, Math.max(0.2, y + 1.4), z, (A() - 0.5) * 0.4, 1.4 + A(), 0, 0.12 + A() * 0.12, 1000, A() < 0.5 ? '#5a5552' : '#8b8580', -0.6);
      } else if (q.acao === 'chocolate' && muitos(9)) {
        this.emitir(x + (A() - 0.5) * 1.1, 0.05, z + (A() - 0.5) * 0.8, (A() - 0.5) * 0.5, 1.2 + A(), (A() - 0.5) * 0.5, 0.08 + A() * 0.06, 700, A() < 0.7 ? '#6b3a20' : '#a0643c', 6);
      }
    },

    /* ======================= Entrada (poses) ======================= */

    receberPose({ pose, analise, t, largura }) {
      if (this.estado === 'inativo') return;
      if (pose) this.ultimaPoseT = t;
      if (this.data.controlo === 'comando') return; // com o telemóvel, o corpo não conta

      // A coluna é sempre lida (para calibrar o centro durante a preparação)
      const coluna = this.seletor.atualizar(pose, largura);
      this.gestor.atualizar(analise, t);

      if (this.estado === 'preparar') {
        // Só arranca depois da preparação (calibracao.js) e com o jogador em posição neutra
        if (this.calibrado && this.gestor.estado === 'PRONTO') {
          this.inicioContagem = t;
          this.mudarEstado('contagem', '3');
        }
      } else if (this.estado === 'jogar') {
        if (coluna !== this.coluna) document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'rua' } })); // passo para o lado (progresso.js)
        this.coluna = coluna;
      }
    },

    /* ======================= Som posicional dos comboios (som-3d.js) =======================
     * Cada comboio perto do boneco leva um emissor de som (componente sound do A-Frame) que
     * anda com ele: ouve-se a chegar de um lado, passar à frente e afastar-se para o outro. */
    darSomComboio(f) {
      if (!SOR.som3d || this.estado !== 'jogar' || Math.abs(f.indice - this.linha) > 6) return;
      if (!this.emissoresComboio) {
        const n = SOR.config.SOM.POSICIONAL.COMBOIOS_COM_SOM;
        this.emissoresComboio = Array.from({ length: n }, () => SOR.som3d.criar('comboio', { pai: this.el }));
      }
      const livre = this.emissoresComboio.find((e) => !e.dataset.ocupado);
      if (!livre) return;
      livre.dataset.ocupado = '1';
      f.som = livre;
      livre.object3D.position.set(f.comboio.position.x, 1, f.grupo.position.z);
      SOR.som3d.tocar(livre);
    },

    largarSomComboio(f) {
      if (!f.som) return;
      SOR.som3d.parar(f.som);
      delete f.som.dataset.ocupado;
      f.som = null;
    },

    /** Pausa ou fim: cala todos os comboios (voltam a soar com o próximo comboio). */
    calarComboios() {
      for (const f of (this.faixas || new Map()).values()) this.largarSomComboio(f);
    },

    /* ======================= Mundo (faixas) ======================= */

    gerarFaixasAte(linhaMax) {
      while (this.ultimaGerada < linhaMax) {
        this.gerarFaixa(++this.ultimaGerada);
        this.tesouros.semear(this.faixas.get(this.ultimaGerada));
      }
    },

    /** Escolhe o tipo da faixa i e cria-a. */
    gerarFaixa(i) {
      const anterior = this.faixas.get(i - 1);
      const criar = (tipo) => this.faixas.set(i, this.criarFaixa(i, tipo, anterior ? anterior.tipo : 'relva'));
      if (i < 0 || this.eMeta(i)) { criar('relva'); return; }
      const P = this.progressao(i);
      if (this.relvasPorGerar > 0) {
        this.relvasPorGerar--;
        if (this.relvasPorGerar === 0) {
          // Escolhe o próximo segmento e quantas faixas tem (mais difícil nos níveis altos)
          const S = cfg().SEGMENTOS;
          const pesos = { ...S, comboio: { peso: S.comboio.peso * P.comboio } };
          // Nunca dois rios ou duas linhas de comboio seguidos: o cenário varia mais
          if (this.segTipo !== 'estrada') delete pesos[this.segTipo];
          this.segTipo = sortearPorPeso(pesos);
          this.segRestantes = this.segTipo === 'estrada' ? 1 + Math.floor(Math.random() * (this.dif.maxEstradasSeguidas + P.extraEstradas))
            : this.segTipo === 'rio' ? 1 + Math.floor(Math.random() * P.maxRio)
            : 1;
          this.caminhoRio = null;
        }
        criar('relva');
        return;
      }
      this.segRestantes--;
      if (this.segRestantes === 0) {
        const [rMin, rMax] = P.relvas;
        this.relvasPorGerar = rMin + Math.floor(Math.random() * (rMax - rMin + 1));
      }
      criar(this.segTipo);
    },

    /** Tira a faixa do mundo e liberta a memória gráfica que só ela usava. */
    apagarFaixa(f) {
      this.mundo.remove(f.grupo);
      SOR.libertar(f.grupo);
    },

    /** Sombras reais (fundir.js) enquanto o jogo está aberto; o boneco troca a sombra falsa pela real. */
    ligarSombras(ligar) {
      if (ligar) SOR.sombras.ligar(this.el.sceneEl);
      else SOR.sombras.desligar();
      this.avatarEl.object3D.traverse((o) => {
        if (o.name === 'sombra-falsa') o.visible = !SOR.sombrasReais;
        else if (o.isMesh) o.castShadow = SOR.sombrasReais;
      });
    },

    apagarFaixasAtras() {
      for (const [i, f] of this.faixas) {
        if (i < this.linha - cfg().FAIXAS_ATRAS) {
          this.largarSomComboio(f);
          this.tesouros.retirar(f);
          this.apagarFaixa(f);
          this.faixas.delete(i);
        }
      }
    },

    criarFaixa(i, tipo, tipoAnterior) {
      const C = cfg();
      const R = recursos();
      const grupo = new THREE.Group();
      const altura = C.ALTURAS[tipo];
      grupo.position.set(0, altura, -i * C.TAM_FAIXA);
      this.mundo.add(grupo);
      // Tudo o que não se mexe vai para "parado" e no fim é fundido numa só malha (fundir.js)
      const parado = new THREE.Group();
      const deitar = (m) => { m.rotation.x = -Math.PI / 2; parado.add(m); return m; };

      // Tema do nível a que a faixa pertence (estrada-temas.js): muda a relva, o rio e as plantas
      const tema = SOR.temasRua.doNivel(this.nivelDaFaixa(i));
      const MT = SOR.temasRua.materiais(tema);
      const ciclovia = tipo === 'estrada' && Math.random() < C.CICLOVIA.PROBABILIDADE;
      let agua = null; // plano do rio (textura própria a correr: fica fora da fusão)
      if (tipo === 'relva') {
        // Degrau com terra por baixo: a relva fica acima da estrada e da água
        parado.add(malha(R.caixa, i % 2 ? MT.relvaA : MT.relvaB, 0, -0.03, 0, C.LARGURA_MUNDO, 0.06, C.TAM_FAIXA));
        parado.add(malha(R.caixa, MT.terra, 0, -0.33, 0, C.LARGURA_MUNDO, 0.54, C.TAM_FAIXA));
      } else if (tipo === 'rio') {
        agua = malha(R.plano, R.m.agua, 0, 0, 0, C.LARGURA_MUNDO, C.TAM_FAIXA, 1);
        agua.rotation.x = -Math.PI / 2;
        agua.receiveShadow = true;
        grupo.add(agua);
      } else {
        deitar(malha(R.plano, tipo === 'comboio' ? R.m.brita : ciclovia ? R.m.ciclovia : MT.estrada, 0, 0, 0, C.LARGURA_MUNDO, C.TAM_FAIXA, 1));
        if (tipo === 'estrada' && !ciclovia) this.gastarAsfalto(MT, deitar);
      }

      // Fronteira entre a relva e o resto (do lado do jogador, z = +TAM/2): lancil e linha
      // branca nas estradas, margem de areia nos rios
      const zb = C.TAM_FAIXA / 2;
      const outro = tipo === 'relva' ? tipoAnterior : tipo;
      if ((tipo === 'relva') !== (tipoAnterior === 'relva')) {
        const ladoRelva = tipo === 'relva' ? -1 : 1; // para que lado fica a relva (z)
        const temaRelva = SOR.temasRua.doNivel(this.nivelDaFaixa(tipo === 'relva' ? i : i - 1));
        const MR = SOR.temasRua.materiais(temaRelva);
        const relvaY = -altura; // altura da relva vista deste grupo
        if (outro === 'estrada') {
          deitar(malha(R.plano, R.m.branco, 0, relvaY + C.ALTURAS.estrada + 0.012, zb - ladoRelva * 0.13, C.LARGURA_MUNDO, 0.06, 1));
          parado.add(malha(R.caixa, MR.lancil, 0, relvaY - 0.14, zb + ladoRelva * 0.07, C.LARGURA_MUNDO, 0.33, 0.16));
          const berma = new THREE.Group();
          berma.position.y = relvaY;
          SOR.temasRua.decorarBerma(temaRelva, berma, zb + ladoRelva * 0.26, C.ALCANCE_DETALHES * 1.5);
          // Postes alternados entre a esquerda e a direita, a começar fora das colunas
          const desvio = aleatorio(0, C.DISTANCIA_POSTES);
          for (let x = 3.2 + desvio; x <= C.ALCANCE_DETALHES; x += C.DISTANCIA_POSTES) {
            const lado = Math.round(x / C.DISTANCIA_POSTES) % 2 ? 1 : -1;
            berma.add(criarPoste(lado * x, zb + ladoRelva * 0.4, -ladoRelva));
          }
          parado.add(berma);
        } else if (outro === 'rio') {
          parado.add(malha(R.caixa, MR.margem, 0, relvaY - 0.17, zb + ladoRelva * 0.09, C.LARGURA_MUNDO, 0.37, 0.2));
          // espuma onde a água toca na margem
          const temaRio = SOR.temasRua.doNivel(this.nivelDaFaixa(tipo === 'rio' ? i : i - 1));
          const e = malha(R.plano, SOR.temasRua.materiais(temaRio).espuma, 0, relvaY + C.ALTURAS.rio + 0.012, zb - ladoRelva * 0.09, C.LARGURA_MUNDO, 0.14, 1);
          e.rotation.x = -Math.PI / 2;
          grupo.add(e);
        }
      }

      const faixa = { indice: i, tipo, grupo, carros: [], nivel: this.nivelDaFaixa(i) };
      const P = this.progressao(i);
      if (tipo === 'rio') {
        // água a correr: cada rio com a sua textura (mesma imagem) e o seu sentido
        const tex = SOR.temasRua.texturaRio(tema);   // água, gelo, lava ou chocolate
        tex.repeat.set(C.LARGURA_MUNDO / 6, 1);
        agua.material = SOR.temasRua.materialRio(tema, tex);
        faixa.agua = tex;
        faixa.corrente = (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.05) * (tema.id === 'inverno' ? 0.3 : tema.id === 'fogo' ? 0.6 : 1);
      }

      if (tipo === 'relva' && this.eMeta(i)) this.decorarMeta(grupo, parado, i);
      if (tipo === 'relva') {
        // Lajes discretas nas 3 colunas: mostram onde se pode pisar
        if (i >= 0 && !this.eMeta(i)) {
          for (const c of [-1, 0, 1]) deitar(malha(R.laje, MT.casa, c * C.LARGURA_COLUNA, 0.012, 0, 0.8, 0.8, 1));
        }
        // Tufos de relva e flores do tema (fora das colunas, para não confundir onde se pisa)
        SOR.temasRua.decorarRelva(tema, parado, C.ALCANCE_DETALHES * 0.6);
        // Árvores e um ou outro adereço do tema, fora da zona de jogo e sem se sobreporem.
        // Junto à meta fica espaço livre para a placa e as bandeiras.
        const [zMin, zMax] = C.ZONA_ARVORES;
        const inicio = this.eMeta(i) || this.eMeta(i + 1) ? 7 : zMin;
        const ocupados = [];
        for (let k = 0; k < C.ARVORES_POR_FAIXA; k++) {
          const lado = Math.random() < 0.5 ? -1 : 1;
          const x = lado * (inicio + (zMax - inicio) * Math.pow(Math.random(), 1.5));
          if (ocupados.some((o) => Math.abs(o - x) < 1.5)) continue;
          ocupados.push(x);
          const z = aleatorio(-0.12, 0.12);
          parado.add(Math.random() < 0.2 ? SOR.temasRua.criarAdereco(tema, x, z) : SOR.temasRua.criarPlanta(tema, x, z));
        }
      } else if (tipo === 'comboio') {
        criarCarris(parado);
        // Sinais dos dois lados das colunas, na relva do lado do jogador
        faixa.sinais = [-1, 1].map((lado) => {
          const s = criarSinal(lado * 2.7, C.TAM_FAIXA / 2 + 0.35);
          s.position.y = -altura; // o sinal está na relva
          grupo.add(s);
          return s;
        });
        faixa.dir = Math.random() < 0.5 ? -1 : 1;
        faixa.comboio = null;
        faixa.avisoMs = P.avisoComboio;
        faixa.freqComboio = P.comboio;
        faixa.proximoComboio = aleatorio(C.COMBOIO.INTERVALO_MIN_MS, C.COMBOIO.INTERVALO_MAX_MS) * 0.6 / P.comboio;
      } else if (tipo === 'rio') {
        const { colunas, garantida } = this.sortearNenufares(P);
        faixa.nenufares = colunas;
        faixa.caminho = garantida;
        faixa.padPorColuna = new Map();
        faixa.pads = [];
        const A = cfg().NIVEIS.AFUNDAR;
        for (const c of faixa.nenufares) {
          const n = SOR.temasRua.criarPad(tema, c * C.LARGURA_COLUNA, 0.5, Math.random() < 0.35);
          // Nos níveis altos alguns nenúfares afundam de vez em quando (nunca o do caminho garantido)
          if (c !== garantida && Math.random() < P.afundam) {
            const ciclo = aleatorio(...A.CICLO_MS);
            n.userData.afunda = { ciclo, fase: Math.random() * ciclo };
            // anel vermelho por baixo: avisa que este nenúfar afunda
            const aviso = malha(R.anel, R.aviso, 0, 0.035, 0, 0.66, 0.66, 1);
            aviso.rotation.x = -Math.PI / 2;
            n.add(aviso);
          }
          SOR.fundir(n);
          grupo.add(n);
          faixa.pads.push(n);
          faixa.padPorColuna.set(c, n);
        }
        // Nenúfares decorativos fora das colunas (não se chega lá)
        for (let k = 0; k < 8; k++) {
          const lado = Math.random() < 0.5 ? -1 : 1;
          const n = SOR.temasRua.criarPad(tema, lado * aleatorio(4.5, C.ALCANCE_DETALHES), aleatorio(0.25, 0.45), Math.random() < 0.25);
          SOR.fundir(n);
          n.position.z = aleatorio(-0.3, 0.3);
          grupo.add(n);
          faixa.pads.push(n);
        }
      } else {
        // Risca tracejada entre duas estradas seguidas
        if (tipoAnterior === 'estrada') {
          const risca = malha(R.plano, R.riscaTracejada, 0, 0.02, C.TAM_FAIXA / 2, C.LARGURA_MUNDO, 0.08, 1);
          risca.rotation.x = -Math.PI / 2;
          grupo.add(risca);
        }
        // Cada estrada: um tipo de veículo e um sentido. A velocidade é de cada
        // veículo (ver novaVelocidade); os rápidos travam atrás dos lentos.
        faixa.ciclovia = ciclovia;
        faixa.tipoVeiculo = faixa.ciclovia ? 'bicicleta' : sortearTipoVeiculo();
        faixa.dir = Math.random() < 0.5 ? -1 : 1;
        faixa.fatorProg = Math.min(C.AUMENTO_VEL_MAX, 1 + i * C.AUMENTO_VEL_POR_FAIXA);
        if (ciclovia) grupo.add(this.criarSimbolosCiclovia());
        // Já há veículos na estrada quando ela aparece (frente primeiro na lista)
        let x = -C.LARGURA_CARROS / 2 + aleatorio(0, 3);
        while (x < C.LARGURA_CARROS / 2) {
          const v = this.adicionarVeiculo(faixa, x);
          x += v.userData.vel * this.intervaloBase(faixa) + 2 * v.userData.metade + C.TRANSITO.DISTANCIA_SEGURANCA;
        }
        faixa.carros.sort((a, b) => faixa.dir * (b.position.x - a.position.x));
        faixa.proximoCarro = this.intervaloBase(faixa) * 1000;
      }
      SOR.fundir(parado);
      grupo.add(parado);
      return faixa;
    },

    /** Asfalto usado: marcas dos pneus, remendos e tampas de esgoto. */
    gastarAsfalto(MT, deitar) {
      const C = cfg();
      const R = recursos();
      for (const z of [-0.3, 0.3]) deitar(malha(R.plano, MT.rodado, 0, 0.004, z, C.LARGURA_MUNDO, 0.17, 1));
      for (let k = 0; k < 3; k++) deitar(malha(R.plano, MT.rodado, aleatorio(-16, 16), 0.006, aleatorio(-0.3, 0.3), aleatorio(0.5, 1.4), aleatorio(0.25, 0.5), 1));
      if (Math.random() < 0.6) {
        const x = aleatorio(-10, 10);
        deitar(malha(R.circulo, R.m.poste, x, 0.008, 0, 0.21, 0.21, 1));
        deitar(malha(R.circulo, MT.rodado, x, 0.01, 0, 0.16, 0.16, 1));
      }
    },

    /** Meta de nível: faixa aos quadrados, bandeiras (modelo glTF) dos dois lados e placa do próximo tema. */
    decorarMeta(grupo, parado, i) {
      const C = cfg();
      const R = recursos();
      // Quadrados de 0,3 m em 3 filas (fundidos com o resto da faixa)
      const colunas = 26, q = 0.3, largura = colunas * q;
      for (let x = 0; x < colunas; x++) for (let z = 0; z < 3; z++) {
        const m = malha(R.plano, (x + z) % 2 ? R.m.xadrez : R.m.branco, (x + 0.5) * q - largura / 2, 0.014, (z - 1) * q, q, q, 1);
        m.rotation.x = -Math.PI / 2;
        parado.add(m);
      }
      // Placa à esquerda da passagem: anuncia o tema do nível seguinte
      const proximoNivel = i / C.NIVEIS.FAIXAS_POR_NIVEL + 1;
      if (proximoNivel <= C.NIVEIS.MAX) {
        const placa = SOR.temasRua.placaProximoTema(SOR.temasRua.doNivel(proximoNivel));
        placa.position.set(-6.2, 0, 0);
        placa.rotation.y = 0.2;
        parado.add(placa);
      }
      if (!SOR.modelos) return;
      for (const lado of [-1, 1]) {
        SOR.modelos.copia('bandeira').then((b) => {
          b.scale.setScalar(1.6);
          b.position.set(lado * (largura / 2 + 0.2), 0, 0);
          b.rotation.y = lado > 0 ? Math.PI : 0;
          b.traverse((o) => { if (o.isMesh) o.castShadow = true; });
          grupo.add(b);
        }).catch(() => {});
      }
      grupo.userData.nivelMeta = i / C.NIVEIS.FAIXAS_POR_NIVEL;
    },

    /**
     * Velocidade desejada de UM veículo: sorteada para cada um, por isso na
     * mesma estrada há veículos rápidos e lentos.
     */
    novaVelocidade(faixa) {
      const C = cfg();
      const fatorTipo = faixa.ciclovia ? aleatorio(...C.CICLOVIA.FATOR_VEL) : C.VEICULOS[faixa.tipoVeiculo].fatorVel;
      const v = aleatorio(this.dif.velMin, this.dif.velMax) * fatorTipo * faixa.fatorProg;
      const fatorNivel = 1 + ((faixa.nivel || this.nivel || 1) - 1) * C.NIVEIS.AUMENTO_VEL;
      return Math.min(C.VEL_MAX_ABSOLUTA, v * fatorNivel);
    },

    /** Tempo base (s) entre veículos que entram; ciclovias mais espaçadas. */
    intervaloBase(faixa) {
      const t = aleatorio(this.dif.intervaloMin, this.dif.intervaloMax) * this.progressao(faixa.indice).intervalo;
      return faixa.ciclovia ? t * cfg().CICLOVIA.FATOR_INTERVALO : t;
    },

    /** Símbolos de bicicleta pintados no piso (InstancedMesh: 1 desenho para todos). */
    criarSimbolosCiclovia() {
      const C = cfg();
      const R = recursos();
      const xs = [];
      for (let x = -C.ALCANCE_DETALHES; x <= C.ALCANCE_DETALHES; x += C.CICLOVIA.DISTANCIA_SIMBOLOS) xs.push(x + 1.5);
      const simbolos = new THREE.InstancedMesh(R.plano, R.simboloBicicleta, xs.length);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      const esc = new THREE.Vector3(1.1, 1.1, 1);
      xs.forEach((x, k) => simbolos.setMatrixAt(k, m.compose(new THREE.Vector3(x, 0.02, 0), q, esc)));
      simbolos.instanceMatrix.needsUpdate = true;
      return simbolos;
    },

    /**
     * Escolhe em que colunas há nenúfares. Garante sempre um caminho: num rio com várias
     * faixas seguidas, uma das colunas tem nenúfar em todas (as moedas vão por aí).
     */
    sortearNenufares(P) {
      const [nMin, nMax] = P ? P.nenufares : [cfg().RIO.NENUFARES_MIN, cfg().RIO.NENUFARES_MAX];
      const n = nMin + Math.floor(Math.random() * (nMax - nMin + 1));
      const colunas = new Set();
      // coluna do caminho garantido: a mesma da faixa de rio anterior (ou uma ao calhas na 1.ª)
      if (this.caminhoRio === null) this.caminhoRio = SOR.utils.escolherAleatorio([-1, 0, 1]);
      colunas.add(this.caminhoRio);
      while (colunas.size < n) colunas.add(SOR.utils.escolherAleatorio([-1, 0, 1]));
      return { colunas, garantida: this.caminhoRio };
    },

    adicionarVeiculo(faixa, x) {
      const tema = SOR.temasRua.doNivel(faixa.nivel || 1);
      const v = SOR.veiculos.criar(faixa.tipoVeiculo, tema.id);
      v.position.x = x;
      v.userData.velDesejada = this.novaVelocidade(faixa);
      v.userData.vel = v.userData.velDesejada;
      if (faixa.dir < 0) v.rotation.y = Math.PI; // os modelos estão virados para +x
      if (tema.neveNosCarros && ['carro', 'camiao'].includes(faixa.tipoVeiculo)) SOR.temasRua.neveNoVeiculo(v);
      faixa.grupo.add(v);
      faixa.carros.push(v);
      return v;
    },


    /* ======================= Animação (cada frame) ======================= */

    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = Math.min(dt, 100); // se o separador esteve escondido, não "salta" o tempo
      const C = cfg();
      const agora = performance.now();

      // Pausa automática quando o jogador sai da câmara
      if (this.estado === 'pausa') return; // congelado
      if (this.data.controlo === 'gestos' && this.estado === 'jogar' && agora - this.ultimaPoseT > C.SEM_JOGADOR_MS) {
        this.mudarEstado('pausa-auto', SOR.camara.porqueNaoVe());
      }
      if (this.estado === 'pausa-auto') {
        if (agora - this.ultimaPoseT < 100) {
          // O jogador voltou: contagem antes de continuar (e não é atingido durante ela)
          this.inicioContagem = agora;
          this.invulneravelAte = agora + C.CONTAGEM_MS + 500;
          this.mudarEstado('contagem', '3');
        }
        return;
      }

      if (this.estado === 'contagem') {
        const restante = C.CONTAGEM_MS - (agora - this.inicioContagem);
        const n = String(Math.ceil(restante / 1000));
        if (restante <= 0) {
          this.seletor.calibrar(); // a posição atual passa a ser o centro
          this.mudarEstado('jogar', ''); // (o detetor de gestos não recomeça: um joelho levantado mesmo no VAI! já conta)
          document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo: 'vai', texto: 'VAI!' } }));
        } else if (n !== this.mensagem) {
          this.mudarEstado('contagem', n);
        }
      }

      // O mundo mexe-se sempre (também na preparação e no fim: parece vivo)
      this.moverCarros(dt);
      this.animarParticulas(dt);
      this.ambiente.animar(dt, tempo, this.posAvatar);
      this.moverComboios(dt, agora);
      this.animarRios(tempo, dt);
      this.tesouros.animar(dt, tempo, this.estado === 'jogar');
      SOR.veiculos.animar(tempo);
      this.prepararVeiculos(agora);

      if (this.estado === 'jogar') {
        if (this.queda) this.animarQueda(dt);
        else {
          const apanhou = this.haColisao();
          if (apanhou) this.chocar(apanhou);
          if (!this.queda) this.verificarAgua(agora);
        }
        // Pisca enquanto está invulnerável (mas não a meio de uma animação: é para se ver)
        this.avatarEl.object3D.visible = !!this.queda || !!this.boneco().emAcao() || agora > this.invulneravelAte || Math.floor(agora / 100) % 2 === 0;
      }

      if (this.estado === 'montra') this.avancarMontra(dt);
      else this.moverAvatar(dt);
      this.posicionarCamara(dt, false);

    },

    /** Constrói aos poucos os modelos deste tema e do seguinte, para não faltar nenhum quando a faixa aparece. */
    prepararVeiculos(agora) {
      if (agora < (this.proximoModelo || 0)) return;
      this.proximoModelo = agora + 50;
      const nivel = this.nivel || 1;
      SOR.veiculos.preparar(SOR.temasRua.doNivel(nivel).id) || SOR.veiculos.preparar(SOR.temasRua.doNivel(nivel + 1).id);
    },

    moverCarros(dt) {
      if (this.tesouros.tem('gelo')) return; // congelados
      const C = cfg();
      const limite = C.LARGURA_CARROS / 2 + 1;
      for (const f of this.faixas.values()) {
        if (f.tipo !== 'estrada') continue;
        this.moverTransito(f, dt / 1000);
        // Remove os que saíram e cria novos na entrada
        f.carros = f.carros.filter((c) => {
          if (Math.abs(c.position.x) <= limite) return true;
          f.grupo.remove(c);
          return false;
        });
        f.proximoCarro -= dt;
        if (f.proximoCarro <= 0) {
          // Só entra se houver espaço atrás do último veículo
          const ultimo = f.carros[f.carros.length - 1];
          const entrada = -f.dir * limite;
          const espaco = ultimo ? f.dir * (ultimo.position.x - entrada) - ultimo.userData.metade - 1.5 : Infinity;
          if (espaco > 2 * C.TRANSITO.DISTANCIA_SEGURANCA) {
            this.adicionarVeiculo(f, entrada);
            f.proximoCarro = this.intervaloBase(f) * 1000;
          } else {
            f.proximoCarro = 300; // tenta outra vez daqui a pouco
          }
        }
      }
    },

    /**
     * Trânsito com velocidades individuais. A lista f.carros está ordenada da
     * frente para trás. Cada veículo tenta andar à sua velocidade desejada,
     * mas, se se aproximar do da frente, ajusta-se à velocidade dele
     * (controlo proporcional à distância) e trava. Nunca se sobrepõem.
     */
    moverTransito(f, s) {
      const T = cfg().TRANSITO;
      const d = f.dir;
      for (let k = 0; k < f.carros.length; k++) {
        const v = f.carros[k], u = v.userData;
        const frente = k > 0 ? f.carros[k - 1] : null;
        let alvo = u.velDesejada;
        if (frente) {
          const espaco = d * (frente.position.x - v.position.x) - u.metade - frente.userData.metade;
          if (espaco < T.DISTANCIA_SEGURANCA * 4) {
            alvo = Math.min(alvo, frente.userData.vel + (espaco - T.DISTANCIA_SEGURANCA) * 1.5);
          }
          alvo = Math.max(0, alvo);
        }
        // Acelera devagar, trava depressa
        const taxa = alvo > u.vel ? T.ACELERACAO : T.TRAVAGEM;
        u.vel += Math.sign(alvo - u.vel) * Math.min(Math.abs(alvo - u.vel), taxa * s);
        v.position.x += d * u.vel * s;
        if (frente) {
          // Segurança extra: nunca entra dentro do da frente
          const limiteX = frente.position.x - d * (u.metade + frente.userData.metade + 0.2);
          if (d * (v.position.x - limiteX) > 0) {
            v.position.x = limiteX;
            u.vel = Math.min(u.vel, frente.userData.vel);
          }
        }
      }
    },

    /**
     * Comboios: cada linha tem um temporizador. AVISO_MS antes de entrar, as
     * luzes do sinal piscam (o jogador tem tempo de reagir). Depois o comboio
     * atravessa a uma velocidade muito alta e desaparece.
     */
    moverComboios(dt, agora) {
      const K = cfg().COMBOIO;
      for (const f of this.faixas.values()) {
        if (f.tipo !== 'comboio') continue;
        if (f.comboio) {
          f.comboio.position.x += f.dir * K.VELOCIDADE * dt / 1000;
          if (f.som) f.som.object3D.position.set(f.comboio.position.x, 1, f.grupo.position.z);
          if (f.dir * f.comboio.position.x > K.LIMITE + f.comboio.userData.metade) {
            f.grupo.remove(f.comboio);
            f.comboio = null;
            this.largarSomComboio(f);
            f.proximoComboio = aleatorio(K.INTERVALO_MIN_MS, K.INTERVALO_MAX_MS) / (f.freqComboio || 1);
          }
        } else if (!this.tesouros.tem('gelo')) {
          f.proximoComboio -= dt;
          if (f.proximoComboio <= 0) {
            f.comboio = SOR.veiculos.criar('comboio');
            if (f.dir < 0) f.comboio.rotation.y = Math.PI;
            f.comboio.position.x = -f.dir * K.LIMITE;
            f.grupo.add(f.comboio);
            this.darSomComboio(f);
          }
        }
        // Luzes: piscam alternadamente durante o aviso e enquanto o comboio passa
        const aviso = f.comboio || f.proximoComboio <= (f.avisoMs || K.AVISO_MS);
        // Sino da passagem de nível quando o aviso começa (só para linhas perto do boneco)
        if (aviso && !f.avisoAnterior && Math.abs(f.indice - this.linha) <= 4 && this.estado === 'jogar') {
          document.dispatchEvent(new CustomEvent('sor-som', { detail: { nome: 'comboio' } }));
        }
        f.avisoAnterior = !!aviso;
        const fase = Math.floor(agora / 250) % 2;
        const M = recursos().m;
        for (const s of f.sinais) s.userData.luzes.forEach((l, k) => { l.material = aviso && fase === k ? M.luzAcesa : M.luzApagada; });
      }
    },

    /** Nenúfares a boiar devagar (só animação). */
    animarRios(tempo, dt = 16) {
      const A = cfg().NIVEIS.AFUNDAR;
      for (const f of this.faixas.values()) {
        if (f.tipo !== 'rio') continue;
        if (f.agua) f.agua.offset.x += f.corrente * dt / 1000 * 4; // a água corre
        // Lava: bolhas que sobem e rebentam (perto do jogador)
        if (SOR.temasRua.doNivel(f.nivel || 1).bolhas && Math.abs(f.indice - (this.linha || 0)) < 8 && Math.random() < dt / 260) {
          const bx = (Math.random() - 0.5) * 16, bz = f.grupo.position.z + (Math.random() - 0.5) * 1.0;
          for (let k = 0; k < 4; k++) {
            this.emitir(bx + (Math.random() - 0.5) * 0.2, 0.05, bz, (Math.random() - 0.5) * 0.6, 1.6 + Math.random() * 1.4, (Math.random() - 0.5) * 0.6,
              0.06 + Math.random() * 0.06, 650, Math.random() < 0.5 ? '#ffd23f' : '#ff7b1f', 5);
          }
        }
        for (const n of f.pads) {
          const af = n.userData.afunda;
          let y = Math.sin(tempo / 700 + n.userData.fase) * 0.015;
          n.rotation.z = 0;
          n.userData.submerso = false;
          if (af) {
            // ciclo: à tona → a tremer (aviso) → debaixo de água → volta
            const k = (tempo + af.fase) % af.ciclo;
            const fimTona = af.ciclo - A.DEBAIXO_MS - A.AVISO_MS;
            if (k > fimTona && k <= fimTona + A.AVISO_MS) {
              n.rotation.z = Math.sin(tempo / 30) * 0.12;   // treme
              y -= ((k - fimTona) / A.AVISO_MS) * 0.08;
            } else if (k > fimTona + A.AVISO_MS) {
              const d = (k - fimTona - A.AVISO_MS) / A.DEBAIXO_MS;
              y = -0.12 - Math.sin(d * Math.PI) * 0.2;        // desce e volta a subir
              n.userData.submerso = d > 0.08 && d < 0.92;
            }
          }
          n.position.y = y;
        }
      }
    },

    /**
     * Na água sem nenúfar (depois de o salto acabar): perde uma vida (se não estiver
     * invulnerável), afoga-se, gela, queima-se ou afunda-se no chocolate, conforme o tema,
     * e volta à última faixa segura.
     */
    verificarAgua(agora) {
      const f = this.faixas.get(this.linha);
      if (!f || f.tipo !== 'rio') return;
      if (agora - this.inicioPasso < cfg().DURACAO_PASSO_MS) return; // ainda no ar
      const pad = f.padPorColuna ? f.padPorColuna.get(this.coluna) : null;
      if (f.nenufares.has(this.coluna) && !(pad && pad.userData.submerso)) return;
      const acao = SOR.temasRua.doNivel(f.nivel || 1).queda;
      this.efeitoSalpicos(this.posAvatar.x, this.posAvatar.z, QUEDAS[acao].cores);
      if (this.tesouros.gastar('escudo')) { // a bolha atira-o de volta para a margem
        this.invulneravelAte = agora + cfg().INVULNERAVEL_MS;
        this.gritar('poder', ['BOING!'], 1.9);
        this.voltarPara(this.ultimaLinhaSegura);
        return;
      }
      if (agora >= this.invulneravelAte) this.tirarVida();
      this.gritar(acao, QUEDAS[acao].textos, QUEDAS[acao].alto);
      this.cair(acao, { voltarA: this.ultimaLinhaSegura });
    },

    /** O veículo em que o jogador está a tocar (ou nada). */
    haColisao() {
      const C = cfg();
      const f = this.faixas.get(this.linha);
      if (!f) return null;
      const x = this.posAvatar.x;
      const toca = (v) => Math.abs(v.position.x - x) < v.userData.metade + C.RAIO_JOGADOR;
      if (f.tipo === 'estrada') return f.carros.find(toca);
      return f.tipo === 'comboio' && f.comboio && toca(f.comboio) ? f.comboio : null;
    },

    moverAvatar(dt) {
      const C = cfg();
      const alvoX = this.queda ? this.queda.x : this.coluna * C.LARGURA_COLUNA; // caído: não muda de coluna
      const alvoZ = -this.linha * C.TAM_FAIXA;
      // Desvio lateral rápido; avanço com a duração do "passo"
      this.posAvatar.x += (alvoX - this.posAvatar.x) * SOR.utils.fatorSuavizacao(dt, 60);
      this.posAvatar.z += (alvoZ - this.posAvatar.z) * SOR.utils.fatorSuavizacao(dt, C.DURACAO_PASSO_MS / 3);
      // Desce do passeio para a estrada e para os rios (ALTURAS)
      const f = this.faixas.get(this.linha);
      const alvoY = !f ? 0 : f.tipo === 'relva' ? 0 : C.ALTURAS[f.tipo] + (f.tipo === 'estrada' ? 0 : 0.07);
      this.posAvatar.y += (alvoY - this.posAvatar.y) * SOR.utils.fatorSuavizacao(dt, 50);
      this.avatarEl.object3D.position.copy(this.posAvatar);
      this.chaoFundo.position.z = this.posAvatar.z;
    },

    /**
     * Câmara alta e na diagonal, a seguir um ponto um pouco à frente do boneco.
     * Posição e ponto seguido são suavizados; a orientação é calculada para
     * olhar sempre para esse ponto.
     */
    posicionarCamara(dt, imediato) {
      const cam = this.camaraEl.object3D;
      const C = cfg();
      const focoAlvo = new THREE.Vector3(this.posAvatar.x * 0.6, 0, this.posAvatar.z - C.CAMARA_FOCO_FRENTE);
      const posAlvo = focoAlvo.clone().add(new THREE.Vector3(...C.CAMARA_DESLOCAMENTO));
      if (imediato || !this.foco) {
        this.foco = focoAlvo.clone();
        cam.position.copy(posAlvo);
      } else {
        const k = SOR.utils.fatorSuavizacao(dt, 150);
        this.foco.lerp(focoAlvo, k);
        cam.position.lerp(posAlvo, k);
      }
      // A entidade da câmara olha para −z; lookAt() de um Group aponta +z ao alvo,
      // por isso apontamos ao ponto simétrico do foco.
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(this.foco));
      SOR.sombras.seguir(this.foco.x, this.foco.z - 4);
      // Tremer depois de um choque
      if (performance.now() < this.tremerAte) {
        cam.position.x += (Math.random() - 0.5) * 0.15;
        cam.position.y += (Math.random() - 0.5) * 0.15;
      }
    },

    /** Pontos para o ranking: faixas, moedas e níveis passados, a valer conforme a dificuldade. */
    totalDePontos() {
      const P = cfg().PONTOS, faixas = this.pontos || 0;
      const niveis = Math.floor(faixas / cfg().NIVEIS.FAIXAS_POR_NIVEL);
      return SOR.valer(faixas * P.faixa + (this.moedas || 0) * P.moeda + niveis * P.nivel, this.data.dificuldade);
    },

    enviarHud() {
      this.ultimoHud = performance.now();
      document.dispatchEvent(new CustomEvent('sor-hud', {
        detail: {
          jogo: 'estrada',
          estado: this.estado,
          faixas: this.pontos || 0,
          moedas: this.moedas || 0,
          pontos: this.totalDePontos(),
          linha: this.linha || 0, // onde o jogador está (pode recuar depois de um splash)
          nivel: this.nivel || 1,
          meta: (this.nivel || 1) * cfg().NIVEIS.FAIXAS_POR_NIVEL,
          vidas: this.vidas || 0,
          ganhou: this.estado === 'fim' && this.vidas > 0, // chegou ao fim do último nível
          mensagem: this.mensagem,
          dica: this.data.controlo === 'comando' ? 'Toca em ▲' : SOR.poses.modos[this.data.modo].dica,
        },
      }));
    },
  });
})();
