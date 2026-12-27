/*
 * acordado.js — O ecrã não se apaga a meio do jogo, e o jogo não continua sem ninguém a ver.
 *
 * Porquê: quem joga com o corpo não toca no rato nem no teclado. Para o computador, é como se não estivesse lá
 * ninguém: ao fim de uns minutos escurece o ecrã e adormece (num portátil a bateria, às vezes logo aos dois).
 *
 *  - Enquanto a página está à vista, pede ao browser para manter o ecrã ligado (Screen Wake Lock API: Chrome, Edge,
 *    Safari e Firefox). O browser larga o pedido sempre que a página fica escondida: ao voltar, pede-se outra vez.
 *  - Se se mudar de separador ou se minimizar a janela, o jogo fica em pausa e o som cala-se. Ao voltar está
 *    tudo onde ficou, no ecrã da pausa.
 */
SOR.acordado = (function () {
  let trinco = null, aPedir = false;

  async function pedir() {
    if (!('wakeLock' in navigator) || trinco || aPedir || document.hidden) return;
    aPedir = true;
    try {
      trinco = await navigator.wakeLock.request('screen');
      trinco.addEventListener('release', () => { trinco = null; });
    } catch (e) { /* bateria fraca ou browser que não deixa: joga-se na mesma */ }
    aPedir = false;
  }

  document.addEventListener('sor-ecra', pedir); // (a cada mudança de ecrã: se se tiver perdido, volta)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) document.dispatchEvent(new CustomEvent('sor-pedir-pausa', { detail: { porque: 'pausa: a página ficou escondida' } }));
    else pedir();
    SOR.audio.adormecer(document.hidden);
  });

  return { get ativo() { return !!trinco; } };
})();
