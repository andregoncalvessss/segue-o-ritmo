/*
 * museu.js — Mini jogo 9: "MUSEU MALUCO" (correr no lugar e fazer de estátua).
 *
 * É de noite no museu e o esqueleto do dinossauro perdeu um osso. O boneco leva-lho às costas, sem o
 * guarda dar por nada. É o jogo "Um, dois, três, estátua!":
 *
 *  - Com o guarda de costas, corre-se: quanto mais depressa o corpo mexe (braços ou pernas), mais
 *    depressa o boneco anda.
 *  - "1, 2, 3": o guarda vai virar-se e a música vai parar. É preciso ficar quieto.
 *  - Enquanto ele olha, se alguma parte do corpo se mexer demasiado, o guarda apita e volta-se uns metros
 *    para trás. O anel no chão avisa: verde, amarelo, vermelho.
 *  - Quase sempre aparece uma estátua ao lado. Quem ficar na posição dela ganha mais.
 *  - Não há vidas: há um número fixo de rondas. A barra de cima são os metros até ao dinossauro.
 *  - Serve qualquer movimento: joga-se de pé, sentado (com os braços) ou com os polegares no telemóvel.
 *
 * As medidas são em "tamanhos" do corpo (a largura dos ombros ou a altura do tronco), para dar igual
 * estar perto ou longe da câmara. O cenário está em galeria.js; a contagem e as pausas em jogo-corpo.js.
 * Uso:  <a-entity jogo-museu="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, atan2, exp, floor, hypot, max, min, random, sin, PI } = Math;
  const cfg = () => SOR.config.MUSEU;
  const limitar = (v, a, b) => max(a, min(b, v));
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const CIMA = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), W = new THREE.Vector3();

  /** Pontos do corpo que se vigiam e quanto cada um se pode mexer em meio segundo (em tamanhos do corpo). */
  const PONTOS = {
    nose: 0.12, left_shoulder: 0.09, right_shoulder: 0.09, left_elbow: 0.1, right_elbow: 0.1, left_wrist: 0.15, right_wrist: 0.15,
    left_knee: 0.11, right_knee: 0.11, left_ankle: 0.13, right_ankle: 0.13,
  };
  const JANELA_MS = 500, mediana = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  // [braço esquerdo, braço direito], tal como se veem no ecrã
  const POSES = [['cima', 'cima'], ['lado', 'lado'], ['cima', 'baixo'], ['baixo', 'cima'], ['lado', 'baixo'], ['baixo', 'lado']];
  const POSES_DIFICEIS = [...POSES, ['cima', 'lado'], ['lado', 'cima']];

  function flash(tipo, texto, x, y, z) {
    document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado: Math.sign(x), pos: { x, y, z } } }));
  }

  function quepe() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('cilindro', '#27326f', [0, 0.17, 0], [0.272, 0.12, 0.272]); p('tronco', '#3f51b5', [0, 0.28, 0], [0.36, 0.13, 0.36], { rot: [PI, 0, 0] });
    p('cilindro', '#171c3d', [0, 0.13, 0.17], [0.235, 0.025, 0.2], { rot: [0.18, 0, 0] }); p('esfera', '#ffcf4a', [0, 0.25, 0.31], [0.055, 0.065, 0.025]);
    return SOR.fundir(g);
  }
  function lanterna() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('cilindro', '#3a4160', [0, 0.06, 0], [0.045, 0.26, 0.045]); p('tronco', '#ffcf4a', [0, 0.23, 0], [0.09, 0.12, 0.09], { rot: [PI, 0, 0] }); p('cilindro', '#fffbe0', [0, 0.295, 0], [0.078, 0.01, 0.078], { luz: true });
    return SOR.fundir(g);
  }

  /** Luz pintada por um shader numa folha de papel. Com a folha no chão, z vai de 0 (guarda) a 1 (atrás do jogador). */
  function luz(pintura, geo) {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { cor: { value: new THREE.Color() }, forca: { value: 0 } },
      vertexShader: 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vPos; uniform vec3 cor; uniform float forca; void main() { float k; ${pintura} gl_FragColor = vec4(cor * forca * k, 1.0); }`,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    geo.userData.propria = m.material.userData.proprio = true;
    m.renderOrder = 1600; // depois do fundo do ecrã
    m.visible = false;
    return m;
  }
  const luzNoChao = () => luz(`
      float meia = mix(0.07, 0.6, vPos.z), lado = abs(vPos.x) * 2.0;
      float feixe = smoothstep(meia, meia * 0.6, lado) * smoothstep(0.0, 0.05, vPos.z) * (1.0 - smoothstep(0.8, 1.0, vPos.z));
      float roda = 1.0 - smoothstep(0.72, 1.0, length(vec2(lado / 0.66, (vPos.z - 0.78) / 0.17)));
      k = 0.2 * feixe + 0.2 * roda;`, new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, 0.5));
  const clarao = () => luz('float d = length(vPos.xy) * 2.0; k = pow(max(0.0, 1.0 - d), 2.2) * 1.5 + smoothstep(0.3, 0.1, d);', new THREE.PlaneGeometry(1, 1));

  /** Transforma uma personagem em pedra: tons de cinzento, conforme a claridade de cada cor. */
  const ESCURA = new THREE.Color('#6a78b0'), CLARA = new THREE.Color('#dbe2fa'), C1 = new THREE.Color();
  const pedra = (c) => c.copy(C1.copy(ESCURA).lerp(CLARA, limitar(0.3 * c.r + 0.59 * c.g + 0.11 * c.b, 0, 1) ** 0.6));
  function petrificar(av) {
    for (const { malha } of av.pecas) pedra(malha.material.color);
    const c = new THREE.Color();
    for (const g of [av.cabeca, av.costas]) g.traverse((o) => {
      const cores = o.isMesh && o.geometry.attributes.color;
      if (!cores || !o.geometry.userData.propria) return;
      for (let i = 0; i < cores.count; i++) { pedra(c.fromBufferAttribute(cores, i)); cores.setXYZ(i, c.r, c.g, c.b); }
      cores.needsUpdate = true;
    });
  }

  AFRAME.registerComponent('jogo-museu', {
    ...SOR.jogoDeCorpo({ id: 'museu', estilo: 'museu', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = {
        painel: document.getElementById('painel-museu'), conta: document.getElementById('museu-metros'), pontos: document.getElementById('museu-pontos'),
        combo: document.getElementById('museu-combo'), medidor: document.getElementById('museu-medidor'), dica: document.getElementById('museu-dica'),
      };
      this.iniciarBase();
      this.baseReceberPose = this.receberPose;
      this.receberPose = (d) => { this.baseReceberPose(d); this.lerCorpo(d); };
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.msBatida = 60000 / this.dif.bpm;
      this.total = this.dif.metros;
      this.sortear();
      Object.assign(this, {
        corpo: { pontos: {}, tam: 0, t: 0 }, mexe: 0, zonas: ['baixo', 'baixo'], aVer: false, risco: 0, tempoRisco: 0, graca: 0,
        ronda: 0, fase: 'anda', contou: 0, metros: 0, maisLonge: 0, vel: 0, recuo: 0, livre: false, apanhado: false, imitou: 0, voltou: false,
        pontos: 0, combo: 0, melhorCombo: 0, certas: 0, imitadas: 0, correuRonda: 0, vezes: 0, chegou: 0, boneco: { v: 0, passo: 0, pedra: 0 }, saiEstatua: 0,
      });
      this.montar();
      this.grupo.visible = true;
      this.avatarEl.object3D.visible = true;
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.painel();
      this.comecarBase();
    },

    montar() {
      const C = cfg(), av = this.avatarEl.components['avatar-pose'];
      this.galeria = SOR.galeria.criar();
      this.efeitos = SOR.premios.efeitos();
      this.osso = SOR.galeria.osso();
      this.osso.position.set(0, 1.12, -0.27);
      this.osso.rotation.z = 0.75;
      av.raiz.add(this.osso);
      av.acao('museu', { ciclo: true, m: this.boneco });
      // Anel no chão: verde quando se está quieto, vermelho quase a ser apanhado
      this.anel = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.05, 8, 40).rotateX(PI / 2), new THREE.MeshBasicMaterial({ fog: false }));
      this.anel.position.y = 0.06;
      this.anel.geometry.userData.propria = this.anel.material.userData.proprio = true;
      this.anel.visible = false;
      // Guarda: um panda (ou a gata, se o panda for o jogador), com quepe e lanterna
      const el = document.createElement('a-entity');
      el.setAttribute('avatar-pose', { personagem: SOR.personagens.atual.id === 'panda' ? 'gato' : 'panda' });
      el.object3D.position.set(0, 0, C.GUARDA_Z);
      el.object3D.rotation.y = PI;
      this.el.appendChild(el);
      this.guarda = { el, x: 0, z: C.GUARDA_Z, giro: PI, fez: '', vestido: false, lanterna: lanterna(), quepe: quepe() };
      this.luz = luzNoChao();
      this.luz.scale.set(4, 1, 7);
      this.clarao = clarao(); // o brilho da lâmpada
      this.foco = SOR.feixe('#ffe7a0', 0.95, 5.2, { forca: 0.26 }); // holofote da estátua
      this.foco.quaternion.setFromUnitVectors(CIMA, V.set(0, -1, 0));
      this.foco.visible = false;
      const fila = SOR.personagens.LISTA.filter((p) => p.id !== SOR.personagens.atual.id).sort(() => random() - 0.5);
      this.estatuas = [0, 1, 2].map((i) => {
        const e = document.createElement('a-entity'), carro = SOR.galeria.pedestal();
        e.setAttribute('avatar-pose', { personagem: fila[i].id, soltas: 0.6 });
        e.object3D.visible = carro.visible = false;
        this.el.appendChild(e);
        this.grupo.add(carro);
        return { el: e, carro, y: -3, alvo: -3, pronta: false, x: 0 };
      });
      this.grupo.add(this.galeria.g, this.efeitos.g, this.anel, this.luz, this.clarao, this.foco);
      this.galeria.andar(0, this.total);
      this.devolver = SOR.vista.tomar({
        fov: C.CAMARA_FOV, near: 0.3, far: 90, ceu: false, chao: '#7f93ff', luz: { cor: '#cfd9ff', forca: 2 }, sol: { cor: '#fff0da', forca: 1.7 },
        nevoeiro: { type: 'linear', near: 16, far: 44, color: this.galeria.HORIZONTE },
      });
      const cam = this.camaraEl.object3D, [y, z] = C.CAMARA, [ay, az] = C.CAMARA_ALVO;
      cam.position.set(0, y, z);
      cam.lookAt(0, 2 * y - ay, 2 * z - az); // (as câmaras olham para −z: aponta-se o lado contrário)
      this.clarao.quaternion.copy(cam.quaternion);
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      const av = this.avatarEl.components['avatar-pose'];
      if (this.galeria) {
        SOR.libertar(this.osso);
        this.osso.removeFromParent();
        for (const o of [this.guarda.lanterna, this.guarda.quepe]) { SOR.libertar(o); o.removeFromParent(); }
        for (const e of [this.guarda, ...this.estatuas]) e.el.remove();
        this.galeria.libertar();
        this.efeitos.libertar();
        this.grupo.remove(this.galeria.g, this.efeitos.g);
        SOR.libertar(this.grupo);
        this.grupo.clear();
        this.galeria = this.efeitos = null;
        this.devolver();
      }
      av.acao(null);
    },

    /* ---------------- As rondas do guarda ---------------- */
    sortear() {
      const D = this.dif, entre = ([a, b]) => a + floor(random() * (b - a + 1)), poses = D.dificeis ? POSES_DIFICEIS : POSES;
      let b = cfg().BATIDAS_CONTAGEM - 1, antes = null, lado = random() < 0.5 ? -1 : 1;
      this.rondas = Array.from({ length: D.rondas }, (_, i) => {
        const olha = b + (i ? entre(D.anda) : D.anda[1]), fim = olha + entre(D.olha);
        let estatua = null;
        if (i > 0 && random() < D.imita) {
          do estatua = poses[floor(random() * poses.length)]; while (estatua === antes);
          antes = estatua;
          lado = -lado;
        }
        b = fim;
        return { conta: olha - 3, olha, fim, estatua, lado };
      });
    },

    /* ---------------- O corpo do jogador ---------------- */
    /** Quanto se mexe (tamanhos do corpo por segundo) e em que zona está cada braço. */
    lerCorpo({ pose, t }) {
      if (!pose || this.estado === 'inativo' || !this.corpo) return;
      const c = this.corpo, tam = SOR.medidas.tamanho(pose), dt = limitar(t - c.t, 8, 200);
      if (!tam) return;
      c.tam = c.tam ? c.tam + (tam - c.tam) * 0.12 : tam;
      c.t = t;
      const f = 1 - exp(-dt / 60), lento = 1 - exp(-dt / 170);
      for (const nome of Object.keys(PONTOS)) {
        const k = pose[nome];
        if (!SOR.medidas.ok(k)) continue;
        let m = c.pontos[nome];
        if (!m || t - m.visto > 400) m = c.pontos[nome] = { x: k.x, y: k.y, v: 0, antes: [] };
        const x = m.x + (k.x - m.x) * f, y = m.y + (k.y - m.y) * f;
        m.v += (hypot(x - m.x, y - m.y) / c.tam / (dt / 1000) - m.v) * lento;
        Object.assign(m, { x, y, visto: t });
        m.antes.push([t, x, y]);
        while (m.antes[0][0] < t - JANELA_MS) m.antes.shift();
      }
      const v = (a) => (c.pontos[a] && t - c.pontos[a].visto < 300 ? c.pontos[a].v : 0), par = (n) => (v(`left_${n}`) + v(`right_${n}`)) / 2;
      this.mexe = max(par('wrist'), par('elbow') * 1.6, par('knee') * 1.7, par('ankle') * 1.2, v('nose') * 2);
      this.zonas = SOR.medidas.zonas(pose, this.zonas);
    },

    /** Quão perto está de ser apanhado: 0 = quieto, 1 = uma parte do corpo mexeu-se demasiado.
     *  Conta a distância a que o ponto esteve, no último meio segundo, de onde está agora. É a mediana, por
     *  isso uma ou outra leitura errada da câmara não conta, e um braço cansado que desce devagar também não. */
    medirRisco() {
      const { pontos, tam } = this.corpo;
      let r = 0;
      for (const [nome, folga] of Object.entries(PONTOS)) {
        const m = pontos[nome];
        if (!m) continue;
        if (!this.aVer) m.antes.length = 0; // o que se mexeu antes de o guarda olhar não conta
        if (m.antes.length > 2 && performance.now() - m.visto < 300) r = max(r, mediana(m.antes.map(([, x, y]) => hypot(m.x - x, m.y - y))) / tam / (folga * this.dif.tolera));
      }
      this.aVer = true;
      return r;
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 100);
      const agora = performance.now(), tj = this.avancar(agora), t = tempo / 1000, batida = this.t0 === null ? tempo / this.msBatida : tj / this.msBatida;
      if (this.estado === 'pausa') return;
      const joga = this.estado === 'jogar';
      if (joga && !this.voltou) this.aoVoltar(tj);
      this.voltou = joga;
      if (joga && !this.chegou) this.vigiar(tj, dt);
      if (this.chegou) this.entregar(dt);
      this.correr(dt, joga && !this.chegou);
      this.mexerGuarda(dt, t);
      this.mexerEstatuas(dt);
      this.galeria.animar(t, dt, batida);
      this.efeitos.animar(dt);
    },

    /** Depois da contagem ou de uma pausa. Se o guarda estava a olhar, dá outra vez tempo para parar. */
    aoVoltar(tj) {
      if (this.fase !== 'olha') return;
      if (SOR.audio) SOR.audio.pararRitmo();
      this.aVer = false;
      this.graca = tj + this.dif.reacao + SOR.detetorPose.folga;
    },

    vigiar(tj, dt) {
      const b = tj / this.msBatida;
      let r = this.rondas[this.ronda];
      if (r && b >= r.fim && !this.livre) { this.acabarRonda(r); r = this.rondas[++this.ronda]; }
      if (!r && !this.livre) { this.terminar(); return; }
      const fase = this.livre || b < r.conta ? 'anda' : b < r.olha ? 'conta' : 'olha';
      if (fase !== this.fase) this.mudarFase(fase, r, tj);
      if (fase === 'conta') {
        const n = floor(b - r.conta) + 1;
        if (n !== this.contou) { this.contou = n; som('conta', n); flash('conta', String(n), 0, 2.75, cfg().GUARDA_Z); }
      }
      if (fase === 'olha' && !this.apanhado && floor(b) !== this.bateu) { this.bateu = floor(b); som('coracao', this.risco); }
      if (fase !== 'olha' || this.apanhado || tj < this.graca) { this.risco = max(0, this.risco - dt / 250); return; }
      this.risco += (min(1.5, this.medirRisco()) - this.risco) * min(1, dt / 90);
      this.tempoRisco = max(0, this.tempoRisco + (this.risco >= 1 ? dt : -dt));
      if (r.estatua && r.estatua.every((z, i) => z === this.zonas[i])) this.imitou += dt;
      if (this.tempoRisco > 250) this.apanhar();
    },

    mudarFase(fase, r, tj) {
      this.fase = fase;
      if (fase === 'conta') { this.contou = 0; if (r.estatua) this.chamarEstatua(r); }
      if (fase === 'olha') {
        Object.assign(this, { aVer: false, graca: tj + this.dif.reacao + SOR.detetorPose.folga, apanhado: false, imitou: 0, tempoRisco: 0 });
        if (SOR.audio) SOR.audio.pararRitmo();
        som('alto');
        flash('estatua', 'ESTÁTUA!', 0, 3, cfg().GUARDA_Z);
      }
      if (fase === 'anda') {
        if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0 + this.pausadoMs, 'museu');
        for (const e of this.estatuas) e.alvo = -3;
      }
    },

    acabarRonda(r) {
      const correu = this.correuRonda;
      this.correuRonda = 0;
      if (this.apanhado) return;
      if (correu < cfg().CORRER_MIN) { // ficou parado a ronda toda: assim também não se ganham pontos
        flash('corre', 'CORRE!', 0, 2.5, -1);
        document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto: 'O guarda virou as costas. Corre no lugar!', chave: 'museu-corre', repetirMs: 12000 } }));
        this.combo = 0;
        this.els.dica.classList.remove('guardada');
        return;
      }
      const C = cfg(), P = C.PONTOS, imitou = r.estatua && this.imitou > C.IMITAR_MS;
      this.certas++;
      this.combo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      let base = P.estatua + min(P.comboMax, this.combo - 1) * P.combo;
      if (imitou) {
        this.imitadas++;
        base += P.imitar;
        flash('perfeito', 'OBRA DE ARTE!', -r.lado * 0.5, 2.5, -1);
        som('ovacao');
        this.efeitos.estalar({ x: r.lado * 1.8, y: 1.9, z: -2.2 }, ['#ffd23f', '#ffffff', '#ffb627'], 18, 1.4);
      } else { flash('boa', 'BOA ESTÁTUA!', 0, 2.5, -1); som('boa'); }
      this.somar(base, { x: 0, y: 2.05, z: 0.3 }, imitou ? '#ffd23f' : '#ffffff', 1.5);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'museu' } }));
      if (this.certas >= 1) this.els.dica.classList.add('guardada');
      this.painel(true);
    },

    apanhar() {
      const C = cfg(), perda = min(this.pontos, SOR.valer(C.PONTOS.apanhado, this.data.dificuldade));
      this.apanhado = true;
      this.vezes++;
      this.combo = 0;
      this.pontos -= perda;
      this.recuo = C.RECUO;
      flash('apanhado', 'APANHADO!', 0, 2.5, -1);
      som('apito');
      if (perda) this.efeitos.numero(`-${perda}`, { x: 0.8, y: 1.9, z: 0.3 }, '#ff5a5f', 1.5);
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 220 } }));
      const av = this.avatarEl.components['avatar-pose'];
      av.acao('susto');
      setTimeout(() => { if (this.galeria && !this.chegou && this.estado !== 'fim') av.acao('museu', { ciclo: true, m: this.boneco }); }, 900);
      this.painel();
    },

    somar(base, onde, cor, tam) {
      const ganho = SOR.valer(base, this.data.dificuldade);
      this.pontos += ganho;
      this.efeitos.numero(`+${ganho}`, onde, cor, tam);
    },

    /* ---------------- Correr ---------------- */
    correr(dt, joga) {
      const C = cfg(), s = dt / 1000, [pouco, muito] = C.MEXER, podia = joga && !this.recuo && !(this.fase === 'olha' && this.aVer);
      const alvo = podia ? limitar((this.mexe - pouco) / (muito - pouco), 0, 1) : 0;
      this.vel += (alvo - this.vel) * min(1, dt / (alvo > this.vel ? 260 : 130));
      if (this.vel < 0.02) this.vel = 0;
      if (joga) {
        this.metros = min(this.total, this.metros + this.vel * C.VELOCIDADE * s);
        this.correuRonda += this.vel * C.VELOCIDADE * s;
        if (this.recuo > 0) { const d = min(this.recuo, 9 * s); this.recuo -= d; this.metros = max(0, this.metros - d); }
        const m = floor(this.metros);
        if (m > this.maisLonge) { this.pontos += SOR.valer(C.PONTOS.metro * (m - this.maisLonge), this.data.dificuldade); this.maisLonge = m; }
        if (m !== this.mostrado) { this.mostrado = m; this.painel(); }
        if (!this.livre && this.total - this.metros < C.SPRINT) this.libertarCaminho();
        if (this.metros >= this.total) this.chegar();
      }
      const b = this.boneco, passada = this.vel > 0.05 ? 0.55 + 0.45 * this.vel : 0;
      b.v = this.vel ? 0.35 + 0.65 * this.vel : 0;
      b.passo += passada * s * 17;
      b.pedra += ((this.fase === 'olha' && this.aVer && !this.apanhado && joga ? 1 - 0.8 * min(1, this.risco) : 0) - b.pedra) * min(1, dt / 110);
      this.galeria.andar(this.metros, this.total - this.metros);
      this.osso.position.y = 1.12 + 0.02 * sin(b.passo * 2);
      // Anel: do verde ao vermelho
      this.anel.visible = joga && this.fase === 'olha';
      if (this.anel.visible) {
        const r = this.apanhado ? 1 : min(1, this.risco);
        this.anel.material.color.set(r < 0.5 ? '#6fdc7c' : r < 0.8 ? '#ffd23f' : '#ff3d43');
        this.anel.scale.setScalar(1 + 0.12 * r + 0.03 * sin(performance.now() / 90) * r);
      }
    },

    /** Nos últimos metros o guarda adormece: é correr até ao dinossauro. */
    libertarCaminho() {
      this.livre = true;
      if (this.fase !== 'anda') this.mudarFase('anda');
      flash('corre', 'CORRE!', -0.7, 1.9, 0);
    },

    chegar() {
      const C = cfg(), sobram = this.rondas.length - this.ronda;
      this.chegou = 1;
      this.somar(C.PONTOS.chegada + C.PONTOS.ronda * max(0, sobram), { x: 0, y: 2.1, z: 0.3 }, '#ffd23f', 1.9);
      som('argola', 4);
      this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true });
      // O osso sai das costas e voa até à perna do dinossauro
      this.osso.updateWorldMatrix(true, false);
      this.voo = { de: this.osso.getWorldPosition(new THREE.Vector3()), v: 0 };
      this.grupo.add(this.osso);
      this.painel(true);
    },
    entregar(dt) {
      this.chegou += dt;
      const v = this.voo;
      if (v && v.v < 1) {
        v.v = min(1, v.v + dt / 850);
        this.osso.position.lerpVectors(v.de, this.galeria.falha(W), v.v);
        this.osso.position.y += 2.1 * sin(PI * v.v);
        this.osso.rotation.set(0, 0, 0.75 + v.v * 9);
        if (v.v === 1) {
          this.osso.visible = false;
          this.galeria.encaixar();
          this.efeitos.estalar({ x: W.x, y: W.y, z: W.z + 1 }, ['#ffd23f', '#ffffff', '#ff8fc8', '#4cc9f0'], 26, 2.2);
          flash('orquestra', 'OSSO ENTREGUE!', -1.2, 1.5, -1);
          som('ovacao'); som('rugido');
        }
      }
      if (this.chegou > C_FESTA && this.estado === 'jogar') this.terminar();
    },

    /* ---------------- Guarda, lanterna e estátuas ---------------- */
    mexerGuarda(dt, t) {
      const g = this.guarda, av = g.el.components['avatar-pose'], C = cfg();
      if (!av || !av.raiz) return;
      if (!g.vestido) { g.vestido = true; av.cabeca.add(g.quepe); av.raiz.add(g.lanterna); }
      const olha = this.fase === 'olha' && !this.livre, dorme = this.livre || this.estado === 'fim';
      const nome = dorme ? 'dormir' : olha ? (this.apanhado ? 'apontar' : 'vigiar') : this.fase === 'conta' ? 'desconfiar' : 'rondar';
      if (g.fez !== nome) { g.fez = nome; av.acao(nome, { ciclo: true }); }
      const f = (ms) => 1 - exp(-dt / ms);
      g.giro += ((olha ? 0 : dorme ? -0.7 : PI) - g.giro) * f(60);
      g.x += ((dorme ? 3 : 0.5 * sin(t * 0.7) * (this.fase === 'anda' ? 1 : 0)) - g.x) * f(dorme ? 260 : 200);
      g.z += ((dorme ? -3.4 : C.GUARDA_Z) - g.z) * f(300);
      g.el.object3D.position.set(g.x, 0.16 * max(0, sin(min(1, abs(g.giro % PI) / PI) * PI)), g.z);
      g.el.object3D.rotation.y = g.giro;
      // Lanterna na mão direita, apontada para onde aponta o antebraço
      const mao = av.juntas.maoDir.position;
      g.lanterna.position.copy(mao);
      g.lanterna.quaternion.setFromUnitVectors(CIMA, V.subVectors(mao, av.juntas.cotoveloDir.position).normalize());
      const u = this.luz.material.uniforms, u2 = this.clarao.material.uniforms, brilho = olha && g.giro < 0.5 ? 1 : 0;
      u.forca.value += (brilho - u.forca.value) * f(70);
      u2.forca.value = u.forca.value * (0.9 + 0.1 * sin(t * 23));
      this.luz.visible = this.clarao.visible = u.forca.value > 0.02;
      if (!this.luz.visible) return;
      g.lanterna.updateWorldMatrix(true, false);
      g.lanterna.localToWorld(this.clarao.position.set(0, 0.36, 0));
      const x = this.apanhado ? 0 : 0.7 * sin(t * 2.3); // varre a passadeira
      this.luz.position.set(g.x, 0.035, g.z + 0.7);
      this.luz.rotation.y = atan2(x - g.x, -g.z - 0.7);
      u.cor.value.set(this.apanhado || this.risco > 0.8 ? '#ff5a45' : '#ffe27a').convertLinearToSRGB();
      u2.cor.value.set('#fff3c0').convertLinearToSRGB();
    },

    chamarEstatua(r) {
      const e = this.estatuas[this.ronda % this.estatuas.length], av = e.el.components['avatar-pose'];
      if (!av || !av.raiz) return;
      if (!e.pronta) { e.pronta = true; petrificar(av); }
      e.x = r.lado * 1.85;
      e.alvo = 0;
      e.y = -2.6;
      av.acao('estatua', { ciclo: true, bracos: r.estatua });
      this.efeitos.puf({ x: e.x, y: 0.3, z: -2.6 }, ['#dfe5ff', '#b9c3ee']);
      flash('imita', 'IMITA!', e.x, 3.05, -3);
    },
    mexerEstatuas(dt) {
      let foco = null;
      for (const e of this.estatuas) {
        e.y += (e.alvo - e.y) * (1 - exp(-dt / 90));
        const visivel = e.y > -2.5;
        e.el.object3D.visible = e.carro.visible = visivel;
        if (!visivel) continue;
        e.el.object3D.position.set(e.x, e.y + 0.58, -3);
        e.el.object3D.rotation.y = -0.22 * e.x;
        e.carro.position.set(e.x, e.y, -3);
        if (e.alvo === 0) foco = e;
      }
      this.foco.visible = !!foco;
      if (foco) this.foco.position.set(foco.x, 5.2, -3);
    },

    /* ---------------- Fim e painel ---------------- */
    terminar() {
      const C = cfg(), taxa = this.chegou ? 1 : this.metros / this.total, m = floor(this.maisLonge);
      if (SOR.audio) SOR.audio.pararRitmo();
      const estrelas = C.ESTRELAS.filter((e) => taxa >= e).length;
      const recorde = SOR.recordes.registar('museu', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      if (estrelas) { if (!this.chegou) som('ovacao'); this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true }); }
      this.mudarEstado('fim', this.chegou ? 'Entregaste o osso ao dinossauro' : `Chegaste aos ${m} metros`,
        `${this.pontos} pontos, ${this.certas} boas estátuas, apanhado ${this.vezes} vezes`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Metros', `${m}/${this.total}`], ['Boas estátuas', this.certas], ['Iguais à estátua', this.imitadas]] });
    },

    painel(cresceu = false) {
      this.pintarPainel(this.els, { feito: this.chegou ? 1 : this.metros / this.total, conta: `${floor(this.metros)} m`, combo: this.combo, cresceu });
    },
  });
  const C_FESTA = 5200; // ms a ver o dinossauro a dançar, antes do resultado
})();
