/*
 * escala.js — A interface cresce com o ecrã.
 *
 * Joga-se a dois ou três metros: num monitor grande ou num projetor, as letras e os botões têm de
 * ser maiores para se lerem de longe. A interface está desenhada para janelas até 1440×800
 * (config.js → INTERFACE). Acima disso, o bloco #interface cresce inteiro, com a propriedade
 * `scale` do CSS, e fica sempre com as mesmas proporções. Abaixo, a escala é 1 e são as regras
 * @media que arrumam tudo.
 *
 *   SOR.escala.valor              1 · 1,33 (ecrã de 1920×1080) · …
 *   SOR.escala.largura, .altura   tamanho da janela nas medidas da interface (para left, top e translate)
 *
 * No CSS escreve-se `calc(var(--vw) * 36)` em vez de `36vw`, porque o vw não sabe da escala.
 */
SOR.escala = {
  valor: 1,
  largura: innerWidth,
  altura: innerHeight,

  medir() {
    const { LARGURA, ALTURA } = SOR.config.INTERFACE;
    this.valor = Math.max(1, Math.min(innerWidth / LARGURA, innerHeight / ALTURA));
    this.largura = innerWidth / this.valor;
    this.altura = innerHeight / this.valor;
    document.documentElement.style.setProperty('--escala', this.valor);
  },
};
SOR.escala.medir();
window.addEventListener('resize', () => SOR.escala.medir());
