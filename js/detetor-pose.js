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

  /**
   * Carrega o modelo e começa a deteção contínua. Corre num Web Worker
   * (detetor-trabalhador.js), para não travar o jogo; se o browser não deixar,
   * corre na própria página, como antes.
   */
  async iniciar(video) {
    this.video = video;
    try {
      this.modelo = await this.criarTrabalhador();
    } catch (erro) {
      console.warn('Deteção na página (sem worker):', erro.message);
      this.modelo = await this.criarNaPagina();
    }
    this.retomar(video);
  },

  /** Deteção num worker: devolve { analisar(video) → poses }. */
  criarTrabalhador() {
    return new Promise((resolver, rejeitar) => {
      if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) {
        throw new Error('browser sem suporte');
      }
      const w = new Worker('js/detetor-trabalhador.js?v=1');
      const desistir = (mensagem) => { clearTimeout(limite); w.terminate(); rejeitar(new Error(mensagem)); };
      const limite = setTimeout(() => desistir('demorou demasiado a carregar'), 30000);
      let pendente = null;
      w.onerror = (e) => { if (pendente) pendente.rejeitar(new Error(e.message)); else desistir(e.message || 'erro no worker'); };
      w.onmessage = ({ data }) => {
        if (data.tipo === 'pronto') {
          clearTimeout(limite);
          resolver({
            analisar: async (video) => {
              // O modelo trabalha a 256 px: enviar a imagem já pequena dá o mesmo resultado e é mais leve
              const escala = 256 / Math.max(video.videoWidth, video.videoHeight);
              const largura = Math.round(video.videoWidth * escala), altura = Math.round(video.videoHeight * escala);
              const imagem = await createImageBitmap(video, { resizeWidth: largura, resizeHeight: altura, resizeQuality: 'medium' });
              const poses = await new Promise((r, x) => {
                pendente = { resolver: r, rejeitar: x };
                w.postMessage({ tipo: 'analisar', imagem, t: performance.now() }, [imagem]);
              });
              pendente = null;
              return this.prepararPoses(poses, video.videoWidth / largura, video.videoHeight / altura);
            },
          });
        } else if (data.tipo === 'poses') {
          if (pendente) pendente.resolver(data.poses);
        } else if (pendente) pendente.rejeitar(new Error(data.mensagem));
        else desistir(data.mensagem);
      };
      // O ml5 vem de outro site e nem sempre o worker o pode importar diretamente:
      // a página vai buscá-lo (já está na cache) e entrega-lhe uma cópia local.
      fetch(document.querySelector('script[src*="ml5"]').src)
        .then((r) => { if (!r.ok) throw new Error('ml5: ' + r.status); return r.blob(); })
        .then((b) => w.postMessage({ tipo: 'iniciar', ml5: URL.createObjectURL(new Blob([b], { type: 'text/javascript' })) }))
        .catch((e) => desistir(e.message));
    });
  },

  /** Deteção na página (alternativa): o mesmo modelo do ml5, sem worker. */
  async criarNaPagina() {
    // Sem p5, ml5.bodyPose() devolve uma Promise (confirmado no ml5 1.5.1).
    // Por precaução, aceitamos também um objeto com .ready.
    let m = ml5.bodyPose('MoveNet');
    if (m && typeof m.then === 'function') m = await m;
    else if (m && m.ready) await m.ready;
    return {
      analisar: async (video) => this.prepararPoses(await m.model.estimatePoses(video),
        video.videoWidth / video.width, video.videoHeight / video.height),
    };
  },

  /** Formato usado no jogo (o mesmo do ml5): confidence em vez de score e pose.nose, pose.left_wrist… */
  prepararPoses(poses, ex, ey) {
    for (const p of poses) {
      for (const k of p.keypoints) {
        k.x *= ex;
        k.y *= ey;
        k.confidence = k.score;
        p[k.name] = k;
      }
    }
    return poses;
  },

  /**
   * Espera por uma imagem nova da câmara. O ecrã refresca 60 ou 120 vezes por segundo e a
   * câmara só dá umas 30 imagens: analisar a mesma duas vezes só gastava placa gráfica.
   * (Ao fim de 100 ms avança na mesma, para nunca ficar preso.)
   */
  imagemNova(video) {
    return new Promise((r) => {
      const limite = setTimeout(r, 100);
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(() => { clearTimeout(limite); r(); });
      else { clearTimeout(limite); setTimeout(r, 33); }
    });
  },

  /** Ciclo de deteção: uma análise de cada vez, sempre com a imagem mais recente. */
  async ciclo(vez) {
    let contagem = 0, falhas = 0;
    let inicioJanela = performance.now();
    while (vez === this._vez) {
      await this.imagemNova(this.video);
      if (vez !== this._vez) return;
      let resultados;
      try {
        if (this.video.readyState < 2) continue;
        resultados = await this.modelo.analisar(this.video);
        falhas = 0;
      } catch (erro) {
        if (vez !== this._vez) return; // a câmara desligou-se a meio
        console.warn('Falha na deteção:', erro.message);
        // Falhas seguidas no worker (ex.: a placa gráfica reiniciou): passa para a página
        if (++falhas === 5) this.modelo = await this.criarNaPagina();
        continue;
      }
      if (vez !== this._vez) return; // parou enquanto analisava: ignora o resultado
      const t = performance.now();
      contagem++;
      this.analises++; // (ver desempenho.js)
      if (t - inicioJanela >= 1000) {
        this.deteccoesPorSeg = (contagem * 1000) / (t - inicioJanela);
        contagem = 0;
        inicioJanela = t;
      }
      this.publicar(this.obterPosePrincipal(resultados), t);
    }
  },

  /** Pára a deteção (modo comando: o corpo deixa de contar). */
  parar() {
    this._vez = (this._vez || 0) + 1; // o ciclo que está a correr termina sozinho
    this.aCorrer = false;
    this._rastreioX = this._rastreioY = null;
  },

  /** (Re)começa a deteção sobre o vídeo (também depois de a câmara voltar a ligar). */
  retomar(video) {
    this.video = video;
    this._vez = (this._vez || 0) + 1;
    this.aCorrer = true;
    this.analises = 0;
    this.ciclo(this._vez);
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
