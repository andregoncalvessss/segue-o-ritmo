/*
 * sem-rede.js — Regista o service worker (sw.js), que guarda uma cópia do jogo para quando a internet falhar.
 *
 * Para preparar um computador: abrir o jogo com internet, deixar a câmara arrancar e recarregar a página uma
 * vez (na segunda visita também fica guardado o modelo que vê o corpo). A partir daí abre sem internet.
 * Só funciona em HTTPS ou em localhost, como a câmara. Em localhost só se liga com ?guardar no endereço: a
 * desenvolver, era confuso o jogo continuar a abrir com o servidor desligado.
 */
(function () {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (local && !new URLSearchParams(location.search).has('guardar')) return;
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('sw.js');
      const { active } = await navigator.serviceWorker.ready;
      const urls = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map((r) => r.name)];
      active.postMessage({ tipo: 'guardar', urls: [...new Set(urls)].filter((u) => /^https?:/.test(u) && !/peerjs(?!.*\.js)/.test(u)) });
    } catch (erro) { console.warn('Sem cópia para usar sem internet:', erro.message); }
  });
})();
