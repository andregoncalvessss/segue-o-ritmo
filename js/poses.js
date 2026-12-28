/*
 * poses.js — Reconhecimento de poses a partir dos keypoints do MoveNet.
 *
 * Baseado na função verificarPose() da v1 (p5.js), com duas alterações:
 *  1) A análise dos keypoints (braço no ar? joelho levantado?) é feita UMA vez
 *     por deteção em analisarPose(); verificarPose() só lê esse resultado.
 *     Assim podemos testar várias poses por frame sem repetir contas.
 *  2) Braços e pernas são avaliados de forma independente: as poses de joelho
 *     funcionam mesmo que os pulsos não estejam visíveis, e vice-versa.
 *
 * Convenção: "Esq"/"Dir" referem-se ao lado do CORPO do jogador (como no
 * MoveNet: left_wrist = pulso esquerdo da pessoa), não ao lado do ecrã.
 * Coordenadas em píxeis da imagem da câmara; y cresce para BAIXO.
 */
SOR.poses = (function () {
  const cfg = SOR.config;

  /** Um keypoint é utilizável se existir e tiver confiança suficiente. */
  function ok(k) {
    return !!k && k.confidence >= cfg.CONFIANCA_MIN;
  }

  /**
   * Um par de joelhos ou de pés: a perna que está no chão vê-se bem, mas a que está levantada para
   * a câmara mal se vê. Basta uma bem vista e a outra adivinhada (com as duas fora da imagem,
   * nenhuma se vê bem e o par não conta).
   */
  function par(a, b) {
    return !!a && !!b && Math.max(a.confidence, b.confidence) >= 2 * cfg.CONFIANCA_MIN &&
      Math.min(a.confidence, b.confidence) >= cfg.CONFIANCA_MIN / 2;
  }

  /** Régua do corpo (ombros → ancas, em px): torna tudo independente da distância à câmara (v1). */
  function medirTronco(pose) {
    const { left_shoulder: ombroEsq, right_shoulder: ombroDir, left_hip: ancaEsq } = pose;
    return ok(ancaEsq) ? Math.abs(ombroEsq.y - ancaEsq.y) : Math.abs(ombroEsq.x - ombroDir.x) * 1.5;
  }

  /**
   * Quanto é que uma perna está mais alta do que a outra: acima de 1, a esquerda está no ar; abaixo
   * de −1, a direita; null se não se veem as pernas.
   * Visto de frente, um joelho levantado aponta para a câmara e o modelo engana-se na altura dele; o
   * pé também sobe e vê-se melhor, por isso conta metade. Sem ver os pés, ficam só os joelhos.
   */
  function subidaPernas(pose) {
    const { left_knee: joelhoEsq, right_knee: joelhoDir, left_ankle: peEsq, right_ankle: peDir } = pose;
    if (!par(joelhoEsq, joelhoDir)) return null;
    const pes = par(peEsq, peDir);
    const subida = joelhoDir.y - joelhoEsq.y + (pes ? 0.5 * (peDir.y - peEsq.y) : 0);
    return subida / (medirTronco(pose) * cfg.MARGEM_JOELHO * (pes ? 1 : 0.75) || 1);
  }

  /**
   * Que perna está no ar? noAr: 1 a esquerda, −1 a direita, 0 nenhuma. `antes` é o resultado da imagem
   * anterior: vista de frente, a altura de um joelho levantado oscila (e às vezes quase não se vê), e
   * segurá-lo em cima chegava a contar dois passos. Por isso, uma perna levantada só pousa quando:
   *   - desce para um terço da altura a que chegou (pico);
   *   - e os joelhos e os pés se veem outra vez como no chão: basta um com menos de metade da confiança
   *     que costuma ter para haver dúvidas. Ao fim de 25 imagens com dúvidas (uns 0,8 s) conta como
   *     pousada na mesma, para o jogo nunca ficar preso.
   * Se a outra perna aparecer ainda mais alta, é porque a primeira leitura estava errada: passa a ser ela.
   */
  function verPernas(pose, antes) {
    const subida = subidaPernas(pose);
    const vista = ['left_knee', 'right_knee', 'left_ankle', 'right_ankle'].map((k) => (pose[k] ? pose[k].confidence : 0));
    const a = antes || { noAr: 0, pico: 0, noChao: vista, duvidas: 0 };
    const mesma = a.noAr * subida > 0;
    const limite = mesma ? SOR.utils.limitar(0.35 * a.pico, 0.5, 1) : 1;
    const noAr = Math.abs(subida) > limite ? Math.sign(subida) : 0;
    const duvida = subida === null || vista.some((v, i) => v < 0.5 * a.noChao[i]);
    const outra = noAr && Math.abs(subida) > a.pico;
    if (a.noAr && noAr !== a.noAr && duvida && !outra && a.duvidas < 25) return { ...a, duvidas: a.duvidas + 1 };
    return {
      noAr,
      pico: noAr ? Math.max(Math.abs(subida), mesma ? a.pico : 0) : 0,
      noChao: noAr ? a.noChao : a.noChao.map((v, i) => SOR.utils.lerp(v, vista[i], 0.1)), // confiança de cada ponto
      duvidas: 0,
    };
  }

  /**
   * Analisa uma pose do ml5 e devolve um objeto com "factos" sobre ela.
   * Devolve null se nem os ombros forem visíveis (sem referência de escala).
   * `antes` é a análise da imagem anterior (se houver).
   */
  function analisarPose(pose, antes = null) {
    const pulsoEsq = pose.left_wrist, pulsoDir = pose.right_wrist;
    const ombroEsq = pose.left_shoulder, ombroDir = pose.right_shoulder;
    const ancaEsq = pose.left_hip, ancaDir = pose.right_hip;
    const joelhoEsq = pose.left_knee, joelhoDir = pose.right_knee;

    if (!ok(ombroEsq) || !ok(ombroDir)) return null;

    const tronco = medirTronco(pose);
    const a = {
      tronco,
      temBracos: false,
      temPernas: false,
      // Braços (v1)
      esqNoAr: false, esqBaixo: false, esqMeio: false,
      dirNoAr: false, dirBaixo: false, dirMeio: false,
      // v2: braço esticado para o lado, à altura do ombro (menus por gestos)
      esqLado: false, dirLado: false,
      // Pernas (v1)
      pernaEsqNoAr: false, pernaDirNoAr: false, pernasAfastadas: false,
      aberturaPernas: 1, // v2: distância entre os joelhos a dividir pela distância entre as ancas
      pernasNoChao: true, // como na v1: sem joelhos visíveis, assume-se "no chão"
    };

    if (ok(pulsoEsq) && ok(pulsoDir)) {
      const margem = tronco * cfg.MARGEM_BRACO;
      a.temBracos = true;
      a.esqNoAr = pulsoEsq.y < ombroEsq.y - margem;
      a.esqBaixo = pulsoEsq.y > ombroEsq.y + margem;
      a.esqMeio = !a.esqNoAr && !a.esqBaixo;
      a.dirNoAr = pulsoDir.y < ombroDir.y - margem;
      a.dirBaixo = pulsoDir.y > ombroDir.y + margem;
      a.dirMeio = !a.dirNoAr && !a.dirBaixo;
      // "Para o lado": à altura do ombro E bem afastado do corpo, para FORA.
      // Na imagem (não espelhada) o lado esquerdo da pessoa fica à DIREITA (x maior).
      const afastar = tronco * cfg.AFASTAMENTO_BRACO_LADO;
      a.esqLado = a.esqMeio && pulsoEsq.x > ombroEsq.x + afastar;
      a.dirLado = a.dirMeio && pulsoDir.x < ombroDir.x - afastar;
    }

    a.pernas = verPernas(pose, antes && antes.pernas);
    const joelhos = par(joelhoEsq, joelhoDir);
    if (a.pernas.noAr || joelhos) {
      a.temPernas = true;
      a.pernaEsqNoAr = a.pernas.noAr > 0;
      a.pernaDirNoAr = a.pernas.noAr < 0;
      if (joelhos && ok(ancaEsq) && ok(ancaDir)) {
        a.aberturaPernas = Math.abs(joelhoEsq.x - joelhoDir.x) / (Math.abs(ancaEsq.x - ancaDir.x) || 1);
        a.pernasAfastadas = a.aberturaPernas > cfg.FATOR_PERNAS_AFASTADAS;
      }
      a.pernasNoChao = !a.pernaEsqNoAr && !a.pernaDirNoAr;
    }

    return a;
  }

  /**
   * Regras de cada pose. As 8 primeiras são da v1 (mesmos ids e lógica);
   * as restantes são novas para os mini jogos da v2.
   */
  const REGRAS = {
    // --- v1 (requerem braços visíveis) ---
    '2maosnoar':            (a) => a.temBracos && a.esqNoAr && a.dirNoAr && a.pernasNoChao && !a.pernasAfastadas,
    maoDireita:             (a) => a.temBracos && a.dirMeio && a.esqBaixo && a.pernasNoChao,
    maoEsquerda:            (a) => a.temBracos && a.esqMeio && a.dirBaixo && a.pernasNoChao,
    posicaoT:               (a) => a.temBracos && a.esqMeio && a.dirMeio && a.pernasNoChao,
    pernaEsquerda:          (a) => a.temBracos && a.esqMeio && a.dirMeio && a.pernaEsqNoAr,
    MaoDireitaLevantada:    (a) => a.temBracos && a.dirNoAr && a.esqBaixo && a.pernasNoChao,
    MaoEsquerdaLevantada:   (a) => a.temBracos && a.esqNoAr && a.dirBaixo && a.pernasNoChao,
    Estrela:                (a) => a.temBracos && a.esqNoAr && a.dirNoAr && a.pernasAfastadas,

    // --- v2: mini jogo da estrada, de pé (só olha para as pernas) ---
    joelhoEsq:              (a) => a.temPernas && a.pernaEsqNoAr,
    joelhoDir:              (a) => a.temPernas && a.pernaDirNoAr,

    // --- v2: começar e fazer pausa (como '2maosnoar', mas com as pernas em qualquer posição) ---
    maosNoAr:               (a) => a.temBracos && a.esqNoAr && a.dirNoAr,

    // --- v2: menus por gestos (um braço esticado para o lado, o outro não) ---
    bracoEsqLado:           (a) => a.temBracos && a.esqLado && !a.dirLado,
    bracoDirLado:           (a) => a.temBracos && a.dirLado && !a.esqLado,

    // --- v2: modo mobilidade reduzida (sentado, só braços) ---
    bracoEsqCima:           (a) => a.temBracos && a.esqNoAr && !a.dirNoAr,
    bracoDirCima:           (a) => a.temBracos && a.dirNoAr && !a.esqNoAr,
  };

  /** true se a análise `a` corresponde à pose `idPose`. */
  function verificarPose(a, idPose) {
    if (!a) return false;
    const regra = REGRAS[idPose];
    return regra ? regra(a) : false;
  }

  /** Lista de ids de todas as poses que se verificam agora (útil para debug). */
  function posesAtivas(a) {
    return Object.keys(REGRAS).filter((id) => verificarPose(a, id));
  }

  /*
   * Posições NEUTRAS — o jogador tem de voltar a uma destas antes de um gesto
   * poder contar outra vez (ver gestos.js). Cada mini jogo escolhe a sua.
   */
  const neutro = {
    /** De pé: os dois joelhos à mesma altura. */
    pernas: (a) => !!a && a.temPernas && a.pernasNoChao,
    /** Sentado: nenhum braço levantado acima do ombro. */
    bracos: (a) => !!a && a.temBracos && !a.esqNoAr && !a.dirNoAr,
  };

  /*
   * Modos de controlo: que gestos "dão um passo" e qual é a posição neutra.
   * O modo sentado (mobilidade reduzida) usa só os braços.
   */
  const modos = {
    pe: { nome: 'de pé', gestos: ['joelhoEsq', 'joelhoDir'], eNeutro: neutro.pernas, dica: 'Levanta um joelho' },
    sentado: { nome: 'sentado (só braços)', gestos: ['bracoEsqCima', 'bracoDirCima'], eNeutro: neutro.bracos, dica: 'Levanta um braço' },
  };

  return { analisarPose, subidaPernas, verificarPose, posesAtivas, neutro, modos, ids: Object.keys(REGRAS) };
})();

/**
 * Uma pessoa de pé e de frente, com os braços em baixo, numa imagem 640×480 que NÃO está em espelho: o lado esquerdo dela
 * aparece à direita (x maior). É a partir daqui que se inventam corpos sem câmara: simulador.js, corpo-comando.js (telemóvel),
 * oculos.js (realidade virtual) e demonstracao.js.
 */
SOR.CORPO_BASE = {
  nose: [320, 100], left_eye: [332, 90], right_eye: [308, 90], left_ear: [345, 98], right_ear: [295, 98],
  left_shoulder: [370, 160], right_shoulder: [270, 160], left_elbow: [385, 230], right_elbow: [255, 230], left_wrist: [390, 300], right_wrist: [250, 300],
  left_hip: [350, 300], right_hip: [290, 300], left_knee: [352, 390], right_knee: [288, 390], left_ankle: [354, 470], right_ankle: [286, 470],
};
