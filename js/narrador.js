/*
 * narrador.js — O que a voz diz em cada momento (o "como" está em voz.js).
 *
 * Não muda nada no jogo: só escuta os eventos que os outros módulos já emitem e
 * pede frases curtas à voz. Assim as falas ficam todas num só sítio, fáceis de
 * rever e de traduzir, e o resto do código não depende da voz.
 *
 *   'sor-ecra'             ecrã do menu que se abriu        → o que fazer nele
 *   'sor-mundo' (zona)     o carro chegou a uma paragem     → nome e como entrar
 *   'sor-hud'              estado de um mini jogo mudou     → instruções, pausa, resultado
 *   'sor-flash'            mensagem grande ("NÍVEL 2!")     → só os níveis
 *   'sor-comando-ligado'   o telemóvel ligou-se / desligou-se
 *
 * Regras: frases curtas, uma ideia de cada vez, sem repetir a mesma frase a cada
 * visita (cada frase tem uma "chave" e um tempo mínimo entre repetições).
 */
(function () {
  const dizer = (texto, op = {}) => SOR.voz && SOR.voz.dizer(texto, op);
  const comComando = () => document.body.classList.contains('modo-comando');
  const MINUTO = 60000;

  /** "RUA MALUCA" → "Rua Maluca" (algumas vozes soletram palavras em maiúsculas). */
  function capitalizar(texto) {
    return texto.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, esp, l) => esp + l.toUpperCase());
  }

  /* ---------------- Ecrãs do menu ---------------- */
  const ECRAS = {
    'ecra-escolha': () => ['Olá! Para jogar com o corpo, estica o braço esquerdo para o lado. ' +
      'Para jogar com o telemóvel, lê o código QR.', 2 * MINUTO],
    'ecra-mapa': () => [comComando()
      ? (document.body.classList.contains('comando-inclinar')
        ? 'Estás no mapa. Inclina o telemóvel para conduzir o carro até uma paragem.'
        : 'Estás no mapa. Conduz o carro com o joystick do telemóvel até uma paragem.')
      : 'Estás no mapa. Estica um braço para o lado para conduzir o carro até uma paragem.', 3 * MINUTO],
    'ecra-dificuldade': () => [comComando()
      ? 'Escolhe a dificuldade no telemóvel.'
      : 'Escolhe a dificuldade. Põe a mão em cima de um botão durante dois segundos.', 2 * MINUTO],
    'ecra-modo': () => ['Vais jogar de pé ou sentado?', MINUTO],
    'ecra-pausa': () => ['Pausa.', 0],
  };

  document.addEventListener('sor-ecra', (e) => {
    // A fala do ecrã anterior já não se aplica (exceto no fim do jogo: o resultado
    // é dito mesmo antes de o ecrã do fim abrir, e não deve ser cortado)
    if (e.detail.id && e.detail.id !== 'ecra-fim' && SOR.voz) SOR.voz.calar();
    const f = ECRAS[e.detail.id];
    if (!f) return;
    const [texto, repetirMs] = f();
    dizer(texto, { chave: 'ecra-' + e.detail.id, repetirMs });
  });

  /* ---------------- Paragens do mapa ---------------- */
  document.addEventListener('sor-mundo', (e) => {
    const m = e.detail;
    if (m.tipo !== 'zona' || !m.zona) return;
    const z = m.zona;
    const acao = z.bloqueada ? 'Em breve.' : comComando() ? 'Carrega em Entrar.' : 'Fica parado para entrar.';
    dizer(`${capitalizar(z.nome)}. ${acao}`, { chave: 'zona-' + z.id, repetirMs: 20000 });
  });

  /* ---------------- Mini jogos ---------------- */
  function instrucoes(jogo) {
    if (jogo === 'muro') return 'Imita a pose do buraco antes de a parede chegar.';
    if (jogo === 'chuva') return 'Apanha as moedas e as frutas com as mãos. Foge das bombas!';
    const el = document.getElementById('jogo-estrada');
    const d = el ? el.getAttribute('jogo-estrada') : {};
    if (d.controlo === 'comando') return 'Seta para cima para avançar. Setas dos lados para mudar de coluna.';
    if (d.modo === 'sentado') return 'Levanta um braço para avançar. Inclina o corpo para mudar de coluna.';
    return 'Levanta um joelho para avançar. Dá um passo para o lado para mudar de coluna.';
  }

  const anterior = {};
  document.addEventListener('sor-hud', (e) => {
    const h = e.detail;
    const antes = anterior[h.jogo];
    anterior[h.jogo] = h.estado;
    if (h.estado === antes) return;
    const jogo = h.jogo === 'estrada' ? 'rua' : h.jogo;

    if (h.estado === 'contagem' && ['preparar', 'inativo', undefined].includes(antes)) {
      dizer(instrucoes(jogo), { chave: 'instr-' + jogo + (comComando() ? '-c' : ''), repetirMs: 0, prioridade: 2 });
    } else if (h.estado === 'pausa-auto') {
      dizer('Não te vejo. Volta para a frente da câmara.', { chave: 'pausa-auto', repetirMs: 5000, prioridade: 2 });
    } else if (h.estado === 'fim') {
      dizer(h.mensagem || 'Fim do jogo.', { chave: 'fim-' + jogo, repetirMs: 0, prioridade: 2 });
    }
  });

  /* ---------------- Níveis da Rua Maluca ---------------- */
  document.addEventListener('sor-flash', (e) => {
    const m = /N[ÍI]VEL\s+(\d+)/.exec(e.detail.texto || '');
    if (m) dizer(`Nível ${m[1]}!`, { chave: 'nivel', repetirMs: 0, prioridade: 2 });
  });

  /* ---------------- Ajuda quando o jogador não avança ----------------
   * Nos menus com gestos, se o ecrã não muda durante AJUDA_MS, repete a instrução de
   * forma mais concreta (heurística da NN/g: ajuda e documentação no momento em que faz falta). */
  const AJUDA_MS = 25000;
  const AJUDA = {
    'ecra-escolha': 'Para jogar com o corpo, estica o braço esquerdo para o lado, à altura do ombro, e espera um pouco.',
    'ecra-mapa': 'Para conduzir, estica um braço para o lado, à altura do ombro. Para entrar numa paragem, fica parado em cima dela.',
    'ecra-dificuldade': 'Para escolher, põe a mão em cima de um botão e espera dois segundos.',
    'ecra-modo': 'Para escolher, põe a mão em cima de um cartão e espera dois segundos.',
    'ecra-pausa': 'Para continuar, põe a mão em cima do botão continuar e espera dois segundos.',
    'ecra-fim': 'Para jogar outra vez, põe a mão em cima do botão e espera dois segundos.',
  };
  let ecraAtual = null;
  let ecraDesde = 0;
  document.addEventListener('sor-ecra', (e) => { ecraAtual = e.detail.id; ecraDesde = performance.now(); });
  document.addEventListener('sor-mundo', () => { ecraDesde = performance.now(); }); // o carro mexeu-se
  setInterval(() => {
    if (!AJUDA[ecraAtual] || comComando() || performance.now() - ecraDesde < AJUDA_MS) return;
    ecraDesde = performance.now();
    dizer(AJUDA[ecraAtual], { chave: 'ajuda-' + ecraAtual, repetirMs: AJUDA_MS });
  }, 3000);

  /* ---------------- Telemóvel ---------------- */
  document.addEventListener('sor-comando-ligado', () => dizer('Telemóvel ligado.', { chave: 'tel', repetirMs: 3000 }));
  document.addEventListener('sor-comando-desligado', () => dizer('O telemóvel desligou-se.', { chave: 'tel', repetirMs: 3000 }));
})();
