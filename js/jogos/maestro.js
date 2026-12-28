/*
 * maestro.js — Mini jogo 7: "MAESTRO MALUCO" (dirigir uma orquestra com os braços).
 *
 * O boneco é o maestro, visto de costas, em cima do pódio. À frente dele, cinco músicos em leque:
 * dois ao lado (braço esticado), dois em cima (braço na diagonal) e um ao meio (os dois braços no ar).
 *
 * Regras:
 *  - Um anel fecha-se sobre o músico que tem de entrar. Na batida em que se fecha, o braço tem de
 *    estar a apontar para ele. Podem entrar dois ao mesmo tempo, um com cada braço.
 *  - Cada músico é uma CAMADA da música (audio.js): quando entra, ouve-se; ao fim de alguns compassos
 *    sem ninguém lhe apontar, ou se a entrada falhar, adormece e a música fica mais vazia.
 *  - Os pontos crescem com o combo e com quantos músicos estão a tocar.
 *  - Não há vidas: a música tem um número fixo de entradas e a barra de cima acende as estrelas.
 *  - Só conta a parte de cima do corpo: joga-se igual de pé, sentado ou com os polegares no telemóvel.
 *
 * O palco está em coreto.js e a contagem e as pausas em jogo-corpo.js.
 * Uso:  <a-entity jogo-maestro="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, atan2, exp, max, min, random, PI, floor } = Math;
  const cfg = () => SOR.config.MAESTRO;
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const camada = (i, toca) => { if (SOR.audio) SOR.audio.camada(i, toca); };
  const N = 5, PODIO = 0.25;
  const ESTREIA = [0, 4, 2, 3, 1];             // a orquestra acorda por esta ordem: bateria, contrabaixo, piano…
  const PARES = [[0, 4], [1, 3], [0, 3], [1, 4]];

  function flash(tipo, texto, x, y) {
    document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado: x < 0 ? -1 : 1, pos: { x, y, z: -3 } } }));
  }

  /** Batuta (para a mão direita) e abas do fraque (nas costas). */
  function batuta() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('cilindro', '#fffaf0', [0, 0.27, 0], [0.013, 0.5, 0.013]); p('esfera', '#a5673f', [0, 0.02, 0], [0.04, 0.06, 0.04]);
    p('bolinha', '#ffd23f', [0, 0.53, 0], 0.03, { luz: true });
    return SOR.fundir(g);
  }
  function fraque() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    for (const s of [-1, 1]) p('caixa', '#20253f', [s * 0.085, 0.7, -0.17], [0.15, 0.52, 0.035], { rot: [0.12, 0, s * 0.07] });
    p('caixa', '#20253f', [0, 0.97, -0.165], [0.36, 0.1, 0.04]); for (const s of [-1, 1]) p('bolinha', '#ffd23f', [s * 0.09, 0.97, -0.19], 0.025);
    return SOR.fundir(g);
  }

  AFRAME.registerComponent('jogo-maestro', {
    ...SOR.jogoDeCorpo({ id: 'maestro', estilo: 'maestro', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = {
        painel: document.getElementById('painel-maestro'), conta: document.getElementById('maestro-entradas'), pontos: document.getElementById('maestro-pontos'),
        combo: document.getElementById('maestro-combo'), medidor: document.getElementById('maestro-medidor'), dica: document.getElementById('maestro-dica'),
      };
      this.iniciarBase();
      this.baseReceberPose = this.receberPose;
      this.receberPose = (d) => { this.baseReceberPose(d); this.lerBracos(d); };
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.msBatida = 60000 / this.dif.bpm;
      this.sortear();
      this.montar();
      Object.assign(this, {
        braco: { E: { zona: null, desde: 0, visto: 0 }, D: { zona: null, desde: 0, visto: 0 } },
        ate: Array(N).fill(-1), primeira: 0, certas: 0, noTempo: 0, pontos: 0, combo: 0, melhorCombo: 0, cheia: false,
      });
      for (let i = 0; i < N; i++) camada(i, false);
      this.grupo.visible = true;
      this.avatarEl.object3D.visible = true;
      this.avatarEl.object3D.position.set(0, PODIO, 0);
      this.avatarEl.components['avatar-pose'].acao(null);
      this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.painel();
      this.comecarBase();
    },

    montar() {
      const C = cfg(), av = this.avatarEl.components['avatar-pose'];
      this.coreto = SOR.coreto.criar();
      this.efeitos = SOR.premios.efeitos();
      this.batuta = batuta();
      this.fraque = fraque();
      av.raiz.add(this.batuta, this.fraque);
      this.aneis = Array.from({ length: 6 }, () => SOR.anelDeRitmo());
      this.grupo.add(this.coreto.g, this.efeitos.g, ...this.aneis.map((a) => a.g));
      const fila = SOR.personagens.LISTA.filter((p) => p.id !== SOR.personagens.atual.id).sort(() => random() - 0.5);
      this.musicos = SOR.coreto.MUSICOS.map((m, i) => {
        const el = document.createElement('a-entity');
        el.setAttribute('avatar-pose', { personagem: fila[i % fila.length].id });
        el.object3D.position.set(...m.pos);
        el.object3D.rotation.y = this.coreto.giro(i);
        this.el.appendChild(el);
        return { ...m, el, fez: '' };
      });
      this.devolver = SOR.vista.tomar({ fov: C.CAMARA_FOV, near: 0.3, far: 200, ceu: false, chao: '#ffd9b0', nevoeiro: null });
      const [y, z] = C.CAMARA, cam = this.camaraEl.object3D;
      cam.position.set(0, y, z);
      cam.lookAt(0, y, z * 2 + 4); // (as câmaras olham para −z: aponta-se o lado contrário)
    },

    parar() {
      this.pararBase();
      for (let i = 0; i < N; i++) camada(i, false);
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      const av = this.avatarEl.components['avatar-pose'];
      if (this.coreto) {
        for (const g of [this.batuta, this.fraque]) { av.raiz.remove(g); SOR.libertar(g); }
        for (const m of this.musicos) m.el.remove();
        for (const a of this.aneis) SOR.libertar(a.g);
        this.coreto.libertar();
        this.efeitos.libertar();
        this.grupo.clear();
        this.coreto = this.efeitos = null;
        this.devolver();
      }
      this.avatarEl.object3D.position.set(0, 0, 0);
      av.acao(null);
    },

    /* ---------------- A pauta: quem entra e em que batida ---------------- */
    sortear() {
      const D = this.dif, ultima = Array(N).fill(-9), inicio = cfg().BATIDAS_CONTAGEM + 4;
      this.entradas = [];
      const juntar = (batida, quem) => { for (const i of quem) ultima[i] = batida; this.entradas.push({ batida, quem }); };
      ESTREIA.forEach((i, k) => juntar(inicio + k * 4, [i]));
      for (let c = 5; c < D.compassos; c++) {
        for (const b of D.padroes[floor(random() * D.padroes.length)]) {
          const batida = inicio + c * 4 + b, antes = this.entradas[this.entradas.length - 1].quem;
          // Quase sempre entra quem está há mais tempo à espera, para se conseguir ter todos acordados
          const espera = [0, 1, 2, 3, 4].filter((i) => !antes.includes(i)).sort((x, y) => ultima[x] - ultima[y]);
          if (random() < D.pares && antes.length === 1) { const par = PARES.filter((p) => !p.includes(antes[0])); if (par.length) { juntar(batida, par[floor(random() * par.length)]); continue; } }
          juntar(batida, [espera[random() < 0.7 ? 0 : floor(random() * espera.length)]]);
        }
      }
      this.total = this.entradas.reduce((n, e) => n + e.quem.length, 0);
    },

    /* ---------------- Braços ---------------- */
    /** Para onde aponta cada braço: 'lado', 'cima' ou null (em baixo). Sem a mão, conta o cotovelo. */
    lerBracos({ pose, t }) {
      if (!pose || this.estado === 'inativo') return;
      const ok = (k) => k && k.confidence >= SOR.config.CONFIANCA_MIN, [fundo, meio, topo] = cfg().ANGULOS;
      for (const [lado, nome, s] of [['E', 'left', 1], ['D', 'right', -1]]) {
        const o = pose[`${nome}_shoulder`], c = pose[`${nome}_elbow`], p = pose[`${nome}_wrist`], m = ok(p) ? p : c, b = this.braco[lado];
        if (!ok(o) || !ok(m)) { if (t - b.visto > 500) b.zona = null; continue; }
        b.visto = t;
        const ang = atan2(o.y - m.y, s * (m.x - o.x)) * 180 / PI;
        // Na fronteira entre "lado" e "cima" fica como estava, para não andar a saltar de um para o outro
        const folga = b.zona === 'cima' ? -5 : b.zona === 'lado' ? 5 : 0;
        const zona = ang > meio + folga && ang < topo ? 'cima' : ang > fundo && ang <= meio + folga ? 'lado' : null;
        if (zona !== b.zona) { b.zona = zona; b.desde = performance.now(); }
      }
    },
    aponta(i) {
      const { E, D } = this.braco;
      return i === 2 ? E.zona === 'cima' && D.zona === 'cima' : (i < 2 ? E : D).zona === (i % 4 ? 'cima' : 'lado');
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 100);
      const agora = performance.now(), tj = this.avancar(agora), batida = this.t0 === null ? tempo / this.msBatida : tj / this.msBatida;
      if (this.estado === 'pausa') return;
      this.segurarBatuta(batida);
      if (this.estado === 'jogar') this.verEntradas(tj, agora);
      this.mexerMusicos();
      this.coreto.animar(tempo / 1000, dt, batida);
      this.efeitos.animar(dt);
    },

    segurarBatuta(batida) {
      const av = this.avatarEl.components['avatar-pose'], mao = av.juntas.maoDir.position, v = (this.v = this.v || new THREE.Vector3());
      this.batuta.position.copy(mao);
      v.subVectors(mao, av.juntas.cotoveloDir.position).normalize().setY(v.y + 0.35).normalize();
      this.batuta.quaternion.setFromUnitVectors(this.batuta.up, v);
      this.batuta.scale.setScalar(1 + 0.12 * exp(-5 * (((batida % 1) + 1) % 1)));
    },

    verEntradas(tj, agora) {
      const C = cfg(), ms = this.msBatida, aviso = this.dif.aviso * ms, usados = this.aneis.map(() => false);
      let anel = 0;
      for (let k = this.primeira; k < this.entradas.length; k++) {
        const e = this.entradas[k], T = e.batida * ms;
        if (tj < T - aviso) break;
        e.feito = e.feito || {};
        for (const i of e.quem) {
          if (e.feito[i]) continue;
          const falta = (T - tj) / aviso, L = this.coreto.lugares[i];
          if (anel < this.aneis.length) { usados[anel] = true; this.aneis[anel++].mostrar(L.x, L.y + 1.05, L.z + 1, 0.85 + 1.2 * max(0, falta), min(1, (1 - falta) * 5), falta < 0.22 ? '#ffffff' : this.musicos[i].cor, 0.85); }
          if (tj > T - C.JANELA_MS[0] && this.aponta(i)) e.visto = { ...e.visto, [i]: tj };
          if (e.visto && e.visto[i] && tj > T - 70) { e.feito[i] = 1; this.entrou(i, T, tj, agora); }
          else if (tj > T + C.JANELA_MS[1] + SOR.detetorPose.folga) { e.feito[i] = -1; this.falhou(i); }
        }
        if (k === this.primeira && e.quem.every((i) => e.feito[i])) this.primeira++;
      }
      usados.forEach((u, a) => { if (!u) this.aneis[a].esconder(); });
      // Quem não é chamado há muito tempo adormece
      const compasso = tj / ms / 4;
      this.ate.forEach((ate, i) => { if (ate > 0 && compasso > ate) this.adormecer(i); });
      const ultima = this.entradas[this.entradas.length - 1];
      if (tj > (ultima.batida + 3.5) * ms) this.terminar();
    },

    entrou(i, T, tj, agora) {
      const C = cfg(), P = C.PONTOS, { E, D } = this.braco, L = this.coreto.lugares[i], onde = { x: L.x, y: L.y + 1.1, z: L.z + 1.1 };
      // No tempo = o braço chegou lá quando o anel se fechou (contando o atraso da câmara)
      const chegou = tj - (agora - (i === 2 ? max(E.desde, D.desde) : (i < 2 ? E : D).desde));
      const noTempo = abs(chegou - (C.ATRASO_MS + SOR.detetorPose.atrasoAMais) - T) < C.NO_TEMPO_MS;
      this.ate[i] = T / this.msBatida / 4 + this.dif.dura;
      this.coreto.tocar(i, true);
      camada(i, true);
      som('entrada', i);
      this.certas++;
      this.combo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      const acordados = this.ate.filter((a) => a > 0).length;
      let base = P.entrada + acordados * P.musico + min(P.comboMax, this.combo - 1) * P.combo;
      if (noTempo) { this.noTempo++; base += P.noTempo; }
      if (acordados === N && !this.cheia) {
        this.cheia = true;
        base += P.cheia;
        flash('orquestra', 'ORQUESTRA COMPLETA!', 0, 5.2);
        som('ovacao');
        for (const M of this.coreto.lugares) this.efeitos.estalar({ x: M.x, y: M.y + 1.6, z: M.z + 1 }, ['#ffd23f', '#ffffff', '#ff8fc8'], 12, 1.3);
      } else if (this.combo % 10 === 0) { flash('perfeito', `COMBO ×${this.combo}!`, i < 2 ? 2 : -2, 2.4); som('perfeito'); }
      const ganho = SOR.valer(base, this.data.dificuldade);
      this.pontos += ganho;
      this.efeitos.estalar(onde, [this.musicos[i].cor, '#ffffff', '#ffd23f'], noTempo ? 16 : 9, 1.3);
      this.efeitos.numero(`+${ganho}`, { ...onde, y: onde.y + 0.75 }, noTempo ? '#ffd23f' : '#ffffff', 1.7);
      if (noTempo) this.efeitos.numero('NO TEMPO!', { ...onde, y: onde.y + 1.35 }, '#ffd23f', 1.9);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'maestro' } }));
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 35 } }));
      if (this.certas >= 5) this.els.dica.classList.add('guardada');
      this.painel(true);
    },

    falhou(i) {
      const L = this.coreto.lugares[i];
      this.combo = 0;
      som('desafina');
      flash('falha', 'DESAFINOU!', L.x * 0.7, L.y + 1.4);
      this.adormecer(i);
      this.painel();
    },

    adormecer(i) {
      this.ate[i] = -1;
      this.cheia = false;
      this.coreto.tocar(i, false);
      camada(i, false);
    },

    mexerMusicos() {
      this.musicos.forEach((m, i) => {
        const av = m.el.components['avatar-pose'], nome = this.estado === 'fim' ? 'festejar' : this.ate[i] > 0 ? m.animacao : 'dormir';
        if (!av || !av.raiz || m.fez === nome) return;
        m.fez = nome;
        av.acao(nome, { ciclo: true });
      });
    },

    /* ---------------- Fim e painel ---------------- */
    terminar() {
      const C = cfg(), taxa = this.certas / this.total;
      if (SOR.audio) SOR.audio.pararRitmo();
      this.aneis.forEach((a) => a.esconder());
      const estrelas = C.ESTRELAS.filter((e) => taxa >= e).length;
      const recorde = SOR.recordes.registar('maestro', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      if (estrelas) { som('ovacao'); this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true }); for (let i = 0; i < N; i++) this.coreto.tocar(i, true); }
      this.mudarEstado('fim', `Acertaste ${this.certas} de ${this.total} entradas`,
        `${this.pontos} pontos, ${this.noTempo} mesmo no tempo, melhor combo ${this.melhorCombo}`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Entradas', `${this.certas}/${this.total}`], ['No tempo', this.noTempo], ['Melhor combo', `×${this.melhorCombo}`]] });
    },

    painel(cresceu = false) {
      this.pintarPainel(this.els, { feito: this.certas / this.total, conta: `${this.certas}/${this.total}`, combo: this.combo, cresceu });
    },
  });
})();
