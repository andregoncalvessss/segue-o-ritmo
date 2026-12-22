/*
 * canoa.js — Mini jogo 11: "CANOA MALUCA" (corrida de canoas, a remar no ritmo da música).
 *
 * Quatro canoas descem um rio da selva. As mãos do jogador seguram um remo de duas pás:
 *
 *  - Remar: subir e descer as mãos, uma de cada vez. Cada troca de lado é uma remada e dá um empurrão;
 *    as remadas ao ritmo da música empurram mais, dão pontos e fazem combo.
 *  - Virar: inclinar o remo para um lado e segurar. A pá fica na água e a canoa vai para esse lado.
 *  - Cascatas: com os dois braços no ar ganha-se balanço para a descida.
 *  - Pelo caminho há bananas (pontos), correntes rápidas (turbo), pedras, troncos, jacarés, hipopótamos
 *    e remoinhos. Bater só atrasa: não há vidas, e quem não remar chega na mesma, levado pela corrente.
 *
 * Os adversários têm um andamento próprio e esperam um pouco por quem fica para trás (e vice-versa), para a
 * corrida ser renhida até ao fim. Só conta a parte de cima do corpo: joga-se igual de pé, sentado ou com os
 * polegares no telemóvel. O rio está em rio.js; a contagem, as pausas e as medidas do corpo em jogo-corpo.js.
 * Uso:  <a-entity jogo-canoa="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, atan, cos, exp, floor, hypot, max, min, random, sign, sin, PI } = Math;
  const cfg = () => SOR.config.CANOA;
  const limitar = (v, a, b) => max(a, min(b, v));
  const entre = (a, b) => a + (b - a) * random();
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const camada = (i, toca) => { if (SOR.audio) SOR.audio.camada(i, toca); };

  const BARCOS = [['#ff5a5f', '#ffd23f', 'pato'], ['#6fdc7c', '#ffffff', 'sapo'], ['#b48cff', '#ffd23f', 'tucano'], ['#4cc9f0', '#ff8fc8', 'gato']]; // cor, risca, proa
  const GRELHA = [-0.95, 0.95, -2.85, 2.85];     // m: onde cada canoa espera pela partida (a primeira é a do jogador)
  const LARGURA = 4.1;                           // m: até onde a canoa vai para cada lado
  const V = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Q = new THREE.Quaternion(), MEIA = new THREE.Quaternion(0, 1, 0, 0);

  AFRAME.registerComponent('jogo-canoa', {
    ...SOR.jogoDeCorpo({ id: 'canoa', estilo: 'canoa', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      const id = (n) => document.getElementById(`canoa-${n}`);
      this.els = { painel: document.getElementById('painel-canoa'), conta: id('lugar'), pontos: id('pontos'), combo: id('combo'), medidor: id('medidor'), dica: id('dica'), corredores: id('corredores') };
      this.iniciarBase();
      this.baseReceberPose = this.receberPose;
      this.receberPose = (d) => { this.baseReceberPose(d); this.lerCorpo(d); };
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.msBatida = 60000 / this.dif.bpm;
      this.sortear();
      Object.assign(this, {
        corpo: { tam: 0, v: 0, alto: 0, topo: 0, sentido: 0 },
        media: 0, desvio: 0, remadas: 0, ultimaRemada: -1e9, lado: 1, noTempo: 0,
        canoas: GRELHA.map((x, i) => ({ s: 0, x, v: 0, vx: 0, tomba: 0, susto: 0, roda: 0, chegou: 0, batidas: 0, m: { t: 0, alto: 0, susto: 0, festa: 0 } })),
        pontos: 0, combo: 0, melhorCombo: 0, apanhadas: 0, lugar: 1, lugarVisto: 0, chegadas: 0, intocavelAte: 0, tocouEm: 0, fimEm: 0, tempoFinal: 0, camadas: '', cam: null,
      });
      this.montar();
      this.grupo.visible = true;
      this.avatarEl.object3D.visible = true;
      this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.painel();
      this.comecarBase();
    },

    montar() {
      const C = cfg();
      this.rio = SOR.rio.criar({ metros: this.dif.metros, cascatas: this.cascatas.map((c) => c.s) });
      this.efeitos = SOR.premios.efeitos();
      this.anel = SOR.anelDeRitmo();
      this.grupo.add(this.rio.g, this.efeitos.g, this.anel.g);
      this.devolver = SOR.vista.tomar({
        fov: C.CAMARA_FOV, near: 0.3, far: 170, ceu: false, chao: '#c9f0b0',
        nevoeiro: { type: 'linear', near: 44, far: 108, color: this.rio.HORIZONTE },
      });

      // Quem corre: o jogador e três das outras personagens, sorteadas
      const eu = SOR.personagens.atual, outros = SOR.personagens.LISTA.filter((p) => p.id !== eu.id).sort(() => random() - 0.5);
      this.els.corredores.innerHTML = '';
      this.canoas.forEach((c, i) => {
        c.quem = i ? outros[i - 1] : eu;
        c.o = SOR.rio.canoa(...BARCOS[i]);
        c.remo = SOR.rio.remo(BARCOS[i][0]);
        c.o.rotation.order = 'YXZ';
        this.grupo.add(c.o);
        if (i) {
          c.el = document.createElement('a-entity');
          c.el.setAttribute('avatar-pose', { personagem: c.quem.id, soltas: 0.5 });
          this.el.appendChild(c.el);
        } else c.el = this.avatarEl;
        c.cara = document.createElement('img');
        c.cara.className = `corredor${i ? '' : ' eu'}`;
        c.cara.alt = c.quem.nome;
        c.cara.src = SOR.retratos.personagem(c.quem, i ? undefined : SOR.acessorios.usados);
        this.els.corredores.prepend(c.cara); // (o jogador fica por cima dos outros)
      });

      // O que se encontra no caminho
      const moldes = this.moldes = { banana: SOR.rio.banana() };
      for (const t of ['pedra', 'tronco', 'jacare', 'hipopotamo']) moldes[t] = SOR.rio.modelo(t);
      for (const c of this.coisas) {
        c.o = c.tipo === 'remoinho' || c.tipo === 'corrente' ? SOR.rio[c.tipo](this.rio.tempo) : moldes[c.tipo].clone();
        if (c.tipo === 'remoinho' || c.tipo === 'corrente') c.o.renderOrder = 1002; // (por cima da água)
        c.o.scale.multiplyScalar(c.tam || 1);
        c.o.visible = false;
        this.grupo.add(c.o);
      }
      for (const b of this.bananas) { b.o = moldes.banana.clone(); b.o.visible = false; this.grupo.add(b.o); }
      this.colocarCanoas(0);
      this.enquadrar(1e6);
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      if (this.rio) {
        for (const c of this.canoas) { c.remo.removeFromParent(); SOR.libertar(c.remo); if (c.el !== this.avatarEl) c.el.remove(); }
        this.rio.libertar();
        this.efeitos.libertar();
        this.grupo.remove(this.rio.g, this.efeitos.g);
        for (const m of Object.values(this.moldes)) SOR.libertar(m);
        SOR.libertar(this.grupo);
        this.grupo.clear();
        this.rio = this.efeitos = null;
        for (let i = 0; i < 4; i++) camada(i, false);
        this.devolver();
      }
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.quaternion.identity();
      this.avatarEl.components['avatar-pose'].acao(null);
    },

    /* ---------------- O percurso ---------------- */
    /** Escolhe primeiro por onde se passa bem ("caminho") e só depois põe os obstáculos, fora dele. */
    sortear() {
      const D = this.dif, L = D.metros, tipos = Object.entries(D.coisas).flatMap(([t, n]) => Array(n).fill(t));
      this.cascatas = Array.from({ length: D.cascatas }, (_, i) => ({ s: Math.round(L * (i + 1) / (D.cascatas + 1) + entre(-10, 10)) }));
      this.coisas = [];
      this.bananas = [];
      this.caminho = [{ s: 0, x: 0 }, { s: 28, x: 0 }];
      let s = 46, antes = '', x = 0;
      const por = (tipo, sc, xc, mais) => this.coisas.push({ tipo, s: sc, x: xc, ...mais });
      while (s < L - 14) {
        const c = this.cascatas.find((q) => s > q.s - 20 && s < q.s + 20);
        if (c) { this.caminho.push({ s: c.s - 8, x: 0 }, { s: c.s + 14, x: 0 }); x = 0; s = c.s + 26; continue; }
        x = limitar(x + sign(random() - 0.5 - x * 0.12) * entre(0.5, 1) * D.desvio, -2.7, 2.7);
        let tipo;
        do tipo = tipos[floor(random() * tipos.length)]; while (tipo === antes);
        antes = tipo;
        const lado = x > 0 ? -1 : 1; // o lado com mais espaço
        if (tipo === 'pedra') {
          const livres = [-3.4, -1.7, 0, 1.7, 3.4].filter((p) => abs(p - x) > 1.75).sort(() => random() - 0.5);
          for (const p of livres.slice(0, D.pedras)) por('pedra', s + entre(-1.6, 1.6), p, { r: 0.82, tam: entre(0.9, 1.1) });
        } else if (tipo === 'tronco') por('tronco', s, x + lado * 1.45, { lado });
        else if (tipo === 'jacare') por('jacare', s, x + lado * 3, { r: 0.75, anda: 1.05, fase: entre(0, 6) });
        else if (tipo === 'hipopotamo') por('hipopotamo', s, x + lado * 2.15, { r: 0.85, fase: entre(0, 6) });
        else if (tipo === 'remoinho') por('remoinho', s, x + lado * 2.4, { r: 1.25 });
        else por('corrente', s, x);
        const a = this.caminho[this.caminho.length - 1];
        this.caminho.push({ s, x });
        for (const k of [0.3, 0.45, 0.6, 0.75]) this.bananas.push({ s: a.s + (s - a.s) * k, x: a.x + (x - a.x) * k * k * (3 - 2 * k) });
        s += D.entre * entre(0.9, 1.15);
      }
      this.caminho.push({ s: L, x: 0 }, { s: L + 200, x: 0 });
    },

    /** Por onde se passa sem bater em nada. */
    caminhoEm(s) {
      const i = max(1, this.caminho.findIndex((p) => p.s > s)), a = this.caminho[i - 1], b = this.caminho[i], k = limitar((s - a.s) / (b.s - a.s), 0, 1);
      return a.x + (b.x - a.x) * k * k * (3 - 2 * k);
    },

    /* ---------------- O corpo do jogador ---------------- */
    /** v = inclinação do remo (−1 a 1: positivo com a mão esquerda em baixo); alto = os dois braços no ar.
     *  Só com o telemóvel, empurrar um polegar mergulha a pá desse lado. */
    lerCorpo({ pose, t }) {
      const c = this.corpo;
      if (!pose || this.estado === 'inativo' || !c) return;
      const C = cfg(), M = SOR.medidas, tam = M.tamanho(pose), e = tam && M.mao(pose, 'left'), d = tam && M.mao(pose, 'right');
      if (!e || !d) return;
      c.tam = c.tam ? c.tam + (tam - c.tam) * 0.12 : tam;
      const ombros = (pose.left_shoulder.y + pose.right_shoulder.y) / 2, he = (ombros - e.y) / c.tam, hd = (ombros - d.y) / c.tam;
      c.alto = he > C.NO_AR && hd > C.NO_AR ? 1 : 0;
      c.v = c.alto ? 0 : limitar((this.data.controlo === 'comando' ? he - hd : hd - he) / C.INCLINAR, -1, 1);
      // Remada: o remo mudou de sentido e já andou o suficiente para o outro lado (serve em qualquer altura e com um só braço)
      if (c.alto) { c.topo = c.v; c.sentido = 0; return; }
      if (c.sentido >= 0 && c.v < c.topo - C.BALANCO) { c.sentido = -1; c.topo = c.v; this.remada(1, t); }
      else if (c.sentido <= 0 && c.v > c.topo + C.BALANCO) { c.sentido = 1; c.topo = c.v; this.remada(-1, t); }
      c.topo = c.sentido > 0 ? max(c.topo, c.v) : c.sentido < 0 ? min(c.topo, c.v) : c.topo;
    },

    /** A pá entrou na água do lado indicado (−1 esquerda, 1 direita). */
    remada(lado, t) {
      const C = cfg(), D = this.dif, j = this.canoas[0], ms = this.msBatida;
      if (this.estado !== 'jogar' || j.chegou) return;
      // Está no ritmo quem rema sempre na mesma parte da batida: o jogo aprende qual é (conta com o atraso da câmara e o jeito de cada um)
      const volta = (v) => ((((v + ms / 2) % ms) + ms) % ms) - ms / 2;
      const erro = volta(t - this.t0 - this.pausadoMs - this.desvio), certa = abs(erro) < D.janela && t - this.ultimaRemada > ms * 0.6;
      this.desvio = volta(this.desvio + erro * (this.remadas < 5 ? 0.5 : 0.15));
      this.remadas++;
      this.ultimaRemada = t;
      this.lado = -lado;
      j.v += C.REMADA[certa ? 1 : 0] * (1 + 0.02 * min(this.combo, 10));
      som('remada', certa ? lado * 2 : lado);
      this.rio.lugar(j.s + 0.1, j.x + lado * 1.15, V);
      this.efeitos.estalar({ x: V.x, y: V.y + 0.15, z: V.z }, ['#ffffff', '#bff3f5'], certa ? 7 : 4, 0.55);
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: certa ? 35 : 15 } }));
      if (this.remadas % 2) document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'canoa' } }));
      if (!certa) { this.combo = floor(this.combo / 2); this.painel(); return; }
      this.combo++;
      this.noTempo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      this.ganhar(C.PONTOS.remada + min(C.PONTOS.comboMax, this.combo - 1) * C.PONTOS.combo, null, true);
      if (this.noTempo === 10) this.els.dica.classList.add('guardada');
    },

    ganhar(base, cor, salta) {
      const n = SOR.valer(base, this.data.dificuldade), j = this.canoas[0];
      this.pontos += n;
      if (cor) { this.rio.lugar(j.s, j.x + 0.9, V); this.efeitos.numero(`+${n}`, { x: V.x, y: V.y + 1.7, z: V.z }, cor, 1.1); }
      this.painel(salta);
    },
    /** Mensagem ao lado da canoa. */
    colar(tipo, texto, lado = this.canoas[0].x > 0 ? -1 : 1, tam) {
      const j = this.canoas[0];
      this.rio.lugar(j.s, j.x + lado * 1.6, V);
      document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado, tam, pos: { x: V.x, y: V.y + 1.6, z: V.z } } }));
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 60);
      const agora = performance.now(), tj = this.avancar(agora), s = dt / 1000;
      if (this.estado === 'pausa' || !this.rio) return;
      const b = tj / this.msBatida, j = this.canoas[0], anda = this.estado === 'jogar' || this.estado === 'fim';
      if (this.estado === 'contagem') this.rio.semaforo(floor(b) + 1); else if (this.estado === 'jogar' && b < 20) this.rio.semaforo(4);

      const c = this.corpo, m = j.m, f = 1 - exp(-dt / 60);
      m.t += (c.v - m.t) * f;
      m.alto += ((j.chegou ? 1 : c.alto) - m.alto) * (1 - exp(-dt / 90));
      m.festa = j.chegou ? 1 : 0;
      if (anda) {
        this.guiar(dt, s, tj, agora);
        this.canoas.forEach((r, i) => { if (i) this.adversario(r, i, s, b, agora); });
        if (this.estado === 'jogar') this.regras(agora, tj);
      }
      this.colocarCanoas(tempo / 1000);
      this.mostrarCoisas(tempo / 1000, dt);
      this.mostrarAnel(b, agora);
      this.rio.animar(tempo / 1000, dt, j.s, this.canoas, b);
      this.enquadrar(dt);
      this.rio.lugar(j.s, 0, V);
      this.efeitos.animar(dt);
      this.quadro = (this.quadro || 0) + 1;
      if (this.quadro % 6 === 0) this.canoas.forEach((r) => r.cara.style.setProperty('--em', limitar(r.s / this.dif.metros, 0, 1).toFixed(4)));
      if (this.estado === 'jogar') this.musica(j);
    },

    guiar(dt, s, tj, agora) {
      const C = cfg(), j = this.canoas[0], tonto = agora < this.intocavelAte - 500;
      if (j.chegou) { j.v += (1.3 - j.v) * (1 - exp(-1.5 * s)); j.vx += (-j.x * 0.8 - j.vx) * (1 - exp(-3 * s)); }
      else {
        const tarde = max(0, tj / 1000 - C.LIMITE_S); // passado este tempo, a corrente vai levando quem não rema
        j.v += (C.CORRENTE + tarde * 0.4 - j.v) * (1 - exp(-C.TRAVAO * s)) + this.rio.ingreme(j.s) * 15 * s;
        this.media += (this.corpo.v - this.media) * (1 - exp(-dt / C.LEME_MS));
        const [folga, cheio] = C.LEME, leme = sign(this.media) * limitar((abs(this.media) - folga) / (cheio - folga), 0, 1);
        j.vx += ((tonto ? 0 : -leme * C.LADO) - j.vx) * (1 - exp(-dt / (tonto ? 500 : 170)));
      }
      j.s += j.v * s;
      j.x += j.vx * s;
      if (abs(j.x) > LARGURA) { j.x = sign(j.x) * LARGURA; j.vx = -sign(j.x) * 1.2; j.v *= 0.93; if (agora - this.tocouEm > 900) { this.tocouEm = agora; som('toc'); } }
      for (const q of ['susto', 'roda']) j[q] = max(0, j[q] - dt / (q === 'roda' ? 1100 : 700));
      j.m.susto = j.susto;
    },

    /** Um adversário: vai pelo caminho livre, com o seu andamento, e espera um pouco por quem ficou para trás. */
    adversario(c, i, s, b, agora) {
      const D = this.dif, j = this.canoas[0], L = D.metros;
      const espera = c.chegou || j.chegou ? 0 : limitar((j.s - c.s) * 0.012, -0.16, 0.14) * (j.s > L * 0.8 ? 0.6 : 1);
      const alvo = c.chegou ? 1 : D.andamento * D.rivais[i - 1] * (1 + espera) * (1 + 0.05 * sin(agora / 2300 + i * 2));
      c.v += (alvo - c.v) * (1 - exp(-(c.chegou ? 1.2 : 1.6) * s));
      c.s += c.v * s;
      const aperto = this.coisas.some((q) => abs(q.s - c.s) < 7) ? 0.3 : 1, x = c.chegou ? GRELHA[i] : this.caminhoEm(c.s + 5) + [0, -0.8, 0.85, 0][i] * aperto;
      c.vx += (limitar((x - c.x) * 1.6, -2.6, 2.6) - c.vx) * (1 - exp(-6 * s));
      c.x += c.vx * s;
      // Encostam-se sem se atravessarem
      for (let k = 0; k < i; k++) {
        const o = this.canoas[k], ds = c.s - o.s, dx = c.x - o.x, perto = 1.05 - abs(dx);
        if (abs(ds) > 2.9 || perto <= 0) continue;
        const l = sign(dx) || 1;
        c.x += l * perto * 5 * s;
        if (!k && !o.chegou) {
          o.x -= l * perto * 3 * s;
          if (abs(ds) < 2.4 && agora - this.tocouEm > 1100) { this.tocouEm = agora; som('toc'); }
        } else o.x -= l * perto * 3 * s;
      }
      c.x = limitar(c.x, -LARGURA, LARGURA);
      const naQueda = this.cascatas.some((q) => c.s > q.s - 3 && c.s < q.s + 8);
      c.m.alto += ((naQueda || (c.chegou && c.lugar < 3) ? 1 : 0) - c.m.alto) * (1 - exp(-8 * s));
      c.m.t += (sin(PI * (b + 0.5)) * (c.chegou ? 0.25 : 1) - c.m.t) * (1 - exp(-20 * s));
      c.m.festa = c.chegou && c.lugar < 3 ? 1 : 0;
      if (!c.chegou && c.s >= L) { c.chegou = agora; c.lugar = ++this.chegadas; }
    },

    /* ---------------- Regras ---------------- */
    regras(agora, tj) {
      const C = cfg(), D = this.dif, j = this.canoas[0], c = this.corpo;
      if (j.chegou) { if (agora > this.fimEm) this.terminar(); return; }

      for (const q of this.cascatas) {
        if (!q.avisou && j.s > q.s - 24) { q.avisou = true; this.colar('cascata', 'BRAÇOS NO AR!', 1, 1.15); som('alto'); }
        if (!q.caiu && j.s > q.s) { q.caiu = true; som('cascata'); }
        if (!q.feita && c.alto && j.s > q.s - 5 && j.s < q.s + 7) {
          q.feita = true;
          j.v += C.TURBO;
          this.colar('turbo', 'IUPIII!');
          this.ganhar(C.PONTOS.cascata, '#8df0ff');
          som('turbo');
        }
        if (!q.bateu && j.s > q.s + this.rio.QUEDA.comp) {
          q.bateu = true;
          j.susto = max(j.susto, 0.5);
          this.salpicar(20, 1.7);
          som('splash');
          this.efeitos.puf({ x: this.rio.lugar(j.s, j.x, V).x, y: V.y + 0.2, z: V.z });
        }
      }

      for (const b of this.bananas) if (!b.foi && abs(b.s - j.s - 0.3) < 1.5 && abs(b.x - j.x) < 0.85) {
        b.foi = true;
        b.o.visible = false;
        this.apanhadas++;
        som('banana', this.apanhadas);
        this.rio.lugar(b.s, b.x, V);
        this.efeitos.estalar({ x: V.x, y: V.y + 0.8, z: V.z }, ['#ffd23f', '#fff3b0'], 6, 0.6);
        this.ganhar(C.PONTOS.banana, '#ffd23f');
      }

      for (const q of this.coisas) {
        if (q.foi || abs(q.s - j.s) > 4.2) continue;
        const ds = q.s - j.s, dx = j.x - (q.agora ?? q.x);
        if (q.tipo === 'corrente') { if (abs(ds) < 3.2 && abs(dx) < 1.35) { q.foi = true; j.v += C.TURBO; this.colar('turbo', 'VRUUUM!'); this.ganhar(C.PONTOS.corrente, '#ffb03a'); som('turbo'); } continue; }
        if (agora < this.intocavelAte) continue;
        if (q.tipo === 'remoinho') { if (hypot(ds, dx) < 1.5) { q.foi = true; j.roda = 1; this.bater(agora, 0, 'GLUGLUGLU!', 0.55); som('glup'); } continue; }
        const bate = q.tipo === 'tronco' ? abs(ds) < 1.7 && dx * q.lado > -0.35 : abs(ds) < q.r + 1.1 && abs(dx) < q.r + 0.36;
        if (bate) { q.foi = true; this.bater(agora, q.tipo === 'tronco' ? -q.lado : sign(dx) || 1, { pedra: 'TOC!', tronco: 'CATRAPUM!', jacare: 'NHAC!', hipopotamo: 'BOING!' }[q.tipo], 0.35); som(q.tipo === 'jacare' ? 'golpe' : 'toc'); }
      }

      // Lugar na corrida
      const lugar = 1 + this.canoas.filter((r, i) => i && (r.chegou || r.s > j.s)).length;
      if (lugar !== this.lugar) {
        if (lugar < this.lugar && tj > 9000 && agora - this.lugarVisto > 1600) { this.colar('lugar', lugar === 1 ? 'EM PRIMEIRO!' : `${lugar}.º LUGAR!`, undefined, 0.8); som('perfeito'); }
        if (lugar < this.lugar) this.lugarVisto = agora;
        this.lugar = lugar;
        this.painel();
      }
      if (j.s >= D.metros) {
        j.chegou = agora;
        j.lugar = this.lugar = ++this.chegadas;
        this.tempoFinal = tj - (C.BATIDAS_CONTAGEM - 1) * this.msBatida;
        this.fimEm = agora + C.FIM_ESPERA_MS;
        this.ganhar(C.PONTOS.lugar[j.lugar - 1], '#7dffb0');
        this.colar('lugar', j.lugar === 1 ? 'GANHASTE!' : `${j.lugar}.º LUGAR!`);
        this.salpicar(26, 2, ['#ff5a5f', '#ffd23f', '#6fdc7c', '#4cc9f0', '#ff8fc8']);
        this.rio.festejar(1);
        som(j.lugar < 3 ? 'ovacao' : 'aplausos');
      }
    },

    bater(agora, lado, texto, trava) {
      const j = this.canoas[0];
      this.intocavelAte = agora + 1300;
      j.v = max(1.4, j.v * trava);
      j.vx = lado * 3.4;
      j.susto = 1;
      this.combo = 0;
      this.colar('falha', texto);
      this.salpicar(10, 1.1);
      this.painel();
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 160 } }));
    },
    salpicar(n, tam, cores = ['#ffffff', '#bff3f5', '#7fdfe6']) {
      const j = this.canoas[0];
      this.rio.lugar(j.s + 0.9, j.x, V);
      this.efeitos.estalar({ x: V.x, y: V.y + 0.4, z: V.z }, cores, n, tam);
    },

    /** Mais instrumentos quando o combo cresce, em primeiro lugar e na reta da meta. */
    musica(j) {
      const m = [true, this.combo > 3, this.lugar === 1, j.s > this.dif.metros * 0.8], chave = m.join();
      if (chave === this.camadas) return;
      this.camadas = chave;
      m.forEach((toca, i) => camada(i, toca));
    },

    /* ---------------- Desenhar ---------------- */
    colocarCanoas(t) {
      this.canoas.forEach((c, i) => {
        const { o, m } = c, R = this.rio, frente = R.altura(c.s + 1.3), atras = R.altura(c.s - 1.3);
        c.tomba += ((m.t * 0.1 + c.vx * 0.05) - c.tomba) * 0.12;
        R.lugar(c.s, c.x, o.position);
        o.position.y = (frente + atras) / 2 + 0.04 * sin(t * 2.1 + i * 1.7);
        const roda = 2 * PI * (1 - c.roda) * (c.roda > 0 ? 1 : 0);
        o.rotation.set(atan((frente - atras) / 2.6) + 0.03 * sin(t * 1.6 + i), R.giro(c.s) - c.vx * 0.1 + roda, c.tomba + 0.22 * c.susto * sin(c.susto * 16));
        const av = c.el.components && c.el.components['avatar-pose'];
        if (!av || !av.raiz) return;
        if (!c.pronto) { c.pronto = true; av.acao('remar', { ciclo: true, m }); av.raiz.add(c.remo); }
        c.el.object3D.position.copy(o.position).add(V.set(0, 0, 0.12).applyQuaternion(o.quaternion));
        c.el.object3D.quaternion.copy(o.quaternion);
        if (i) c.el.object3D.quaternion.multiply(MEIA); // (os adversários não estão de costas: dão meia volta)
        // O remo vai de uma mão à outra
        const a = av.juntas.maoEsq.position, d = av.juntas.maoDir.position;
        c.remo.position.addVectors(a, d).multiplyScalar(0.5);
        W.subVectors(d, a);
        if (W.length() > 0.12) c.remo.quaternion.slerp(Q.setFromUnitVectors(X, W.normalize()), 0.5);
      });
    },

    mostrarCoisas(t) {
      const R = this.rio, j = this.canoas[0];
      for (const c of this.coisas) {
        c.o.visible = c.s > j.s - 9 && c.s < j.s + 95;
        if (!c.o.visible) continue;
        if (c.anda) c.agora = c.x + c.anda * sin(t * 0.9 + c.fase);
        R.lugar(c.s, c.agora ?? c.x, c.o.position);
        c.o.rotation.y = R.giro(c.s) + (c.tipo === 'tronco' && c.lado < 0 ? PI : c.tipo === 'jacare' && cos(t * 0.9 + c.fase) < 0 ? PI : 0);
        if (c.tipo === 'remoinho' || c.tipo === 'corrente') { c.o.position.y += 0.05; continue; }
        c.o.position.y += 0.05 * sin(t * 1.9 + c.s) - (c.fase && c.tipo === 'hipopotamo' ? 0.16 * (1 + sin(t * 1.1 + c.fase)) : 0);
      }
      for (const b of this.bananas) {
        b.o.visible = !b.foi && b.s > j.s - 5 && b.s < j.s + 60;
        if (!b.o.visible) continue;
        R.lugar(b.s, b.x, b.o.position);
        b.o.position.y += 0.75 + 0.1 * sin(t * 3 + b.s);
        b.o.rotation.set(0, t * 2 + b.s, 0.25);
      }
    },

    /** O anel fecha-se na água a cada batida, do lado onde a pá deve entrar a seguir. */
    mostrarAnel(b, agora) {
      const j = this.canoas[0], c = this.corpo, falta = 1 - ((b % 1) + 1) % 1;
      if (this.estado !== 'jogar' || j.chegou || c.alto || this.combo > 14 || this.rio.ingreme(j.s) > 0.05) { this.anel.esconder(); return; }
      this.rio.lugar(j.s + 0.15, j.x + this.lado * 1.3, V);
      const certa = agora - this.ultimaRemada < 260 && this.combo > 0;
      this.anel.mostrar(V.x, V.y + 0.35, V.z, 0.3 + 0.55 * falta, min(1, (1 - falta) * 4), certa ? '#6fdc7c' : '#ffd23f', 0.3);
      this.anel.g.quaternion.copy(this.camaraEl.object3D.quaternion);
    },

    /** Atrás da canoa e um pouco acima; depois da meta dá a volta para se ver a festa. */
    enquadrar(dt) {
      const C = cfg(), j = this.canoas[0], R = this.rio, cam = this.camaraEl.object3D, k = (ms) => 1 - exp(-dt / ms);
      const q = this.cam = this.cam || { x: j.x, y: 0, v: 0, volta: 0, giro: 0, queda: 0 };
      q.x += (j.x * 0.8 - q.x) * k(260);
      q.y += (R.altura(j.s + 1) - q.y) * k(200);
      q.v += (limitar((j.v - 6) / 10, 0, 1) - q.v) * k(500);
      q.giro += (R.giro(j.s + 3) - q.giro) * k(240);
      q.queda += (R.ingreme(j.s + 1.5) * 2.4 - q.queda) * k(170); // (nas cascatas sobe, para se ver quem vai na canoa)
      q.volta += ((j.chegou ? 1 : 0) - q.volta) * k(1100);
      const [atras, alto, olha] = C.CAMARA, ang = q.giro + 2.6 * q.volta, d = atras + 0.9 * q.v - 0.6 * q.volta;
      R.lugar(j.s, q.x + (j.x - q.x) * q.volta, V);
      cam.position.set(V.x + sin(ang) * d, q.y + alto + q.queda - 1.1 * q.volta, V.z + cos(ang) * d);
      // (as câmaras olham para −z: aponta-se o lado contrário)
      W.set(V.x - sin(q.giro) * olha * (1 - q.volta), q.y + 1 + 0.15 * q.volta, V.z - cos(q.giro) * olha * (1 - q.volta));
      cam.lookAt(2 * cam.position.x - W.x, 2 * cam.position.y - W.y, 2 * cam.position.z - W.z);
      const treme = j.susto * j.susto * 0.12;
      cam.position.x += treme * sin(j.susto * 60); cam.position.y += treme * cos(j.susto * 47);
    },

    painel(cresceu) {
      this.pintarPainel(this.els, { feito: limitar(this.canoas[0].s / this.dif.metros, 0, 1), conta: `${this.lugar}.º`, combo: this.combo, cresceu });
    },

    terminar() {
      const lugar = this.canoas[0].lugar, s = this.tempoFinal / 1000, tempo = `${floor(s / 60)}:${String(floor(s % 60)).padStart(2, '0')},${floor((s * 10) % 10)}`;
      if (SOR.audio) SOR.audio.pararRitmo();
      const recorde = SOR.recordes.registar('canoa', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      this.mudarEstado('fim', lugar === 1 ? 'Ganhaste a corrida' : `Chegaste em ${lugar}.º lugar`, `${this.pontos} pontos, ${this.apanhadas} bananas`,
        { estrelas: 4 - lugar, pontos: this.pontos, recorde, dados: [['Lugar', `${lugar}.º`], ['Tempo', tempo], ['Bananas', this.apanhadas]] });
    },
  });
})();
