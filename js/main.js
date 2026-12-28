/*
 * main.js — Arranque, fluxo entre ecrãs e mini jogos, e HUD.
 *
 * Fluxo:
 *   Início (COMEÇAR: liga som, voz e ecrã inteiro)
 *   Escolha ─ gestos (braço esquerdo de lado) ─┐
 *           └ comando (telemóvel lê o QR) ─────┴→ MAPA (mundo 3D com o carro)
 *   No mapa, cada paragem leva a:  Um mini jogo → fim (outra vez | mapa)
 *                                  Segue o Ritmo → escolher os movimentos → jogo → fim
 *                                  Garagem → loja | personagem → carro | dificuldade → modo → mapa
 *                                  Ranking → mapa
 *   No fim de um jogo, se os pontos chegarem ao ranking: nome (nome.js) → ranking → outra vez | mapa
 *                                  Instruções → mapa
 *   Pausa durante o jogo: botão ❚❚ do telemóvel, ou as duas mãos no ar 2 s.
 *   Se o telemóvel se desligar a meio, o jogo espera por ele em pausa.
 *
 *   MODO SIMPLES (simples.js): Início → Escolha → quatro jogos → fim (outra vez | outro jogo), sem mapa.
 *
 * Duas formas de controlar TUDO (modoControlo):
 *   'gestos'  — corpo: carro com os braços, jogo com joelhos/braços, menus com a mão (hover 2 s)
 *   'comando' — telemóvel: carro com o joystick, jogo com ◀ ▶ ▲, menus com botões no telemóvel
 *               (os botões de cada ecrã são enviados para o telemóvel, com as imagens)
 *
 * Cena 3D por trás de cada ecrã:
 *   'espelho'  ecrãs de menu: o boneco de frente imita o jogador (cenários em js/selecao.js)
 *   'mapa'     o mundo com o carro (mundo.js)
 *   'jogo'     a jogar (estrada.js, boneco de costas)
 *
 * Opções no endereço: ?simular (poses falsas) · ?dificuldade=facil|media|dificil · ?sentado
 *                     ?simples (o Enter e as mãos no ar começam no modo simples)
 *                     ?janela (o COMEÇAR não põe a página em ecrã inteiro)
 * Teclas de desenvolvimento: S = de pé/sentado | D = debug | R = recomeçar (fim do jogo)
 *                            Shift+Backspace, duas vezes = apagar os nomes (no ranking) ou as compras (na loja)
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const simular = params.has('simular');
  let dificuldade = ['facil', 'media', 'dificil'].includes(params.get('dificuldade')) ? params.get('dificuldade') : 'media';
  let modoAtual = params.has('sentado') ? 'sentado' : 'pe';
  let modoControlo = null; // 'gestos' | 'comando' (escolhido no 1.º ecrã)

  const els = {
    estado: $('estado'), estadoMenu: $('estado-menu'),
    mensagem: $('mensagem'), painel: $('painel-estrada'), vidas: $('vidas'), percurso: $('percurso'),
    dica: $('dica-estrada'),
    video: $('video'), canvas: $('esqueleto'), canvasEscolha: $('esqueleto-escolha'), canvasMapa: $('esqueleto-mapa'),
    debug: $('debug'), avatar: $('avatar'),
    jogoEstrada: $('jogo-estrada'), mundo: $('mundo'),
  };
  const estrada = () => els.jogoEstrada.components['jogo-estrada'];
  /* Jogos em que o boneco imita o corpo (só com o telemóvel, cada polegar é um braço). A entidade e o componente
   * de cada um chamam-se jogo-<id>. deCostas: vê-se o boneco por trás (senão, de frente, como num espelho);
   * soltas: quanto abanam os cabelos e as orelhas; comando: o título no telemóvel. */
  const CORPO = {
    muro: { deCostas: true, soltas: 0.6, comando: 'Muro Maluco: polegares = braços' },
    chuva: { deCostas: false, soltas: 1, comando: 'Chuva de Coisas: polegares = braços' },
    ritmo: { deCostas: false, soltas: 1, comando: 'Segue o Ritmo: polegares = braços' },
    voo: { deCostas: true, soltas: 0.5, comando: 'Voo das Argolas: polegares = asas' },
    baliza: { deCostas: true, soltas: 0.5, comando: 'Baliza Maluca: polegares = braços' },
    maestro: { deCostas: true, soltas: 0.5, comando: 'Maestro Maluco: polegares = braços' },
    salada: { deCostas: false, soltas: 0.6, comando: 'Salada Maluca: polegares = braços' },
    museu: { deCostas: true, soltas: 0.6, comando: 'Museu Maluco: mexe os polegares para correr' },
    lua: { deCostas: false, soltas: 1, comando: 'Salto à Lua: polegares para cima = saltar' },
    canoa: { deCostas: true, soltas: 0.5, comando: 'Canoa Maluca: cada polegar é uma pá do remo' },
    vidros: { deCostas: false, soltas: 0.5, comando: 'Limpa-Vidros Maluco: cada polegar leva uma esponja' },
    mansao: { deCostas: true, soltas: 0.5, comando: 'Mansão Maluca: cada polegar é uma lanterna' },
    bombeiros: { deCostas: false, soltas: 0.5, comando: 'Bombeiros Malucos' }, // a dois, à frente da mesma câmara
    passeio: { deCostas: true, soltas: 0.6, comando: 'Passeio de Balão: polegares = braços' }, // respirar fundo num vídeo 360º (não conta para o ranking)
    aula: { deCostas: false, soltas: 0.6, comando: 'Sessão guiada' }, // o aquecimento e os alongamentos (não está no mapa nem na lista)
  };
  const JOGOS_CORPO = Object.keys(CORPO);
  // Mini jogo a correr: 'rua', um dos de cima ou null. jogo() devolve o componente dele.
  let jogoAtual = null;
  function repetirJogo() {
    if (SOR.circuito.ativo) { seguirCircuito(); return; } // (o botão passa a SEGUINTE)
    SOR.menu.mostrar(null);
    const j = jogo();
    if (j.recomecar) j.recomecar(); else j.comecar(); // (a Rua, o Muro, a Chuva e o Ritmo aproveitam o cenário que já lá está)
  }
  const jogo = () => (CORPO[jogoAtual] ? $(`jogo-${jogoAtual}`).components[`jogo-${jogoAtual}`] : estrada());

  if (simular) $('aviso-simular').textContent = 'MODO SIMULAÇÃO';

  /* ---------------- Cena 3D por trás de cada ecrã ----------------
   * A ordem importa: quem sai repõe a câmara ANTES de quem entra a guardar. */
  function cena(modo) {
    if (modo !== 'jogo') els.jogoEstrada.setAttribute('jogo-estrada', { ativo: false, montra: false });
    for (const id of JOGOS_CORPO) if (modo !== id) $(`jogo-${id}`).setAttribute(`jogo-${id}`, 'ativo', false);
    if (modo !== 'mapa') els.mundo.setAttribute('mundo-menu', 'ativo', false);
    els.painel.classList.toggle('escondido', modo !== 'jogo');
    jogoAtual = modo === 'jogo' ? 'rua' : JOGOS_CORPO.includes(modo) ? modo : null;
    document.body.classList.toggle('jogo-corpo', JOGOS_CORPO.includes(modo));
    document.body.classList.toggle('jogo-rua', modo === 'jogo');
    // Música da v1 no mapa, nos menus, na Rua Maluca e no Segue o Ritmo; os outros jogos têm a sua
    if (SOR.audio) SOR.audio.musica(CORPO[modo] && modo !== 'ritmo' ? null : 'menu');
    // Modo comando: joga-se SÓ com o telemóvel (também nos jogos de corpo, ex.: num cardboard).
    // Nesses jogos os polegares mexem os braços do boneco (corpo-comando.js); a câmara fica desligada.
    if (modoControlo === 'comando') {
      pararCamara();
      if (JOGOS_CORPO.includes(modo)) SOR.corpoComando.ligar(); else SOR.corpoComando.desligar();
    } else {
      SOR.corpoComando.desligar();
    }
    // Com o telemóvel só há braços: os jogos de corpo usam as regras do modo sentado, em que as pernas
    // não contam (no Segue o Ritmo há botões para as pernas e o modo só serve para separar os recordes)
    // Com óculos de realidade virtual joga-se sempre sentado (oculos.js)
    const modoCorpo = modoControlo === 'comando' || SOR.oculos.ativo ? 'sentado' : modoAtual;

    if (modo === 'espelho') {
      els.avatar.object3D.visible = true;
      els.avatar.setAttribute('avatar-pose', { deCostas: false, soltas: 1 });
    } else if (modo === 'mapa') {
      els.avatar.object3D.visible = false; // no mapa o boneco vai dentro do carro
      els.mundo.setAttribute('mundo-menu', { ativo: true, controlo: modoControlo || 'gestos' });
    } else if (modo === 'jogo') {
      els.avatar.object3D.visible = true;
      els.avatar.setAttribute('avatar-pose', { deCostas: true, soltas: 1 });
      els.jogoEstrada.setAttribute('jogo-estrada', {
        ativo: true, montra: false, dificuldade, modo: SOR.oculos.ativo ? 'sentado' : modoAtual, controlo: modoControlo || 'gestos',
      });
    } else if (CORPO[modo]) {
      const { deCostas, soltas } = CORPO[modo];
      els.avatar.object3D.visible = true;
      els.avatar.setAttribute('avatar-pose', { deCostas, soltas });
      $(`jogo-${modo}`).setAttribute(`jogo-${modo}`, { ativo: true, dificuldade, modo: modoCorpo, controlo: modoControlo || 'gestos' });
    }
  }

  const ECRAS_ESPELHO = ['ecra-inicio', 'ecra-escolha', 'ecra-personagem', 'ecra-carro', 'ecra-garagem', 'ecra-loja', 'ecra-dificuldade', 'ecra-modo', 'ecra-instrucoes', 'ecra-movimentos', 'ecra-ranking', 'ecra-jogos', 'ecra-simples', 'ecra-amplitude', 'ecra-evolucao', 'ecra-espelho', 'ecra-esforco', 'ecra-pessoas', 'ecra-plateia', 'ecra-oculos', 'ecra-mais'];
  SOR.menu.aoMudar = (id) => {
    SOR.selecao.sair(); // (repõe a câmara antes de a cena seguinte a guardar)
    if (id !== 'ecra-fim') SOR.nome.fechar();
    if (SOR.oculos.ativo) { mudarNosOculos(id); return; }
    if (ECRAS_ESPELHO.includes(id)) cena('espelho');
    else if (id === 'ecra-mapa') cena('mapa');
    SOR.selecao.entrar(id);
    marcarEscolhas();
    if (id === 'ecra-movimentos') SOR.movimentos.abrir(modoAtual);
    if (id === 'ecra-jogos') SOR.lista.abrir();
    if (id === 'ecra-evolucao') SOR.evolucao.abrir();
    if (id === 'ecra-pessoas') SOR.pessoas.abrir();
    if (id === 'ecra-plateia') SOR.plateia.abrir();
    if (id === 'ecra-oculos') { if (SOR.ponte.nosOculos) SOR.ponte.chegar(); else SOR.ponte.abrir(); }
    if (id === 'ecra-simples') SOR.simples.abrir();
    if (id === 'ecra-amplitude') SOR.amplitude.abrir(); else SOR.amplitude.fechar();
    if (id === 'ecra-instrucoes') SOR.instrucoes.abrir({ comando: modoControlo === 'comando', sentado: modoAtual === 'sentado' });
    atualizarAjudaMapa();
    atualizarComando(id);
  };

  /* ---------------- Óculos de realidade virtual (oculos.js) ----------------
   * Os ecrãs são os mesmos, mas os menus passam-se todos num jardim, com os botões num painel 3D. O mapa fica de fora:
   * conduzir de óculos postos enjoa, e a lista de todos os jogos chega aos mesmos sítios. */
  function mudarNosOculos(id) {
    if (id !== 'ecra-fim' && id !== 'ecra-pausa') { // (esses dois abrem-se por cima do jogo)
      if (id !== null) cena('espelho');
      SOR.oculos.ecra(id);
    }
    marcarEscolhas();
    if (id === 'ecra-movimentos') SOR.movimentos.abrir('sentado');
    if (id === 'ecra-jogos') SOR.lista.abrir();
  }
  SOR.oculos.dificuldade = () => ({
    nome: NOMES[dificuldade].toUpperCase(),
    mudar() { dificuldade = DIFICULDADES[(DIFICULDADES.indexOf(dificuldade) + 1) % 3]; guardarEscolhas(); },
  });
  let controloAntes = null;
  document.addEventListener('sor-oculos', ({ detail: { fase, fonte } }) => {
    if (fase === 'entrou') {
      controloAntes = modoControlo;
      modoSimples(false);
      definirControlo('gestos'); // os jogos recebem um corpo, venha ele de onde vier
      pararCamara();
      SOR.menu.maosDesligadas = true; // (no painel 3D aponta-se, não há cursores)
      SOR.menu.mostrar('ecra-jogos');
      emitirVoz(fonte === 'camara' ? 'Bem-vindo! Olha para um botão durante um bocado para o escolher.' : 'Bem-vindo! Senta-te, aponta para um jogo e carrega no gatilho, ou fica a apontar para ele.');
    } else if (fase === 'saiu') {
      SOR.menu.maosDesligadas = controloAntes === 'comando';
      if (controloAntes !== 'comando' && !SOR.ponte.nosOculos) religarCamara();
      if (controloAntes !== 'gestos') definirControlo(controloAntes);
      SOR.audio.abafar(false);
      SOR.menu.mostrar('ecra-oculos');
    }
    SOR.registo.anotar('óculos', fase);
  });

  /* ---------------- Modo simples ---------------- */
  const casa = () => (SOR.oculos.ativo ? 'ecra-jogos' : SOR.simples.ativo ? 'ecra-simples' : 'ecra-mapa'); // para onde se volta no fim de um jogo
  function modoSimples(sim) {
    if (sim === SOR.simples.ativo) return;
    if (sim) { dificuldadeAntes = dificuldade; dificuldade = 'facil'; SOR.movimentos.simples(); } else dificuldade = dificuldadeAntes;
    SOR.simples.ligar(sim);
  }

  /* A dificuldade e o modo (de pé ou sentado) são de cada pessoa (pessoas.js): quem joga sentado não tem de o dizer
   * outra vez de cada vez que volta. Quem joga SEM NOME começa sempre com os valores iniciais. */
  const NOMES = { facil: 'Fácil', media: 'Média', dificil: 'Difícil', pe: 'de pé', sentado: 'sentado' };
  const INICIAIS = { dificuldade, modo: modoAtual };
  let dificuldadeAntes = dificuldade; // (a que volta quando se sai do modo simples)
  function guardarEscolhas() {
    SOR.pessoas.guardar({ jogo: { dificuldade: SOR.simples.ativo ? dificuldadeAntes : dificuldade, modo: modoAtual } });
    marcarEscolhas();
  }
  let pessoaAntes = SOR.pessoas.atual;
  function reporEscolhas() {
    const ficha = SOR.pessoas.ficha, estreia = ficha && !ficha.jogo && !pessoaAntes; // escolheu primeiro e só depois disse o nome
    pessoaAntes = SOR.pessoas.atual;
    if (estreia) { guardarEscolhas(); return; }
    const { dificuldade: d, modo } = { ...INICIAIS, ...(ficha || {}).jogo };
    if (SOR.simples.ativo) dificuldadeAntes = d; else dificuldade = d;
    modoAtual = modo;
    marcarEscolhas();
  }
  document.addEventListener('sor-pessoa', reporEscolhas);
  if (pessoaAntes && !params.has('dificuldade') && !params.has('sentado')) reporEscolhas(); // (o endereço manda mais)

  /** Marca a dificuldade e o modo escolhidos, e diz quais são no botão da Garagem. */
  function marcarEscolhas() {
    $('garagem-dificuldade').textContent = `${NOMES[dificuldade]} · ${NOMES[modoAtual]}`;
    document.querySelectorAll('[data-acao="dificuldade"]').forEach((b) => b.classList.toggle('selecionado', b.dataset.valor === dificuldade));
    document.querySelectorAll('[data-acao="modo"], [data-acao="simples-modo"]').forEach((b) => b.classList.toggle('selecionado', b.dataset.valor === modoAtual));
  }

  function atualizarAjudaMapa() {
    const inclinar = document.body.classList.contains('comando-inclinar');
    $('ajuda-mapa').innerHTML = modoControlo === 'comando'
      ? (inclinar ? '📱 <b>Inclina o telemóvel</b> para conduzir' : '🕹️ <b>Joystick</b> para conduzir') +
        ' · <b>ENTRAR</b> numa paragem · <b>☰</b> todos os jogos'
      : '💪 Estica um <b>braço para o lado</b> para andar · <b>fica parado</b> numa paragem para entrar · <b>mãos no ar</b> 🙌 para veres todos os jogos';
  }

  /* ---------------- O que o telemóvel mostra em cada ecrã ---------------- */
  function atualizarComando(id) {
    if (modoControlo !== 'comando') return;
    if (id === 'ecra-mapa') {
      SOR.escolha.enviar({ tipo: 'layout', layout: 'conduzir', titulo: 'Conduz até uma paragem' });
    } else if (id === null && JOGOS_CORPO.includes(jogoAtual)) {
      // Jogos com o corpo, só com o telemóvel: cada polegar é um braço (layout "braços") e, no
      // Segue o Ritmo, há botões para as pernas que os movimentos escolhidos usam
      SOR.escolha.enviar({ tipo: 'layout', layout: 'bracos', titulo: CORPO[jogoAtual].comando, pernas: jogoAtual === 'ritmo' ? SOR.movimentos.pernas : [] });
    } else if (id === null) {
      SOR.escolha.enviar({ tipo: 'layout', layout: 'rua', titulo: 'Rua Maluca' });
    } else {
      // Ecrã com botões: o telemóvel mostra os mesmos botões, com as mesmas cores e imagens
      const sec = $(id);
      if (!sec) return;
      const titulo = sec.querySelector('h1, h2');
      const varias = id === 'ecra-movimentos' && SOR.movimentos.resumo; // escolhem-se vários: mostra a contagem
      const loja = id === 'ecra-loja';
      const novas = []; // imagens que este telemóvel ainda não tem
      const opcoes = [...sec.querySelectorAll('button')].map((b, i) => {
        const img = b.matches('.cartao, .cartao-escolha') && b.querySelector('img');
        return {
          id: `opcao-${i}`,
          texto: b.dataset.texto || b.textContent.replace(/\s+/g, ' ').trim(),
          cor: corDoBotao(b),
          escolhido: b.classList.contains('selecionado'),
          desligado: b.disabled,
          visivel: b.offsetParent !== null, // (no fim do jogo há botões guardados até se escrever o nome)
          ...(b.dataset.nota && { nota: [b.dataset.nota, b.dataset.etiqueta] }), // loja: o preço ou "É TEU"
          ...(b.matches('.aba') && { cores: ['--cor', '--lado'].map((v) => b.style.getPropertyValue(v)) }),
          ...(img && { img: nomeDaImagem(img.getAttribute('src'), novas), fundo: b.style.getPropertyValue('--cor') }),
        };
      }).filter((o) => o.visivel && (varias || loja || !o.desligado));
      SOR.escolha.enviar({
        tipo: 'layout', layout: 'lista', opcoes, varias, vivo: !!varias || loja, dica: loja ? 'Toca num para experimentar' : '',
        moedas: loja || id === 'ecra-garagem' ? SOR.carteira.total : null, escolha: !varias && sec.classList.contains('selecao'),
        campo: id === 'ecra-fim' && SOR.nome.aPedir ? { valor: SOR.nome.valor, max: SOR.config.RANKING.NOME_MAX, dica: 'O teu nome' } : null,
        titulo: (id === 'ecra-fim' && SOR.nome.aPedir && $('fim-lugar').textContent) || sec.dataset.titulo ||
          (titulo ? (titulo.getAttribute('aria-label') || titulo.dataset.texto || titulo.textContent).trim() : ''),
      });
      for (const imagem of novas) SOR.escolha.enviar(imagem);
    }
  }

  function corDoBotao(b) {
    const tem = (classe) => b.classList.contains(classe);
    if (tem('voltar') || tem('desligado') || tem('cinzento') || b.disabled) return 'cinzento';
    return ['verde', 'amarelo', 'vermelho', 'azul'].find(tem) || (tem('botao-blocos') ? 'amarelo' : 'azul');
  }

  SOR.corDoBotao = corDoBotao; // (também para o painel dos óculos)

  /* Os retratos pesam mais do que o resto da mensagem e não mudam: cada um vai uma só vez por
   * ligação, depois do menu, e as opções dizem apenas o nome dele. */
  const retratosEnviados = new Map(); // imagem → nome
  document.addEventListener('sor-comando-ligado', () => retratosEnviados.clear()); // telemóvel novo: não tem nenhum
  function nomeDaImagem(src, novas) {
    if (!src.startsWith('data:')) return src; // ficheiro do projeto: o telemóvel também o tem
    if (!retratosEnviados.has(src)) {
      retratosEnviados.set(src, `retrato-${retratosEnviados.size}`);
      novas.push({ tipo: 'imagem', nome: retratosEnviados.get(src), src });
    }
    return retratosEnviados.get(src);
  }

  document.addEventListener('sor-comando', (e) => {
    const m = e.detail;
    if (modoControlo !== 'comando') return;
    if (m.tipo === 'texto') SOR.nome.escrever(m.texto); // o nome para o ranking, letra a letra
    if (m.tipo !== 'botao') return;
    const atual = SOR.menu.atual;
    if (m.botao.startsWith('opcao-') && atual) {
      // Botão da lista do telemóvel → o mesmo botão no ecrã
      const b = $(atual).querySelectorAll('button')[Number(m.botao.slice(6))];
      if (b) b.click();
    } else if (m.botao === 'pausa' && atual === null) {
      pausar();
    } else if (m.botao === 'pausa' && atual === 'ecra-mapa') {
      SOR.menu.mostrar('ecra-jogos'); // (no mapa, esse botão do telemóvel é o ☰)
    } else if (atual === null) {
      if (jogo().comandoBotao) jogo().comandoBotao(m.botao);
    }
  });

  // Telemóvel no modo INCLINAR (sensores de movimento): muda o texto de ajuda do mapa
  document.addEventListener('sor-comando', (e) => {
    if (e.detail.tipo !== 'inclinar') return;
    document.body.classList.toggle('comando-inclinar', !!e.detail.ativo);
    atualizarAjudaMapa();
  });

  /* ---------------- Paragens do mapa ---------------- */
  document.addEventListener('sor-mundo', (e) => {
    const m = e.detail;
    if (m.tipo === 'entrar') {
      if (m.zona.id === 'ritmo' && SOR.oculos.ativo) SOR.movimentos.simples(); // (nos óculos só contam os braços)
      if (m.zona.id === 'ritmo' && !SOR.simples.ativo && !SOR.oculos.ativo) SOR.menu.mostrar('ecra-movimentos'); // (primeiro escolhem-se os movimentos)
      else if (m.zona.id === 'rua' || CORPO[m.zona.id]) iniciar(m.zona.id);
      if (m.zona.id === 'ranking') { SOR.classificacao.mostrar('geral', { repetir: null, nome: SOR.ranking.nome }); SOR.menu.mostrar('ecra-ranking'); }
      if (m.zona.id === 'garagem') SOR.menu.mostrar('ecra-garagem');
      if (m.zona.id === 'instrucoes') SOR.menu.mostrar('ecra-instrucoes');
    }
    if (m.tipo === 'buzina') SOR.escolha.enviar({ tipo: 'vibrar', ms: 150 });
    if (m.tipo === 'zona' && m.zona && modoControlo === 'comando') SOR.escolha.enviar({ tipo: 'vibrar', ms: 40 });
  });

  /** Entra num jogo como se lá se tivesse chegado de carro (ao sair, o carro está na paragem dele). */
  function entrarSemConduzir(id) {
    const zona = els.mundo.components['mundo-menu'].estacionar(id);
    document.dispatchEvent(new CustomEvent('sor-mundo', { detail: { tipo: 'entrar', zona } }));
  }

  /** Uma parte de um circuito ou de uma sessão: um jogo ou o aquecimento e os alongamentos (aula.js). */
  function entrarNaParte(id) {
    if (!SOR.aula.PARTES[id]) { entrarSemConduzir(id); return; }
    SOR.aula.parte = id;
    iniciar('aula');
  }

  /** Circuito ou sessão (circuito.js): passa à parte seguinte ou, depois da última, mostra o resultado de todas. */
  function seguirCircuito() {
    const seguinte = SOR.circuito.avancar(), bonus = SOR.config.MOEDAS.CIRCUITO;
    if (seguinte) { entrarNaParte(seguinte); return; }
    if (SOR.circuito.sessao) { // primeiro pergunta-se COMO TE SENTES?; o resultado vem com a resposta (ou sem ela, ao fim de um bocado)
      SOR.nome.fechar();
      SOR.menu.mostrar('ecra-esforco');
      clearTimeout(semResposta);
      semResposta = setTimeout(() => { if (SOR.menu.atual === 'ecra-esforco') resultadoSeguidos(bonus); }, SOR.config.SESSAO.PERGUNTA_MS);
      return;
    }
    resultadoSeguidos(bonus);
  }
  let semResposta = null, oferecerBalao = false; // (quem acabou cansado pode ficar a respirar no balão)
  function resultadoSeguidos(bonus) {
    const r = SOR.circuito.resultado();
    $('btn-fim-balao').hidden = !oferecerBalao;
    if (oferecerBalao) emitirVoz('Se quiseres, descansa a respirar num passeio de balão.');
    oferecerBalao = false;
    SOR.carteira.juntar(bonus);
    SOR.nome.fechar();
    SOR.fim.estrelas({ ...r, dados: SOR.simples.ativo ? r.dados : [...r.dados, ['Moedas', `+${bonus}`]], recorde: SOR.circuito.sessao ? { novo: false } : SOR.recordes.registar('circuito', `${dificuldade}-${modoAtual}`, r.pontos) });
    SOR.menu.mostrar('ecra-fim'); // o mesmo ecrã, com o cartão novo
  }

  function iniciar(jogo) {
    jogoAtual = jogo; // antes de mostrar(null): o telemóvel recebe logo o ecrã certo
    SOR.menu.mostrar(null);
    cena(jogo === 'rua' ? 'jogo' : jogo);
  }

  /** No fim, propõe a mesma partida mais fácil a quem não ganhou estrelas e mais difícil a quem as ganhou todas. */
  const DIFICULDADES = ['facil', 'media', 'dificil'];
  function sugerirDificuldade(ganhas) {
    const b = $('btn-fim-dificuldade'), i = DIFICULDADES.indexOf(dificuldade) + (ganhas === 0 ? -1 : ganhas === 3 ? 1 : NaN);
    $('btn-fim-balao').hidden = true;
    b.hidden = SOR.simples.ativo || SOR.circuito.ativo || !DIFICULDADES[i];
    b.dataset.valor = DIFICULDADES[i] || '';
    b.textContent = ganhas ? 'MAIS DIFÍCIL' : 'MAIS FÁCIL';
    b.classList.toggle('verde', !ganhas);
    b.classList.toggle('vermelho', !!ganhas);
  }

  /* ---------------- Pausa ---------------- */
  function pausar() {
    if (jogoAtual && jogo().pausar()) { SOR.menu.mostrar('ecra-pausa'); SOR.audio.abafar(true); }
  }

  /* Botão SOM da pausa: o texto mostra o estado atual */
  function atualizarBotaoSom() {
    const b = $('btn-pausa-som');
    b.textContent = SOR.audio.ligado ? 'SOM: LIGADO' : 'SOM: DESLIGADO';
    b.classList.toggle('desligado', !SOR.audio.ligado);
  }
  document.addEventListener('sor-som-mudou', () => {
    atualizarBotaoSom();
    if (SOR.menu.atual === 'ecra-pausa') atualizarComando('ecra-pausa'); // o telemóvel mostra o texto novo
  });
  atualizarBotaoSom();

  document.addEventListener('sor-calmo', (e) => {
    SOR.registo.anotar('opção', `ecrã calmo ${e.detail.ativo ? 'ligado' : 'desligado'}`);
    emitirVoz(e.detail.ativo ? 'Ecrã calmo: a imagem não treme.' : 'Ecrã animado.');
    if (SOR.menu.atual === 'ecra-pausa') atualizarComando('ecra-pausa');
  });

  /* Botão VOZ da pausa (instruções faladas, voz.js) */
  function atualizarBotaoVoz() {
    const b = $('btn-pausa-voz');
    if (!b || !SOR.voz) return;
    b.textContent = SOR.voz.ligada ? 'VOZ: LIGADA' : 'VOZ: DESLIGADA';
    b.classList.toggle('desligado', !SOR.voz.ligada);
    b.disabled = !SOR.voz.disponivel;
  }
  document.addEventListener('sor-voz-mudou', () => {
    atualizarBotaoVoz();
    if (SOR.menu.atual === 'ecra-pausa') atualizarComando('ecra-pausa');
  });
  atualizarBotaoVoz();

  /* ---------------- Ecrã inicial ----------------
   * O browser só deixa tocar som, falar e entrar em ecrã inteiro depois de um clique ou
   * tecla verdadeiros: o COMEÇAR (ou Enter) desbloqueia tudo de uma vez. As duas mãos
   * no ar também passam este ecrã (para quem joga sozinho sem rato), mas sem som. */
  function comecarSessao(verdadeiro, simples = params.has('simples')) {
    if (SOR.menu.atual !== 'ecra-inicio') return;
    modoSimples(simples);
    if (verdadeiro && !params.has('janela') && SOR.ecraInteiro) SOR.ecraInteiro.entrar();
    if (modoControlo === 'comando') entrarNoJogo(); else SOR.menu.mostrar('ecra-escolha');
  }

  /** Já se sabe se é com gestos ou com o telemóvel: escolher personagem e carro (uma vez) e ir para o mapa. */
  let jaEscolheu = false;
  function entrarNoJogo() { SOR.menu.mostrar(SOR.simples.ativo || jaEscolheu ? casa() : 'ecra-personagem'); }
  const INICIO_MAOS_MS = 2000;
  let inicioMaosDesde = null;
  function verificarGestoInicio(analise, t) {
    const maos = SOR.menu.atual === 'ecra-inicio' && SOR.poses.verificarPose(analise, 'maosNoAr');
    if (!maos) inicioMaosDesde = null;
    else if (inicioMaosDesde === null) inicioMaosDesde = t;
    const p = inicioMaosDesde === null ? 0 : Math.min(1, (t - inicioMaosDesde) / INICIO_MAOS_MS);
    $('progresso-inicio').style.width = `${Math.round(p * 100)}%`;
    if (p >= 1) { inicioMaosDesde = null; comecarSessao(false); }
  }

  // A preparação desistiu de ver as pernas (sala pequena): este jogo e os seguintes passam a ser só com os braços
  document.addEventListener('sor-so-bracos', () => {
    if (!jogoAtual) return;
    modoAtual = 'sentado';
    marcarEscolhas();
    if (jogoAtual === 'ritmo') SOR.movimentos.simples(); // (só os movimentos de braços)
    const el = jogoAtual === 'rua' ? els.jogoEstrada : $(`jogo-${jogoAtual}`), j = jogo();
    el.setAttribute(el.id, 'modo', modoAtual);
    if (j.recomecar) j.recomecar(); else j.comecar();
    document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto: 'Está bem: jogas só com os braços. Podes mudar isto na Garagem.', chave: 'so-bracos', repetirMs: 0, prioridade: 2 } }));
  });

  // Muro Maluco: a pausa automática (jogador fora da câmara) durou muito → abre a pausa
  document.addEventListener('sor-pedir-pausa', () => { if (SOR.menu.atual === null) pausar(); });

  // Gestos: as duas mãos no ar abrem a pausa ou, no mapa, a lista de todos os jogos
  const PAUSA_MAOS_MS = 2000, LISTA_MAOS_MS = 1100;
  let maosNoArDesde = null;
  function verificarMaosNoAr(analise, t) {
    const noMapa = modoControlo === 'gestos' && SOR.menu.atual === 'ecra-mapa';
    // (Só na Rua Maluca: no Muro Maluco e no Segue o Ritmo "braços no ar" é uma das poses do jogo)
    const aJogar = modoControlo === 'gestos' && SOR.menu.atual === null && jogoAtual === 'rua' &&
      ['jogar', 'contagem'].includes(estrada().estado);
    const noAr = (aJogar || noMapa) && SOR.poses.verificarPose(analise, 'maosNoAr');
    if (noAr && maosNoArDesde === null) maosNoArDesde = t;
    if (!noAr) maosNoArDesde = null;
    const passou = noAr ? t - maosNoArDesde : 0;
    if (noMapa) $('btn-jogos').style.setProperty('--p', Math.min(1, passou / LISTA_MAOS_MS)); // o botão vai-se enchendo
    if (passou < (noMapa ? LISTA_MAOS_MS : PAUSA_MAOS_MS) || !noAr) return;
    maosNoArDesde = null;
    if (noMapa) SOR.menu.mostrar('ecra-jogos'); else pausar();
  }

  /* ---------------- Botões dos ecrãs (rato, mão ou telemóvel) ---------------- */
  let voltarDaAmplitude = 'ecra-mapa', voltarDasPessoas = 'ecra-mapa';
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.ecra button');
    if (!b || b.disabled) return;
    const acao = b.dataset.acao;
    if (acao === 'ir') {
      SOR.menu.mostrar(b.dataset.destino);
    } else if (acao === 'outra-camara') {
      trocarCamara();
    } else if (acao === 'personagem' || acao === 'carro') {
      (acao === 'carro' ? SOR.carros : SOR.personagens).escolher(b.dataset.valor);
      atualizarComando(SOR.menu.atual); // o telemóvel destaca a nova escolha
    } else if (acao === 'movimento' || acao === 'movimentos-todos' || acao === 'movimentos-bracos') {
      if (acao === 'movimento') SOR.movimentos.alternar(b.dataset.valor);
      else if (acao === 'movimentos-todos') SOR.movimentos.todos();
      else SOR.movimentos.soBracos();
      atualizarComando('ecra-movimentos');
    } else if (acao === 'loja-aba' || acao === 'acessorio' || acao === 'loja-confirmar') {
      if (acao === 'loja-aba') SOR.loja.aba(b.dataset.valor);
      else if (acao === 'acessorio') SOR.loja.escolher(b.dataset.valor);
      else SOR.loja.confirmar();
      atualizarComando('ecra-loja');
    } else if (acao === 'ajuda-aba') {
      SOR.instrucoes.aba(b.dataset.valor);
      atualizarComando('ecra-instrucoes');
    } else if (acao === 'jogo') { // da lista de todos os jogos
      entrarSemConduzir(b.dataset.valor);
    } else if (acao === 'visual' || acao === 'foto' || acao === 'foto-guardar' || acao === 'foto-outra') { // espelho mágico
      const espelho = $('espelho').components['espelho-magico'];
      if (acao === 'visual') espelho.vestir(b.dataset.valor);
      else espelho[acao === 'foto' ? 'fotografar' : acao === 'foto-guardar' ? 'guardarFoto' : 'largarFoto']();
    } else if (acao === 'a-dois') {
      iniciar('bombeiros');
    } else if (acao === 'passeio') {
      iniciar('passeio');
    } else if (acao === 'circuito' || acao === 'sessao') {
      entrarNaParte(SOR.circuito.comecar(acao));
    } else if (acao === 'pessoas' || acao === 'pessoas-sair' || acao === 'pessoa' || acao === 'pessoa-nova') { // quem está a jogar (pessoas.js)
      if (acao === 'pessoas') voltarDasPessoas = SOR.menu.atual;
      if (acao === 'pessoa') SOR.pessoas.escolher(b.dataset.valor);
      if (acao !== 'pessoa-nova' || SOR.pessoas.juntar()) SOR.menu.mostrar(acao === 'pessoas' ? 'ecra-pessoas' : voltarDasPessoas);
    } else if (acao === 'pessoa-apagar') {
      SOR.pessoas.apagar();
      atualizarComando('ecra-pessoas');
    } else if (acao === 'oculos-entrar') {
      SOR.oculos.entrar();
    } else if (acao === 'plateia-copiar') {
      SOR.plateia.copiar();
    } else if (acao === 'plateia-fechar') {
      SOR.plateia.fechar();
      SOR.menu.mostrar('ecra-mais');
    } else if (acao === 'evolucao-folha') { // para imprimir (noutro separador: o jogo fica como está)
      // (o browser só abre páginas com um clique verdadeiro: com a mão, avisa)
      if (!window.open('evolucao.html', '_blank')) emitirVoz('Para abrir a folha, carrega no botão com o rato.');
    } else if (acao === 'esforco') { // COMO TE SENTES?, no fim de uma sessão
      clearTimeout(semResposta);
      SOR.progresso.registarEsforco(+b.dataset.valor);
      if (+b.dataset.valor > 1) oferecerBalao = true;
      resultadoSeguidos(SOR.config.MOEDAS.CIRCUITO);
    } else if (acao === 'esperar') { // (sessão) descansar mais um bocado
      SOR.circuito.esperar();
    } else if (acao === 'jogar-ritmo') {
      iniciar('ritmo');
    } else if (acao === 'jogar') {
      jaEscolheu = true;
      SOR.menu.mostrar('ecra-mapa');
    } else if (acao === 'dificuldade') {
      dificuldade = b.dataset.valor;
      guardarEscolhas();
      SOR.menu.mostrar('ecra-modo');
    } else if (acao === 'modo') {
      modoAtual = b.dataset.valor;
      els.jogoEstrada.setAttribute('jogo-estrada', 'modo', modoAtual);
      guardarEscolhas();
      SOR.menu.mostrar('ecra-mapa');
    } else if (acao === 'repetir') {
      repetirJogo();
    } else if (acao === 'outra-dificuldade') {
      dificuldade = b.dataset.valor;
      guardarEscolhas();
      const el = jogoAtual === 'rua' ? els.jogoEstrada : $(`jogo-${jogoAtual}`);
      el.setAttribute(el.id, 'dificuldade', dificuldade);
      repetirJogo();
    } else if (acao === 'guardar-nome') {
      SOR.nome.guardar();
    } else if (acao === 'saltar-nome' || acao === 'outro-nome') {
      SOR.nome[acao === 'outro-nome' ? 'outro' : 'fechar']();
      SOR.menu.mostrar('ecra-fim'); // o mesmo ecrã, agora com os outros botões
    } else if (acao === 'ver-ranking') {
      SOR.classificacao.mostrar(jogoAtual, { repetir: jogoAtual, nome: SOR.ranking.nome });
      SOR.menu.mostrar('ecra-ranking');
    } else if (acao === 'ranking') {
      SOR.classificacao.mostrar(b.dataset.valor);
      atualizarComando('ecra-ranking');
    } else if (acao === 'repetir-ranking') {
      iniciar(SOR.classificacao.repetir);
    } else if (acao === 'iniciar') {
      comecarSessao(e.isTrusted, b.dataset.valor === 'simples');
    } else if (acao === 'simples-modo') {
      modoAtual = b.dataset.valor;
      guardarEscolhas();
      atualizarComando('ecra-simples');
    } else if (acao === 'amplitude' || acao === 'amplitude-sair' || acao === 'amplitude-tirar') { // adaptar aos braços (amplitude.js)
      if (acao === 'amplitude' && SOR.menu.atual !== 'ecra-amplitude') voltarDaAmplitude = SOR.menu.atual;
      if (acao === 'amplitude-tirar') SOR.amplitude.tirar();
      SOR.menu.mostrar(acao === 'amplitude' ? 'ecra-amplitude' : voltarDaAmplitude);
    } else if (acao === 'simples-sair') {
      modoSimples(false);
      entrarNoJogo();
    } else if (acao === 'som') {
      SOR.audio.alternar();
    } else if (acao === 'voz') {
      if (SOR.voz) SOR.voz.alternar();
    } else if (acao === 'calmo') {
      SOR.calmo.alternar();
    } else if (acao === 'continuar') {
      SOR.menu.mostrar(null);
      SOR.audio.abafar(false);
      jogo().continuar();
    } else if (acao === 'sair') {
      SOR.audio.abafar(false);
      SOR.menu.mostrar(casa());
    }
  });

  /* ---------------- Vibração do telemóvel ---------------- */
  // Pedidos dos jogos (pose certa, coisa apanhada…)
  document.addEventListener('sor-vibrar', (e) => {
    if (modoControlo === 'comando') SOR.escolha.enviar({ tipo: 'vibrar', ms: e.detail.ms });
  });

  // As mensagens grandes (mensagens.js) também se sentem na mão, sem olhar para o telemóvel
  const FESTA = [40, 40, 40, 40, 80], FALHA = [220, 80, 220];
  const VIBRAR = { perfeito: FESTA, nivel: FESTA, poder: FESTA, boa: 60, vai: 60, falha: FALHA, atropelar: FALHA, afogar: FALHA, congelar: FALHA, queimar: FALHA, chocolate: FALHA };
  document.addEventListener('sor-flash', (e) => {
    const ms = VIBRAR[e.detail.tipo];
    if (ms && modoControlo === 'comando' && jogoAtual) SOR.escolha.enviar({ tipo: 'vibrar', ms });
  });

  /* ---------------- Vidas da Rua Maluca: corações desenhados (SVG) ----------------
   * Cheios = vidas que restam; vazios = perdidas. Ao perder uma vida, o coração
   * "parte-se" (abana, racha e encolhe) e o ecrã pisca a vermelho; ao recomeçar
   * o jogo, os corações voltam com um salto. Só se redesenha quando muda. */
  const SVG_CORACAO = '<svg viewBox="0 0 32 29" aria-hidden="true"><path class="c-rebordo" d="M16 28 C6 20 1 15 1 9 C1 4.5 4.5 1 9 1 C12 1 14.5 2.7 16 5.2 C17.5 2.7 20 1 23 1 C27.5 1 31 4.5 31 9 C31 15 26 20 16 28Z"/><path class="c-fundo" d="M16 28 C6 20 1 15 1 9 C1 4.5 4.5 1 9 1 C12 1 14.5 2.7 16 5.2 C17.5 2.7 20 1 23 1 C27.5 1 31 4.5 31 9 C31 15 26 20 16 28Z"/><path class="c-sombra" d="M29.2 10 C29 14.6 24.5 19 16 25.8 C7.5 19 3 14.6 2.8 10 C5 15 9.5 18.5 16 22 C22.5 18.5 27 15 29.2 10Z"/><path class="c-brilho" d="M7 6.5 C8.5 4.8 11 4.6 12.3 5.6"/><path class="c-racha" d="M16 6 L13.5 12 L17.5 15 L14.5 22"/></svg>';
  let vidasAntes = null;
  function desenharVidas(vidas, maximo) {
    if (vidas === vidasAntes && els.vidas.childElementCount === maximo) return;
    const perdeu = vidasAntes !== null && vidas < vidasAntes;
    const ganhou = vidasAntes !== null && vidas > vidasAntes;
    els.vidas.innerHTML = '';
    for (let i = 0; i < maximo; i++) {
      const c = document.createElement('span');
      c.className = 'coracao ' + (i < vidas ? 'cheio' : 'vazio');
      if (perdeu && i >= vidas && i < vidasAntes) c.classList.add('partido');
      if (ganhou && i < vidas && i >= vidasAntes) c.classList.add('ganho');
      c.innerHTML = SVG_CORACAO;
      els.vidas.appendChild(c);
    }
    els.vidas.classList.toggle('ultima', vidas === 1); // a última vida "bate" mais depressa
    if (perdeu) {
      const v = $('vinheta-dano');
      v.classList.remove('ativa'); void v.offsetWidth; v.classList.add('ativa');
    }
    vidasAntes = vidas;
  }

  /* ---------------- Rua Maluca: nível e caminho até à meta ----------------
   * O boneco anda numa mini estrada, da meta anterior até à próxima. Ao passar a meta,
   * chega primeiro à bandeira e só depois começa a estrada do nível seguinte.
   * A dica do gesto aparece no início e volta se o jogador ficar parado. */
  const DICA_FAIXAS = 3, DICA_PARADO_MS = 7000;
  const estrelas = [...els.percurso.querySelectorAll('.percurso-estrela')];
  const acenderEstrelas = (f) => estrelas.forEach((e) => e.classList.toggle('acesa', f >= +e.style.getPropertyValue('--em')));
  let nivelMostrado = null, relogioDica = null, aFestejar = false;
  let ultimoHud = null; // o mais recente: pode avançar mais faixas durante a festa da meta
  function desenharPercurso(h) {
    ultimoHud = h;
    const total = SOR.config.ESTRADA.NIVEIS.FAIXAS_POR_NIVEL;
    els.dica.textContent = `${h.dica} para avançar`;
    els.dica.classList.toggle('guardada', h.linha >= DICA_FAIXAS);
    clearTimeout(relogioDica); // (este evento só chega quando o jogador se mexe ou algo muda)
    relogioDica = setTimeout(() => els.dica.classList.remove('guardada'), DICA_PARADO_MS);
    if (aFestejar) return;

    const mostrar = () => {
      const h = ultimoHud;
      const f = Math.max(0, Math.min(1, (h.linha - (h.meta - total)) / total));
      els.percurso.style.setProperty('--feito', f);
      els.percurso.setAttribute('aria-valuenow', Math.round(f * 100));
      acenderEstrelas(f);
      els.percurso.classList.toggle('quase', f >= 0.8); // perto da meta: a bandeira agita-se
      if (h.nivel === nivelMostrado) return;
      nivelMostrado = h.nivel;
      $('nivel-estrada').textContent = h.nivel;
      els.painel.dataset.tema = SOR.temasRua.doNivel(h.nivel).id; // cores do nível (hud.css)
      // Medalhão do fim da estrada: número e cor do próximo nível (no último, uma estrela dourada)
      const ultimo = h.nivel >= SOR.config.ESTRADA.NIVEIS.MAX;
      $('proximo-nivel').textContent = ultimo ? '★' : h.nivel + 1;
      $('proximo-nivel').dataset.tema = ultimo ? 'final' : SOR.temasRua.doNivel(h.nivel + 1).id;
    };
    if (nivelMostrado === null || h.nivel <= nivelMostrado) { mostrar(); return; }
    aFestejar = true;
    els.percurso.style.setProperty('--feito', 1);
    acenderEstrelas(1);
    els.painel.classList.add('subiu');
    setTimeout(() => {
      aFestejar = false;
      els.percurso.classList.add('sem-transicao'); // recomeça logo no início, sem andar para trás
      mostrar();
      void els.percurso.offsetWidth;
      els.percurso.classList.remove('sem-transicao');
      setTimeout(() => els.painel.classList.remove('subiu'), 500);
    }, 900);
  }

  /* Moedas, pontos e poderes da Rua Maluca */
  let moedasMostradas = 0;
  function desenharContas(h) {
    $('rua-pontos').textContent = h.pontos;
    if (h.moedas === moedasMostradas) return;
    const b = $('rua-moedas');
    b.textContent = h.moedas;
    b.parentElement.classList.remove('salta');
    if (h.moedas > moedasMostradas) { void b.offsetWidth; b.parentElement.classList.add('salta'); }
    moedasMostradas = h.moedas;
  }
  document.addEventListener('sor-poderes', (e) => {
    const caixa = $('rua-poderes'), ligados = new Set();
    for (const { id, resta } of e.detail.lista) {
      let el = caixa.querySelector(`[data-poder="${id}"]`);
      if (!el) {
        el = document.createElement('div');
        el.className = 'poder';
        el.dataset.poder = id;
        el.style.setProperty('--cor', SOR.tesouros.PODERES[id].cor);
        el.innerHTML = `<img src="${SOR.retratos.objeto(id, () => SOR.tesouros.modelo(id))}" alt="">`;
        caixa.appendChild(el);
      }
      el.style.setProperty('--resta', resta === null ? 1 : resta);
      el.classList.toggle('quase', resta !== null && resta < 0.25);
      ligados.add(el);
    }
    for (const el of [...caixa.children]) if (!ligados.has(el)) el.remove();
  });

  /* ---------------- HUD dos mini jogos ---------------- */
  let numeroMostrado = null; // da contagem
  document.addEventListener('sor-hud', (e) => {
    const h = e.detail;
    const anterior = estadoHud[h.jogo];
    estadoHud[h.jogo] = h.estado;
    if (h.estado !== 'fim' && anterior === 'fim') SOR.fim.fechar();
    // 3, 2, 1: um autocolante por número (mensagens.js)
    const numero = ['contagem', 'retomar'].includes(h.estado) ? h.mensagem : null;
    if (numero && numero !== numeroMostrado) SOR.mensagens.mostrar({ texto: numero, tipo: numero });
    numeroMostrado = numero;
    if (['montra', 'inativo', 'pausa'].includes(h.estado)) { els.mensagem.textContent = ''; return; }
    if (h.jogo === 'estrada') { // (os outros jogos atualizam os seus painéis)
      desenharVidas(h.vidas, Math.max(SOR.config.ESTRADA.VIDAS, h.vidas));
      desenharPercurso(h);
      desenharContas(h);
    }
    // Fim do jogo: o resultado aparece num cartão (fim.js); a mensagem é lida pela voz
    if (h.estado === 'fim') {
      els.mensagem.textContent = '';
      if (anterior === 'fim') return;
      const naAula = h.jogo === 'aula', semRanking = naAula || h.jogo === 'bombeiros' || h.jogo === 'passeio', vezes = SOR.carteira.vezes(jogoAtual), rotulo = vezes > 1 ? `Moedas ×${vezes}` : 'Moedas'; // (o jogo do dia)
      const ganhas = h.jogo !== 'estrada' ? h.resultado.estrelas : h.ganhou ? 3 : h.nivel > 3 ? 2 : h.nivel > 1 ? 1 : 0;
      if (!naAula) SOR.recordes.registar('estrelas', jogoAtual, ganhas); // (para a lista dos jogos)
      sugerirDificuldade(ganhas);
      if (SOR.circuito.ativo) SOR.circuito.acabou(naAula ? SOR.aula.parte : jogoAtual, ganhas, h.jogo === 'estrada' ? h.pontos : h.resultado.pontos);
      if (h.jogo === 'estrada') {
        SOR.carteira.juntar(h.moedas * (vezes - 1)); // (as da Rua Maluca contam logo ao apanhar: falta só o que é a dobrar)
        SOR.fim.rua({ ...h, moedas: h.moedas * vezes, rotulo }, SOR.recordes.registar('rua-pontos', `${dificuldade}-${modoAtual}`, h.pontos));
      } else {
        const moedas = naAula ? 0 : h.resultado.estrelas * SOR.config.MOEDAS.ESTRELA * vezes;
        SOR.carteira.juntar(moedas);
        SOR.fim.estrelas({ ...h.resultado, dados: SOR.simples.ativo || naAula ? h.resultado.dados : [...h.resultado.dados, [rotulo, `+${moedas}`]] });
      }
      document.body.classList.toggle('sem-ranking', semRanking);
      if (!SOR.simples.ativo && !SOR.circuito.sessao && !semRanking && !SOR.oculos.ativo) SOR.nome.pedir(jogoAtual, h.jogo === 'estrada' ? h.pontos : h.resultado.pontos, dificuldade);
      if (SOR.circuito.sessao) SOR.circuito.descansar(); // (antes de o telemóvel receber os botões)
      if (SOR.menu.atual !== 'ecra-fim') SOR.menu.mostrar('ecra-fim');
      return;
    }
    els.mensagem.textContent = numero ? '' : h.mensagem || '';
    if (h.submensagem) {
      const small = document.createElement('small');
      small.textContent = h.submensagem;
      els.mensagem.appendChild(small);
    }
  });
  const estadoHud = {};

  /* ---------------- Teclas de desenvolvimento ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.key === 's' || e.key === 'S') {
      modoAtual = modoAtual === 'pe' ? 'sentado' : 'pe';
      els.jogoEstrada.setAttribute('jogo-estrada', 'modo', modoAtual);
      for (const id of JOGOS_CORPO) $(`jogo-${id}`).setAttribute(`jogo-${id}`, 'modo', modoAtual);
      marcarEscolhas();
    }
    if ((e.key === 'Enter' || e.key === ' ') && SOR.menu.atual === 'ecra-inicio' && !e.repeat) {
      e.preventDefault();
      comecarSessao(true);
    }
    if (e.shiftKey && e.key === 'Backspace' && !e.repeat) recomecarDoZero();
    if ((e.key === 'c' || e.key === 'C') && !e.repeat && !e.ctrlKey && !e.metaKey) trocarCamara();
    if (e.key === 'd' || e.key === 'D') els.debug.classList.toggle('escondido');
    if ((e.key === 'r' || e.key === 'R') && SOR.menu.atual === 'ecra-fim') {
      if (JOGOS_CORPO.includes(jogoAtual)) repetirJogo(); else SOR.menu.mostrar(null); // (a Rua Maluca trata do R sozinha)
    }
    if ((e.key === 'l' || e.key === 'L') && !e.shiftKey && !e.repeat && SOR.menu.atual === 'ecra-mapa') SOR.menu.mostrar('ecra-jogos'); // lista de todos os jogos (Shift+L é o registo)
    // P ou Esc: pausa / continua (útil para quem acompanha o jogador)
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat && !aEsperar()) {
      if (SOR.menu.atual === null && jogoAtual) pausar();
      else if (SOR.menu.atual === 'ecra-pausa') $('ecra-pausa').querySelector('[data-acao="continuar"]').click();
    }
  });

  /* Shift + Backspace: no ranking apaga os nomes e na loja apaga as moedas e as compras (carrega-se duas
   * vezes, para não ser sem querer). Serve para começar do zero entre grupos de testes. */
  const APAGAR = {
    'ecra-ranking': ['todos os nomes', () => { SOR.ranking.apagar(); SOR.classificacao.mostrar(SOR.classificacao.jogo, { nome: null }); }],
    'ecra-loja': ['as moedas e as compras', () => { SOR.carteira.apagar(); SOR.acessorios.apagar(); SOR.loja.abrir(); }],
  };
  let apagarAte = 0, apagarEm = null;
  function recomecarDoZero() {
    const ecra = SOR.menu.atual, [oque, apagar] = APAGAR[ecra] || [];
    if (!apagar) return;
    const sim = apagarEm === ecra && performance.now() < apagarAte;
    apagarEm = ecra;
    apagarAte = sim ? 0 : performance.now() + 4000;
    if (sim) apagar();
    emitirVoz(sim ? 'Apagado.' : `Carrega outra vez para apagar ${oque}.`);
  }
  const emitirVoz = (texto) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: 'apagar', repetirMs: 0, prioridade: 2 } }));

  /* ---------------- A cada deteção ---------------- */
  let ultimoDebug = 0;
  document.addEventListener('sor-pose', (e) => {
    const { pose, crua, analise, t, largura, altura } = e.detail; // (a miniatura mostra o corpo como a câmara o viu)
    desenharCorpo(els.canvas, 1.7, crua, largura, altura);
    if (SOR.menu.atual === 'ecra-escolha') desenharCorpo(els.canvasEscolha, 1.2, crua, largura, altura);
    if (SOR.menu.atual === 'ecra-mapa' && modoControlo === 'gestos') desenharCorpo(els.canvasMapa, 1.9, crua, largura, altura);
    verificarMaosNoAr(analise, t);
    verificarGestoInicio(analise, t);

    const falta = !pose ? 'Não te vejo: põe-te em frente à câmara' : !analise ? 'Mostra os ombros à câmara'
      : SOR.calibracao.precisaPernas && !analise.temPernas ? 'Afasta-te: preciso de ver os joelhos' : '';
    els.estado.textContent = falta || 'Estou a ver-te';
    els.estado.classList.toggle('bem', !falta);

    if (t - ultimoDebug > 100) {
      ultimoDebug = t;
      const comp = estrada();
      const g = comp && comp.gestor;
      els.debug.textContent =
        `deteções/s: ${simular ? '30 (simulado)' : `${SOR.detetorPose.deteccoesPorSeg.toFixed(1)} (${SOR.fluidez.agora.demora.toFixed(0)} ms cada)`}  imagens/s: ${SOR.fluidez.agora.imagens.toFixed(0)}\n` +
        (g ? `gestor: ${g.estado}  candidato: ${g.candidato || '-'}\n` : '') +
        (comp && comp.seletor
          ? `coluna: ${comp.seletor.coluna}  posição: ${(comp.seletor.ultimaPosicao ?? 0).toFixed(2)}  centro: ${comp.seletor.centro.toFixed(2)}\n`
          : '') +
        `poses ativas: ${analise ? SOR.poses.posesAtivas(analise).join(', ') || '-' : '-'}`;
    }
  });

  // No jogo a dois: a miniatura mostra as duas pessoas e o aviso é para as duas
  document.addEventListener('sor-dupla', ({ detail: { pessoas, largura, altura } }) => {
    desenharCorpo(els.canvas, 1.7, pessoas, largura, altura);
    const quantas = pessoas.filter(Boolean).length;
    els.estado.textContent = quantas === 2 ? 'Estou a ver-vos' : quantas ? 'Falta uma pessoa' : 'Não vos vejo: ponham-se em frente à câmara';
    els.estado.classList.toggle('bem', quantas === 2);
  });

  /* ---------------- O corpo na miniatura da câmara e nos menus ---------------- */
  function desenharCorpo(canvas, escala, poses, largura, altura) { // (uma pose ou uma lista delas)
    const ctx = canvas.getContext('2d');
    if (canvas.width !== largura) { canvas.width = largura; canvas.height = altura; }
    ctx.clearRect(0, 0, largura, altura);
    for (const pose of [poses].flat()) SOR.esqueleto.desenhar(ctx, pose, { escala });
  }

  /* ---------------- Câmara ----------------
   * Liga logo ao abrir a página: os menus já se usam com as mãos. Enquanto carrega (ou se
   * falhar), o rato funciona. Se falhar, diz o que se passa e volta a tentar sozinha: quando
   * se dá a permissão, quando se liga uma câmara ao computador, ou de 4 em 4 s se outra
   * aplicação a estiver a usar. Não é preciso recarregar a página. */
  const A_LIGAR = 'A ligar a câmara… Se o browser perguntar, carrega em Permitir', TENTAR_MS = 5000;
  const AVISOS_CAMARA = {
    NotAllowedError: 'A câmara está bloqueada: permite-a no cadeado, ao lado do endereço',
    NotFoundError: 'Não encontro nenhuma câmara: liga uma ao computador',
    NotReadableError: 'A câmara está ocupada: fecha a outra aplicação que a está a usar',
  };
  let camaraLigada = false;   // câmara e deteção a funcionar
  let aLigarCamara = false;   // uma tentativa de cada vez
  let corpoDesligado = false; // modo comando: as poses não contam
  let proximaTentativa = null;

  /** Diz o que se passa com a câmara: em baixo, no cartão SEM COMANDO e, se falhou, em voz alta. */
  function avisarCamara(texto, falhou = false) {
    const novo = texto !== SOR.camara.aviso;
    SOR.camara.aviso = texto;
    SOR.camara.falhou = falhou;
    els.estadoMenu.textContent = SOR.utils.semPartir(texto && falhou ? `${texto}. Entretanto, usa o rato.` : texto);
    $('escolha-aviso').textContent = SOR.utils.semPartir(texto);
    $('escolha-aviso').classList.toggle('falhou', falhou);
    if (novo && falhou && SOR.menu.atual === 'ecra-escolha') document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: 'camara', repetirMs: 20000, prioridade: 2 } }));
  }

  async function ligarCamara() {
    if (simular) {
      SOR.simulador.iniciar();
      els.estadoMenu.textContent = 'Simulação: tecla 8 = braço esquerdo de lado; rato nos botões';
      return;
    }
    if (camaraLigada || aLigarCamara || corpoDesligado) return;
    aLigarCamara = true;
    if (!SOR.detetorPose.modelo) SOR.detetorPose.buscarML5().catch(() => {}); // (vem a caminho enquanto se dá a permissão)
    clearTimeout(proximaTentativa);
    const recuperou = SOR.camara.falhou; // (se der certo, avisa quem já tinha desistido)
    let comImagem = false;
    try {
      if (!SOR.camara.aviso) avisarCamara(A_LIGAR);
      await SOR.camara.iniciar(els.video);
      comImagem = true;
      SOR.escolha.ligarVideo(els.video.srcObject);
      SOR.camara.listar().then((todas) => { $('btn-outra-camara').hidden = todas.length < 2; });
      if (SOR.detetorPose.modelo) SOR.detetorPose.retomar(els.video);
      else {
        avisarCamara('A preparar o jogo para te ver… Na primeira vez demora um bocadinho');
        await SOR.detetorPose.iniciar(els.video);
      }
      camaraLigada = true;
      avisarCamara('');
      if (recuperou && SOR.menu.atual === 'ecra-escolha') document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto: 'Pronto, já te consigo ver! Para jogar com o corpo, estica o braço esquerdo para o lado.', chave: 'camara', repetirMs: 0, prioridade: 2 } }));
      if (corpoDesligado) desligarCamaraReal(); // o telemóvel ligou-se enquanto carregava
    } catch (erro) {
      console.warn('Câmara:', erro.name, erro.message);
      const ocupada = ['NotReadableError', 'AbortError'].includes(erro.name);
      // Há imagem, mas faltou o modelo que vê o corpo: a internet falhou a meio, e tenta-se outra vez sozinho
      avisarCamara(comImagem ? 'A internet falhou e ainda não te consigo ver. Estou a tentar outra vez'
        : AVISOS_CAMARA[ocupada ? 'NotReadableError' : erro.name] || `Câmara indisponível (${erro.message})`, true);
      if (ocupada || comImagem) proximaTentativa = setTimeout(ligarCamara, TENTAR_MS);
    }
    aLigarCamara = false;
  }

  if (!simular && navigator.mediaDevices) {
    navigator.mediaDevices.addEventListener('devicechange', ligarCamara);
    if (navigator.permissions) {
      navigator.permissions.query({ name: 'camera' })
        .then((p) => { p.onchange = () => { if (p.state === 'granted') ligarCamara(); }; })
        .catch(() => {}); // (há browsers que não deixam perguntar pela câmara)
    }
  }

  /** Botão OUTRA CÂMARA ou tecla C: passa para a câmara seguinte (fica guardada para a próxima vez). */
  async function trocarCamara() {
    if (simular || aLigarCamara || corpoDesligado) return;
    const nome = await SOR.camara.seguinte();
    if (!nome) { emitirVoz('Só encontro uma câmara.'); return; }
    if (camaraLigada) desligarCamaraReal(); else SOR.camara.parar();
    limparCorpo();
    avisarCamara(`Câmara: ${nome}`);
    ligarCamara();
  }

  // A meio de um jogo, quem estiver a ver não pode passar a ser o jogador (detetor-pose.js)
  SOR.detetorPose.aJogar = () => SOR.menu.atual === null && !SOR.calibracao.ativa;

  // A câmara desligou-se a meio (cabo fora, permissão retirada): avisa e fica à espera dela
  SOR.camara.aoPerder = () => {
    if (!camaraLigada) return;
    desligarCamaraReal();
    limparCorpo();
    avisarCamara('A câmara desligou-se', true);
    els.estado.textContent = SOR.camara.aviso;
    proximaTentativa = setTimeout(ligarCamara, 1500);
  };

  /** Uma última "pose vazia" limpa os cursores, os esqueletos e o boneco. */
  function limparCorpo() {
    SOR.detetorPose.publicar(null, performance.now());
    for (const c of [els.canvas, els.canvasEscolha, els.canvasMapa]) c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }

  /* ---------------- Gestos ou comando ---------------- */
  /* Com o telemóvel o corpo não conta: desliga a câmara de verdade (a luz apaga-se,
   * o portátil poupa processamento) e o boneco volta ao descanso. Volta a ligar-se
   * ao regressar à escolha inicial e no Muro Maluco (a permissão já foi dada). */
  function desligarCamaraReal() {
    if (!camaraLigada) return;
    SOR.detetorPose.parar();
    SOR.camara.parar();
    camaraLigada = false;
  }
  function pararCamara() {
    if (corpoDesligado) return;
    corpoDesligado = true;
    if (simular) SOR.simulador.parado = true;
    else {
      desligarCamaraReal();
      avisarCamara(''); // (sem câmara também se joga: os avisos dela já não interessam)
    }
    limparCorpo();
  }
  function religarCamara() {
    if (!corpoDesligado) return;
    corpoDesligado = false;
    if (simular) SOR.simulador.parado = false;
    else ligarCamara(); // (se ainda estiver a carregar, fica ligada no fim)
  }

  function definirControlo(modo) {
    const antes = modoControlo;
    modoControlo = modo;
    if (modo === 'comando' && antes !== 'comando' && !JOGOS_CORPO.includes(jogoAtual)) pararCamara();
    if (modo !== 'comando' && antes === 'comando') religarCamara();
    document.body.classList.toggle('modo-comando', modo === 'comando');
    SOR.menu.maosDesligadas = modo === 'comando'; // com o telemóvel, sem cursores das mãos
    for (const d of document.querySelectorAll('.dica-jogo')) { // as dicas falam do corpo ou dos polegares
      d.dataset.corpo = d.dataset.corpo || d.textContent;
      d.textContent = d.dataset[modo === 'comando' ? 'polegares' : 'corpo'];
    }
    // Se já houver um jogo ou o mapa a correr, passam a usar o novo controlo
    if (!modo) return;
    if (els.mundo.getAttribute('mundo-menu').ativo) els.mundo.setAttribute('mundo-menu', 'controlo', modo);
    if (els.jogoEstrada.getAttribute('jogo-estrada').ativo) els.jogoEstrada.setAttribute('jogo-estrada', 'controlo', modo);
  }

  function escolherGestos() {
    definirControlo('gestos');
    SOR.escolha.dispensarTelemovel();
    entrarNoJogo();
  }

  function escolherComando() {
    const naEscolha = SOR.menu.atual === 'ecra-escolha';
    definirControlo('comando');
    // (no ecrã inicial fica lá: o telemóvel mostra o botão COMEÇAR, que segue para o jogo)
    if (naEscolha) entrarNoJogo();
    else { atualizarAjudaMapa(); atualizarComando(SOR.menu.atual); } // ligou-se a meio: continua onde está
  }

  /* ---------------- O telemóvel desligou-se a meio ----------------
   * Acontece quando o ecrã dele bloqueia, quando chega uma chamada ou quando a rede falha. O jogo fica
   * em pausa com um aviso e o telemóvel volta a ligar-se sozinho (comando-ligacao.js): continua tudo
   * onde estava. Se ele não voltar, ou se se carregar no botão do aviso, vai para a escolha inicial. */
  const espera = $('espera-telemovel');
  const aEsperar = () => !espera.classList.contains('escondido');
  let desistir = null;
  function esperarTelemovel(sim) {
    clearTimeout(desistir);
    espera.classList.toggle('escondido', !sim);
    if (sim) desistir = setTimeout(semTelemovel, SOR.config.COMANDO.ESPERAR_MS);
  }
  function semTelemovel() {
    esperarTelemovel(false);
    SOR.audio.abafar(false);
    definirControlo(null);
    SOR.menu.mostrar('ecra-escolha');
  }
  document.addEventListener('sor-comando-desligado', () => {
    document.body.classList.remove('comando-inclinar');
    if (modoControlo !== 'comando') return;
    if (['ecra-inicio', 'ecra-escolha'].includes(SOR.menu.atual)) { semTelemovel(); return; } // ainda não há nada a perder
    // Larga o que ele tinha carregado: senão o carro continuava a andar
    const solto = { x: 0, y: 0 };
    for (const detail of [{ tipo: 'comando', ...solto, a: false, b: false }, { tipo: 'bracos', esq: solto, dir: solto, perna: '' }]) {
      document.dispatchEvent(new CustomEvent('sor-comando', { detail }));
    }
    if (SOR.menu.atual === null) pausar();
    $('espera-codigo').textContent = $('codigo-escolha').textContent;
    esperarTelemovel(true);
  });
  document.addEventListener('sor-comando-ligado', () => esperarTelemovel(false));
  $('btn-sem-telemovel').addEventListener('click', semTelemovel);

  const cenaEl = document.querySelector('a-scene');
  const arrancar = () => {
    if (SOR.demo.ativa) { modoAtual = 'sentado'; definirControlo('gestos'); SOR.menu.maosDesligadas = true; if (SOR.manequim.ativo) ligarCamara(); SOR.demo.correr(); return; } // (?demo: joga-se sozinho, sem câmara)
    if (SOR.ponte.nosOculos) { SOR.menu.mostrar('ecra-oculos'); return; } // (a página que vai para dentro dos óculos: sem câmara nem telemóvel)
    SOR.menu.mostrar('ecra-inicio');
    SOR.escolha.iniciar({ aoEscolherGestos: escolherGestos, aoEscolherComando: escolherComando });
    ligarCamara();
    if (!simular) SOR.demo.aEspera();
  };
  if (cenaEl.hasLoaded) arrancar(); else cenaEl.addEventListener('loaded', arrancar);
})();
