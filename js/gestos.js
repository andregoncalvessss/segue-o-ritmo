/*
 * gestos.js — Transforma poses contínuas em "gestos" discretos (eventos únicos).
 *
 * Problema: se o jogador mantém o joelho levantado, a pose verifica-se em
 * todas as deteções (~30 por segundo). Sem controlo, a personagem avançaria
 * 30 casas por segundo.
 *
 * Solução: máquina de estados com dois estados, baseada em tempo (ms):
 *
 *   ESPERA_NEUTRO --(neutro mantido TEMPO_NEUTRO_MS)--> PRONTO
 *   PRONTO --(pose mantida TEMPO_CONFIRMAR_POSE_MS)--> dispara gesto --> ESPERA_NEUTRO
 *
 *  - O tempo de confirmação filtra "ruído" do MoveNet (keypoints que saltam
 *    durante 1 frame) sem tornar o jogo lento.
 *  - Ao contrário também: uma ou duas imagens falhadas a meio de um gesto
 *    (TOLERANCIA_FALHA_MS) não o cancelam.
 *  - A obrigação de voltar ao neutro garante "um gesto = uma ação".
 */
SOR.DetetorGestos = class {
  /**
   * @param {object} op
   * @param {string[]} op.gestos  ids de poses (poses.js) que contam como gesto
   * @param {(a:object)=>boolean} op.eNeutro  função que diz se a análise é neutra
   * @param {(id:string, t:number)=>void} [op.aoDisparar]  chamada quando um gesto conta
   */
  constructor({ gestos, eNeutro, aoDisparar, tempoConfirmarMs, tempoNeutroMs }) {
    this.gestos = gestos;
    this.eNeutro = eNeutro;
    this.aoDisparar = aoDisparar || null;
    this.tempoConfirmarMs = tempoConfirmarMs ?? SOR.config.TEMPO_CONFIRMAR_POSE_MS;
    this.tempoNeutroMs = tempoNeutroMs ?? SOR.config.TEMPO_NEUTRO_MS;
    this.reiniciar();
  }

  /** Volta ao início: obriga a uma posição neutra antes do primeiro gesto. */
  reiniciar() {
    this.estado = 'ESPERA_NEUTRO';
    this.inicioNeutro = null; // instante em que o neutro começou (ms)
    this.candidato = null;    // pose de gesto que está a ser mantida
    this.inicioCandidato = 0; // instante em que essa pose começou (ms)
    this.vistoEm = -Infinity; // última vez que se viu o neutro ou o gesto que está a contar (ms)
  }

  /**
   * Chamar a cada nova deteção.
   * @param {object|null} analise  resultado de SOR.poses.analisarPose (null = ninguém)
   * @param {number} t  tempo atual em ms (performance.now())
   * @returns {string|null} id do gesto disparado agora, ou null
   */
  atualizar(analise, t) {
    const falhaCurta = t - this.vistoEm <= SOR.config.TOLERANCIA_FALHA_MS;
    if (!analise) {
      // Jogador perdido: cancela o que estava a meio, mas não muda de estado
      if (!falhaCurta) this.inicioNeutro = this.candidato = null;
      return null;
    }

    if (this.estado === 'ESPERA_NEUTRO') {
      if (this.eNeutro(analise)) {
        this.vistoEm = t;
        if (this.inicioNeutro === null) this.inicioNeutro = t;
        if (t - this.inicioNeutro >= this.tempoNeutroMs) {
          this.estado = 'PRONTO';
          this.candidato = null;
        }
      } else {
        this.inicioNeutro = null;
      }
      return null;
    }

    // Estado PRONTO: procura a primeira pose de gesto que se verifica
    const atual = this.gestos.find((id) => SOR.poses.verificarPose(analise, id)) || null;
    if (!atual) {
      if (!falhaCurta) this.candidato = null;
      return null;
    }
    this.vistoEm = t;
    if (atual !== this.candidato) {
      this.candidato = atual;
      this.inicioCandidato = t;
    }
    if (t - this.inicioCandidato >= this.tempoConfirmarMs) {
      this.estado = 'ESPERA_NEUTRO';
      this.inicioNeutro = null;
      this.candidato = null;
      if (this.aoDisparar) this.aoDisparar(atual, t);
      return atual;
    }
    return null;
  }

  /** Progresso (0–1) da confirmação do gesto atual — para barras/aneis na UI. */
  progresso(t) {
    if (this.estado !== 'PRONTO' || !this.candidato) return 0;
    return Math.min(1, (t - this.inicioCandidato) / this.tempoConfirmarMs);
  }
};

/*
 * SeletorColuna — Converte a posição do corpo na imagem numa de 3 colunas
 * (−1 esquerda, 0 centro, 1 direita), para o jogador se desviar dando um
 * passo para o lado (de pé) ou inclinando o tronco (sentado).
 *
 *  - Usa o ponto médio dos ombros (visível de pé e sentado).
 *  - calibrar(): o "centro" é onde o jogador está no início do jogo, e não o
 *    centro da imagem (quase ninguém fica exatamente ao meio).
 *  - Histerese: para entrar numa coluna lateral é preciso passar limiar+h;
 *    para voltar ao centro, descer abaixo de limiar−h. Evita oscilações
 *    quando o jogador está mesmo em cima da fronteira.
 */
SOR.SeletorColuna = class {
  constructor({ limiar, histerese }) {
    this.limiar = limiar;
    this.histerese = histerese;
    this.centro = 0.5;  // posição horizontal (0–1) considerada "centro"
    this.coluna = 0;
    this.ultimaPosicao = null;
  }

  /** Posição horizontal 0–1 dos ombros, já espelhada (0 = esquerda do ecrã). */
  posicao(pose, largura) {
    const min = SOR.config.CONFIANCA_MIN;
    const oE = pose && pose.left_shoulder, oD = pose && pose.right_shoulder;
    if (!oE || !oD || oE.confidence < min || oD.confidence < min) return null;
    return 1 - (oE.x + oD.x) / 2 / largura;
  }

  /** Fixa o centro na posição atual do jogador. */
  calibrar() {
    if (this.ultimaPosicao !== null) this.centro = this.ultimaPosicao;
    this.coluna = 0;
  }

  /** @returns {number} coluna atual (−1, 0 ou 1) */
  atualizar(pose, largura) {
    const p = this.posicao(pose, largura);
    if (p === null) return this.coluna;
    this.ultimaPosicao = p;
    const d = p - this.centro;
    const entrar = this.limiar + this.histerese;
    const sair = this.limiar - this.histerese;
    if (this.coluna === 0) {
      if (d > entrar) this.coluna = 1;
      else if (d < -entrar) this.coluna = -1;
    } else if (this.coluna === 1) {
      if (d < -entrar) this.coluna = -1;
      else if (d < sair) this.coluna = 0;
    } else {
      if (d > entrar) this.coluna = 1;
      else if (d > -sair) this.coluna = 0;
    }
    return this.coluna;
  }
};
