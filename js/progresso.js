/*
 * progresso.js — Exercício de hoje e da última semana (guardado só neste browser).
 *
 * Para quem joga para se mexer (o público-alvo são seniores), ver "hoje já fiz 8
 * minutos" dá motivação e uma meta concreta. Conta-se:
 *   - tempo a jogar com o corpo: o tempo em 'jogar' de cada mini jogo
 *     (a Rua Maluca só conta quando se joga com gestos, não com o telemóvel);
 *   - movimentos reconhecidos: evento 'sor-movimento', emitido pelos jogos
 *     (um passo ou mudança de coluna, uma parede passada, uma coisa apanhada).
 * Mostra-se num cartão no mapa: minutos e movimentos de hoje, uma barra até ao
 * objetivo diário (PROGRESSO.OBJETIVO_MIN) e uma barra por dia da última semana.
 * Ao chegar ao objetivo, a voz dá os parabéns e o jogador ganha moedas (uma vez por dia).
 *
 * Privacidade: os dados ficam no localStorage deste browser; nada é enviado.
 */
SOR.progresso = (function () {
  const CHAVE = 'segueoritmo2-progresso';
  const cfg = () => SOR.config.PROGRESSO;
  const $ = (id) => document.getElementById(id);
  const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']; // domingo … sábado

  let dados = {};
  try { dados = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { dados = {}; }

  function chaveDia(d = new Date()) {
    const z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  }
  function dia(chave = chaveDia()) { return dados[chave] || (dados[chave] = { ms: 0, movimentos: 0 }); }

  function guardar() {
    const chaves = Object.keys(dados).sort();
    while (chaves.length > 60) delete dados[chaves.shift()]; // guarda só os últimos 60 dias
    try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) { /* sem localStorage */ }
  }

  /* ---------------- Tempo a jogar com o corpo ---------------- */
  let aJogarDesde = null;

  function contaComoExercicio(jogo) {
    if (jogo !== 'estrada') return true; // Muro e Chuva jogam-se sempre com o corpo
    const el = document.getElementById('jogo-estrada');
    return !el || el.getAttribute('jogo-estrada').controlo !== 'comando';
  }

  /** Soma ao dia o tempo desde a última vez (e continua a contar se ainda estiver a jogar). */
  function somarTempo(continuar) {
    if (aJogarDesde === null) return;
    const agora = performance.now();
    dia().ms += Math.min(agora - aJogarDesde, 15000); // (um salto grande = separador em segundo plano)
    aJogarDesde = continuar ? agora : null;
    verificarObjetivo();
    guardar();
  }

  document.addEventListener('sor-hud', (e) => {
    const h = e.detail;
    if (h.estado === 'jogar' && contaComoExercicio(h.jogo)) {
      if (aJogarDesde === null) aJogarDesde = performance.now();
    } else if (h.estado !== 'jogar') {
      somarTempo(false);
    }
  });
  // Vai guardando enquanto se joga (se a janela fechar, perde-se no máximo 5 s)
  setInterval(() => somarTempo(true), 5000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) somarTempo(false); });

  /* ---------------- Movimentos ---------------- */
  document.addEventListener('sor-movimento', () => {
    dia().movimentos++;
    guardar();
  });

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
    /** Para testes e para recomeçar: apaga o registo deste browser. */
    apagar() { dados = {}; guardar(); mostrar(); },
  };
})();
