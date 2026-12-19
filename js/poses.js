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
   * Analisa uma pose do ml5 e devolve um objeto com "factos" sobre ela.
   * Devolve null se nem os ombros forem visíveis (sem referência de escala).
   */
  function analisarPose(pose) {
    const pulsoEsq = pose.left_wrist, pulsoDir = pose.right_wrist;
    const ombroEsq = pose.left_shoulder, ombroDir = pose.right_shoulder;
    const ancaEsq = pose.left_hip, ancaDir = pose.right_hip;
    const joelhoEsq = pose.left_knee, joelhoDir = pose.right_knee;

    if (!ok(ombroEsq) || !ok(ombroDir)) return null;

    // Tamanho do tronco = régua para tornar tudo independente da distância à câmara (v1)
    const tronco = ok(ancaEsq)
      ? Math.abs(ombroEsq.y - ancaEsq.y)
      : Math.abs(ombroEsq.x - ombroDir.x) * 1.5;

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

    if (ok(joelhoEsq) && ok(joelhoDir)) {
      const margem = tronco * cfg.MARGEM_JOELHO;
      a.temPernas = true;
      a.pernaEsqNoAr = joelhoEsq.y < joelhoDir.y - margem;
      a.pernaDirNoAr = joelhoDir.y < joelhoEsq.y - margem;
      if (ok(ancaEsq) && ok(ancaDir)) {
        a.pernasAfastadas =
          Math.abs(joelhoEsq.x - joelhoDir.x) >
          Math.abs(ancaEsq.x - ancaDir.x) * cfg.FATOR_PERNAS_AFASTADAS;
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

  return { analisarPose, verificarPose, posesAtivas, neutro, modos, ids: Object.keys(REGRAS) };
})();
