/*
 * chuva.js — Mini jogo 3: "CHUVA DE COISAS" (apanhar e desviar com as mãos).
 *
 * O boneco está de FRENTE, como num espelho, na barraca de prémios de uma feira (feira.js).
 * Duas garras mostram o que vem a seguir e largam-no ao ritmo da música: apanha-se com as MÃOS
 * DO BONECO (que imitam as do jogador). As bombas não se tocam.
 *
 * Regras:
 *  - Só se apanha com a mão levantada (CHUVA.ALTURA_MIN_MAO) e acima da anca
 *    (CHUVA.ALTURA_MIN): com os braços em baixo não se apanha nada, é preciso
 *    levantar e esticar os braços (é esse o exercício).
 *  - Prémio, gelado, fruta ou moeda = pontos (+ bónus de combo). Tocar numa bomba = perde
 *    pontos e o combo. O que cai no chão perde-se, sem castigo.
 *  - Série com um número fixo de coisas e SEM vidas (como o Muro Maluco). A barra de cima
 *    enche com o que se apanha e acende as estrelas.
 *  - Funciona igual de pé e sentado (só conta a parte de cima do corpo).
 *  - Pausas como no Muro Maluco: telemóvel, tecla P/Esc ou sair da câmara.
 *
 * Uso:  <a-entity jogo-chuva="ativo: true; dificuldade: media"></a-entity>
 * Eventos emitidos: 'sor-hud' { jogo: 'chuva', ... }, 'sor-flash', 'sor-pedir-pausa'.
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, floor, max, min, random, sin, PI } = Math;
  const cfg = () => SOR.config.CHUVA;
  const som = (nome) => { if (SOR.audio) SOR.audio.tocar(nome); };
  const suave = (k) => { k = min(1, max(0, k)); return k * k * (3 - 2 * k); };
  const fase = (k, a, b) => min(1, max(0, (k - a) / (b - a))); // parte de k entre a e b
  /** Mensagem grande (mensagens.js). Com pos, fica desse lado, fora da zona onde as coisas caem. */
  function flash(tipo, texto, pos) {
    const lado = !pos ? 0 : pos.x < 0 ? -1 : 1;
    document.dispatchEvent(new CustomEvent('sor-flash', {
      detail: { tipo, texto, lado, pos: pos && { x: lado * (cfg().ALCANCE_X + 0.2), y: pos.y, z: pos.z } },
    }));
  }

  // Papelinhos ao apanhar, com as cores de cada coisa
  const CORES = {
    moeda: ['#ffd23f', '#fff3b0'], gelado: ['#ff8fc8', '#8be8c8', '#ffffff'], maca: ['#ff3b4e', '#7ae582'], melancia: ['#ff4d5e', '#2f9e54', '#ffffff'],
    presente: ['#4cc9f0', '#ffd23f'], urso: ['#f1b98a', '#ff8fc8', '#ffffff'], pato: ['#ffd23f', '#ff8c2e', '#ffffff'], bomba: ['#ff5a5f', '#ffb703', '#262a3f'],
  };
  const TAMANHO = 1.15;        // das coisas a cair, em relação ao modelo (premios.js)
  const PEGA = 0.19;           // m: do meio da coisa até à garra que a segura
  const CHAO_Y = 0.18, CHAO_MS = 420; // altura e duração do salto de uma coisa que ninguém apanhou

  /* ======================= Componente ======================= */
  AFRAME.registerComponent('jogo-chuva', {
    schema: {
      ativo: { type: 'boolean', default: false },
      dificuldade: { type: 'string', default: 'media', oneOf: ['facil', 'media', 'dificil'] },
      modo: { type: 'string', default: 'pe', oneOf: ['pe', 'sentado'] },
      controlo: { type: 'string', default: 'gestos', oneOf: ['gestos', 'comando'] },
    },

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.grupo.visible = false;
      this.el.object3D.add(this.grupo);
      this.coisas = [];
      this.estado = 'inativo';
      this.maoE = new THREE.Vector3();
      this.maoD = new THREE.Vector3();

      this.els = {
        painel: document.getElementById('painel-chuva'),
        apanhadas: document.getElementById('chuva-apanhadas'),
        pontos: document.getElementById('chuva-pontos'),
        combo: document.getElementById('chuva-combo'),
        medidor: document.getElementById('chuva-medidor'),
        dica: document.getElementById('chuva-dica'),
      };
      // Sombras no chão: mostram onde cada coisa vai cair
      this.sombras = Array.from({ length: 6 }, () => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshBasicMaterial({ color: '#3b0f2e', transparent: true, depthWrite: false }));
        m.rotation.x = -PI / 2;
        m.visible = false;
        this.grupo.add(m);
        return m;
      });
      this.aoReceberPose = (e) => this.receberPose(e.detail);
      document.addEventListener('sor-pose', this.aoReceberPose);
    },

    update(antigo) {
      if (this.data.ativo && !antigo.ativo) this.comecar();
      if (!this.data.ativo && antigo.ativo) this.parar();
    },

    remove() {
      document.removeEventListener('sor-pose', this.aoReceberPose);
      this.el.object3D.remove(this.grupo);
    },

    /* ======================= Ciclo de jogo ======================= */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.msBatida = 60000 / this.dif.bpm;
      this.sequencia = this.gerarSequencia();
      this.totalBons = this.sequencia.filter((c) => c.tipo !== 'bomba').length;
      if (!this.feira) this.montar();
      this.limpar();
      this.proxima = 0;
      this.apanhadas = 0;
      this.bombas = 0;
      this.pontos = 0;
      this.combo = 0;
      this.melhorCombo = 0;
      this.t0 = null;
      this.pausadoMs = 0;
      this.pausaInicio = null;
      this.preparadoDesde = null;
      this.ultimaPoseT = performance.now();
      this.tremerAte = 0;

      this.fimEm = null;
      this.posicionarCamara();
      this.grupo.visible = true;
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.visible = true;
      if (this.els.painel) this.els.painel.classList.remove('escondido');
      this.avatarEl.components['avatar-pose'].acao(null);
      this.els.dica.classList.remove('guardada');
      this.atualizarPainel();
      this.mudarEstado('preparar', 'Mostra-te à câmara, com os braços visíveis');
      // Emissores de som 3D criados já: os ficheiros carregam durante a preparação
      if (SOR.som3d && !this.sons) this.sons = { plim: SOR.som3d.criar('plim', { pai: this.el }), bomba: SOR.som3d.criar('bomba', { pai: this.el }) };
      this.prepararCorpo();
    },

    /** A feira só existe enquanto se joga: ao sair, o cenário e a câmara voltam ao que eram. */
    montar() {
      const C = cfg();
      this.feira = SOR.feira.criar();
      this.efeitos = SOR.premios.efeitos();
      this.grupo.add(this.feira.g, this.efeitos.g);
      this.devolver = SOR.vista.tomar({
        fov: C.CAMARA_FOV, near: 0.3, far: 80, ceu: false, chao: '#ffd9c0',
        nevoeiro: { type: 'linear', near: 12, far: 62, color: this.feira.HORIZONTE },
      });
      // Descansar as garras à espera da primeira coisa
      this.garraX = [-0.6, 0.6];
    },

    /** Ecrã PREPARA-TE (calibracao.js): a contagem só começa quando a câmara vê os braços. */
    prepararCorpo() {
      // Só com o telemóvel (modo comando): não há câmara para preparar. Os polegares mexem
      // os braços do boneco (corpo-comando.js); a contagem começa logo a seguir à explicação.
      if (this.data.controlo === 'comando') {
        this.mudarEstado('preparar', 'Polegar esquerdo = braço esquerdo · polegar direito = braço direito');
        clearTimeout(this.esperaComando);
        this.esperaComando = setTimeout(() => { if (this.estado === 'preparar') this.iniciarContagem(); }, 3000);
        return;
      }
      if (!SOR.calibracao) return;
      SOR.calibracao.iniciar({
        jogo: 'chuva', modo: this.data.modo,
        aoPronto: () => { if (this.estado === 'preparar') this.iniciarContagem(); },
      });
    },

    parar() {
      if (this.estado === 'preparar' && SOR.calibracao) SOR.calibracao.terminar();
      if (SOR.audio) SOR.audio.pararRitmo();
      this.limpar();
      this.grupo.visible = false;
      if (this.els.painel) this.els.painel.classList.add('escondido');
      if (this.feira) {
        this.grupo.remove(this.feira.g, this.efeitos.g);
        this.feira.libertar();
        this.efeitos.libertar();
        this.feira = this.efeitos = null;
        this.devolver();
      }
      this.avatarEl.components['avatar-pose'].acao(null);
      this.mudarEstado('inativo', '');
    },

    limpar() {
      for (const c of this.coisas) this.grupo.remove(c.obj);
      this.coisas = [];
      for (const m of this.sombras) m.visible = false;
      if (this.efeitos) this.efeitos.limpar();
    },

    /**
     * O que cai, e onde. As bombas nunca aparecem no início nem duas seguidas; as coisas boas
     * saem baralhadas (todas uma vez antes de repetir); cada uma cai longe da anterior.
     */
    gerarSequencia() {
      const seq = [], A = cfg().ALCANCE_X;
      let saco = [];
      for (let i = 0; i < this.dif.coisas; i++) {
        const antes = seq[i - 1];
        const bomba = i >= 3 && antes.tipo !== 'bomba' && random() < this.dif.bombas;
        if (!saco.length) saco = [...SOR.premios.BONS].sort(() => random() - 0.5);
        let x;
        do { x = (random() * 2 - 1) * A; } while (antes && abs(x - antes.x) < A * 0.45);
        seq.push({ tipo: bomba ? 'bomba' : saco.pop(), x });
      }
      return seq;
    },

    tempoJogo(agora) { return agora - this.t0 - this.pausadoMs; },
    /** A coisa i aparece numa batida, depois da contagem. */
    saidaDe(i) { return (cfg().BATIDAS_CONTAGEM + i * this.dif.batidasEntre) * this.msBatida; },

    iniciarContagem() {
      this.t0 = performance.now();
      this.pausadoMs = 0;
      this.ultimaBatida = -1;
      if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0, 'feira');
      this.mudarEstado('contagem', '3');
    },

    mudarEstado(estado, mensagem, submensagem = '', resultado) {
      this.estado = estado;
      this.mensagem = mensagem;
      document.dispatchEvent(new CustomEvent('sor-hud', {
        detail: { jogo: 'chuva', estado, mensagem, submensagem, resultado, ritmo: estado === 'contagem' },
      }));
    },

    /* ---------------- Pausas (iguais às do Muro Maluco) ---------------- */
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

    /* ======================= Entrada ======================= */
    receberPose({ pose, analise, t }) {
      if (this.estado === 'inativo') return;
      if (pose) this.ultimaPoseT = t;
      if (this.estado !== 'preparar' || SOR.calibracao) return; // (a preparação decide quando começa)
      if (!analise || !analise.temBracos) { this.preparadoDesde = null; return; }
      if (this.preparadoDesde === null) this.preparadoDesde = t;
      if (t - this.preparadoDesde >= 600) this.iniciarContagem();
    },

    /* ======================= Cada frame ======================= */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 100);
      const C = cfg();
      const agora = performance.now();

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
          if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0 + this.pausadoMs, 'feira');
          this.mudarEstado('jogar', '');
          flash('vai', 'VAI!');
        } else {
          const n = String(Math.ceil(restante / 1000));
          if (n !== this.mensagem) this.mudarEstado('retomar', n);
        }
      }

      const tj = this.t0 === null ? 0 : this.tempoJogo(this.pausaInicio !== null ? this.pausaInicio : agora);
      if (this.estado === 'contagem') {
        const batida = floor(tj / this.msBatida);
        if (batida !== this.ultimaBatida) {
          this.ultimaBatida = batida;
          if (batida >= C.BATIDAS_CONTAGEM - 1) { this.mudarEstado('jogar', ''); flash('vai', 'VAI!'); }
          else this.mudarEstado('contagem', String(C.BATIDAS_CONTAGEM - 1 - batida));
        }
      }

      if (this.estado === 'jogar') {
        if (agora - this.ultimaPoseT > C.SEM_JOGADOR_MS) {
          this.pausaInicio = agora;
          this.pausaLongaPedida = false;
          if (SOR.audio) SOR.audio.pararRitmo();
          this.mudarEstado('pausa-auto', SOR.camara.porqueNaoVe());
        } else {
          this.atualizarCoisas(tj, agora);
        }
      }

      if (this.estado === 'pausa') return; // tudo parado
      this.moverGarras(tj, agora);
      this.feira.animar(tempo / 1000, dt, this.t0 === null || this.estado === 'fim' ? tempo / this.msBatida : tj / this.msBatida);
      this.efeitos.animar(dt);
      this.posicionarCamara();
    },

    /** Posição das mãos do boneco no mundo (as esferas das mãos do avatar-pose). */
    lerMaos() {
      const av = this.avatarEl.components['avatar-pose'];
      if (!av || !av.juntas) return false;
      av.juntas.maoEsq.getWorldPosition(this.maoE);
      av.juntas.maoDir.getWorldPosition(this.maoD);
      return true;
    },

    /**
     * As regras contam em metros no plano do boneco (z = 0), tal como se vê no ecrã. As coisas
     * caem mais à frente, para nunca ficarem tapadas por ele: noSitio dá o ponto, à distância z,
     * que se vê por cima de (x, y); noEcra faz o contrário.
     */
    noSitio(alvo, x, y, z) {
      const [cx, cy, cz] = cfg().CAMARA_POSICAO, k = (cz - z) / cz;
      return alvo.set(cx + (x - cx) * k, cy + (y - cy) * k, z);
    },
    noEcra(v) {
      const [cx, cy, cz] = cfg().CAMARA_POSICAO, k = cz / (cz - v.z);
      return { x: cx + (v.x - cx) * k, y: cy + (v.y - cy) * k };
    },

    criarCoisa(tipo) {
      const o = SOR.premios.criar(tipo);
      o.scale.setScalar(TAMANHO);
      this.grupo.add(o);
      return o;
    },

    /**
     * As duas garras trabalham à vez: enquanto uma larga, a outra já mostra o que vem a seguir.
     * Cada uma sobe para trás do toldo, volta com a próxima coisa no sítio onde ela vai cair e
     * abre os dedos na batida.
     */
    moverGarras(tj, agora) {
      const C = cfg(), T = 2 * this.dif.batidasEntre * this.msBatida; // entre duas largadas da mesma garra
      this.feira.garras.forEach((garra, n) => {
        let i = this.proxima;
        if (i % 2 !== n) i++;
        const c = this.sequencia[i], comeca = this.t0 !== null && c && this.estado !== 'fim';
        const k = comeca ? 1 - (this.saidaDe(i) - tj) / T : 0; // 0 = largou a anterior, 1 = larga esta
        const antes = this.sequencia[i - 2] ? this.sequencia[i - 2].x : this.garraX[n];
        const x = comeca ? antes + (c.x - antes) * suave(fase(k, 0.16, 0.6)) : antes;
        const emBaixo = c ? max(1 - fase(k, 0.1, 0.32), suave(fase(k, 0.5, 0.82))) : 1 - fase((tj - this.saidaDe(i - 2)) / T, 0.1, 0.4);
        const treme = k > 0.86 && comeca ? sin(agora / 18) * 0.012 : 0; // está quase a largar
        const parada = i < 2 && k < 0.32; // ainda não trouxe nada
        this.noSitio(garra.g.position, x + treme, C.ALTURA_SAIDA, C.GARRAS_Z[n]).y += PEGA + 0.75 * (1 - (parada ? 0 : emBaixo));
        garra.g.rotation.z = comeca ? (c.x - antes) * 0.22 * sin(PI * fase(k, 0.16, 0.72)) : 0; // baloiça com o andamento
        garra.abrir(i < 2 ? 0 : fase(k, 0, 0.05) * (1 - fase(k, 0.3, 0.45)));
        // A coisa seguinte aparece quando a garra está escondida atrás do toldo
        if (comeca && !c.obj && k > 0.36) {
          c.obj = this.criarCoisa(c.tipo);
          this.coisas.push({ ...c, i, presa: true });
        }
        const presa = this.coisas.find((o) => o.i === i && o.presa);
        if (presa) presa.obj.position.copy(garra.g.position).add({ x: 0, y: -PEGA, z: 0 });
      });
    },

    atualizarCoisas(tj, agora) {
      const C = cfg();
      // Largar: cada coisa cai numa batida
      while (this.proxima < this.sequencia.length && tj >= this.saidaDe(this.proxima)) {
        const i = this.proxima++;
        let c = this.coisas.find((o) => o.i === i);
        if (!c) { // (o jogo engasgou e a garra não chegou a mostrá-la)
          c = { ...this.sequencia[i], i, obj: this.criarCoisa(this.sequencia[i].tipo) };
          this.coisas.push(c);
        }
        Object.assign(c, { presa: false, saida: this.saidaDe(i) });
        // Som posicional (som-3d.js): "plim" (ou o chiar da bomba) do lado onde a coisa cai
        if (this.sons) {
          const P = SOR.config.SOM.POSICIONAL;
          SOR.som3d.tocarEm(c.tipo === 'bomba' ? this.sons.bomba : this.sons.plim, c.x * P.CHUVA_ALARGAR_X, C.ALTURA_SAIDA, C.GARRAS_Z[i % 2]);
        }
      }

      // Só conta uma mão levantada: com os braços em baixo não se apanha nada
      const maos = agora - this.ultimaPoseT < 300 && this.lerMaos()
        ? [this.maoE, this.maoD].filter((m) => m.y >= C.ALTURA_MIN_MAO).map((m) => this.noEcra(m)) : [];
      for (const m of this.sombras) m.visible = false;
      let vezSombra = 0;
      for (const c of [...this.coisas]) {
        const { obj } = c, p = obj.position;
        const balanco = sin(agora / 260 + c.i * 2);
        if (obj.userData.roda === 'gira') obj.rotation.y = agora / 260; else obj.rotation.set(0, balanco * 0.35, balanco * 0.16);
        if (obj.userData.faisca) obj.userData.faisca.scale.setScalar(0.03 + 0.022 * abs(sin(agora / 60)));
        if (c.presa) continue;

        if (c.noChao) { // ninguém a apanhou: dá um saltinho e desaparece
          const k = (agora - c.noChao) / CHAO_MS;
          p.y = CHAO_Y + 0.2 * sin(PI * min(1, k));
          obj.scale.setScalar(TAMANHO * max(0.001, 1 - fase(k, 0.55, 1)));
          if (k >= 1) { this.efeitos.puf(p, c.tipo === 'bomba' ? ['#8a90a8', '#4a4f68'] : undefined); this.remover(c); }
          continue;
        }
        const y = C.ALTURA_SAIDA - this.dif.velocidade * (tj - c.saida) / 1000;
        this.noSitio(p, c.x, y, C.GARRAS_Z[c.i % 2]);
        const sombra = this.sombras[vezSombra++];
        if (sombra) {
          const perto = 1 - y / C.ALTURA_SAIDA; // escurece à medida que a coisa se aproxima
          sombra.visible = true;
          sombra.position.set(p.x, 0.03, p.z);
          sombra.scale.setScalar(0.6 + 0.5 * perto);
          sombra.material.opacity = 0.1 + 0.4 * perto;
        }

        // Apanhar (ou tocar na bomba): no ecrã, uma das mãos está perto da coisa, acima da anca
        if (y > C.ALTURA_MIN && maos.some((m) => Math.hypot(c.x - m.x, y - m.y) < C.RAIO_APANHAR)) { this.tocar(c, agora); continue; }
        if (p.y < CHAO_Y) c.noChao = agora;
      }
      if (this.proxima < this.sequencia.length || this.coisas.length) return;
      if (this.fimEm === null) this.fimEm = agora + C.FIM_ESPERA_MS; // deixa ver o último efeito
      else if (agora >= this.fimEm) this.terminar();
    },

    tocar(c, agora) {
      const C = cfg(), pos = c.obj.position;
      const av = this.avatarEl.components['avatar-pose'];
      this.remover(c);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'chuva' } })); // (progresso.js: chegar lá com a mão conta, mesmo que seja uma bomba)
      if (c.tipo === 'bomba') {
        this.bombas++;
        this.combo = 0;
        const perda = SOR.valer(C.PONTOS.bomba, this.data.dificuldade);
        this.pontos = max(0, this.pontos - perda);
        this.tremerAte = agora + 300;
        this.efeitos.estalar(pos, CORES.bomba, 26);
        this.efeitos.numero(`−${perda}`, pos, '#ff5a5f');
        av.acao('explodir');
        flash('falha', 'AU!', pos);
        som('pow');
      } else {
        this.apanhadas++;
        this.combo++;
        this.melhorCombo = max(this.melhorCombo, this.combo);
        const ganho = SOR.valer(C.PONTOS.coisa + (this.combo - 1) * C.PONTOS.combo, this.data.dificuldade);
        this.pontos += ganho;
        this.efeitos.estalar(pos, CORES[c.tipo], 12);
        this.efeitos.numero(`+${ganho}`, pos);
        av.acao('toque');
        som(c.tipo === 'moeda' ? 'moeda' : 'apanhar');
        document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 35 } })); // (modo comando: sente-se na mão)
        const festa = this.combo % 5 === 0;
        this.feira.festejar(festa ? 2 : 0.45);
        if (festa) { flash('perfeito', `COMBO ×${this.combo}!`, pos); som('perfeito'); }
        if (this.apanhadas >= 3) this.els.dica.classList.add('guardada');
      }
      this.atualizarPainel(c.tipo !== 'bomba');
    },

    remover(c) {
      this.grupo.remove(c.obj);
      this.coisas = this.coisas.filter((x) => x !== c);
    },

    terminar() {
      const C = cfg();
      if (SOR.audio) SOR.audio.pararRitmo();
      const r = this.totalBons ? this.apanhadas / this.totalBons : 0;
      const estrelas = C.ESTRELAS.filter((e) => r >= e).length;
      const recorde = SOR.recordes.registar('chuva', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      const bombas = this.bombas === 1 ? '1 bomba' : `${this.bombas} bombas`;
      if (estrelas) { this.feira.festejar(2); this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true }); som('ovacao'); }
      this.mudarEstado('fim',
        `Apanhaste ${this.apanhadas} de ${this.totalBons}`,
        `${this.pontos} pontos, tocaste em ${bombas}, melhor combo ${this.melhorCombo}`,
        { estrelas, pontos: this.pontos, recorde,
          dados: [['Apanhaste', `${this.apanhadas}/${this.totalBons}`], ['Melhor combo', `×${this.melhorCombo}`], ['Bombas', this.bombas]] });
    },

    /* ======================= Câmara e painel ======================= */
    posicionarCamara() {
      const C = cfg();
      const cam = this.camaraEl.object3D;
      cam.position.set(...C.CAMARA_POSICAO);
      if (performance.now() < this.tremerAte) {
        cam.position.x += (random() - 0.5) * 0.08;
        cam.position.y += (random() - 0.5) * 0.08;
      }
      const alvo = new THREE.Vector3(...C.CAMARA_ALVO);
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(alvo));
    },

    /** cresceu: o combo dá um salto. */
    atualizarPainel(cresceu = false) {
      const e = this.els, total = this.totalBons || 1, feito = this.apanhadas / total;
      e.pontos.textContent = this.pontos;
      e.apanhadas.textContent = `${this.apanhadas}/${this.totalBons}`;
      e.medidor.style.setProperty('--feito', feito);
      e.medidor.setAttribute('aria-valuenow', Math.round(feito * 100));
      e.medidor.querySelectorAll('.percurso-estrela').forEach((x, i) => {
        x.style.setProperty('--em', cfg().ESTRELAS[i]);
        x.classList.toggle('acesa', feito >= cfg().ESTRELAS[i]);
      });
      e.combo.textContent = `×${this.combo}`;
      e.combo.classList.toggle('visivel', this.combo >= 2);
      e.combo.dataset.nivel = min(3, floor(this.combo / 5));
      if (cresceu) { e.combo.classList.remove('salta'); void e.combo.offsetWidth; e.combo.classList.add('salta'); }
    },
  });
})();
