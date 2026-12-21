/*
 * detetor-pose.js — Corre o MoveNet (via ml5.bodyPose) sobre o vídeo e
 * publica o resultado para o resto do jogo.
 *
 * Comunicação por EVENTOS: a cada deteção é disparado no `document` o evento
 *   'sor-pose'  com  detail = { pose, analise, t, largura, altura }
 * Qualquer módulo (boneco, mini jogo, menu) só tem de o escutar. Assim os
 * módulos não dependem uns dos outros e podem ser testados em separado.
 */
SOR.detetorPose = {
  modelo: null,
  video: null,
  ultimo: null,        // último detail publicado
  deteccoesPorSeg: 0,  // medido, para mostrar no debug
  _rastreioX: null,    // posição (nariz) do jogador seguido — v1
  _rastreioY: null,

  /** Carrega o modelo e começa a deteção contínua. */
  async iniciar(video) {
    this.video = video;
    // Sem p5, ml5.bodyPose() devolve uma Promise (confirmado no ml5 1.5.1).
    // Por precaução, aceitamos também um objeto com .ready.
    let m = ml5.bodyPose('MoveNet');
    if (m && typeof m.then === 'function') m = await m;
    else if (m && m.ready) await m.ready;
    this.modelo = m;

    let contagem = 0;
    let inicioJanela = performance.now();
    this._aoDetetar = (resultados) => {
      const t = performance.now();
      contagem++;
      if (t - inicioJanela >= 1000) {
        this.deteccoesPorSeg = (contagem * 1000) / (t - inicioJanela);
        contagem = 0;
        inicioJanela = t;
      }
      this.publicar(this.obterPosePrincipal(resultados), t);
    };
    this.modelo.detectStart(video, this._aoDetetar);
  },

  /** Pára a deteção (modo comando: o corpo deixa de contar). */
  parar() {
    if (this.modelo && this._aoDetetar) this.modelo.detectStop();
    this._rastreioX = this._rastreioY = null;
  },

  /** Retoma a deteção sobre o vídeo (depois de a câmara voltar a ligar). */
  retomar(video) {
    this.video = video;
    if (this.modelo && this._aoDetetar) this.modelo.detectStart(video, this._aoDetetar);
  },

  /** Publica uma pose (também usado pelo simulador). */
  publicar(pose, t, origem = 'camara') {
    // Modo comando nos jogos de corpo: quem manda é o "corpo" gerado pelo telemóvel
    // (corpo-comando.js); as poses da câmara (e do simulador) são ignoradas.
    const doComando = origem === 'comando';
    if (!doComando && SOR.corpoComando && SOR.corpoComando.ativo) return;
    const analise = pose ? SOR.poses.analisarPose(pose) : null;
    this.ultimo = {
      pose,
      analise,
      t,
      largura: this.video && !doComando ? this.video.videoWidth : SOR.config.CAMARA.largura,
      altura: this.video && !doComando ? this.video.videoHeight : SOR.config.CAMARA.altura,
    };
    document.dispatchEvent(new CustomEvent('sor-pose', { detail: this.ultimo }));
  },

  /**
   * Escolhe o jogador quando aparecem várias pessoas na câmara.
   * Lógica da v1 (obterPosePrincipal): na primeira vez escolhe a pessoa mais
   * ao centro; depois segue sempre a mais próxima da posição anterior.
   */
  obterPosePrincipal(poses) {
    if (!poses || poses.length === 0) return null;
    const { dist, lerp } = SOR.utils;
    const w = this.video ? this.video.videoWidth : SOR.config.CAMARA.largura;
    const h = this.video ? this.video.videoHeight : SOR.config.CAMARA.altura;

    if (this._rastreioX === null) {
      let escolhida = poses[0];
      let menor = Infinity;
      for (const p of poses) {
        if (!p.nose) continue;
        const d = dist(p.nose.x, p.nose.y, w / 2, h / 2);
        if (d < menor) { menor = d; escolhida = p; }
      }
      if (escolhida.nose) {
        this._rastreioX = escolhida.nose.x;
        this._rastreioY = escolhida.nose.y;
      }
      return escolhida;
    }

    let melhor = poses[0];
    let menor = Infinity;
    for (const p of poses) {
      if (!p.nose) continue;
      const d = dist(p.nose.x, p.nose.y, this._rastreioX, this._rastreioY);
      if (d < menor) { menor = d; melhor = p; }
    }

    if (menor > SOR.config.DISTANCIA_PERDA_RASTREIO) {
      this._rastreioX = null; // perdeu o jogador: volta a escolher na próxima
      return melhor;
    }
    if (melhor.nose) {
      this._rastreioX = lerp(this._rastreioX, melhor.nose.x, 0.4);
      this._rastreioY = lerp(this._rastreioY, melhor.nose.y, 0.4);
    }
    return melhor;
  },
};
