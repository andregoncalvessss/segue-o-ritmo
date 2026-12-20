/*
 * ecra-inteiro.js — Botão de ecrã inteiro (canto superior direito) e tecla F.
 *
 * Porquê um botão próprio: o botão do A-Frame põe em ecrã inteiro só o <canvas>
 * da cena 3D, e tudo o que é HTML por cima (vidas, menus, cursores das mãos, QR)
 * deixa de se ver. Aqui pede-se o ecrã inteiro da PÁGINA (document.documentElement),
 * por isso a cena e o HTML continuam juntos. O botão do A-Frame está desligado
 * no index.html (xr-mode-ui="enabled: false"), e também o atalho dele na tecla F
 * (keyboard-shortcuts), que fazia o mesmo e chocava com este.
 *
 * Nota: o browser só deixa entrar em ecrã inteiro a partir de um clique ou de uma
 * tecla verdadeiros. Por isso este botão fica fora dos ecrãs do menu (as mãos não
 * o "clicam", porque um clique simulado não conta para o browser).
 */
(function () {
  const botao = document.getElementById('btn-ecra-inteiro');
  if (!botao) return;

  const emEcraInteiro = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

  function alternar() {
    if (emEcraInteiro()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      return;
    }
    entrar();
  }

  /** Entra em ecrã inteiro (também usado pelo botão COMEÇAR do ecrã inicial). */
  function entrar() {
    if (emEcraInteiro()) return;
    const raiz = document.documentElement;
    const pedir = raiz.requestFullscreen || raiz.webkitRequestFullscreen;
    if (!pedir) return;
    const resultado = pedir.call(raiz, { navigationUI: 'hide' });
    if (resultado && resultado.catch) resultado.catch(() => { /* recusado pelo browser: fica como está */ });
  }

  function atualizar() {
    const ativo = emEcraInteiro();
    botao.classList.toggle('ativo', ativo);
    const texto = ativo ? 'Sair do ecrã inteiro (F)' : 'Ecrã inteiro (F)';
    botao.title = texto;
    botao.setAttribute('aria-label', texto);
    // A cena 3D ajusta-se ao novo tamanho da janela
    window.dispatchEvent(new Event('resize'));
  }

  botao.addEventListener('click', alternar);
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'f' || e.key === 'F') && !e.repeat && !e.ctrlKey && !e.metaKey) alternar();
  });
  document.addEventListener('fullscreenchange', atualizar);
  document.addEventListener('webkitfullscreenchange', atualizar);
  atualizar();

  SOR.ecraInteiro = { entrar, alternar, get ativo() { return emEcraInteiro(); } };
})();
