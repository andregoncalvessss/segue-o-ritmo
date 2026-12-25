/*
 * calmo.js — ECRÃ CALMO: menos tremores, clarões e enfeites a mexer.
 *
 * Porquê: a câmara a tremer e os clarões dão graça ao jogo, mas podem dar tonturas ou dor de cabeça a quem tem o equilíbrio
 * ou a vista mais sensíveis, o que é mais comum com a idade. Muda só a imagem: as regras, os pontos e o ritmo são os mesmos.
 *
 * Liga-se na PAUSA (botão ECRÃ) e fica guardado. Enquanto ninguém escolher, está ligado no modo simples e quando o sistema
 * pede menos movimento (definições de acessibilidade do computador).
 *
 *   SOR.calmo.ativo            está ligado?
 *   SOR.calmo.treme(ate)       a câmara treme agora? (cada jogo diz até quando queria tremer)
 *   SOR.calmo.luz              quanto valem os clarões e as luzes da batida (1 = tudo)
 *   SOR.calmo.alternar()       muda, guarda e emite 'sor-calmo'
 */
SOR.calmo = (function () {
  const CHAVE = 'segueoritmo2-calmo', LUZ = 0.3;
  const sistema = window.matchMedia('(prefers-reduced-motion: reduce)');
  let escolha = null; // null = ninguém escolheu ainda
  try { escolha = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { /* sem localStorage */ }
  let ativo = false;

  function rever() {
    ativo = typeof escolha === 'boolean' ? escolha : sistema.matches || !!(SOR.simples && SOR.simples.ativo);
    document.body.classList.toggle('calmo', ativo); // css/calmo.css
    const b = document.getElementById('btn-pausa-calmo');
    b.textContent = ativo ? 'ECRÃ: CALMO' : 'ECRÃ: ANIMADO';
    b.classList.toggle('desligado', !ativo);
  }
  sistema.addEventListener('change', rever);
  document.addEventListener('sor-simples', rever);
  rever();

  return {
    get ativo() { return ativo; },
    get luz() { return ativo ? LUZ : 1; },
    treme: (ate) => !ativo && performance.now() < ate,
    alternar() {
      escolha = !ativo;
      try { localStorage.setItem(CHAVE, JSON.stringify(escolha)); } catch (e) { /* idem */ }
      rever();
      document.dispatchEvent(new CustomEvent('sor-calmo', { detail: { ativo } }));
    },
  };
})();
