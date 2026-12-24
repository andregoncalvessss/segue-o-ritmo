/*
 * vidros.js — Mini jogo 12: "LIMPA-VIDROS MALUCO" (lavar as janelas de um prédio até chegar ao terraço).
 *
 * O ecrã é uma janela vista de dentro de casa. O boneco está lá fora, num andaime, e imita o jogador ao espelho.
 * Cada mão leva uma esponja:
 *
 *  - Esfregar: passa-se com as mãos por cima da sujidade. Depressa sai melhor; a lama e a tinta precisam de
 *    mais do que uma passagem. A quantidade que falta em cada sítio do vidro está em predio.js.
 *  - Janela limpa: o andaime sobe para o andar de cima. Limpar depressa dá mais pontos e faz combo.
 *  - Gato: de vez em quando encosta a pata ao vidro. Tocar-lhe com a esponja é um "dá mais cinco".
 *  - Pombo: paira em frente ao vidro e, se ninguém o enxotar com a esponja, deixa lá uma prenda.
 *
 * A música dura um tempo certo e o objetivo é chegar ao terraço antes de ela acabar. Não há vidas: quem
 * demorar muito numa janela leva a ajuda de um balde de água. Só contam as mãos, por isso joga-se igual de pé,
 * sentado, só com um braço ou com os polegares (cada um leva a esponja da sua metade do vidro).
 * O cenário está em predio.js; a contagem, as pausas e as medidas do corpo em jogo-corpo.js.
 * Uso:  <a-entity jogo-vidros="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, ceil, exp, floor, hypot, max, min, random, sign, sin, PI } = Math;
  const cfg = () => SOR.config.VIDROS;
  const limitar = (v, a, b) => max(a, min(b, v));
  const entre = (a, b) => a + (b - a) * random();
  const suave = (k) => k * k * (3 - 2 * k);
  const um = (l) => l[floor(random() * l.length)];
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const camada = (i, toca) => { if (SOR.audio) SOR.audio.camada(i, toca); };
  const ordinal = (n) => (n ? `${n}.º andar` : 'rés do chão');
  const V = new THREE.Vector3(), A = new THREE.Vector3(), CIMA = new THREE.Vector3(0, 1, 0), BAIXO = new THREE.Vector3(0, -1, 0);
  const LIMITE = [1.36, 0.8]; // m: até onde a esponja vai, a partir do meio do vidro

  AFRAME.registerComponent('jogo-vidros', {
    ...SOR.jogoDeCorpo({ id: 'vidros', estilo: 'vidros', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      const id = (n) => document.getElementById(`vidros-${n}`);
      this.els = { painel: document.getElementById('painel-vidros'), conta: id('tempo'), pontos: id('pontos'), combo: id('combo'), medidor: id('medidor'), dica: id('dica') };
      this.iniciarBase();
      this.baseReceberPose = this.receberPose;
      this.receberPose = (d) => { this.baseReceberPose(d); this.lerCorpo(d); };
      document.addEventListener('sor-comando', ({ detail: d }) => { if (d.tipo === 'bracos') this.polegares = [d.esq, d.dir]; });
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg(), D = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media, compasso = 240000 / D.bpm;
      Object.assign(this, {
        dif: D, // (o cenário monta-se antes da contagem)
        duracao: ceil((SOR.simples.ativo ? SOR.config.SIMPLES.VIDROS_SEGUNDOS : D.segundos) * 1000 / compasso) * compasso, // a música acaba num compasso certo
        tam: 0, polegares: null, maos: [-1, 1].map((l) => ({ l, x: l * 0.6, y: -0.3, ax: l * 0.6, ay: -0.3, vel: 0 })),
        pontos: 0, combo: 0, melhorCombo: 0, andar: 0, limpas: 0, gatos: 0, enxotados: 0, y: 0,
        fase: 'limpa', faseEm: 0, decimo: 0, mexeuEm: 0, rangeu: 0, segundo: -1, camadas: '', gato: null, pombo: null, tipos: [], cam: 0, recuo: 0,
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
      const C = cfg();
      this.predio = SOR.predio.criar({ janelas: D.janelas });
      this.efeitos = SOR.premios.efeitos();
      this.aneis = [SOR.anelDeRitmo(), SOR.anelDeRitmo()]; // [gato ou pombo, sítio que falta limpar]
      this.esponjas = ['#ffd23f', '#ffb03a'].map((c) => SOR.predio.esponja(c));
      this.grupo.add(this.predio.g, this.efeitos.g, ...this.aneis.map((a) => a.g), ...this.esponjas.flatMap((e) => [e.g, e.cabo]));
      this.devolver = SOR.vista.tomar({ fov: C.CAMARA_FOV, near: 0.2, far: 320, ceu: false, chao: '#fff1dc', nevoeiro: { type: 'linear', near: 200, far: 320, color: '#dff4ff' } });
      // À espera no terraço estão dois amigos
      const outros = SOR.personagens.LISTA.filter((p) => p.id !== SOR.personagens.atual.id).sort(() => random() - 0.5);
      this.amigos = [-1, 1].map((l, i) => {
        const el = document.createElement('a-entity');
        el.setAttribute('avatar-pose', { personagem: outros[i].id, soltas: 1 });
        el.object3D.position.set(l * 1.85, this.predio.topo - 0.5, 0.95);
        el.object3D.visible = false;
        this.el.appendChild(el);
        return el;
      });
      this.novaJanela();
      this.desenhar(0, 16, 0);
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      if (this.predio) {
        for (const el of this.amigos) el.remove();
        this.predio.libertar();
        this.efeitos.libertar();
        this.grupo.remove(this.predio.g, this.efeitos.g);
        SOR.libertar(this.grupo);
        this.grupo.clear();
        this.predio = this.efeitos = null;
        for (let i = 0; i < 4; i++) camada(i, false);
        this.devolver();
      }
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.components['avatar-pose'].acao(null);
    },

    /** Suja a janela deste andar com um tipo diferente do anterior (a primeira é sempre só pó). */
    novaJanela() {
      if (!this.tipos.length) this.tipos = Object.keys(SOR.predio.TIPOS).filter((t) => t !== 'po' && t !== this.tipo).sort(() => random() - 0.5);
      this.tipo = this.andar ? this.tipos.pop() : 'po';
      this.predio.sujar(this.andar, this.tipo);
      const lado = -1, voa = random() < 0.5 ? -1 : 1, g = this.predio.gato.g; // (o gato fica à esquerda: à direita está a imagem da câmara)
      this.gato = { lado, quando: this.andar && random() < cfg().GATO.chance ? entre(900, 1800) : Infinity, ate: 0, feito: false };
      g.position.set(lado * 1.36, this.andar * SOR.predio.ALT + 0.44, 0.84);
      g.scale.setScalar(0.8);
      this.pombo = this.andar >= this.dif?.pombos && random() < 0.6 ? { x: voa * entre(0.3, 0.9), y: 0.5, lado: voa, quando: entre(900, 1700), estado: '' } : null;
    },

    /* ---------------- O corpo do jogador ---------------- */
    /** Onde deve estar cada esponja: a distância da mão ao ombro, ao espelho, em "tamanhos do corpo". */
    lerCorpo({ pose }) {
      if (!pose || this.estado === 'inativo' || !this.maos) return;
      const C = cfg(), M = SOR.medidas, tam = M.tamanho(pose);
      if (!tam) return;
      this.tam = this.tam ? this.tam + (tam - this.tam) * 0.12 : tam;
      this.maos.forEach((m) => {
        const lado = m.l < 0 ? 'left' : 'right', o = pose[`${lado}_shoulder`], p = M.mao(pose, lado);
        if (this.data.controlo === 'comando') { // cada polegar anda na sua metade do vidro
          const v = (this.polegares || [])[m.l < 0 ? 0 : 1] || { x: 0, y: 0 };
          m.alvo = [m.l * 0.68 + v.x * 0.74, v.y * LIMITE[1]];
        } else if (p) m.alvo = [m.l * 0.2 - ((p.x - o.x) / this.tam) * C.ALCANCE[0], ((o.y - p.y) / this.tam) * C.ALCANCE[1] + 0.06];
      });
    },

    ganhar(base, x, y, cor = '#ffd23f') {
      const n = SOR.valer(base, this.data.dificuldade);
      this.pontos += n;
      if (x !== undefined) this.efeitos.numero(`+${n}`, { x, y: this.y + SOR.predio.VIDRO.y + y, z: 0.75 }, cor, 1.15);
      this.painel();
    },
    colar(tipo, texto, x, y, tam) {
      document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado: sign(x) || 1, tam, pos: { x, y: this.y + SOR.predio.VIDRO.y + y, z: 0.6 } } }));
    },
    estalar(x, y, cores, n, tam) { this.efeitos.estalar({ x, y: this.y + SOR.predio.VIDRO.y + y, z: 0.62 }, cores, n, tam); },
    mudarFase(fase, tj) { this.fase = fase; this.faseEm = tj; },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 60);
      const agora = performance.now(), tj = this.avancar(agora);
      if (this.estado === 'pausa' || !this.predio) return;
      const joga = this.estado === 'jogar', tempoJogo = tj - (cfg().BATIDAS_CONTAGEM - 1) * this.msBatida;
      this.mexer(dt, joga && this.fase === 'limpa' ? tj : null);
      if (joga) this.regras(tj, tempoJogo, dt);
      this.desenhar(tempo / 1000, dt, tj);
    },

    /** Leva as esponjas até às mãos e limpa o caminho por onde elas passam (tj = null: só mexe). */
    mexer(dt, tj) {
      const C = cfg(), raio = this.dif.esponja || C.ESPONJA;
      for (const m of this.maos) {
        m.ax = m.x; m.ay = m.y;
        if (m.alvo) {
          const f = 1 - exp(-dt / 55);
          m.x += (limitar(m.alvo[0], -LIMITE[0], LIMITE[0]) - m.x) * f;
          m.y += (limitar(m.alvo[1], -LIMITE[1], LIMITE[1]) - m.y) * f;
        }
        m.vel += (hypot(m.x - m.ax, m.y - m.ay) / (dt / 1000) - m.vel) * 0.3;
        if (tj === null) continue;
        const saiu = this.predio.limpar(m.ax, m.ay, m.x, m.y, raio, (dt / 1000) * (C.FORCA[0] + C.FORCA[1] * min(m.vel, 3)));
        if (!saiu) continue;
        this.mexeuEm = tj;
        if (m.vel > 0.7 && tj - this.rangeu > 165) { // rangido e pingos
          this.rangeu = tj;
          som('esfrega', m.y);
          this.estalar(m.x, m.y - 0.1, ['#ffffff', '#c9f1ff'], 3, 0.5);
          document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 12 } }));
        }
      }
    },

    regras(tj, tempoJogo, dt) {
      const C = cfg(), D = this.dif, P = this.predio, passou = tj - this.faseEm;
      const falta = max(0, ceil((this.duracao - tempoJogo) / 1000));
      if (falta !== this.segundo && this.fase !== 'chegou') { this.segundo = falta; this.painel(); if (falta && falta <= 5) som('bip'); }
      if (this.fase === 'limpa') {
        const p = P.limpo;
        while (this.decimo < floor(p * 10)) { this.decimo++; this.ganhar(C.PONTOS.parte); }
        if (p >= C.LIMPA) this.janelaLimpa(tj, false);
        else if (passou > D.ajuda * (p > 0.5 ? 1000 : 2000)) { // demorou muito (quem está parado espera o dobro)
          this.mudarFase('balde', tj);
          this.colar('cascata', 'ÁGUA VAI!', 0, 0.2, 0.9);
          this.estalar(0, 0.7, ['#ffffff', '#8fdcff', '#4bb8f0'], 26, 1.6);
          som('splash');
        } else {
          this.verGato(tj, passou);
          this.verPombo(tj, passou, dt);
        }
        if (!falta && this.fase === 'limpa') {
          this.mudarFase('acabou', tj);
          this.colar('aviso', 'ACABOU O TEMPO!', 0, 0.25);
          som('apito');
          if (SOR.audio) SOR.audio.pararRitmo();
        }
      } else if (this.fase === 'balde') {
        P.vidro.escorrer(dt / 450);
        if (passou > 520) this.janelaLimpa(tj, true);
      } else if (this.fase === 'brilha') {
        P.vidro.escorrer(dt / 200);
        P.vidro.u.brilho.value = min(1, passou / C.BRILHO_MS);
        if (passou > C.BRILHO_MS) {
          this.andar++;
          this.mudarFase('sobe', tj);
          som('sobe');
          if (this.andar < D.janelas) this.novaJanela();
          else { P.vidro.m.visible = false; P.gato.g.position.set(-0.95, P.topo - 0.5, 1.1); for (const el of this.amigos) el.object3D.visible = true; }
        }
      } else if (this.fase === 'sobe') {
        const k = min(1, passou / C.SOBE_MS);
        this.y = (this.andar - 1 + suave(k) + 0.02 * sin(PI * k)) * SOR.predio.ALT;
        if (k < 1) return;
        this.decimo = 0;
        this.mexeuEm = tj;
        if (this.andar < D.janelas) this.mudarFase('limpa', tj); else this.chegar(tj, falta);
      } else if (passou > (this.fase === 'chegou' ? C.FESTA_MS : 1500)) this.terminar();
    },

    janelaLimpa(tj, ajudada) {
      const C = cfg(), P = C.PONTOS, s = (tj - this.faseEm) / 1000, rapida = !ajudada && s < this.dif.par;
      this.limpas++;
      this.combo = rapida ? this.combo + 1 : 0;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      if (this.limpas === 2) this.els.dica.classList.add('guardada');
      this.predio.gato.pata.visible = false;
      this.aneis.forEach((a) => a.esconder());
      this.ganhar(ajudada ? P.janela / 2 : P.janela + (rapida ? Math.round(P.rapidez * (1 - s / this.dif.par)) + P.combo * min(5, this.combo - 1) : 0), 0.9, 0.35, '#8df0ff');
      this.colar('brilho', ajudada ? 'LIMPO!' : rapida ? um(['A BRILHAR!', 'QUE LIMPEZA!', 'RELUZENTE!', 'NEM SE VÊ!']) : 'LIMPO!', this.andar % 2 ? -0.7 : 0.7, 0.1);
      som('brilha', this.combo);
      for (let i = 0; i < 4; i++) this.estalar(entre(-1.2, 1.2), entre(-0.6, 0.6), ['#ffffff', '#ffd23f', '#9fe9ff'], 5, 0.8);
      if (this.pombo && this.pombo.estado) this.pombo.estado = 'foge';
      this.mudarFase('brilha', tj);
      this.predio.vidro.u.brilho.value = 0;
      this.painel(true);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'vidros' } }));
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 80 } }));
    },

    chegar(tj, falta) {
      const P = cfg().PONTOS;
      this.mudarFase('chegou', tj);
      this.ganhar(P.terraco + P.sobra * falta, 0, 0.9, '#7dffb0');
      this.colar('perfeito', 'NO TERRAÇO!', 0.9, 0.55, 0.8);
      som('ovacao');
      for (const el of [this.avatarEl, ...this.amigos]) { const av = el.components['avatar-pose']; if (av && av.raiz) av.acao('festejar', { ciclo: true }); }
      for (let i = 0; i < 5; i++) this.estalar(-1.6 + i * 0.8, 0.9, ['#ff5a5f', '#ffd23f', '#6fdc7c', '#4cc9f0', '#ff8fc8'], 12, 1.3);
    },

    /** Encosta a pata ao vidro e espera por um "dá mais cinco". */
    verGato(tj, passou) {
      const q = this.gato, C = cfg(), { pata } = this.predio.gato, x = q.lado * 1.02, y = -0.3;
      if (q.feito || passou < q.quando) return;
      if (!q.ate) { q.ate = passou + C.GATO.fica_ms; pata.visible = true; som('miau'); }
      if (passou > q.ate) { q.feito = true; pata.visible = false; this.aneis[0].esconder(); return; }
      this.aneis[0].mostrar(x, this.y + SOR.predio.VIDRO.y + y, 0.6, 0.2 + 0.03 * sin(tj / 90), min(1, (passou - q.quando) / 250), '#ff8fc8', 0.13);
      if (!this.maos.some((m) => hypot(m.x - x, m.y - y) < 0.3)) return;
      q.feito = true;
      q.contente = tj;
      this.gatos++;
      this.aneis[0].esconder();
      this.ganhar(C.PONTOS.gato, x, y + 0.4, '#ff8fc8');
      this.colar('miau', 'DÁ MAIS CINCO!', x * 0.3, y - 0.12);
      this.estalar(x, y, ['#ff8fc8', '#ffffff'], 9, 0.8);
      som('miau', 1);
      setTimeout(() => { if (this.predio) this.predio.gato.pata.visible = false; }, 350);
    },

    /** Chega, paira quatro batidas em frente ao vidro e suja-o, a não ser que o enxotem. */
    verPombo(tj, passou, dt) {
      const q = this.pombo, C = cfg();
      if (!q || q.estado === 'foge') return;
      if (!q.estado) { if (passou > q.quando) { q.estado = 'chega'; q.em = tj; q.px = q.lado * 3.2; q.py = 1.2; som('pombo'); } return; }
      const k = (tj - q.em) / (C.POMBO_BATIDAS * this.msBatida);
      q.px += (q.x - q.px) * (1 - exp(-dt / 170)); q.py += (q.y - q.py) * (1 - exp(-dt / 170));
      if (k > 0.25) this.aneis[1].mostrar(q.px, this.y + SOR.predio.VIDRO.y + q.py, 0.6, 0.46 - 0.24 * k, 1, '#ff5a5f', 0.22);
      if (k > 0.2 && this.maos.some((m) => hypot(m.x - q.px, m.y - q.py) < 0.36)) {
        this.enxotados++;
        this.colar('golpe', 'XÔ!', q.px * 0.8, 0.3);
        this.ganhar(C.PONTOS.pombo, q.px, 0.2);
        this.estalar(q.px, q.py, ['#ffffff', '#cfd6e4', '#9aa6bd'], 10, 0.9);
        som('golpe');
        q.estado = 'foge';
      } else if (k > 1) {
        this.predio.salpicar(q.px, q.py - 0.34);
        this.estalar(q.px, q.py - 0.3, ['#f4f4ee', '#d8d8cc'], 6, 0.6);
        this.colar('nojo', 'PLOF!', q.px * 0.8, 0);
        som('ploc');
        q.estado = 'foge';
      }
      if (q.estado === 'foge') this.aneis[1].esconder();
    },

    /* ---------------- Desenhar ---------------- */
    desenhar(t, dt, tj) {
      const C = cfg(), { VIDRO } = SOR.predio, P = this.predio, cam = this.camaraEl.object3D, lente = this.el.sceneEl.camera, y0 = this.y + VIDRO.y;
      const balanca = 0.018 * sin(t * 1.3);
      this.avatarEl.object3D.position.set(balanca, this.y, 0);
      P.plataforma.position.x = balanca;
      P.animar(t, dt, this.y, lente ? lente.aspect : 1.78);

      // Esponjas no vidro, com um cabo até à mão do boneco
      const av = this.avatarEl.components['avatar-pose'];
      this.maos.forEach((m, i) => {
        const { g, cabo } = this.esponjas[i], mao = av && av.juntas && av.juntas[i ? 'maoDir' : 'maoEsq'];
        g.position.set(m.x, y0 + m.y, VIDRO.z - 0.09);
        g.rotation.z += (limitar((m.x - m.ax) * 9, -0.5, 0.5) - g.rotation.z) * 0.15;
        if (!mao) return;
        mao.getWorldPosition(V);
        if (this.fase === 'chegou') { g.position.lerp(A.copy(V).add(CIMA.clone().multiplyScalar(0.32)), min(1, (tj - this.faseEm) / 300)); g.rotation.z = 0.25 * sin(t * 7 + i); }
        A.copy(g.position).sub(V);
        cabo.position.copy(V).addScaledVector(A, 0.5);
        cabo.scale.y = max(0.05, A.length());
        cabo.quaternion.setFromUnitVectors(CIMA, A.normalize());
      });

      // O gato segue a esponja mais perto; contente, olha para nós
      const { g, cabeca, cauda, pata } = P.gato, q = this.gato, perto = this.maos.reduce((a, b) => (abs(b.x - g.position.x) < abs(a.x - g.position.x) ? b : a));
      const olha = q.contente && tj - q.contente < 1500 || this.fase === 'chegou' ? 0 : PI + limitar((perto.x - g.position.x) * 0.55, -0.9, 0.9);
      cabeca.rotation.y += (olha - cabeca.rotation.y) * (1 - exp(-dt / 120));
      cabeca.rotation.x = olha ? limitar(-perto.y * 0.5, -0.35, 0.35) : 0;
      cauda.rotation.z = 0.35 * sin(t * 2.4);
      if (pata.visible) {
        A.set(-q.lado * 0.34 / 0.8, 0.64 / 0.8 + 0.03 * sin(t * 9), -0.27 / 0.8); // (na escala do gato)
        pata.position.copy(A);
        pata.quaternion.setFromUnitVectors(BAIXO, V.set(-q.lado * 0.1, 0.25, -0.05).sub(A).normalize());
      }

      const b = this.pombo, bicho = P.pombo;
      bicho.g.visible = !!(b && b.estado);
      if (bicho.g.visible) {
        if (b.estado === 'foge') { b.px += b.lado * 4.5 * dt / 1000; b.py += 2.2 * dt / 1000; if (abs(b.px) > 4) this.pombo = null; }
        bicho.g.position.set(b.px, y0 + b.py + 0.03 * sin(t * 9), 0.22);
        bicho.g.rotation.y = b.estado === 'foge' ? b.lado * 1.3 : -b.lado * 0.35;
        bicho.g.scale.setScalar(1.15);
        bicho.bater(t, true);
      }

      // Se o que falta for pouco e estiver escondido, um anel mostra onde é
      if (this.fase === 'limpa' && this.estado === 'jogar' && !bicho.g.visible) {
        const onde = P.limpo > 0.6 && tj - this.mexeuEm > 900 ? P.vidro.ondeFalta() : null;
        if (onde) this.aneis[1].mostrar(onde.x, y0 + onde.y, 0.6, 0.26 + 0.05 * sin(tj / 110), 1, '#ffd23f', 0); else this.aneis[1].esconder();
      }

      // A câmara recua se o ecrã for estreito, para se ver sempre a janela toda
      const longe = VIDRO.z + max(C.CAMARA_Z - VIDRO.z, 1.66 / Math.tan(C.CAMARA_FOV * PI / 360) / (lente ? lente.aspect : 1.78));
      this.cam += ((this.maos[0].x + this.maos[1].x) * 0.05 - this.cam) * (1 - exp(-dt / 500));
      this.recuo += ((this.fase === 'chegou' ? 1 : 0) - this.recuo) * (1 - exp(-dt / 450)); // no fim recua, para se ver a festa toda
      cam.position.set(this.cam, this.y + C.CAMARA_ALTO - 0.15 * this.recuo, longe + 1.9 * this.recuo);
      cam.rotation.set(0, 0, 0);
      this.efeitos.animar(dt);

      const p = this.andar / this.dif.janelas, m = [true, p >= 0.25, p >= 0.5, p >= 0.75], chave = m.join();
      if (this.estado === 'jogar' && chave !== this.camadas) { this.camadas = chave; m.forEach((toca, i) => camada(i, toca)); }
    },

    painel(cresceu) {
      const s = this.segundo < 0 ? ceil(this.duracao / 1000) : this.segundo, D = this.dif;
      const parte = this.fase === 'limpa' && this.predio ? this.predio.limpo : 0, feito = this.fase === 'chegou' ? 1 : (this.fase === 'limpa' ? this.andar + parte : this.limpas) / D.janelas;
      this.pintarPainel(this.els, { feito: limitar(feito, 0, 1), conta: `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, combo: this.combo, cresceu });
    },

    terminar() {
      const C = cfg(), chegou = this.fase === 'chegou', taxa = this.limpas / this.dif.janelas, estrelas = C.ESTRELAS.filter((e) => taxa >= e).length;
      if (SOR.audio) SOR.audio.pararRitmo();
      const recorde = SOR.recordes.registar('vidros', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      this.mudarEstado('fim', chegou ? 'Chegaste ao terraço' : `Chegaste ao ${ordinal(this.andar)}`, `${this.pontos} pontos, ${this.limpas} janelas`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Janelas', `${this.limpas}/${this.dif.janelas}`], ['Dá mais cinco', this.gatos], ['Pombos', this.enxotados]] });
    },
  });
})();
