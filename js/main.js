/*
 * main.js — Arranque, fluxo entre ecrãs e mini jogos, e HUD.
 *
 * Fluxo:
 *   Início (COMEÇAR: liga som, voz e ecrã inteiro)
 *   Escolha ─ gestos (braço esquerdo de lado) ─┐
 *           └ comando (telemóvel lê o QR) ─────┴→ MAPA (mundo 3D com o carro)
 *   No mapa, cada paragem leva a:  Rua Maluca → jogo → fim (outra vez | mapa)
 *                                  Garagem → dificuldade → modo → mapa
 *                                  Instruções → mapa
 *   Pausa durante o jogo: botão ❚❚ do telemóvel, ou as duas mãos no ar 2 s.
 *
 * Duas formas de controlar TUDO (modoControlo):
 *   'gestos'  — corpo: carro com os braços, jogo com joelhos/braços, menus com a mão (hover 2 s)
 *   'comando' — telemóvel: carro com o joystick, jogo com ◀ ▶ ▲, menus com botões no telemóvel
 *               (os botões de cada ecrã são enviados para o telemóvel como uma lista)
 *
 * Cena 3D por trás de cada ecrã:
 *   'espelho'  ecrãs de menu: o boneco de frente imita o jogador, no relvado
 *   'mapa'     o mundo com o carro (mundo.js)
 *   'jogo'     a jogar (estrada.js, boneco de costas)
 *
 * Opções no endereço: ?simular (poses falsas) · ?dificuldade=facil|media|dificil · ?sentado
 *                     ?janela (o COMEÇAR não põe a página em ecrã inteiro)
 * Teclas de desenvolvimento: S = de pé/sentado | D = debug | R = recomeçar (fim do jogo)
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const simular = params.has('simular');
  let dificuldade = ['facil', 'media', 'dificil'].includes(params.get('dificuldade')) ? params.get('dificuldade') : 'media';
  let modoAtual = params.has('sentado') ? 'sentado' : 'pe';
  let modoControlo = null; // 'gestos' | 'comando' (escolhido no 1.º ecrã)

  const els = {
    estado: $('estado'), estadoMenu: $('estado-menu'), flash: $('flash'),
    mensagem: $('mensagem'), painel: $('painel-estrada'), vidas: $('vidas'), percurso: $('percurso'),
    dica: $('dica-estrada'),
    video: $('video'), canvas: $('esqueleto'), canvasEscolha: $('esqueleto-escolha'), canvasMapa: $('esqueleto-mapa'),
    debug: $('debug'), avatar: $('avatar'),
    jogoEstrada: $('jogo-estrada'), mundo: $('mundo'), cenarioEspelho: $('cenario-espelho'),
    jogoMuro: $('jogo-muro'), painelMuro: $('painel-muro'), jogoChuva: $('jogo-chuva'),
  };
  const estrada = () => els.jogoEstrada.components['jogo-estrada'];
  const muro = () => els.jogoMuro.components['jogo-muro'];
  const chuva = () => els.jogoChuva.components['jogo-chuva'];
  // Mini jogo a correr: 'rua' | 'muro' | 'chuva' | null. jogo() devolve o componente dele.
  let jogoAtual = null;
  const jogo = () => (jogoAtual === 'muro' ? muro() : jogoAtual === 'chuva' ? chuva() : estrada());
  // Jogos que se jogam SEMPRE com o corpo (também no modo comando: a câmara liga-se)
  const JOGOS_CORPO = ['muro', 'chuva'];
  const TITULOS_COMANDO = { muro: 'Muro Maluco: polegares = braços', chuva: 'Chuva de Coisas: polegares = braços' };

  if (simular) $('aviso-simular').textContent = 'MODO SIMULAÇÃO';

  /* ---------------- Cena 3D por trás de cada ecrã ----------------
   * A ordem importa: quem sai repõe a câmara ANTES de quem entra a guardar. */
  function cena(modo) {
    if (modo !== 'jogo') els.jogoEstrada.setAttribute('jogo-estrada', { ativo: false, montra: false });
    if (modo !== 'muro') els.jogoMuro.setAttribute('jogo-muro', 'ativo', false);
    if (modo !== 'chuva') els.jogoChuva.setAttribute('jogo-chuva', 'ativo', false);
    if (modo !== 'mapa') els.mundo.setAttribute('mundo-menu', 'ativo', false);
    els.cenarioEspelho.setAttribute('visible', modo === 'espelho' || modo === 'chuva');
    els.painel.classList.toggle('escondido', modo !== 'jogo');
    jogoAtual = modo === 'jogo' ? 'rua' : JOGOS_CORPO.includes(modo) ? modo : null;
    document.body.classList.toggle('jogo-corpo', JOGOS_CORPO.includes(modo));
    document.body.classList.toggle('jogo-rua', modo === 'jogo');
    // Música da v1 no mapa, nos menus e na Rua Maluca; o Muro e a Chuva têm a sua (com ritmo)
    if (SOR.audio) SOR.audio.musica(JOGOS_CORPO.includes(modo) ? null : 'menu');
    // Modo comando: joga-se SÓ com o telemóvel (também nos jogos de corpo, ex.: num cardboard).
    // Nesses jogos os polegares mexem os braços do boneco (corpo-comando.js); a câmara fica desligada.
    if (modoControlo === 'comando') {
      pararCamara();
      if (JOGOS_CORPO.includes(modo)) SOR.corpoComando.ligar(); else SOR.corpoComando.desligar();
    } else {
      SOR.corpoComando.desligar();
    }
    // Com o telemóvel só há braços: os jogos de corpo usam as regras do modo sentado (as pernas não contam)
    const modoCorpo = modoControlo === 'comando' ? 'sentado' : modoAtual;

    if (modo === 'espelho') {
      els.avatar.object3D.visible = true;
      els.avatar.setAttribute('avatar-pose', 'deCostas', false);
    } else if (modo === 'mapa') {
      els.avatar.object3D.visible = false; // no mapa o boneco vai dentro do carro
      els.mundo.setAttribute('mundo-menu', { ativo: true, controlo: modoControlo || 'gestos' });
    } else if (modo === 'jogo') {
      els.avatar.object3D.visible = true;
      els.avatar.setAttribute('avatar-pose', 'deCostas', true);
      els.jogoEstrada.setAttribute('jogo-estrada', {
        ativo: true, montra: false, dificuldade, modo: modoAtual, controlo: modoControlo || 'gestos',
      });
    } else if (modo === 'muro') {
      els.avatar.object3D.visible = true;
      els.avatar.setAttribute('avatar-pose', 'deCostas', true);
      els.jogoMuro.setAttribute('jogo-muro', { ativo: true, dificuldade, modo: modoCorpo, controlo: modoControlo || 'gestos' });
    } else if (modo === 'chuva') {
      // Boneco de frente, como num espelho: o jogador vê as mãos dele a apanhar
      els.avatar.object3D.visible = true;
      els.avatar.setAttribute('avatar-pose', 'deCostas', false);
      els.jogoChuva.setAttribute('jogo-chuva', { ativo: true, dificuldade, modo: modoCorpo, controlo: modoControlo || 'gestos' });
    }
  }

  const ECRAS_ESPELHO = ['ecra-inicio', 'ecra-escolha', 'ecra-dificuldade', 'ecra-modo', 'ecra-instrucoes'];
  SOR.menu.aoMudar = (id) => {
    if (ECRAS_ESPELHO.includes(id)) cena('espelho');
    else if (id === 'ecra-mapa') cena('mapa');
    marcarEscolhas();
    atualizarAjudaMapa();
    atualizarComando(id);
  };

  /** Pinta de amarelo a dificuldade e o modo escolhidos. */
  function marcarEscolhas() {
    document.querySelectorAll('[data-acao="dificuldade"]').forEach((b) => b.classList.toggle('selecionado', b.dataset.valor === dificuldade));
    document.querySelectorAll('[data-acao="modo"]').forEach((b) => b.classList.toggle('selecionado', b.dataset.valor === modoAtual));
  }

  function atualizarAjudaMapa() {
    const inclinar = document.body.classList.contains('comando-inclinar');
    $('ajuda-mapa').innerHTML = modoControlo === 'comando'
      ? (inclinar ? '📱 <b>Inclina o telemóvel</b> para conduzir' : '🕹️ <b>Joystick</b> para conduzir') +
        ' · <b>ENTRAR</b> numa paragem · <b>BUZINA</b> 📯'
      : '💪 Estica um <b>braço para o lado</b> para andar · <b>fica parado</b> numa paragem para entrar';
  }

  /* ---------------- O que o telemóvel mostra em cada ecrã ---------------- */
  function atualizarComando(id) {
    if (modoControlo !== 'comando') return;
    if (id === 'ecra-mapa') {
      SOR.escolha.enviar({ tipo: 'layout', layout: 'conduzir', titulo: 'Conduz até uma paragem' });
    } else if (id === null && JOGOS_CORPO.includes(jogoAtual)) {
      // Jogos com o corpo, só com o telemóvel: cada polegar é um braço (layout "braços")
      SOR.escolha.enviar({ tipo: 'layout', layout: 'bracos', titulo: TITULOS_COMANDO[jogoAtual] });
    } else if (id === null) {
      SOR.escolha.enviar({ tipo: 'layout', layout: 'rua', titulo: 'Rua Maluca' });
    } else {
      // Ecrã com botões: o telemóvel mostra os mesmos botões, como lista
      const sec = $(id);
      if (!sec) return;
      const titulo = sec.querySelector('h1, h2');
      const opcoes = [...sec.querySelectorAll('button:not(:disabled)')].map((b, i) => {
        const texto = b.dataset.texto || b.textContent.replace(/\s+/g, ' ').trim();
        const sair = /VOLTAR|SAIR|MAPA/.test(texto);
        return { id: `opcao-${i}`, texto, cor: sair ? 'vermelho' : b.classList.contains('selecionado') ? 'azul' : 'verde' };
      });
      SOR.escolha.enviar({
        tipo: 'layout', layout: 'lista', opcoes,
        titulo: sec.dataset.titulo ||
          (titulo ? (titulo.getAttribute('aria-label') || titulo.dataset.texto || titulo.textContent).trim() : ''),
      });
    }
  }

  document.addEventListener('sor-comando', (e) => {
    const m = e.detail;
    if (modoControlo !== 'comando' || m.tipo !== 'botao') return;
    const atual = SOR.menu.atual;
    if (m.botao.startsWith('opcao-') && atual) {
      // Botão da lista do telemóvel → o mesmo botão no ecrã
      const botoes = $(atual).querySelectorAll('button:not(:disabled)');
      const b = botoes[Number(m.botao.slice(6))];
      if (b) b.click();
    } else if (m.botao === 'pausa' && atual === null) {
      pausar();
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
      if (m.zona.id === 'rua') iniciarRua();
      if (m.zona.id === 'muro') iniciarMuro();
      if (m.zona.id === 'chuva') iniciarChuva();
      if (m.zona.id === 'garagem') SOR.menu.mostrar('ecra-dificuldade');
      if (m.zona.id === 'instrucoes') SOR.menu.mostrar('ecra-instrucoes');
    }
    if (m.tipo === 'buzina') SOR.escolha.enviar({ tipo: 'vibrar', ms: 150 });
    if (m.tipo === 'zona' && m.zona && modoControlo === 'comando') SOR.escolha.enviar({ tipo: 'vibrar', ms: 40 });
  });

  function iniciarRua() {
    jogoAtual = 'rua'; // antes de mostrar(null): o telemóvel recebe logo o ecrã certo
    SOR.menu.mostrar(null);
    cena('jogo');
  }

  function iniciarMuro() {
    jogoAtual = 'muro';
    SOR.menu.mostrar(null);
    cena('muro');
  }

  function iniciarChuva() {
    jogoAtual = 'chuva';
    SOR.menu.mostrar(null);
    cena('chuva');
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
  function comecarSessao(verdadeiro) {
    if (SOR.menu.atual !== 'ecra-inicio') return;
    if (verdadeiro && !params.has('janela') && SOR.ecraInteiro) SOR.ecraInteiro.entrar();
    SOR.menu.mostrar(modoControlo === 'comando' ? 'ecra-mapa' : 'ecra-escolha');
  }
  const INICIO_MAOS_MS = 2000;
  let inicioMaosDesde = null;
  function verificarGestoInicio(analise, t) {
    const maos = SOR.menu.atual === 'ecra-inicio' && SOR.poses.verificarPose(analise, '2maosnoar');
    if (!maos) inicioMaosDesde = null;
    else if (inicioMaosDesde === null) inicioMaosDesde = t;
    const p = inicioMaosDesde === null ? 0 : Math.min(1, (t - inicioMaosDesde) / INICIO_MAOS_MS);
    $('progresso-inicio').style.width = `${Math.round(p * 100)}%`;
    if (p >= 1) { inicioMaosDesde = null; comecarSessao(false); }
  }

  // Muro Maluco: a pausa automática (jogador fora da câmara) durou muito → abre a pausa
  document.addEventListener('sor-pedir-pausa', () => { if (SOR.menu.atual === null) pausar(); });

  // Gestos: as duas mãos no ar durante PAUSA_MAOS_MS → pausa
  const PAUSA_MAOS_MS = 2000;
  let maosNoArDesde = null;
  function verificarGestoPausa(analise, t) {
    // (Só na Rua Maluca: no Muro Maluco "braços no ar" é uma das poses do jogo)
    const aJogar = modoControlo === 'gestos' && SOR.menu.atual === null && jogoAtual === 'rua' &&
      ['jogar', 'contagem'].includes(estrada().estado);
    if (!aJogar || !SOR.poses.verificarPose(analise, '2maosnoar')) { maosNoArDesde = null; return; }
    if (maosNoArDesde === null) maosNoArDesde = t;
    if (t - maosNoArDesde >= PAUSA_MAOS_MS) { maosNoArDesde = null; pausar(); }
  }

  /* ---------------- Botões dos ecrãs (rato, mão ou telemóvel) ---------------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.ecra button');
    if (!b || b.disabled) return;
    const acao = b.dataset.acao;
    if (acao === 'ir') {
      SOR.menu.mostrar(b.dataset.destino);
    } else if (acao === 'dificuldade') {
      dificuldade = b.dataset.valor;
      SOR.menu.mostrar('ecra-modo');
    } else if (acao === 'modo') {
      modoAtual = b.dataset.valor;
      els.jogoEstrada.setAttribute('jogo-estrada', 'modo', modoAtual);
      SOR.menu.mostrar('ecra-mapa');
    } else if (acao === 'repetir') {
      SOR.menu.mostrar(null);
      jogo().comecar();
    } else if (acao === 'iniciar') {
      comecarSessao(e.isTrusted);
    } else if (acao === 'som') {
      SOR.audio.alternar();
    } else if (acao === 'voz') {
      if (SOR.voz) SOR.voz.alternar();
    } else if (acao === 'continuar') {
      SOR.menu.mostrar(null);
      SOR.audio.abafar(false);
      jogo().continuar();
    } else if (acao === 'sair') {
      SOR.audio.abafar(false);
      SOR.menu.mostrar('ecra-mapa');
    }
  });

  /* ---------------- Mensagens grandes ---------------- */
  let temporizadorFlash = null;
  function mostrarFlash(texto) {
    els.flash.textContent = texto;
    els.flash.classList.add('visivel');
    clearTimeout(temporizadorFlash);
    temporizadorFlash = setTimeout(() => els.flash.classList.remove('visivel'), 500);
  }
  // Pedidos de vibração dos jogos (pose certa, coisa apanhada…): só com o telemóvel
  document.addEventListener('sor-vibrar', (e) => {
    if (modoControlo === 'comando') SOR.escolha.enviar({ tipo: 'vibrar', ms: e.detail.ms });
  });

  document.addEventListener('sor-flash', (e) => {
    mostrarFlash(e.detail.texto);
    // Com o telemóvel (sem olhar para ele): o resultado sente-se na mão, por vibração
    if (modoControlo !== 'comando' || !jogoAtual) return;
    const t = String(e.detail.texto || '').toUpperCase();
    if (/PERFEITO|COMBO|NÍVEL|GANHA/.test(t)) SOR.escolha.enviar({ tipo: 'vibrar', ms: [40, 40, 40, 40, 80] });
    else if (/BOA|VAI/.test(t)) SOR.escolha.enviar({ tipo: 'vibrar', ms: 60 });
    else if (/UPS|AU|POW|SPLASH/.test(t)) SOR.escolha.enviar({ tipo: 'vibrar', ms: [220, 80, 220] });
  });

  /* ---------------- Vidas da Rua Maluca: corações desenhados (SVG) ----------------
   * Cheios = vidas que restam; vazios = perdidas. Ao perder uma vida, o coração
   * "parte-se" (abana, racha e encolhe) e o ecrã pisca a vermelho; ao ganhar uma
   * (subir de nível), o coração aparece com um salto. Só se redesenha quando muda. */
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

  /* ---------------- HUD do mini jogo da estrada ---------------- */
  document.addEventListener('sor-hud', (e) => {
    const h = e.detail;
    const anterior = estadoHud[h.jogo];
    estadoHud[h.jogo] = h.estado;
    if (['montra', 'inativo', 'pausa'].includes(h.estado)) { els.mensagem.textContent = ''; return; }
    if (h.jogo === 'estrada') { // (os painéis do Muro e da Chuva são atualizados pelos próprios jogos)
      desenharVidas(h.vidas, Math.max(SOR.config.ESTRADA.VIDAS, h.vidas));
      desenharPercurso(h);
    }
    els.mensagem.textContent = h.mensagem || '';
    els.mensagem.classList.toggle('contagem', h.estado === 'contagem' || h.estado === 'retomar');
    let sub = h.submensagem || '';
    // Rua Maluca: recorde de faixas (guardado no browser, por dificuldade e modo)
    if (h.estado === 'fim' && h.jogo === 'estrada' && anterior !== 'fim') {
      const r = SOR.recordes.registar('rua', `${dificuldade}-${modoAtual}`, h.pontos);
      recordeRua = r.novo ? 'NOVO RECORDE! 🏆' : `Recorde: ${r.melhor} faixas`;
    }
    if (h.estado === 'fim' && h.jogo === 'estrada') sub = recordeRua;
    if (sub) {
      const small = document.createElement('small');
      small.textContent = sub;
      els.mensagem.appendChild(small);
    }
    // Fim do jogo: "Jogar outra vez" e "Mapa" por cima do jogo
    if (h.estado === 'fim' && SOR.menu.atual !== 'ecra-fim') SOR.menu.mostrar('ecra-fim');
  });
  const estadoHud = {};
  let recordeRua = '';

  /* ---------------- Teclas de desenvolvimento ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.key === 's' || e.key === 'S') {
      modoAtual = modoAtual === 'pe' ? 'sentado' : 'pe';
      els.jogoEstrada.setAttribute('jogo-estrada', 'modo', modoAtual);
      els.jogoMuro.setAttribute('jogo-muro', 'modo', modoAtual);
      els.jogoChuva.setAttribute('jogo-chuva', 'modo', modoAtual);
      marcarEscolhas();
    }
    if ((e.key === 'Enter' || e.key === ' ') && SOR.menu.atual === 'ecra-inicio' && !e.repeat) {
      e.preventDefault();
      comecarSessao(true);
    }
    if (e.key === 'd' || e.key === 'D') els.debug.classList.toggle('escondido');
    if ((e.key === 'r' || e.key === 'R') && SOR.menu.atual === 'ecra-fim') {
      SOR.menu.mostrar(null);
      if (JOGOS_CORPO.includes(jogoAtual)) jogo().comecar(); // (a Rua Maluca trata do R sozinha)
    }
    // P ou Esc: pausa / continua (útil para quem acompanha o jogador)
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat) {
      if (SOR.menu.atual === null && jogoAtual) pausar();
      else if (SOR.menu.atual === 'ecra-pausa') $('ecra-pausa').querySelector('[data-acao="continuar"]').click();
    }
  });

  /* ---------------- A cada deteção ---------------- */
  let ultimoDebug = 0;
  document.addEventListener('sor-pose', (e) => {
    const { pose, analise, t, largura, altura } = e.detail;
    desenharEsqueleto(els.canvas, pose, largura, altura);
    if (SOR.menu.atual === 'ecra-escolha') desenharEsqueleto(els.canvasEscolha, pose, largura, altura);
    if (SOR.menu.atual === 'ecra-mapa' && modoControlo === 'gestos') desenharEsqueleto(els.canvasMapa, pose, largura, altura);
    verificarGestoPausa(analise, t);
    verificarGestoInicio(analise, t);

    if (!pose) els.estado.textContent = 'Não te vejo… põe-te em frente à câmara';
    else if (!analise) els.estado.textContent = 'Mostra os ombros à câmara';
    else if (modoAtual === 'pe' && !analise.temPernas) els.estado.textContent = 'Afasta-te: preciso de ver os joelhos';
    else els.estado.textContent = 'A ver-te bem ✔';

    if (t - ultimoDebug > 100) {
      ultimoDebug = t;
      const comp = estrada();
      const g = comp && comp.gestor;
      els.debug.textContent =
        `deteções/s: ${simular ? '30 (simulado)' : SOR.detetorPose.deteccoesPorSeg.toFixed(1)}\n` +
        (g ? `gestor: ${g.estado}  candidato: ${g.candidato || '-'}\n` : '') +
        (comp && comp.seletor
          ? `coluna: ${comp.seletor.coluna}  posição: ${(comp.seletor.ultimaPosicao ?? 0).toFixed(2)}  centro: ${comp.seletor.centro.toFixed(2)}\n`
          : '') +
        `poses ativas: ${analise ? SOR.poses.posesAtivas(analise).join(', ') || '-' : '-'}`;
    }
  });

  /* ---------------- Esqueleto 2D na miniatura da câmara ---------------- */
  const LIGACOES = [
    ['left_shoulder', 'right_shoulder'], ['left_hip', 'right_hip'],
    ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'],
    ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'],
    ['left_hip', 'left_knee'], ['left_knee', 'left_ankle'],
    ['right_hip', 'right_knee'], ['right_knee', 'right_ankle'],
  ];
  function desenharEsqueleto(canvas, pose, largura, altura) {
    const ctx = canvas.getContext('2d');
    if (canvas.width !== largura) { canvas.width = largura; canvas.height = altura; }
    ctx.clearRect(0, 0, largura, altura);
    if (simular) { ctx.fillStyle = '#333'; ctx.fillRect(0, 0, largura, altura); }
    if (!pose) return;
    const min = SOR.config.CONFIANCA_MIN;
    ctx.lineWidth = 6; ctx.strokeStyle = '#2ec4b6'; ctx.lineCap = 'round';
    for (const [a, b] of LIGACOES) {
      const p = pose[a], q = pose[b];
      if (!p || !q || p.confidence < min || q.confidence < min) continue;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    ctx.fillStyle = '#ffd23f';
    for (const k of pose.keypoints) {
      if (k.confidence < min) continue;
      ctx.beginPath(); ctx.arc(k.x, k.y, 6, 0, Math.PI * 2); ctx.fill();
    }
  }

  /* ---------------- Arranque ----------------
   * A câmara liga logo ao abrir a página: os menus já se usam com as mãos.
   * Enquanto carrega (ou se falhar), o rato funciona. */
  async function ligarCamara() {
    if (simular) {
      SOR.simulador.iniciar();
      els.estadoMenu.textContent = 'Simulação: tecla 8 = braço esquerdo de lado; rato nos botões';
      return;
    }
    try {
      els.estadoMenu.textContent = 'A ligar a câmara…';
      await SOR.camara.iniciar(els.video);
      els.estadoMenu.textContent = 'A carregar o modelo de poses…';
      SOR.escolha.ligarVideo(els.video.srcObject);
      await SOR.detetorPose.iniciar(els.video);
      camaraLigada = true;
      els.estadoMenu.textContent = '';
      if (corpoDesligado) desligarCamaraReal(); // o telemóvel ligou-se enquanto carregava
    } catch (erro) {
      console.error(erro);
      els.estadoMenu.textContent = 'Câmara indisponível (' +
        (erro.name === 'NotAllowedError' ? 'sem permissão' : erro.message) + '). Usa o rato.';
    }
  }

  /* ---------------- Gestos ou comando ---------------- */
  /* Com o telemóvel o corpo não conta: desliga a câmara de verdade (a luz apaga-se,
   * o portátil poupa processamento) e o boneco volta ao descanso. Volta a ligar-se
   * ao regressar à escolha inicial e no Muro Maluco (a permissão já foi dada). */
  let camaraLigada = false;   // câmara e deteção a funcionar
  let corpoDesligado = false; // modo comando: as poses não contam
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
    else desligarCamaraReal();
    // Uma última "pose vazia" limpa os cursores, os esqueletos e o boneco
    SOR.detetorPose.publicar(null, performance.now());
    for (const c of [els.canvas, els.canvasEscolha, els.canvasMapa]) c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }
  async function religarCamara() {
    if (!corpoDesligado) return;
    corpoDesligado = false;
    if (simular) { SOR.simulador.parado = false; return; }
    if (camaraLigada || !SOR.detetorPose.modelo) return; // ainda a carregar: liga-se no fim
    try {
      await SOR.camara.iniciar(els.video);
      if (corpoDesligado) { SOR.camara.parar(); return; } // entretanto voltou a ser preciso desligar
      SOR.escolha.ligarVideo(els.video.srcObject);
      SOR.detetorPose.retomar(els.video);
      camaraLigada = true;
    } catch (erro) {
      console.error(erro);
      els.estadoMenu.textContent = 'Câmara indisponível. Usa o rato.';
    }
  }

  function definirControlo(modo) {
    const antes = modoControlo;
    modoControlo = modo;
    if (modo === 'comando' && antes !== 'comando' && !JOGOS_CORPO.includes(jogoAtual)) pararCamara();
    if (modo !== 'comando' && antes === 'comando') religarCamara();
    document.body.classList.toggle('modo-comando', modo === 'comando');
    SOR.menu.maosDesligadas = modo === 'comando'; // com o telemóvel, sem cursores das mãos
    // Se já houver um jogo ou o mapa a correr, passam a usar o novo controlo
    if (!modo) return;
    if (els.mundo.getAttribute('mundo-menu').ativo) els.mundo.setAttribute('mundo-menu', 'controlo', modo);
    if (els.jogoEstrada.getAttribute('jogo-estrada').ativo) els.jogoEstrada.setAttribute('jogo-estrada', 'controlo', modo);
  }

  function escolherGestos() {
    definirControlo('gestos');
    SOR.menu.mostrar('ecra-mapa');
  }

  function escolherComando() {
    const naEscolha = SOR.menu.atual === 'ecra-escolha';
    definirControlo('comando');
    // (no ecrã inicial fica lá: o telemóvel mostra o botão COMEÇAR, que segue para o mapa)
    if (naEscolha) SOR.menu.mostrar('ecra-mapa');
    else { atualizarAjudaMapa(); atualizarComando(SOR.menu.atual); } // ligou-se a meio: continua onde está
  }

  // Se o telemóvel se desligar no modo comando, volta à escolha (o mesmo código continua válido)
  document.addEventListener('sor-comando-desligado', () => {
    document.body.classList.remove('comando-inclinar');
    if (modoControlo !== 'comando') return;
    definirControlo(null);
    SOR.menu.mostrar('ecra-escolha');
  });

  const cenaEl = document.querySelector('a-scene');
  const arrancar = () => {
    SOR.menu.mostrar('ecra-inicio');
    SOR.escolha.iniciar({ aoEscolherGestos: escolherGestos, aoEscolherComando: escolherComando });
    ligarCamara();
  };
  if (cenaEl.hasLoaded) arrancar(); else cenaEl.addEventListener('loaded', arrancar);
})();
