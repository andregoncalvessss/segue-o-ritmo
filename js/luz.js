/*
 * luz.js — Há luz que chegue para a câmara ver o jogador?
 *
 * Porquê: a causa mais comum de o jogo "não ver" alguém não é a distância, é a luz: uma sala escura ou uma janela por trás.
 * A pessoa não tem maneira de o adivinhar. Por isso, no ecrã PREPARA-TE (calibracao.js) e quando o jogo pára por deixar
 * de a ver (camara.js), o aviso diz o que se passa e o que fazer.
 *
 * Como: duas vezes por segundo, no máximo, a imagem da câmara é reduzida a 32×24 px e mede-se o brilho (0 = preto, 255 =
 * branco) da imagem toda e da zona do tronco e da cabeça. Escuro = a imagem toda escura; contraluz = a pessoa muito mais
 * escura do que o que está à volta. É só um aviso: nunca impede de jogar. A imagem não é guardada.
 *
 *   SOR.luz.ver(pose)   → 'bem' | 'escuro' | 'contraluz' (pose = a crua, ou null)
 *   SOR.luz.CONSELHO    → o que dizer em cada caso
 */
SOR.luz = (function () {
  const cfg = SOR.config.LUZ, L = 32, A = 24, tela = Object.assign(document.createElement('canvas'), { width: L, height: A }), c = tela.getContext('2d', { willReadFrequently: true });
  let estado = 'bem', proxima = 0, seguidas = 0, candidato = 'bem';

  /** Brilho médio de um retângulo (em px da imagem pequena) e do resto. */
  function brilhos(dados, x0, y0, x1, y1) {
    let dentro = 0, nd = 0, fora = 0, nf = 0;
    for (let y = 0, i = 0; y < A; y++) for (let x = 0; x < L; x++, i += 4) {
      const v = 0.299 * dados[i] + 0.587 * dados[i + 1] + 0.114 * dados[i + 2];
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) { dentro += v; nd++; } else { fora += v; nf++; }
    }
    return { dentro: nd ? dentro / nd : null, fora: nf ? fora / nf : 0, media: (dentro + fora) / (nd + nf) };
  }

  function medir(video, pose) {
    c.drawImage(video, 0, 0, L, A);
    const { data } = c.getImageData(0, 0, L, A), oe = pose && pose.left_shoulder, od = pose && pose.right_shoulder;
    let caixa = [1, 1, 0, 0]; // (vazia: sem pessoa só conta a imagem toda)
    if (oe && od && oe.confidence > cfg.CONFIANCA && od.confidence > cfg.CONFIANCA) {
      const ex = L / video.videoWidth, ey = A / video.videoHeight, largo = Math.abs(oe.x - od.x), y = (oe.y + od.y) / 2;
      caixa = [Math.ceil(Math.min(oe.x, od.x) * ex), Math.round((y - largo * 0.6) * ey), Math.max(Math.ceil(Math.min(oe.x, od.x) * ex), Math.floor(Math.max(oe.x, od.x) * ex) - 1), Math.round((y + largo) * ey)]; // (só por dentro: na borda já se vê o fundo)
    }
    const { dentro, fora, media } = brilhos(data, ...caixa);
    if (dentro !== null && dentro < cfg.PESSOA_ESCURA && fora > dentro * cfg.CONTRALUZ) return 'contraluz';
    return (dentro === null ? media : Math.min(media, dentro)) < cfg.ESCURO ? 'escuro' : 'bem';
  }

  return {
    CONSELHO: { escuro: 'Está escuro: acende mais uma luz.', contraluz: 'Tens muita luz atrás de ti: fecha a cortina ou vira a câmara.' },
    ver(pose) {
      const video = SOR.camara.video, agora = performance.now();
      if (!video || video.readyState < 2 || !video.videoWidth) return 'bem';
      if (agora < proxima) return estado;
      proxima = agora + cfg.DE_QUANTO_MS;
      let visto = 'bem';
      try { visto = medir(video, pose); } catch (e) { return 'bem'; }
      seguidas = visto === candidato ? seguidas + 1 : 1; // (três medições iguais: alguém a passar à frente não conta)
      candidato = visto;
      if (seguidas >= 3) estado = visto;
      return estado;
    },
  };
})();
