/*
 * plateia-vr.js — O teatro virtual de plateia.html: quem está longe senta-se e vê quem está a jogar.
 *
 * O jogo (plateia.js) manda os pontos do corpo; aqui passam a ser o mesmo evento 'sor-pose' de sempre, por isso o
 * boneco (avatar-pose.js) imita quem joga sem saber que ele está noutra casa. As outras pessoas que estão a ver
 * aparecem sentadas ao nosso lado, com o nome por cima, e veem-se umas às outras a bater palmas.
 *
 * Decisões para não enjoar em VR (heurísticas da NN/g e da Google para óculos): a câmara nunca se mexe sozinha, há sempre
 * uma referência parada (o camarote), nada se aproxima da cara, e os sinais estão a 1,3 m e um pouco abaixo dos olhos.
 */
(function () {
  const THREE = AFRAME.THREE, { sin, cos, PI, min, max, exp, random } = Math;
  const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
  const RAIO = 8.8, ALTO = 1.75;              // camarotes: distância ao palco e altura do chão (m)
  const ANGULOS = [0, 13, -13, 26, -26, 39];  // onde fica cada lugar, em graus à volta do palco
  const ABERTURA_M = 4.68;                     // metade da altura que se vê no palco, em janela (56° no lugar da frente)
  const FIXAR_MS = 1200;                       // olhar para um sinal durante isto = escolher
  const limpo = (nome) => [...String(nome || '').replace(/\s+/g, ' ').trim().toLocaleUpperCase('pt')].slice(0, SOR.config.RANKING.NOME_MAX).join('');
  const FILAS = 5;                             // camarotes uns por cima dos outros: ao todo, 30 lugares
  /** Os primeiros seis ficam à frente; os seguintes, nas filas de trás, mais acima e desencontrados. */
  function noLugar(i) {
    const n = ANGULOS.length, f = Math.floor(i / n) % FILAS, a = (ANGULOS[i % n] + (f % 2 ? 6.5 : 0)) * PI / 180, r = RAIO + f * 1.5;
    return { x: sin(a) * r, y: ALTO + f * 0.72, z: cos(a) * r, giro: a };
  }

  /* ======================= Letras e sinais em textura ======================= */
  function tela(l, a) { const c = document.createElement('canvas'); c.width = l; c.height = a; return [c, c.getContext('2d')]; }
  const LETRA = "'Arial Black', 'Roboto', system-ui, sans-serif";
  function placa(mat, c) { mat.map = new THREE.CanvasTexture(c); mat.map.colorSpace = THREE.SRGBColorSpace; mat.needsUpdate = true; }
  /** Nome por cima da cabeça: letras claras numa etiqueta escura. */
  function etiqueta(nome) {
    const [c, g] = tela(512, 112);
    g.font = `52px ${LETRA}`;
    const l = min(500, g.measureText(nome).width + 60);
    g.fillStyle = '#0d1430'; g.beginPath(); g.roundRect(256 - l / 2, 10, l, 92, 40); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nome, 256, 59, 440);
    const s = new THREE.Sprite(new THREE.SpriteMaterial());
    placa(s.material, c);
    s.scale.set(1.15, 0.25, 1);
    return s;
  }
  function sinal(texto, tam = 256) {
    const [c, g] = tela(tam, tam);
    g.font = `${tam * 0.72}px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, tam / 2, tam * 0.55);
    return c;
  }

  /* ======================= O teatro ======================= */
  AFRAME.registerComponent('teatro-plateia', {
    init() {
      const g = this.el.object3D, obra = new THREE.Group(), p = SOR.pincel(obra);
      // Palco redondo, com degrau dourado, e o chão da sala
      p('disco', '#2a1c55', [0, -0.06, 2], [15, 0.1, 15]);
      p('disco', '#8a5426', [0, 0.48, 0], [4.6, 0.96, 3.3]); p('disco', '#e9a95c', [0, 0.97, 0], [4.7, 0.06, 3.4]);
      p('disco', '#ffd23f', [0, 0.86, 0], [4.78, 0.1, 3.48]); p('disco', '#f6c27d', [0, 0.985, 0], [2.1, 0.045, 1.7]);
      // Parede do fundo e moldura da boca de cena
      p('caixa', '#3a2270', [0, 4.2, -3.6], [16, 9, 0.3]);
      for (const s of [-1, 1]) {
        p('cilindro', '#ffd23f', [s * 5.5, 3.9, -0.2], [0.34, 7.8, 0.34]); p('caixa', '#e0a800', [s * 5.5, 0.2, -0.2], [1.1, 0.5, 1.1]); p('esfera', '#ffe58a', [s * 5.5, 8, -0.2], 0.55);
        for (let i = 0; i < 9; i++) p('cilindro', i % 2 ? '#c42a4b' : '#e23b5f', [s * (3.75 + i * 0.2), 4.2, -1.6 - (i % 2) * 0.12], [0.17, 6.6, 0.17]);
      }
      p('caixa', '#ffd23f', [0, 7.75, -0.2], [11.6, 0.42, 0.5]);
      for (let i = 0; i < 12; i++) p('meia', i % 2 ? '#c42a4b' : '#e23b5f', [-5.06 + i * 0.92, 7.6, -0.1], [0.47, -0.75, 0.2]);
      // O camarote onde estamos: um arco com varandim, e os degraus do público em baixo
      for (let i = -9; i <= 9; i++) {
        const a = i * 7 * PI / 180, R = RAIO - 0.75;
        p('caixa', i % 2 ? '#7a4ad0' : '#6a3cc0', [sin(a) * R, ALTO + 0.2, cos(a) * R], [0.92, 1.1, 0.12], { rot: [0, a, 0] });
        p('caixa', '#ffd23f', [sin(a) * R, ALTO + 0.78, cos(a) * R], [0.95, 0.09, 0.22], { rot: [0, a, 0] });
        p('caixa', '#33206a', [sin(a) * (RAIO + 0.2), ALTO - 0.1, cos(a) * (RAIO + 0.2)], [1.15, 0.2, 2.1], { rot: [0, a, 0] });
        for (let f = 1; f < FILAS; f++) { const F = RAIO + f * 1.5; p('caixa', f % 2 ? '#40277f' : '#33206a', [sin(a) * F, ALTO + f * 0.72 - 0.36, cos(a) * F], [1.15 + f * 0.19, 0.72, 1.5], { rot: [0, a, 0] }); }
      }
      const lugares = [];
      for (let f = 0; f < 3; f++) for (let i = 0; i < 13 - f; i++) { const a = (i - (12 - f) / 2) * (0.17 - f * 0.012), R = 4.9 + f * 0.85; lugares.push({ x: sin(a) * R, y: 0.3 + f * 0.3, z: cos(a) * R, giro: a + PI, tam: 0.95 }); }
      for (let f = 0; f < 3; f++) for (let i = -8; i <= 8; i++) { const a = i * 0.15, R = 4.9 + f * 0.85; p('caixa', f % 2 ? '#40277f' : '#4a2f8f', [sin(a) * R, 0.15 * (f + 1) - 0.02, cos(a) * R], [1, 0.3 * (f + 1), 0.86], { rot: [0, a, 0] }); }
      g.add(SOR.fundir(obra, { volume: false }));
      this.gente = SOR.publico(lugares);
      g.add(this.gente.malha);

      this.luzes = [new THREE.MeshBasicMaterial({ color: '#fff3b0' }), new THREE.MeshBasicMaterial({ color: '#7a5a2a' })];
      SOR.lampadas(g, Array.from({ length: 21 }, (_, i) => { const a = (i - 10) * 0.145; return [sin(a) * 4.74, 0.98, cos(a) * 3.45]; }), 0.075, this.luzes);
      this.feixes = [-1, 1].map((s) => { const f = SOR.feixe(s < 0 ? '#ffd98a' : '#a9c8ff', 1.7, 8.5, { forca: 0.34 }); f.position.set(s * 4.4, 8.2, 2.4); f.rotation.set(-2.72, 0, s * -2.62 + (s > 0 ? PI * 2 : 0)); g.add(f); return f; });
      for (const [i, f] of this.feixes.entries()) { // apontam para o boneco
        const s = i ? 1 : -1, de = new THREE.Vector3(s * 4.4, 8.2, 2.4);
        f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1.4, 0).sub(de).normalize());
      }
      // Estrelas no teto da sala
      const pts = new Float32Array(240 * 3);
      for (let i = 0; i < 240; i++) { const a = random() * PI * 2, h = 0.15 + random() * 1.3; pts.set([cos(a) * cos(h) * 30, 4 + sin(h) * 24, sin(a) * cos(h) * 30], i * 3); }
      const ceu = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: '#d9d0ff', size: 0.16 }));
      g.add(ceu);

      // Ecrã gigante, por cima do palco
      [this.quadro, this.pintor] = tela(1024, 340);
      this.ecra = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.19), new THREE.MeshBasicMaterial());
      this.ecra.position.set(0, 6.2, -1.1);
      this.ecra.rotation.x = 0.16;
      this.ecra.scale.setScalar(0.8);
      placa(this.ecra.material, this.quadro);
      const caixilho = new THREE.Mesh(new THREE.BoxGeometry(6.95, 2.5, 0.2), new THREE.MeshToonMaterial({ color: '#ffd23f' }));
      caixilho.position.z = -0.12;
      this.ecra.add(caixilho);
      g.add(this.ecra);

      this.lugares = new Map(); // id → lugar, de toda a gente (só as mais perto se veem)
      this.calor = 0;
      this.voam = [];
      this.vizinhos = new Map();
      this.texturas = {};
      this.batida = 0;
      this.pintar({ titulo: 'A ligar…' });
    },

    /** titulo em cima, grande (pontos ou uma palavra) em baixo; cor = a do jogo. */
    pintar({ titulo, grande = '', cor = '#4cc9f0', estrelas = 0 }) {
      const chave = JSON.stringify([titulo, grande, cor, estrelas]);
      if (chave === this.chaveEcra) return;
      this.chaveEcra = chave;
      const g = this.pintor, [L, A] = [1024, 340];
      g.fillStyle = '#0d1430'; g.fillRect(0, 0, L, A);
      g.fillStyle = cor; g.fillRect(0, 0, L, 104);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const escrever = (t, y, tam, tinta) => { g.font = `${tam}px ${LETRA}`; g.lineWidth = tam * 0.2; g.strokeStyle = '#0d1430'; g.strokeText(t, L / 2, y, L - 60); g.fillStyle = tinta; g.fillText(t, L / 2, y, L - 60); };
      escrever(titulo, 54, 60, '#fff');
      if (estrelas) escrever('★'.repeat(estrelas) + '☆'.repeat(3 - estrelas), 160, 84, '#ffd23f');
      escrever(grande, estrelas ? 268 : 222, estrelas ? 84 : 118, '#ffd23f');
      this.ecra.material.map.needsUpdate = true;
    },

    /** Quem mais está a ver, sentado no seu lugar. */
    sentar(lista, eu) {
      const ficam = new Set(), aqui = noLugar(meuLugar);
      this.lugares = new Map(lista.map((g) => [g.id, g.lugar]));
      const tapa = ({ lugar }) => { const l = noLugar(lugar); return l.y < aqui.y && Math.abs(l.giro - aqui.giro) < 0.17; }; // (sentado mesmo à minha frente: não se desenha, para se ver o palco)
      const longe = ({ lugar }) => { const l = noLugar(lugar); return Math.hypot(l.x - aqui.x, l.z - aqui.z); };
      for (const { id, nome, personagem, lugar } of lista.filter((g) => g.id !== eu && !tapa(g)).sort((a, b) => longe(a) - longe(b)).slice(0, SOR.config.PLATEIA.VIZINHOS)) {
        const antes = this.vizinhos.get(id);
        if (antes && antes.lugar === lugar) { ficam.add(id); continue; }
        if (antes) this.levantar(id); // (voltou depois de uma falha e ficou noutro lugar)
        ficam.add(id);
        const { x, y, z, giro } = noLugar(lugar), el = document.createElement('a-entity');
        el.setAttribute('avatar-pose', { personagem });
        el.setAttribute('position', { x, y, z });
        el.setAttribute('rotation', { x: 0, y: giro * 180 / PI + 180, z: 0 });
        const nomeEl = etiqueta(nome);
        nomeEl.position.set(x, y + 2.15, z);
        this.el.object3D.add(nomeEl);
        this.el.appendChild(el);
        this.vizinhos.set(id, { el, nomeEl, lugar });
      }
      for (const id of [...this.vizinhos.keys()]) if (!ficam.has(id)) this.levantar(id);
    },
    levantar(id) {
      const { el, nomeEl } = this.vizinhos.get(id);
      el.remove(); nomeEl.removeFromParent(); nomeEl.material.map.dispose(); nomeEl.material.dispose();
      this.vizinhos.delete(id);
    },

    /** Um sinal voa do lugar de quem o mandou até ao palco e o público anima-se. */
    lancar(que, lugar, id) {
      const r = SOR.REACOES_PLATEIA[que];
      if (!r) return;
      const v = this.vizinhos.get(id), av = v && v.el.components['avatar-pose'];
      if (av) av.acao(r.acao);
      if (!this.texturas[que]) { this.texturas[que] = new THREE.CanvasTexture(sinal(r.sinal)); this.texturas[que].colorSpace = THREE.SRGBColorSpace; }
      const { x, y, z } = noLugar(lugar);
      for (let i = 0; i < (id !== eu ? 3 : 5) && this.voam.length < 40; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texturas[que], transparent: true, depthWrite: false }));
        s.visible = false;
        s.renderOrder = 1700; // (depois dos feixes de luz)
        (this.naSala ? this.naSala.grupo : this.el.object3D).add(s); // (em realidade aumentada, à volta do palco pequeno)
        // (nasce por cima do varandim, à frente de quem o manda: nada aparece em cima da cara)
        this.voam.push({ s, t: -i * 130, de: this.naSala ? this.naSala.de(id !== eu) : new THREE.Vector3(x * 0.8 + (random() - 0.5) * 0.8, y + 0.9, z * 0.8), ate: new THREE.Vector3((random() - 0.5) * 3.4, 1.8 + random() * 2, 1) });
      }
      this.animar(que === 'palmas' ? 1 : 0.7);
    },
    animar(k) { this.gente.festejar(k); this.claque = max(this.claque || 0, k); },

    tick(tempo, dt) {
      if (!dt) return;
      const t = tempo / 1000;
      this.batida += dt / (560 - 260 * this.calor); // (com o palmómetro a encher, as luzes e o público aceleram)
      if (!this.naSala) this.gente.animar(t, dt, this.batida);
      const par = Math.floor(this.batida) % 2;
      this.luzes[par].color.set('#fff3b0'); this.luzes[1 - par].color.set('#7a5a2a');
      this.voam = this.voam.filter((v) => {
        v.t += dt;
        const k = v.t / 1500;
        if (k >= 1) { v.s.removeFromParent(); v.s.material.dispose(); return false; }
        if (k < 0) return true;
        v.s.visible = true;
        v.s.position.lerpVectors(v.de, v.ate, k);
        v.s.position.y += 1.6 * 4 * k * (1 - k) * 0.6;
        v.s.scale.setScalar((0.28 + 0.4 * k) * min(1, k * 8));
        v.s.material.opacity = min(1, (1 - k) * 4);
        return true;
      });
      // A claque: o volume sobe com a animação e desce devagar
      this.claque = max(0, (this.claque || 0) - dt / 2600);
      const som = $('claque').components.sound;
      if (som && som.pool) for (const a of som.pool.children) a.setVolume(this.claque * 0.9);
    },
  });

  /* ======================= Mandar sinais ======================= */
  const teatro = () => $('teatro').components['teatro-plateia'];
  const cena = document.querySelector('a-scene');
  let ligacao = null, eu = null, meuLugar = 0, ultimo = -Infinity;
  function mandar(que) {
    const t = performance.now(), ensaio = SOR.ensaio.aberto;
    if ((!ensaio && (!ligacao || !ligacao.ligado)) || t - ultimo < SOR.config.PLATEIA.ENTRE_MS) return;
    ultimo = t;
    if (ensaio) { receber({ tipo: 'reacao', id: eu, que }); SOR.ensaio.palmas(receber); }
    else ligacao.enviar({ tipo: 'reacao', que });
    if (navigator.vibrate) navigator.vibrate(25);
  }

  /* Em VR, os sinais são quatro discos por cima do varandim */
  const discos = [];
  function montarSinais() {
    const pai = $('sinais-vr');
    Object.entries(SOR.REACOES_PLATEIA).forEach(([que, r], i) => {
      const el = document.createElement('a-entity'), a = (i - 1.5) * 0.3;
      el.className = 'clicavel';
      el.setAttribute('geometry', { primitive: 'circle', radius: 0.15, segments: 40 });
      el.setAttribute('position', { x: sin(a) * 1.3, y: 0.98, z: -cos(a) * 1.3 });
      el.setAttribute('rotation', { x: -18, y: -a * 180 / PI, z: 0 });
      el.addEventListener('click', () => { mandar(que); saltar(d); });
      el.addEventListener('mouseenter', () => { d.dentro = true; });
      el.addEventListener('mouseleave', () => { d.dentro = false; });
      pai.appendChild(el);
      const d = { el, que, dentro: false, salto: 0 };
      el.addEventListener('loaded', () => {
        const [c, g] = tela(256, 256);
        g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 126, 0, PI * 2); g.fill();
        g.fillStyle = '#0d1430'; g.beginPath(); g.arc(128, 128, 114, 0, PI * 2); g.fill();
        g.drawImage(sinal(r.sinal, 190), 33, 30);
        const m = new THREE.MeshBasicMaterial({ transparent: true });
        placa(m, c);
        el.getObject3D('mesh').material = m;
      });
      discos.push(d);
    });
  }
  const saltar = (d) => { d.salto = 1; };

  /* Olhar para um sinal: sem comandos nas mãos, a mira escolhe ao fim de FIXAR_MS */
  let comMaos = false, fixado = null, desde = 0;
  for (const id of ['mao-esq', 'mao-dir']) {
    $(id).addEventListener('controllerconnected', () => { comMaos = true; $(id).setAttribute('visible', true); });
    $(id).addEventListener('controllerdisconnected', () => { $(id).setAttribute('visible', false); comMaos = $('mao-esq').getAttribute('visible') || $('mao-dir').getAttribute('visible'); });
  }
  const olhar = new THREE.Vector3(), onde = new THREE.Vector3(), de = new THREE.Vector3();
  AFRAME.registerSystem('mira-da-plateia', {
    tick(tempo, dt) {
      const emVR = this.el.is('vr-mode');
      for (const d of discos) {
        d.salto = max(0, d.salto - dt / 350);
        d.el.object3D.scale.setScalar(1 + (d.dentro || fixado === d ? 0.16 : 0) + 0.35 * sin(d.salto * PI));
      }
      const mira = $('mira').object3D;
      mira.visible = emVR && !comMaos;
      if (!mira.visible) { fixado = null; return; }
      const cam = this.el.camera;
      cam.getWorldPosition(de); cam.getWorldDirection(olhar);
      const alvo = discos.find((d) => { d.el.object3D.getWorldPosition(onde); return onde.sub(de).angleTo(olhar) < 0.13; }) || null;
      if (alvo !== fixado) { fixado = alvo; desde = tempo; }
      const k = fixado ? min(1, (tempo - desde) / FIXAR_MS) : 0;
      mira.scale.setScalar(fixado ? 2.6 - 1.9 * k : 1); // (a mira fecha-se sobre o sinal)
      if (k >= 1) { fixado.el.emit('click'); desde = tempo + 700; } // (continua a olhar: passado um bocado, manda outra vez)
    },
  });

  /* ======================= O que chega do jogo ======================= */
  const ator = () => $('ator').components['avatar-pose'];
  let vestido = '', palco = null, lanceAte = 0;
  function pose(v, t) {
    if (!v) return null;
    const p = { keypoints: [] };
    SOR.PONTOS_PLATEIA.forEach((name, i) => { const x = v[i * 2], y = v[i * 2 + 1]; p[name] = { name, x, y, confidence: x < 0 && y < 0 ? 0 : 0.9 }; p.keypoints.push(p[name]); });
    return p;
  }
  function receber(m) {
    if (m.tipo === 'pose') {
      const t = performance.now(), p = pose(m.p), q = pose(m.q);
      document.dispatchEvent(new CustomEvent('sor-pose', { detail: { pose: p, t } }));
      if (m.q !== undefined) document.dispatchEvent(new CustomEvent('sor-dupla', { detail: { pessoas: [p, q], t } }));
    } else if (m.tipo === 'palco') mostrarPalco(m);
    else if (m.tipo === 'lance') { lanceAte = performance.now() + 1300; if (palco) teatro().pintar({ titulo: palco.jogo ? palco.jogo.nome : palco.nome, cor: palco.jogo && palco.jogo.cor, grande: m.texto }); teatro().animar(0.6); setTimeout(() => palco && mostrarPalco(palco), 1350); }
    else if (m.tipo === 'gente') {
      const meu = m.lista.find((g) => g.id === eu);
      if (meu) sentarMe(meu.lugar);
      teatro().sentar(m.lista, eu);
    } else if (m.tipo === 'reacao') teatro().lancar(m.que, m.id === eu ? meuLugar : teatro().lugares.get(m.id) || 0, m.id);
    else if (m.tipo === 'palmometro') palmometro(m);
  }
  /** O palmómetro é de toda a gente que está a ver. Cheio: chuva de sinais no palco e a "onda" na bancada. */
  function palmometro({ v, rubro }) {
    teatro().calor = v;
    $('palmometro').style.setProperty('--calor', v);
    $('palmometro').classList.toggle('escondido', v < 0.02);
    if (!rubro) return;
    $('palmometro').classList.add('rubro');
    setTimeout(() => $('palmometro').classList.remove('rubro'), 4200);
    teatro().animar(1);
    teatro().gente.onda();
    if (navigator.vibrate) navigator.vibrate([60, 60, 60, 60, 160]);
    Object.keys(SOR.REACOES_PLATEIA).forEach((que, i) => setTimeout(() => teatro().lancar(que, (i * 2) % 6, `rubro-${i}`), i * 260));
  }
  function mostrarPalco(m) {
    const acabou = m.fase === 'fim' && (!palco || palco.fase !== 'fim');
    palco = m;
    const roupa = JSON.stringify([m.personagem, m.usa]), nome = SOR.utils.capitalizar(m.nome);
    if (roupa !== vestido) { vestido = roupa; ator().vestir(SOR.personagens.LISTA.find((p) => p.id === m.personagem) || SOR.personagens.LISTA[0], m.usa); }
    $('ator').object3D.position.x = m.dois ? -1.5 : 0;
    $('ator-2').object3D.visible = !!m.dois;
    const frase = m.ensaio ? `${nome} está a treinar` : m.fase === 'menu' ? `${nome} está a escolher um jogo` : m.fase === 'fim' ? `${nome} fez ${m.pontos} pontos!` : m.fase === 'pausa' ? `${nome} está a descansar` : `${nome} está a jogar ${SOR.utils.capitalizar(m.jogo.nome)}`;
    if ($('legenda-palco').textContent !== frase) $('legenda-palco').textContent = frase;
    if (acabou) { teatro().animar(1); teatro().gente.onda(); }
    if (performance.now() < lanceAte) return;
    teatro().pintar(m.fase === 'menu' ? { titulo: m.nome, grande: 'JÁ VOLTA!' } : { titulo: m.jogo.nome, cor: m.jogo.cor, estrelas: m.fase === 'fim' ? m.estrelas || 0 : 0, grande: m.fase === 'pausa' ? 'PAUSA' : m.pontos === null ? '' : `${m.pontos} PONTOS` });
  }
  function sentarMe(lugar) {
    meuLugar = lugar;
    if (cena.is('ar-mode')) return; // (em realidade aumentada está-se na própria sala; ao sair, volta-se ao lugar)
    const { x, y, z, giro } = noLugar(lugar), o = $('lugar').object3D;
    o.position.set(x, y, z);
    o.rotation.y = giro;
    // Em janela, das filas de trás vê-se o palco do mesmo tamanho: aproxima-se a lente e baixa-se o olhar
    const longe = Math.hypot(x, z), olhos = $('olhos'), olhar = olhos.components['look-controls'];
    if (cena.is('vr-mode')) return;
    olhos.setAttribute('camera', 'fov', 2 * Math.atan(ABERTURA_M / longe) * 180 / PI);
    if (olhar) olhar.pitchObject.rotation.x = -Math.atan((y - ALTO) / longe);
  }

  /* ======================= Entrar ======================= */
  const FASES = { cheia: 'A plateia está cheia. Tenta daqui a pouco.', dispensado: 'A plateia fechou. Obrigado por teres vindo!' };
  let cara = SOR.personagens.LISTA[Math.floor(random() * SOR.personagens.LISTA.length)].id;
  function caras() {
    $('caras').replaceChildren(...SOR.personagens.LISTA.map((p) => {
      const l = document.createElement('label'), i = document.createElement('input'), img = document.createElement('img');
      Object.assign(i, { type: 'radio', name: 'cara', value: p.id, checked: p.id === cara });
      i.setAttribute('aria-label', p.nome);
      i.addEventListener('change', () => { cara = p.id; });
      img.src = SOR.retratos.personagem(p);
      img.alt = '';
      l.append(i, img);
      return l;
    }));
  }
  const dizer = (texto) => { $('estado').textContent = texto; };
  function naPlateia(sim) {
    $('entrada').classList.toggle('escondido', sim);
    $('na-plateia').classList.toggle('escondido', !sim);
    $('btn-entrar').disabled = false;
  }

  $('ficha').addEventListener('submit', (e) => {
    e.preventDefault();
    const codigo = $('codigo').value.trim(), nome = limpo($('nome').value);
    if (!/^\d{4}$/.test(codigo)) { dizer('Escreve os 4 números que estão no ecrã do jogo.'); $('codigo').focus(); return; }
    if (!nome) { dizer('Escreve o teu nome, para se saber quem está a ver.'); $('nome').focus(); return; }
    try { localStorage.setItem('segueoritmo2-plateia-nome', nome); } catch (erro) { /* sem localStorage */ }
    if (typeof Peer === 'undefined') { dizer('Sem ligação à internet.'); return; }
    $('btn-entrar').disabled = true;
    dizer('A procurar o teu lugar…');
    // (dentro do clique: o browser só deixa tocar som e usar os sensores depois de um gesto)
    const som = $('claque').components.sound;
    if (som) som.playSound();
    ligacao = SOR.ligacao.ligarAoJogo(codigo, {
      aoLigar() { dizer(''); naPlateia(true); acordado(); },
      aoMensagem: receber,
      aoPerder() { $('legenda-palco').textContent = 'A ligação falhou. A tentar outra vez…'; },
      aoDesligar(porque) { voltar(FASES[porque] || 'A ligação perdeu-se. Confirma se o jogo ainda está aberto.'); },
      aoErro(texto) { voltar(texto); },
    }, { plateia: true, dados: { nome, personagem: cara } });
    eu = ligacao.aparelho;
  });
  /** Sem código: um boneco faz exercícios no palco (plateia-ensaio.js). */
  function ensaiar() {
    const som = $('claque').components.sound;
    if (som) som.playSound();
    dizer('');
    SOR.ensaio.comecar(receber);
    naPlateia(true);
    acordado();
  }
  function voltar(texto) {
    SOR.ensaio.parar();
    if (teatro()) palmometro({ v: 0 });
    if (cena.is('vr-mode') || cena.is('ar-mode')) cena.exitVR();
    naPlateia(false);
    dizer(texto);
    if (teatro()) teatro().sentar([], eu);
  }

  /** O ecrã do telemóvel não se apaga enquanto se vê. */
  async function acordado() { try { if (navigator.wakeLock && !document.hidden) await navigator.wakeLock.request('screen'); } catch (e) { /* sem problema */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ligacao && ligacao.ligado) acordado(); });

  /* Botões do telemóvel e do computador */
  for (const [que, r] of Object.entries(SOR.REACOES_PLATEIA)) {
    const b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span');
    b.type = 'button';
    b.className = 'sinal';
    i.textContent = r.sinal; s.textContent = r.nome;
    b.append(i, s);
    b.addEventListener('click', () => { mandar(que); b.classList.remove('salta'); void b.offsetWidth; b.classList.add('salta'); });
    $('barra-sinais').appendChild(b);
  }

  $('btn-vr').addEventListener('click', () => cena.enterVR());
  if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then((sim) => { $('btn-vr').hidden = !sim; }).catch(() => {});
  // (num telemóvel, em realidade aumentada, os botões ficam por cima da imagem: não são precisos os discos)
  cena.addEventListener('enter-vr', () => { $('sinais-vr').setAttribute('visible', !(cena.is('ar-mode') && cena.xrSession.domOverlayState)); });
  cena.addEventListener('exit-vr', () => {
    $('sinais-vr').setAttribute('visible', false);
    const c = cena.camera; // (o three.js deixa na câmara a abertura da lente dos óculos)
    c.fov = $('olhos').getAttribute('camera').fov;
    c.updateProjectionMatrix();
  });

  $('btn-ensaio').addEventListener('click', ensaiar);
  $('btn-sair').addEventListener('click', () => { if (ligacao) { ligacao.fechar(); ligacao = null; } voltar(''); });

  function arrancar() {
    sentarMe(0);
    montarSinais();
    caras();
    $('codigo').value = (params.get('codigo') || '').replace(/\D/g, '').slice(0, 4);
    $('linha-codigo').classList.toggle('escondido', $('codigo').value.length === 4);
    try { $('nome').value = localStorage.getItem('segueoritmo2-plateia-nome') || ''; } catch (e) { /* sem localStorage */ }
    $('nome').maxLength = SOR.config.RANKING.NOME_MAX;
    if (params.has('ensaio')) ensaiar();
  }
  if (cena.hasLoaded) arrancar(); else cena.addEventListener('loaded', arrancar);

  SOR.plateiaVR = { mandar, receber, aoSairDaSala() { sentarMe(meuLugar); }, get discos() { return discos; }, get comMaos() { return comMaos; } };
})();
