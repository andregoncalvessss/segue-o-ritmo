/*
 * voz.js — Instruções faladas em português (síntese de voz do browser) com legenda.
 *
 * Porquê: o jogador está a 2 m do ecrã e muitos seniores leem mal letras pequenas
 * ao longe. Ouvir "afasta-te um pouco" ou "braços no ar" ajuda a perceber o que
 * fazer sem ter de ler. A legenda mostra a mesma frase no fundo do ecrã, para quem
 * ouve mal (e para quando a sala tem barulho).
 *
 *  - Usa a Web Speech API (speechSynthesis), que vem com o browser e funciona sem
 *    internet. Escolhe uma voz pt-PT se existir (ex.: "Joana" no Mac, "Helia" no
 *    Windows); senão, outra voz portuguesa; senão, a voz por omissão.
 *  - O browser só deixa falar depois de um clique ou de uma tecla na página
 *    (o mesmo que o som). O ecrã inicial (botão COMEÇAR) trata disso.
 *  - Ligar/desligar: botão do canto (balão), botão VOZ na pausa ou tecla V.
 *    A escolha fica guardada no browser (localStorage).
 *
 * Uso pelos outros módulos (sem dependerem deste ficheiro):
 *   document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto: 'Braços no ar!' } }))
 * Opções no detail: chave (frases com a mesma chave não se repetem antes de
 * VOZ.REPETIR_MS), prioridade (1 normal, 2 importante: interrompe a frase atual),
 * repetirMs (substitui VOZ.REPETIR_MS), semLegenda.
 */
SOR.voz = (function () {
  const cfg = () => SOR.config.VOZ;
  const CHAVE = 'segueoritmo2-voz';
  const sintese = window.speechSynthesis || null;

  const velocidade = () => (SOR.simples && SOR.simples.ativo ? SOR.config.SIMPLES.VOZ_VELOCIDADE : cfg().VELOCIDADE);

  let ligada = true;
  try { ligada = localStorage.getItem(CHAVE) !== 'desligada'; } catch (e) { /* sem localStorage */ }

  let vozPt = null;          // SpeechSynthesisVoice escolhida
  let atual = null;          // { prioridade } da frase a ser dita
  const ditas = {};          // chave → performance.now() da última vez
  let temporizadorLegenda = null;

  /* ---------------- Escolher a voz ---------------- */
  function escolherVoz() {
    if (!sintese) return;
    const vozes = sintese.getVoices();
    const lang = (v) => (v.lang || '').replace('_', '-').toLowerCase();
    vozPt = vozes.find((v) => lang(v) === 'pt-pt') ||
      vozes.find((v) => lang(v).startsWith('pt')) || null;
  }
  if (sintese) {
    escolherVoz();
    // As vozes chegam mais tarde em alguns browsers (Chrome): evento voiceschanged
    if ('onvoiceschanged' in sintese) sintese.addEventListener('voiceschanged', escolherVoz);
  }

  /** O browser já deixa falar? (precisa de um clique ou tecla antes) */
  function podeFalar() {
    if (!sintese) return false;
    const ua = navigator.userActivation;
    return !ua || ua.hasBeenActive;
  }

  /* ---------------- Legenda ---------------- */
  const legenda = document.getElementById('legenda');
  function mostrarLegenda(texto) {
    if (!legenda) return;
    clearTimeout(temporizadorLegenda);
    legenda.textContent = texto.replace(/-(?=\p{L})/gu, '-\u2060'); // (para a linha não partir em "inclina-os")
    legenda.classList.add('visivel');
    // Fica pelo menos LEGENDA_MIN_MS, ou o tempo aproximado de a dizer (~14 caracteres/s)
    const duracao = Math.max(cfg().LEGENDA_MIN_MS, texto.length * 75 / velocidade());
    temporizadorLegenda = setTimeout(esconderLegenda, duracao);
  }
  function esconderLegenda() { if (legenda) legenda.classList.remove('visivel'); }

  /* ---------------- Falar ---------------- */
  /** Tira emojis e símbolos que a voz leria de forma estranha ("estrela branca"…). */
  function limpar(texto) {
    return String(texto)
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '')
      .replace(/\s+·\s+/g, '. ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function dizer(texto, op = {}) {
    if (!ligada) return;
    const frase = limpar(texto);
    if (!frase) return;
    const agora = performance.now();
    const chave = op.chave || frase;
    const repetir = op.repetirMs !== undefined ? op.repetirMs : cfg().REPETIR_MS;
    if (ditas[chave] !== undefined && agora - ditas[chave] < repetir) return;
    const prioridade = op.prioridade || 1;
    // Uma frase importante a meio não é cortada por uma normal. (Se o browser "prender" a voz
    // e nunca avisar o fim, ao fim de 12 s a frase antiga deixa de contar.)
    if (atual && sintese && sintese.speaking && atual.prioridade > prioridade && agora - atual.desde < 12000) return;
    ditas[chave] = agora;
    if (!op.semLegenda) mostrarLegenda(frase);
    if (!podeFalar()) return;

    const u = new SpeechSynthesisUtterance(frase);
    u.lang = vozPt ? vozPt.lang : 'pt-PT';
    if (vozPt) u.voice = vozPt;
    u.rate = velocidade();
    u.pitch = cfg().TOM;
    // Guardar a frase em `atual` também evita um erro conhecido do Chrome: se o objeto da
    // frase for apagado da memória a meio, o fim (onend) nunca chega.
    const registo = { prioridade, desde: agora, u };
    u.onend = u.onerror = () => { if (atual === registo) { atual = null; avisar(null); } };
    atual = registo;
    avisar(frase);
    // cancel() + speak() seguidos falham em alguns browsers: dá-se um instante entre os dois
    if (sintese.speaking || sintese.pending) {
      sintese.cancel();
      setTimeout(() => { if (atual === registo && ligada) sintese.speak(u); }, 60);
    } else {
      sintese.speak(u);
    }
  }

  /** Os comandos de voz (ouvir.js) têm de saber o que o jogo está a dizer, para não o ouvirem a ele. */
  function avisar(texto) { document.dispatchEvent(new CustomEvent('sor-voz-fala', { detail: { texto } })); }

  function calar() {
    if (atual) avisar(null);
    atual = null;
    if (sintese) sintese.cancel();
    esconderLegenda();
  }

  /* ---------------- Ligar / desligar ---------------- */
  function definirLigada(valor) {
    ligada = !!valor;
    try { localStorage.setItem(CHAVE, ligada ? 'ligada' : 'desligada'); } catch (e) { /* sem localStorage */ }
    if (!ligada) calar();
    atualizarBotao();
    document.dispatchEvent(new CustomEvent('sor-voz-mudou', { detail: { ligada } }));
    if (ligada) dizer('Voz ligada.', { repetirMs: 0 });
  }

  function atualizarBotao() {
    const b = document.getElementById('btn-voz');
    if (!b) return;
    b.classList.toggle('desligado', !ligada);
    const texto = !sintese ? 'Este browser não tem voz'
      : ligada ? 'Desligar a voz (V)' : 'Ligar a voz (V)';
    b.title = texto;
    b.setAttribute('aria-label', texto);
    if (!sintese) b.disabled = true;
  }

  const botao = document.getElementById('btn-voz');
  if (botao) botao.addEventListener('click', () => definirLigada(!ligada));
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'v' || e.key === 'V') && !e.repeat && !e.ctrlKey && !e.metaKey) definirLigada(!ligada);
  });
  document.addEventListener('sor-voz', (e) => dizer(e.detail.texto, e.detail));
  atualizarBotao();

  return {
    dizer,
    calar,
    alternar() { definirLigada(!ligada); },
    get ligada() { return ligada; },
    get disponivel() { return !!sintese; },
    get nomeVoz() { return vozPt ? `${vozPt.name} (${vozPt.lang})` : null; },
  };
})();
