/*
 * comando.js — Página do comando no telemóvel (comando.html), estilo "consola":
 * telemóvel deitado, joystick à esquerda, botões redondos grandes à direita.
 *
 * O JOGO decide o que o comando mostra, com mensagens { tipo: 'layout', ... }:
 *   'conduzir'  menu com o carro: joystick + ENTRAR (a) + BUZINA (b)
 *   'rua'       mini jogo Rua Maluca: ◀ ▶ (coluna) + ▲ (avançar)
 *   'bracos'    Muro Maluco, Chuva de Coisas e Segue o Ritmo: cada polegar mexe um braço
 *               → { pernas: ['joelho', 'afastadas'] } mostra ao meio os botões dessas pernas
 *   'lista'     os botões de um menu → { opcoes: [{ id, texto, cor, img, fundo, escolhido }], escolha }
 *               Com img é um quadrado com a imagem (personagens, carros); sem img, um botão com
 *               texto. escolha: true mostra também a opção escolhida em grande.
 *               varias: { conta, frase, chega } deixa escolher vários quadrados e mostra a contagem.
 *               campo: { valor, max, dica } põe em cima uma caixa para escrever (o nome no ranking).
 *               Uma opção com cores: [cor, lado] é uma aba (os jogos do ranking, as prateleiras da loja).
 *               Um quadrado com nota: [classe, texto] mostra essa etiqueta no lugar do nome (o preço).
 *               vivo: true = os textos dos botões podem mudar e o menu continua a ser o mesmo.
 *               moedas: quantas o jogador tem (aparecem no topo); dica: texto enquanto nada está escolhido.
 *
 * Modo INCLINAR (botão no topo): em vez do joystick, conduz-se inclinando o telemóvel
 * (inclinacao.js). No mapa a inclinação faz de joystick; na Rua Maluca, inclinar para
 * um lado muda de coluna (e é preciso voltar ao meio antes de mudar outra vez).
 * Tocar no nível de bolha põe a posição atual como "parado".
 *
 * Mensagens enviadas ao PC:
 *   { tipo: 'comando', x, y, a, b }   20× por segundo (joystick −1..1, y > 0 = para cima;
 *                                     a/b = botões carregados)
 *   { tipo: 'inclinar', ativo }       o modo INCLINAR foi ligado/desligado (texto de ajuda no PC)
 *   { tipo: 'botao', botao }          no momento em que se carrega num botão
 *                                     ('a' | 'b' | 'esq' | 'dir' | 'cima' | 'pausa' | id da lista)
 *   { tipo: 'texto', texto }          o que está escrito na caixa do campo, a cada letra
 *   { tipo: 'bracos', esq, dir, perna }  20× por segundo no layout 'bracos' (ver corpo-comando.js)
 *   { tipo: 'pong', t }               resposta ao 'ping' (mede o atraso)
 * Mensagens recebidas: 'layout', 'ping', 'vibrar' { ms }, 'perna' { qual } (o jogo baixou as pernas),
 * 'imagem' { nome, src } (os retratos dos quadrados: chegam depois do layout e só uma vez; o campo
 * img das opções diz o nome).
 *
 * No computador (para testar): setas = joystick (ou ◀ ▶ ▲ na rua), Enter = a, Espaço = b.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const C = SOR.config.COMANDO;
  const params = new URLSearchParams(location.search);

  let ligacao = null;
  let layoutAtual = 'conduzir';
  const joy = { x: 0, y: 0 };            // joystick tátil
  const carregados = { a: false, b: false };
  const teclas = {};
  const PREF_INCLINAR = 'segueoritmo2-inclinar';
  let inclinar = false;                  // modo INCLINAR ligado
  let colunaArmada = true;               // Rua Maluca: pode mudar de coluna pela inclinação

  /* ======================= Sem zoom =======================
   * O CSS (touch-action) trata de quase tudo. Isto apanha o que falta no iPhone, que ignora o
   * "user-scalable=no" da página: dois polegares nos botões contavam como beliscar o ecrã. */
  const travar = (e) => e.preventDefault();
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu']) {
    document.addEventListener(ev, travar, { passive: false });
  }
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) travar(e); }, { passive: false });

  /* ======================= 1) Ligar ======================= */
  const campo = $('codigo');
  if (params.get('codigo')) campo.value = params.get('codigo').replace(/\D/g, '').slice(0, 4);

  $('btn-ligar').addEventListener('click', () => {
    const codigo = campo.value.replace(/\D/g, '');
    if (codigo.length !== 4) { $('estado-ligar').textContent = 'O código tem 4 números.'; return; }
    ecraInteiroDeitado();
    ligar(codigo);
    // Se da última vez se jogou a inclinar, volta a ligar (este toque permite pedir os sensores)
    let pref = false;
    try { pref = localStorage.getItem(PREF_INCLINAR) === 'sim'; } catch (e) { /* sem localStorage */ }
    if (pref) definirInclinar(true);
  });

  const PORQUE = {
    trocado: 'Outro telemóvel ligou-se a este jogo.',
    dispensado: 'O jogo continuou com gestos. Para usar o telemóvel, liga outra vez.',
  };
  function ligar(codigo) {
    $('ecra-ligar').classList.add('escondido');
    $('ecra-comando').classList.remove('escondido');
    document.body.classList.add('no-comando');
    $('titulo-layout').textContent = `A ligar ao jogo ${codigo}…`;
    manterEcraLigado();

    ligacao = SOR.ligacao.ligarAoJogo(codigo, {
      aoLigar() {
        document.body.classList.remove('a-religar');
        $('estado-ligacao').classList.add('ligado');
        $('titulo-layout').textContent = `Jogo ${codigo}`;
        vibrar(80);
        if (inclinar) ligacao.enviar({ tipo: 'inclinar', ativo: true });
      },
      aoMensagem(msg) {
        if (msg.tipo === 'ping') ligacao.enviar({ tipo: 'pong', t: msg.t });
        else if (msg.tipo === 'vibrar') vibrar(msg.ms || 60);
        else if (msg.tipo === 'layout') mostrarLayout(msg);
        else if (msg.tipo === 'imagem') receberImagem(msg);
        else if (msg.tipo === 'perna') porPerna(msg.qual);
      },
      // Bloqueou, chegou uma chamada ou a rede falhou: a ligação volta sozinha e o jogo espera em pausa
      aoPerder() {
        document.body.classList.add('a-religar');
        $('estado-ligacao').classList.remove('ligado');
        for (const centrar of centrarBracos) centrar();
        soltarTudo();
      },
      aoDesligar(motivo) { voltarAoInicio(PORQUE[motivo] || 'O jogo desligou-se. Liga outra vez.'); },
      aoErro(texto) { voltarAoInicio(texto); },
    });
  }

  $('btn-mudar-codigo').addEventListener('click', () => voltarAoInicio(''));

  function voltarAoInicio(texto) {
    if (ligacao) ligacao.fechar();
    ligacao = null;
    $('estado-ligacao').classList.remove('ligado');
    $('ecra-comando').classList.add('escondido');
    $('ecra-ligar').classList.remove('escondido');
    document.body.classList.remove('no-comando', 'com-cartoes', 'a-religar');
    listaMostrada = '';
    $('estado-ligar').textContent = texto;
  }

  /* ======================= 2) Layouts ======================= */
  function mostrarLayout(msg) {
    if (msg.layout !== layoutAtual) for (const centrar of centrarBracos) centrar();
    layoutAtual = msg.layout;
    if (msg.titulo) $('titulo-layout').textContent = msg.titulo;
    document.body.dataset.layout = msg.layout;
    for (const id of ['conduzir', 'rua', 'lista', 'bracos']) $('layout-' + id).classList.toggle('escondido', id !== msg.layout);
    if (msg.layout === 'lista') {
      if (!mostrarLista(msg)) return; // é o mesmo menu: só mudou a escolha
    } else {
      document.body.classList.remove('com-cartoes');
      listaMostrada = '';
    }
    if (msg.layout === 'bracos') mostrarPernas(msg.pernas || []);
    const noMapa = msg.layout === 'conduzir'; // no mapa, o botão da pausa abre a lista de todos os jogos
    $('btn-pausa').textContent = noMapa ? '☰' : '❚❚';
    $('btn-pausa').setAttribute('aria-label', noMapa ? 'Todos os jogos' : 'Pausa');
    soltarTudo();
    vibrar(25);
  }

  /* ---------------- Menus: quadrados com imagem e botões com texto ---------------- */
  const imagens = {};       // nome → imagem (guardadas: o PC só manda cada uma uma vez)
  let listaMostrada = '';   // o menu que está no ecrã
  let opcoesAtuais = [];
  let contagem = null;      // ao escolher vários: { conta, frase, chega }
  let dica = '';            // o que diz a montra enquanto não há nada escolhido
  const CORES = ['verde', 'amarelo', 'vermelho', 'azul', 'cinzento'];

  function criar(tipo, classe, pai, texto = '') {
    const el = document.createElement(tipo);
    el.className = classe;
    el.textContent = texto;
    pai.appendChild(el);
    return el;
  }
  function porImagem(img, nome) {
    img.dataset.imagem = nome;
    // As imagens do próprio projeto (assets/…) vêm pelo caminho; os retratos, pelo nome
    const src = imagens[nome] || (nome.includes('/') ? nome : '');
    if (src) img.src = src; else img.removeAttribute('src');
  }
  function receberImagem({ nome, src }) {
    imagens[nome] = src;
    document.querySelectorAll(`img[data-imagem="${nome}"]`).forEach((i) => { i.src = src; });
  }

  /** Desenha o menu. Devolve false se já era este: nesse caso só mudam as escolhas. */
  function mostrarLista(msg) {
    opcoesAtuais = msg.opcoes || [];
    contagem = msg.varias;
    dica = msg.dica || '';
    $('carteira').classList.toggle('escondido', typeof msg.moedas !== 'number');
    $('carteira').querySelector('b').textContent = msg.moedas;
    const chave = JSON.stringify([!!msg.campo, ...opcoesAtuais.map((o) => [o.id, ...(msg.vivo ? [] : [o.texto, o.cor]), o.img])]);
    if (chave === listaMostrada) { marcarEscolha(); return false; }
    listaMostrada = chave;
    const comPainel = msg.escolha || contagem; // à direita dos quadrados

    const lista = $('layout-lista');
    const cartoes = opcoesAtuais.filter((o) => o.img);
    const botoes = opcoesAtuais.filter((o) => !o.img);
    const abasEmCima = cartoes.length > 0 && botoes.some((o) => o.cores);
    lista.innerHTML = '';
    document.body.classList.toggle('com-cartoes', cartoes.length > 0);
    lista.classList.toggle('so-cartoes', cartoes.length > 0 && !comPainel);
    lista.classList.toggle('poses', !!contagem);
    lista.classList.toggle('loja', abasEmCima);
    lista.dataset.n = opcoesAtuais.length;

    let sitioBotoes = lista, sitioAbas = null;
    lista.classList.toggle('com-campo', !!msg.campo);
    if (msg.campo) {
      const escrita = criar('input', 'campo-nome', lista);
      Object.assign(escrita, { type: 'text', value: msg.campo.valor, maxLength: msg.campo.max, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
      escrita.setAttribute('aria-label', msg.campo.dica);
      escrita.setAttribute('autocapitalize', 'characters');
      escrita.addEventListener('focus', () => escrita.select());
      escrita.addEventListener('input', () => { if (ligacao) ligacao.enviar({ tipo: 'texto', texto: escrita.value }); });
      escrita.addEventListener('keydown', (e) => {
        e.stopPropagation(); // (as letras não são teclas do comando)
        if (e.key === 'Enter') { escrita.blur(); enviarBotao(botoes[0].id); } // o primeiro botão é GUARDAR
      });
      sitioBotoes = criar('div', 'linha-botoes', lista);
    }
    if (cartoes.length) {
      const coluna = abasEmCima ? criar('div', 'coluna-loja', lista) : lista;
      if (abasEmCima) sitioAbas = criar('div', 'linha-abas', coluna);
      const grelha = criar('div', 'cartoes', coluna);
      const n = cartoes.length, colunas = n > 10 ? 7 : n > 6 || (n === 4 && !comPainel) ? 4 : n > 2 ? 3 : n; // (mais de 10: a lista de todos os jogos)
      grelha.style.setProperty('--colunas', colunas);
      grelha.style.setProperty('--linhas', Math.ceil(cartoes.length / colunas));
      grelha.style.setProperty('--parte', !comPainel ? 1 : colunas === 4 ? 0.66 : 0.6); // parte da largura do ecrã para os quadrados
      cartoes.forEach((o, i) => {
        const b = criar('button', 'cartao', grelha);
        b.dataset.botao = o.id;
        b.style.setProperty('--fundo', o.fundo || '#ffd23f');
        b.style.setProperty('--n', i);
        porImagem(criar('img', '', b), o.img);
        criar('span', '', b);
        // O quadrado fica logo marcado, sem esperar pela resposta do PC
        if (comPainel) b.addEventListener('pointerdown', () => {
          for (const p of opcoesAtuais) { if (p.id === o.id) p.escolhido = !contagem || !p.escolhido; else if (!contagem) p.escolhido = false; }
          marcarEscolha();
        });
        ligarBotao(b);
      });
      if (comPainel) {
        const painel = criar('div', `painel-escolha${contagem ? ' varias' : ''}`, lista);
        if (contagem) {
          criar('b', 'conta', painel);
          criar('p', 'frase', painel);
        } else {
          const montra = criar('div', 'montra', painel);
          criar('img', '', montra);
          criar('b', '', montra);
        }
        sitioBotoes = criar('div', 'linha-botoes', painel);
      } else if (botoes.length > 1) sitioBotoes = criar('div', 'linha-botoes', lista); // (modo simples: de pé, sentado e todos os jogos)
    }
    botoes.forEach((o, i) => {
      if (i && botoes[i - 1].cores && !o.cores && !sitioAbas) criar('div', 'quebra', sitioBotoes); // as abas ficam numa linha só delas
      const b = criar('button', `botao ${o.cor || 'verde'}`, (o.cores && sitioAbas) || sitioBotoes);
      b.dataset.botao = o.id;
      if (o.cores) { b.classList.add('aba'); b.style.setProperty('--cor', o.cores[0]); b.style.setProperty('--lado', o.cores[1]); }
      ligarBotao(b);
    });
    marcarEscolha();
    return true;
  }

  /** Destaca os quadrados escolhidos. Se for só um, mostra-o em grande e dá a cor dele ao fundo. */
  function marcarEscolha() {
    const lista = $('layout-lista');
    for (const b of lista.querySelectorAll('[data-botao]')) {
      const o = opcoesAtuais.find((p) => p.id === b.dataset.botao);
      b.classList.toggle('escolhido', !!o.escolhido);
      b.disabled = !!o.desligado;
      const texto = o.img ? b.querySelector('span') : b; // (TODOS ↔ NENHUM, COMPRAR ↔ TIRAR, o preço ↔ É TEU…)
      texto.textContent = o.nota ? o.nota[1] : o.texto;
      if (o.nota) texto.className = `nota ${o.nota[0]}`;
      if (!o.img && !o.cores) { b.classList.remove(...CORES); b.classList.add(o.cor || 'verde'); }
    }
    if (contagem) {
      lista.querySelector('.conta').textContent = contagem.conta;
      lista.querySelector('.conta').classList.toggle('chega', contagem.chega);
      lista.querySelector('.frase').textContent = contagem.frase;
    }
    const o = opcoesAtuais.find((p) => p.escolhido && p.img);
    const aba = opcoesAtuais.find((p) => p.escolhido && p.cores);
    const montra = lista.querySelector('.montra');
    document.body.style.setProperty('--fundo', (montra && o && o.fundo) || (aba && aba.cores[0]) || '#4cc9f0');
    document.body.style.setProperty('--centro', montra ? '82%' : '50%'); // os raios saem de trás da montra
    if (montra && !o) montra.querySelector('b').textContent = dica;
    if (!montra || !o || montra.dataset.mostra === o.id) return;
    montra.dataset.mostra = o.id;
    porImagem(montra.querySelector('img'), o.img);
    montra.querySelector('b').textContent = o.texto;
    montra.classList.remove('nova'); void montra.offsetWidth; montra.classList.add('nova');
  }

  /* ======================= 3) Joystick (flutuante) =======================
   * Toca em qualquer sítio da metade esquerda: o joystick aparece aí e a manete
   * segue o dedo (até RAIO px do centro). x/y vão de −1 a 1; y positivo = para cima. */
  const RAIO = 60;
  const zona = $('zona-joystick');
  let dedoJoy = null;
  let centro = null;

  zona.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (inclinar) { // no modo INCLINAR, tocar aqui põe a posição atual como "parado"
      SOR.inclinacao.porAZero();
      vibrar(40);
      avisar('Posição "parado" guardada');
      return;
    }
    dedoJoy = e.pointerId;
    try { zona.setPointerCapture(e.pointerId); } catch (erro) { /* o dedo continua a contar na mesma */ }
    const r = zona.getBoundingClientRect();
    centro = { x: e.clientX, y: e.clientY };
    $('joystick').style.left = `${e.clientX - r.left}px`;
    $('joystick').style.top = `${e.clientY - r.top}px`;
    $('joystick').classList.add('ativo');
    moverManete(e);
  });
  zona.addEventListener('pointermove', (e) => { if (e.pointerId === dedoJoy) moverManete(e); });
  ['pointerup', 'pointercancel'].forEach((ev) => zona.addEventListener(ev, (e) => {
    if (e.pointerId !== dedoJoy) return;
    dedoJoy = null;
    joy.x = joy.y = 0;
    $('manete').style.transform = 'translate(-50%, -50%)';
    $('joystick').classList.remove('ativo');
  }));

  function moverManete(e) {
    let dx = e.clientX - centro.x, dy = e.clientY - centro.y;
    const d = Math.hypot(dx, dy);
    if (d > RAIO) { dx *= RAIO / d; dy *= RAIO / d; }
    joy.x = dx / RAIO;
    joy.y = -dy / RAIO;
    if (Math.hypot(joy.x, joy.y) < C.ZONA_MORTA) joy.x = joy.y = 0;
    $('manete').style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  /* ======================= 3b) Modo INCLINAR ======================= */
  const RAIO_BOLHA = 62; // px: até onde a bolha anda dentro do nível
  async function definirInclinar(valor) {
    if (valor) {
      $('btn-inclinar').disabled = true;
      const r = await SOR.inclinacao.ligar();
      $('btn-inclinar').disabled = false;
      if (!r.ok) { avisar(r.erro, 4000); valor = false; }
    } else {
      SOR.inclinacao.desligar();
    }
    inclinar = valor;
    try { localStorage.setItem(PREF_INCLINAR, valor ? 'sim' : 'nao'); } catch (e) { /* sem localStorage */ }
    document.body.classList.toggle('inclinar', valor);
    $('btn-inclinar').setAttribute('aria-pressed', String(valor));
    $('btn-inclinar').textContent = valor ? 'INCLINAR ✔' : 'INCLINAR';
    $('nivel').classList.toggle('escondido', !valor);
    $('joystick').classList.toggle('escondido', valor);
    $('legenda-rua').classList.toggle('escondido', !valor);
    $('legenda-conduzir').textContent = valor
      ? 'Inclina o telemóvel para conduzir · toca aqui para pôr a zero'
      : 'Arrasta para conduzir';
    joy.x = joy.y = 0;
    colunaArmada = true;
    if (ligacao) ligacao.enviar({ tipo: 'inclinar', ativo: valor });
    if (valor) avisar('Segura o telemóvel como gostas: esta posição é o "parado"');
  }
  $('btn-inclinar').addEventListener('click', () => definirInclinar(!inclinar));

  SOR.inclinacao.aoMudar = (x, y) => {
    $('bolha').style.transform = `translate(calc(-50% + ${x * RAIO_BOLHA}px), calc(-50% + ${-y * RAIO_BOLHA}px))`;
    $('nivel').classList.toggle('a-mexer', x !== 0 || y !== 0);
    if (layoutAtual !== 'rua' || !ligacao) return;
    // Rua Maluca: inclinar para um lado = um passo de coluna; voltar ao meio para o próximo
    const C = SOR.config.COMANDO.INCLINACAO;
    if (Math.abs(x) < C.REARMAR) colunaArmada = true;
    if (colunaArmada && Math.abs(x) > C.LIMIAR_COLUNA) {
      colunaArmada = false;
      const id = x > 0 ? 'dir' : 'esq';
      enviarBotao(id);
      const b = document.querySelector(`#layout-rua [data-botao="${id}"]`);
      if (b) { b.classList.add('carregado'); setTimeout(() => b.classList.remove('carregado'), 180); }
    }
  };

  /** Mensagem curta no topo (em vez do título, durante uns segundos). */
  let temporizadorAviso = null;
  function avisar(texto, ms = 2500) {
    const el = $('aviso-topo');
    el.textContent = texto;
    el.classList.add('visivel');
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => el.classList.remove('visivel'), ms);
  }

  /* ======================= 4) Botões ======================= */
  function ligarBotao(b) {
    const id = b.dataset.botao;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('carregado');
      if (id in carregados) carregados[id] = true;
      enviarBotao(id);
    });
    const soltar = () => { b.classList.remove('carregado'); if (id in carregados) carregados[id] = false; };
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, soltar));
  }
  document.querySelectorAll('[data-botao]').forEach(ligarBotao);
  $('btn-pausa').addEventListener('click', () => enviarBotao('pausa'));

  function enviarBotao(id) {
    if (ligacao) ligacao.enviar({ tipo: 'botao', botao: id });
    vibrar(20);
  }

  function soltarTudo() {
    carregados.a = carregados.b = false;
    joy.x = joy.y = 0;
    document.querySelectorAll('.carregado').forEach((b) => b.classList.remove('carregado'));
  }

  /* ======================= 5) Teclado (testar no computador) ======================= */
  document.addEventListener('keydown', (e) => {
    if (e.target === campo || e.repeat) return;
    teclas[e.key] = true;
    if (layoutAtual === 'rua') {
      const mapa = { ArrowLeft: 'esq', ArrowRight: 'dir', ArrowUp: 'cima' };
      if (mapa[e.key]) enviarBotao(mapa[e.key]);
    }
    if (e.key === 'Enter') enviarBotao('a');
    if (e.key === ' ') enviarBotao('b');
  });
  document.addEventListener('keyup', (e) => { teclas[e.key] = false; });

  /* ======================= Braços (Muro, Chuva e Segue o Ritmo só com o telemóvel) =======================
   * Cada metade do ecrã é um braço. Pensado para jogar SEM OLHAR (ex.: cardboard):
   *  - o centro do "joystick" é onde o polegar toca (não é preciso acertar num sítio);
   *  - arrastar para cima = braço no ar; para fora = braço de lado; largar = braço em baixo;
   *  - vibra ao entrar numa zona nova (baixo · lado · cima): sente-se a posição na mão.
   * Teclado (para testar no PC): Q/W/E = braço esquerdo em baixo/lado/cima; I/O/P = direito;
   * A = joelho, L = pernas afastadas. */
  const bracos = { esq: { x: 0, y: 0 }, dir: { x: 0, y: 0 } };
  const zonaBraco = { esq: 'baixo', dir: 'baixo' };
  const centrarBracos = []; // ao mudar de ecrã: larga o braço e volta a pôr o círculo no meio da zona
  const RAIO_BRACO = 70;
  function zonaDe(v) {
    if (Math.hypot(v.x, v.y) < 0.3) return 'baixo';
    if (v.y > 0.55) return 'cima';
    if (v.y < -0.55) return 'baixo';
    return 'lado';
  }
  document.querySelectorAll('.zona-braco').forEach((zonaEl) => {
    const lado = zonaEl.dataset.lado;
    const anel = zonaEl.querySelector('.braco-anel'), manete = zonaEl.querySelector('.braco-manete');
    let dedo = null, centroB = null;
    const mover = (e) => {
      let dx = e.clientX - centroB.x, dy = e.clientY - centroB.y;
      const d = Math.hypot(dx, dy);
      if (d > RAIO_BRACO) { dx *= RAIO_BRACO / d; dy *= RAIO_BRACO / d; }
      bracos[lado] = { x: dx / RAIO_BRACO, y: -dy / RAIO_BRACO };
      manete.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const z = zonaDe(bracos[lado]);
      if (z !== zonaBraco[lado]) {
        zonaBraco[lado] = z;
        vibrar(z === 'cima' ? [25, 30, 25] : z === 'lado' ? 25 : 12); // cima: duas pancadinhas; lado: uma
        zonaEl.dataset.zona = z;
      }
    };
    zonaEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dedo = e.pointerId;
      try { zonaEl.setPointerCapture(e.pointerId); } catch (erro) { /* continua */ }
      centroB = { x: e.clientX, y: e.clientY };
      const r = zonaEl.getBoundingClientRect();
      anel.style.left = `${e.clientX - r.left}px`;
      anel.style.top = `${e.clientY - r.top}px`;
      zonaEl.classList.add('ativo');
      mover(e);
    });
    zonaEl.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) mover(e); });
    const largar = () => {
      dedo = null;
      bracos[lado] = { x: 0, y: 0 };
      zonaBraco[lado] = 'baixo';
      zonaEl.dataset.zona = 'baixo';
      zonaEl.classList.remove('ativo');
      manete.style.transform = 'translate(-50%, -50%)';
    };
    ['pointerup', 'pointercancel'].forEach((ev) => zonaEl.addEventListener(ev, (e) => { if (e.pointerId === dedo) largar(); }));
    centrarBracos.push(() => { largar(); anel.style.left = anel.style.top = ''; });
  });
  const TECLAS_BRACO = { q: ['esq', 0, 0], w: ['esq', -1, 0], e: ['esq', 0, 1], i: ['dir', 0, 0], o: ['dir', 1, 0], p: ['dir', 0, 1] };
  document.addEventListener('keydown', (e) => {
    const tecla = e.key && e.key.toLowerCase(), k = TECLAS_BRACO[tecla];
    if (layoutAtual !== 'bracos' || e.repeat) return;
    if (k) bracos[k[0]] = { x: k[1], y: k[2] };
    if (tecla === 'a' || tecla === 'l') tocarPerna(tecla === 'a' ? 'joelho' : 'afastadas');
  });

  /* ---------------- Pernas (Segue o Ritmo) ----------------
   * Um toque levanta e outro baixa, para os polegares poderem ir logo para os braços. Depois de
   * cada movimento é o jogo que as baixa (mensagem 'perna'). */
  let perna = '';
  function porPerna(qual) {
    perna = qual;
    document.querySelectorAll('.perna').forEach((b) => {
      b.classList.toggle('escolhido', b.dataset.perna === qual);
      b.setAttribute('aria-pressed', b.dataset.perna === qual);
    });
  }
  function tocarPerna(qual) {
    porPerna(perna === qual ? '' : qual);
    vibrar(perna ? 35 : 12);
  }
  function mostrarPernas(quais) {
    $('pernas').classList.toggle('escondido', !quais.length);
    document.querySelectorAll('.perna').forEach((b) => b.classList.toggle('escondido', !quais.includes(b.dataset.perna)));
    porPerna('');
    if (quais.length) avisar('Pernas: um toque levanta, outro baixa', 3500);
  }
  document.querySelectorAll('.perna').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); tocarPerna(b.dataset.perna); }));

  /* ======================= Envio periódico ======================= */
  setInterval(() => {
    if (ligacao && layoutAtual === 'bracos') ligacao.enviar({ tipo: 'bracos', ...bracos, perna });
  }, 1000 / C.ENVIOS_POR_SEG);
  setInterval(() => {
    if (!ligacao || layoutAtual !== 'conduzir') return;
    let x = inclinar ? SOR.inclinacao.x : joy.x;
    let y = inclinar ? SOR.inclinacao.y : joy.y;
    if (teclas.ArrowLeft) x = -1;
    if (teclas.ArrowRight) x = 1;
    if (teclas.ArrowUp) y = 1;
    if (teclas.ArrowDown) y = -1;
    ligacao.enviar({
      tipo: 'comando', x, y,
      a: carregados.a || !!teclas.Enter,
      b: carregados.b || !!teclas[' '],
    });
  }, 1000 / C.ENVIOS_POR_SEG);

  /* ======================= Utilitários ======================= */
  function vibrar(ms) { if (navigator.vibrate) navigator.vibrate(ms); } // (o iPhone ignora)

  async function manterEcraLigado() {
    // Evita que o ecrã se desligue enquanto se joga
    try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch (e) { /* sem problema */ }
  }
  // (o browser esquece este pedido sempre que se sai da página: ao voltar, pede-se outra vez)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ligacao) manterEcraLigado(); });

  async function ecraInteiroDeitado() {
    // Android: ecrã inteiro + fixar na horizontal. (O iPhone não deixa: aparece o aviso para rodar.)
    try {
      if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (e) { /* não suportado: o aviso "roda o telemóvel" trata disso */ }
  }
})();
