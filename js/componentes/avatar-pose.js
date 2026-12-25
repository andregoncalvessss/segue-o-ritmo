/*
 * avatar-pose.js — Componente A-Frame: boneco 3D estilo "brinquedo" que imita
 * o jogador em tempo real, a partir dos keypoints 2D do MoveNet.
 *
 * Uso em HTML:  <a-entity avatar-pose position="0 0 0"></a-entity>
 *
 * Como funciona (decisões principais):
 *  1) Comprimentos FIXOS dos ossos. Da câmara só usamos a DIREÇÃO de cada osso
 *     (ex.: ombro→cotovelo). Assim o boneco mantém sempre as proporções, mesmo
 *     com keypoints a tremer ou o jogador mais perto/longe da câmara.
 *  2) Profundidade estimada. Um joelho levantado para a frente aparece CURTO
 *     na imagem 2D. Comparamos o comprimento visto com o comprimento real
 *     esperado e o que "falta" vira profundidade (z, em direção à câmara):
 *     z = sqrt(L² − l²). Assim o joelho do boneco vem mesmo para a frente.
 *  3) Espelho. O boneco comporta-se como um espelho: o jogador levanta a mão
 *     direita e o boneco levanta a mão do lado direito do ecrã.
 *  4) Suavização exponencial em ms (independente do frame rate) para tirar o
 *     tremor sem atrasar a resposta. Keypoints em falta → pose de descanso.
 *
 * O aspeto vem da personagem escolhida (personagens.js). As animações (saltar, ser
 * atropelado, afogar-se, queimar-se, festejar…) estão em avatar-animacoes.js: por cima da
 * pose do jogador, mexem o corpo todo e, quando é preciso, também os braços e as pernas.
 *
 *   avatar.acao('atropelar', { dir: 1 })   começa uma animação
 *   avatar.acao(null)                      volta logo ao normal
 *
 * Com personagem: 'gato' é um figurante: veste-se dessa personagem, não imita ninguém e só faz
 * as animações que lhe pedirem (ex.: os que dançam no ecrã inicial).
 *
 * Eventos que escuta:  'sor-pose' e 'sor-personagem' (document); 'saltar' (no próprio elemento).
 */
(function () {
  const THREE = AFRAME.THREE;

  // ---- Proporções do boneco (metros) — estilo "chibi": cabeça grande ----
  const P = {
    tronco: 0.5, ombros: 0.42, ancas: 0.26,
    bracoSup: 0.28, anteBraco: 0.26,
    coxa: 0.38, canela: 0.38, alturaPe: 0.07,
    pescoco: 0.1, raioCabeca: 0.27,
    raioBraco: 0.055, raioPerna: 0.07,
  };
  const ALTURA_ANCA = P.coxa + P.canela + P.alturaPe;

  // Ossos: [keypoint início, keypoint fim, comprimento, direção de descanso (x,y,z), para onde vai quando parece
  // mais curto na imagem: 1 = para a frente (braços e joelhos), −1 = para trás (pés)]
  const OSSOS = {
    bracoSupEsq: ['left_shoulder', 'left_elbow', P.bracoSup, [-0.25, -1, 0], 1],
    anteBracoEsq: ['left_elbow', 'left_wrist', P.anteBraco, [-0.1, -1, 0], 1],
    bracoSupDir: ['right_shoulder', 'right_elbow', P.bracoSup, [0.25, -1, 0], 1],
    anteBracoDir: ['right_elbow', 'right_wrist', P.anteBraco, [0.1, -1, 0], 1],
    coxaEsq: ['left_hip', 'left_knee', P.coxa, [0, -1, 0], 1],
    canelaEsq: ['left_knee', 'left_ankle', P.canela, [0, -1, 0], -1],
    coxaDir: ['right_hip', 'right_knee', P.coxa, [0, -1, 0], 1],
    canelaDir: ['right_knee', 'right_ankle', P.canela, [0, -1, 0], -1],
  };
  const FOLGA = 0.92; // um osso que se vê 92% ou mais conta como inteiro (a deteção treme sempre um pouco)

  const CIMA = new THREE.Vector3(0, 1, 0);
  const CIRCULO = new THREE.CircleGeometry(0.38, 32); // sombra no chão
  const PIVO = 0.8; // altura (m) em torno da qual o corpo roda nas animações

  /** Material "toon" (sombreado em degraus, aspeto de desenho animado). */
  function material() {
    return new THREE.MeshToonMaterial();
  }

  AFRAME.registerComponent('avatar-pose', {
    schema: {
      suavizacaoMs: { type: 'number', default: 70 },
      // false: boneco de frente para a câmara (espelho)
      // true: boneco de costas, a caminhar para dentro do ecrã (mini jogos)
      deCostas: { type: 'boolean', default: false },
      personagem: { type: 'string', default: '' }, // vazio = a do jogador, que ele escolheu
      pessoa: { type: 'number', default: 0 }, // 2 = um figurante que imita o segundo jogador (bombeiros.js)
      soltas: { type: 'number', default: 1 }, // tamanho das asas, da capa… (no Muro Maluco mais pequenas, para se ver a pose)
    },

    /*
     * Chamado pelo A-Frame no início e sempre que um atributo muda.
     * De costas, o boneco roda 180º; para o lado direito do jogador continuar
     * no lado direito do ecrã, deixamos de espelhar o eixo x.
     */
    update() {
      this.sinalX = this.data.deCostas ? 1 : -1;
      this.raiz.rotation.y = this.data.deCostas ? Math.PI : 0;
      this.ajustarSoltas();
    },

    ajustarSoltas() {
      this.costas.traverse((o) => { if (o.userData.mover) o.scale.setScalar(this.data.soltas); });
    },

    init() {
      // base (posição e esticar/achatar, a partir dos pés) → giro (rodar) → raiz (o boneco)
      this.base = new THREE.Group();
      this.giro = new THREE.Group();
      this.raiz = new THREE.Group();
      this.giro.position.y = PIVO;
      this.raiz.position.y = -PIVO;
      this.el.object3D.add(this.base);
      this.base.add(this.giro);
      this.giro.add(this.raiz);

      // Direções suavizadas (vetores unitários) e respetivos alvos
      this.dir = {};
      this.alvo = {};
      for (const [nome, osso] of Object.entries(OSSOS)) {
        this.dir[nome] = new THREE.Vector3(...osso[3]).normalize();
        this.alvo[nome] = this.dir[nome].clone();
      }
      for (const nome of ['espinha', 'cabeca']) {
        this.dir[nome] = new THREE.Vector3(0, 1, 0);
        this.alvo[nome] = new THREE.Vector3(0, 1, 0);
      }
      for (const nome of ['linhaOmbros', 'linhaAncas']) {
        this.dir[nome] = new THREE.Vector3(1, 0, 0);
        this.alvo[nome] = new THREE.Vector3(1, 0, 0);
      }

      this.troncoPx = null;        // tamanho do tronco na imagem (suavizado)
      this.medidas = {};           // tamanho dos ossos de quem joga (medir)
      this.ultimaPoseT = -Infinity;
      this.inicioSalto = -Infinity;
      this.pernaDaFrente = 1;      // só com o telemóvel: as pernas alternam a cada salto
      this.inclinar = { x: 0, z: 0 };
      this.desce = 0;              // m que o corpo desce com as pernas dobradas
      this.agito = 0;              // 0 parado … 1 a saltar: capas e asas mexem-se mais
      this.posAntes = null;
      this.congelado = false;      // pausa: a animação espera

      this.construirMalhas();
      this.efeitos = SOR.animacoes.criarEfeitos(this);
      const figurante = this.data.personagem;
      if (figurante) this.vestir(SOR.personagens.LISTA.find((p) => p.id === figurante));
      else this.vestir(SOR.personagens.atual, SOR.acessorios.usados);
      this.aoMudarPersonagem = () => this.vestir(SOR.personagens.atual, SOR.acessorios.usados);
      this.aoReceberPose = (e) => this.receberPose(e.detail);
      if (!figurante) {
        document.addEventListener('sor-personagem', this.aoMudarPersonagem);
        document.addEventListener('sor-acessorios', this.aoMudarPersonagem);
        document.addEventListener('sor-pose', this.aoReceberPose);
      }
      this.aoReceberDois = (e) => this.receberPose({ pose: e.detail.pessoas[1], t: e.detail.t });
      if (this.data.pessoa === 2) document.addEventListener('sor-dupla', this.aoReceberDois);
      this.el.addEventListener('saltar', () => {
        this.inicioSalto = performance.now();
        this.pernaDaFrente *= -1;
      });
    },

    remove() {
      document.removeEventListener('sor-pose', this.aoReceberPose);
      document.removeEventListener('sor-dupla', this.aoReceberDois);
      document.removeEventListener('sor-personagem', this.aoMudarPersonagem);
      document.removeEventListener('sor-acessorios', this.aoMudarPersonagem);
      this.el.object3D.remove(this.base, this.sombra);
      for (const g of [this.cabeca, this.costas]) SOR.libertar(g);
      for (const { malha } of this.pecas) { malha.geometry.dispose(); malha.material.dispose(); }
      this.sombra.material.dispose();
      this.matFundido.dispose();
    },

    /* ------------------------------------------------------------------ */
    /*  Construção do boneco (feito uma vez)                                */
    /* ------------------------------------------------------------------ */
    construirMalhas() {
      this.pecas = []; // { malha, papel }: o papel diz que cor da personagem leva
      const m = (geo, papel) => {
        const malha = new THREE.Mesh(geo, material());
        this.raiz.add(malha);
        this.pecas.push({ malha, papel });
        return malha;
      };
      // Cilindro de altura 1 — esticado ao comprimento do osso em cada frame
      const cil = (r) => new THREE.CylinderGeometry(r, r, 1, 14);
      const esf = (r) => new THREE.SphereGeometry(r, 20, 14);

      this.malhas = {
        bracoSupEsq: m(cil(P.raioBraco), 'manga'),
        bracoSupDir: m(cil(P.raioBraco), 'manga'),
        anteBracoEsq: m(cil(P.raioBraco * 0.9), 'braco'),
        anteBracoDir: m(cil(P.raioBraco * 0.9), 'braco'),
        coxaEsq: m(cil(P.raioPerna), 'calcas'),
        coxaDir: m(cil(P.raioPerna), 'calcas'),
        canelaEsq: m(cil(P.raioPerna * 0.85), 'perna'),
        canelaDir: m(cil(P.raioPerna * 0.85), 'perna'),
      };
      // Articulações (esferas tapam as "costuras" entre cilindros)
      this.juntas = {
        ombroEsq: m(esf(P.raioBraco * 1.35), 'manga'),
        ombroDir: m(esf(P.raioBraco * 1.35), 'manga'),
        cotoveloEsq: m(esf(P.raioBraco), 'braco'),
        cotoveloDir: m(esf(P.raioBraco), 'braco'),
        maoEsq: m(esf(P.raioBraco * 1.5), 'mao'),
        maoDir: m(esf(P.raioBraco * 1.5), 'mao'),
        joelhoEsq: m(esf(P.raioPerna * 0.95), 'perna'),
        joelhoDir: m(esf(P.raioPerna * 0.95), 'perna'),
      };
      // Pés: esferas achatadas e alongadas (sapatilhas)
      this.pes = { esq: m(esf(1), 'sapato'), dir: m(esf(1), 'sapato') };
      this.pes.esq.scale.set(0.085, 0.06, 0.14);
      this.pes.dir.scale.set(0.085, 0.06, 0.14);

      // Tronco (elipsoide) e bacia
      this.tronco = m(esf(1), 'camisola');
      this.bacia = m(esf(1), 'calcas');

      // A cabeça e os adereços do corpo são os da personagem (vestir)
      this.cabeca = new THREE.Group();
      this.costas = new THREE.Group();
      this.raiz.add(this.cabeca, this.costas);

      // Sombra "falsa" no chão (círculo escuro transparente): barata e legível
      const sombra = new THREE.Mesh(
        CIRCULO,
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
      );
      sombra.name = 'sombra-falsa'; // escondida quando há sombras reais (Rua Maluca)
      sombra.rotation.x = -Math.PI / 2;
      sombra.position.y = 0.005;
      this.el.object3D.add(sombra);
      this.sombra = sombra;
    },

    /** Põe a roupa, a cabeça e os adereços de uma personagem (personagens.js) e os acessórios que ela usa. */
    vestir(p, usa = null) {
      this.personagem = p;
      for (const { malha, papel } of this.pecas) malha.material.color.set(p.cores[papel]);
      for (const g of [this.cabeca, this.costas]) { SOR.libertar(g); g.clear(); }
      this.cabeca.add(...SOR.personagens.cabeca(p, P.raioCabeca, usa).children);
      const ad = SOR.personagens.adereco(p, usa);
      if (ad) this.costas.add(...ad.children);
      this.mexem = []; // partes dos acessórios com movimento próprio
      for (const g of [this.cabeca, this.costas]) g.traverse((o) => { if (o.userData.mover) this.mexem.push(o); });
      // Material só deste boneco: queimar-se ou congelar muda-lhe a cor, e o material das
      // malhas fundidas é partilhado com o cenário
      this.matFundido = this.matFundido || new THREE.MeshToonMaterial({ vertexColors: true });
      const comSombra = !!SOR.sombrasReais;
      this.raiz.traverse((o) => {
        if (!o.isMesh) return;
        if (o.material.isMeshToonMaterial && o.material.vertexColors) o.material = this.matFundido;
        o.castShadow = comSombra;
        o.receiveShadow = false;
      });
      this.efeitos.vestir(p, P.raioCabeca, usa && usa.oculos ? 0.2 : 0);
      this.ajustarSoltas();
    },

    /** Começa uma animação (avatar-animacoes.js); null = nenhuma. */
    acao(nome, opcoes = {}) {
      this.animacao = nome ? { nome, t: 0, op: opcoes, def: SOR.animacoes.LISTA[nome] } : null;
    },
    emAcao() { return this.animacao ? this.animacao.nome : null; },

    /* ------------------------------------------------------------------ */
    /*  Receção de poses: converte keypoints 2D em direções 3D alvo         */
    /* ------------------------------------------------------------------ */
    receberPose({ pose, t }) {
      if (!pose) return;
      const min = SOR.config.CONFIANCA_MIN;
      const ok = (k) => k && k.confidence >= min;
      const oE = pose.left_shoulder, oD = pose.right_shoulder;
      if (!ok(oE) || !ok(oD)) return; // sem ombros não há referência
      if (t - this.ultimaPoseT > 3000) this.medidas = {}; // pode ser outra pessoa

      // Pontos médios (em píxeis da imagem)
      const meio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      const mOmbros = meio(oE, oD);
      const temAncas = ok(pose.left_hip) && ok(pose.right_hip);
      const mAncas = temAncas ? meio(pose.left_hip, pose.right_hip) : null;

      // Escala: tamanho do tronco em píxeis (suavizado, porque salta muito)
      const troncoAgora = temAncas
        ? Math.hypot(mOmbros.x - mAncas.x, mOmbros.y - mAncas.y)
        : Math.abs(oE.x - oD.x) * 1.5;
      this.troncoPx = this.troncoPx === null ? troncoAgora : SOR.utils.lerp(this.troncoPx, troncoAgora, 0.2);
      const pxParaM = P.tronco / this.troncoPx;

      // Vetor 2D em metros, com y para cima (−y). De frente: x espelhado (sinalX = −1)
      const sx = this.sinalX;
      const vetor = (a, b) => new THREE.Vector3(sx * (b.x - a.x) * pxParaM, -(b.y - a.y) * pxParaM, 0);

      // Linhas de ombros/ancas e espinha: só direção 2D
      this.alvo.linhaOmbros.copy(vetor(oE, oD)).normalize();
      if (temAncas) {
        this.alvo.linhaAncas.copy(vetor(pose.left_hip, pose.right_hip)).normalize();
        this.alvo.espinha.copy(vetor(mAncas, mOmbros)).normalize();
      }
      if (ok(pose.nose)) this.alvo.cabeca.copy(vetor(mOmbros, pose.nose)).normalize();

      // Membros: direção 2D + profundidade estimada pelo encurtamento
      for (const [nome, [kA, kB, comp, descanso, lado]] of Object.entries(OSSOS)) {
        const a = pose[kA], b = pose[kB];
        if (!ok(a) || !ok(b)) {
          this.alvo[nome].set(...descanso).normalize(); // em falta → descanso
          continue;
        }
        const v = vetor(a, b), l = v.length() / comp;
        const visto = Math.min(1, l / (FOLGA * this.medir(nome, l))); // parte do osso que se vê; o resto é profundidade
        this.alvo[nome].copy(v.normalize().multiplyScalar(visto)).setZ(lado * Math.sqrt(1 - visto * visto)).normalize();
      }
      this.ultimaPoseT = t;
    },

    /** Aprende o tamanho dos ossos de quem joga (1 = como os do boneco), pelos que se veem inteiros: assim,
     *  uma criança ou alguém visto de cima não aparece com os braços e as pernas dobrados para a frente. */
    medir(nome, l) {
      const chave = nome.slice(0, -3); // (o esquerdo e o direito medem o mesmo)
      const m = this.medidas[chave] || (this.medidas[chave] = { v: l, n: 0 });
      m.n++;
      if (l < 1.5) m.v += (l - m.v) * (l > m.v ? 0.12 : m.n < 60 ? 0.08 : 0.003); // sobe depressa, desce devagar
      return SOR.utils.limitar(m.v, 0.6, 1.4);
    },

    /* ------------------------------------------------------------------ */
    /*  Animação: a cada frame suaviza e reposiciona as malhas              */
    /* ------------------------------------------------------------------ */
    tick(tempo, dt) {
      if (!dt) return;
      const agora = performance.now();
      const semJogador = agora - this.ultimaPoseT > 600;
      if (this.congelado) return;

      // Sem jogador: volta à pose de descanso com uma "respiração" ligeira
      if (semJogador) {
        for (const [nome, osso] of Object.entries(OSSOS)) this.alvo[nome].set(...osso[3]).normalize();
        this.alvo.espinha.set(Math.sin(tempo / 700) * 0.05, 1, 0).normalize();
        this.alvo.cabeca.set(Math.sin(tempo / 900) * 0.12, 1, 0).normalize();
        this.alvo.linhaOmbros.set(1, 0, 0);
        this.alvo.linhaAncas.set(1, 0, 0);
      }

      // Salto (evento 'saltar'): 320 ms no ar e 120 ms a amortecer a queda
      const pSalto = (agora - this.inicioSalto) / 320;
      const noAr = pSalto >= 0 && pSalto < 1;
      const salto = noAr ? Math.sin(Math.PI * pSalto) * 0.25 : 0;

      // Animação: diz onde fica o corpo e, se for preciso, para onde apontam os membros
      const q = SOR.animacoes.quadro(this, dt);
      if (semJogador && noAr && !q.membros) SOR.animacoes.passada(this.alvo, this.pernaDaFrente);

      const k = SOR.utils.fatorSuavizacao(dt, q.membros || q.passada ? 45 : this.data.suavizacaoMs);
      for (const nome of Object.keys(this.dir)) this.dir[nome].lerp(this.alvo[nome], k).normalize();

      // ---- Cadeia cinemática: anca → ombros → braços; anca → pernas ----
      const d = this.dir;
      const ancaC = new THREE.Vector3(0, ALTURA_ANCA, 0);
      const ombroC = ancaC.clone().addScaledVector(d.espinha, P.tronco);
      const ancaE = ancaC.clone().addScaledVector(d.linhaAncas, -P.ancas / 2);
      const ancaD = ancaC.clone().addScaledVector(d.linhaAncas, P.ancas / 2);
      const ombroE = ombroC.clone().addScaledVector(d.linhaOmbros, -P.ombros / 2);
      const ombroD = ombroC.clone().addScaledVector(d.linhaOmbros, P.ombros / 2);

      const cotoveloE = ombroE.clone().addScaledVector(d.bracoSupEsq, P.bracoSup);
      const maoE = cotoveloE.clone().addScaledVector(d.anteBracoEsq, P.anteBraco);
      const cotoveloD = ombroD.clone().addScaledVector(d.bracoSupDir, P.bracoSup);
      const maoD = cotoveloD.clone().addScaledVector(d.anteBracoDir, P.anteBraco);
      const joelhoE = ancaE.clone().addScaledVector(d.coxaEsq, P.coxa);
      const peE = joelhoE.clone().addScaledVector(d.canelaEsq, P.canela);
      const joelhoD = ancaD.clone().addScaledVector(d.coxaDir, P.coxa);
      const peD = joelhoD.clone().addScaledVector(d.canelaDir, P.canela);

      // Quem dobra as pernas desce: o pé mais baixo fica sempre no chão (nas animações e nos saltos, não)
      const noChao = q.membros || q.passada || noAr ? 0 : Math.min(0.4, Math.max(0, Math.min(peE.y, peD.y) - P.alturaPe));
      this.desce += (noChao - this.desce) * SOR.utils.fatorSuavizacao(dt, 110);

      // Ossos (cilindros entre dois pontos)
      this.colocarOsso(this.malhas.bracoSupEsq, ombroE, cotoveloE);
      this.colocarOsso(this.malhas.anteBracoEsq, cotoveloE, maoE);
      this.colocarOsso(this.malhas.bracoSupDir, ombroD, cotoveloD);
      this.colocarOsso(this.malhas.anteBracoDir, cotoveloD, maoD);
      this.colocarOsso(this.malhas.coxaEsq, ancaE, joelhoE);
      this.colocarOsso(this.malhas.canelaEsq, joelhoE, peE);
      this.colocarOsso(this.malhas.coxaDir, ancaD, joelhoD);
      this.colocarOsso(this.malhas.canelaDir, joelhoD, peD);

      // Articulações
      const j = this.juntas;
      j.ombroEsq.position.copy(ombroE); j.ombroDir.position.copy(ombroD);
      j.cotoveloEsq.position.copy(cotoveloE); j.cotoveloDir.position.copy(cotoveloD);
      j.maoEsq.position.copy(maoE); j.maoDir.position.copy(maoD);
      j.joelhoEsq.position.copy(joelhoE); j.joelhoDir.position.copy(joelhoD);
      this.pes.esq.position.copy(peE).add(new THREE.Vector3(0, -0.01, 0.05));
      this.pes.dir.position.copy(peD).add(new THREE.Vector3(0, -0.01, 0.05));

      // Tronco: elipsoide entre ancas e ombros, inclinado com a espinha
      this.tronco.position.copy(ancaC).lerp(ombroC, 0.55);
      this.tronco.quaternion.setFromUnitVectors(CIMA, d.espinha);
      const [gordo, fundo] = this.personagem.corpo || [1, 1];
      this.tronco.scale.set(P.ombros * 0.55 * gordo, P.tronco * 0.62, 0.17 * fundo);
      this.bacia.position.copy(ancaC);
      this.bacia.scale.set(P.ancas * 0.75 * gordo, 0.13, 0.16 * fundo);
      this.costas.position.copy(ancaC);
      this.costas.quaternion.copy(this.tronco.quaternion);

      // Cabeça: em cima do pescoço, inclina com a direção ombros→nariz
      this.cabeca.position.copy(ombroC).addScaledVector(d.cabeca, P.pescoco + P.raioCabeca);
      this.cabeca.quaternion.setFromUnitVectors(CIMA, d.cabeca);

      this.moverCorpo(q, dt, salto, pSalto);
    },

    /** Junta tudo o que mexe o corpo inteiro: animação, salto e inclinação ao deslocar-se. */
    moverCorpo(q, dt, salto, pSalto) {
      // Inclina-se para onde vai (a velocidade tira-se da posição que o jogo dá ao boneco)
      const pos = this.el.object3D.position, s = dt / 1000;
      const v = this.posAntes ? { x: (pos.x - this.posAntes.x) / s, z: (pos.z - this.posAntes.z) / s } : { x: 0, z: 0 };
      this.posAntes = { x: pos.x, z: pos.z };
      const saltouLonge = Math.hypot(v.x, v.z) > 40; // mudou de sítio de repente: não conta
      const kI = SOR.utils.fatorSuavizacao(dt, 60), L = SOR.utils.limitar;
      this.inclinar.x += ((saltouLonge ? 0 : L(v.z * 0.03, -0.28, 0.28)) - this.inclinar.x) * kI;
      this.inclinar.z += ((saltouLonge ? 0 : L(-v.x * 0.06, -0.35, 0.35)) - this.inclinar.z) * kI;

      // Estica no ar e achata ao cair
      let estica = 0;
      if (pSalto >= 0 && pSalto < 1) estica = Math.sin(Math.PI * pSalto) * 0.07;
      else if (pSalto >= 1 && pSalto < 1.4) estica = -Math.sin(Math.PI * (pSalto - 1) / 0.4) * 0.13;

      this.base.position.set(q.x, q.y + salto - this.desce, q.z);
      this.base.scale.set(q.sx * (1 - estica * 0.6), q.sy * (1 + estica), q.sz * (1 - estica * 0.6));
      this.giro.rotation.set(q.rx + this.inclinar.x, q.ry, q.rz + this.inclinar.z);
      this.sombra.material.opacity = 0.22 * q.sombra;
      const mexer = Math.min(1, salto / 0.25 + (saltouLonge ? 0 : Math.hypot(v.x, v.z) * 0.12) + (q.y > 0.05 ? 0.6 : 0));
      this.agito += (mexer - this.agito) * SOR.utils.fatorSuavizacao(dt, 90);
      for (const o of this.mexem) o.userData.mover(o, performance.now() / 1000, this.agito);
      this.efeitos.atualizar(q, dt);
    },

    /** Coloca um cilindro de altura 1 entre os pontos a e b. */
    colocarOsso(malha, a, b) {
      const v = new THREE.Vector3().subVectors(b, a);
      const comp = v.length();
      malha.position.copy(a).addScaledVector(v, 0.5);
      malha.quaternion.setFromUnitVectors(CIMA, v.divideScalar(comp || 1));
      malha.scale.set(1, comp, 1);
    },
  });
})();
