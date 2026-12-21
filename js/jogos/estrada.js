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
 *  - Pontos = faixas avançadas. A velocidade sobe com os pontos.
 *  - Sem jogador na câmara → pausa automática (justo para o jogador).
 *  - Fim do jogo → botões "Jogar outra vez" e "Menu" (main.js), ou tecla R.
 *
 * Comunicação com o HUD (main.js) por eventos no document:
 *   'sor-hud'   { jogo, estado, pontos, vidas, mensagem, dica }
 *   'sor-flash' { texto }          (mensagem curta e grande)
 *
 * Os veículos e faixas são criados diretamente em three.js (e não com
 * <a-entity>), porque há dezenas a aparecer/desaparecer: é mais leve.
 * Os modelos dos veículos estão em veiculos.js (glTF no Passo 5).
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
      cone: new THREE.ConeGeometry(1, 1, 7),
      cil: new THREE.CylinderGeometry(1, 1, 1, 8),
      m: {
        relvaA: mat('#7bd389'), relvaB: mat('#6cc77c'), casa: mat('#94e3a6'),
        estrada: mat('#4a4e69'),
        tronco: mat('#8d5524'), folhas: mat('#2a9d55'),
        madeiraEscura: mat('#7f532b'), poste: mat('#5c636e'), branco: mat('#f4f4f4'),
        brita: mat('#9a8f82'), carril: mat('#b9bec6'),
        ciclovia: mat('#b0574a'),
        agua: mat('#5ec2f0'), nenufar: mat('#3fa34d'), nenufarClaro: mat('#5cc263'), flor: mat('#ff8fb1'),
        tufo: mat('#4fa85a'), florAmarela: mat('#ffd23f'),
        luzPoste: new THREE.MeshBasicMaterial({ color: '#fff3b0' }),
        linha: new THREE.MeshBasicMaterial({ color: '#f1f1f1' }),
        sombra: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }),
      },
      // Água dos rios: riscas mais claras sobre azul, que "correm" com a corrente
      texturaAgua: (() => {
        const tela = document.createElement('canvas');
        tela.width = 256; tela.height = 64;
        const c = tela.getContext('2d');
        c.fillStyle = '#3fb0ea'; c.fillRect(0, 0, 256, 64);
        c.fillStyle = 'rgba(255,255,255,0.28)';
        for (let k = 0; k < 9; k++) {
          const x = Math.random() * 256, y = 6 + Math.random() * 52, w = 30 + Math.random() * 50;
          c.fillRect(x, y, w, 3); c.fillRect(x - 256, y, w, 3);
        }
        c.fillStyle = 'rgba(20,90,150,0.25)';
        for (let k = 0; k < 6; k++) c.fillRect(Math.random() * 256, Math.random() * 64, 40 + Math.random() * 40, 2);
        const t = new THREE.CanvasTexture(tela);
        t.wrapS = THREE.RepeatWrapping;
        return t;
      })(),
      espuma: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }),
      circulo: new THREE.CircleGeometry(1, 20),
      disco: new THREE.CylinderGeometry(1, 1, 1, 22),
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

  /** Árvore decorativa (fora das colunas de jogo). */
  function criarArvore(x, z) {
    if (SOR.cenario && SOR.cenario.plantaAleatoria) {
      // as mesmas árvores e arbustos variados do mapa (pinheiros, bétulas, outono, arbustos…)
      const p = SOR.cenario.plantaAleatoria();
      p.g.position.set(x, 0, z);
      p.g.scale.setScalar(p.pequena ? 0.85 : 0.75 + Math.random() * 0.2);
      return p.g;
    }
    const R = recursos();
    const g = new THREE.Group();
    const h = aleatorio(1.2, 1.9);
    g.add(malha(R.cil, R.m.tronco, 0, 0.3, 0, 0.1, 0.6, 0.1));
    g.add(malha(R.cone, R.m.folhas, 0, 0.6 + h / 2, 0, h * 0.4, h, h * 0.4));
    const s = malha(R.circulo, R.m.sombra, -0.1, 0.025, -0.1, h * 0.4, h * 0.4, 1);
    s.rotation.x = -Math.PI / 2;
    g.add(s);
    g.position.set(x, 0, z);
    return g;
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
   * Linha de comboio: brita, travessas de madeira (InstancedMesh: 1 desenho)
   * e dois carris ao longo do eixo x.
   */
  function criarCarris(grupo) {
    const R = recursos();
    const C = cfg();
    const xs = [];
    for (let x = -C.ALCANCE_DETALHES; x <= C.ALCANCE_DETALHES; x += 0.8) xs.push(x);
    const travessas = new THREE.InstancedMesh(R.caixa, R.m.madeiraEscura, xs.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), esc = new THREE.Vector3(0.22, 0.05, 1.05);
    xs.forEach((x, k) => travessas.setMatrixAt(k, m.compose(new THREE.Vector3(x, 0.03, 0), q, esc)));
    travessas.instanceMatrix.needsUpdate = true;
    grupo.add(travessas);
    for (const z of [-0.32, 0.32]) grupo.add(malha(R.caixa, R.m.carril, 0, 0.08, z, C.LARGURA_MUNDO, 0.06, 0.06));
  }

  /**
   * Sinal de passagem de nível: poste, cruz branca e duas luzes vermelhas.
   * Cada sinal tem materiais próprios para as luzes poderem piscar.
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
    const luzes = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: '#4a1414' }));
    luzes.forEach((mat, k) => g.add(malha(R.esfera, mat, k ? 0.14 : -0.14, 1.08, 0.09, 0.07, 0.07, 0.04)));
    g.position.set(x, 0, z);
    g.userData.luzes = luzes;
    return g;
  }

  /** Nenúfar: disco verde (por vezes com uma flor). */
  function criarNenufar(x, raio, comFlor) {
    const R = recursos();
    const g = new THREE.Group();
    g.add(malha(R.disco, R.m.nenufar, 0, 0.03, 0, raio, 0.05, raio));
    g.add(malha(R.disco, R.m.nenufarClaro, 0, 0.06, 0, raio * 0.75, 0.01, raio * 0.75));
    if (comFlor) g.add(malha(R.esfera, R.m.flor, raio * 0.3, 0.1, -raio * 0.2, 0.09, 0.07, 0.09));
    g.position.x = x;
    g.userData.fase = Math.random() * Math.PI * 2;
    return g;
  }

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
      // do céu 360º atrás e dos lados das faixas (some no nevoeiro ao longe)
      this.chaoFundo = malha(recursos().plano, recursos().m.relvaB, 0, -0.08, 0, 200, 200, 1);
      this.chaoFundo.rotation.x = -Math.PI / 2;
      this.chaoFundo.material = recursos().m.relvaB.clone(); // muda de cor com o tema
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
          fog: { ...this.el.sceneEl.getAttribute('fog') },
        };
      }
      this.camaraEl.setAttribute('camera', 'fov', C.CAMARA_FOV);
      this.el.sceneEl.setAttribute('fog', { near: C.NEVOEIRO.perto, far: C.NEVOEIRO.longe });
      // Apaga faixas antigas
      this.calarComboios();
      for (const f of (this.faixas || new Map()).values()) this.mundo.remove(f.grupo);
      this.faixas = new Map();
      this.ultimaGerada = -1;
      this.relvasPorGerar = 3; // as primeiras faixas são seguras
      this.segTipo = null;      // tipo do segmento atual (estrada / comboio / rio)
      this.segRestantes = 0;
      this.nenufaresAnteriores = null;
      this.ultimaLinhaSegura = 0;

      this.linha = 0;
      this.coluna = 0;
      this.vidas = C.VIDAS;
      this.pontos = 0;
      this.nivel = 1;
      this.invulneravelAte = 0;
      this.tremerAte = 0;
      this.inicioPasso = -Infinity;
      this.posAvatar = new THREE.Vector3(0, 0, 0);
      this.ultimaPoseT = performance.now();
      this.gestor.reiniciar();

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
      this.chaoFundo.visible = false;
      this.ambiente.definir(null);
      for (const f of (this.faixas || new Map()).values()) this.mundo.remove(f.grupo);
      this.faixas = new Map();
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.visible = true;
      this.foco = null;
      if (this.vistaOriginal) {
        this.camaraEl.object3D.position.copy(this.vistaOriginal.posicao);
        this.camaraEl.object3D.quaternion.copy(this.vistaOriginal.rotacao);
        this.camaraEl.setAttribute('camera', 'fov', this.vistaOriginal.fov);
        this.el.sceneEl.setAttribute('fog', this.vistaOriginal.fog);
      }
      this.mudarEstado('inativo', '');
    },

    mudarEstado(estado, mensagem) {
      if (estado === 'fim') this.calarComboios();
      this.estado = estado;
      this.mensagem = mensagem;
      this.enviarHud();
    },

    /** Chamado por cada gesto confirmado. */
    avancar() {
      if (this.estado !== 'jogar') return;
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

    /** Salpicos de água ao cair ao rio. */
    efeitoSalpicos(x, z) {
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 2;
        this.emitir(x, 0.1, z, Math.cos(a) * v, 2.5 + Math.random() * 2.5, Math.sin(a) * v,
          0.06 + Math.random() * 0.06, 800, Math.random() < 0.6 ? '#bfe9ff' : '#ffffff');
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

    /** Chegou a uma meta: sobe de nível (veículos mais rápidos) e recupera uma vida. */
    subirNivel() {
      const N = cfg().NIVEIS;
      const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));
      emitir('sor-som', { nome: 'perfeito' });
      if (this.nivel >= N.MAX) {
        this.nivel = N.MAX;
        this.mudarEstado('fim', `Ganhaste! Completaste os ${N.MAX} níveis! 🏁`);
        return;
      }
      this.nivel++;
      this.efeitoConfettis();
      const vidaExtra = N.VIDA_EXTRA && this.vidas < cfg().VIDAS;
      if (vidaExtra) this.vidas++;
      const tema = SOR.temasRua.doNivel(this.nivel);
      this.aplicarTema(this.nivel);
      emitir('sor-flash', { texto: `NÍVEL ${this.nivel}: ${tema.nome.toUpperCase()} ${tema.emoji}${vidaExtra ? ' +❤️' : ''}` });
    },

    perderVida(texto) {
      const agora = performance.now();
      if (agora < this.invulneravelAte) return;
      this.vidas--;
      this.invulneravelAte = agora + cfg().INVULNERAVEL_MS;
      this.tremerAte = agora + 350;
      if (texto !== 'SPLASH!') this.efeitoEstrelas();
      document.dispatchEvent(new CustomEvent('sor-flash', { detail: { texto } }));
      if (this.vidas <= 0) {
        this.avatarEl.object3D.visible = true;
        this.mudarEstado('fim', `Fim do jogo! Avançaste ${this.pontos} faixas (nível ${this.nivel || 1}).`);
      } else {
        this.enviarHud();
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
        const i = ++this.ultimaGerada;
        if (this.eMeta(i)) {
          const anteriorMeta = this.faixas.get(i - 1);
          this.faixas.set(i, this.criarFaixa(i, 'relva', anteriorMeta ? anteriorMeta.tipo : 'relva'));
          continue;
        }
        let tipo;
        const P = this.progressao(i);
        if (this.relvasPorGerar > 0) {
          tipo = 'relva';
          this.relvasPorGerar--;
          if (this.relvasPorGerar === 0) {
            // Escolhe o próximo segmento e quantas faixas tem (mais difícil nos níveis altos)
            const S = cfg().SEGMENTOS;
            const pesos = { ...S, comboio: { peso: S.comboio.peso * P.comboio } };
            this.segTipo = sortearPorPeso(pesos);
            this.segRestantes = this.segTipo === 'estrada' ? 1 + Math.floor(Math.random() * (this.dif.maxEstradasSeguidas + P.extraEstradas))
              : this.segTipo === 'rio' ? 1 + Math.floor(Math.random() * P.maxRio)
              : 1;
            this.nenufaresAnteriores = null;
          }
        } else {
          tipo = this.segTipo;
          this.segRestantes--;
          if (this.segRestantes === 0) {
            const [rMin, rMax] = P.relvas;
            this.relvasPorGerar = rMin + Math.floor(Math.random() * (rMax - rMin + 1));
          }
        }
        const anterior = this.faixas.get(i - 1);
        this.faixas.set(i, this.criarFaixa(i, tipo, anterior ? anterior.tipo : 'relva'));
      }
    },

    apagarFaixasAtras() {
      for (const [i, f] of this.faixas) {
        if (i < this.linha - cfg().FAIXAS_ATRAS) {
          this.largarSomComboio(f);
          this.mundo.remove(f.grupo);
          this.faixas.delete(i);
        }
      }
    },

    criarFaixa(i, tipo, tipoAnterior) {
      const C = cfg();
      const R = recursos();
      const grupo = new THREE.Group();
      grupo.position.z = -i * C.TAM_FAIXA;
      this.mundo.add(grupo);

      // Tema do nível a que a faixa pertence (estrada-temas.js): muda a relva, o rio e as plantas
      const tema = SOR.temasRua.doNivel(this.nivelDaFaixa(i));
      const MT = SOR.temasRua.materiais(tema);
      const matChao = { estrada: MT.estrada, comboio: R.m.brita, rio: R.m.agua }[tipo] || (i % 2 ? MT.relvaA : MT.relvaB);
      const chao = malha(R.plano, matChao, 0, tipo === 'rio' ? -0.04 : 0, 0, C.LARGURA_MUNDO, C.TAM_FAIXA, 1);
      chao.rotation.x = -Math.PI / 2;
      grupo.add(chao);

      // Fronteira estrada/relva (do lado do jogador, z = +TAM/2): linha branca
      // contínua do lado da estrada e postes de luz do lado da relva
      const eEstrada = tipo === 'estrada', anteriorEstrada = tipoAnterior === 'estrada';
      if (eEstrada !== anteriorEstrada) {
        const zb = C.TAM_FAIXA / 2;
        const ladoFora = eEstrada ? 1 : -1; // para onde fica o lado que não é estrada (z)
        const linha = malha(R.plano, R.m.linha, 0, 0.02, zb - ladoFora * 0.14, C.LARGURA_MUNDO, 0.07, 1);
        linha.rotation.x = -Math.PI / 2;
        grupo.add(linha);
        // Berma do tema (neve, folhas, pedrinhas, rebuçados) do lado da relva
        const temaBerma = SOR.temasRua.doNivel(this.nivelDaFaixa(eEstrada ? i - 1 : i));
        SOR.temasRua.decorarBerma(temaBerma, grupo, zb + ladoFora * 0.12, C.ALCANCE_DETALHES * 2);
        if ((eEstrada ? tipoAnterior : tipo) === 'relva') {
          // Postes alternados entre a esquerda e a direita, a começar fora das colunas
          const desvio = aleatorio(0, C.DISTANCIA_POSTES);
          for (let x = 3.2 + desvio; x <= C.ALCANCE_DETALHES; x += C.DISTANCIA_POSTES) {
            const lado = Math.round(x / C.DISTANCIA_POSTES) % 2 ? 1 : -1;
            grupo.add(criarPoste(lado * x, zb + ladoFora * 0.45, -ladoFora));
          }
        }
      }

      const faixa = { indice: i, tipo, grupo, carros: [], nivel: this.nivelDaFaixa(i) };
      const P = this.progressao(i);
      if (tipo === 'rio') {
        // água a correr: cada rio com a sua textura (mesma imagem) e o seu sentido
        const tex = SOR.temasRua.texturaRio(tema);   // água, gelo, lava ou chocolate
        tex.repeat.set(C.LARGURA_MUNDO / 6, 1);
        chao.material = SOR.temasRua.materialRio(tema, tex);
        faixa.agua = tex;
        faixa.corrente = (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.05) * (tema.id === 'inverno' ? 0.3 : tema.id === 'fogo' ? 0.6 : 1);
        // espuma nas duas margens
        for (const zb of [-C.TAM_FAIXA / 2, C.TAM_FAIXA / 2]) {
          const e = malha(R.plano, R.espuma, 0, -0.02, zb - Math.sign(zb) * 0.06, C.LARGURA_MUNDO, 0.12, 1);
          e.rotation.x = -Math.PI / 2;
          grupo.add(e);
        }
      }

      if (tipo === 'relva' && this.eMeta(i)) this.decorarMeta(grupo, i);
      if (tipo === 'relva') {
        // "Casas" mais claras nas 3 colunas: mostram onde se pode pisar
        for (const c of [-1, 0, 1]) {
          const casa = malha(R.plano, MT.casa, c * C.LARGURA_COLUNA, 0.02, 0, 1.0, C.TAM_FAIXA * 0.8, 1);
          casa.rotation.x = -Math.PI / 2;
          grupo.add(casa);
        }
        // Tufos de relva e flores do tema (fora das colunas, para não confundir onde se pisa)
        SOR.temasRua.decorarRelva(tema, grupo, C.ALCANCE_DETALHES * 0.7);
        // Árvores de decoração, fora da zona de jogo
        for (let k = 0; k < C.ARVORES_POR_FAIXA; k++) {
          const lado = Math.random() < 0.5 ? -1 : 1;
          grupo.add(SOR.temasRua.criarPlanta(tema, lado * aleatorio(...C.ZONA_ARVORES), aleatorio(-0.1, 0.1)));
        }
      } else if (tipo === 'comboio') {
        criarCarris(grupo);
        // Sinais dos dois lados das colunas, na relva do lado do jogador
        faixa.sinais = [-1, 1].map((lado) => {
          const s = criarSinal(lado * 2.7, C.TAM_FAIXA / 2 + 0.35);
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
            const aviso = malha(R.circulo, new THREE.MeshBasicMaterial({ color: '#ff5a5f', transparent: true, opacity: 0.55, depthWrite: false }), 0, 0.005, 0, 0.62, 0.62, 1);
            aviso.rotation.x = -Math.PI / 2;
            n.add(aviso);
          }
          grupo.add(n);
          faixa.pads.push(n);
          faixa.padPorColuna.set(c, n);
        }
        // Nenúfares decorativos fora das colunas (não se chega lá)
        for (let k = 0; k < 8; k++) {
          const lado = Math.random() < 0.5 ? -1 : 1;
          const n = SOR.temasRua.criarPad(tema, lado * aleatorio(4.5, C.ALCANCE_DETALHES), aleatorio(0.25, 0.45), Math.random() < 0.25);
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
        faixa.ciclovia = Math.random() < C.CICLOVIA.PROBABILIDADE;
        faixa.tipoVeiculo = faixa.ciclovia ? 'bicicleta' : sortearTipoVeiculo();
        faixa.dir = Math.random() < 0.5 ? -1 : 1;
        faixa.fatorProg = Math.min(C.AUMENTO_VEL_MAX, 1 + i * C.AUMENTO_VEL_POR_FAIXA);
        if (faixa.ciclovia) {
          chao.material = R.m.ciclovia;
          grupo.add(this.criarSimbolosCiclovia());
        }
        // Já há veículos na estrada quando ela aparece (frente primeiro na lista)
        let x = -C.LARGURA_CARROS / 2 + aleatorio(0, 3);
        while (x < C.LARGURA_CARROS / 2) {
          const v = this.adicionarVeiculo(faixa, x);
          x += v.userData.vel * this.intervaloBase(faixa) + 2 * v.userData.metade + C.TRANSITO.DISTANCIA_SEGURANCA;
        }
        faixa.carros.sort((a, b) => faixa.dir * (b.position.x - a.position.x));
        faixa.proximoCarro = this.intervaloBase(faixa) * 1000;
      }
      return faixa;
    },

    /**
     * Velocidade desejada de UM veículo: sorteada para cada um, por isso na
     * mesma estrada há veículos rápidos e lentos.
     */
    /** Meta de nível: faixa aos quadrados (canvas) e bandeiras (modelo glTF) dos dois lados. */
    decorarMeta(grupo, i) {
      const C = cfg();
      if (!this.texMeta) {
        const tela = document.createElement('canvas');
        tela.width = 64; tela.height = 16;
        const c = tela.getContext('2d');
        for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) {
          c.fillStyle = (x + y) % 2 ? '#1d3557' : '#ffffff';
          c.fillRect(x * 8, y * 8, 8, 8);
        }
        this.texMeta = new THREE.CanvasTexture(tela);
        this.texMeta.colorSpace = THREE.SRGBColorSpace;
        this.texMeta.wrapS = THREE.RepeatWrapping;
        this.texMeta.magFilter = THREE.NearestFilter;
        this.texMeta.repeat.set(12, 1);
      }
      const largura = 4 * C.LARGURA_COLUNA + 2.4;
      // Placas pintadas no chão, dos dois lados: anunciam o tema do nível seguinte
      const proximoNivel = i / C.NIVEIS.FAIXAS_POR_NIVEL + 1;
      if (proximoNivel <= C.NIVEIS.MAX) {
        for (const lado of [-1, 1]) {
          const placa = SOR.temasRua.placaProximoTema(SOR.temasRua.doNivel(proximoNivel));
          placa.position.set(lado * 5.6, 0.035, 0);
          grupo.add(placa);
        }
      }
      const faixa = new THREE.Mesh(new THREE.PlaneGeometry(largura, 0.5), new THREE.MeshBasicMaterial({ map: this.texMeta }));
      faixa.rotation.x = -Math.PI / 2;
      faixa.position.set(0, 0.03, 0);
      grupo.add(faixa);
      if (!SOR.modelos) return;
      for (const lado of [-1, 1]) {
        SOR.modelos.copia('bandeira').then((b) => {
          b.scale.setScalar(1.6);
          b.position.set(lado * (largura / 2 + 0.2), 0, 0);
          b.rotation.y = lado > 0 ? Math.PI : 0;
          grupo.add(b);
        }).catch(() => {});
      }
      grupo.userData.nivelMeta = i / C.NIVEIS.FAIXAS_POR_NIVEL;
    },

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
     * Escolhe em que colunas há nenúfares. Garante sempre um caminho: num rio
     * com 2 faixas seguidas, pelo menos uma coluna tem nenúfar nas duas.
     */
    sortearNenufares(P) {
      const [nMin, nMax] = P ? P.nenufares : [cfg().RIO.NENUFARES_MIN, cfg().RIO.NENUFARES_MAX];
      const n = nMin + Math.floor(Math.random() * (nMax - nMin + 1));
      const colunas = new Set();
      // coluna do caminho garantido: a mesma do rio anterior (ou uma ao calhas no 1.º)
      const garantida = this.nenufaresAnteriores
        ? SOR.utils.escolherAleatorio([...this.nenufaresAnteriores])
        : SOR.utils.escolherAleatorio([-1, 0, 1]);
      colunas.add(garantida);
      while (colunas.size < n) colunas.add(SOR.utils.escolherAleatorio([-1, 0, 1]));
      this.nenufaresAnteriores = colunas;
      return { colunas, garantida };
    },

    adicionarVeiculo(faixa, x) {
      const v = SOR.veiculos.criar(faixa.tipoVeiculo);
      v.position.x = x;
      v.userData.velDesejada = this.novaVelocidade(faixa);
      v.userData.vel = v.userData.velDesejada;
      if (faixa.dir < 0) v.rotation.y = Math.PI; // os modelos estão virados para +x
      if (SOR.temasRua.doNivel(faixa.nivel || 1).neveNosCarros) SOR.temasRua.neveNoVeiculo(v);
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
        this.mudarEstado('pausa-auto', 'Não te vejo! Volta para a frente da câmara');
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
          this.gestor.reiniciar();
          this.mudarEstado('jogar', '');
          document.dispatchEvent(new CustomEvent('sor-flash', { detail: { texto: 'VAI!' } }));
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

      if (this.estado === 'jogar') {
        if (this.haColisao()) this.perderVida('POW!');
        if (this.estado === 'jogar') this.verificarAgua(agora);
        // Pisca enquanto está invulnerável
        this.avatarEl.object3D.visible = agora > this.invulneravelAte || Math.floor(agora / 100) % 2 === 0;
      }

      if (this.estado === 'montra') this.avancarMontra(dt);
      else this.moverAvatar(dt);
      this.posicionarCamara(dt, false);

    },

    moverCarros(dt) {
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
        } else {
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
        for (const s of f.sinais) {
          s.userData.luzes[0].color.set(aviso && fase === 0 ? '#ff2a2a' : '#4a1414');
          s.userData.luzes[1].color.set(aviso && fase === 1 ? '#ff2a2a' : '#4a1414');
        }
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
     * Na água sem nenúfar (depois de o salto acabar) → SPLASH: perde uma vida
     * (se não estiver invulnerável) e volta à última faixa segura.
     */
    verificarAgua(agora) {
      const f = this.faixas.get(this.linha);
      if (!f || f.tipo !== 'rio') return;
      if (agora - this.inicioPasso < cfg().DURACAO_PASSO_MS) return; // ainda no ar
      const pad = f.padPorColuna ? f.padPorColuna.get(this.coluna) : null;
      if (f.nenufares.has(this.coluna) && !(pad && pad.userData.submerso)) return;
      const linhaSegura = this.ultimaLinhaSegura;
      this.efeitoSalpicos(this.posAvatar.x, this.posAvatar.z);
      if (agora >= this.invulneravelAte) this.perderVida('SPLASH!');
      else document.dispatchEvent(new CustomEvent('sor-flash', { detail: { texto: 'SPLASH!' } }));
      this.linha = linhaSegura;
    },

    haColisao() {
      const C = cfg();
      const f = this.faixas.get(this.linha);
      if (!f) return false;
      const x = this.posAvatar.x;
      const toca = (v) => Math.abs(v.position.x - x) < v.userData.metade + C.RAIO_JOGADOR;
      if (f.tipo === 'estrada') return f.carros.some(toca);
      if (f.tipo === 'comboio') return !!f.comboio && toca(f.comboio);
      return false;
    },

    moverAvatar(dt) {
      const C = cfg();
      const alvoX = this.coluna * C.LARGURA_COLUNA;
      const alvoZ = -this.linha * C.TAM_FAIXA;
      // Desvio lateral rápido; avanço com a duração do "passo"
      this.posAvatar.x += (alvoX - this.posAvatar.x) * SOR.utils.fatorSuavizacao(dt, 60);
      this.posAvatar.z += (alvoZ - this.posAvatar.z) * SOR.utils.fatorSuavizacao(dt, C.DURACAO_PASSO_MS / 3);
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
      // Tremer depois de um choque
      if (performance.now() < this.tremerAte) {
        cam.position.x += (Math.random() - 0.5) * 0.15;
        cam.position.y += (Math.random() - 0.5) * 0.15;
      }
    },

    enviarHud() {
      this.ultimoHud = performance.now();
      document.dispatchEvent(new CustomEvent('sor-hud', {
        detail: {
          jogo: 'estrada',
          estado: this.estado,
          pontos: this.pontos || 0,
          nivel: this.nivel || 1,
          meta: (this.nivel || 1) * cfg().NIVEIS.FAIXAS_POR_NIVEL,
          vidas: this.vidas || 0,
          mensagem: this.mensagem,
          dica: this.data.controlo === 'comando' ? 'Toca em ▲' : SOR.poses.modos[this.data.modo].dica,
        },
      }));
    },
  });
})();
