/*
 * voo.js — Mini jogo 5: "VOO DAS ARGOLAS" (voar com os braços).
 *
 * O boneco voa dentro de um avião de cartão, por cima de um mar cheio de ilhas, e as asas são os
 * braços do jogador:
 *   - braços abertos = em frente;
 *   - inclinar (um braço em cima e o outro em baixo) = virar para o lado do braço de baixo;
 *   - os dois para cima = subir; os dois para baixo = descer.
 *
 * Regras:
 *  - Atravessar as argolas, uma a cada 4 batidas da música. Seguidas valem cada vez mais, e passar
 *    mesmo pelo meio ("em cheio") dá mais uns pontos. Falhar uma só acaba o combo.
 *  - As estrelas pequenas mostram o caminho até à argola seguinte.
 *  - As nuvens de trovoada dão um choque: tiram pontos e o combo.
 *  - Série com um número fixo de argolas e SEM vidas. A barra de cima acende as estrelas.
 *  - Só conta a parte de cima do corpo: joga-se igual de pé, sentado ou com os polegares no telemóvel.
 *
 * O cenário está em ilhas.js, o avião em aviao.js e a contagem e as pausas em jogo-corpo.js.
 * Uso:  <a-entity jogo-voo="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, exp, floor, hypot, max, min, random, sign, sin, PI } = Math;
  const cfg = () => SOR.config.VOO;
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const CORES = ['#ff5a5f', '#ff9f1c', '#ffd23f', '#6fdc7c', '#4cc9f0', '#b48cff', '#ff8fc8'];
  const MEIO = 1.15;            // m: dos pés do boneco ao meio do corpo, que é o que conta para acertar
  const FIM_PISTA = 5.2;        // m: onde acabam as tábuas da pista (ilhas.js)
  const ARRANQUE = 0.8;         // s: tempo que o avião demora a ganhar velocidade
  const A_VISTA = 5, LUGARES = 7; // argolas que se veem à frente; malhas que vão rodando entre elas
  const N_ESTRELAS = 14, N_NUVENS = 3;

  /** Inclinação dos braços → velocidade (−1 a 1): nada até à folga, tudo a partir de cheio. */
  const curva = (v, [folga, cheio]) => sign(v) * min(1, max(0, (abs(v) - folga) / (cheio - folga))) ** 1.15;

  function flash(tipo, texto, pos) {
    document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado: pos.x > 0 ? 1 : -1, pos } }));
  }

  /* ======================= Peças ======================= */
  function argola(raio) {
    const g = new THREE.Group();
    const cor = new THREE.MeshToonMaterial();
    const aro = new THREE.Mesh(new THREE.TorusGeometry(raio, 0.17, 12, 44), cor);
    const contorno = new THREE.Mesh(new THREE.TorusGeometry(raio, 0.225, 10, 44), new THREE.MeshBasicMaterial({ color: '#0d1430', side: THREE.BackSide }));
    const riscas = new THREE.Group(), p = SOR.pincel(riscas), arco = new THREE.TorusGeometry(raio, 0.178, 12, 6, PI / 12);
    for (let i = 0; i < 8; i++) p(arco, '#ffffff', [0, 0, 0], 1, { rot: [0, 0, (i / 8) * PI * 2] });
    SOR.fundir(riscas, { volume: false });
    arco.dispose();
    for (const m of [aro, contorno]) m.geometry.userData.propria = m.material.userData.proprio = true;
    g.add(aro, contorno, riscas);
    g.visible = false;
    return { g, cor };
  }

  function trovoada() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    for (const [x, y, z, r] of [[-0.72, -0.05, 0, 0.55], [0, 0.22, 0, 0.78], [0.74, 0, 0, 0.6], [-0.3, -0.2, 0.25, 0.55], [0.35, -0.22, 0.25, 0.55]]) p('esfera', '#5d6684', [x, y, z], [r, r * 0.82, r * 0.8]);
    for (const l of [-1, 1]) { // olhos zangados
      p('esfera', '#ffffff', [l * 0.27, 0.08, 0.72], [0.15, 0.18, 0.07]);
      p('bolinha', '#1d2238', [l * 0.23, 0.05, 0.79], [0.07, 0.09, 0.03]);
      p('caixa', '#2d3350', [l * 0.27, 0.3, 0.74], [0.36, 0.09, 0.08], { rot: [0, 0, l * 0.42] });
    }
    p('caixa', '#1d2238', [0, -0.24, 0.79], [0.3, 0.06, 0.04]);
    SOR.fundir(g);
    const raio = SOR.flutuante('raio', '#ffd23f');
    raio.scale.setScalar(0.34);
    raio.position.set(0, -0.95, 0.1);
    g.add(raio);
    g.userData.raio = raio;
    g.visible = false;
    return g;
  }

  /* ======================= Componente ======================= */
  AFRAME.registerComponent('jogo-voo', {
    ...SOR.jogoDeCorpo({ id: 'voo', estilo: 'voo', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = {
        painel: document.getElementById('painel-voo'), conta: document.getElementById('voo-argolas'), pontos: document.getElementById('voo-pontos'),
        combo: document.getElementById('voo-combo'), medidor: document.getElementById('voo-medidor'), dica: document.getElementById('voo-dica'),
      };
      this.alvoCamara = new THREE.Vector3();
      this.olhar = new THREE.Vector3();
      this.iniciarBase();
      this.baseReceberPose = this.receberPose;
      this.receberPose = (d) => { this.baseReceberPose(d); this.lerAsas(d); };
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.msBatida = 60000 / this.dif.bpm;
      this.montar();
      this.tracarRota();
      Object.assign(this, {
        x: 0, y: C.ALTURA_PARTIDA + MEIO, vx: 0, vy: 0, z: 0, vel: 0, asaE: 0, asaD: 0, vistoE: 0, vistoD: 0,
        proxima: 0, passadas: 0, emCheio: 0, pontos: 0, combo: 0, melhorCombo: 0, tremerAte: 0, choqueAte: 0, chegou: null, fimZ: null,
      });
      this.grupo.visible = true;
      this.avatarEl.object3D.visible = true;
      this.avatarEl.components['avatar-pose'].acao(null);
      this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.painel();
      this.ilhas.comecar();
      this.ilhas.porMeta(this.zMeta);
      this.enquadrar(0);
      this.comecarBase();
    },

    montar() {
      const C = cfg();
      this.ilhas = SOR.ilhas.criar();
      this.aviao = SOR.aviao.criar();
      this.aviao.vestir(this.avatarEl.components['avatar-pose']);
      this.efeitos = SOR.premios.efeitos();
      this.lugares = Array.from({ length: LUGARES }, () => argola(this.dif.raio));
      this.nuvens = Array.from({ length: N_NUVENS }, trovoada);
      this.brilhos = Array.from({ length: N_ESTRELAS }, () => { const e = SOR.flutuante('estrela', '#ffd23f'); e.scale.setScalar(0.2); e.visible = false; return e; });
      this.seta = new THREE.Group();
      const p = SOR.pincel(this.seta);
      p('cone', '#0d1430', [0, 0.02, 0], [0.36, 0.62, 0.36], { rot: [PI, 0, 0], luz: true });
      p('cone', '#ffd23f', [0, 0.02, 0.05], [0.27, 0.46, 0.34], { rot: [PI, 0, 0], luz: true });
      SOR.fundir(this.seta, { volume: false });
      this.grupo.add(this.ilhas.g, this.efeitos.g, this.seta, ...this.lugares.map((l) => l.g), ...this.nuvens, ...this.brilhos);
      this.devolver = SOR.vista.tomar({
        fov: C.CAMARA_FOV, near: 0.3, far: 300, ceu: false, chao: '#c9f2ff',
        nevoeiro: { type: 'linear', near: 50, far: 165, color: this.ilhas.HORIZONTE },
      });
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      const av = this.avatarEl.components['avatar-pose'];
      if (this.ilhas) {
        this.aviao.libertar();
        this.ilhas.libertar();
        this.efeitos.libertar();
        for (const l of this.lugares) SOR.libertar(l.g);
        for (const g of [this.seta, ...this.nuvens]) SOR.libertar(g);
        this.grupo.clear();
        this.ilhas = this.aviao = this.efeitos = null;
        this.devolver();
      }
      this.avatarEl.object3D.position.set(0, 0, 0);
      av.acao(null);
    },

    /* ---------------- Rota ---------------- */
    /** Distância percorrida no instante tj (ms): arranca devagar e segue sempre à mesma velocidade. */
    distancia(tj) {
      const s = max(0, (tj - (cfg().BATIDAS_CONTAGEM - 1) * this.msBatida) / 1000);
      return this.dif.velocidade * (s - ARRANQUE * (1 - exp(-s / ARRANQUE)));
    },

    /** Argolas (cada uma no início de um compasso), estrelas que mostram o caminho e trovoadas ao lado dele. */
    tracarRota() {
      const C = cfg(), D = this.dif, [dx, dy] = D.desvio, X = C.ALCANCE_X - 0.6, [baixo, alto] = C.ALTURA;
      const z = (i) => -this.distancia((C.BATIDAS_CONTAGEM + D.batidasEntre * (i + 1)) * this.msBatida);
      const passo = (de, tam, a, b) => { // anda pelo menos metade do desvio, sem sair dos limites
        const q = (0.5 + 0.5 * random()) * tam * (random() < 0.5 ? -1 : 1);
        return de + q > b || de + q < a ? de - q : de + q;
      };
      this.argolas = [];
      this.estrelas = [];
      this.trovoadas = [];
      for (let i = 0; i < D.argolas; i++) {
        const a = this.argolas[i - 1] || { x: 0, y: C.ALTURA_PARTIDA + MEIO, z: 0 };
        const b = i ? { x: passo(a.x, dx, -X, X), y: passo(a.y, dy, baixo + 0.9, alto - 0.6), z: z(i) } : { x: 0, y: a.y + 0.5, z: z(0) };
        b.i = i;
        b.mexe = i > 2 && random() < D.mexem ? 0.9 : 0;
        this.argolas.push(b);
        if (!i) continue;
        for (const k of [0.36, 0.52, 0.68]) {
          const s = k * k * (3 - 2 * k);
          this.estrelas.push({ x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s, z: a.z + (b.z - a.z) * k });
        }
        if (i > 2 && random() < D.trovoadas) { // ao lado do caminho direto: só apanha quem se desvia
          const comp = hypot(b.x - a.x, b.y - a.y) || 1, l = random() < 0.5 ? -1 : 1, f = 2.7 * l;
          this.trovoadas.push({ x: (a.x + b.x) / 2 - ((b.y - a.y) / comp) * f, y: max(1.6, (a.y + b.y) / 2 + ((b.x - a.x) / comp) * f), z: (a.z + b.z) / 2 });
        }
      }
      this.zMeta = z(D.argolas);
    },

    /* ---------------- Asas ---------------- */
    /**
     * Altura de cada braço, de −1 (em baixo) a 1 (em cima). Com os braços abertos as mãos podem
     * sair da imagem: nesse caso conta só o cotovelo e, sem ele, fica o que se viu por último.
     */
    lerAsas({ pose, t }) {
      if (!pose || this.estado === 'inativo') return;
      const ok = (k) => k && k.confidence >= SOR.config.CONFIANCA_MIN;
      for (const [lado, nome] of [['E', 'left'], ['D', 'right']]) {
        const o = pose[`${nome}_shoulder`], c = pose[`${nome}_elbow`], p = pose[`${nome}_wrist`], m = ok(p) ? p : c;
        if (!ok(o) || !ok(m)) { if (t - this[`visto${lado}`] > 500) this[`asa${lado}`] = 0; continue; }
        this[`asa${lado}`] = (o.y - m.y) / (hypot(m.x - o.x, m.y - o.y) || 1);
        this[`visto${lado}`] = t;
      }
    },

    guiar(dt, agora) {
      const C = cfg(), s = dt / 1000, tonto = agora < this.choqueAte ? 0.25 : 1;
      const lado = curva((this.asaE - this.asaD) / 2, C.VIRAR) * C.RAPIDEZ.lado * tonto; // braço esquerdo em cima = direita
      const cima = curva((this.asaE + this.asaD) / 2, C.SUBIR) * C.RAPIDEZ.cima * tonto;
      const k = 1 - exp(-dt / C.SUAVIZAR_MS);
      this.vx += (lado - this.vx) * k;
      this.vy += (cima - this.vy) * k;
      this.x += this.vx * s;
      this.y += this.vy * s;
      // Uma ajuda pequena a quem já vai na direção certa
      const a = this.argolas[this.proxima];
      if (a && this.dif.ajuda && this.z - a.z < 11) {
        const ex = this.xDe(a) - this.x, ey = a.y - this.y, d = hypot(ex, ey);
        if (d > 0.05 && d < this.dif.raio * 2) { const p = min(d, this.dif.ajuda * s) / d; this.x += ex * p; this.y += ey * p; }
      }
      const [mar, alto] = C.ALTURA, X = C.ALCANCE_X;
      const baixo = max(mar, C.ALTURA_PARTIDA + MEIO - max(0, -FIM_PISTA - this.z) * 0.5); // em cima das tábuas não desce; depois delas, aos poucos
      if (abs(this.x) > X) { this.x = sign(this.x) * X; this.vx = 0; }
      if (this.y < baixo) { this.y = baixo; this.vy = max(0, this.vy); }
      if (this.y > alto) { this.y = alto; this.vy = min(0, this.vy); }
    },

    xDe(a) { return a.x + (a.mexe ? a.mexe * sin(this.t * 1.7 + a.i) : 0); },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 100);
      const agora = performance.now(), tj = this.avancar(agora);
      if (this.estado === 'pausa') return;
      this.t = tempo / 1000;
      const antes = this.z, av = this.avatarEl.components['avatar-pose'];
      if (this.estado === 'jogar') {
        this.z = -this.distancia(tj);
        this.guiar(dt, agora);
        this.verArgolas(antes, agora);
        this.verResto(agora);
      } else if (this.estado === 'fim') { // continua a passear, devagar, por trás do resultado
        this.z -= this.dif.velocidade * 0.5 * dt / 1000;
        this.x *= exp(-dt / 900);
        this.y += (3.6 - this.y) * (1 - exp(-dt / 900));
      }
      this.vel = ((antes - this.z) / dt) * 1000;
      if (this.vel > 0.5 && !av.emAcao()) av.acao('voar', { ciclo: true });

      this.avatarEl.object3D.position.set(this.x, this.y - MEIO + 0.05 * sin(this.t * 2.3) * min(1, this.vel), this.z);
      this.aviao.animar(dt, this.estado === 'preparar' ? 0.25 : 1);
      this.desenhar(tj / this.msBatida, agora);
      this.ilhas.animar(this.t, dt, this.x, this.y, this.z, this.vel);
      this.efeitos.g.position.z = this.z;
      this.efeitos.animar(dt);
      this.enquadrar(dt, agora);
    },

    /** Mostra as argolas, as estrelas e as nuvens que estão mais perto. */
    desenhar(batida, agora) {
      const pulsa = 1 + 0.07 * exp(-4 * (((batida % 1) + 1) % 1));
      for (const l of this.lugares) l.g.visible = false;
      for (let i = max(0, this.proxima - 1); i < min(this.argolas.length, this.proxima + A_VISTA); i++) {
        const a = this.argolas[i], { g, cor } = this.lugares[i % LUGARES], k = a.passouEm ? (agora - a.passouEm) / 420 : 0;
        if (k >= 1) continue;
        g.visible = true;
        cor.color.set(a.falhou ? '#8a94a8' : CORES[i % CORES.length]);
        g.position.set(this.xDe(a), a.y - (a.falhou ? 3 * k * k : 0), a.z);
        g.rotation.z = this.t * 0.5 + i;
        g.scale.setScalar(i === this.proxima ? pulsa : a.passouEm && !a.falhou ? 1 + 0.8 * k : 1);
      }
      const seguinte = this.argolas[this.proxima];
      this.seta.visible = !!seguinte && this.estado !== 'fim';
      if (seguinte) this.seta.position.set(this.xDe(seguinte), seguinte.y + this.dif.raio + 0.75 + 0.16 * abs(sin(batida * PI)), seguinte.z);

      const mostrar = (malhas, lista, longe, mexer) => {
        let n = 0;
        for (const o of lista) {
          if (n >= malhas.length) break;
          if (o.foi || o.z > this.z + 4 || o.z < this.z - longe) continue;
          const m = malhas[n++];
          m.visible = true;
          m.position.set(o.x, o.y, o.z);
          mexer(m, o);
        }
        for (; n < malhas.length; n++) malhas[n].visible = false;
      };
      mostrar(this.brilhos, this.estrelas, 60, (m, o) => { m.rotation.set(0, 0.55 * sin(this.t * 3 + o.z), 0.2 * sin(this.t * 2 + o.z)); });
      mostrar(this.nuvens, this.trovoadas, 75, (m, o) => {
        m.position.y += 0.12 * sin(this.t * 1.8 + o.z);
        m.scale.setScalar(1.05 + 0.05 * sin(this.t * 5 + o.z));
        m.userData.raio.visible = (this.t * 3 + o.z) % 2 < 1.4;
      });
    },

    /* ---------------- Regras ---------------- */
    verArgolas(antes, agora) {
      const a = this.argolas[this.proxima];
      if (a && this.z <= a.z) {
        const d = hypot(this.x - this.xDe(a), this.y - a.y);
        a.passouEm = agora;
        this.proxima++;
        if (d < this.dif.raio + 0.25) this.passar(a, d); else { a.falhou = true; this.combo = 0; this.painel(); }
      }
      if (!this.chegou && this.z <= this.zMeta) {
        this.chegou = agora;
        this.confetes(40);
        som('ovacao');
        this.avatarEl.components['avatar-pose'].acao('looping');
      }
      if (this.chegou && agora - this.chegou > cfg().FIM_ESPERA_MS) this.terminar();
    },

    passar(a, d) {
      const C = cfg(), cheio = d < C.EM_CHEIO, aqui = { x: this.x, y: this.y + 0.4, z: 0 };
      this.passadas++;
      this.combo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      if (cheio) this.emCheio++;
      const ganho = SOR.valer(C.PONTOS.argola + min(C.PONTOS.comboMax, this.combo - 1) * C.PONTOS.combo + (cheio ? C.PONTOS.emCheio : 0), this.data.dificuldade);
      this.pontos += ganho;
      this.efeitos.estalar(aqui, [CORES[a.i % CORES.length], '#ffffff'], 14, 1.6);
      this.efeitos.numero(`+${ganho}`, { x: this.x, y: this.y + 1.2, z: 0 }, cheio ? '#7dffb0' : '#ffd23f', 1.7);
      som('argola', this.combo);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'voo' } }));
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 35 } }));
      if (this.combo % 5 === 0) { flash('perfeito', `COMBO ×${this.combo}!`, this.aoLado()); som('perfeito'); this.confetes(16); }
      if (this.passadas >= 3) this.els.dica.classList.add('guardada');
      this.painel(true);
    },

    /** Onde aparece uma mensagem grande: do lado que tem mais espaço, à altura do avião. */
    aoLado() { return { x: this.x + (this.x > 0 ? -2.6 : 2.6), y: this.y + 1.3, z: this.z }; },

    verResto(agora) {
      const C = cfg();
      for (const e of this.estrelas) {
        if (e.foi || abs(e.z - this.z) > 0.7 || hypot(e.x - this.x, e.y - this.y) > 1.05) continue;
        e.foi = true;
        this.pontos += SOR.valer(C.PONTOS.estrela, this.data.dificuldade);
        this.efeitos.estalar({ x: e.x, y: e.y, z: 0 }, ['#ffd23f', '#fff3b0'], 5, 0.8);
        som('moeda');
        this.painel();
      }
      for (const n of this.trovoadas) {
        if (n.foi || abs(n.z - this.z) > 0.8 || hypot(n.x - this.x, n.y - this.y) > C.RAIO_TROVOADA) continue;
        n.foi = true;
        const perda = SOR.valer(C.PONTOS.trovoada, this.data.dificuldade);
        this.pontos = max(0, this.pontos - perda);
        this.combo = 0;
        this.choqueAte = agora + 700;
        this.tremerAte = agora + 350;
        this.efeitos.estalar({ x: n.x, y: n.y, z: 0 }, ['#5d6684', '#ffd23f', '#ffffff'], 24, 1.6);
        this.efeitos.numero(`−${perda}`, { x: this.x, y: this.y + 1.2, z: 0 }, '#ff5a5f', 1.7);
        this.avatarEl.components['avatar-pose'].acao('explodir', { noAr: true });
        flash('falha', 'ZÁS!', this.aoLado());
        som('pow');
        this.painel();
      }
    },

    confetes(n) {
      for (const l of [-1, 1]) this.efeitos.estalar({ x: this.x + l * 1.7, y: this.y + 0.9, z: 0 }, CORES, n / 2, 2);
    },

    terminar() {
      const C = cfg(), total = this.argolas.length, r = this.passadas / total;
      if (SOR.audio) SOR.audio.pararRitmo();
      const estrelas = C.ESTRELAS.filter((e) => r >= e).length;
      const recorde = SOR.recordes.registar('voo', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      this.mudarEstado('fim', `Atravessaste ${this.passadas} de ${total} argolas`,
        `${this.pontos} pontos, ${this.emCheio} em cheio, melhor combo ${this.melhorCombo}`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Argolas', `${this.passadas}/${total}`], ['Melhor combo', `×${this.melhorCombo}`], ['Em cheio', this.emCheio]] });
    },

    painel(cresceu = false) {
      const total = this.argolas.length;
      this.pintarPainel(this.els, { feito: this.passadas / total, conta: `${this.passadas}/${total}`, combo: this.combo, cresceu });
    },

    /* ---------------- Câmara: atrás e um pouco acima, a seguir o avião com atraso ---------------- */
    enquadrar(dt, agora = 0) {
      const C = cfg(), cam = this.camaraEl.object3D, k = dt ? 1 - exp(-dt / 170) : 1;
      const [atras, acima] = C.CAMARA;
      this.alvoCamara.set(this.x * 0.74, max(2.1, this.y * 0.86 + acima), 0);
      this.olhar.set(this.x * 0.86, this.y * 0.9 + 0.55, 0);
      this.cam = this.cam && dt ? this.cam : { p: this.alvoCamara.clone(), o: this.olhar.clone() };
      this.cam.p.lerp(this.alvoCamara, k);
      this.cam.o.lerp(this.olhar, k);
      cam.position.set(this.cam.p.x, this.cam.p.y, this.z + atras);
      if (SOR.calmo.treme(this.tremerAte)) { cam.position.x += (random() - 0.5) * 0.14; cam.position.y += (random() - 0.5) * 0.14; }
      this.alvoCamara.set(this.cam.o.x, this.cam.o.y, this.z - 9);
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(this.alvoCamara));
    },
  });
})();
