/*
 * carteira.js — As moedas do jogador: ganham-se nos jogos e gastam-se na loja da Garagem.
 *
 *   SOR.carteira.total        quantas há
 *   SOR.carteira.juntar(5)    ganhou 5
 *   SOR.carteira.gastar(30)   paga 30: devolve false (e não tira nada) se não chegarem
 *   SOR.carteira.apagar()     volta a zero
 *   SOR.carteira.jogoDoDia    id do jogo que hoje dá moedas a dobrar: um por dia, pela ordem da lista
 *   SOR.carteira.vezes(id)    quantas vezes valem as moedas desse jogo hoje (1 ou 2)
 *
 * Onde se ganham (config.js, MOEDAS): as apanhadas na Rua Maluca, as estrelas dos outros jogos e o
 * objetivo de exercício de cada dia.
 *
 * Avisa com 'sor-moedas' { total, mais }. Os elementos com a classe "total-moedas" mostram sempre o
 * total. Guardado só neste browser (localStorage).
 */
SOR.carteira = (function () {
  const CHAVE = 'segueoritmo2-moedas';
  let total = 0;
  try { total = Math.max(0, Math.floor(+localStorage.getItem(CHAVE)) || 0); } catch (e) { /* sem localStorage */ }

  function mostrar(saltar) {
    for (const el of document.querySelectorAll('.total-moedas')) {
      el.textContent = total;
      const caixa = el.closest('.moedas');
      if (!saltar || !caixa) continue;
      caixa.classList.remove('salta'); void caixa.offsetWidth; caixa.classList.add('salta');
    }
  }
  function mudar(mais) {
    total = Math.max(0, total + mais);
    try { localStorage.setItem(CHAVE, total); } catch (e) { /* sem localStorage */ }
    mostrar(true);
    document.dispatchEvent(new CustomEvent('sor-moedas', { detail: { total, mais } }));
  }

  function jogoDoDia() {
    const jogos = SOR.ranking.JOGOS.filter((j) => j.id !== 'geral'), hoje = new Date();
    const dia = Math.round(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) / 864e5); // (o dia do calendário de quem joga)
    return jogos[dia % jogos.length].id;
  }

  document.addEventListener('DOMContentLoaded', () => mostrar(false));

  return {
    get total() { return total; },
    juntar(n) { if (n > 0) mudar(Math.round(n)); },
    gastar(n) {
      if (n > total) return false;
      mudar(-n);
      return true;
    },
    apagar() { mudar(-total); },
    get jogoDoDia() { return jogoDoDia(); },
    vezes(id) { return id === jogoDoDia() ? SOR.config.MOEDAS.DIA : 1; },
  };
})();
