/*
 * jogo-corpo.js — O que é igual em todos os mini jogos em que o boneco imita o corpo.
 *
 * Trata da preparação (calibracao.js), da contagem ao ritmo da música, da pausa pedida, da pausa
 * automática quando se sai da câmara e do regresso com contagem. Cada jogo junta estas funções ao
 * seu componente e só escreve as suas regras (usado do voo.js em diante):
 *
 *   AFRAME.registerComponent('jogo-voo', {
 *     ...SOR.jogoDeCorpo({ id: 'voo', estilo: 'voo', cfg: () => SOR.config.VOO }),
 *     init() { this.iniciarBase(); … },
 *     comecar() { …; this.comecarBase(); },
 *     parar() { this.pararBase(); … },
 *     tick(tempo, dt) { const tj = this.avancar(performance.now()); … },
 *   });
 *
 * dois: true = joga-se a dois (bombeiros.js). estilo pode ser uma função, se a música depender da partida.
 * O cfg do jogo precisa de: BATIDAS_CONTAGEM, SEM_JOGADOR_MS, PAUSA_LONGA_MS, CONTAGEM_RETOMAR_MS e
 * DIFICULDADES com bpm. Estados: inativo, preparar, contagem, jogar, pausa, pausa-auto, retomar, fim.
 */
SOR.jogoDeCorpo = function ({ id, estilo, cfg, dois = false }) {
  const musica = () => (typeof estilo === 'function' ? estilo() : estilo);
  const vai = () => document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo: 'vai', texto: 'VAI!', lado: 0 } }));

  return {
    schema: {
      ativo: { type: 'boolean', default: false },
      dificuldade: { type: 'string', default: 'media', oneOf: ['facil', 'media', 'dificil'] },
      modo: { type: 'string', default: 'pe', oneOf: ['pe', 'sentado'] },
      controlo: { type: 'string', default: 'gestos', oneOf: ['gestos', 'comando'] },
    },

    update(antigo) {
      if (this.data.ativo && !antigo.ativo) this.comecar();
      if (!this.data.ativo && antigo.ativo) this.parar();
    },

    /** Jogar outra vez: desmonta tudo e volta a montar (senão ficavam dois cenários, um por cima do outro). */
    recomecar() { this.parar(); this.comecar(); },

    iniciarBase() {
      this.estado = 'inativo';
      this.aoReceberPose = (e) => this.receberPose(e.detail);
      document.addEventListener('sor-pose', this.aoReceberPose);
    },
    remove() { document.removeEventListener('sor-pose', this.aoReceberPose); },

    comecarBase() {
      this.dif = cfg().DIFICULDADES[this.data.dificuldade] || cfg().DIFICULDADES.media;
      this.msBatida = 60000 / this.dif.bpm;
      this.t0 = null;             // início da música (performance.now)
      this.pausadoMs = 0;         // tempo parado desde então
      this.pausaInicio = null;
      this.preparadoDesde = null;
      this.ultimaPoseT = performance.now();
      this.mudarEstado('preparar', 'Mostra-te à câmara, com os braços visíveis');
      this.prepararCorpo();
    },
    pararBase() {
      if (this.estado === 'preparar' && SOR.calibracao) SOR.calibracao.terminar();
      clearTimeout(this.esperaComando);
      if (SOR.audio) SOR.audio.pararRitmo();
      this.mudarEstado('inativo', '');
    },

    mudarEstado(estado, mensagem, submensagem = '', resultado) {
      this.estado = estado;
      this.mensagem = mensagem;
      document.dispatchEvent(new CustomEvent('sor-hud', {
        detail: { jogo: id, estado, mensagem, submensagem, resultado, ritmo: estado === 'contagem' },
      }));
    },

    /** Ecrã PREPARA-TE (calibracao.js): a contagem só começa quando a câmara vê os braços. */
    prepararCorpo() {
      if (this.data.controlo === 'comando') { // só com o telemóvel: os polegares são os braços (corpo-comando.js)
        this.mudarEstado('preparar', 'Polegar esquerdo = braço esquerdo · polegar direito = braço direito');
        clearTimeout(this.esperaComando);
        this.esperaComando = setTimeout(() => { if (this.estado === 'preparar') this.iniciarContagem(); }, 3000);
        return;
      }
      if (!SOR.calibracao) return;
      SOR.calibracao.iniciar({
        jogo: id, modo: this.data.modo, dois,
        aoPronto: () => { if (this.estado === 'preparar') this.iniciarContagem(); },
      });
    },

    iniciarContagem() {
      this.t0 = performance.now();
      this.pausadoMs = 0;
      this.ultimaBatida = -1;
      if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0, musica());
      this.mudarEstado('contagem', '3');
    },

    /* ---------------- Pausas ---------------- */
    pausar() {
      if (!['preparar', 'contagem', 'jogar', 'pausa-auto', 'retomar'].includes(this.estado)) return false;
      if (this.estado === 'preparar' && SOR.calibracao) SOR.calibracao.terminar();
      this.estadoAntesPausa = this.estado;
      if (this.pausaInicio === null && this.estado !== 'preparar') this.pausaInicio = performance.now();
      if (SOR.audio) SOR.audio.pararRitmo();
      this.mudarEstado('pausa', '');
      return true;
    },
    continuar() {
      if (this.estado !== 'pausa') return;
      this.ultimaPoseT = performance.now();
      if (this.estadoAntesPausa === 'preparar') { this.mudarEstado('preparar', this.mensagem || ''); this.prepararCorpo(); return; }
      if (this.estadoAntesPausa === 'contagem') { this.pausaInicio = null; this.iniciarContagem(); return; }
      this.inicioRetomar = performance.now();
      this.mudarEstado('retomar', '3');
    },

    receberPose({ pose, analise, t }) {
      if (this.estado === 'inativo') return;
      if (pose) this.ultimaPoseT = t;
      if (this.estado !== 'preparar' || SOR.calibracao) return; // (a preparação decide quando começa)
      if (!analise || !analise.temBracos) { this.preparadoDesde = null; return; }
      if (this.preparadoDesde === null) this.preparadoDesde = t;
      if (t - this.preparadoDesde >= 600) this.iniciarContagem();
    },

    /** Faz andar a contagem e as pausas. Devolve o tempo de jogo em ms (0 antes de a música começar). */
    avancar(agora) {
      const C = cfg();
      if (this.estado === 'pausa-auto') {
        if (agora - this.ultimaPoseT < 150) {
          this.inicioRetomar = agora;
          this.mudarEstado('retomar', '3');
        } else if (!this.pausaLongaPedida && agora - this.pausaInicio > C.PAUSA_LONGA_MS) {
          this.pausaLongaPedida = true;
          document.dispatchEvent(new CustomEvent('sor-pedir-pausa'));
        }
      }
      if (this.estado === 'retomar') {
        const restante = C.CONTAGEM_RETOMAR_MS - (agora - this.inicioRetomar);
        if (restante <= 0) {
          this.pausadoMs += agora - this.pausaInicio;
          this.pausaInicio = null;
          this.ultimaPoseT = agora;
          if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0 + this.pausadoMs, musica());
          this.mudarEstado('jogar', '');
          vai();
        } else {
          const n = String(Math.ceil(restante / 1000));
          if (n !== this.mensagem) this.mudarEstado('retomar', n);
        }
      }

      const tj = this.t0 === null ? 0 : (this.pausaInicio !== null ? this.pausaInicio : agora) - this.t0 - this.pausadoMs;
      if (this.estado === 'contagem') {
        const batida = Math.floor(tj / this.msBatida);
        if (batida !== this.ultimaBatida) {
          this.ultimaBatida = batida;
          if (batida >= C.BATIDAS_CONTAGEM - 1) { this.mudarEstado('jogar', ''); vai(); }
          else this.mudarEstado('contagem', String(C.BATIDAS_CONTAGEM - 1 - batida));
        }
      }
      if (this.estado === 'jogar' && agora - this.ultimaPoseT > C.SEM_JOGADOR_MS) {
        this.pausaInicio = agora;
        this.pausaLongaPedida = false;
        if (SOR.audio) SOR.audio.pararRitmo();
        this.mudarEstado('pausa-auto', SOR.camara.porqueNaoVe());
      }
      return tj;
    },

    /** Painel do topo: pontos, combo e a barra que acende as estrelas. e = elementos do jogo. */
    pintarPainel(e, { feito, conta, combo, cresceu }) {
      e.pontos.textContent = this.pontos;
      e.conta.textContent = conta;
      e.medidor.style.setProperty('--feito', feito);
      e.medidor.setAttribute('aria-valuenow', Math.round(feito * 100));
      e.medidor.querySelectorAll('.percurso-estrela').forEach((x, i) => {
        x.style.setProperty('--em', cfg().ESTRELAS[i]);
        x.classList.toggle('acesa', feito >= cfg().ESTRELAS[i]);
      });
      e.combo.textContent = `×${combo}`;
      e.combo.classList.toggle('visivel', combo >= 2);
      e.combo.dataset.nivel = Math.min(3, Math.floor(combo / 5));
      if (cresceu) { e.combo.classList.remove('salta'); void e.combo.offsetWidth; e.combo.classList.add('salta'); }
    },
  };
};

/** Medidas do corpo na imagem da câmara. Dão o mesmo perto ou longe dela. */
SOR.medidas = {
  ok: (k) => !!k && k.confidence >= SOR.config.CONFIANCA_MIN,

  /** Tamanho do corpo em píxeis (a altura do tronco ou, sentado, o que ela seria pela largura dos ombros); 0 = não se veem os ombros. */
  tamanho({ left_shoulder: oe, right_shoulder: od, left_hip: ae, right_hip: ad }) {
    const { ok } = this, { hypot, max } = Math;
    if (!ok(oe) || !ok(od)) return 0;
    const tronco = ok(ae) && ok(ad) ? hypot((oe.x + od.x - ae.x - ad.x) / 2, (oe.y + od.y - ae.y - ad.y) / 2) : 0;
    return max(hypot(oe.x - od.x, oe.y - od.y) * 1.35, tronco, 1);
  },

  /** O pulso de um lado ('left' ou 'right') ou, se não se vir, o cotovelo. */
  mao(pose, lado) { return [pose[`${lado}_wrist`], pose[`${lado}_elbow`]].find(this.ok); },

  /** Onde está cada braço: ['cima' | 'lado' | 'baixo' (o esquerdo), o mesmo para o direito]. Um que não se veja fica como estava. */
  zonas(pose, antes) {
    return [['left', 1], ['right', -1]].map(([lado, s], i) => {
      const o = pose[`${lado}_shoulder`], p = this.mao(pose, lado);
      if (!p) return antes[i];
      const ang = Math.atan2(o.y - p.y, s * (p.x - o.x)) * 180 / Math.PI;
      return ang > 42 ? 'cima' : ang > -28 ? 'lado' : 'baixo';
    });
  },
};

/**
 * Anel que se fecha sobre um alvo até à batida certa.
 *   const anel = SOR.anelDeRitmo();   cena.add(anel.g);
 *   anel.mostrar(x, y, z, raio, entra, cor, final);   entra = 0..1, a aparecer; final = raio em que fecha
 *   anel.esconder();
 */
SOR.anelDeRitmo = function () {
  const THREE = AFRAME.THREE, g = new THREE.Group();
  const aro = (grossura, cor, ordem) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, grossura, 8, 44), new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthTest: false, fog: false }));
    m.renderOrder = ordem;
    m.geometry.userData.propria = m.material.userData.proprio = true;
    g.add(m);
    return m;
  };
  const fixo = aro(0.03, '#ffffff', 1699), fora = aro(0.075, '#0d1430', 1700), dentro = aro(0.045, '#ffffff', 1701);
  g.visible = false;
  return {
    g,
    mostrar(x, y, z, raio, entra, cor, final = 0) {
      const k = entra * entra * (3 - 2 * entra);
      g.visible = true;
      g.position.set(x, y, z);
      fora.scale.setScalar(raio * (1.5 - 0.5 * k));
      dentro.scale.copy(fora.scale);
      dentro.material.color.set(cor);
      fora.material.opacity = dentro.material.opacity = k;
      fixo.visible = final > 0;
      fixo.scale.setScalar(final || 1);
      fixo.material.opacity = 0.6 * k;
    },
    esconder() { g.visible = false; },
  };
};
