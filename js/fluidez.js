/*
 * fluidez.js — A que velocidade correu cada partida, para o registo dos testes (registo.js) e para o painel de debug (tecla D).
 *
 * Serve para saber, com números, se o jogo aguentou o computador e a câmara de cada teste: imagens por segundo, quantas
 * chegaram atrasadas, deteções do corpo por segundo, quanto demora cada deteção e em que parte do tempo o jogador se via.
 * Só conta enquanto se joga (nem pausas, nem contagens, nem menus). Não guarda imagens.
 *
 *   SOR.fluidez.desenhou(ms, lento)   chamado por desempenho.js a cada imagem desenhada
 *   SOR.fluidez.agora                 { imagens, demora }: imagens por segundo e ms por deteção, neste momento
 */
SOR.fluidez = (function () {
  const MIN_MS = 5000; // partidas mais curtas do que isto não dizem nada
  let m = null, aContar = false, ritmo = 60;

  const comCamara = () => SOR.detetorPose.aCorrer && !document.body.classList.contains('modo-comando');
  const novo = (jogo) => ({ jogo, ms: 0, imagens: 0, lentas: 0, poses: 0, vistas: 0, demora: 0 });

  function acabar() {
    if (m && m.ms >= MIN_MS) {
      const s = m.ms / 1000, partes = [`${(m.imagens / s).toFixed(0)} imagens/s`, `${((100 * m.lentas) / m.imagens).toFixed(0)}% atrasadas`];
      if (m.poses) partes.push(`${(m.poses / s).toFixed(0)} deteções/s`, `${(m.demora / m.poses).toFixed(0)} ms por deteção`, `${((100 * m.vistas) / m.poses).toFixed(0)}% do tempo à vista`);
      SOR.registo.anotar('desempenho', `${m.jogo}: ${partes.join(', ')}`);
    }
    m = null;
    aContar = false;
  }

  document.addEventListener('sor-hud', ({ detail: h }) => {
    const jogo = h.jogo === 'estrada' ? 'rua' : h.jogo;
    if (SOR.utils.aJogar(h.estado)) {
      if (!m || m.jogo !== jogo) { acabar(); m = novo(jogo); }
      aContar = true;
    } else if (m && m.jogo === jogo) {
      aContar = false;
      if (['fim', 'inativo', 'montra'].includes(h.estado)) acabar();
    }
  });
  document.addEventListener('sor-pose', (e) => {
    if (!aContar || !comCamara()) return;
    m.poses++;
    m.demora += SOR.detetorPose.demora;
    if (e.detail.pose) m.vistas++;
  });

  return {
    desenhou(ms, lento) {
      ritmo += (1000 / ms - ritmo) * 0.05;
      if (!aContar) return;
      m.ms += ms;
      m.imagens++;
      if (lento) m.lentas++;
    },
    get agora() { return { imagens: ritmo, demora: SOR.detetorPose.demora }; },
  };
})();
