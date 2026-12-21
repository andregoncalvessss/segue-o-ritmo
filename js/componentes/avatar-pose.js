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
 * Eventos que escuta:  'sor-pose' (document) e 'saltar' (no próprio elemento).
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

  // ---- Paleta "gamificada" ----
  const COR = {
    pele: '#ffcf9e', camisola: '#ff5a5f', calcoes: '#2b59c3', sapatilha: '#ffd23f',
    bone: '#2ec4b6', branco: '#ffffff', preto: '#1b1b1b', bochecha: '#ff9aa2',
  };

  // Ossos: [keypoint início, keypoint fim, comprimento, direção de descanso (x,y,z), usaProfundidade]
  const OSSOS = {
    bracoSupEsq: ['left_shoulder', 'left_elbow', P.bracoSup, [-0.25, -1, 0], true],
    anteBracoEsq: ['left_elbow', 'left_wrist', P.anteBraco, [-0.1, -1, 0], true],
    bracoSupDir: ['right_shoulder', 'right_elbow', P.bracoSup, [0.25, -1, 0], true],
    anteBracoDir: ['right_elbow', 'right_wrist', P.anteBraco, [0.1, -1, 0], true],
    coxaEsq: ['left_hip', 'left_knee', P.coxa, [0, -1, 0], true],
    canelaEsq: ['left_knee', 'left_ankle', P.canela, [0, -1, 0], true],
    coxaDir: ['right_hip', 'right_knee', P.coxa, [0, -1, 0], true],
    canelaDir: ['right_knee', 'right_ankle', P.canela, [0, -1, 0], true],
  };

  const CIMA = new THREE.Vector3(0, 1, 0);

  /** Material "toon" (sombreado em degraus, aspeto de desenho animado). */
  function material(cor) {
    return new THREE.MeshToonMaterial({ color: new THREE.Color(cor) });
  }

  AFRAME.registerComponent('avatar-pose', {
    schema: {
      suavizacaoMs: { type: 'number', default: 70 },
      // false: boneco de frente para a câmara (espelho)
      // true: boneco de costas, a caminhar para dentro do ecrã (mini jogos)
      deCostas: { type: 'boolean', default: false },
    },

    /*
     * Chamado pelo A-Frame no início e sempre que um atributo muda.
     * De costas, o boneco roda 180º; para o lado direito do jogador continuar
     * no lado direito do ecrã, deixamos de espelhar o eixo x.
     */
    update() {
      this.sinalX = this.data.deCostas ? 1 : -1;
      this.raiz.rotation.y = this.data.deCostas ? Math.PI : 0;
    },

    init() {
      this.raiz = new THREE.Group();
      this.el.object3D.add(this.raiz);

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
      this.ultimaPoseT = -Infinity;
      this.inicioSalto = -Infinity;

      this.construirMalhas();

      this.aoReceberPose = (e) => this.receberPose(e.detail);
      document.addEventListener('sor-pose', this.aoReceberPose);
      this.el.addEventListener('saltar', () => { this.inicioSalto = performance.now(); });
    },

    remove() {
      document.removeEventListener('sor-pose', this.aoReceberPose);
      this.el.object3D.remove(this.raiz);
    },

    /* ------------------------------------------------------------------ */
    /*  Construção do boneco (feito uma vez)                                */
    /* ------------------------------------------------------------------ */
    construirMalhas() {
      const m = (geo, cor) => {
        const malha = new THREE.Mesh(geo, material(cor));
        this.raiz.add(malha);
        return malha;
      };
      // Cilindro de altura 1 — esticado ao comprimento do osso em cada frame
      const cil = (r) => new THREE.CylinderGeometry(r, r, 1, 14);
      const esf = (r) => new THREE.SphereGeometry(r, 20, 14);

      this.malhas = {
        bracoSupEsq: m(cil(P.raioBraco), COR.camisola),
        bracoSupDir: m(cil(P.raioBraco), COR.camisola),
        anteBracoEsq: m(cil(P.raioBraco * 0.9), COR.pele),
        anteBracoDir: m(cil(P.raioBraco * 0.9), COR.pele),
        coxaEsq: m(cil(P.raioPerna), COR.calcoes),
        coxaDir: m(cil(P.raioPerna), COR.calcoes),
        canelaEsq: m(cil(P.raioPerna * 0.85), COR.pele),
        canelaDir: m(cil(P.raioPerna * 0.85), COR.pele),
      };
      // Articulações (esferas tapam as "costuras" entre cilindros)
      this.juntas = {
        ombroEsq: m(esf(P.raioBraco * 1.35), COR.camisola),
        ombroDir: m(esf(P.raioBraco * 1.35), COR.camisola),
        cotoveloEsq: m(esf(P.raioBraco), COR.pele),
        cotoveloDir: m(esf(P.raioBraco), COR.pele),
        maoEsq: m(esf(P.raioBraco * 1.5), COR.pele),
        maoDir: m(esf(P.raioBraco * 1.5), COR.pele),
        joelhoEsq: m(esf(P.raioPerna * 0.95), COR.pele),
        joelhoDir: m(esf(P.raioPerna * 0.95), COR.pele),
      };
      // Pés: esferas achatadas e alongadas (sapatilhas)
      this.pes = {
        esq: m(esf(1), COR.sapatilha),
        dir: m(esf(1), COR.sapatilha),
      };
      this.pes.esq.scale.set(0.085, 0.06, 0.14);
      this.pes.dir.scale.set(0.085, 0.06, 0.14);

      // Tronco (elipsoide) e bacia (calções)
      this.tronco = m(esf(1), COR.camisola);
      this.bacia = m(esf(1), COR.calcoes);

      // Cabeça: grupo com cara, olhos, bochechas, sorriso e boné
      this.cabeca = new THREE.Group();
      this.raiz.add(this.cabeca);
      const R = P.raioCabeca;
      const parte = (geo, cor, x, y, z) => {
        const malha = new THREE.Mesh(geo, material(cor));
        malha.position.set(x, y, z);
        this.cabeca.add(malha);
        return malha;
      };
      parte(esf(R), COR.pele, 0, 0, 0);
      for (const lado of [-1, 1]) {
        parte(esf(R * 0.2), COR.branco, lado * R * 0.36, R * 0.08, R * 0.86);
        parte(esf(R * 0.11), COR.preto, lado * R * 0.36, R * 0.08, R * 1.02);
        const boch = parte(esf(R * 0.13), COR.bochecha, lado * R * 0.6, -R * 0.22, R * 0.74);
        boch.scale.set(1, 0.6, 0.4);
      }
      const sorriso = parte(new THREE.TorusGeometry(R * 0.22, R * 0.035, 8, 20, Math.PI), COR.preto, 0, -R * 0.25, R * 0.93);
      sorriso.rotation.z = Math.PI; // arco virado para baixo = sorriso
      // Boné: meia esfera + pala
      parte(new THREE.SphereGeometry(R * 1.04, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), COR.bone, 0, R * 0.12, 0);
      const pala = parte(new THREE.CylinderGeometry(R * 0.75, R * 0.75, R * 0.07, 24, 1, false, -Math.PI / 2, Math.PI), COR.bone, 0, R * 0.14, R * 0.35);
      pala.scale.set(1, 1, 1.1);

      // As 11 peças da cabeça mexem-se juntas: uma só malha (fundir.js)
      SOR.fundir(this.cabeca, { volume: false });
      this.cabeca.children.forEach((o) => { o.castShadow = o.receiveShadow = false; });

      // Sombra "falsa" no chão (círculo escuro transparente): barata e legível
      const sombra = new THREE.Mesh(
        new THREE.CircleGeometry(0.38, 32),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
      );
      sombra.name = 'sombra-falsa'; // escondida quando há sombras reais (Rua Maluca)
      sombra.rotation.x = -Math.PI / 2;
      sombra.position.y = 0.005;
      this.el.object3D.add(sombra);
    },

    /* ------------------------------------------------------------------ */
    /*  Receção de poses: converte keypoints 2D em direções 3D alvo         */
    /* ------------------------------------------------------------------ */
    receberPose({ pose, t }) {
      if (!pose) return;
      const min = SOR.config.CONFIANCA_MIN;
      const ok = (k) => k && k.confidence >= min;
      const oE = pose.left_shoulder, oD = pose.right_shoulder;
      if (!ok(oE) || !ok(oD)) return; // sem ombros não há referência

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
      for (const [nome, [kA, kB, comp, descanso, comProf]] of Object.entries(OSSOS)) {
        const a = pose[kA], b = pose[kB];
        if (!ok(a) || !ok(b)) {
          this.alvo[nome].set(...descanso).normalize(); // em falta → descanso
          continue;
        }
        const v = vetor(a, b);
        const l = v.length();
        if (comProf && l < comp) v.z = Math.sqrt(comp * comp - l * l); // vem para a frente
        this.alvo[nome].copy(v).normalize();
      }
      this.ultimaPoseT = t;
    },

    /* ------------------------------------------------------------------ */
    /*  Animação: a cada frame suaviza e reposiciona as malhas              */
    /* ------------------------------------------------------------------ */
    tick(tempo, dt) {
      if (!dt) return;
      const agora = performance.now();
      const semJogador = agora - this.ultimaPoseT > 600;

      // Sem jogador: volta à pose de descanso com uma "respiração" ligeira
      if (semJogador) {
        for (const [nome, osso] of Object.entries(OSSOS)) this.alvo[nome].set(...osso[3]).normalize();
        this.alvo.espinha.set(Math.sin(tempo / 700) * 0.05, 1, 0).normalize();
        this.alvo.cabeca.set(Math.sin(tempo / 900) * 0.12, 1, 0).normalize();
        this.alvo.linhaOmbros.set(1, 0, 0);
        this.alvo.linhaAncas.set(1, 0, 0);
      }

      const k = SOR.utils.fatorSuavizacao(dt, this.data.suavizacaoMs);
      for (const nome of Object.keys(this.dir)) this.dir[nome].lerp(this.alvo[nome], k).normalize();

      // Salto (animação de 320 ms disparada pelo evento 'saltar')
      const pSalto = (agora - this.inicioSalto) / 320;
      const salto = pSalto >= 0 && pSalto < 1 ? Math.sin(Math.PI * pSalto) * 0.25 : 0;

      // ---- Cadeia cinemática: anca → ombros → braços; anca → pernas ----
      const d = this.dir;
      const ancaC = new THREE.Vector3(0, ALTURA_ANCA + salto, 0);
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
      this.tronco.scale.set(P.ombros * 0.55, P.tronco * 0.62, 0.17);
      this.bacia.position.copy(ancaC);
      this.bacia.scale.set(P.ancas * 0.75, 0.13, 0.16);

      // Cabeça: em cima do pescoço, inclina com a direção ombros→nariz
      this.cabeca.position.copy(ombroC).addScaledVector(d.cabeca, P.pescoco + P.raioCabeca);
      this.cabeca.quaternion.setFromUnitVectors(CIMA, d.cabeca);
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
