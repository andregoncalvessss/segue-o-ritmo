/*
 * camara.js — Liga a webcam com a API nativa do browser (getUserMedia).
 * Substitui o createCapture(VIDEO) do p5.
 *
 * Nota: getUserMedia só funciona em "contexto seguro": HTTPS (GitHub Pages)
 * ou http://localhost. Abrir o index.html com duplo clique (file://) não serve.
 */
SOR.camara = {
  video: null,
  aoPerder: null, // função a chamar se a câmara se desligar sozinha (cabo fora, permissão retirada)
  perdida: false, // desligou-se sozinha e ainda não voltou

  /**
   * Pede acesso à câmara e liga-a ao elemento <video> indicado.
   * @param {HTMLVideoElement} video
   * @returns {Promise<HTMLVideoElement>}
   */
  async iniciar(video) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Este browser não permite câmara aqui. Usa o Chrome em https:// ou http://localhost.');
    }
    const { largura, altura } = SOR.config.CAMARA;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: largura }, height: { ideal: altura }, facingMode: 'user' },
      audio: false,
    });

    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    if (video.readyState < 1) {
      await new Promise((resolver) => video.addEventListener('loadedmetadata', resolver, { once: true }));
    }
    await video.play();

    // IMPORTANTE (confirmado no código do ml5 1.5.1): o ml5 converte os keypoints
    // para a escala dos atributos video.width/video.height. Num <video> criado
    // em HTML estes atributos valem 0, e todas as coordenadas dariam 0.
    video.width = video.videoWidth;
    video.height = video.videoHeight;

    // ('ended' só acontece quando não fomos nós a desligá-la)
    this.perdida = false;
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      this.perdida = true;
      if (this.aoPerder) this.aoPerder();
    });

    this.video = video;
    return video;
  },

  /** O que dizer quando um jogo deixa de ver o jogador. */
  porqueNaoVe() {
    const luz = this.perdida ? 'bem' : SOR.luz.ver(null);
    if (luz !== 'bem') return `${SOR.detetorPose.aDois ? 'Não vos vejo' : 'Não te vejo'}! ${SOR.luz.CONSELHO[luz]}`;
    return this.perdida ? 'A câmara desligou-se! Estou a tentar ligá-la outra vez' : SOR.detetorPose.aDois ? 'Não vos vejo aos dois! Voltem para a frente da câmara' : 'Não te vejo! Volta para a frente da câmara';
  },

  /** Desliga a câmara de verdade (a luz apaga-se). iniciar() volta a ligá-la. */
  parar() {
    const v = this.video;
    if (!v || !v.srcObject) return;
    v.srcObject.getTracks().forEach((t) => t.stop());
    v.srcObject = null;
  },
};
