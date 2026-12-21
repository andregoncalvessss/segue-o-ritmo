/*
 * chuva.js — Mini jogo 3: "CHUVA DE COISAS" (apanhar e desviar com as mãos).
 *
 * O boneco está de FRENTE, como num espelho. Moedas e frutas caem de uma nuvem,
 * ao ritmo da música: apanham-se com as MÃOS DO BONECO (que imitam as do jogador).
 * As bombas não se tocam.
 *
 * Regras:
 *  - Só se apanha com a mão levantada (CHUVA.ALTURA_MIN_MAO) e acima da anca
 *    (CHUVA.ALTURA_MIN): com os braços em baixo não se apanha nada, é preciso
 *    levantar e esticar os braços (é esse o exercício).
 *  - Moeda ou fruta apanhada = pontos (+ bónus de combo). Tocar numa bomba = perde
 *    pontos e o combo. O que cai no chão perde-se, sem castigo.
 *  - Série com um número fixo de coisas e SEM vidas (como o Muro Maluco).
 *  - Funciona igual de pé e sentado (só conta a parte de cima do corpo).
 *  - Pausas como no Muro Maluco: telemóvel, tecla P/Esc ou sair da câmara.
 *
 * Uso:  <a-entity jogo-chuva="ativo: true; dificuldade: media"></a-entity>
 * Eventos emitidos: 'sor-hud' { jogo: 'chuva', ... }, 'sor-flash', 'sor-pedir-pausa'.
 */
(function () {
  const THREE = AFRAME.THREE;
  const cfg = () => SOR.config.CHUVA;
  const som = (nome) => { if (SOR.audio) SOR.audio.tocar(nome); };
  const flash = (texto) => document.dispatchEvent(new CustomEvent('sor-flash', { detail: { texto } }));

  /* ---------------- Objetos que caem ---------------- */
  const geoEsfera = new THREE.SphereGeometry(1, 16, 12);
  const geoCil = new THREE.CylinderGeometry(1, 1, 1, 10);
  const mats = {};
  const mat = (cor) => (mats[cor] = mats[cor] || new THREE.MeshToonMaterial({ color: new THREE.Color(cor) }));
  const brilho = (cor) => (mats['b' + cor] = mats['b' + cor] || new THREE.MeshBasicMaterial({ color: new THREE.Color(cor) }));

  function malha(geo, m, x, y, z, sx = 1, sy = 1, sz = 1) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  }

  /** Fruta de formas simples: maçã, laranja ou lima (cor + folha). */
  function fruta() {
    const g = new THREE.Group();
    const cor = SOR.utils.escolherAleatorio(['#ff3b3b', '#ff9f1c', '#9be564']);
    g.add(malha(geoEsfera, mat(cor), 0, 0, 0, 0.13, 0.125, 0.13));
    g.add(malha(geoCil, mat('#6b4f2a'), 0, 0.14, 0, 0.012, 0.06, 0.012));
    const folha = malha(geoEsfera, mat('#2a9d55'), 0.05, 0.16, 0, 0.05, 0.015, 0.025);
    folha.rotation.z = -0.5;
    g.add(folha);
    return g;
  }

  /** Bomba: esfera preta com rastilho e faísca a brilhar (forma E cor diferentes das coisas boas). */
  function bomba() {
    const g = new THREE.Group();
    g.add(malha(geoEsfera, mat('#1b1b1b'), 0, 0, 0, 0.14, 0.14, 0.14));
    g.add(malha(geoEsfera, mat('#5c636e'), 0.05, 0.06, 0.1, 0.035, 0.035, 0.02)); // reflexo
    g.add(malha(geoCil, mat('#8d5524'), 0, 0.17, 0, 0.02, 0.08, 0.02));
    const faisca = malha(geoEsfera, brilho('#ffb703'), 0, 0.23, 0, 0.045, 0.045, 0.045);
    g.add(faisca);
    g.userData.faisca = faisca;
    return g;
  }

  /** Moeda: modelo glTF (Kenney); enquanto não carrega, um disco dourado. */
  function moeda() {
    const g = new THREE.Group();
    const disco = malha(geoCil, mat('#ffd23f'), 0, 0, 0, 0.13, 0.03, 0.13);
    disco.rotation.x = Math.PI / 2;
    g.add(disco);
    if (SOR.modelos) {
      SOR.modelos.copia('moeda').then((obj) => {
        obj.scale.setScalar(0.65);
        obj.position.y = -0.14;
        g.remove(disco);
        g.add(obj);
      }).catch(() => {});
    }
    return g;
  }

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
      this.particulas = [];
      this.estado = 'inativo';
      this.maoE = new THREE.Vector3();
      this.maoD = new THREE.Vector3();

      // Nuvem de onde caem as coisas (glTF); enquanto não carrega, esferas brancas
      this.nuvem = new THREE.Group();
      this.nuvem.position.set(0, cfg().ALTURA_NUVEM, -1.2); // atrás do plano onde as coisas caem
      for (const [x, r] of [[-0.55, 0.35], [0, 0.45], [0.55, 0.35]]) this.nuvem.add(malha(geoEsfera, mat('#ffffff'), x, 0, 0, r * 1.3, r * 0.7, r));
      this.grupo.add(this.nuvem);
      if (SOR.modelos) {
        SOR.modelos.copia('nuvem').then((obj) => {
          this.nuvem.clear();
          obj.scale.set(2.6, 0.85, 1.2);
          obj.position.y = -0.35;
          this.nuvem.add(obj);
        }).catch(() => {});
        SOR.modelos.precarregar(['moeda']);
      }

      this.els = {
        painel: document.getElementById('painel-chuva'),
        apanhadas: document.getElementById('chuva-apanhadas'),
        pontos: document.getElementById('chuva-pontos'),
        combo: document.getElementById('chuva-combo'),
      };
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
      this.totalBons = this.sequencia.filter((t) => t !== 'bomba').length;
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

      if (!this.vistaOriginal) {
        this.vistaOriginal = {
          posicao: this.camaraEl.object3D.position.clone(),
          rotacao: this.camaraEl.object3D.quaternion.clone(),
          fov: this.camaraEl.getAttribute('camera').fov,
        };
      }
      this.camaraEl.setAttribute('camera', 'fov', C.CAMARA_FOV);
      this.posicionarCamara();
      this.grupo.visible = true;
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.visible = true;
      if (this.els.painel) this.els.painel.classList.remove('escondido');
      this.atualizarPainel();
      this.mudarEstado('preparar', 'Mostra-te à câmara, com os braços visíveis');
      // Emissores de som 3D criados já: os ficheiros carregam durante a preparação
      if (SOR.som3d && !this.sons) this.sons = { plim: SOR.som3d.criar('plim', { pai: this.el }), bomba: SOR.som3d.criar('bomba', { pai: this.el }) };
      this.prepararCorpo();
    },

    /** Ecrã PREPARA-TE (calibracao.js): a contagem só começa quando a câmara vê os braços. */
    prepararCorpo() {
      // Só com o telemóvel (modo comando): não há câmara para preparar. Os polegares mexem
      // os braços do boneco (corpo-comando.js); a contagem começa logo a seguir à explicação.
      if (this.data.controlo === 'comando') {
        this.mudarEstado('preparar', '📱 Polegar esquerdo = braço esquerdo · polegar direito = braço direito');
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
      if (this.vistaOriginal) {
        this.camaraEl.object3D.position.copy(this.vistaOriginal.posicao);
        this.camaraEl.object3D.quaternion.copy(this.vistaOriginal.rotacao);
        this.camaraEl.setAttribute('camera', 'fov', this.vistaOriginal.fov);
        this.vistaOriginal = null;
      }
      this.mudarEstado('inativo', '');
    },

    limpar() {
      for (const c of this.coisas) this.grupo.remove(c.obj);
      for (const p of this.particulas) this.grupo.remove(p.obj);
      this.coisas = [];
      this.particulas = [];
    },

    /** Sequência de tipos: as bombas nunca aparecem no início nem duas seguidas. */
    gerarSequencia() {
      const seq = [];
      for (let i = 0; i < this.dif.coisas; i++) {
        const podeBomba = i >= 3 && seq[i - 1] !== 'bomba';
        seq.push(podeBomba && Math.random() < this.dif.bombas ? 'bomba' : Math.random() < 0.5 ? 'moeda' : 'fruta');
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
      if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0);
      this.mudarEstado('contagem', '3');
    },

    mudarEstado(estado, mensagem, submensagem = '') {
      this.estado = estado;
      this.mensagem = mensagem;
      document.dispatchEvent(new CustomEvent('sor-hud', {
        detail: { jogo: 'chuva', estado, mensagem, submensagem, ritmo: estado === 'contagem' },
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
      dt = Math.min(dt, 100);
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
          if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0 + this.pausadoMs);
          this.mudarEstado('jogar', '');
          flash('VAI!');
        } else {
          const n = String(Math.ceil(restante / 1000));
          if (n !== this.mensagem) this.mudarEstado('retomar', n);
        }
      }

      const tj = this.t0 === null ? 0 : this.tempoJogo(this.pausaInicio !== null ? this.pausaInicio : agora);
      if (this.estado === 'contagem') {
        const batida = Math.floor(tj / this.msBatida);
        if (batida !== this.ultimaBatida) {
          this.ultimaBatida = batida;
          if (batida >= C.BATIDAS_CONTAGEM - 1) { this.mudarEstado('jogar', ''); flash('VAI!'); }
          else this.mudarEstado('contagem', String(C.BATIDAS_CONTAGEM - 1 - batida));
        }
      }

      if (this.estado === 'jogar') {
        if (agora - this.ultimaPoseT > C.SEM_JOGADOR_MS) {
          this.pausaInicio = agora;
          this.pausaLongaPedida = false;
          if (SOR.audio) SOR.audio.pararRitmo();
          this.mudarEstado('pausa-auto', 'Não te vejo! Volta para a frente da câmara');
        } else {
          this.atualizarCoisas(tj, agora);
        }
      }

      // A nuvem balança ao ritmo; partículas continuam a animar
      const fase = this.t0 === null ? 0 : (((tj % this.msBatida) + this.msBatida) % this.msBatida) / this.msBatida;
      const pulso = (this.estado === 'jogar' || this.estado === 'contagem') ? Math.exp(-fase * 6) : 0;
      this.nuvem.scale.setScalar(1 + 0.06 * pulso);
      this.animarParticulas(dt);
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

    atualizarCoisas(tj, agora) {
      const C = cfg();
      // Novas coisas, cada uma numa batida
      while (this.proxima < this.sequencia.length && tj >= this.saidaDe(this.proxima)) {
        const i = this.proxima++;
        const tipo = this.sequencia[i];
        const obj = tipo === 'bomba' ? bomba() : tipo === 'moeda' ? moeda() : fruta();
        const x = (Math.random() * 2 - 1) * C.ALCANCE_X;
        obj.position.set(x, C.ALTURA_NUVEM - 0.35, C.PLANO_Z);
        this.grupo.add(obj);
        // Som posicional (som-3d.js): "plim" (ou o chiar da bomba) do lado onde a coisa cai
        if (this.sons) {
          const P = SOR.config.SOM.POSICIONAL;
          SOR.som3d.tocarEm(tipo === 'bomba' ? this.sons.bomba : this.sons.plim, x * P.CHUVA_ALARGAR_X, C.ALTURA_NUVEM - 0.6, C.PLANO_Z);
        }
        this.coisas.push({ tipo, obj, x, saida: this.saidaDe(i), rodar: (Math.random() - 0.5) * 4 });
      }

      const temMaos = agora - this.ultimaPoseT < 300 && this.lerMaos();
      for (const c of [...this.coisas]) {
        const y = C.ALTURA_NUVEM - 0.35 - this.dif.velocidade * (tj - c.saida) / 1000;
        c.obj.position.y = y;
        c.obj.rotation.y += c.rodar * 0.016;
        if (c.obj.userData.faisca) c.obj.userData.faisca.scale.setScalar(0.035 + 0.02 * Math.abs(Math.sin(agora / 70)));

        // Apanhar (ou tocar na bomba): uma das mãos perto, acima da anca
        if (temMaos && y > C.ALTURA_MIN) {
          // Distância só no plano do ecrã (x, y): a profundidade estimada das mãos não conta
          const p = c.obj.position;
          // e só conta uma mão levantada (com o braço em baixo não se apanha nada)
          const perto = (m) => m.y >= C.ALTURA_MIN_MAO && Math.hypot(p.x - m.x, p.y - m.y) < C.RAIO_APANHAR;
          const toca = perto(this.maoE) || perto(this.maoD);
          if (toca) { this.tocar(c, agora); continue; }
        }
        if (y < -0.2) this.remover(c); // caiu no chão
      }
      this.atualizarPainel();
      if (this.proxima >= this.sequencia.length && this.coisas.length === 0) this.terminar();
    },

    tocar(c, agora) {
      const C = cfg();
      this.remover(c);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'chuva' } })); // (progresso.js: chegar lá com a mão conta, mesmo que seja uma bomba)
      if (c.tipo === 'bomba') {
        this.bombas++;
        this.combo = 0;
        this.pontos = Math.max(0, this.pontos - C.PONTOS.bomba);
        this.tremerAte = agora + 300;
        this.explosao(c.obj.position, ['#1b1b1b', '#ff5a5f', '#ffb703'], 14);
        flash('AU!');
        som('pow');
      } else {
        this.apanhadas++;
        this.combo++;
        this.melhorCombo = Math.max(this.melhorCombo, this.combo);
        this.pontos += C.PONTOS.coisa + (this.combo - 1) * C.PONTOS.combo;
        this.explosao(c.obj.position, c.tipo === 'moeda' ? ['#ffd23f', '#fff3b0'] : ['#7ae582', '#ffffff', '#ff9f1c'], 8);
        som(c.tipo === 'moeda' ? 'confirmar' : 'passo');
        document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 35 } })); // (modo comando: sente-se na mão)
        if (this.combo > 0 && this.combo % 5 === 0) { flash(`COMBO ×${this.combo}!`); som('perfeito'); }
      }
    },

    remover(c) {
      this.grupo.remove(c.obj);
      this.coisas = this.coisas.filter((x) => x !== c);
    },

    /** Pequenas esferas a saltar (feedback de apanhar / explosão). */
    explosao(pos, cores, n) {
      for (let k = 0; k < n; k++) {
        const o = malha(geoEsfera, brilho(cores[k % cores.length]), pos.x, pos.y, pos.z, 0.035, 0.035, 0.035);
        this.grupo.add(o);
        this.particulas.push({ obj: o, vida: 600, vel: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 1.5) });
      }
    },

    animarParticulas(dt) {
      const s = dt / 1000;
      for (const p of [...this.particulas]) {
        p.vida -= dt;
        p.vel.y -= 6 * s;
        p.obj.position.addScaledVector(p.vel, s);
        p.obj.scale.multiplyScalar(0.97);
        if (p.vida <= 0) {
          this.grupo.remove(p.obj);
          this.particulas = this.particulas.filter((x) => x !== p);
        }
      }
    },

    terminar() {
      if (SOR.audio) SOR.audio.pararRitmo();
      const r = this.totalBons ? this.apanhadas / this.totalBons : 0;
      const estrelas = r >= 0.85 ? 3 : r >= 0.55 ? 2 : r >= 0.25 ? 1 : 0;
      let recorde = '';
      if (SOR.recordes) {
        const reg = SOR.recordes.registar('chuva', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
        recorde = reg.novo ? ' · NOVO RECORDE! 🏆' : ` · Recorde: ${reg.melhor}`;
      }
      const bombas = this.bombas === 1 ? '1 bomba' : `${this.bombas} bombas`;
      this.mudarEstado('fim',
        `Apanhaste ${this.apanhadas} de ${this.totalBons} ${'★'.repeat(estrelas)}${'☆'.repeat(3 - estrelas)}`,
        `${this.pontos} pontos · tocaste em ${bombas} · melhor combo ${this.melhorCombo}${recorde}`);
    },

    /* ======================= Câmara e painel ======================= */
    posicionarCamara() {
      const C = cfg();
      const cam = this.camaraEl.object3D;
      cam.position.set(...C.CAMARA_POSICAO);
      if (performance.now() < this.tremerAte) {
        cam.position.x += (Math.random() - 0.5) * 0.08;
        cam.position.y += (Math.random() - 0.5) * 0.08;
      }
      const alvo = new THREE.Vector3(...C.CAMARA_ALVO);
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(alvo));
    },

    atualizarPainel() {
      const e = this.els;
      if (!e.painel) return;
      e.apanhadas.textContent = `${this.apanhadas || 0}/${this.totalBons || 0}`;
      e.pontos.textContent = this.pontos || 0;
      e.combo.textContent = this.combo >= 2 ? `COMBO ×${this.combo}` : '';
    },
  });
})();
