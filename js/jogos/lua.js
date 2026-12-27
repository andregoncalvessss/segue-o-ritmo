/*
 * lua.js — Mini jogo 10: "SALTO À LUA" (saltar na batida e fazer truques no ar).
 *
 * O boneco está no trampolim do jardim e quer chegar à Lua, de trampolim em trampolim:
 *
 *  - Cada salto dura um compasso. Ao tocar na rede é preciso saltar: conta um salto a sério ou atirar os
 *    braços ao ar (joga-se de pé, sentado ou com os polegares). Quanto mais certo na batida, mais se sobe.
 *  - No ar, um amigo aparece numa bolha a fazer uma pose. Quem a imitar faz um truque: dá uma pirueta,
 *    ganha pontos e sobe mais um pouco.
 *  - Trampolim dourado: "1, 2, 3, já!". Quatro saltos seguidos, um por batida, enchem a mola e lançam o
 *    boneco num salto gigante, com três truques pelo caminho.
 *  - Quem falha fica aos saltinhos no mesmo trampolim: não há vidas. A música tem um número fixo de saltos e
 *    a barra de cima é o caminho até à Lua, com a altura "a sério" (nuvens, aviões, estação espacial…).
 *
 * A câmara acompanha a subida sem andar aos saltos (não enjoa). O cenário está em subida.js; a contagem, as
 * pausas e as medidas do corpo em jogo-corpo.js.
 * Uso:  <a-entity jogo-lua="ativo: true; dificuldade: media"></a-entity>
 */
(function () {
  const THREE = AFRAME.THREE;
  const { abs, exp, floor, log, max, min, random, round, sin, sqrt, PI } = Math;
  const cfg = () => SOR.config.LUA;
  const limitar = (v, a, b) => max(a, min(b, v));
  const parte = (v, a, b) => { const k = limitar((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const camada = (i, toca) => { if (SOR.audio) SOR.audio.camada(i, toca); };

  // bracos = [esquerdo, direito], tal como se veem no ecrã; giro = a pirueta que o boneco dá
  const TRUQUES = [
    { bracos: ['lado', 'lado'], nome: 'AVIÃO!', giro: 'piao' },
    { bracos: ['cima', 'baixo'], nome: 'SUPER-HERÓI!', giro: 'mortal' }, { bracos: ['baixo', 'cima'], nome: 'SUPER-HERÓI!', giro: 'mortal' },
    { bracos: ['lado', 'baixo'], nome: 'RODA!', giro: 'roda', lado: -1 }, { bracos: ['baixo', 'lado'], nome: 'RODA!', giro: 'roda', lado: 1 },
  ];
  const TRUQUES_DIFICEIS = [...TRUQUES, { bracos: ['cima', 'lado'], nome: 'SETA!', giro: 'piao' }, { bracos: ['lado', 'cima'], nome: 'SETA!', giro: 'piao' }];
  const LUGARES = [-1.7, 1]; // os trampolins alternam entre estes dois x (à direita fica a bolha do amigo)
  // Altura "a sério", em metros, para cada parte do caminho
  const ALTURAS = [[0, 1], [0.08, 60], [0.2, 900], [0.3, 2000], [0.42, 9000], [0.52, 18000], [0.62, 90000], [0.76, 400000], [0.88, 36e6], [1, 384.4e6]];
  const PEITO = 1.25; // altura do peito do boneco, de onde apanha as estrelas

  function altura(p) {
    const i = max(1, ALTURAS.findIndex(([a]) => a >= p)), [a, m] = ALTURAS[i - 1], [b, n] = ALTURAS[i];
    const v = p <= 0 ? 0 : exp(log(m) + (log(n) - log(m)) * (p - a) / (b - a));
    const [q, u] = v < 1000 ? [v, 'm'] : [v / 1000, 'km'], passo = 10 ** max(0, floor(log(max(1, q)) / Math.LN10) - 1);
    return `${(p >= 1 ? 384400 : round(q / passo) * passo).toLocaleString('pt-PT').replace(/\s/g, ' ')} ${u}`;
  }

  /** Salto de um trampolim para outro: uma parábola que passa "folga" metros acima do segundo (v = 0..1).
   *  arco = quanto o boneco vai acima da câmara. */
  function parabola(v, sobe, folga) {
    const h = sobe + folga, cimo = sqrt(h) / (sqrt(h) + sqrt(folga));
    const y = v < cimo ? h * (1 - ((cimo - v) / cimo) ** 2) : sobe + folga * (1 - ((v - cimo) / (1 - cimo)) ** 2);
    return { y, arco: min(1.75, h / (4 * cimo * cimo)) * 4 * v * (1 - v) };
  }

  /** Bola de sabão à volta do amigo: o fundo (atrás dele) é claro, para se ver bem a pose, e à frente só há o
   *  contorno e o brilho. O contorno fica dourado enquanto se acerta (uniforme "certo", 0..1). */
  function bolha() {
    const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 40, 28), uniforms = { certo: { value: 0 } };
    geo.userData.propria = true;
    // d = posição no disco que se vê (o centro é 0 e a borda fica a 1)
    const vertexShader = 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }';
    const camada = (side, renderOrder, cor) => {
      const mat = new THREE.ShaderMaterial({ uniforms, vertexShader, side, transparent: true, depthWrite: false,
        fragmentShader: `varying vec3 vN, vV; uniform float certo; void main() { vec3 n = normalize(vN), v = normalize(vV), x = normalize(cross(vec3(0.0, 1.0, 0.0), v)); vec2 d = vec2(dot(n, x), dot(n, cross(v, x))); float r = length(d); ${cor} }` });
      mat.userData.proprio = true;
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = renderOrder;
      g.add(m);
    };
    camada(THREE.BackSide, 1599, 'gl_FragColor = vec4(mix(mix(vec3(0.90, 0.97, 1.0), vec3(0.60, 0.84, 1.0), smoothstep(-0.7, 0.8, d.y)), vec3(1.0, 0.95, 0.70), certo), 0.88);');
    camada(THREE.FrontSide, 1600, `float a = atan(d.y, d.x), aro = smoothstep(0.88, 0.91, r), risco = smoothstep(0.03, 0.015, abs(r - 0.885));
      float brilho = smoothstep(0.055, 0.04, abs(r - 0.76)) * smoothstep(0.36, 0.31, abs(a - 2.45)) + smoothstep(0.06, 0.045, distance(d, 0.76 * vec2(cos(1.9), sin(1.9))));
      vec3 iris = 0.5 + 0.5 * cos(6.28 * (r * 2.0 + vec3(0.0, 0.33, 0.67)) + a * 2.0);
      vec3 c = mix(iris, mix(vec3(1.0), vec3(1.0, 0.80, 0.20), certo), max(aro, brilho));
      c = mix(c, vec3(0.05, 0.08, 0.19), risco * (1.0 - brilho));
      gl_FragColor = vec4(c, max(max(aro, brilho), max(risco * 0.9, 0.22 * smoothstep(0.5, 0.9, r))));`);
    g.userData.certo = uniforms.certo;
    return g;
  }

  AFRAME.registerComponent('jogo-lua', {
    ...SOR.jogoDeCorpo({ id: 'lua', estilo: 'lua', cfg }),

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = {
        painel: document.getElementById('painel-lua'), conta: document.getElementById('lua-altura'), pontos: document.getElementById('lua-pontos'),
        combo: document.getElementById('lua-combo'), medidor: document.getElementById('lua-medidor'), dica: document.getElementById('lua-dica'),
      };
      this.iniciarBase();
      this.baseReceberPose = this.receberPose;
      this.receberPose = (d) => { this.baseReceberPose(d); this.lerCorpo(d); };
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.topo = this.dif.topo;
      this.sortear();
      Object.assign(this, {
        corpo: { tam: 0, t: 0, medidas: {}, pronto: false, desde: 0 }, zonas: ['baixo', 'baixo'],
        i: -1, nivel: 0, x: LUGARES[1], voo: null, carga: 0, segura: 0, pose: null, giro: null, paraLua: false, chegou: 0, abanou: 0,
        pontos: 0, combo: 0, melhorCombo: 0, certos: 0, truquesFeitos: 0, apanhadas: 0,
        boneco: { v: -1, achata: 0, giro: 0, tipo: '', lado: 1 }, vento: 0, alturaMax: 0, musica: '',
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
      const C = cfg(), av = this.avatarEl.components['avatar-pose'];
      this.subida = SOR.subida.criar(this.topo);
      this.efeitos = SOR.premios.efeitos();
      this.anel = SOR.anelDeRitmo();
      this.redes = [0, 1, 2, 3].map(() => { const T = SOR.subida.trampolim(); T.g.visible = false; this.grupo.add(T.g); return { T, x: 0, y: 0, de: 0, nasce: 1, vibra: 0, viva: false }; });
      this.rede = this.redes[0];
      this.rede.T.usar('jardim');
      Object.assign(this.rede, { x: this.x, viva: true });
      this.contaRedes = 0;
      // Estrelas para apanhar ao subir
      const geo = SOR.subida.estrela(), mat = new THREE.MeshToonMaterial({ color: '#ffd23f', emissive: '#a86a00', emissiveIntensity: 0.5 });
      mat.userData.proprio = true;
      this.estrelas = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(geo, mat); m.visible = false; this.grupo.add(m); return { m, viva: false }; });
      // O amigo da bolha: no jardim está cá em baixo a acenar
      const lista = SOR.personagens.LISTA.filter((p) => p.id !== SOR.personagens.atual.id);
      const el = document.createElement('a-entity');
      el.setAttribute('avatar-pose', { personagem: lista[floor(random() * lista.length)].id, soltas: 0.6 });
      this.el.appendChild(el);
      this.amigo = { el, bolha: bolha(), tam: 0, fez: '' };
      this.grupo.add(this.subida.g, this.efeitos.g, this.anel.g, this.amigo.bolha);
      av.acao('trampolim', { ciclo: true, m: this.boneco });
      for (let i = 0; i < 4; i++) camada(i, false);

      this.devolver = SOR.vista.tomar({ fov: C.CAMARA_FOV, near: 0.3, far: 130, ceu: false, chao: '#a9c8ff', nevoeiro: { type: 'linear', near: 90, far: 260, color: '#dff4ff' } });
      this.cam = { x: 0.35 * this.x, y: 0, z: C.CAMARA_Z, antes: 0, vel: 0 };
      const { renderer, camera, object3D } = this.el.sceneEl;
      if (camera) renderer.compile(object3D, camera); // (os materiais ficam prontos durante o PREPARA-TE)
      this.camaraEl.object3D.rotation.set(0, 0, 0);
      this.camaraEl.object3D.position.set(this.cam.x, C.CAMARA_ALTO, this.cam.z);
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      this.grupo.visible = false;
      if (this.subida) {
        this.amigo.el.remove();
        this.subida.libertar();
        this.efeitos.libertar();
        this.grupo.remove(this.subida.g, this.efeitos.g);
        SOR.libertar(this.grupo);
        this.grupo.clear();
        this.subida = this.efeitos = null;
        for (let i = 0; i < 4; i++) camada(i, false);
        this.devolver();
      }
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.components['avatar-pose'].acao(null);
    },

    /* ---------------- A lista de saltos ---------------- */
    /** b = batida em que se toca na rede; dura = batidas até tocar na seguinte. */
    sortear() {
      const D = this.dif, lista = [], poses = D.dificeis ? TRUQUES_DIFICEIS : TRUQUES;
      let b = cfg().BATIDAS_CONTAGEM, antes = null;
      const truque = () => { let t; do t = poses[floor(random() * poses.length)]; while (t === antes); antes = t; return t; };
      for (let g = 0; g < D.grupos; g++) {
        for (let i = 0; i < D.saltos; i++, b += 4) lista.push({ b, dura: 4, tipo: 'salto', truques: g + i > 0 && random() < D.truques ? [truque()] : [] });
        if (g === D.grupos - 1) break;
        for (let n = 1; n <= 3; n++, b++) lista.push({ b, dura: 1, tipo: 'carga', n, truques: [] });
        lista.push({ b, dura: 9, tipo: 'super', truques: [truque(), truque(), truque()] });
        b += 9;
      }
      this.saltos = lista;
      this.fimB = b;
    },

    /* ---------------- O corpo do jogador ---------------- */
    /** Descobre quando se salta: as mãos (ou os ombros, num salto a sério) sobem de repente. */
    lerCorpo({ pose, t }) {
      if (!pose || this.estado === 'inativo' || !this.corpo) return;
      const c = this.corpo, D = SOR.medidas, tam = D.tamanho(pose), dt = limitar(t - c.t, 8, 200), S = cfg().SALTAR;
      if (!tam) return;
      c.t = t;
      c.tam = c.tam ? c.tam + (tam - c.tam) * 0.12 : tam;
      this.zonas = D.zonas(pose, this.zonas);
      // Quanto subiu e a que velocidade, em tamanhos do corpo
      const mede = (nome, v) => {
        const m = c.medidas[nome] || (c.medidas[nome] = { v, vel: 0, fundo: v }), antes = m.v;
        m.v += (v - m.v) * (1 - exp(-dt / 35));
        m.vel += ((m.v - antes) / (dt / 1000) - m.vel) * (1 - exp(-dt / 45));
        if (m.vel < 0.25) m.fundo = m.v;
        return { vel: m.vel, subiu: m.v - m.fundo };
      };
      const maos = ['left', 'right'].map((l) => { const p = D.mao(pose, l); return p && mede(l, (pose[`${l}_shoulder`].y - p.y) / c.tam); }).filter(Boolean);
      const corpo = mede('corpo', -(pose.left_shoulder.y + pose.right_shoulder.y) / 2 / c.tam);
      const media = (k) => maos.reduce((a, m) => a + m[k], 0) / max(1, maos.length), melhor = maos.reduce((a, m) => (m.vel > a.vel ? m : a), { vel: 0, subiu: 0 });
      const saltou = (media('vel') > S.maos[0] && media('subiu') > S.maos[1]) || (melhor.vel > S.umaMao[0] && melhor.subiu > S.umaMao[1])
        || (corpo.vel > S.corpo[0] && corpo.subiu > S.corpo[1]);
      if (c.pronto && saltou) { c.pronto = false; c.desde = t; this.impulso(t); } else if (!c.pronto && t - c.desde > 170 && melhor.vel < 0.6 && corpo.vel < 0.3) c.pronto = true;
    },

    /** O jogador saltou: serve para o toque de agora, se ainda for a tempo, ou para o próximo. */
    impulso(t) {
      if (this.estado !== 'jogar' || this.chegou) return;
      const J = cfg().JANELA, b = (t - this.t0 - this.pausadoMs - cfg().ATRASO_MS - SOR.detetorPose.atrasoAMais) / this.msBatida;
      for (const s of [this.saltos[this.i], this.saltos[this.i + 1]]) {
        if (!s || s.feito) continue;
        const desvio = b - s.b, folga = s.dura === 1 ? 0.75 : 1;
        if (desvio < -J.cedo * folga || desvio > J.tarde * folga) continue;
        s.feito = abs(desvio) < J.perfeito ? 2 : 1;
        if (s === this.saltos[this.i]) this.lancar(s);
        return;
      }
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = min(dt, 100);
      const tj = this.avancar(performance.now()), t = tempo / 1000;
      if (this.estado === 'pausa') return;
      const b = this.t0 === null ? tempo / this.msBatida : tj / this.msBatida;
      if (this.estado === 'jogar' && !this.chegou) {
        while (this.estado === 'jogar' && !this.chegou && b >= (this.saltos[this.i + 1] || { b: this.fimB }).b) this.tocarNaRede();
        this.verTruque(b, dt);
      }
      this.mover(b, dt);
      this.mexerRedes(b, dt);
      this.mexerEstrelas(dt, t);
      this.mexerAmigo(dt);
      this.seguir(dt);
      this.vento += ((this.saltos[this.i] || {}).tipo === 'super' && this.boneco.v > 0 && this.boneco.v < 0.75 && !this.chegou ? 1 - this.vento : -this.vento) * min(1, dt / 220);
      this.subida.animar(t, dt, this.cam.y, this.cam.x, b, this.vento);
      this.efeitos.animar(dt);
      if (this.chegou) { this.chegou += dt; if (this.chegou > C_FESTA && this.estado === 'jogar') this.terminar(); }
    },

    /* ---------------- Saltar ---------------- */
    /** O boneco tocou na rede: acaba um salto e começa o outro. */
    tocarNaRede() {
      const V = this.voo;
      if (V) { this.nivel = V.y0 + V.alvo; this.x = V.x1; }
      if (this.paraLua) { this.aterrar(); return; }
      if (this.proxima) { this.rede = this.proxima; this.rede.y = this.nivel; this.rede.sobeAte = undefined; this.proxima = null; }
      const s = this.saltos[++this.i];
      if (!s) { this.terminar(); return; }
      this.voo = { y0: this.nivel, x0: this.x, x1: this.x, alvo: 0, sobe: 0, folga: 1.5, peso: 0 };
      this.giro = null;
      this.rede.vibra = 1;
      if (s.tipo === 'carga' && s.n === 1) this.carga = 0;
      if (s.feito || s.tipo === 'super') this.lancar(s);
    },

    lancar(s) {
      const C = cfg(), P = C.PONTOS, H = C.ALTURAS, V = this.voo, q = s.feito || 0, onde = { x: this.x, y: this.nivel + 1.1, z: 0.4 };
      const primeira = !s.lancado;
      s.lancado = true;
      if (q) {
        this.certos++;
        document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'lua' } }));
        if (this.certos === 4) this.els.dica.classList.add('guardada');
      }
      if (s.tipo === 'carga') {
        this.carga++;
        V.folga = 0.75 + 0.3 * this.carga;
        this.rede.T.acender(this.carga);
        som('mola', 1); som('conta', this.carga);
        flash('conta', String(s.n), this.x < 0 ? 1 : -1, this.x, this.nivel + 2.5);
        this.somar(P.carga, onde, '#ffd23f', 1.1);
        return;
      }
      if (s.tipo === 'super') {
        if (!primeira) { this.subirMais(H.carga); this.rede.T.acender(4); this.somar(P.super, onde, '#ffd23f', 1.4); return; } // (saltou um nadinha depois)
        this.rede.T.acender(this.carga + (q ? 1 : 0));
        this.partir(s, H.super + H.carga * (this.carga + (q ? 1 : 0)));
        if (q) this.somar(P.super, onde, '#ffd23f', 1.4);
        som('lancar'); som('mola', 2);
        flash('lancar', this.carga > 1 ? 'SUPER SALTO!' : 'JÁ!', 1, this.x, this.nivel + 1.4);
        this.efeitos.estalar({ ...onde, y: this.nivel + 0.2 }, ['#ffd23f', '#ffffff', '#ff9f1c'], 24, 2);
        document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 160 } }));
        return;
      }
      this.combo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      this.partir(s, q === 2 ? H.perfeito : H.bom);
      this.somar((q === 2 ? P.perfeito : P.bom) + min(P.comboMax, this.combo - 1) * P.combo, onde, q === 2 ? '#ffd23f' : '#ffffff', q === 2 ? 1.3 : 1.1);
      som('mola', q);
      if (q === 2) { flash('perfeito', 'PERFEITO!', this.x < 0 ? 1 : -1, this.x, this.nivel + 0.5, 0.62); this.efeitos.estalar({ ...onde, y: this.nivel + 0.1 }, ['#ffd23f', '#ffffff'], 12, 1.2); } else if (this.combo % 3 === 1) flash('boa', 'BOA!', this.x < 0 ? 1 : -1, this.x, this.nivel + 0.5, 0.7);
      this.painel(true);
    },

    /** Já no ar, ganha mais uns metros (sem passar da Lua): o trampolim que está à espera sobe também. */
    subirMais(m) {
      if (this.paraLua) return;
      this.voo.alvo = min(this.voo.alvo + m, this.topo - this.nivel - 1.2);
      if (this.proxima) this.proxima.sobeAte = this.nivel + this.voo.alvo;
    },

    /** Escolhe onde se vai cair, põe lá um trampolim (ou a Lua) e estrelas pelo caminho. */
    partir(s, sobe) {
      const C = cfg(), H = C.ALTURAS, V = this.voo, esquerda = this.x > 0;
      this.paraLua = this.nivel + sobe >= this.topo - 1.2;
      V.alvo = this.paraLua ? this.topo - this.nivel : sobe;
      if (this.paraLua) {
        V.x1 = this.x + (esquerda ? -5.6 : 5.6);
        this.subida.porLua(V.x1);
      } else {
        V.x1 = LUGARES[esquerda ? 0 : 1];
        const r = this.redes[++this.contaRedes % this.redes.length], seguinte = this.saltos[this.i + 1], y = this.nivel + V.alvo;
        r.T.usar(seguinte && seguinte.tipo === 'carga' ? 'ouro' : SOR.subida.tipo(y / this.topo, this.contaRedes));
        Object.assign(r, { x: V.x1, y, de: V.x1 + (esquerda ? -5 : 5), nasce: 0, vibra: 0, viva: true, sobeAte: undefined });
        this.proxima = r;
      }
      const max1 = s.tipo === 'super' ? V.alvo + H.truque * 3 : max(V.alvo, H.perfeito + H.truque), n = s.tipo === 'super' ? 14 : 5, fim = s.tipo === 'super' ? 0.7 : 0.6;
      this.estrelas.forEach((e, i) => {
        e.viva = i < n; e.salta = 0;
        if (!e.viva) return;
        const v = 0.1 + (fim - 0.1) * i / (n - 1);
        e.m.position.set(this.xNoVoo(V, v), this.nivel + parabola(v, max1, V.folga).y + PEITO, 0.1);
      });
    },
    xNoVoo: (V, v) => V.x0 + (V.x1 - V.x0) * parte(v, 0.34, 0.97),

    /** Onde está o boneco nesta batida. */
    mover(b, dt) {
      const s = this.saltos[this.i], V = this.voo, m = this.boneco, corpo = this.avatarEl.object3D.position;
      if (this.giro) { this.giro.k += dt / 760; if (this.giro.k >= 1) this.giro = null; }
      Object.assign(m, { giro: this.giro ? this.giro.k : 0, tipo: this.giro ? this.giro.tipo : '', lado: this.giro ? this.giro.lado : 1, achata: 0, v: -1 });
      if (this.chegou) { corpo.set(this.x, this.nivel, 0); this.camAlvo = this.nivel; return; }
      if (!s) { // durante a contagem: saltinhos, a apanhar o ritmo
        const k = b - floor(b), anda = this.t0 !== null && this.estado !== 'preparar';
        corpo.set(this.x, this.nivel + (anda ? 0.34 * sin(PI * k) : 0), 0);
        this.rede.T.afundar(anda ? 0.16 * max(0, 1 - min(k, 1 - k) * 6) : 0);
        this.camAlvo = this.nivel;
        return;
      }
      const u = b - s.b, toque = s.tipo === 'carga' ? 0.3 : 0.42, f = 1 - exp(-dt / 160);
      if (!s.lancado && !s.falhou && u > cfg().JANELA.tarde) this.falhar(s);
      V.sobe += (V.alvo - V.sobe) * (u < toque ? 1 : f);
      V.peso += ((s.lancado ? 1 : 0) - V.peso) * (u < toque ? 1 : 1 - exp(-dt / 90));
      if (u < toque) { // a rede desce e atira o boneco
        const k = sin(PI * limitar(u / toque, 0, 1)), fundo = s.tipo === 'carga' ? 0.26 : s.tipo === 'super' ? 0.62 : 0.42;
        m.achata = k;
        corpo.set(V.x0, V.y0 - fundo * k, 0);
        this.rede.T.afundar(fundo * k);
        this.camAlvo = V.y0;
        return;
      }
      const v = limitar((u - toque) / (s.dura - toque), 0, 1), P = parabola(v, V.sobe, V.folga);
      const saltinho = u < 1 ? 0.42 * sin(PI * (u - toque) / (1 - toque)) : 0.42 * abs(sin(PI * u));
      m.v = V.peso > 0.5 ? v : -1;
      corpo.set(this.xNoVoo(V, v), V.y0 + saltinho * (1 - V.peso) + P.y * V.peso, 0);
      if (!s.lancado && u > 0.9) this.rede.T.afundar(0.16 * max(0, 1 - min(u % 1, 1 - (u % 1)) * 6));
      this.camAlvo = V.y0 + (P.y - P.arco) * V.peso;
    },

    falhar(s) {
      s.falhou = true;
      if (s.tipo !== 'salto') return;
      this.combo = 0;
      som('mola', 0);
      flash('falha', 'SALTA!', this.x < 0 ? 1 : -1, this.x, this.nivel + 1.9);
      this.painel();
    },

    /* ---------------- Truques ---------------- */
    verTruque(b, dt) {
      const s = this.saltos[this.i];
      let pose = null, n = -1;
      if (s && s.lancado && s.truques.length) {
        const u = b - s.b, [de, cada] = s.tipo === 'super' ? [0.8, 2.6] : [0.4, s.dura - 1];
        n = floor((u - de) / cada);
        if (n >= 0 && n < s.truques.length && !(s.truquesCertos || (s.truquesCertos = []))[n]) pose = s.truques[n];
      }
      if (pose !== this.pose) { this.pose = pose; this.segura = 0; if (pose) som('bolha'); }
      if (!pose) return;
      const igual = pose.bracos.every((z, i) => z === this.zonas[i]);
      this.segura = max(0, this.segura + (igual ? dt : -dt * 2));
      if (this.segura >= cfg().TRUQUE_MS) { s.truquesCertos[n] = true; this.fazerTruque(pose, n); }
    },

    fazerTruque(pose, n) {
      const C = cfg(), p = this.avatarEl.object3D.position, a = this.amigo.bolha.position;
      this.truquesFeitos++;
      this.giro = { k: 0, tipo: pose.giro, lado: pose.lado || 1 };
      this.subirMais(C.ALTURAS.truque);
      this.somar(C.PONTOS.truque, { x: p.x, y: p.y + 2.3, z: 0.4 }, '#ff8fc8', 1.4);
      som('truque', n);
      flash('truque', pose.nome, p.x < 0 ? 1 : -1, p.x, p.y + 1.3, 0.85);
      this.efeitos.estalar({ x: a.x, y: a.y, z: a.z }, ['#ffffff', '#9fe3ff', '#ffd23f', '#ff8fc8'], 20, 1.8);
      document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'lua' } }));
      this.painel();
    },

    somar(base, onde, cor, tam) {
      const ganho = SOR.valer(base, this.data.dificuldade);
      this.pontos += ganho;
      if (onde) this.efeitos.numero(`+${ganho}`, onde, cor, tam);
    },

    /* ---------------- Trampolins, estrelas, amigo e câmara ---------------- */
    mexerRedes(b, dt) {
      const t = performance.now() / 1000, s = this.saltos[this.i], noAr = !s || b - s.b > 0.42;
      for (const r of this.redes) {
        const g = r.T.g;
        if (r.y < this.cam.y - 8) r.viva = false;
        g.visible = r.viva && r.y < this.cam.y + 9;
        if (!r.viva) continue;
        r.nasce = min(1, r.nasce + dt / 700);
        if (r.sobeAte !== undefined) { r.y += (r.sobeAte - r.y) * (1 - exp(-dt / 160)); if (abs(r.sobeAte - r.y) < 0.004) { r.y = r.sobeAte; r.sobeAte = undefined; } }
        const chega = 1 - (1 - r.nasce) ** 3, jardim = r === this.redes[0] && this.contaRedes < this.redes.length;
        g.position.set(r.de + (r.x - r.de) * chega, r.y + (jardim ? 0 : 0.03 * sin(t * 1.9 + r.x) * (r === this.rede ? 0 : 1)), 0);
        if (r !== this.rede || (noAr && s && s.lancado)) { // a rede fica a tremer depois do salto
          r.vibra *= exp(-dt / 230);
          r.T.afundar(-0.3 * r.vibra * sin(t * 38));
        }
      }
      // O anel fecha-se no sítio onde se vai tocar na rede, na batida certa
      const prox = this.saltos[this.i + 1], falta = prox ? prox.b - b : 9, V = this.voo, abre = s && s.dura === 1 ? 0.95 : 1.7;
      if (this.estado !== 'jogar' || this.chegou || this.paraLua || !prox || prox.feito || falta > abre) { this.anel.esconder(); return; }
      const e = 1 - falta / abre;
      this.anel.mostrar(V ? V.x1 : this.x, (V ? V.y0 + V.sobe : 0) + 0.85, 0.2, 1.12 + 1.5 * (1 - e), min(1, e * 2.2), prox.tipo === 'salto' ? '#7dff8a' : '#ffd23f', 1.12);
    },

    mexerEstrelas(dt, t) {
      const p = this.avatarEl.object3D.position;
      for (const e of this.estrelas) {
        const m = e.m;
        if (e.viva && this.boneco.v > 0 && abs(m.position.x - p.x) < 0.8 && abs(m.position.y - p.y - PEITO) < 1.05) {
          e.viva = false; e.salta = 1;
          this.apanhadas++;
          this.somar(cfg().PONTOS.estrela);
          som('moeda', this.apanhadas % 14);
          this.painel();
        }
        e.tam = e.salta > 0 ? 0.23 * (1 + 1.6 * (1 - e.salta)) * e.salta : 0.23 * (e.viva ? 1 : 0);
        if (e.salta > 0) { e.salta = max(0, e.salta - dt / 260); m.position.y += dt * 0.004; }
        m.visible = e.tam > 0.01 && m.position.y > this.cam.y - 4;
        m.scale.setScalar(max(0.01, e.tam));
        m.rotation.set(0, t * 2.6 + m.position.y, 0);
      }
    },

    mexerAmigo(dt) {
      const a = this.amigo, av = a.el.components['avatar-pose'], C = cfg();
      if (!av || !av.raiz) return;
      const pose = this.pose, jardim = this.cam.y < 9 && !pose && a.tam < 0.02, u = a.bolha.userData.certo;
      a.tam += ((pose ? 1 : 0) - a.tam) * (1 - exp(-dt / (pose ? 85 : 50)));
      const fez = pose ? pose.bracos.join() : a.tam < 0.02 ? 'acenar' : a.fez;
      if (fez !== a.fez) { a.fez = fez; if (pose) av.acao('estatua', { ciclo: true, bracos: pose.bracos }); else av.acao('acenar', { ciclo: true }); }
      u.value += (min(1, this.segura / C.TRUQUE_MS) * (pose ? 1 : 0) - u.value) * min(1, dt / 50);
      const o = a.el.object3D;
      a.bolha.visible = !jardim && a.tam > 0.02;
      o.visible = jardim || a.bolha.visible;
      if (jardim) { o.position.set(3.1, -0.62, -0.9); o.scale.setScalar(1); o.rotation.y = -0.4; return; }
      if (!o.visible) return;
      const longe = 6.4, meia = Math.tan(C.CAMARA_FOV * PI / 360) * longe, x = this.cam.x + min(3.6, meia * innerWidth / innerHeight - 1.4), y = this.cam.y + C.CAMARA_ALTO + 0.42;
      a.bolha.position.set(x, y, this.cam.z - longe);
      a.bolha.scale.setScalar(1.3 * a.tam * (1 + 0.05 * u.value));
      a.bolha.scale.x *= 0.88; // (longe do centro, a perspetiva alarga-a)
      o.position.set(x, y - 0.93 * a.tam, this.cam.z - longe);
      o.scale.setScalar(0.96 * a.tam);
      o.rotation.y = -0.12;
    },

    seguir(dt) {
      const C = cfg(), c = this.cam, f = (ms) => 1 - exp(-dt / ms), festa = !!this.chegou, y = this.camAlvo || 0;
      c.vel += ((y - c.antes) / dt - c.vel) * f(110); // (conta com a velocidade para não ficar para trás nos saltos gigantes)
      c.antes = y;
      c.y += (festa ? y - 0.35 - c.y : y + c.vel * 95 - c.y) * f(festa ? 500 : 95);
      c.x += ((festa ? this.x : 0.35 * this.avatarEl.object3D.position.x + (this.paraLua ? 0.35 * this.x : 0)) - c.x) * f(festa ? 500 : 420);
      c.z += ((festa ? C.CAMARA_Z + 2.4 : C.CAMARA_Z) - c.z) * f(700);
      this.camaraEl.object3D.position.set(c.x, c.y + C.CAMARA_ALTO, c.z);
      // A música muda com a altura: uquelele no jardim, harpa nas nuvens, cordas ao pôr do sol, sintetizador no espaço
      const p = c.y / this.topo, m = [p < 0.55, p > 0.14 && p < 0.8, p > 0.36, p > 0.56], chave = m.join();
      if (chave !== this.musica) { this.musica = chave; m.forEach((toca, i) => camada(i, toca)); }
      const alt = limitar(this.chegou ? 1 : this.avatarEl.object3D.position.y / this.topo, 0, 1), texto = altura(alt);
      if (texto !== this.textoAltura) { this.textoAltura = texto; this.painel(); }
    },

    /* ---------------- Lua, fim e painel ---------------- */
    aterrar() {
      const C = cfg(), sobram = this.saltos.slice(this.i + 1).filter((s) => s.tipo !== 'carga').length;
      this.chegou = 1;
      this.pose = null;
      this.subida.festa = 1;
      this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true });
      this.efeitos.puf({ x: this.x, y: this.nivel, z: 0.4 }, ['#fff3d0', '#ead9a8']);
      this.efeitos.estalar({ x: this.x, y: this.nivel + 1.6, z: 0.4 }, ['#ffd23f', '#ffffff', '#ff8fc8', '#4cc9f0'], 40, 3);
      this.somar(C.PONTOS.chegada + C.PONTOS.sobra * sobram, { x: this.x, y: this.nivel + 2.2, z: 0.4 }, '#ffd23f', 1.9);
      som('ovacao'); som('poder');
      document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo: 'orquestra', texto: 'CHEGASTE À LUA!' } }));
      document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 300 } }));
      this.painel(true);
    },

    feito() { return this.chegou ? 1 : limitar(this.nivel / this.topo, 0, 1); },

    terminar() {
      const C = cfg(), taxa = this.feito();
      if (SOR.audio) SOR.audio.pararRitmo();
      const estrelas = C.ESTRELAS.filter((e) => taxa >= e).length;
      const recorde = SOR.recordes.registar('lua', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      this.pose = null;
      this.voo = null;
      this.i = -1; // (fica aos saltinhos no último trampolim)
      if (estrelas && !this.chegou) { som('ovacao'); this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true }); }
      this.mudarEstado('fim', this.chegou ? 'Chegaste à Lua' : `Subiste até aos ${altura(taxa)}`, `${this.pontos} pontos, ${this.truquesFeitos} truques`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Altura', this.chegou ? 'LUA!' : altura(taxa)], ['Truques', this.truquesFeitos], ['Estrelinhas', this.apanhadas]] });
    },

    painel(cresceu = false) {
      this.pintarPainel(this.els, { feito: this.chegou ? 1 : limitar(this.avatarEl.object3D.position.y / this.topo, 0, 1), conta: this.textoAltura || '0 m', combo: this.combo, cresceu });
    },
  });

  function flash(tipo, texto, lado, x, y, tam) {
    document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado, tam, pos: { x: x + lado * 0.9, y, z: 0.3 } } }));
  }
  const C_FESTA = 5200; // ms na Lua, antes do resultado
})();
