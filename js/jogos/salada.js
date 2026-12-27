/*
 * salada.js — Mini jogo 8: "SALADA MALUCA" (cortar fruta com golpes de braço).
 *
 * O boneco está no bar da praia, de frente, como num espelho, com uma espada de madeira em cada mão.
 * A fruta salta de trás do balcão e chega lá acima na batida.
 *
 * Regras:
 *  - Só corta um golpe: a espada tem de passar pela fruta depressa. Com o braço parado não acontece nada.
 *  - Várias frutas no mesmo golpe valem mais. Cortar na batida também (o número aparece dourado).
 *  - Botas, meias e espinhas não são fruta: tiram pontos e acabam com o combo.
 *  - O que se corta vai para o liquidificador, e de tantas em tantas frutas sai um copo de sumo.
 *  - A meio e no fim aparece uma melancia gigante, que só se abre ao fim de vários golpes.
 *  - Não há vidas: a música tem um número fixo de frutas e a barra de cima acende as estrelas.
 *  - Só conta a parte de cima do corpo: joga-se igual de pé, sentado ou com os polegares no telemóvel.
 *
 * As contas fazem-se no plano do boneco (z = 0), tal como se vê no ecrã: a fruta e as espadas estão a
 * distâncias diferentes da câmara, mas se no ecrã a espada passa por cima da fruta, corta.
 * A fruta está em frutas.js, a praia em praia.js, e a contagem e as pausas em jogo-corpo.js.
 * Uso:  <a-entity jogo-salada="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, atan2, cos, floor, hypot, max, min, random, sin, PI } = Math;
  const cfg = () => SOR.config.SALADA;
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const OMBRO = [0.21, 1.32], ALCANCE = 0.76;  // m: a fruta passa a esta distância de cada ombro, onde a espada chega bem
  const Z_FRUTA = 0.55, FUNDO = 0.25;          // m: entre o boneco e o balcão; de onde salta
  const LAMINA = [0.12, 0.33, 0.54];           // m, a partir da mão: pontos da espada que cortam
  const COPOS = 6, CORES = ['#4cc9f0', '#ff5a9d'];
  const V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

  /**
   * O que salta em cada compasso: [batida, lado (−1, 1 ou 0 = ao meio), graus à volta do ombro, tipo].
   * l = de que lado começa. As da "fila" cortam-se todas com um golpe só, de baixo para cima.
   */
  const PADROES = {
    um: (l) => [[0, l, 35], [2, -l, 35]],
    dois: (l) => [[0, l, 38], [0, -l, 38], [2, l, 10]],
    fila: (l) => [[0, l, -8], [0, l, 28], [0, l, 64], [2, -l, 30]],
    arco: (l) => [[0, l, 5], [0.5, l, 42], [1, 0, 90, 'melancia'], [1.5, -l, 42], [2, -l, 5]],
    quatro: (l) => [[0, l, 5], [0, l, 50], [0, -l, 5], [0, -l, 50]],
    seguidas: (l) => [[0, l, 20], [1, -l, 20], [2, l, 58], [3, -l, 58]],
  };
  const COM_LIXO = { // a mesma ideia, mas com uma coisa que não se pode cortar do outro lado
    um: (l) => [[0, l, 35], [2, -l, 35], [2, l, 35, 'lixo']],
    dois: (l) => [[0, l, 38], [0, -l, 38, 'lixo'], [2, l, 10], [2, -l, 50]],
    fila: (l) => [[0, l, -8], [0, l, 28], [0, l, 64], [0, -l, 30, 'lixo']],
    seguidas: (l) => [[0, l, 20], [1, -l, 20, 'lixo'], [2, l, 58], [3, -l, 30]],
  };

  function flash(tipo, texto, x, y) {
    document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado: x < 0 ? -1 : 1, pos: { x, y, z: 0 } } }));
  }

  function espada(cor) {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('cilindro', '#8a5a34', [0, 0.01, 0], [0.024, 0.17, 0.024]); p('esfera', cor, [0, -0.08, 0], 0.034);
    p('caixa', cor, [0, 0.1, 0], [0.22, 0.045, 0.06]); for (const s of [-1, 1]) p('esfera', '#ffd23f', [s * 0.11, 0.1, 0], 0.03);
    p('caixa', '#e9bd7b', [0, 0.32, 0], [0.095, 0.41, 0.035]); p('caixa', '#fff3dc', [0, 0.32, 0], [0.032, 0.39, 0.042]);
    p('cone', '#e9bd7b', [0, 0.575, 0], [0.048, 0.1, 0.018]);
    return SOR.fundir(g);
  }

  function copo(cor) {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('tronco', cor, [0, 0.08, 0], [0.05, 0.16, 0.05], { rot: [PI, 0, 0] }); p('cilindro', '#ffffff', [0, 0.165, 0], [0.054, 0.014, 0.054]);
    p('cilindro', '#ff5a5f', [0.015, 0.22, 0], [0.007, 0.13, 0.007], { rot: [0, 0, -0.25] });
    p('cilindro', '#ff9a1f', [-0.045, 0.185, 0.01], [0.035, 0.01, 0.035], { rot: [PI / 2, 0, 0] }); p('cilindro', '#ffe2a0', [-0.045, 0.185, 0.016], [0.027, 0.01, 0.027], { rot: [PI / 2, 0, 0] });
    return SOR.fundir(g);
  }

  /** Pingos de sumo que voam da fruta para o liquidificador. */
  function pingos() {
    const g = new THREE.Group(), geo = new THREE.SphereGeometry(0.045, 10, 8);
    geo.userData.propria = true;
    const lista = Array.from({ length: 15 }, () => {
      const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial());
      m.material.userData.proprio = true;
      m.visible = false;
      m.userData = { v: 1, de: new THREE.Vector3() };
      g.add(m);
      return m;
    });
    let vez = 0;
    return {
      g,
      largar(x, y, z, cor) {
        for (let i = 0; i < 3; i++) {
          const m = lista[vez++ % lista.length];
          m.material.color.set(cor);
          m.userData.v = -0.14 * i;
          m.userData.de.set(x + (random() - 0.5) * 0.15, y + (random() - 0.5) * 0.15, z);
        }
      },
      animar(dt, ate) {
        for (const m of lista) {
          const u = m.userData;
          if (u.v >= 1) { m.visible = false; continue; }
          u.v = min(1, u.v + dt / 520);
          m.visible = u.v > 0;
          m.position.lerpVectors(u.de, ate, max(0, u.v) ** 1.5);
          m.position.y += 0.55 * sin(PI * max(0, u.v));
          m.scale.setScalar(1.15 - 0.5 * max(0, u.v));
        }
      },
    };
  }

  const distancia = (px, py, a, b) => { // de um ponto ao segmento a–b
    const dx = b.x - a.x, dy = b.y - a.y, k = max(0, min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return hypot(px - a.x - dx * k, py - a.y - dy * k);
  };

  AFRAME.registerComponent('jogo-salada', {
    ...SOR.jogoDeCorpo({ id: 'salada', estilo: 'praia', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = {
        painel: document.getElementById('painel-salada'), conta: document.getElementById('salada-frutas'), pontos: document.getElementById('salada-pontos'),
        combo: document.getElementById('salada-combo'), medidor: document.getElementById('salada-medidor'), dica: document.getElementById('salada-dica'),
      };
      this.iniciarBase();
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.msBatida = 60000 / this.dif.bpm;
      this.sortear();
      this.montar();
      Object.assign(this, { proximo: 0, noAr: [], cortadas: 0, lixos: 0, pontos: 0, combo: 0, melhorCombo: 0, maiorGolpe: 0, copos: [], abana: 0 });
      this.grupo.visible = true;
      this.avatarEl.object3D.visible = true;
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.components['avatar-pose'].acao(null);
      this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.painel();
      this.comecarBase();
    },

    montar() {
      const C = cfg(), av = this.avatarEl.components['avatar-pose'];
      this.praia = SOR.praia.criar();
      this.efeitos = SOR.premios.efeitos();
      this.salpicos = SOR.frutas.salpicos();
      this.pingos = pingos();
      this.liquido = SOR.frutas.liquidificador();
      this.liquido.g.position.set(-1.5, SOR.praia.BALCAO, 1.12);
      this.liquido.g.userData.y = SOR.praia.BALCAO;
      this.boca = new THREE.Vector3(-1.5, SOR.praia.BALCAO + 1, 1.12);
      this.livres = {}; // fruta já usada, à espera de voltar a saltar
      this.espadas = ['Esq', 'Dir'].map((lado, i) => {
        const e = { lado, g: espada(CORES[i]), rasto: SOR.frutas.rasto(CORES[i]), agora: null, antes: null, vel: 0, rapida: false, golpe: 0, desde: 0, n: 0, dx: 0, dy: 0 };
        av.raiz.add(e.g);
        return e;
      });
      this.grupo.add(this.praia.g, this.efeitos.g, this.salpicos.g, this.pingos.g, this.liquido.g, ...this.espadas.map((e) => e.rasto.g));
      this.devolver = SOR.vista.tomar({ fov: C.CAMARA_FOV, near: 0.3, far: 300, ceu: false, chao: '#ffe9c4', nevoeiro: { type: 'linear', near: 45, far: 190, color: this.praia.HORIZONTE } });
      this.porCamara(0, 0);
    },

    porCamara(dx, dy) {
      const C = cfg(), cam = this.camaraEl.object3D, [x, y, z] = C.CAMARA_POSICAO, [ax, ay, az] = C.CAMARA_ALVO;
      cam.position.set(x + dx, y + dy, z);
      cam.lookAt(2 * (x + dx) - ax, 2 * (y + dy) - ay, 2 * z - az); // (as câmaras olham para −z: aponta-se o lado contrário)
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      const av = this.avatarEl.components['avatar-pose'];
      if (this.praia) {
        for (const e of this.espadas) { av.raiz.remove(e.g); SOR.libertar(e.g); }
        this.praia.libertar();
        this.efeitos.libertar();
        this.salpicos.libertar();
        this.grupo.remove(this.efeitos.g, this.salpicos.g);
        SOR.libertar(this.grupo);
        this.grupo.clear();
        this.praia = this.efeitos = null;
        this.noAr = [];
        this.devolver();
      }
      av.acao(null);
    },

    /* ---------------- O que salta e em que batida ---------------- */
    sortear() {
      const D = this.dif, inicio = cfg().BATIDAS_CONTAGEM + 2, meio = floor(D.compassos / 2) - 1;
      let lado = random() < 0.5 ? 1 : -1, saco = [], fila = [], sobras = [];
      const tirar = (s, de) => { if (!s.length) s.push(...[...de].sort(() => random() - 0.5)); return s.pop(); };
      this.saltos = [];
      for (let c = 0; c < D.compassos; c++) {
        const base = inicio + c * 4;
        if (c === meio || c === D.compassos - 2) { // melancia gigante: ocupa dois compassos
          this.saltos.push({ batida: base, x: 0, y: 2, desvia: 0, tipo: 'melancia', gigante: true });
          c++;
          continue;
        }
        const nome = c < 2 ? 'um' : tirar(fila, D.padroes), lixo = c > 2 && COM_LIXO[nome] && random() < D.lixo;
        const passos = (lixo ? COM_LIXO : PADROES)[nome](lado);
        passos.forEach(([b, l, graus, tipo], i) => {
          const a = (graus + (nome === 'um' ? (random() - 0.5) * 44 : 0)) * PI / 180;
          if (tipo === 'lixo') tipo = tirar(sobras, SOR.frutas.LIXO);
          else if (c % 5 === 4 && !passos.slice(i + 1).some((p) => p[3] !== 'lixo')) tipo = 'dourado';
          this.saltos.push({
            batida: base + b, tipo: tipo || tirar(saco, SOR.frutas.TIPOS), desvia: l * 0.2,
            x: l ? l * (OMBRO[0] + ALCANCE * cos(a)) : 0, y: OMBRO[1] + ALCANCE * sin(a) + (l ? 0 : 0.04),
          });
        });
        lado = -lado;
      }
      this.saltos.sort((p, q) => p.batida - q.batida);
      this.total = this.saltos.filter((s) => !SOR.frutas.LIXO.includes(s.tipo)).length;
      this.porCopo = this.total / COPOS;
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 100);
      const agora = performance.now(), tj = this.avancar(agora), t = tempo / 1000;
      if (this.estado === 'pausa') return;
      this.mexerEspadas(dt, agora);
      if (this.estado === 'jogar') this.verFruta(tj);
      this.cair(dt);
      this.praia.animar(t, this.t0 === null ? tempo / this.msBatida : tj / this.msBatida);
      this.liquido.animar(t, dt);
      this.pingos.animar(dt, this.boca);
      this.salpicos.animar(dt);
      this.efeitos.animar(dt);
      for (const c of this.copos) { c.v = min(1, c.v + dt / 380); c.g.scale.setScalar(c.v < 1 ? 1.25 * sin(c.v * 2.2) / sin(2.2) * (0.8 + 0.2 * c.v) : 1); }
      if (this.abana > 0) { this.abana = SOR.calmo.ativo ? 0 : max(0, this.abana - dt / 260); this.porCamara(0.035 * this.abana * sin(t * 70), 0.03 * this.abana * cos(t * 83)); }
    },

    /** Um ponto do mundo, no plano do boneco, tal como a câmara o vê. */
    noEcra(v) {
      const [cx, cy, cz] = cfg().CAMARA_POSICAO, k = cz / (cz - v.z);
      return { x: cx + (v.x - cx) * k, y: cy + (v.y - cy) * k };
    },
    /** O contrário: põe o objeto à distância z, por cima do ponto (x, y) do plano do boneco. */
    noSitio(alvo, x, y, z) {
      const [cx, cy, cz] = cfg().CAMARA_POSICAO, k = (cz - z) / cz;
      return alvo.set(cx + (x - cx) * k, cy + (y - cy) * k, z);
    },

    mexerEspadas(dt, agora) {
      const C = cfg(), av = this.avatarEl.components['avatar-pose'], s = dt / 1000;
      for (const e of this.espadas) {
        const mao = av.juntas['mao' + e.lado].position;
        e.g.position.copy(mao);
        e.g.quaternion.setFromUnitVectors(Y, V.subVectors(mao, av.juntas['cotovelo' + e.lado].position).normalize());
        e.g.updateWorldMatrix(true, false);
        const pontos = LAMINA.map((d) => this.noEcra(e.g.localToWorld(V.set(0, d, 0))));
        e.antes = e.agora || pontos;
        e.agora = pontos;
        const ponta = pontos[2], dx = (ponta.x - e.antes[2].x) / s, dy = (ponta.y - e.antes[2].y) / s;
        const virou = dx * e.dx + dy * e.dy < 0;      // mudou de sentido: é outro golpe
        e.dx += (dx - e.dx) * min(1, s * 40);
        e.dy += (dy - e.dy) * min(1, s * 40);
        const rapida = hypot(e.dx, e.dy) > C.VELOCIDADE_MIN;
        if (rapida && (!e.rapida || virou) && agora - e.desde > 130) {
          Object.assign(e, { golpe: e.golpe + 1, desde: agora, n: 0 });
          if (this.estado === 'jogar') som('golpe');
        }
        e.rapida = rapida;
        if (rapida) e.rasto.juntar(ponta.x, ponta.y, 0);
        e.rasto.animar(dt);
      }
    },

    verFruta(tj) {
      const ms = this.msBatida, sobe = this.dif.sobe * ms, fica = cfg().GIGANTE_BATIDAS * ms;
      while (this.proximo < this.saltos.length && tj >= this.saltos[this.proximo].batida * ms - sobe) this.lancar(this.saltos[this.proximo++]);
      for (const f of this.noAr) {
        if (f.corte) continue;
        const { s, o } = f, T = s.batida * ms;
        const u = tj < T ? (tj - T) / sobe : s.gigante ? max(0, tj - T - fica) / sobe : (tj - T) / sobe;
        f.x = s.x + s.desvia * u;
        f.y = s.y - (s.y - FUNDO) * u * u;
        if (s.gigante && u === 0) { // fica no ar, de um lado para o outro, à vez de cada braço
          f.x += 0.62 * sin((tj - T) / fica * PI * 2);
          f.y += 0.04 * sin((tj - T) / ms * PI);
        }
        this.noSitio(o.g.position, f.x, f.y, Z_FRUTA);
        o.g.rotation.set(f.gira[0] * u, f.gira[1] * u, f.gira[2] * u);
        f.abana = max(0, f.abana - 0.06);
        o.g.scale.setScalar((s.gigante ? 1.75 : 1) * (1 + 0.16 * f.abana));
        if (u > 1) { f.fim = true; this.perdeu(f); continue; }
        if (f.y < 0.75) continue;
        const e = this.espadas.find((x) => x.rapida && f.vistos[x.lado] !== x.golpe
          && LAMINA.some((_, i) => distancia(f.x, f.y, x.antes[i], x.agora[i]) < o.raio * (s.gigante ? 1.75 : 0.95) + cfg().FOLGA));
        if (e) this.acertar(f, e, tj - T);
      }
      this.limparFruta();
      const ultima = this.saltos[this.saltos.length - 1];
      if (this.proximo >= this.saltos.length && !this.noAr.length && tj > (ultima.batida + 3) * ms) this.terminar();
    },

    lancar(s) {
      const livres = (this.livres[s.tipo] = this.livres[s.tipo] || []), o = livres.pop() || SOR.frutas.criar(s.tipo);
      o.inteira();
      o.g.visible = true;
      o.g.scale.setScalar(1);
      this.grupo.add(o.g);
      const roda = () => (random() - 0.5) * 5;
      this.noAr.push({ s, o, x: s.x, y: FUNDO, corte: null, golpes: this.dif.golpes, abana: 0, vistos: {}, gira: s.gigante ? [1.2, 2.4, 0.4] : [roda(), roda(), roda() * 0.5] });
      som('salto');
    },

    /** A espada passou por cima de alguma coisa. */
    acertar(f, e, desvio) {
      const C = cfg(), P = C.PONTOS, { o, s } = f, ang = atan2(e.dy, e.dx);
      f.vistos[e.lado] = e.golpe;
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: o.lixo ? 160 : 35 } }));
      if (o.lixo) return this.queNojo(f, e);

      if (s.gigante && --f.golpes > 0) {
        f.abana = 1;
        this.pontos += SOR.valer(P.golpe, this.data.dificuldade);
        this.painel();
        this.abana = 0.5;
        this.salpicar(f.x + cos(ang) * 0.2, f.y + (random() - 0.5) * 0.3, o.sumo, 1.1);
        som('corte', this.dif.golpes - f.golpes);
        this.efeitos.numero(`${f.golpes}`, this.noSitio(new THREE.Vector3(), f.x, f.y + 0.05, Z_FRUTA + 0.5), '#ffd23f', 2);
        return;
      }

      f.corte = { v: 0, ang: abs(ang) > PI / 2 ? ang - Math.sign(ang) * PI : ang, dx: e.dx * 0.06 };
      e.n++;
      this.cortadas++;
      this.combo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      this.maiorGolpe = max(this.maiorGolpe, e.n);
      const noTempo = !s.gigante && abs(desvio - (C.ATRASO_MS + SOR.detetorPose.atrasoAMais)) < C.NO_TEMPO_MS;
      let base = P.fruta + min(P.comboMax, this.combo - 1) * P.combo + (noTempo ? P.noTempo : 0);
      if (s.tipo === 'dourado') { base += P.dourado; flash('perfeito', 'DE OURO!', f.x, f.y + 0.35); som('poder'); }
      if (s.gigante) {
        base += P.gigante;
        this.abana = 1;
        flash('golpe', 'MELANCIA ABERTA!', 0, 1.75);
        som('ovacao');
        for (let i = 0; i < 5; i++) this.salpicar((random() - 0.5) * 1.5, f.y + (random() - 0.5) * 0.7, o.sumo, 1.5);
      } else if (e.n >= 3) {
        base += P.golpe * (e.n - 2);
        flash('golpe', e.n === 3 ? 'TRIPLO!' : e.n === 4 ? 'QUÁDRUPLO!' : `×${e.n} NUM GOLPE!`, f.x * 0.7, min(2.25, f.y + 0.3));
        som('perfeito');
      } else if (this.combo % 15 === 0) { flash('perfeito', `COMBO ×${this.combo}!`, -f.x || 1, 1.9); som('perfeito'); }
      this.somar(base, f, noTempo ? '#ffd23f' : '#ffffff', 1.1);
      this.salpicar(f.x, f.y, o.sumo, 1);
      som('corte', this.combo);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'salada' } }));
      this.encher(f);
      if (this.cortadas >= 5) this.els.dica.classList.add('guardada');
      this.painel(true);
    },

    somar(base, f, cor, tam) {
      const ganho = SOR.valer(base, this.data.dificuldade);
      this.pontos += ganho;
      this.efeitos.numero(`+${ganho}`, this.noSitio(new THREE.Vector3(), f.x, f.y + 0.22, Z_FRUTA + 0.2), cor, tam);
    },

    salpicar(x, y, cor, tam) {
      this.salpicos.bater(...this.noSitio(V, x, y, -0.5).toArray(), cor, tam);
      this.efeitos.estalar(this.noSitio(V, x, y, Z_FRUTA + 0.1), [cor, cor, '#ffffff'], floor(9 * tam), 1.1 * tam);
    },

    queNojo(f, e) {
      const perda = min(this.pontos, SOR.valer(cfg().PONTOS.lixo, this.data.dificuldade));
      f.corte = { v: 0, ang: 0, dx: e.dx * 0.25 };
      this.lixos++;
      this.combo = 0;
      this.pontos -= perda;
      this.abana = 0.8;
      this.efeitos.numero(`-${perda}`, this.noSitio(new THREE.Vector3(), f.x, f.y + 0.25, Z_FRUTA + 0.2), '#ff5a5f', 1.4);
      this.salpicar(f.x, f.y, f.o.sumo, 1.2);
      flash('nojo', ['BLHEC!', 'QUE NOJO!', 'ISSO NÃO!'][this.lixos % 3], f.x, f.y + 0.3);
      som('nojo');
      this.painel();
    },

    perdeu(f) {
      if (f.o.lixo) return;
      this.combo = 0;
      if (f.s.gigante) flash('falha', 'FUGIU!', 0, 1.7);
      som('ploc');
      this.painel();
    },

    /* ---------------- Sumo ---------------- */
    encher(f) {
      const copos = floor(this.cortadas / this.porCopo + 1e-6), cor = f.o.sumo;
      this.pingos.largar(...this.noSitio(V, f.x, f.y, Z_FRUTA).toArray(), cor);
      this.liquido.encher((this.cortadas - copos * this.porCopo) / this.porCopo, cor);
      if (copos <= this.copos.length) return;
      const g = copo(cor), i = this.copos.length;
      g.position.set(-0.25 + i * 0.12, SOR.praia.BALCAO + 0.045, 1.15);
      g.scale.setScalar(0.01);
      this.grupo.add(g);
      this.copos.push({ g, v: 0 });
      this.pontos += SOR.valer(cfg().PONTOS.copo, this.data.dificuldade);
      this.efeitos.estalar(V.set(g.position.x, g.position.y + 0.2, 1.3), [cor, '#ffd23f', '#ffffff'], 12, 0.9);
      flash('sumo', copos === COPOS ? 'SUMO PARA TODOS!' : 'SUMO PRONTO!', -1.1, 1.9);
      som('sumo');
    },

    /** As metades a cair (a contar por si, para não ficarem no ar quando o jogo pára). */
    cair(dt) {
      for (const f of this.noAr) {
        if (!f.corte) continue;
        const c = f.corte, k = (c.v += dt / 700), { o } = f;
        this.noSitio(o.g.position, f.x + c.dx * k, f.y + 0.25 * k - 2.3 * k * k, Z_FRUTA);
        if (o.lixo) o.g.rotation.z += dt * 0.012;
        else o.abrir(c.ang, k);
        if (k >= 1) f.fim = true;
      }
      if (this.estado !== 'jogar') this.limparFruta();
    },
    limparFruta() {
      if (!this.noAr.some((f) => f.fim)) return;
      for (const f of this.noAr) if (f.fim) { f.o.g.visible = false; this.livres[f.s.tipo].push(f.o); }
      this.noAr = this.noAr.filter((f) => !f.fim);
    },

    /* ---------------- Fim e painel ---------------- */
    terminar() {
      const C = cfg(), taxa = this.cortadas / this.total;
      if (SOR.audio) SOR.audio.pararRitmo();
      const estrelas = C.ESTRELAS.filter((e) => taxa >= e).length;
      const recorde = SOR.recordes.registar('salada', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      if (estrelas) { som('ovacao'); this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true }); }
      this.mudarEstado('fim', `Cortaste ${this.cortadas} de ${this.total} frutas`,
        `${this.pontos} pontos, ${this.copos.length} copos de sumo, melhor combo ${this.melhorCombo}`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Frutas', `${this.cortadas}/${this.total}`], ['Copos de sumo', this.copos.length], ['Melhor combo', `×${this.melhorCombo}`]] });
    },

    painel(cresceu = false) {
      this.pintarPainel(this.els, { feito: this.cortadas / this.total, conta: `${this.cortadas}/${this.total}`, combo: this.combo, cresceu });
    },
  });
})();
