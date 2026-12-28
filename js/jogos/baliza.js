/*
 * baliza.js — Mini jogo 6: "BALIZA MALUCA" (defender penáltis com os braços).
 *
 * O boneco é o guarda-redes, visto de costas, dentro da baliza. As outras personagens vêm à vez
 * marcar penáltis e a bola chega à baliza numa batida da música. Defende-se com as luvas:
 *   - esticar um braço para um lado = o boneco atira-se para esse lado;
 *   - braço na diagonal ou no ar = também salta (cantos de cima);
 *   - ficar quieto, com os braços em baixo ou os dois abertos = defender o meio com o corpo.
 *
 * Regras:
 *  - Um círculo mostra para onde vai a bola e fecha-se até ela chegar.
 *  - Defesas seguidas valem cada vez mais; nos cantos valem mais; a bola de ouro vale o dobro.
 *  - Um golo só acaba o combo: não há vidas. A série tem um número fixo de remates e a barra de cima
 *    acende as estrelas.
 *  - Só conta a parte de cima do corpo: joga-se igual de pé, sentado ou com os polegares no telemóvel.
 *
 * O cenário está em estadio.js e a contagem e as pausas em jogo-corpo.js.
 * Uso:  <a-entity jogo-baliza="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, cos, exp, hypot, max, min, random, sign, sin, PI } = Math;
  const cfg = () => SOR.config.BALIZA;
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const limitar = (v, a, b) => min(b, max(a, v));

  const PENALTI = -11, RAIO_BOLA = 0.24;
  const PLANO = -0.25;                      // z onde a bola se defende: mesmo à frente do boneco
  const OMBRO = [0.21, 1.32], BRACO = 0.55; // m: do boneco, para saber até onde chegam as luvas
  const ESPERA = [2.3, -14.6];              // onde os marcadores esperam pela vez (x para cada lado, z)

  function flash(tipo, texto, x, y) {
    document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado: x < 0 ? -1 : 1, pos: { x, y, z: 0 } } }));
  }

  /** Luva de guarda-redes, virada para a frente (+z), com o punho para baixo. */
  function luva(l) {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('esfera', '#c6ff4a', [0, 0.05, 0], [0.13, 0.13, 0.08]);
    for (let i = 0; i < 4; i++) p('esfera', '#c6ff4a', [-0.09 + i * 0.06, 0.17 + (i % 3 ? 0.03 : 0), 0], [0.036, 0.085, 0.045]);
    p('esfera', '#c6ff4a', [l * 0.13, 0.05, 0.01], [0.075, 0.042, 0.045], { rot: [0, 0, l * 0.6] });
    p('cilindro', '#3a5bd9', [0, -0.07, 0], [0.085, 0.09, 0.075]);
    for (const z of [-0.075, 0.075]) p('esfera', '#ffffff', [0, 0.06, z], [0.075, 0.07, 0.018]);
    return SOR.fundir(g);
  }

  AFRAME.registerComponent('jogo-baliza', {
    ...SOR.jogoDeCorpo({ id: 'baliza', estilo: 'estadio', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = {
        painel: document.getElementById('painel-baliza'), conta: document.getElementById('baliza-defesas'), pontos: document.getElementById('baliza-pontos'),
        combo: document.getElementById('baliza-combo'), medidor: document.getElementById('baliza-medidor'), dica: document.getElementById('baliza-dica'),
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
        braco: { E: { fora: 0, cima: -1, visto: 0 }, D: { fora: 0, cima: -1, visto: 0 } }, lado: 0, salto: 0,
        atual: 0, defesas: 0, sofridos: 0, cantos: 0, pontos: 0, combo: 0, melhorCombo: 0, tremerAte: 0,
      });
      this.grupo.visible = true;
      this.avatarEl.object3D.visible = true;
      this.avatarEl.components['avatar-pose'].acao(null);
      this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.painel();
      this.enquadrar();
      this.comecarBase();
    },

    montar() {
      const C = cfg(), av = this.avatarEl.components['avatar-pose'];
      this.estadio = SOR.estadio.criar();
      this.efeitos = SOR.premios.efeitos();
      this.luvas = { E: luva(1), D: luva(-1) }; // (no boneco, a esquerda fica do lado +x)
      av.raiz.add(this.luvas.E, this.luvas.D);
      this.bola = new THREE.Group();
      this.bolas = { normal: SOR.estadio.bola(), ouro: SOR.estadio.bola('#ffd23f', '#e08a00') };
      this.bola.add(this.bolas.normal, this.bolas.ouro);
      this.bola.scale.setScalar(RAIO_BOLA);
      this.sombra = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#0c3b12', transparent: true, opacity: 0.3, depthWrite: false }));
      this.sombra.position.y = 0.02;
      this.sombra.geometry.userData.propria = this.sombra.material.userData.proprio = true;
      this.alvo = SOR.anelDeRitmo(); // fecha-se sobre o sítio aonde a bola vai chegar
      this.grupo.add(this.estadio.g, this.efeitos.g, this.bola, this.sombra, this.alvo.g);

      // Dois marcadores à vez: enquanto um remata, o outro volta para trás e troca de personagem
      this.fila = SOR.personagens.LISTA.filter((p) => p.id !== SOR.personagens.atual.id).sort(() => random() - 0.5);
      this.vezFila = 0;
      this.marcadores = [-1, 1].map((l) => {
        const el = document.createElement('a-entity'), quem = this.fila[this.vezFila++ % this.fila.length], m = { el, l, quem, fez: '' };
        el.setAttribute('avatar-pose', { personagem: quem.id });
        el.object3D.position.set(l * ESPERA[0], 0, ESPERA[1]);
        this.el.appendChild(el);
        return m;
      });
      this.estadio.mostrar(this.marcadores[0].quem);
      this.devolver = SOR.vista.tomar({
        fov: C.CAMARA_FOV, near: 0.3, far: 300, ceu: false, chao: '#d6ffc4',
        nevoeiro: { type: 'linear', near: 40, far: 150, color: this.estadio.HORIZONTE },
      });
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      const av = this.avatarEl.components['avatar-pose'];
      if (this.estadio) {
        for (const g of Object.values(this.luvas)) { av.raiz.remove(g); SOR.libertar(g); }
        for (const m of this.marcadores) m.el.remove();
        for (const g of [this.bola, this.sombra, this.alvo.g]) SOR.libertar(g);
        this.estadio.libertar();
        this.efeitos.libertar();
        this.grupo.clear();
        this.estadio = this.efeitos = null;
        this.devolver();
      }
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.rotation.set(0, 0, 0);
      av.acao(null);
    },

    /* ---------------- Remates ---------------- */
    /** Aonde chega a luva com o braço do lado l esticado no ângulo a (0 = na horizontal, 90º = no ar). */
    alcance(l, a) {
      const C = cfg(), k = cos(a) * limitar((sin(a) + 0.8) / 0.4, 0, 1), t = C.TOMBAR * k;
      const hx = OMBRO[0] + BRACO * cos(a), hy = OMBRO[1] + BRACO * sin(a);
      return { x: l * (C.ATIRAR * k + hx * cos(t) + hy * sin(t)), y: hy * cos(t) - hx * sin(t) + C.SALTO * max(0, sin(a)) };
    },

    sortear() {
      const C = cfg(), D = this.dif, [baixo, alto] = D.angulos;
      this.remates = [];
      for (let i = 0; i < D.remates; i++) {
        const antes = this.remates[i - 1] || { l: 1, a: 9 }, meio = i > 2 && antes.a !== null && random() < D.meio;
        const l = random() < 0.64 ? -antes.l : antes.l;
        let a;
        do { a = (baixo + (alto - baixo) * random()) * PI / 180; } while (antes.a !== null && l === antes.l && abs(a - antes.a) < 0.35);
        const p = meio ? { x: 0, y: 1.25 + 0.4 * random() } : this.alcance(l, a);
        this.remates.push({
          i, l, a: meio ? null : a, ...this.noPlano(p), ouro: i % 6 === 4,
          curva: random() < D.curvas ? (random() < 0.5 ? -1 : 1) * (1 + random()) : 0, arco: 0.35 + 0.5 * random(),
          base: C.BATIDAS_CONTAGEM + i * D.batidas,
        });
      }
    },

    /** O ponto do plano da defesa que, visto da câmara, fica por cima do ponto (x, y) do plano do boneco. */
    noPlano({ x, y, z = 0 }) {
      const [cy, cz] = cfg().CAMARA, k = (cz - PLANO) / (cz - z);
      return { x: x * k, y: cy + (y - cy) * k };
    },

    /* ---------------- Guarda-redes ---------------- */
    /** Para cada braço: quanto está esticado para fora e para cima (−1 a 1). Sem a mão, conta o cotovelo. */
    lerBracos({ pose, t }) {
      if (!pose || this.estado === 'inativo') return;
      const ok = (k) => k && k.confidence >= SOR.config.CONFIANCA_MIN;
      for (const [lado, nome, s] of [['E', 'left', 1], ['D', 'right', -1]]) {
        const o = pose[`${nome}_shoulder`], c = pose[`${nome}_elbow`], p = pose[`${nome}_wrist`], m = ok(p) ? p : c, b = this.braco[lado];
        if (!ok(o) || !ok(m)) { if (t - b.visto > 500) Object.assign(b, { fora: 0, cima: -1 }); continue; }
        const comp = hypot(m.x - o.x, m.y - o.y) || 1;
        Object.assign(b, { fora: (s * (m.x - o.x)) / comp, cima: (o.y - m.y) / comp, visto: t });
      }
    },

    mexerBoneco(dt) {
      const C = cfg(), { E, D } = this.braco, k = 1 - exp(-dt / C.SUAVIZAR_MS), jogar = this.estado === 'jogar';
      const estica = (b) => max(0, b.fora) * limitar((b.cima + 0.8) / 0.4, 0, 1); // braço caído não conta
      const lado = jogar ? estica(D) - estica(E) : 0;
      const cima = jogar ? max(0, abs(lado) > 0.25 ? (lado > 0 ? D : E).cima : max(E.cima, D.cima)) : 0;
      this.lado += (lado - this.lado) * k;
      this.salto += (cima - this.salto) * k;
      const o = this.avatarEl.object3D;
      o.position.set(C.ATIRAR * this.lado, C.SALTO * this.salto, 0);
      o.rotation.z = -C.TOMBAR * this.lado;
    },

    /** Põe as luvas nas mãos do boneco, a apontar para onde aponta o antebraço. */
    calcarLuvas() {
      const av = this.avatarEl.components['avatar-pose'], v = (this.v = this.v || new THREE.Vector3()), cima = (this.cima = this.cima || new THREE.Vector3(0, 1, 0));
      for (const [lado, nome] of [['E', 'Esq'], ['D', 'Dir']]) {
        const mao = av.juntas[`mao${nome}`].position, g = this.luvas[lado];
        g.position.copy(mao);
        g.quaternion.setFromUnitVectors(cima, v.subVectors(mao, av.juntas[`cotovelo${nome}`].position).normalize());
        g.scale.setScalar(1.25);
      }
    },

    /** Luvas e peito, no plano da defesa e tal como se veem do ecrã. */
    defesasPossiveis() {
      const av = this.avatarEl.components['avatar-pose'], v = new THREE.Vector3();
      const luvas = ['maoEsq', 'maoDir'].map((n) => { const p = av.juntas[n].getWorldPosition(v); return this.noPlano({ x: p.x, y: p.y, z: p.z }); });
      const o = this.avatarEl.object3D, t = o.rotation.z;
      return { luvas, peito: this.noPlano({ x: o.position.x - 1.3 * sin(t), y: o.position.y + 1.3 * cos(t) }) };
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 100);
      const agora = performance.now(), tj = this.avancar(agora);
      if (this.estado === 'pausa') return;
      this.mexerBoneco(dt);
      this.calcarLuvas();
      if (this.estado === 'jogar') this.verRemate(tj, dt, agora);
      else if (this.estado !== 'fim' && !this.remates[this.atual].partiu) this.pousarBola(this.remates[this.atual]);
      this.mexerMarcadores(tj);
      this.estadio.animar(tempo / 1000, dt, this.t0 === null ? tempo / this.msBatida : tj / this.msBatida);
      this.efeitos.animar(dt);
      this.enquadrar(agora);
    },

    tempos(r) {
      const ms = this.msBatida, D = this.dif, chuta = (r.base + D.corre) * ms;
      return { corre: r.base * ms, chuta, chega: chuta + D.voo * ms, fim: (r.base + D.batidas) * ms };
    },

    pousarBola(r) {
      this.bolas.normal.visible = !r.ouro;
      this.bolas.ouro.visible = r.ouro;
      this.bola.visible = this.sombra.visible = true;
      this.bola.position.set(0, RAIO_BOLA, PENALTI);
      this.sombra.position.set(0, 0.02, PENALTI);
      this.alvo.esconder();
    },

    verRemate(tj, dt, agora) {
      const r = this.remates[this.atual], T = this.tempos(r), C = cfg(), p = this.bola.position, s = dt / 1000;
      if (!r.partiu) this.pousarBola(r);

      // O alvo aparece um pouco antes do pontapé e fecha-se até a bola chegar
      const avisa = T.chuta - this.dif.aviso * this.msBatida, falta = (T.chega - tj) / (T.chega - avisa);
      if (!r.feito && tj >= avisa) this.alvo.mostrar(r.x, r.y, PLANO, RAIO_BOLA + 0.1 + 0.75 * max(0, falta), min(1, (1 - falta) * 5),
        r.ouro ? '#ffd23f' : falta < 0.35 ? '#7dff6b' : '#ffffff', RAIO_BOLA + 0.1);
      else this.alvo.esconder();

      if (tj >= T.chuta && !r.partiu) { r.partiu = true; som('remate'); }
      if (r.partiu && !r.feito) {
        const u = (tj - T.chuta) / (T.chega - T.chuta), k = min(1, u);
        p.set(r.x * k + r.curva * sin(PI * k), RAIO_BOLA + (r.y - RAIO_BOLA) * k + r.arco * 4 * k * (1 - k), PENALTI + (PLANO - PENALTI) * u);
        this.rodar(dt, 16);
        // Conta a melhor posição das luvas à volta do momento em que a bola passa
        if (tj > T.chega - C.JANELA_MS[0]) {
          const { luvas, peito } = this.defesasPossiveis(), raio = this.dif.raio;
          const perto = luvas.some((m) => hypot(m.x - r.x, m.y - r.y) < raio) || (abs(peito.x - r.x) < C.PEITO && r.y < peito.y + 0.45);
          if (perto && tj >= T.chega - C.JANELA_MS[0] * 0.5) this.defender(r, agora);
          else if (tj > T.chega + C.JANELA_MS[1] + SOR.detetorPose.folga) this.sofrer(r, agora);
        }
      } else if (r.feito === 'defesa') {
        r.vel.y -= 9 * s;
        p.addScaledVector(r.vel, s);
        if (p.y < RAIO_BOLA) { p.y = RAIO_BOLA; r.vel.y = abs(r.vel.y) * 0.5; r.vel.x *= 0.8; r.vel.z *= 0.8; }
        this.rodar(dt, 12);
      } else if (r.feito === 'golo') {
        if (!r.naRede) {
          p.z += 9 * s;
          if (p.z > SOR.estadio.FUNDO - 0.2) { r.naRede = true; r.vel = new THREE.Vector3(0, 0.6, -0.9); this.estadio.abanarRede(p.x, p.y); som('parede'); }
        } else {
          r.vel.y -= 9 * s;
          p.addScaledVector(r.vel, s);
          if (p.y < RAIO_BOLA) { p.y = RAIO_BOLA; r.vel.set(r.vel.x * 0.6, abs(r.vel.y) * 0.45, r.vel.z * 0.6); }
          this.rodar(dt, 4);
        }
      }
      this.sombra.position.set(p.x, 0.02, p.z);
      this.sombra.scale.setScalar(1 + p.y * 0.25);

      if (tj >= T.fim) {
        this.atual++;
        if (this.atual >= this.remates.length) { this.atual--; this.terminar(); return; }
        this.estadio.mostrar(this.marcador(this.atual).quem);
      }
    },

    rodar(dt, v) { this.bola.rotation.x -= v * dt / 1000; this.bola.rotation.z += v * 0.3 * dt / 1000; },

    defender(r, agora) {
      const C = cfg(), canto = abs(r.x) > C.CANTO, onde = { x: r.x, y: r.y, z: PLANO + 0.3 };
      r.feito = 'defesa';
      r.vel = new THREE.Vector3((r.x ? sign(r.x) : random() - 0.5) * (1.5 + 3 * random()), 2.6 + 2.4 * random(), -6 - 3 * random());
      this.defesas++;
      this.combo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      if (canto) this.cantos++;
      const base = C.PONTOS.defesa + min(C.PONTOS.comboMax, this.combo - 1) * C.PONTOS.combo + (canto ? C.PONTOS.canto : 0);
      const ganho = SOR.valer(base * (r.ouro ? 2 : 1), this.data.dificuldade);
      this.pontos += ganho;
      this.efeitos.estalar(onde, r.ouro ? ['#ffd23f', '#fff3b0', '#ffffff'] : ['#c6ff4a', '#ffffff', '#4cc9f0'], r.ouro ? 26 : 14, 1.2);
      this.efeitos.numero(`+${ganho}`, { x: r.x * 0.9, y: r.y + 0.35, z: 0.3 }, r.ouro ? '#ffd23f' : '#d8ff7a', 1.25);
      som('luva');
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'baliza' } }));
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 45 } }));
      this.estadio.festejar(canto || r.ouro ? 1 : 0.6);
      const x = r.x > 0 ? -1.25 : 1.25; // a mensagem sai do lado vazio
      if (this.combo % 5 === 0) { flash('perfeito', `COMBO ×${this.combo}!`, x, 2); som('perfeito'); som('ovacao'); this.estadio.onda(); }
      else if (r.ouro) { flash('perfeito', 'BOLA DE OURO!', x, 2); som('perfeito'); }
      else if (canto) { flash('perfeito', 'PARADÃO!', x, 2); som('perfeito'); }
      if (this.defesas >= 3) this.els.dica.classList.add('guardada');
      this.tremerAte = agora + 90;
      this.painel(true);
    },

    sofrer(r, agora) {
      r.feito = 'golo';
      this.sofridos++;
      this.combo = 0;
      this.tremerAte = agora + 220;
      flash('falha', 'GOLO!', r.x > 0 ? -1.25 : 1.25, 2);
      som('ohh');
      this.estadio.lamentar();
      this.painel();
    },

    /* ---------------- Marcadores ---------------- */
    marcador(i) { return this.marcadores[i % 2]; },
    fazer(m, nome, opcoes) {
      const av = m.el.components['avatar-pose'];
      if (!av || !av.raiz || m.fez === nome) return;
      m.fez = nome;
      av.acao(nome || null, opcoes);
    },

    mexerMarcadores(tj) {
      const D = this.dif, ms = this.msBatida, r = this.remates[this.atual], T = this.tempos(r), a = this.marcador(this.atual), o = this.marcador(this.atual + 1);
      const PONTO = [-0.32, PENALTI - 0.42];
      // Quem remata: corre para a bola, chuta e fica a ver no que deu
      const k = limitar((tj - T.corre) / (T.chuta - T.corre), 0, 1), p = a.el.object3D;
      if (!r.partiu || tj < T.chuta) {
        p.position.set(a.l * ESPERA[0] + (PONTO[0] - a.l * ESPERA[0]) * k, 0, ESPERA[1] + (PONTO[1] - ESPERA[1]) * k);
        p.rotation.y = 0;
        if (tj > T.chuta - 200 && this.estado === 'jogar') this.fazer(a, 'chutar');
        else this.fazer(a, k > 0 && this.estado === 'jogar' ? 'correr' : 'saltinhos', { ciclo: true });
      } else if (r.feito) this.fazer(a, r.feito === 'golo' ? 'festejar' : 'lamentar', { ciclo: true });
      // O outro volta para o fim da fila; quando chega, já é outra personagem
      if (this.atual === 0) { this.fazer(o, 'saltinhos', { ciclo: true }); return; }
      const v = limitar((tj - T.corre) / (1.6 * ms), 0, 1), q = o.el.object3D;
      q.position.set(PONTO[0] + (o.l * ESPERA[0] - PONTO[0]) * v, 0, PONTO[1] + (ESPERA[1] - PONTO[1]) * v);
      q.rotation.y = v < 1 ? PI + Math.atan2(PONTO[0] - o.l * ESPERA[0], PONTO[1] - ESPERA[1]) : 0;
      if (v < 1) { o.trocar = true; this.fazer(o, 'correr', { ciclo: true }); return; }
      if (o.trocar) {
        o.trocar = false;
        const av = o.el.components['avatar-pose'];
        do { o.quem = this.fila[this.vezFila++ % this.fila.length]; } while (o.quem.id === a.quem.id);
        av.vestir(o.quem);
        this.efeitos.puf({ x: q.position.x, y: 0.8, z: q.position.z + 0.4 }, ['#ffffff', '#dfe6f2']);
      }
      this.fazer(o, 'saltinhos', { ciclo: true });
    },

    /* ---------------- Fim, painel e câmara ---------------- */
    terminar() {
      const C = cfg(), total = this.remates.length, taxa = this.defesas / total;
      if (SOR.audio) SOR.audio.pararRitmo();
      const estrelas = C.ESTRELAS.filter((e) => taxa >= e).length;
      const recorde = SOR.recordes.registar('baliza', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      this.alvo.esconder();
      if (estrelas) { this.estadio.festejar(1); this.estadio.onda(); this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true }); som('ovacao'); }
      this.mudarEstado('fim', `Defendeste ${this.defesas} de ${total} remates`,
        `${this.pontos} pontos, ${this.cantos} defesas nos cantos, melhor combo ${this.melhorCombo}`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Defesas', `${this.defesas}/${total}`], ['Melhor combo', `×${this.melhorCombo}`], ['Nos cantos', this.cantos]] });
    },

    painel(cresceu = false) {
      const total = this.remates.length;
      this.pintarPainel(this.els, { feito: this.defesas / total, conta: `${this.defesas}/${total}`, combo: this.combo, cresceu });
    },

    enquadrar(agora = 0) {
      const [y, z] = cfg().CAMARA, cam = this.camaraEl.object3D, treme = SOR.calmo.treme(this.tremerAte) ? 0.05 : 0;
      cam.position.set((random() - 0.5) * treme, y + (random() - 0.5) * treme, z);
      cam.lookAt(0, y + (y - 1.62), z * 2 + 4); // (as câmaras olham para −z: aponta-se o lado contrário)
    },
  });
})();
