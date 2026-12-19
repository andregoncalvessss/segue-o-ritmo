/*
 * recordes.js — Melhores resultados guardados no browser (localStorage), como o
 * ranking da v1, mas sem pedir o nome (escrever com gestos seria difícil):
 * guarda-se o melhor valor de cada jogo, por dificuldade e modo.
 *
 * Uso: const r = SOR.recordes.registar('muro', 'media-pe', 820)
 *      → { melhor: 820, anterior: 600, novo: true }
 */
SOR.recordes = (function () {
  const CHAVE = 'segueoritmo2-recordes';

  function ler() {
    try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; }
  }

  function registar(jogo, variante, valor) {
    const todos = ler();
    const id = `${jogo}:${variante}`;
    const anterior = todos[id] || 0;
    const novo = valor > anterior;
    if (novo) {
      todos[id] = valor;
      try { localStorage.setItem(CHAVE, JSON.stringify(todos)); } catch (e) { /* sem localStorage */ }
    }
    return { melhor: Math.max(valor, anterior), anterior, novo: novo && valor > 0 };
  }

  return { registar, melhor: (jogo, variante) => ler()[`${jogo}:${variante}`] || 0 };
})();
