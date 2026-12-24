/*
 * utils.js — Pequenas funções matemáticas que na v1 vinham do p5.js
 * (dist, lerp, random). Assim o jogo não depende do p5.
 */
SOR.utils = {
  /** Distância entre (x1,y1) e (x2,y2) — equivalente a dist() do p5. */
  dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  },

  /** Interpolação linear — equivalente a lerp() do p5. */
  lerp(a, b, t) {
    return a + (b - a) * t;
  },

  /** Limita v ao intervalo [min, max] — equivalente a constrain() do p5. */
  limitar(v, min, max) {
    return Math.min(max, Math.max(min, v));
  },

  /** Elemento aleatório de uma lista — equivalente a random(array) do p5. */
  escolherAleatorio(lista) {
    return lista[Math.floor(Math.random() * lista.length)];
  },

  /**
   * Fator de suavização exponencial independente do frame rate.
   * dtMs = tempo desde o último frame; tauMs = constante de tempo.
   * Com o mesmo tau, o resultado é igual a 30 ou a 144 fps.
   */
  fatorSuavizacao(dtMs, tauMs) {
    return 1 - Math.exp(-dtMs / tauMs);
  },

  /** O jogador está a jogar neste estado do 'sor-hud'? (O Segue o Ritmo não tem 'jogar': memoriza, repete e descansa.) */
  aJogar(estado) {
    return ['jogar', 'memorizar', 'repetir', 'intervalo'].includes(estado);
  },
};
