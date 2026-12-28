/*
 * muro.js — Mini jogo 2: "MURO MALUCO" (paredes de poses).
 *
 * É um concurso de televisão (o cenário está em estudio.js). Paredes com um buraco em
 * forma de boneco avançam para o jogador, AO RITMO da música. Para a parede passar, o
 * jogador imita a pose do buraco antes de ela chegar. O boneco (de costas) imita o
 * jogador, por isso vê-se se ele cabe no buraco.
 *
 * Regras:
 *  - Cada parede chega numa batida da música (o tempo do jogo conta-se em batidas).
 *    A dificuldade muda o andamento (BPM), a distância entre paredes e as poses.
 *  - A pose tem de se manter MURO.CONFIRMAR_MS. Feedback contínuo no contorno do
 *    buraco: branco → amarelo (a pose está certa, a confirmar) → verde (confirmada).
 *  - Na pose no momento em que a parede chega = PERFEITO; confirmada antes = BOA.
 *    Paredes seguidas dão bónus de combo. Sem confirmação = a parede atira-o para a piscina.
 *  - Série com um número fixo de paredes e SEM vidas: a sessão tem uma duração
 *    conhecida e ninguém "perde" a meio (pensado para seniores). No fim: estrelas.
 *  - Modo sentado: só poses de braços, e as pernas não contam.
 *  - Sem jogador na câmara → pausa automática; ao voltar há uma contagem 3-2-1.
 *    Se a pausa automática durar muito, abre-se o menu de pausa (CONTINUAR / SAIR).
 *
 * Uso:  <a-entity jogo-muro="ativo: true; dificuldade: media; modo: pe"></a-entity>
 *       (o boneco é o elemento #avatar; a câmara é #camara)
 *
 * Eventos emitidos no document:
 *   'sor-hud'   { jogo: 'muro', estado, mensagem, submensagem, ritmo }
 *   'sor-flash' { tipo, texto }         (PERFEITO! / BOA! / SPLASH! / VAI!)
 *   'sor-pedir-pausa'                   (pausa automática longa: o main.js abre a pausa)
 * A pose a imitar aparece no buraco da parede e nos ecrãs gigantes do estúdio.
 */
(function () {
  const THREE = AFRAME.THREE;
  const cfg = () => SOR.config.MURO;
  const som = (nome) => { if (SOR.audio) SOR.audio.tocar(nome); };
  const AZUL = '#0d1430';
  const flash = (tipo, texto, pos) => document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, pos } })); // (mensagens.js)

  /* ======================= Poses do muro =======================
   * Cada pose tem: nome (dito pela voz), curto (as linhas nos ecrãs gigantes), a silhueta (posição de cada braço e perna
   * vista DE TRÁS, como o boneco aparece no jogo) e a regra de reconhecimento.
   * As regras usam os "factos" de poses.js (analisarPose), com a mesma lógica da v1;
   * no modo sentado as pernas não contam.
   *   braços: 'baixo' | 'lado' | 'cima' | 'aberto' (para cima e afastado)
   *   pernas: 'normal' | 'joelho' (levantado) | 'aberta'
   */
  // (os pés à largura dos ombros são uma posição natural: só não vale com as pernas mesmo abertas)
  const quieto = (a, sentado) => sentado || (a.pernasNoChao && a.aberturaPernas < cfg().ABERTURA_MAX);
  const pe = (a, sentado) => sentado || a.pernasNoChao;
  const POSES_MURO = {
    bracosNoAr: { nome: 'Braços no ar', bracos: { esq: 'cima', dir: 'cima' },
      regra: (a, s) => a.temBracos && a.esqNoAr && a.dirNoAr && quieto(a, s) },
    bracosAbertos: { nome: 'Braços abertos', bracos: { esq: 'lado', dir: 'lado' },
      regra: (a, s) => a.temBracos && a.esqLado && a.dirLado && pe(a, s) },
    bracoEsqCima: { nome: 'Braço esquerdo no ar', curto: ['BRAÇO', 'ESQUERDO NO AR'], bracos: { esq: 'cima', dir: 'baixo' },
      regra: (a, s) => a.temBracos && a.esqNoAr && a.dirBaixo && pe(a, s) },
    bracoDirCima: { nome: 'Braço direito no ar', curto: ['BRAÇO', 'DIREITO NO AR'], bracos: { esq: 'baixo', dir: 'cima' },
      regra: (a, s) => a.temBracos && a.dirNoAr && a.esqBaixo && pe(a, s) },
    bracoEsqLado: { nome: 'Braço esquerdo de lado', curto: ['BRAÇO', 'ESQUERDO DE LADO'], bracos: { esq: 'lado', dir: 'baixo' },
      regra: (a, s) => a.temBracos && a.esqLado && a.dirBaixo && pe(a, s) },
    bracoDirLado: { nome: 'Braço direito de lado', curto: ['BRAÇO', 'DIREITO DE LADO'], bracos: { esq: 'baixo', dir: 'lado' },
      regra: (a, s) => a.temBracos && a.dirLado && a.esqBaixo && pe(a, s) },
    joelhoEsq: { nome: 'Joelho esquerdo para cima', curto: ['JOELHO', 'ESQUERDO'], pernas: { esq: 'joelho', dir: 'normal' },
      regra: (a) => a.temPernas && a.pernaEsqNoAr },
    joelhoDir: { nome: 'Joelho direito para cima', curto: ['JOELHO', 'DIREITO'], pernas: { esq: 'normal', dir: 'joelho' },
      regra: (a) => a.temPernas && a.pernaDirNoAr },
    estrela: { nome: 'Estrela', bracos: { esq: 'aberto', dir: 'aberto' }, pernas: { esq: 'aberta', dir: 'aberta' },
      regra: (a) => a.temBracos && a.esqNoAr && a.dirNoAr && a.pernasAfastadas },
    tJoelhoEsq: { nome: 'Braços abertos e joelho esquerdo', curto: ['BRAÇOS ABERTOS', 'JOELHO ESQUERDO'], bracos: { esq: 'lado', dir: 'lado' }, pernas: { esq: 'joelho', dir: 'normal' },
      regra: (a) => a.temBracos && a.esqMeio && a.dirMeio && a.pernaEsqNoAr },
    tJoelhoDir: { nome: 'Braços abertos e joelho direito', curto: ['BRAÇOS ABERTOS', 'JOELHO DIREITO'], bracos: { esq: 'lado', dir: 'lado' }, pernas: { esq: 'normal', dir: 'joelho' },
      regra: (a) => a.temBracos && a.esqMeio && a.dirMeio && a.pernaDirNoAr },
  };

  /* ======================= Silhueta (formas 2D do boneco) =======================
   * Mesmas proporções do boneco 3D (avatar-pose.js), em metros, com y para cima e
   * x para a DIREITA do corpo (visto de trás). Devolve linhas grossas, círculos e
   * elipses, que se desenham num canvas (buraco da parede, contorno, ícone).
   */
  const B = { anca: 0.83, tronco: 0.5, ombros: 0.42, ancas: 0.26, bracoSup: 0.28, anteBraco: 0.26,
    coxa: 0.38, canela: 0.38, pescoco: 0.1, cabeca: 0.27, raioBraco: 0.07, raioPerna: 0.085 };
  // Direções (x, y) do osso de cima e do de baixo, para o lado DIREITO (o esquerdo é o espelho)
  const DIR_BRACO = { baixo: [[0.28, -1], [0.12, -1]], lado: [[1, 0.03], [1, 0.08]], cima: [[0.25, 1], [0.1, 1]], aberto: [[0.7, 1], [0.6, 1]] };
  // [x, y, fração do comprimento visível] — um joelho levantado (para a frente) parece curto visto de trás
  const DIR_PERNA = { normal: [[0.03, -1, 1], [0, -1, 1]], aberta: [[0.45, -1, 1], [0.3, -1, 1]], joelho: [[0.35, -1, 0.42], [0.1, -1, 1]] };

  function formasSilhueta(def) {
    const unit = ([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
    const linhas = [], circulos = [], elipses = [];
    const ombro = B.anca + B.tronco;
    for (const [lado, s] of [['esq', -1], ['dir', 1]]) {
      const braco = (def.bracos && def.bracos[lado]) || 'baixo';
      const [d1, d2] = DIR_BRACO[braco].map(unit), mexe = braco !== 'baixo'; // mexe: é preciso mexer este braço/perna
      const o = [s * B.ombros / 2, ombro];
      const c = [o[0] + s * d1[0] * B.bracoSup, o[1] + d1[1] * B.bracoSup];
      const m = [c[0] + s * d2[0] * B.anteBraco, c[1] + d2[1] * B.anteBraco];
      linhas.push({ a: o, b: c, r: B.raioBraco, mexe }, { a: c, b: m, r: B.raioBraco, mexe });
      circulos.push({ c: m, r: B.raioBraco * 1.35, mexe });

      const perna = (def.pernas && def.pernas[lado]) || 'normal';
      const [p1, p2] = DIR_PERNA[perna], anda = perna !== 'normal';
      const u1 = unit(p1), u2 = unit(p2);
      const h = [s * B.ancas / 2, B.anca];
      const j = [h[0] + s * u1[0] * B.coxa * p1[2], h[1] + u1[1] * B.coxa * p1[2]];
      const p = [j[0] + s * u2[0] * B.canela * p2[2], j[1] + u2[1] * B.canela * p2[2]];
      linhas.push({ a: h, b: j, r: B.raioPerna, mexe: anda }, { a: j, b: p, r: B.raioPerna * 0.9, mexe: anda });
      elipses.push({ c: [p[0], Math.max(0.05, p[1] - 0.01)], rx: 0.09, ry: 0.06, mexe: anda });
    }
    elipses.push({ c: [0, B.anca + B.tronco * 0.55], rx: B.ombros * 0.55, ry: B.tronco * 0.62 }); // tronco
    elipses.push({ c: [0, B.anca], rx: B.ancas * 0.75, ry: 0.13 });                            // bacia
    linhas.push({ a: [0, ombro], b: [0, ombro + B.pescoco + 0.06], r: 0.08 });                  // pescoço
    circulos.push({ c: [0, ombro + B.pescoco + B.cabeca], r: B.cabeca * 1.08 });                // cabeça + boné
    return { linhas, circulos, elipses };
  }

  /** Desenha as formas num canvas. paraPx([x,y]) → [px,py]; esc = px por metro; extra = folga (m). */
  function desenharFormas(c, formas, paraPx, esc, extra) {
    c.lineCap = 'round';
    for (const l of formas.linhas) {
      const [ax, ay] = paraPx(l.a), [bx, by] = paraPx(l.b);
      c.lineWidth = 2 * (l.r + extra) * esc;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    }
    for (const k of formas.circulos) {
      const [x, y] = paraPx(k.c);
      c.beginPath(); c.arc(x, y, (k.r + extra) * esc, 0, Math.PI * 2); c.fill();
    }
    for (const e of formas.elipses) {
      const [x, y] = paraPx(e.c);
      c.beginPath(); c.ellipse(x, y, (e.rx + extra) * esc, (e.ry + extra) * esc, 0, 0, Math.PI * 2); c.fill();
    }
  }

  /**
   * Desenha a figura da pose centrada em x, com os pés em y e esc px por metro: contorno escuro,
   * corpo branco e, a amarelo, os braços e as pernas que é preciso mexer. Um joelho levantado
   * leva uma seta para cima, porque de trás quase não se nota.
   */
  function desenharFigura(c, idPose, x, y, esc) {
    const def = POSES_MURO[idPose], F = formasSilhueta(def), paraPx = ([px, py]) => [x + px * esc, y - py * esc];
    const so = (f) => Object.fromEntries(Object.entries(F).map(([k, l]) => [k, l.filter(f)]));
    for (const [cor, formas, extra] of [[AZUL, F, 0.075], ['#ffffff', F, 0.015], ['#ffd23f', so((f) => f.mexe), 0.015]]) {
      c.fillStyle = c.strokeStyle = cor;
      desenharFormas(c, formas, paraPx, esc, extra);
    }
    for (const [lado, s] of [['esq', -1], ['dir', 1]]) {
      if (!def.pernas || def.pernas[lado] !== 'joelho') continue;
      const [ax, ay] = paraPx([s * 0.52, 0.32]), t = esc * 0.16;
      c.beginPath();
      c.moveTo(ax, ay - 2.1 * t); c.lineTo(ax + 1.25 * t, ay - 0.7 * t); c.lineTo(ax + 0.5 * t, ay - 0.7 * t); c.lineTo(ax + 0.5 * t, ay + 1.2 * t);
      c.lineTo(ax - 0.5 * t, ay + 1.2 * t); c.lineTo(ax - 0.5 * t, ay - 0.7 * t); c.lineTo(ax - 1.25 * t, ay - 0.7 * t); c.closePath();
      c.lineJoin = 'round'; c.lineWidth = esc * 0.12; c.strokeStyle = AZUL; c.stroke();
      c.fillStyle = '#ffd23f'; c.fill();
    }
  }

  /* ======================= Texturas das paredes (uma por pose, em cache) ======================= */
  const PX_POR_M = 150;
  let cacheTexturas = {};
  function libertarTexturas() {
    for (const { parede, contorno } of Object.values(cacheTexturas)) { parede.dispose(); contorno.dispose(); }
    cacheTexturas = {};
  }

  function novoCanvas() {
    const P = cfg().PAREDE;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(P.largura * PX_POR_M);
    canvas.height = Math.round(P.altura * PX_POR_M);
    const paraPx = ([x, y]) => [canvas.width / 2 + x * PX_POR_M, canvas.height - y * PX_POR_M];
    return { canvas, c: canvas.getContext('2d'), paraPx };
  }

  function emTextura(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function texturas(idPose) {
    if (cacheTexturas[idPose]) return cacheTexturas[idPose];
    const formas = formasSilhueta(POSES_MURO[idPose]);
    const margem = cfg().MARGEM_SILHUETA;

    // Parede: tijolos gordos em tons de branco (a cor vem do material) e o buraco recortado
    const p = novoCanvas(), k = novoCanvas(), { canvas, c } = p;
    c.fillStyle = '#9a9a9a'; c.fillRect(0, 0, canvas.width, canvas.height);
    const A = 0.35 * PX_POR_M, L = 0.733 * PX_POR_M, F = 4; // tijolo e junta (px)
    for (let linha = 0, y = canvas.height - A; y > -A; linha++, y -= A) {
      for (let n = 0, x = -(linha % 2) * L / 2; x < canvas.width; n++, x += L) {
        const tom = [232, 243, 224][(linha * 5 + n * 3) % 3], tijolo = (dy, h) => { c.beginPath(); c.roundRect(x + F, y + F + dy, L - 2 * F, h, 11); c.fill(); };
        c.fillStyle = `rgb(${tom - 44}, ${tom - 44}, ${tom - 44})`; tijolo(0, A - 2 * F);
        c.fillStyle = `rgb(${tom}, ${tom}, ${tom})`; tijolo(0, A - 2 * F - 7);
        c.fillStyle = 'rgba(255, 255, 255, 0.85)'; c.beginPath(); c.roundRect(x + F + 9, y + F + 6, L - 2 * F - 40, 5, 3); c.fill();
      }
    }
    c.fillStyle = c.strokeStyle = AZUL;
    desenharFormas(c, formas, p.paraPx, PX_POR_M, margem + 0.17); // contorno escuro, à volta do que muda de cor
    c.globalCompositeOperation = 'destination-out';
    desenharFormas(c, formas, p.paraPx, PX_POR_M, margem);

    // Contorno do buraco (anel): muda de cor com o feedback (branco / amarelo / verde)
    k.c.fillStyle = k.c.strokeStyle = '#ffffff';
    desenharFormas(k.c, formas, k.paraPx, PX_POR_M, margem + 0.11);
    k.c.globalCompositeOperation = 'destination-out';
    desenharFormas(k.c, formas, k.paraPx, PX_POR_M, margem);

    cacheTexturas[idPose] = { parede: emTextura(canvas), contorno: emTextura(k.canvas) };
    return cacheTexturas[idPose];
  }

  /* ======================= Objetos 3D ======================= */
  const CORES_PAREDE = ['#ff8fa3', '#ffd23f', '#7ae582', '#4cc9f0', '#c77dff', '#ff9f1c'];
  const COR_CONTORNO = { normal: new THREE.Color('#ffffff'), aAcertar: new THREE.Color('#ffd23f'), confirmada: new THREE.Color('#3ddc84') };
  const CAMADAS = 6; // a grossura da parede são várias folhas seguidas, cada vez mais escuras
  let pecas = null;  // geometrias e materiais iguais em todas as paredes
  function asPecas() {
    if (pecas) return pecas;
    const { largura: L, altura: A, espessura: E } = cfg().PAREDE;
    const folhas = new THREE.BufferGeometry(), pos = [], uv = [], cor = [], nor = [], idx = [];
    for (let i = 0; i < CAMADAS; i++) {
      const z = -E * i / (CAMADAS - 1), tom = i ? 0.6 - 0.03 * i : 1;
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push((x - 0.5) * L, y * A, z); uv.push(x, y); cor.push(tom, tom, tom); nor.push(0, 0, 1); }
      idx.push(...[0, 1, 2, 0, 2, 3].map((n) => n + i * 4));
    }
    for (const [nome, dados, tam] of [['position', pos, 3], ['uv', uv, 2], ['color', cor, 3], ['normal', nor, 3]]) folhas.setAttribute(nome, new THREE.Float32BufferAttribute(dados, tam));
    folhas.setIndex(idx);

    // Moldura branca com contorno azul-escuro, lâmpadas nos cantos e rodas
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('caixa', AZUL, [0, A + 0.1, -E / 2], [L + 0.44, 0.24, E]);
    p('caixa', '#ffffff', [0, A + 0.06, -E / 2], [L + 0.26, 0.14, E + 0.1]);
    for (const s of [-1, 1]) {
      p('caixa', AZUL, [s * (L / 2 + 0.11), A / 2 + 0.05, -E / 2], [0.22, A + 0.3, E]);
      p('caixa', '#ffffff', [s * (L / 2 + 0.065), A / 2 + 0.06, -E / 2], [0.13, A + 0.12, E + 0.1]);
      p('esfera', '#ffd23f', [s * (L / 2 + 0.07), A + 0.08, -0.02], 0.17);
      p('esfera', '#fff6c4', [s * (L / 2 + 0.05), A + 0.12, 0.09], 0.06, { luz: true });
      for (const x of [L / 2 - 0.35, L / 2 - 0.95]) p('cilindro', AZUL, [s * x, 0.07, 0.02], [0.13, 0.12, 0.13], { rot: [Math.PI / 2, 0, 0] });
    }
    SOR.fundir(g, { volume: false });
    pecas = {
      folhas, moldura: g, contorno: new THREE.PlaneGeometry(L, A).translate(0, A / 2, 0.014),
      sombra: new THREE.PlaneGeometry(L + 0.4, 0.9).rotateX(-Math.PI / 2).translate(0, 0.018, 0.4),
      escuro: new THREE.MeshBasicMaterial({ color: AZUL, transparent: true, opacity: 0.22, depthWrite: false }),
    };
    return pecas;
  }

  /** Parede com o buraco da pose. userData.materiais = os que são só desta parede. */
  function criarParede(idPose, cor) {
    const tex = texturas(idPose), P = asPecas(), g = new THREE.Group();
    const face = new THREE.MeshToonMaterial({ map: tex.parede, color: new THREE.Color(cor), alphaTest: 0.5, vertexColors: true });
    const contorno = new THREE.MeshBasicMaterial({ map: tex.contorno, transparent: true, depthWrite: false, color: COR_CONTORNO.normal.clone() });
    const sombra = new THREE.Mesh(P.sombra, P.escuro);
    g.add(new THREE.Mesh(P.folhas, face), new THREE.Mesh(P.contorno, contorno), P.moldura.clone(), sombra);
    g.userData = { materiais: [face, contorno], contorno, sombra };
    return g;
  }

  /* ======================= Componente ======================= */
  AFRAME.registerComponent('jogo-muro', {
    schema: {
      ativo: { type: 'boolean', default: false },
      dificuldade: { type: 'string', default: 'media', oneOf: ['facil', 'media', 'dificil'] },
      modo: { type: 'string', default: 'pe', oneOf: ['pe', 'sentado'] },
      controlo: { type: 'string', default: 'gestos', oneOf: ['gestos', 'comando'] },
    },

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.grupo.visible = false;
      this.el.object3D.add(this.grupo);
      this.paredes = [];
      this.estado = 'inativo';
      this.particulas = [];

      this.els = {
        painel: document.getElementById('painel-muro'),
        paredes: document.getElementById('muro-paredes'),
        pontos: document.getElementById('muro-pontos'),
        combo: document.getElementById('muro-combo'),
        medidor: document.getElementById('muro-medidor'),
        dica: document.getElementById('muro-dica'),
      };

      this.aoReceberPose = (e) => this.receberPose(e.detail);
      document.addEventListener('sor-pose', this.aoReceberPose);
    },

    update(antigo) {
      if (this.data.ativo && !antigo.ativo) this.comecar();
      if (!this.data.ativo && antigo.ativo) this.parar();
    },

    remove() {
      document.removeEventListener('sor-pose', this.aoReceberPose);
      this.el.object3D.remove(this.grupo);
    },

    /** O estúdio só existe enquanto se joga: ao sair, o cenário e a câmara voltam ao que eram. */
    montar() {
      this.estudio = SOR.estudio.criar(this.el);
      this.grupo.add(this.estudio.g);
      this.devolver = SOR.vista.tomar({
        fov: cfg().CAMARA_FOV, near: 0.3, far: 90, ceu: false, chao: '#a9c8ff',
        nevoeiro: { type: 'linear', near: 15, far: 70, color: '#1b3fae' },
      });
      if (SOR.modelos) SOR.modelos.precarregar(['tijolo', 'moeda']);
    },

    /** Tijolos (glTF) a saltar da parede quando ela apanha o boneco. */
    explodirTijolos(z) {
      if (!SOR.modelos) return;
      for (let k = 0; k < 10; k++) {
        SOR.modelos.copia('tijolo').then((obj) => {
          obj.scale.setScalar(0.32 + Math.random() * 0.15);
          obj.position.set((Math.random() - 0.5) * 2.4, 0.6 + Math.random() * 1.6, z);
          this.grupo.add(obj);
          this.particulas.push({
            obj, vida: 1400, gravidade: true,
            vel: new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 4, 0.5 + Math.random() * 2),
            rot: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
          });
        }).catch(() => {});
      }
    },

    /** Moeda (glTF) que sobe a girar por cima do boneco quando a parede passa. */
    mostrarMoeda(perfeito) {
      if (!SOR.modelos) return;
      SOR.modelos.copia('moeda').then((obj) => {
        obj.scale.setScalar(perfeito ? 1.5 : 1.1);
        obj.position.set(-0.42, 2.2, 0);
        this.grupo.add(obj);
        this.particulas.push({ obj, vida: 900, vel: new THREE.Vector3(0, 1.3, 0), rot: new THREE.Vector3(0, 9, 0), encolher: true });
      }).catch(() => {});
    },

    /** Anima tijolos e moedas (também depois do fim do jogo, até acabarem). */
    animarParticulas(dt) {
      const s = dt / 1000;
      for (const p of [...this.particulas]) {
        p.vida -= dt;
        if (p.gravidade) p.vel.y -= 9.8 * s;
        p.obj.position.addScaledVector(p.vel, s);
        p.obj.rotation.x += p.rot.x * s; p.obj.rotation.y += p.rot.y * s; p.obj.rotation.z += p.rot.z * s;
        if (p.encolher && p.vida < 250) p.obj.scale.multiplyScalar(0.8);
        if (p.vida <= 0 || p.obj.position.y < -1) {
          this.grupo.remove(p.obj);
          this.particulas = this.particulas.filter((x) => x !== p);
        }
      }
    },

    /* ======================= Ciclo de jogo ======================= */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.msBatida = 60000 / this.dif.bpm;
      this.msViagem = this.dif.batidasViagem * this.msBatida;
      this.velocidade = C.DISTANCIA / (this.msViagem / 1000); // m/s
      this.sentado = this.data.modo === 'sentado';
      this.sequencia = this.gerarSequencia(this.dif.paredes);

      for (const p of [...this.paredes]) this.removerParede(p);
      this.proxima = 0;          // índice da próxima parede a aparecer
      this.resolvidas = 0;
      this.pontos = 0;
      this.combo = 0;
      this.melhorCombo = 0;
      this.passadas = 0;
      this.perfeitas = 0;
      this.t0 = null;            // performance.now() da batida 0 (início da contagem)
      this.pausadoMs = 0;        // tempo total em pausa (o relógio do jogo pára)
      this.pausaInicio = null;
      this.preparadoDesde = null;
      this.ultimaPoseT = performance.now();
      this.tremerAte = 0;
      this.analise = null;
      this.mergulho = null;      // ms desde que caiu à piscina
      this.recuo = 0;            // 0 = câmara do jogo, 1 = câmara recuada, a mostrar a piscina
      this.alvoFalado = null;

      if (!this.estudio) this.montar();
      this.posicionarCamara();
      this.grupo.visible = true;
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.visible = true;
      this.boneco().acao(null);
      if (this.els.painel) this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.atualizarPainel();

      this.mudarEstado('preparar', this.sentado
        ? 'Senta-te de frente para a câmara, com os braços visíveis'
        : 'Põe-te de frente para a câmara, com o corpo todo visível');
      this.prepararCorpo();
    },

    /** Ecrã PREPARA-TE (calibracao.js): a contagem só começa quando a câmara vê o que o jogo precisa. */
    prepararCorpo() {
      // Só com o telemóvel (modo comando): não há câmara para preparar. Os polegares mexem
      // os braços do boneco (corpo-comando.js); a contagem começa logo a seguir à explicação.
      if (this.data.controlo === 'comando') {
        this.mudarEstado('preparar', 'Polegar esquerdo = braço esquerdo · polegar direito = braço direito');
        clearTimeout(this.esperaComando);
        this.esperaComando = setTimeout(() => { if (this.estado === 'preparar') this.iniciarContagem(); }, 3000);
        return;
      }
      if (!SOR.calibracao) return; // sem o módulo: receberPose() usa a verificação simples
      SOR.calibracao.iniciar({
        jogo: 'muro', modo: this.data.modo,
        aoPronto: () => { if (this.estado === 'preparar') this.iniciarContagem(); },
      });
    },

    parar() {
      if (this.estado === 'preparar' && SOR.calibracao) SOR.calibracao.terminar();
      if (SOR.audio) SOR.audio.pararRitmo();
      for (const p of [...this.paredes]) this.removerParede(p);
      for (const p of this.particulas) this.grupo.remove(p.obj);
      this.particulas = [];
      this.grupo.visible = false;
      if (this.els.painel) this.els.painel.classList.add('escondido');
      if (this.estudio) {
        this.grupo.remove(this.estudio.g);
        this.estudio.libertar();
        this.estudio = null;
        this.devolver();
        libertarTexturas();
      }
      this.avatarEl.components['avatar-pose'].acao(null);
      this.mudarEstado('inativo', '');
    },

    /** Sequência de poses: todas aparecem antes de se repetirem, nunca a mesma duas vezes seguidas. */
    gerarSequencia(n) {
      const lista = cfg().POSES[this.sentado ? 'sentado' : 'pe'][this.data.dificuldade] || ['bracosNoAr'];
      const seq = [];
      while (seq.length < n) {
        const saco = [...lista];
        for (let i = saco.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [saco[i], saco[j]] = [saco[j], saco[i]]; }
        if (seq.length && saco[0] === seq[seq.length - 1] && saco.length > 1) saco.push(saco.shift());
        seq.push(...saco);
      }
      return seq.slice(0, n);
    },

    tempoJogo(agora) { return agora - this.t0 - this.pausadoMs; },
    chegadaDe(i) { return (cfg().BATIDAS_CONTAGEM + this.dif.batidasViagem + i * this.dif.batidasEntre) * this.msBatida; },
    alvo() { return this.paredes.find((p) => !p.resultado) || null; },

    iniciarContagem() {
      this.t0 = performance.now();
      this.pausadoMs = 0;
      this.ultimaBatida = -1;
      if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0);
      this.mudarEstado('contagem', '3');
    },

    mudarEstado(estado, mensagem, submensagem = '', resultado) {
      this.estado = estado;
      this.mensagem = mensagem;
      this.submensagem = submensagem;
      document.dispatchEvent(new CustomEvent('sor-hud', {
        detail: { jogo: 'muro', estado, mensagem, submensagem, resultado, ritmo: estado === 'contagem' },
      }));
    },

    /* ---------------- Pausas ---------------- */
    /** Pausa pedida (telemóvel, teclado ou pausa automática longa). Devolve true se pausou. */
    pausar() {
      if (!['preparar', 'contagem', 'jogar', 'pausa-auto', 'retomar'].includes(this.estado)) return false;
      if (this.estado === 'preparar' && SOR.calibracao) SOR.calibracao.terminar();
      this.estadoAntesPausa = this.estado;
      if (this.pausaInicio === null && this.estado !== 'preparar') this.pausaInicio = performance.now();
      if (SOR.audio) SOR.audio.pararRitmo();
      this.mudarEstado('pausa', '');
      return true;
    },

    continuar() {
      if (this.estado !== 'pausa') return;
      this.ultimaPoseT = performance.now();
      if (this.estadoAntesPausa === 'preparar') { this.mudarEstado('preparar', this.mensagem || ''); this.prepararCorpo(); return; }
      if (this.estadoAntesPausa === 'contagem') { this.pausaInicio = null; this.iniciarContagem(); return; }
      this.iniciarRetomar();
    },

    entrarPausaAuto(agora) {
      this.pausaInicio = agora;
      this.pausaLongaPedida = false;
      if (SOR.audio) SOR.audio.pararRitmo();
      this.mudarEstado('pausa-auto', SOR.camara.porqueNaoVe());
    },

    /** Contagem 3-2-1 depois de uma pausa; o relógio do jogo continua parado até ao fim. */
    iniciarRetomar() {
      this.inicioRetomar = performance.now();
      this.mudarEstado('retomar', '3');
    },

    /* ======================= Entrada (poses) ======================= */
    receberPose({ pose, analise, t }) {
      if (this.estado === 'inativo') return;
      if (pose) this.ultimaPoseT = t;
      this.analise = analise;

      if (this.estado === 'preparar') {
        if (SOR.calibracao) return; // a preparação (calibracao.js) decide quando começa
        const visivel = analise && analise.temBracos && (this.sentado || analise.temPernas);
        if (!visivel) { this.preparadoDesde = null; return; }
        if (this.preparadoDesde === null) this.preparadoDesde = t;
        if (t - this.preparadoDesde >= 600) this.iniciarContagem();
        return;
      }
      if (this.estado !== 'jogar') return;

      // Avalia a pose em relação à parede que vem à frente
      const p = this.alvo();
      if (!p) return;
      const tj = this.tempoJogo(t);
      const regra = POSES_MURO[p.pose].regra;
      const certa = !!analise && regra(analise, this.sentado);
      p.aAcertar = certa;
      if (!certa) { p.desde = null; return; }
      if (p.desde === null) p.desde = tj;
      if (!p.confirmada && tj - p.desde >= cfg().CONFIRMAR_MS && tj <= p.chegada + cfg().TOLERANCIA_MS + SOR.detetorPose.folga) {
        p.confirmada = true;
        som('confirmar');
        // (modo comando: o telemóvel vibra — sente-se que a pose está certa sem olhar)
        document.dispatchEvent(new CustomEvent('sor-vibrar', { detail: { ms: 30 } }));
      }
      if (Math.abs(tj - p.chegada) <= cfg().PERFEITO_MS) p.perfeito = true;
    },

    /* ======================= Cada frame ======================= */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo') return;
      dt = Math.min(dt, 100);
      const C = cfg();
      const agora = performance.now();

      if (this.estado === 'pausa-auto') {
        if (agora - this.ultimaPoseT < 150) this.iniciarRetomar();
        else if (!this.pausaLongaPedida && agora - this.pausaInicio > C.PAUSA_LONGA_MS) {
          this.pausaLongaPedida = true;
          document.dispatchEvent(new CustomEvent('sor-pedir-pausa'));
        }
      }

      if (this.estado === 'retomar') {
        const restante = C.CONTAGEM_RETOMAR_MS - (agora - this.inicioRetomar);
        if (restante <= 0) {
          this.pausadoMs += agora - this.pausaInicio;
          this.pausaInicio = null;
          this.ultimaPoseT = agora;
          if (SOR.audio) SOR.audio.iniciarRitmo(this.dif.bpm, this.t0 + this.pausadoMs);
          this.mudarEstado('jogar', '');
          flash('vai', 'VAI!');
        } else {
          const n = String(Math.ceil(restante / 1000));
          if (n !== this.mensagem) this.mudarEstado('retomar', n);
        }
      }

      const aCorrer = this.estado === 'contagem' || this.estado === 'jogar';
      const tj = this.t0 === null ? 0 : this.tempoJogo(this.pausaInicio !== null ? this.pausaInicio : agora);

      if (this.estado === 'contagem') {
        const batida = Math.floor(tj / this.msBatida);
        if (batida !== this.ultimaBatida) {
          this.ultimaBatida = batida;
          if (batida >= C.BATIDAS_CONTAGEM - 1) {
            this.mudarEstado('jogar', '');
            flash('vai', 'VAI!');
          } else {
            this.mudarEstado('contagem', String(C.BATIDAS_CONTAGEM - 1 - batida));
          }
        }
      }

      if (this.estado === 'jogar') {
        if (agora - this.ultimaPoseT > C.SEM_JOGADOR_MS) this.entrarPausaAuto(agora);
        else this.atualizarParedes(tj, agora);
      }

      if (this.estado === 'pausa') return; // tudo parado
      this.estudio.animar(tempo / 1000, dt, this.t0 === null || this.estado === 'fim' ? tempo / this.msBatida : tj / this.msBatida,
        aCorrer ? this.velocidade * dt / 1000 : 0);
      this.animarMergulho(dt);
      this.animarParticulas(dt);
      this.posicionarCamara();
      const alvo = this.estado === 'jogar' ? this.alvo() : null;
      this.estudio.moldura(!alvo ? '' : alvo.confirmada ? 'certa' : alvo.aAcertar ? 'a-acertar' : '');
    },

    /** Queda à piscina: a água salta quando ele cai e quando volta a sair (animação 'mergulhar'). */
    animarMergulho(dt) {
      if (this.mergulho !== null) {
        const { ms, agua, sai } = SOR.animacoes.MERGULHO, antes = this.mergulho / ms, k = (this.mergulho += dt) / ms;
        if (antes < agua && k >= agua) {
          this.estudio.chapinhar(0, 1.45, 1);
          flash('afogar', 'SPLASH!');
        }
        if (antes < sai && k >= sai) this.estudio.chapinhar(0, 1.45, 0.5);
        if (k >= 1) this.mergulho = null;
      }
      const longe = this.mergulho !== null && this.mergulho < SOR.animacoes.MERGULHO.ms * 0.8 ? 1 : 0;
      this.recuo += (longe - this.recuo) * (1 - Math.exp(-dt / (longe ? 110 : 190)));
    },

    /** Cria, move e resolve as paredes (posição calculada a partir do relógio da música). */
    atualizarParedes(tj, agora) {
      const C = cfg();
      // Novas paredes: aparecem uma viagem antes da sua batida de chegada
      while (this.proxima < this.sequencia.length && tj >= this.chegadaDe(this.proxima) - this.msViagem) {
        const i = this.proxima++;
        const pose = this.sequencia[i];
        const obj = criarParede(pose, CORES_PAREDE[i % CORES_PAREDE.length]);
        this.grupo.add(obj);
        this.estudio.saida(CORES_PAREDE[i % CORES_PAREDE.length]);
        this.paredes.push({ i, pose, obj, chegada: this.chegadaDe(i), desde: null, confirmada: false, perfeito: false, aAcertar: false, resultado: null, fimAnim: 0, afunda: null });
        this.atualizarPainel();
      }

      const alvo = this.alvo();
      // Voz: diz o nome da pose quando uma parede nova passa a ser a próxima (o cartão já a mostra)
      if (alvo && alvo !== this.alvoFalado) {
        this.alvoFalado = alvo;
        document.dispatchEvent(new CustomEvent('sor-voz', { detail: {
          texto: POSES_MURO[alvo.pose].nome + '!', chave: 'muro-pose', repetirMs: 0, prioridade: 2, semLegenda: true,
        } }));
      }
      for (const p of [...this.paredes]) {
        const faltam = p.chegada - tj;
        let z = -C.DISTANCIA * faltam / this.msViagem;

        if (!p.resultado) {
          if (p.confirmada && faltam <= 0) this.resolver(p, true, agora);
          else if (faltam < -C.TOLERANCIA_MS - SOR.detetorPose.folga) this.resolver(p, false, agora);
          else if (faltam < 0) z = Math.min(z, -0.35); // encosta ao boneco enquanto espera
        }

        const BORDA = SOR.estudio.FRENTE + 0.14; // à frente da plataforma há uma ranhura por onde descem
        if (p.resultado === 'falhou') z = -0.35 + (BORDA + 0.35) * Math.min(1, (agora - p.fimAnim) / 130); // empurra o boneco
        if (p.resultado && z >= BORDA - 0.01) {
          z = BORDA;
          if (p.afunda === null) { p.afunda = agora + (p.resultado === 'falhou' ? 160 : 0); if (p.resultado === 'passou') this.estudio.afundar(BORDA); }
          const s = Math.max(0, agora - p.afunda) / 1000;
          p.obj.position.y = -18 * s * s;
          if (p.obj.position.y < -4.2) { this.removerParede(p); continue; }
        }
        p.obj.scale.y = SOR.utils.limitar((z + C.DISTANCIA) / 1.1, 0.02, 1); // nasce do chão, dentro do portão
        p.obj.position.z = z;
        p.obj.userData.sombra.visible = z < -0.5; // (na borda ficaria por cima da água)

        // Contorno: branco / amarelo (a acertar) / verde (confirmada)
        const cor = p.confirmada || p.resultado === 'passou' ? COR_CONTORNO.confirmada
          : p === alvo && p.aAcertar ? COR_CONTORNO.aAcertar : COR_CONTORNO.normal;
        p.obj.userData.contorno.color.lerp(cor, 0.35);
      }

      if (this.resolvidas >= this.sequencia.length && this.paredes.length === 0) this.terminar();
    },

    resolver(p, passou, agora) {
      const C = cfg();
      p.fimAnim = agora;
      this.resolvidas++;
      if (passou) {
        p.resultado = 'passou';
        this.passadas++;
        document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'muro' } })); // (progresso.js)
        this.combo++;
        this.melhorCombo = Math.max(this.melhorCombo, this.combo);
        const base = p.perfeito ? C.PONTOS.perfeito : C.PONTOS.boa;
        const ganho = SOR.valer(base + (this.combo - 1) * C.PONTOS.combo, this.data.dificuldade);
        this.pontos += ganho;
        if (p.perfeito) this.perfeitas++;
        if (p.perfeito) flash('perfeito', 'PERFEITO!');
        else flash('boa', 'BOA!');
        this.estudio.reagir(p.perfeito ? 'perfeito' : 'boa');
        this.estudio.efeitos.numero(`+${ganho}`, new THREE.Vector3(0.6, 2.05, 0), p.perfeito ? '#ffd23f' : '#ffffff', 1.8);
        this.boneco().acao('toque');
        this.mostrarMoeda(p.perfeito);
        som(p.perfeito ? 'perfeito' : 'boa');
        som('parede');
        som('aplausos');
      } else {
        p.resultado = 'falhou';
        this.combo = 0;
        this.tremerAte = agora + 300;
        this.explodirTijolos(0.3);
        this.boneco().acao('mergulhar');
        this.mergulho = 0;
        this.estudio.reagir('falhou');
        som('pow');
        som('ohh');
      }
      if (this.resolvidas >= 2) this.els.dica.classList.add('guardada');
      this.atualizarPainel(passou);
    },

    /** O componente do boneco (para lhe pedir animações: avatar-animacoes.js). */
    boneco() { return this.avatarEl.components['avatar-pose']; },

    removerParede(p) {
      this.grupo.remove(p.obj);
      for (const m of p.obj.userData.materiais) m.dispose();
      this.paredes = this.paredes.filter((x) => x !== p);
    },

    terminar() {
      if (SOR.audio) SOR.audio.pararRitmo();
      const total = this.sequencia.length;
      const r = this.passadas / total;
      const estrelas = cfg().ESTRELAS.filter((e) => r >= e).length;
      if (estrelas) { this.estudio.reagir('perfeito'); this.boneco().acao('festejar', { ciclo: true }); som('ovacao'); }
      const recorde = SOR.recordes.registar('muro', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
      this.mudarEstado('fim',
        `Passaste ${this.passadas} de ${total} paredes`,
        `${this.pontos} pontos, ${this.perfeitas} perfeitas, melhor combo ${this.melhorCombo}`,
        { estrelas, pontos: this.pontos, recorde,
          dados: [['Paredes', `${this.passadas}/${total}`], ['Perfeitas', this.perfeitas], ['Melhor combo', `×${this.melhorCombo}`]] });
    },

    /* ======================= Câmara e painel ======================= */
    posicionarCamara() {
      const { CAMARA: A, CAMARA_PISCINA: B } = cfg(), k = this.recuo * this.recuo * (3 - 2 * this.recuo);
      const cam = this.camaraEl.object3D, entre = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
      cam.position.set(...entre(A.posicao, B.posicao));
      if (SOR.calmo.treme(this.tremerAte)) {
        cam.position.x += (Math.random() - 0.5) * 0.12;
        cam.position.y += (Math.random() - 0.5) * 0.12;
      }
      // (o mesmo truque da Rua Maluca: a entidade da câmara olha para −z)
      const alvo = new THREE.Vector3(...entre(A.alvo, B.alvo));
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(alvo));
    },

    /** cresceu: o combo dá um salto. */
    atualizarPainel(cresceu = false) {
      const e = this.els;
      if (!e.painel) return;
      const total = this.sequencia ? this.sequencia.length : 1, feito = this.passadas / total, E = cfg().ESTRELAS;
      e.paredes.textContent = `${Math.min(total, this.resolvidas + 1)}/${total}`;
      e.pontos.textContent = this.pontos || 0;
      e.medidor.style.setProperty('--feito', feito);
      e.medidor.setAttribute('aria-valuenow', Math.round(feito * 100));
      e.medidor.querySelectorAll('.percurso-estrela').forEach((x, i) => {
        x.style.setProperty('--em', E[i]);
        x.classList.toggle('acesa', feito >= E[i]);
      });
      e.combo.textContent = `×${this.combo}`;
      e.combo.classList.toggle('visivel', this.combo >= 2);
      e.combo.dataset.nivel = Math.min(3, Math.floor(this.combo / 3));
      if (cresceu) { e.combo.classList.remove('salta'); void e.combo.offsetWidth; e.combo.classList.add('salta'); }
      // Pose a fazer: a da parede que vem à frente (ou a primeira, antes de começar)
      const alvo = this.alvo();
      if (this.sequencia) this.estudio.mostrar(alvo ? alvo.pose : this.sequencia[Math.min(this.resolvidas, total - 1)]);
    },
  });

  SOR.muro = { POSES_MURO, desenharFigura };
})();
