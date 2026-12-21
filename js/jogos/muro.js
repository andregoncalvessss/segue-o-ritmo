/*
 * muro.js — Mini jogo 2: "MURO MALUCO" (paredes de poses).
 *
 * Paredes com um buraco em forma de boneco avançam para o jogador, AO RITMO da
 * música. Para a parede passar, o jogador imita a pose do buraco antes de ela
 * chegar. O boneco (de costas) imita o jogador, por isso vê-se se ele cabe no buraco.
 *
 * Regras:
 *  - Cada parede chega numa batida da música (o tempo do jogo conta-se em batidas).
 *    A dificuldade muda o andamento (BPM), a distância entre paredes e as poses.
 *  - A pose tem de se manter MURO.CONFIRMAR_MS. Feedback contínuo no contorno do
 *    buraco: branco → amarelo (a pose está certa, a confirmar) → verde (confirmada).
 *  - Na pose no momento em que a parede chega = PERFEITO; confirmada antes = BOA.
 *    Paredes seguidas dão bónus de combo. Sem confirmação = a parede cai (UPS!).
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
 *   'sor-flash' { texto }               (PERFEITO! / BOA! / UPS! / VAI!)
 *   'sor-pedir-pausa'                   (pausa automática longa: o main.js abre a pausa)
 * O painel do jogo (#painel-muro) é atualizado aqui, porque desenha a silhueta da pose.
 */
(function () {
  const THREE = AFRAME.THREE;
  const cfg = () => SOR.config.MURO;
  const som = (nome) => { if (SOR.audio) SOR.audio.tocar(nome); };
  const flash = (texto) => document.dispatchEvent(new CustomEvent('sor-flash', { detail: { texto } }));

  /* ======================= Poses do muro =======================
   * Cada pose tem: nome (para o painel), a silhueta (posição de cada braço e perna
   * vista DE TRÁS, como o boneco aparece no jogo) e a regra de reconhecimento.
   * As regras usam os "factos" de poses.js (analisarPose), com a mesma lógica da v1;
   * no modo sentado as pernas não contam.
   *   braços: 'baixo' | 'lado' | 'cima' | 'aberto' (para cima e afastado)
   *   pernas: 'normal' | 'joelho' (levantado) | 'aberta'
   */
  const quieto = (a, sentado) => sentado || (a.pernasNoChao && !a.pernasAfastadas);
  const pe = (a, sentado) => sentado || a.pernasNoChao;
  const POSES_MURO = {
    bracosNoAr: { nome: 'Braços no ar', bracos: { esq: 'cima', dir: 'cima' },
      regra: (a, s) => a.temBracos && a.esqNoAr && a.dirNoAr && quieto(a, s) },
    bracosAbertos: { nome: 'Braços abertos', bracos: { esq: 'lado', dir: 'lado' },
      regra: (a, s) => a.temBracos && a.esqLado && a.dirLado && pe(a, s) },
    bracoEsqCima: { nome: 'Braço esquerdo no ar', bracos: { esq: 'cima', dir: 'baixo' },
      regra: (a, s) => a.temBracos && a.esqNoAr && a.dirBaixo && pe(a, s) },
    bracoDirCima: { nome: 'Braço direito no ar', bracos: { esq: 'baixo', dir: 'cima' },
      regra: (a, s) => a.temBracos && a.dirNoAr && a.esqBaixo && pe(a, s) },
    bracoEsqLado: { nome: 'Braço esquerdo de lado', bracos: { esq: 'lado', dir: 'baixo' },
      regra: (a, s) => a.temBracos && a.esqLado && a.dirBaixo && pe(a, s) },
    bracoDirLado: { nome: 'Braço direito de lado', bracos: { esq: 'baixo', dir: 'lado' },
      regra: (a, s) => a.temBracos && a.dirLado && a.esqBaixo && pe(a, s) },
    joelhoEsq: { nome: 'Joelho esquerdo para cima', pernas: { esq: 'joelho', dir: 'normal' },
      regra: (a) => a.temPernas && a.pernaEsqNoAr },
    joelhoDir: { nome: 'Joelho direito para cima', pernas: { esq: 'normal', dir: 'joelho' },
      regra: (a) => a.temPernas && a.pernaDirNoAr },
    estrela: { nome: 'Estrela', bracos: { esq: 'aberto', dir: 'aberto' }, pernas: { esq: 'aberta', dir: 'aberta' },
      regra: (a) => a.temBracos && a.esqNoAr && a.dirNoAr && a.pernasAfastadas },
    tJoelhoEsq: { nome: 'Braços abertos e joelho esquerdo', bracos: { esq: 'lado', dir: 'lado' }, pernas: { esq: 'joelho', dir: 'normal' },
      regra: (a) => a.temBracos && a.esqMeio && a.dirMeio && a.pernaEsqNoAr },
    tJoelhoDir: { nome: 'Braços abertos e joelho direito', bracos: { esq: 'lado', dir: 'lado' }, pernas: { esq: 'normal', dir: 'joelho' },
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
      const [d1, d2] = DIR_BRACO[braco].map(unit);
      const o = [s * B.ombros / 2, ombro];
      const c = [o[0] + s * d1[0] * B.bracoSup, o[1] + d1[1] * B.bracoSup];
      const m = [c[0] + s * d2[0] * B.anteBraco, c[1] + d2[1] * B.anteBraco];
      linhas.push({ a: o, b: c, r: B.raioBraco }, { a: c, b: m, r: B.raioBraco });
      circulos.push({ c: m, r: B.raioBraco * 1.35 });

      const perna = (def.pernas && def.pernas[lado]) || 'normal';
      const [p1, p2] = DIR_PERNA[perna];
      const u1 = unit(p1), u2 = unit(p2);
      const h = [s * B.ancas / 2, B.anca];
      const j = [h[0] + s * u1[0] * B.coxa * p1[2], h[1] + u1[1] * B.coxa * p1[2]];
      const p = [j[0] + s * u2[0] * B.canela * p2[2], j[1] + u2[1] * B.canela * p2[2]];
      linhas.push({ a: h, b: j, r: B.raioPerna }, { a: j, b: p, r: B.raioPerna * 0.9 });
      elipses.push({ c: [p[0], Math.max(0.05, p[1] - 0.01)], rx: 0.09, ry: 0.06 });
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

  /** Ícone da pose para o painel (silhueta cheia, centrada). */
  function desenharIcone(canvas, idPose, cor = '#1d3557') {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (!POSES_MURO[idPose]) return;
    const esc = canvas.height / 2.35;
    const paraPx = ([x, y]) => [canvas.width / 2 + x * esc, canvas.height - 6 - y * esc];
    c.fillStyle = c.strokeStyle = cor;
    desenharFormas(c, formasSilhueta(POSES_MURO[idPose]), paraPx, esc, 0.02);
  }

  /* ======================= Texturas das paredes (uma por pose, em cache) ======================= */
  const PX_POR_M = 120;
  const cacheTexturas = {};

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

    // Parede: branca com tijolos (a cor vem do material) e o buraco recortado
    const p = novoCanvas();
    const { canvas, c } = p;
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, canvas.width, canvas.height);
    const alturaTijolo = 0.25 * PX_POR_M, larguraTijolo = 0.55 * PX_POR_M;
    c.strokeStyle = 'rgba(0,0,0,0.13)'; c.lineWidth = 3;
    for (let linha = 0, y = canvas.height; y > 0; linha++, y -= alturaTijolo) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(canvas.width, y); c.stroke();
      for (let x = (linha % 2) * larguraTijolo / 2; x < canvas.width; x += larguraTijolo) {
        c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - alturaTijolo); c.stroke();
      }
    }
    c.fillStyle = 'rgba(0,0,0,0.12)';
    c.fillRect(0, 0, canvas.width, 0.12 * PX_POR_M);                                 // remate de cima
    c.fillRect(0, canvas.height - 0.08 * PX_POR_M, canvas.width, 0.08 * PX_POR_M);   // base
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = c.strokeStyle = '#000';
    desenharFormas(c, formas, p.paraPx, PX_POR_M, margem);

    // Contorno do buraco (anel): muda de cor com o feedback (branco / amarelo / verde)
    const k = novoCanvas();
    k.c.fillStyle = k.c.strokeStyle = '#ffffff';
    desenharFormas(k.c, formas, k.paraPx, PX_POR_M, margem + 0.07);
    k.c.globalCompositeOperation = 'destination-out';
    desenharFormas(k.c, formas, k.paraPx, PX_POR_M, margem);

    cacheTexturas[idPose] = { parede: emTextura(canvas), contorno: emTextura(k.canvas) };
    return cacheTexturas[idPose];
  }

  /* ======================= Objetos 3D ======================= */
  const CORES_PAREDE = ['#ff8fa3', '#ffd23f', '#7ae582', '#4cc9f0', '#c77dff', '#ff9f1c'];
  const COR_CONTORNO = { normal: new THREE.Color('#ffffff'), aAcertar: new THREE.Color('#ffd23f'), confirmada: new THREE.Color('#3ddc84') };
  const geoPlano = new THREE.PlaneGeometry(1, 1);
  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoCil = new THREE.CylinderGeometry(1, 1, 1, 10);
  const geoCone = new THREE.ConeGeometry(1, 1, 7);
  const geoEsfera = new THREE.SphereGeometry(1, 12, 8);
  const mats = {};
  const mat = (cor) => (mats[cor] = mats[cor] || new THREE.MeshToonMaterial({ color: new THREE.Color(cor) }));

  function malha(geo, m, x, y, z, sx = 1, sy = 1, sz = 1) {
    const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  }

  /**
   * Parede: grupo com o pivô no chão (para poder cair), frente e trás com a
   * textura do buraco (a de trás, mais escura, dá a ideia de espessura através
   * do buraco), moldura e contorno do buraco.
   */
  function criarParede(idPose, corHex) {
    const P = cfg().PAREDE;
    const tex = texturas(idPose);
    const cor = new THREE.Color(corHex);
    const g = new THREE.Group();
    const frente = new THREE.MeshToonMaterial({ map: tex.parede, color: cor, alphaTest: 0.5, transparent: true, side: THREE.DoubleSide });
    const tras = new THREE.MeshToonMaterial({ map: tex.parede, color: cor.clone().multiplyScalar(0.62), alphaTest: 0.5, transparent: true, side: THREE.DoubleSide });
    const molduraMat = new THREE.MeshToonMaterial({ color: cor.clone().multiplyScalar(0.8), transparent: true });
    const contorno = new THREE.MeshBasicMaterial({ map: tex.contorno, transparent: true, depthWrite: false, color: COR_CONTORNO.normal.clone() });
    g.add(malha(geoPlano, frente, 0, P.altura / 2, 0, P.largura, P.altura, 1));
    g.add(malha(geoPlano, tras, 0, P.altura / 2, -P.espessura, P.largura, P.altura, 1));
    g.add(malha(geoPlano, contorno, 0, P.altura / 2, 0.012, P.largura, P.altura, 1));
    g.add(malha(geoCaixa, molduraMat, 0, P.altura + 0.04, -P.espessura / 2, P.largura + 0.1, 0.1, P.espessura + 0.06));
    for (const s of [-1, 1]) g.add(malha(geoCaixa, molduraMat, s * (P.largura / 2 + 0.02), P.altura / 2, -P.espessura / 2, 0.1, P.altura, P.espessura + 0.06));
    const sombra = malha(geoPlano, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }),
      0.15, 0.015, -P.espessura - 0.35, P.largura, 0.7, 1);
    sombra.rotation.x = -Math.PI / 2;
    g.add(sombra);
    g.userData = { materiais: [frente, tras, molduraMat, contorno, sombra.material], frente, contorno, cor };
    return g;
  }

  function opacidadeParede(g, o) {
    for (const m of g.userData.materiais) {
      m.opacity = m === g.userData.materiais[4] ? 0.18 * o : o;
    }
  }

  function arvore(x, z, e) {
    const g = new THREE.Group();
    g.add(malha(geoCil, '#8d5524', 0, 0.35 * e, 0, 0.12 * e, 0.7 * e, 0.12 * e));
    g.add(malha(geoCone, Math.random() < 0.5 ? '#2a9d55' : '#38b26b', 0, 1.35 * e, 0, 0.75 * e, 1.6 * e, 0.75 * e));
    g.position.set(x, 0, z);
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
      this.construirCenario();

      this.els = {
        painel: document.getElementById('painel-muro'),
        cartao: document.getElementById('muro-cartao'),
        icone: document.getElementById('muro-icone'),
        nome: document.getElementById('muro-nome-pose'),
        paredes: document.getElementById('muro-paredes'),
        pontos: document.getElementById('muro-pontos'),
        combo: document.getElementById('muro-combo'),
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

    /* ---------------- Cenário: pista, colunas de luz e árvores ---------------- */
    construirCenario() {
      const g = this.grupo;
      const relva = malha(geoPlano, '#7bd389', 0, -0.02, -40, 220, 220, 1);
      relva.rotation.x = -Math.PI / 2;
      g.add(relva);

      // Pista com riscas que andam na direção do jogador (dá a ideia de correr para a frente)
      const tela = document.createElement('canvas');
      tela.width = 64; tela.height = 128;
      const c = tela.getContext('2d');
      c.fillStyle = '#ffe8a3'; c.fillRect(0, 0, 64, 128);
      c.fillStyle = '#ffd98a'; c.fillRect(0, 0, 64, 64);
      this.texPista = new THREE.CanvasTexture(tela);
      this.texPista.colorSpace = THREE.SRGBColorSpace;
      this.texPista.wrapS = this.texPista.wrapT = THREE.RepeatWrapping;
      this.comprimentoPista = 90;
      this.periodoPista = 4; // m: uma risca clara + uma escura
      this.texPista.repeat.set(1, this.comprimentoPista / this.periodoPista);
      const pista = malha(geoPlano, new THREE.MeshToonMaterial({ map: this.texPista }), 0, 0, 8 - this.comprimentoPista / 2, 5.4, this.comprimentoPista, 1);
      pista.rotation.x = -Math.PI / 2;
      g.add(pista);

      // Linhas laterais que piscam na batida
      this.matLinha = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      for (const s of [-1, 1]) {
        const l = malha(geoPlano, this.matLinha, s * 2.75, 0.01, 8 - this.comprimentoPista / 2, 0.14, this.comprimentoPista, 1);
        l.rotation.x = -Math.PI / 2;
        g.add(l);
      }

      // Objetos que "passam" pelo jogador (colunas de luz e árvores), em ciclo
      this.matLuz = new THREE.MeshBasicMaterial({ color: '#fff3b0' });
      this.moveis = [];
      this.lampadas = [];
      this.cicloMoveis = 72; // m
      for (let z = 6; z > 6 - this.cicloMoveis; z -= 6) {
        for (const s of [-1, 1]) {
          const coluna = new THREE.Group();
          coluna.add(malha(geoCil, '#5c636e', 0, 1.1, 0, 0.09, 2.2, 0.09));
          coluna.add(malha(geoCaixa, '#5c636e', 0, 2.25, 0, 0.36, 0.12, 0.36));
          const lampada = malha(geoEsfera, this.matLuz, 0, 2.46, 0, 0.17, 0.17, 0.17);
          coluna.add(lampada);
          this.lampadas.push(lampada);
          coluna.position.set(s * 3.35, 0, z);
          g.add(coluna);
          this.moveis.push(coluna);
        }
      }
      for (let k = 0; k < 18; k++) {
        const s = k % 2 ? 1 : -1;
        const a = arvore(s * (12.5 + Math.random() * 8), 6 - Math.random() * this.cicloMoveis, 1 + Math.random() * 0.7);
        g.add(a);
        this.moveis.push(a);
      }
      this.particulas = [];
      this.carregarModelos();
    },

    /**
     * Modelos glTF (Kenney): florestas e tendas dos lados da pista (passam pelo
     * jogador, como as colunas). As nuvens são as do céu 360º. Carregam em segundo
     * plano: se falharem, fica o cenário de formas simples.
     */
    carregarModelos() {
      const M = SOR.modelos;
      if (!M) return;
      M.precarregar(['tijolo', 'moeda']);
      const lado = 8; // m de cada "quadrado" de cenário (os modelos têm 10 m; escala 0,8)
      for (let z = 6, k = 0; z > 6 - this.cicloMoveis; z -= lado, k++) {
        for (const s of [-1, 1]) {
          const nome = (k + (s > 0 ? 1 : 0)) % 3 === 0 ? 'tendas' : 'floresta';
          M.copia(nome).then((obj) => {
            obj.scale.setScalar(0.8);
            obj.position.set(s * 7.6, 0, z);
            obj.rotation.y = s > 0 ? Math.PI : 0;
            this.grupo.add(obj);
            this.moveis.push(obj);
          }).catch(() => {});
        }
      }
    },

    /** Tijolos (glTF) a saltar da parede quando ela cai. */
    explodirTijolos(z) {
      if (!SOR.modelos) return;
      for (let k = 0; k < 9; k++) {
        SOR.modelos.copia('tijolo').then((obj) => {
          obj.scale.setScalar(0.32 + Math.random() * 0.15);
          obj.position.set((Math.random() - 0.5) * 2.4, 0.6 + Math.random() * 1.6, z);
          this.grupo.add(obj);
          this.particulas.push({
            obj, vida: 1400, gravidade: true,
            vel: new THREE.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 4, -1 - Math.random() * 3),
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
        obj.position.set(0, 2.25, -0.2);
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

      for (const p of this.paredes) this.grupo.remove(p.obj);
      this.paredes = [];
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
      this.cartaoEstado = '';
      this.iconeAtual = null;
      this.alvoFalado = null;

      // Vista deste jogo (guarda a da cena para a repor em parar())
      if (!this.vistaOriginal) {
        this.vistaOriginal = {
          posicao: this.camaraEl.object3D.position.clone(),
          rotacao: this.camaraEl.object3D.quaternion.clone(),
          fov: this.camaraEl.getAttribute('camera').fov,
          fog: { ...this.el.sceneEl.getAttribute('fog') },
        };
      }
      this.camaraEl.setAttribute('camera', 'fov', C.CAMARA_FOV);
      this.el.sceneEl.setAttribute('fog', { near: C.NEVOEIRO.perto, far: C.NEVOEIRO.longe });
      this.posicionarCamara();
      this.grupo.visible = true;
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.object3D.visible = true;
      if (this.els.painel) this.els.painel.classList.remove('escondido');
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
        this.mudarEstado('preparar', '📱 Polegar esquerdo = braço esquerdo · polegar direito = braço direito');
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
      for (const p of this.paredes) this.grupo.remove(p.obj);
      this.paredes = [];
      for (const p of this.particulas) this.grupo.remove(p.obj);
      this.particulas = [];
      this.grupo.visible = false;
      if (this.els.painel) this.els.painel.classList.add('escondido');
      if (this.vistaOriginal) {
        this.camaraEl.object3D.position.copy(this.vistaOriginal.posicao);
        this.camaraEl.object3D.quaternion.copy(this.vistaOriginal.rotacao);
        this.camaraEl.setAttribute('camera', 'fov', this.vistaOriginal.fov);
        this.el.sceneEl.setAttribute('fog', this.vistaOriginal.fog);
        this.vistaOriginal = null;
      }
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

    mudarEstado(estado, mensagem, submensagem = '') {
      this.estado = estado;
      this.mensagem = mensagem;
      this.submensagem = submensagem;
      document.dispatchEvent(new CustomEvent('sor-hud', {
        detail: { jogo: 'muro', estado, mensagem, submensagem, ritmo: estado === 'contagem' },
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
      this.mudarEstado('pausa-auto', 'Não te vejo! Volta para a frente da câmara');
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
      if (!p.confirmada && tj - p.desde >= cfg().CONFIRMAR_MS && tj <= p.chegada + cfg().TOLERANCIA_MS) {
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
          flash('VAI!');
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
            flash('VAI!');
          } else {
            this.mudarEstado('contagem', String(C.BATIDAS_CONTAGEM - 1 - batida));
          }
        }
      }

      if (this.estado === 'jogar') {
        if (agora - this.ultimaPoseT > C.SEM_JOGADOR_MS) this.entrarPausaAuto(agora);
        else this.atualizarParedes(tj, agora);
      }

      // Cenário: a pista e os objetos andam (só com a música a tocar); luzes na batida
      if (aCorrer && this.estado !== 'pausa-auto') {
        const passo = this.velocidade * dt / 1000;
        this.texPista.offset.y = (this.texPista.offset.y + passo / this.periodoPista) % 1;
        for (const o of this.moveis) {
          o.position.z += passo;
          if (o.position.z > 8) o.position.z -= this.cicloMoveis;
        }
      }
      const fase = this.t0 === null ? 1 : ((tj % this.msBatida) + this.msBatida) % this.msBatida / this.msBatida;
      const brilho = aCorrer ? Math.exp(-fase * 5) : 0;
      this.matLuz.color.setRGB(1, 0.86 + 0.14 * brilho, 0.45 + 0.55 * brilho); // amarelo → branco na batida
      const esc = 1 + 0.35 * brilho;
      for (const l of this.lampadas) l.scale.setScalar(0.17 * esc);
      this.matLinha.color.setRGB(0.85 + 0.15 * brilho, 0.85 + 0.1 * brilho, 0.85 - 0.5 * brilho);

      this.animarParticulas(dt);
      this.posicionarCamara();
      this.atualizarCartao();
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
        this.paredes.push({ i, pose, obj, chegada: this.chegadaDe(i), desde: null, confirmada: false, perfeito: false, aAcertar: false, resultado: null, fimAnim: 0 });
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
          else if (faltam < -C.TOLERANCIA_MS) this.resolver(p, false, agora);
          else if (faltam < 0) z = Math.min(z, -0.35); // encosta ao boneco enquanto espera
        }

        if (p.resultado === 'falhou') {
          // Cai para trás (pivô no chão) e desaparece
          const k = Math.min(1, (agora - p.fimAnim) / 550);
          z = -0.35 - k * 0.3;
          p.obj.rotation.x = -k * k * Math.PI / 2;
          opacidadeParede(p.obj, 1 - k);
          p.obj.userData.frente.color.copy(p.obj.userData.cor).lerp(new THREE.Color('#ff3030'), Math.max(0, 1 - k * 2));
          if (k >= 1) this.removerParede(p);
        } else if (p.resultado === 'passou') {
          // Continua a andar e desaparece antes de chegar à câmara
          opacidadeParede(p.obj, SOR.utils.limitar(1 - (z - 0.4) / 1.6, 0, 1));
          if (z > 2.2) this.removerParede(p);
        }
        p.obj.position.z = z;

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
        this.pontos += base + (this.combo - 1) * C.PONTOS.combo;
        if (p.perfeito) this.perfeitas++;
        flash(p.perfeito ? 'PERFEITO!' : 'BOA!');
        this.mostrarMoeda(p.perfeito);
        som(p.perfeito ? 'perfeito' : 'boa');
        som('parede');
      } else {
        p.resultado = 'falhou';
        this.combo = 0;
        this.tremerAte = agora + 300;
        this.explodirTijolos(-0.4);
        flash('UPS!');
        som('falhou');
      }
      this.atualizarPainel();
    },

    removerParede(p) {
      this.grupo.remove(p.obj);
      for (const m of p.obj.userData.materiais) m.dispose();
      this.paredes = this.paredes.filter((x) => x !== p);
    },

    terminar() {
      if (SOR.audio) SOR.audio.pararRitmo();
      const total = this.sequencia.length;
      const r = this.passadas / total;
      const estrelas = r >= 0.9 ? 3 : r >= 0.6 ? 2 : r >= 0.3 ? 1 : 0;
      let recorde = '';
      if (SOR.recordes) {
        const reg = SOR.recordes.registar('muro', `${this.data.dificuldade}-${this.data.modo}`, this.pontos);
        recorde = reg.novo ? ' · NOVO RECORDE! 🏆' : ` · Recorde: ${reg.melhor}`;
      }
      this.mudarEstado('fim',
        `Passaste ${this.passadas} de ${total} paredes ${'★'.repeat(estrelas)}${'☆'.repeat(3 - estrelas)}`,
        `${this.pontos} pontos · ${this.perfeitas} perfeitas · melhor combo ${this.melhorCombo}${recorde}`);
    },

    /* ======================= Câmara e painel ======================= */
    posicionarCamara() {
      const C = cfg();
      const cam = this.camaraEl.object3D;
      cam.position.set(...C.CAMARA_POSICAO);
      if (performance.now() < this.tremerAte) {
        cam.position.x += (Math.random() - 0.5) * 0.12;
        cam.position.y += (Math.random() - 0.5) * 0.12;
      }
      // (o mesmo truque da Rua Maluca: a entidade da câmara olha para −z)
      const alvo = new THREE.Vector3(...C.CAMARA_ALVO);
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(alvo));
    },

    atualizarPainel() {
      const e = this.els;
      if (!e.painel) return;
      const total = this.sequencia ? this.sequencia.length : 0;
      const atual = Math.min(total, this.resolvidas + 1);
      e.paredes.textContent = `${atual}/${total}`;
      e.pontos.textContent = this.pontos || 0;
      e.combo.textContent = this.combo >= 2 ? `COMBO ×${this.combo}` : '';
      // Pose a fazer: a da parede que vem à frente (ou a primeira, antes de começar)
      const alvo = this.alvo();
      const idPose = alvo ? alvo.pose : (this.sequencia && this.sequencia[Math.min(this.resolvidas, total - 1)]);
      if (idPose !== this.iconeAtual) {
        this.iconeAtual = idPose;
        desenharIcone(e.icone, idPose);
        e.nome.textContent = POSES_MURO[idPose] ? POSES_MURO[idPose].nome : '—';
      }
    },

    /** Cor do cartão da pose: amarelo enquanto se confirma, verde quando confirmada. */
    atualizarCartao() {
      if (!this.els.cartao) return;
      const alvo = this.estado === 'jogar' ? this.alvo() : null;
      const estado = !alvo ? '' : alvo.confirmada ? 'confirmada' : alvo.aAcertar ? 'a-acertar' : '';
      if (estado === this.cartaoEstado) return;
      this.cartaoEstado = estado;
      this.els.cartao.classList.toggle('a-acertar', estado === 'a-acertar');
      this.els.cartao.classList.toggle('confirmada', estado === 'confirmada');
    },
  });

  SOR.muro = { POSES_MURO, desenharIcone, formasSilhueta };
})();
