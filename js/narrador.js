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
  const nomeDoDia = () => SOR.ranking.JOGOS.find((j) => j.id === SOR.carteira.jogoDoDia).nome.toLowerCase() // SALTO À LUA → Salto à Lua
    .replace(/(^|[ -])(?!(?:à|o|de|das) )(.)/g, (tudo, antes, letra) => antes + letra.toUpperCase());
  const MINUTO = 60000;

  const { capitalizar } = SOR.utils;

  /* ---------------- Ecrãs do menu ---------------- */
  const ECRAS = {
    'ecra-escolha': () => (SOR.camara.falhou ? [`Olá! ${SOR.camara.aviso}. Para jogar com o telemóvel, lê o código QR.`, 0]
      : ['Olá! Para jogar com o corpo, estica o braço esquerdo para o lado. Para jogar com o telemóvel, lê o código QR.', 2 * MINUTO]),
    'ecra-mapa': () => [comComando()
      ? (document.body.classList.contains('comando-inclinar')
        ? 'Estás no mapa. Inclina o telemóvel para conduzir o carro até uma paragem.'
        : 'Estás no mapa. Conduz o carro com o joystick do telemóvel até uma paragem.')
      : 'Estás no mapa. Estica um braço para o lado para conduzir. Com as duas mãos no ar, vês todos os jogos.', 3 * MINUTO],
    'ecra-jogos': () => [`Todos os jogos. ${comComando() ? 'Escolhe um no telemóvel.' : 'Põe a mão em cima de um durante dois segundos.'} Hoje, o jogo ${nomeDoDia()} dá moedas a dobrar!`, MINUTO],
    'ecra-simples': () => (SOR.simples.descanso
      ? ['Já jogaste um bom bocado. Se te apetecer, descansa e bebe água. Continuas quando quiseres.', 0]
      : [comComando() ? 'Escolhe um jogo no telemóvel.' : 'Escolhe um jogo. Põe a mão em cima dele durante dois segundos.', MINUTO]),
    'ecra-amplitude': () => ['Levanta os dois braços até onde conseguires, sem forçar. O jogo adapta-se a ti.', 0],
    'ecra-personagem': () => [comComando()
      ? 'Escolhe a tua personagem no telemóvel e carrega em continuar.'
      : 'Escolhe a tua personagem. Põe a mão em cima de um cartão durante dois segundos.', MINUTO],
    'ecra-carro': () => ['Agora escolhe o carro.', MINUTO],
    'ecra-garagem': () => ['Garagem. Aqui mudas de personagem e de carro, escolhes a dificuldade, gastas as moedas na loja e vês a tua evolução.', 5 * MINUTO],
    'ecra-evolucao': () => [document.getElementById('evolucao-frase').textContent, 0],
    'ecra-espelho': () => ['Espelho mágico! Escolhe um visual e abana as mãos. Se quiseres uma recordação, carrega em fotografia.', MINUTO],
    'ecra-plateia': () => ['Plateia em casa. Manda esta ligação à família: ela vê-te a jogar e bate-te palmas.', MINUTO],
    'ecra-pessoas': () => ['Quem está a jogar? Cada pessoa tem a sua evolução.', MINUTO],
    'ecra-esforco': () => ['Terminaste a sessão! Como te sentes: bem, cansado ou muito cansado?', 0],
    'ecra-loja': () => [comComando()
      ? 'Loja. Escolhe um acessório no telemóvel para o experimentar.'
      : 'Loja. Põe a mão em cima de um acessório para o experimentar.', 5 * MINUTO],
    'ecra-dificuldade': () => [comComando()
      ? 'Escolhe a dificuldade no telemóvel.'
      : 'Escolhe a dificuldade. Põe a mão em cima de um botão durante dois segundos.', 2 * MINUTO],
    'ecra-modo': () => ['Vais jogar de pé ou sentado?', MINUTO],
    'ecra-movimentos': () => [comComando()
      ? 'Escolhe no telemóvel pelo menos três movimentos.'
      : 'Escolhe pelo menos três movimentos. Põe a mão em cima de um cartão durante dois segundos.', 2 * MINUTO],
    'ecra-ranking': () => [comComando()
      ? 'Ranking. Escolhe no telemóvel o jogo que queres ver.'
      : SOR.ranking.vazio ? 'Ranking. Ainda está vazio: joga e o primeiro lugar é teu!'
        : 'Ranking. Põe a mão em cima de um jogo para veres os melhores.', 5 * MINUTO],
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
  const INSTRUCOES = { // jogo: [com o corpo, só com os polegares no telemóvel]
    passeio: ['Bem-vindo a bordo! Sobe os braços quando a argola crescer e baixa-os quando ela encolher. Respira devagar, com ela.', 'Bem-vindo a bordo! Polegares para cima quando a argola crescer, e solta-os quando ela encolher. Respira devagar, com ela.'],
    bombeiros: ['Quando o anel se fechar, levantem os braços ao mesmo tempo! Depois baixem-nos para o salto seguinte.'],
    muro: ['Imita a pose do buraco antes de a parede chegar.', 'Cada polegar é um braço. Faz a pose do buraco antes de a parede chegar.'],
    chuva: ['Apanha com as mãos o que as garras largam. Foge das bombas!', 'Cada polegar é um braço. Apanha o que as garras largam e foge das bombas!'],
    voo: ['Os teus braços são as asas. Inclina-os para virar e levanta os dois para subir.', 'Os polegares são as asas. Inclina-os para virar e levanta os dois para subir.'],
    baliza: ['Estica o braço para o lado da bola. O guarda-redes atira-se para lá!', 'Empurra o polegar para o lado da bola. O guarda-redes atira-se para lá!'],
    maestro: ['Quando o anel se fechar num músico, aponta o braço para ele. Acorda a orquestra toda!', 'Quando o anel se fechar num músico, aponta o polegar para ele. Acorda a orquestra toda!'],
    salada: ['Corta a fruta com golpes de braço. Cuidado com as botas: não são fruta!', 'Corta a fruta com golpes rápidos dos polegares. Cuidado com as botas: não são fruta!'],
    museu: ['Corre no lugar enquanto o guarda está de costas. Quando ele se virar, faz de estátua!', 'Mexe os polegares para correr enquanto o guarda está de costas. Quando ele se virar, não mexas nada!'],
    lua: ['Salta quando tocares no trampolim, ou atira os braços ao ar. Lá em cima, faz a pose do amigo da bolha!', 'Polegares para cima quando tocares no trampolim. Lá em cima, faz a pose do amigo da bolha!'],
    canoa: ['Sobe e desce as mãos, uma de cada vez, para remares no ritmo. Inclina e segura para virar!', 'Polegares para cima, um de cada vez, para remares no ritmo. Segura um para virar!'],
    vidros: ['As tuas mãos são esponjas. Passa-as pela sujidade até o vidro brilhar, e sobe até ao terraço!', 'Cada polegar leva uma esponja. Passa-as pela sujidade até o vidro brilhar, e sobe até ao terraço!'],
    mansao: ['As tuas mãos são lanternas. Aponta os braços para os fantasmas e mantém a luz até os apanhares!', 'Cada polegar é uma lanterna. Aponta a luz para os fantasmas até os apanhares!'],
  };
  function instrucoes(jogo) {
    if (jogo === 'aula') return SOR.aula.parte === 'alongar' ? 'Para acabar, vamos alongar devagar. Faz como a pessoa do lado, sem forçar.'
      : SOR.circuito.vezes < 1 ? 'Da última vez ficaste muito cansado. Hoje vamos com mais calma. Faz como a pessoa do lado.' : 'Vamos aquecer! Faz como a pessoa do lado, ao teu ritmo.';
    if (INSTRUCOES[jogo]) return INSTRUCOES[jogo][comComando() ? 1 : 0];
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
    } else if (jogo === 'ritmo' && h.estado === 'preparar' && comComando()) {
      dizer(`Cada polegar é um braço.${SOR.movimentos.pernas.length ? ' As pernas têm botões ao meio.' : ''}`, { chave: 'ritmo-comando', repetirMs: 0, prioridade: 2 });
    } else if (h.estado === 'memorizar' && antes !== 'pausa' && h.nivel === 1) {
      dizer('Decora a sequência.', { chave: 'ritmo-decora', repetirMs: 0, prioridade: 2 });
    } else if (h.estado === 'repetir' && antes === 'memorizar') {
      dizer(h.nivel === 1 ? 'Agora é a tua vez. Repete pela mesma ordem!' : 'Agora é a tua vez!', { chave: 'ritmo-vez', repetirMs: 0, prioridade: 2 });
    } else if (h.estado === 'pausa-auto') {
      dizer(SOR.camara.porqueNaoVe(), { chave: 'pausa-auto', repetirMs: 5000, prioridade: 2 });
    } else if (h.estado === 'fim') {
      const fala = h.mensagem || 'Fim do jogo.';
      dizer(fala, { chave: 'fim-' + jogo, repetirMs: 0, prioridade: 2 });
      setTimeout(() => { // (o cartão do fim abre logo a seguir a este evento)
        if (SOR.nome.aPedir) dizer('Entraste no ranking! Escreve o teu nome.', { chave: 'nome', repetirMs: 0 });
      }, 50);
    }
  });

  /* ---------------- Níveis (Rua Maluca e Segue o Ritmo) ---------------- */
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
    'ecra-personagem': 'Põe a mão em cima de uma personagem e espera dois segundos. Quando gostares, faz o mesmo em continuar.',
    'ecra-carro': 'Põe a mão em cima de um carro e espera dois segundos. Quando gostares, faz o mesmo em jogar.',
    'ecra-garagem': 'Para escolher, põe a mão em cima de um botão e espera dois segundos.',
    'ecra-loja': 'Põe a mão em cima de um acessório e espera dois segundos. Se gostares, faz o mesmo em comprar.',
    'ecra-dificuldade': 'Para escolher, põe a mão em cima de um botão e espera dois segundos.',
    'ecra-modo': 'Para escolher, põe a mão em cima de um cartão e espera dois segundos.',
    'ecra-movimentos': 'Põe a mão em cima de um movimento e espera dois segundos. Com três ou mais, faz o mesmo em jogar.',
    'ecra-pausa': 'Para continuar, põe a mão em cima do botão continuar e espera dois segundos.',
    'ecra-fim': 'Para escolher, põe a mão em cima de um botão e espera dois segundos.',
    'ecra-simples': 'Levanta uma mão até um dos jogos, no ecrã, e espera dois segundos.',
    'ecra-pessoas': 'Põe a mão em cima do teu nome e espera dois segundos. Para juntar uma pessoa, escreve o nome no teclado.',
    'ecra-plateia': 'Quem estiver ao pé de ti pode ler o código com o telemóvel. Para sair, põe a mão em cima de voltar.',
    'ecra-evolucao': 'Para sair, põe a mão em cima de voltar e espera dois segundos.',
    'ecra-espelho': 'Põe a mão em cima de um visual e espera dois segundos.',
    'ecra-jogos': 'Põe a mão em cima de um jogo e espera dois segundos.',
    'ecra-ranking': 'Para voltar ao mapa, põe a mão em cima do botão mapa e espera dois segundos.',
  };
  /** Alguém pediu ajuda (disse "ajuda": ouvir.js): repete a instrução deste ecrã ou deste jogo. */
  document.addEventListener('sor-ajuda', () => {
    const jogo = Object.keys(anterior).find((j) => !['inativo', 'montra', undefined].includes(anterior[j]));
    const texto = ecraAtual === null ? (jogo === 'ritmo' ? 'Decora os movimentos das cartas e repete-os pela mesma ordem.' : jogo && instrucoes(jogo === 'estrada' ? 'rua' : jogo))
      : (!comComando() && AJUDA[ecraAtual]) || 'Escolhe um dos botões. Também podes dizer o que está escrito nele.';
    if (texto) dizer(texto, { chave: 'ajuda-pedida', repetirMs: 0, prioridade: 2 });
  });
  let ecraAtual = null;
  let ecraDesde = 0;
  document.addEventListener('sor-ecra', (e) => { ecraAtual = e.detail.id; ecraDesde = performance.now(); });
  document.addEventListener('sor-mundo', () => { ecraDesde = performance.now(); }); // o carro mexeu-se
  setInterval(() => {
    if (!AJUDA[ecraAtual] || comComando() || performance.now() - ecraDesde < AJUDA_MS) return;
    ecraDesde = performance.now();
    const voz = SOR.ouvir.ligado && !['ecra-mapa', 'ecra-escolha', 'ecra-pessoas'].includes(ecraAtual) ? ' Também podes dizer o que está escrito nos botões.' : '';
    dizer(AJUDA[ecraAtual] + voz, { chave: 'ajuda-' + ecraAtual, repetirMs: AJUDA_MS });
  }, 3000);

  /* ---------------- Telemóvel ---------------- */
  document.addEventListener('sor-comando-ligado', () => dizer('Telemóvel ligado.', { chave: 'tel', repetirMs: 3000 }));
  // (depois de o jogo dizer "Pausa.": é esta frase que interessa)
  document.addEventListener('sor-comando-desligado', () => setTimeout(() => dizer('O telemóvel desligou-se. Acende o ecrã dele e a ligação volta sozinha.', { chave: 'tel-fora', repetirMs: 0, prioridade: 2 }), 80));
})();
