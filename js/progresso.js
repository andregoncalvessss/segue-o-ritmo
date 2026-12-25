/*
 * progresso.js — Exercício de hoje e da última semana (guardado só neste browser).
 *
 * Para quem joga para se mexer (o público-alvo são seniores), ver "hoje já fiz 8
 * minutos" dá motivação e uma meta concreta. Conta-se:
 *   - tempo a jogar com o corpo: o tempo a jogar de cada mini jogo (utils.js, aJogar);
 *   - movimentos reconhecidos: evento 'sor-movimento', emitido pelos jogos
 *     (um passo ou mudança de coluna, uma parede passada, uma coisa apanhada).
 * Com o telemóvel não se conta nada, em nenhum jogo: mexer os polegares não é exercício.
 * Mostra-se num cartão no mapa: minutos e movimentos de hoje, uma barra até ao
 * objetivo diário (PROGRESSO.OBJETIVO_MIN) e uma barra por dia da última semana.
 * Guarda também as sessões guiadas e o ponto mais alto de cada braço: ver evolucao.js.
 * Ao chegar ao objetivo, a voz dá os parabéns e o jogador ganha moedas (uma vez por dia).
 *
 * Privacidade: os dados ficam no localStorage deste browser; nada é enviado.
 */
SOR.progresso = (function () {
  const CHAVE = 'segueoritmo2-progresso';
  const cfg = () => SOR.config.PROGRESSO;
  const $ = (id) => document.getElementById(id);
  const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']; // domingo … sábado

  let dados = {}, chave = CHAVE; // (cada pessoa tem a sua: pessoas.js)
  function carregar() {
    chave = CHAVE + (SOR.pessoas.atual ? `:${SOR.pessoas.atual}` : '');
    try { dados = JSON.parse(localStorage.getItem(chave)) || {}; } catch (e) { dados = {}; }
  }
  carregar();

  function chaveDia(d = new Date()) {
    const z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  }
  function dia(k = chaveDia()) { return dados[k] || (dados[k] = { ms: 0, movimentos: 0 }); }

  function guardar() {
    const chaves = Object.keys(dados).sort();
    while (chaves.length > cfg().DIAS_GUARDADOS) delete dados[chaves.shift()];
    try { localStorage.setItem(chave, JSON.stringify(dados)); } catch (e) { /* sem localStorage */ }
  }

  /* ---------------- Tempo a jogar com o corpo ---------------- */
  let aJogarDesde = null;
  const aberta = { ms: 0, movimentos: 0 }; // desde que a página abriu: não volta a zero à meia-noite, como o dia

  const comOCorpo = () => !document.body.classList.contains('modo-comando');

  /** Soma ao dia o tempo desde a última vez (e continua a contar se ainda estiver a jogar). */
  function somarTempo(continuar) {
    if (aJogarDesde === null) return;
    const agora = performance.now();
    const mais = Math.min(agora - aJogarDesde, 15000); // (um salto grande = separador em segundo plano)
    dia().ms += mais;
    aberta.ms += mais;
    aJogarDesde = continuar ? agora : null;
    verificarObjetivo();
    guardar();
  }

  document.addEventListener('sor-hud', (e) => {
    if (!SOR.utils.aJogar(e.detail.estado)) somarTempo(false);
    else if (aJogarDesde === null && comOCorpo()) aJogarDesde = performance.now();
  });
  // Vai guardando enquanto se joga (se a janela fechar, perde-se no máximo 5 s)
  setInterval(() => somarTempo(true), 5000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) somarTempo(false); });

  /* ---------------- Movimentos ---------------- */
  document.addEventListener('sor-comando-ligado', () => somarTempo(false)); // passou para o telemóvel a meio
  document.addEventListener('sor-movimento', () => {
    if (!comOCorpo()) return;
    dia().movimentos++;
    aberta.movimentos++;
    guardar();
  });

  /* ---------------- Até onde chega cada braço ----------------
   * O ponto mais alto de cada mão durante os jogos (graus: 0 caída, 90 à altura do ombro, 180 na vertical), para ver a
   * evolução (evolucao.js). Conta o que a câmara viu, sem a ajuda do amplitude.js, e só se se mantiver em várias
   * imagens seguidas: uma leitura errada não pode ficar como o melhor do dia. */
  const vistos = [[], []];
  document.addEventListener('sor-pose', (e) => {
    const { crua } = e.detail;
    if (aJogarDesde === null || !crua || SOR.detetorPose.acompanhado || SOR.detetorPose.aDois) return;
    ['left', 'right'].forEach((lado, i) => {
      const o = crua[`${lado}_shoulder`], p = crua[`${lado}_wrist`], fila = vistos[i];
      if (!o || !p || o.confidence < cfg().BRACO_CONFIANCA || p.confidence < cfg().BRACO_CONFIANCA) { fila.length = 0; return; }
      const a = SOR.amplitude.angulo(o, p, i ? -1 : 1);
      fila.push(a > 90 ? 180 - a : a < -90 ? -180 - a : a); // (com a mão para dentro, conta a altura dela)
      if (fila.length > cfg().BRACO_IMAGENS) fila.shift();
      if (fila.length < cfg().BRACO_IMAGENS) return;
      const grau = Math.round(Math.min(...fila) + 90), d = dia(); // (o mais baixo da fila: aguentou-se lá)
      d.bracos = d.bracos || [null, null];
      if (grau > (d.bracos[i] || 0)) d.bracos[i] = grau;
    });
  });

  /* ---------------- Sessões guiadas (circuito.js) ---------------- */
  document.addEventListener('sor-sessao', (e) => {
    if (e.detail.fase !== 'feita') return;
    dia().sessoes = (dia().sessoes || 0) + 1;
    guardar();
  });
  /** Como a pessoa se sentiu no fim de uma sessão: 1 bem, 2 cansada, 3 muito cansada (fica a última resposta do dia). */
  function registarEsforco(n) {
    dia().esforco = n;
    guardar();
    document.dispatchEvent(new CustomEvent('sor-esforco', { detail: { n } }));
  }
  const ultimoEsforco = (n) => { const k = ultimosDias(n).find((c) => dados[c] && dados[c].esforco); return k ? dados[k].esforco : null; };
  /** As últimas n chaves de dias, de hoje para trás. */
  const ultimosDias = (n) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return chaveDia(d); });

  // Mudou a pessoa: o tempo que estava a contar ainda é da anterior
  document.addEventListener('sor-pessoa', () => { somarTempo(false); carregar(); mostrar(); });

  /* ---------------- Objetivo diário ---------------- */
  function verificarObjetivo() {
    const d = dia();
    if (d.parabens || d.ms < cfg().OBJETIVO_MIN * 60000) return;
    d.parabens = true;
    SOR.carteira.juntar(SOR.config.MOEDAS.OBJETIVO);
    document.dispatchEvent(new CustomEvent('sor-voz', { detail: {
      texto: `Parabéns! Hoje já fizeste ${cfg().OBJETIVO_MIN} minutos de exercício. Ganhaste ${SOR.config.MOEDAS.OBJETIVO} moedas.`, chave: 'objetivo', repetirMs: 0,
    } }));
    document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo: 'perfeito', texto: 'OBJETIVO!' } }));
  }

  /* ---------------- Cartão no mapa ---------------- */
  function textoMinutos(ms) {
    const min = ms / 60000;
    return min < 1 ? (ms > 0 ? '<1' : '0') : String(Math.floor(min));
  }

  function mostrar() {
    if (!$('progresso-hoje')) return;
    const d = dia();
    const objetivoMs = cfg().OBJETIVO_MIN * 60000;
    $('prog-min').textContent = textoMinutos(d.ms);
    $('prog-mov').textContent = d.movimentos;
    $('prog-barra').style.width = `${Math.min(100, Math.round(d.ms / objetivoMs * 100))}%`;
    $('prog-objetivo').innerHTML = d.ms >= objetivoMs ? 'Objetivo de hoje cumprido! 🎉' : `Objetivo: ${cfg().OBJETIVO_MIN} min <i class="icone-moeda"></i><b>+${SOR.config.MOEDAS.OBJETIVO}</b>`;
    $('progresso-hoje').classList.toggle('cumprido', d.ms >= objetivoMs);

    // Últimos 7 dias (hoje à direita)
    const semana = [];
    for (let i = 6; i >= 0; i--) {
      const data = new Date();
      data.setDate(data.getDate() - i);
      const reg = dados[chaveDia(data)];
      semana.push({ letra: LETRAS[data.getDay()], ms: reg ? reg.ms : 0, hoje: i === 0 });
    }
    const max = Math.max(objetivoMs, ...semana.map((s) => s.ms));
    $('prog-semana').innerHTML = semana.map((s) =>
      `<span class="dia${s.hoje ? ' hoje' : ''}${s.ms >= objetivoMs ? ' cumprido' : ''}" title="${textoMinutos(s.ms)} min">` +
      `<i style="height:${Math.max(s.ms > 0 ? 8 : 3, Math.round(s.ms / max * 100))}%"></i><b>${s.letra}</b></span>`).join('');
  }
  document.addEventListener('sor-ecra', (e) => { if (e.detail.id === 'ecra-mapa') { somarTempo(false); mostrar(); } });

  return {
    mostrar,
    get hoje() { return { ...dia() }; },
    get aberta() { return { ...aberta }; },
    registarEsforco, ultimoEsforco,
    sessoesDaSemana: () => ultimosDias(7).reduce((s, k) => s + ((dados[k] && dados[k].sessoes) || 0), 0),
    /** Para testes e para recomeçar: apaga o registo deste browser. */
    apagar() { dados = {}; guardar(); mostrar(); },
  };
})();
