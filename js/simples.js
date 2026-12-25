/*
 * simples.js — MODO SIMPLES: poucas escolhas e letras maiores, para quem joga pela primeira vez.
 *
 * Porquê: o jogo tem 13 mini jogos, um mapa, uma loja e um ranking. Para muitos seniores isso são ecrãs
 * a mais entre o COMEÇAR e o primeiro jogo. No modo simples passa-se logo da escolha corpo/telemóvel
 * para um ecrã com quatro jogos (heurísticas da NN/g: desenho minimalista e prevenção de erros).
 *
 * O que muda enquanto está ligado:
 *   - quatro jogos (config.js, SIMPLES.JOGOS), que se jogam só com os braços, de pé ou sentado;
 *   - dificuldade fácil e, no Segue o Ritmo, só movimentos de braços e menos níveis;
 *   - não há mapa, personagens, loja nem ranking: do fim de um jogo volta-se a este ecrã;
 *   - a voz fala mais devagar e diz o nome do jogo para onde a mão aponta;
 *   - as legendas, as dicas e os cursores das mãos são maiores (body.simples, css/simples.css);
 *   - de vez em quando sugere uma pausa para descansar.
 *
 * Liga-se no ecrã inicial (botão MODO SIMPLES) ou com ?simples no endereço; o botão MAIS JOGOS desliga-o.
 *
 *   SOR.simples.ativo        está ligado?
 *   SOR.simples.ligar(sim)   (chamado pelo main.js)
 *   SOR.simples.abrir()      ao entrar no ecrã
 *   SOR.simples.JOGOS        ids dos quatro jogos
 */
SOR.simples = (function () {
  const $ = (id) => document.getElementById(id);
  const cfg = SOR.config.SIMPLES, JOGOS = Object.keys(cfg.JOGOS);
  const ficha = (id) => SOR.ranking.JOGOS.find((j) => j.id === id);
  const dizer = (texto, op) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, ...op } }));
  let ativo = false;

  /* ---------------- Os quatro cartões ---------------- */
  const cartoes = JOGOS.map((id) => {
    const { nome, cor } = ficha(id);
    const b = SOR.selecao.cartao('jogo', { id, nome, cor }), frase = document.createElement('small');
    frase.textContent = cfg.JOGOS[id];
    b.querySelector('span').append(frase);
    b.setAttribute('aria-label', `${nome}: ${cfg.JOGOS[id]}`);
    $('grelha-simples').appendChild(b);
    return b;
  });

  /** Mostra um jogo no palco: o nome, a frase e o gesto. A voz diz o mesmo a quem aponta para ele. */
  let mostrado = null, descanso = false;
  function mostrar(id, falar) {
    if (id === mostrado) return;
    mostrado = id;
    const { nome, cor } = ficha(id);
    placa(nome, cfg.JOGOS[id], cor);
    $('palco').components['palco-escolha'].mudarCor(cor);
    $('avatar').components['avatar-pose'].acao('demonstrar', { gesto: SOR.lista.gesto(id), ciclo: true });
    if (falar) dizer(`${SOR.utils.capitalizar(nome)}. ${cfg.JOGOS[id]}.`, { chave: `simples-${id}`, repetirMs: 4000 });
  }
  function placa(nome, frase, cor) {
    $('simples-placa').style.setProperty('--cor', cor);
    $('simples-nome').textContent = nome;
    $('simples-frase').textContent = frase;
  }
  for (const evento of ['pointerover', 'apontado', 'focusin']) {
    $('grelha-simples').addEventListener(evento, (e) => { const b = e.target.closest('button'); if (b) mostrar(b.dataset.valor, true); });
  }

  /* ---------------- Descansar ----------------
   * Ao fim de alguns jogos (ou de alguns minutos a mexer-se), sugere uma pausa. Não obriga a nada. */
  let jogados = 0, msAntes = 0;
  document.addEventListener('sor-hud', (e) => { if (ativo && e.detail.estado === 'fim') jogados++; });
  function horaDeDescansar() {
    const { ms } = SOR.progresso.aberta;
    if (jogados < cfg.DESCANSO.JOGOS && ms - msAntes < cfg.DESCANSO.MINUTOS * 60000) return false;
    jogados = 0;
    msAntes = ms;
    return true;
  }

  return {
    JOGOS,
    get ativo() { return ativo; },
    ligar(sim) {
      ativo = !!sim;
      jogados = 0;
      msAntes = SOR.progresso.aberta.ms;
      document.body.classList.toggle('simples', ativo);
      document.dispatchEvent(new CustomEvent('sor-simples', { detail: { ativo } })); // calmo.js
      $('btn-fim-sair').textContent = ativo ? 'OUTRO JOGO' : 'MAPA';
      SOR.registo.anotar('opção', `modo simples ${ativo ? 'ligado' : 'desligado'}`);
    },
    abrir() {
      cartoes.forEach((b, i) => { b.querySelector('img').src = SOR.lista.desenho(JOGOS[i]); });
      const min = Math.floor(SOR.progresso.hoje.ms / 60000);
      $('simples-hoje').textContent = min ? `Hoje já fizeste ${min} ${min === 1 ? 'minuto' : 'minutos'} de exercício` : '';
      mostrado = null;
      mostrar(JOGOS[0], false);
      descanso = horaDeDescansar();
      if (!descanso) return;
      placa('FAZ UMA PAUSA', 'Senta-te e bebe água. Continuas quando quiseres.', '#6fdc7c');
      mostrado = null; // (ao apontar para um jogo, a placa volta a falar dele)
    },
    /** O ecrã abriu com a sugestão de descansar? (é o que a voz diz: narrador.js) */
    get descanso() { return descanso; },
  };
})();
