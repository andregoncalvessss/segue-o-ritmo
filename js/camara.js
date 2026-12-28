/*
 * camara.js — Liga a webcam com a API nativa do browser (getUserMedia).
 * Substitui o createCapture(VIDEO) do p5.
 *
 * Com mais do que uma câmara ligada (a do portátil e uma USB, por exemplo), usa a última que se escolheu:
 * botão OUTRA CÂMARA no primeiro ecrã, ou tecla C.
 *
 * Nota: getUserMedia só funciona em "contexto seguro": HTTPS (GitHub Pages)
 * ou http://localhost. Abrir o index.html com duplo clique (file://) não serve.
 */
SOR.camara = {
  video: null,
  aoPerder: null, // função a chamar se a câmara se desligar sozinha (cabo fora, permissão retirada)
  perdida: false, // desligou-se sozinha e ainda não voltou
  aviso: '',      // o que se passa com ela, enquanto não estiver tudo a funcionar (main.js)
  falhou: false,  // …e se é um problema que alguém tem de resolver

  /**
   * Pede acesso à câmara e liga-a ao elemento <video> indicado.
   * @param {HTMLVideoElement} video
   * @returns {Promise<HTMLVideoElement>}
   */
  async iniciar(video) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Este browser não permite câmara aqui. Usa o Chrome em https:// ou http://localhost.');
    }
    const { largura, altura } = SOR.config.CAMARA, ja = this.video && this.video.srcObject;
    if (ja && ja.getVideoTracks().some((t) => t.readyState === 'live')) return this.video; // (já estava ligada: faltava o modelo)
    let id = null;
    try { id = localStorage.getItem(this.CHAVE); } catch (e) { /* sem localStorage */ }
    const pedir = (qual) => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: largura }, height: { ideal: altura }, ...qual }, audio: false });
    // (a câmara escolhida pode já não estar ligada: nesse caso, serve outra)
    // (?manequim: em vez da câmara, uma pessoa desenhada — manequim.js)
    const stream = SOR.manequim.ativo ? SOR.manequim.fluxo() : await (id ? pedir({ deviceId: { exact: id } }).catch((e) => {
      if (!['OverconstrainedError', 'NotFoundError'].includes(e.name)) throw e;
      return pedir({ facingMode: 'user' });
    }) : pedir({ facingMode: 'user' }));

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

  CHAVE: 'segueoritmo2-camara',
  /** As câmaras ligadas ao computador (os nomes só se sabem depois de haver permissão). */
  async listar() {
    try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.deviceId); } catch (e) { return []; }
  },
  /** Passa a usar a câmara a seguir à atual e devolve o nome dela (null se só houver uma). Depois é preciso desligar e ligar. */
  async seguinte() {
    const todas = await this.listar();
    if (todas.length < 2) return null;
    const faixa = this.video && this.video.srcObject && this.video.srcObject.getVideoTracks()[0];
    const atual = faixa ? faixa.getSettings().deviceId : null, nova = todas[(todas.findIndex((c) => c.deviceId === atual) + 1) % todas.length];
    try { localStorage.setItem(this.CHAVE, nova.deviceId); } catch (e) { /* sem localStorage */ }
    return nova.label.replace(/\s*\([\da-f]{4}:[\da-f]{4}\)$/, '') || 'outra câmara';
  },

  /** O que dizer quando um jogo deixa de ver o jogador. */
  porqueNaoVe() {
    if (SOR.oculos && SOR.oculos.ativo) return SOR.ponte.ligacao ? 'O computador não te vê! Vira-te para a câmara dele' : 'Perdi os comandos! Pega neles ou põe as mãos à frente';
    if (this.falhou && !this.perdida) return this.aviso;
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
