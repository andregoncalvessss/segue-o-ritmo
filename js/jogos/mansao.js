/*
 * mansao.js — Mini jogo 13: "MANSÃO MALUCA" (apanhar fantasmas com a luz das mãos).
 *
 * A casa está às escuras e cada mão do jogador é uma lanterna: a luz vai para onde o braço aponta. Os fantasmas
 * riem-se antes de aparecer, e ouve-se de que lado; no escuro só se lhes veem os olhos.
 *
 *  - Apanhar: manter a luz em cima de um fantasma até o anel fechar. Depressa e de seguida dá mais pontos.
 *  - Quem fica tempo a mais prega um susto ("BUUU!") e vai-se embora: perde-se o combo.
 *  - Veloz (verde): atravessa a sala, é preciso segui-lo. Gordo (roxo): cede depressa às duas lanternas juntas.
 *  - Morcego: dorme no teto. Com luz a mais, acorda e estraga o combo.
 *  - Sala feita: acende-se o candeeiro, abre-se a porta e passa-se à seguinte. Na última está o Rei Fantasma,
 *    que afinal só queria companhia para a festa.
 *
 * Não há vidas: chega-se sempre à festa e as estrelas contam quantos se apanharam. Só contam as mãos, por isso
 * joga-se igual de pé, sentado, só com um braço (os grandes demoram mais) ou com os polegares.
 * O cenário e os fantasmas estão em casarao.js; a contagem, as pausas e as medidas do corpo em jogo-corpo.js.
 * Uso:  <a-entity jogo-mansao="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, ceil, exp, floor, max, min, random, round, sin, cos, PI } = Math;
  const cfg = () => SOR.config.MANSAO;
  const limitar = (v, a, b) => max(a, min(b, v));
  const suave = (k) => k * k * (3 - 2 * k);
  const salta = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // chega, passa um pouco e volta
  const um = (l) => l[floor(random() * l.length)];
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const camada = (i, toca) => { if (SOR.audio) SOR.audio.camada(i, toca); };
  const V = new THREE.Vector3();
  const PLANO = -2.5; // z (dentro da sala) onde a luz aponta quando não está em cima de ninguém
  const NOMES = ['ENTRADA', 'COZINHA', 'BIBLIOTECA', 'QUARTO', 'SALÃO'];
  const TRONOS = [[0, 2.75], [-1.3, 2.65], [1.3, 2.65]]; // por onde anda o rei (ao alcance das duas mãos)
  const NOITE = new THREE.Color('#aeb4ff'), DIA = new THREE.Color('#ffffff');

  AFRAME.registerComponent('jogo-mansao', {
    ...SOR.jogoDeCorpo({ id: 'mansao', estilo: 'mansao', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      const id = (n) => document.getElementById(`mansao-${n}`);
      this.els = { painel: document.getElementById('painel-mansao'), conta: id('conta'), pontos: id('pontos'), combo: id('combo'), medidor: id('medidor'), dica: id('dica') };
      this.iniciarBase();
      this.baseReceberPose = this.receberPose;
      this.receberPose = (d) => { this.baseReceberPose(d); this.lerCorpo(d); };
      document.addEventListener('sor-comando', ({ detail: d }) => { if (d.tipo === 'bracos') this.polegares = [d.esq, d.dir]; });
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg(), D = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      const v = () => new THREE.Vector3(0, 0, -1);
      Object.assign(this, {
        dif: D, // (o cenário monta-se antes da contagem)
        total: C.SALAS * D.fantasmas,
        tam: 0, polegares: null, maos: [-1, 1].map((l) => ({ l, x: l * 2, y: 1.2, iman: 0, de: v(), dir: v(), presa: v(), fim: v() })),
        pontos: 0, combo: 0, melhorCombo: 0, apanhados: 0, acordados: 0, rendido: false,
        sala: 0, z: 0, nascidos: 0, proximo: null, vivos: [], lado: 1, ultimo: null, morcego: null, convidados: [],
        fase: 'caca', faseEm: 0, rangeu: false, recuo: 0, claro: 0, camadas: '',
      });
      this.montar(D);
      this.grupo.visible = true;
      this.avatarEl.object3D.visible = true;
      this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.comecarBase();
      this.painel();
    },

    montar(D) {
      this.casa = SOR.casarao.criar({ salas: cfg().SALAS, feixe: D.feixe });
      this.efeitos = SOR.premios.efeitos();
      this.aneis = [0, 1].map(() => SOR.anelDeRitmo());
      this.grupo.add(this.casa.g, this.efeitos.g, ...this.aneis.map((a) => a.g));
      this.devolver = SOR.vista.tomar({
        fov: cfg().FOV, near: 0.2, far: 60, ceu: false, chao: '#4a3f8f', nevoeiro: { type: 'linear', near: 40, far: 60, color: '#0d0b22' },
        luz: { cor: '#aeb4ff', forca: 1.5 }, sol: { cor: '#ffe6b0', forca: 1.3 },
      });
      this.lampadas = ['luz-ambiente', 'sol'].map((id) => document.getElementById(id).getObject3D('light'));
      this.casa.mostrar(0);
      this.novoMorcego();
      this.desenhar(0, 16, 0);
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      if (this.casa) {
        this.casa.libertar();
        this.efeitos.libertar();
        this.grupo.remove(this.casa.g, this.efeitos.g);
        SOR.libertar(this.grupo);
        this.grupo.clear();
        this.casa = this.efeitos = this.morcego = null;
        for (let i = 0; i < 4; i++) camada(i, false);
        this.devolver();
      }
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.components['avatar-pose'].acao(null);
    },

    /* ---------------- O corpo do jogador ---------------- */
    /** Para onde aponta cada mão: a distância ao ombro, em "tamanhos do corpo", passa a metros no fundo da sala. */
    lerCorpo({ pose }) {
      if (!pose || this.estado === 'inativo' || !this.maos) return;
      const C = cfg(), M = SOR.medidas, tam = M.tamanho(pose);
      if (!tam) return;
      this.tam = this.tam ? this.tam + (tam - this.tam) * 0.12 : tam;
      this.maos.forEach((m) => {
        const lado = m.l < 0 ? 'left' : 'right', o = pose[`${lado}_shoulder`], p = M.mao(pose, lado);
        if (this.data.controlo === 'comando') { // cada polegar anda na sua metade da sala
          const v = (this.polegares || [])[m.l < 0 ? 0 : 1] || { x: 0, y: 0 };
          m.alvo = [m.l * 2.2 + v.x * 2.5, 2.2 + v.y * 1.7];
        } else if (p) m.alvo = [m.l * 0.7 - ((p.x - o.x) / this.tam) * C.ALCANCE[0], 2.2 + ((o.y - p.y) / this.tam) * C.ALCANCE[1]];
      });
    },

    /** Vira as lanternas para onde as mãos apontam. Perto de um fantasma, a luz cola-se um pouco a ele. */
    apontar(dt) {
      const av = this.avatarEl.components['avatar-pose'], f = 1 - exp(-dt / 70);
      this.maos.forEach((m, i) => {
        if (m.alvo) { m.x += (limitar(m.alvo[0], -5, 5) - m.x) * f; m.y += (limitar(m.alvo[1], 0.1, 4.3) - m.y) * f; }
        const mao = av && av.juntas && av.juntas[i ? 'maoDir' : 'maoEsq'];
        if (mao) mao.getWorldPosition(m.de);
        m.dir.set(m.x, m.y, this.z + PLANO).sub(m.de).normalize();
        let perto = null, menor = this.dif.feixe * 1.2;
        for (const q of this.vivos) {
          if (q.estado !== 'espreita') continue;
          const a = m.dir.angleTo(V.copy(q.f.g.position).sub(m.de));
          if (a < menor) { menor = a; perto = q; }
        }
        if (perto) m.presa.copy(perto.f.g.position).sub(m.de).normalize();
        m.iman += ((perto ? 0.65 : 0) - m.iman) * (1 - exp(-dt / 90));
        m.fim.copy(m.dir).lerp(m.presa, m.iman).normalize();
        this.casa.apontar(i, m.de, m.fim);
      });
    },
    /** Quantas lanternas iluminam este ponto. */
    luzes(pos, folga) { return this.maos.filter((m) => m.fim.angleTo(V.copy(pos).sub(m.de)) < this.dif.feixe * folga).length; },

    ganhar(base, pos, cor = '#ffd23f') {
      const n = SOR.valer(base, this.data.dificuldade);
      this.pontos += n;
      this.efeitos.numero(`+${n}`, { x: pos.x, y: pos.y + 0.75, z: pos.z + 0.6 }, cor, 1.9);
      this.painel(true);
    },
    colar(tipo, texto, pos, tam, dy = -0.55) {
      document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado: Math.sign(pos.x) || 1, tam, pos: { x: pos.x * 0.92, y: pos.y + dy, z: pos.z + 0.5 } } }));
    },
    mudarFase(fase, tj) { this.fase = fase; this.faseEm = tj; },
    naBatida(tj) { return ceil(tj / this.msBatida) * this.msBatida; },
    boneco(acao, opcoes) { const av = this.avatarEl.components['avatar-pose']; if (av && av.raiz) av.acao(acao, opcoes); },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 60);
      const tj = this.avancar(performance.now());
      if (this.estado === 'pausa' || !this.casa) return;
      if (this.estado === 'jogar') this.regras(tj, dt, tempo / 1000);
      if (this.casa) this.desenhar(tempo / 1000, dt, tj);
    },

    regras(tj, dt, t) {
      const C = cfg(), D = this.dif, casa = this.casa, passou = tj - this.faseEm;
      for (const q of [...this.vivos]) this.verFantasma(q, tj, dt, t);
      this.verMorcego(tj, dt, t);
      if (this.fase === 'caca') {
        if (this.proximo === null) this.proximo = this.naBatida(tj + this.msBatida);
        if (this.nascidos < D.fantasmas) {
          if (tj >= this.proximo && this.vivos.filter((q) => q.estado === 'espreita').length < D.juntos) { this.nascer(tj); this.proximo = this.naBatida(tj + D.intervalo * this.msBatida); }
        } else if (!this.vivos.length) this.salaFeita(tj);
      } else if (this.fase === 'porta') {
        casa.salas[this.sala].acender(this.claro = 0.85 * suave(min(1, passou / 350)));
        if (passou > 300 && !this.rangeu) { this.rangeu = true; som('porta'); }
        casa.salas[this.sala].porta(suave(limitar((passou - 300) / 600, 0, 1)));
        if (passou > C.PORTA_MS) { this.mudarFase('anda', tj); this.boneco('demonstrar', { gesto: 'correr', ciclo: true }); }
      } else if (this.fase === 'anda') {
        const k = min(1, passou / C.PASSA_MS);
        this.z = -casa.COMP * (this.sala + suave(k));
        this.claro = 0.85 * (1 - suave(k)); // de volta ao escuro
        if (k < 1) return;
        Object.assign(this, { sala: this.sala + 1, nascidos: 0, proximo: null, rangeu: false });
        casa.mostrar(this.sala);
        this.boneco(null);
        this.novoMorcego();
        this.mudarFase('caca', tj);
        this.colar('sala', NOMES[this.sala], V.set(0, 3.9, this.z - 1), 1, 0);
        if (this.sala === 1) this.els.dica.classList.add('guardada');
      } else if (this.fase === 'rei') {
        if (passou > C.REI.ms && this.vivos.length) this.festa(tj, false);
      } else if (this.fase === 'festa') {
        casa.salas[this.sala].acender(this.claro = suave(min(1, passou / 700)));
        if (passou > this.proximo) { this.proximo += 420; V.set(random() * 7 - 3.5, 2.6 + random() * 1.6, this.z - 0.5 - random()); this.efeitos.estalar(V, ['#ff5a5f', '#ffd23f', '#6fdc7c', '#4cc9f0', '#ff8fc8'], 14, 1.5); }
        if (passou > C.FESTA_MS) this.terminar();
      }
    },

    /* ---------------- Fantasmas ---------------- */
    /** O próximo fantasma da sala, quase sempre do lado contrário ao último. */
    nascer(tj) {
      const D = this.dif, s = this.casa.salas[this.sala], n = this.nascidos++;
      const tipo = this.sala > 1 && n === D.fantasmas - 1 ? 'gordo' : this.sala > 0 && n === 2 ? 'veloz' : 'normal';
      const lado = this.vivos.length || random() < 0.75 ? -this.lado : this.lado;
      const livres = s.sitios.filter((x) => x !== this.ultimo && (tipo === 'gordo' ? x.teto : x.lado === lado || (x.teto && !this.vivos.length)));
      const sitio = tipo === 'veloz' ? null : um(livres.length ? livres : s.sitios);
      this.lado = lado;
      this.ultimo = sitio;
      const q = this.criarFantasma(tipo, tj, sitio ? sitio.de : new THREE.Vector3(lado * 5.8, 2.5, this.z - 2.2), sitio ? sitio.ate.clone() : null);
      if (tipo === 'gordo') q.ate.y = 2.75; // (é maior: mais acima, tapava-o a barra do ecrã)
      q.lado = lado;
      q.fica = D.fica * this.msBatida * { normal: 1, veloz: 1.1, gordo: 1.35 }[tipo];
      if (sitio && sitio.teto && tipo === 'normal') q.f.dentro.rotation.z = PI; // pendurado do teto
      som('fantasma', lado * (sitio && sitio.teto ? 0 : 0.85)); // ouve-se do lado onde está
    },
    criarFantasma(tipo, tj, de, ate) {
      const f = SOR.casarao.fantasma(tipo), q = { f, tipo, de: de.clone(), ate, desde: tj, fica: Infinity, carga: 0, fase: random() * 6, estado: 'espreita' };
      f.g.scale.setScalar(f.tam);
      f.g.position.copy(de);
      this.grupo.add(f.g);
      this.vivos.push(q);
      return q;
    },
    tirar(q) {
      this.vivos.splice(this.vivos.indexOf(q), 1);
      this.grupo.remove(q.f.g);
      SOR.libertar(q.f.g);
    },

    verFantasma(q, tj, dt, t) {
      const { f } = q, g = f.g, passou = tj - q.desde, grande = q.tipo === 'gordo' || q.tipo === 'rei';
      f.animar(t + q.fase);
      if (q.estado === 'apanhado') { // a luz puxa-o para dentro da lanterna, às voltas
        const k = min(1, (tj - q.em) / 430), r = 0.55 * (1 - k) * min(1, k * 5);
        g.position.lerpVectors(q.partida, q.mao.de, k * k);
        g.position.x += cos(k * 15) * r; g.position.y += sin(k * 15) * r;
        g.rotation.z = k * 9;
        g.scale.setScalar(f.tam * (1 - 0.95 * k));
        if (k === 1) { this.efeitos.puf(q.mao.de, ['#ffffff', '#d9e6ff']); this.tirar(q); }
        return;
      }
      if (q.estado === 'foge') { // salta para a frente da câmara e desaparece
        const k = min(1, (tj - q.em) / 560);
        g.position.lerpVectors(q.partida, V.set(q.partida.x * 0.25, 2.35, this.z + 3.2), k * k);
        g.scale.setScalar(f.tam * (1 + 0.5 * k));
        f.alfa = 1 - suave(max(0, k * 2 - 1));
        if (k === 1) this.tirar(q);
        return;
      }
      const k = min(1, passou / 420);
      if (q.ate) g.position.lerpVectors(q.de, q.ate, salta(k));
      else g.position.set(q.lado * (5.8 - 11.6 * passou / q.fica), 2.45 + 0.95 * sin((passou / q.fica) * PI * 2.4), q.de.z);
      g.position.y += 0.07 * sin(t * 3 + q.fase);

      const n = this.luzes(g.position, 0.95 + 0.15 * f.tam), forca = (grande ? [0, 0.4, 1] : [0, 1, 1.5])[n];
      q.carga = limitar(q.carga + (n ? (forca * dt) / (q.tipo === 'rei' ? cfg().REI.luz_ms : this.dif.luz_ms) : -dt / 1800), 0, 1);
      f.luz += ((n ? 1 : 0) - f.luz) * (1 - exp(-dt / 70));
      f.cara(n ? 'susto' : 'escuro');
      if (n) g.position.x += 0.035 * sin(t * 45);
      g.rotation.z = 0.1 * sin(t * 2.2 + q.fase);
      const anel = this.aneis[this.vivos.indexOf(q)];
      if (anel) { if (q.carga > 0.02) anel.mostrar(g.position.x, g.position.y, g.position.z + 0.5 * f.tam, f.tam * (1.05 - 0.45 * q.carga), 1, f.cor, 0.6 * f.tam); else anel.esconder(); }
      if (q.carga >= 1) { if (q.tipo === 'rei') this.tocarNoRei(q, tj); else this.apanhar(q, tj); }
      else if (passou > q.fica) this.escapar(q, tj);
    },

    apanhar(q, tj) {
      const P = cfg().PONTOS, pos = q.f.g.position, angulo = (m) => m.fim.angleTo(V.copy(pos).sub(m.de));
      this.apanhados++;
      this.combo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      this.ganhar(P.fantasma + (P[q.tipo] || 0) + round(P.rapidez * max(0, 1 - (tj - q.desde) / q.fica)) + P.combo * min(5, this.combo - 1), pos, '#8df0ff');
      this.colar('fantasma', um(q.tipo === 'gordo' ? ['QUE PESADO!', 'COUBE TODO!'] : q.tipo === 'veloz' ? ['QUE PONTARIA!', 'ERA RÁPIDO!'] : ['APANHADO!', 'TOMA LUZ!', 'ASPIRADO!', 'LÁ PARA DENTRO!']), pos);
      this.efeitos.estalar(pos, [q.f.cor, '#ffffff', '#ffe28a'], 14, 1.4);
      som('apanha', this.combo);
      Object.assign(q, { estado: 'apanhado', em: tj, partida: pos.clone(), mao: angulo(this.maos[0]) < angulo(this.maos[1]) ? this.maos[0] : this.maos[1] });
      q.f.luz = 1;
      q.f.cara('tonto');
      this.despachar(tj);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'mansao' } }));
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 60 } }));
    },
    escapar(q, tj) {
      this.combo = 0;
      if (q.tipo === 'veloz') { this.tirar(q); this.despachar(tj); this.painel(); return; } // saiu pela outra parede
      Object.assign(q, { estado: 'foge', em: tj, partida: q.f.g.position.clone() });
      q.f.dentro.rotation.z = 0;
      q.f.luz = 0.9;
      q.f.cara('riso');
      this.colar('buu', 'BUUU!', V.set(q.partida.x * 0.55, 1.75, this.z - 1), 1.1, 0);
      som('buu', q.lado * 0.6);
      this.despachar(tj);
      this.painel();
    },
    /** Este já foi: apaga o anel dele e, se não houver mais nenhum à vista, o próximo não se faz esperar. */
    despachar(tj) {
      this.aneis.forEach((a) => a.esconder());
      if (!this.vivos.some((q) => q.estado === 'espreita')) this.proximo = min(this.proximo, this.naBatida(tj + this.msBatida * 0.8));
    },

    salaFeita(tj) {
      if (this.sala === cfg().SALAS - 1) { // o rei desce do teto
        this.mudarFase('rei', tj);
        const q = this.criarFantasma('rei', tj, V.set(0, 6, this.z - 2.4), new THREE.Vector3(TRONOS[0][0], TRONOS[0][1], this.z - 2.4));
        q.vidas = cfg().REI.vidas;
        q.lado = 1;
        this.colar('buu', 'O REI FANTASMA!', V.set(0, 1.6, this.z), 1.1, 0);
        som('rei');
        return;
      }
      this.mudarFase('porta', tj);
      this.casa.salas[this.sala].acender(0);
      if (this.morcego) { this.grupo.remove(this.morcego.g); SOR.libertar(this.morcego.g); this.morcego = null; }
      som('interruptor');
    },

    tocarNoRei(q, tj) {
      const P = cfg().PONTOS, pos = q.f.g.position;
      q.vidas--;
      this.ganhar(P.rei, pos, '#ffe28a');
      this.efeitos.estalar(pos, ['#ffe28a', '#ffffff', '#ffb71c'], 20, 1.9);
      this.aneis[0].esconder();
      som('apanha', 3 + (cfg().REI.vidas - q.vidas) * 2);
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 120 } }));
      if (!q.vidas) { this.festa(tj, true); return; }
      this.colar('fantasma', um(['AI!', 'FAZ CÓCEGAS!', 'QUE LUZ TÃO FORTE!']), pos, 1, -0.9);
      const [x, y] = TRONOS[(cfg().REI.vidas - q.vidas) % TRONOS.length];
      Object.assign(q, { de: pos.clone(), ate: new THREE.Vector3(x, y, q.ate.z), desde: tj, carga: 0 });
      q.f.g.scale.setScalar(q.f.tam *= 0.87);
    },

    /** Afinal só queriam companhia: acendem-se as luzes e dançam todos. */
    festa(tj, rendido) {
      const P = cfg().PONTOS;
      this.rendido = rendido;
      this.mudarFase('festa', tj);
      this.proximo = 0;
      this.aneis.forEach((a) => a.esconder());
      this.casa.apagar();
      this.pontos += SOR.valer(P.festa, this.data.dificuldade);
      this.painel();
      this.colar('perfeito', rendido ? 'ERA UMA FESTA!' : 'TÁ BEM, HÁ FESTA!', V.set(0, 1.4, this.z + 0.5), 1, 0);
      som('ovacao');
      this.boneco('dancar', { ciclo: true });
      const rei = this.vivos.find((q) => q.tipo === 'rei');
      this.vivos = this.vivos.filter((q) => q !== rei);
      if (rei) this.convidados.push({ f: rei.f, x: 0, y: 2.8, z: -2.4, tam: 1.35 });
      [[-3.7, 2.5, -0.9], [-2.5, 3.2, -1.8], [-1.45, 2.3, -1.2], [1.45, 2.3, -1.2], [2.5, 3.2, -1.8], [3.7, 2.5, -0.9]].forEach(([x, y, z], i) => {
        const f = SOR.casarao.fantasma(['normal', 'veloz', 'normal', 'gordo', 'normal', 'veloz'][i]);
        this.grupo.add(f.g);
        f.g.position.set(x, 5.6, this.z + z);
        this.convidados.push({ f, x, y, z, tam: 1 });
      });
      for (const { f } of this.convidados) { f.cara('riso'); f.luz = 1; f.chapeu(true); }
    },

    /* ---------------- O morcego ---------------- */
    novoMorcego() {
      if (this.sala < this.dif.morcegos) return;
      const b = SOR.casarao.morcego(), lado = um([-1, 1]);
      b.g.position.set(lado * 4.3, 3.85, this.z - 2.1);
      b.g.scale.setScalar(1.35);
      this.grupo.add(b.g);
      this.morcego = { ...b, lado, sono: 0, em: null, ressona: 0 };
    },
    verMorcego(tj, dt, t) {
      const q = this.morcego;
      if (!q) return;
      q.bater(t, q.em !== null);
      if (q.em !== null) { // foge a voar por cima de nós
        const k = min(1, (tj - q.em) / 1300);
        q.g.position.set(q.lado * (4.3 - 5.2 * k), 3.85 - 1.1 * sin(k * PI), this.z - 2.1 + 6 * k * k);
        if (k === 1) { this.grupo.remove(q.g); SOR.libertar(q.g); this.morcego = null; }
        return;
      }
      if (tj - q.ressona > 2600) { q.ressona = tj; this.efeitos.numero('Zzz', { x: q.lado * 4, y: 3.7, z: this.z - 1.8 }, '#b9c4ff', 1.5); }
      q.sono = limitar(q.sono + (this.luzes(q.g.position, 0.85) ? dt / cfg().MORCEGO_MS : -dt / 2500), 0, 1);
      q.g.rotation.z = PI + 0.25 * q.sono * sin(t * 28);
      if (q.sono < 1) return;
      q.em = tj;
      q.acordar();
      this.acordados++;
      this.combo = 0;
      this.painel();
      this.colar('buu', 'DEIXA-ME DORMIR!', q.g.position, 0.85);
      som('morcego', q.lado * 0.8);
    },

    /* ---------------- Desenhar ---------------- */
    desenhar(t, dt, tj) {
      const C = cfg(), cam = this.camaraEl.object3D, anda = this.fase === 'anda', festa = this.fase === 'festa';
      this.avatarEl.object3D.position.set(0, 0, this.z);
      this.apontar(dt);
      this.casa.animar(t);
      for (const { f, x, y, z, tam } of this.convidados) { // dançam à batida
        const b = abs(sin((tj / this.msBatida) * PI)), p = f.g.position, a = 1 - exp(-dt / 260);
        p.set(p.x + (x - p.x) * a, p.y + (y + 0.22 * b - p.y) * a, this.z + z);
        f.g.rotation.z = 0.22 * sin((tj / this.msBatida) * PI + x);
        f.g.scale.set(tam * (1 + 0.05 * b), tam * (1.04 - 0.08 * b), tam);
        f.animar(t + x);
      }
      this.recuo += ((festa ? 1 : 0) - this.recuo) * (1 - exp(-dt / 500));
      cam.position.set(0, C.CAMARA[1] + (anda ? 0.05 * abs(sin(t * 8)) : 0), this.z + C.CAMARA[2] + 0.7 * this.recuo);
      cam.rotation.set(C.INCLINA, 0, 0);
      // O boneco também fica mais claro com o candeeiro aceso (o devolver() repõe as luzes da cena)
      this.lampadas.forEach((l, i) => { l.intensity = (i ? 1.3 : 1.5) + (i ? 1.1 : 1.3) * this.claro; if (!i) l.color.lerpColors(NOITE, DIA, this.claro); });
      this.efeitos.animar(dt);

      const p = this.sala, m = [true, p >= 1, p >= 2, p >= 3], chave = m.join();
      if (this.estado === 'jogar' && chave !== this.camadas) { this.camadas = chave; m.forEach((toca, i) => camada(i, toca)); }
    },

    painel(cresceu) {
      this.pintarPainel(this.els, { feito: limitar(this.apanhados / this.total, 0, 1), conta: `${this.apanhados}/${this.total}`, combo: this.combo, cresceu });
    },

    terminar() {
      const taxa = this.apanhados / this.total, estrelas = cfg().ESTRELAS.filter((e) => taxa >= e).length;
      if (SOR.audio) SOR.audio.pararRitmo();
      const recorde = SOR.recordes.registar('mansao', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      this.mudarEstado('fim', 'A mansão ficou em festa', `${this.pontos} pontos, ${this.apanhados} fantasmas`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Fantasmas', `${this.apanhados}/${this.total}`], ['Melhor combo', this.melhorCombo], ['Rei', this.rendido ? 'Rendeu-se' : 'Escapou']] });
    },
  });
})();
