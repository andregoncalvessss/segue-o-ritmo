/*
 * desempenho.js — Mantém o jogo fluido em qualquer computador.
 *
 * A cena 3D e a deteção do corpo usam a mesma placa gráfica. Se a cena a ocupar toda, os
 * gestos chegam atrasados e o jogo anda aos soluços. Aqui fazem-se duas coisas:
 *
 *  1. Ritmo certo: num ecrã de 120 Hz desenha-se imagem sim, imagem não (60 por segundo,
 *     sempre iguais). Num ecrã de 60, 75 ou 90 Hz não muda nada. Nos óculos VR também não.
 *  2. Resolução automática: se mesmo assim faltar fôlego, a cena 3D desce um degrau de
 *     resolução (os textos e os menus são HTML e ficam iguais). Só desce, nunca volta a
 *     subir a meio, para a imagem não andar a mudar.
 */
(function () {
  const INTERVALO_MIN = 10.5;  // ms entre desenhos: 120 Hz → 60; 144 Hz → 72; 90 Hz fica a 90
  const JANELA_MS = 2000;      // de quanto em quanto tempo se avalia
  const LENTO_MS = 22;         // um desenho que demorou mais do que isto falhou o ritmo
  const DEGRAU = 0.85, MINIMO = 0.6; // fração da resolução do ecrã…
  const PIXEIS_MIN = 0.7; // …e nunca menos do que isto por píxel CSS (nos portáteis antigos, de ecrã normal, só isto dá folga)

  const cena = document.querySelector('a-scene');
  const agora = () => document.timeline.currentTime ?? performance.now(); // hora da imagem (certa ao refrescamento)
  let ultimo = -Infinity, inicio = 0, desenhos = 0, lentos = 0, mas = 0, imagensCamara = 0;

  const totalCamara = () => {
    const v = SOR.detetorPose.video;
    return v && v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().totalVideoFrames : 0;
  };
  function recomecar(t) {
    inicio = t; desenhos = lentos = 0;
    imagensCamara = totalCamara();
    SOR.detetorPose.analises = 0;
  }

  function avaliar(renderer, t) {
    const camara = totalCamara() - imagensCamara;
    // A deteção não acompanha a câmara? É sinal de que a placa gráfica está cheia
    const gestosAtrasados = SOR.detetorPose.aCorrer && camara > 20 && SOR.detetorPose.analises < camara * 0.65;
    mas = lentos > desenhos * 0.15 || gestosAtrasados ? mas + 1 : 0;
    if (mas >= 2) { // duas avaliações más seguidas: não é só um soluço
      mas = 0;
      const atual = renderer.getPixelRatio();
      const novo = Math.max(PIXEIS_MIN, window.devicePixelRatio * MINIMO, atual * DEGRAU);
      if (novo < atual) renderer.setPixelRatio(novo);
    }
    recomecar(t);
  }

  function ligar() {
    const renderer = cena.renderer;
    const desenhar = renderer.render;
    renderer.render = function (...args) {
      if (renderer.xr.isPresenting) return desenhar.apply(this, args);
      const t = agora(), passou = t - ultimo;
      if (passou > 0 && passou < INTERVALO_MIN) return; // ainda é cedo: fica a imagem anterior
      if (passou > 0) {
        ultimo = t;
        if (passou > 300) recomecar(t); // página escondida ou a carregar: não conta
        else {
          desenhos++;
          if (passou > LENTO_MS) lentos++;
          SOR.fluidez.desenhou(passou, passou > LENTO_MS);
          if (t - inicio > JANELA_MS) avaliar(renderer, t);
        }
      }
      return desenhar.apply(this, args);
    };
  }
  if (cena.renderer) ligar(); else cena.addEventListener('loaded', ligar);
})();
