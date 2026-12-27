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

  /** "RUA MALUCA" → "Rua Maluca" (algumas vozes soletram palavras em maiúsculas). */
  capitalizar(texto) {
    return texto.toLowerCase().replace(/(^|\s)(?!(?:à|às|ao|aos|a|o|e|de|da|das|do|dos)\s)(\p{L})/gu, (m, esp, l) => esp + l.toUpperCase());
  },

  /** Para a linha não partir em "permite-/a": cola o hífen à letra que vem a seguir. */
  semPartir(texto) { return texto.replace(/-(?=\p{L})/gu, '-\u2060'); },

  /** O jogador está a jogar neste estado do 'sor-hud'? (O Segue o Ritmo não tem 'jogar': memoriza, repete e descansa.) */
  aJogar(estado) {
    return ['jogar', 'memorizar', 'repetir', 'intervalo'].includes(estado);
  },
};

/*
 * Duas proteções em todos os componentes que desenham (tick):
 *
 * Um erro num só frame não pode congelar o jogo: sem isto, uma exceção no tick de um componente parava
 * para sempre o ciclo de desenho da cena. O erro continua a ver-se na consola e fica no registo da sessão
 * (registo.js, evento 'sor-erro'), uma vez por componente e mensagem.
 */
if (window.AFRAME) {
  const registar = AFRAME.registerComponent, vistos = new Set();
  AFRAME.registerComponent = (nome, definicao) => {
    const { tick } = definicao;
    if (tick) {
      definicao.tick = function (...args) {
        // Se a página ficou presa um bocado (computador lento, primeira vez de um modelo), nesse tempo também não
        // chegaram poses: não conta como "não te vejo", senão o jogo fazia uma pausa sem razão
        if (args[1] > 350 && this.ultimaPoseT) this.ultimaPoseT = Math.min(performance.now(), this.ultimaPoseT + args[1]);
        try { return tick.apply(this, args); } catch (erro) {
          const id = `${nome}: ${erro.message}`;
          if (vistos.has(id)) return undefined;
          vistos.add(id);
          console.error(id, erro);
          document.dispatchEvent(new CustomEvent('sor-erro', { detail: { texto: id } }));
          return undefined;
        }
      };
    }
    return registar(nome, definicao);
  };
}
