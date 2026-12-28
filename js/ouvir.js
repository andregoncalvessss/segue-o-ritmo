/*
 * ouvir.js — Comandos de voz: dizer "pausa", "continuar" ou o que está escrito num botão.
 *
 * Porquê: quem tem dificuldade em levantar o braço, ou está a três metros do ecrã, pode falar em vez de
 * apontar. É sempre uma ajuda a mais: tudo o que se faz com a voz também se faz com a mão, com o rato e
 * com o telemóvel (heurística da NN/g: flexibilidade).
 *
 * A regra é uma só, para não haver nada para decorar: NOS MENUS, DIZ O QUE ESTÁ ESCRITO NO BOTÃO.
 *   nos menus     o texto de qualquer botão à vista ("jogar outra vez", "avó Rosa", "voltar"…)
 *   no mapa       o nome de um jogo ("chuva de coisas", "baliza"…), "garagem", "ranking", "todos os jogos"
 *   a jogar       "pausa" (ou "para", "espera")
 *   em todo lado  "ajuda": a voz explica o que se pode fazer
 *
 * Usa a Web Speech API (SpeechRecognition), que existe no Chrome, no Edge e no Safari. No Chrome, o som é
 * reconhecido num serviço da Google: por isso está DESLIGADO até alguém carregar no botão do microfone
 * (canto do ecrã ou tecla O), e o ecrã mostra sempre que está a ouvir. Se o browser tiver o português
 * instalado para reconhecer no próprio computador, usa-se esse. O jogo não grava nada.
 *
 * O jogo não se ouve a si próprio: tiram-se do que se ouviu os bocados da frase que a voz das instruções está a dizer
 * (ou acabou de dizer). O que sobra é da pessoa: a "De pé ou sentado?" pode responder-se logo "sentado".
 *
 * Nos menus aceita-se também quem diz quase o mesmo ("médio" por "média") e palavras com uma letra trocada, e espera-se um
 * instante (CONFIRMA_MS) para o reconhecimento acabar de decidir. A jogar, "pausa" é imediato.
 *
 *   SOR.ouvir.alternar()            liga / desliga
 *   SOR.ouvir.entender('…')         o que se faria com esta frase: { id, fazer } ou null (usado nos testes)
 */
SOR.ouvir = (function () {
  const $ = (id) => document.getElementById(id);
  const cfg = SOR.config.OUVIR;
  const Reconhecedor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));
  const botao = $('btn-ouvir'), aviso = $('ouvir-aviso');

  /* ---------------- As palavras ---------------- */
  /** "Avó Rosa!" → "avo rosa": sem acentos, sem pontuação e em minúsculas. */
  const limpar = (texto) => String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const contem = (frase, chave) => !!chave && ` ${frase} `.includes(` ${chave} `);

  // Outras maneiras de dizer o que está nos botões (ou o que o reconhecimento costuma perceber em vez disso)
  const SINONIMOS = {
    continuar: ['continua', 'segue'], sair: ['sai', 'acabar'], voltar: ['volta', 'para tras'], comecar: ['comeca', 'vamos'],
    'jogar outra vez': ['outra vez', 'de novo', 'repetir'], jogar: ['joga', 'vamos jogar'], mapa: ['ir para o mapa'],
    saltar: ['salta'], espera: ['descansar', 'descansar mais', 'esperar'], seguinte: ['proximo', 'proxima', 'continuar'], guardar: ['guarda'], 'outro jogo': ['outro'], 'mais facil': ['facil'], 'mais dificil': ['dificil'],
    facil: ['faceis', 'facilimo', 'mais facil'], media: ['medio', 'medias', 'medios', 'normal', 'intermedio', 'intermedia', 'meio termo'], dificil: ['dificeis', 'dificilimo', 'mais dificil'],
    sentado: ['sentada', 'sentar', 'cadeira', 'cadeira de rodas'], 'de pe': ['em pe', 'levantado', 'levantada', 'ao pe'], 'meus bracos': ['bracos', 'os meus bracos'], 'adaptar aos meus bracos': ['adaptar', 'bracos', 'os meus bracos', 'meus bracos'],
    'personagem e carro': ['personagem', 'carro', 'boneco'],
    'todos os jogos': ['mais jogos'], comprar: ['compra'], bem: ['bom', 'otimo', 'optimo'], cansado: ['cansada'], 'muito cansado': ['muito cansada', 'exausto', 'exausta'], fotografia: ['foto', 'tira a foto', 'tirar foto'], 'espelho magico': ['espelho'], 'passeio de balao': ['balao', 'passeio', 'respirar', 'viana'], 'oculos vr': ['oculos', 'realidade virtual', 'vr'], 'mais para fazer': ['mais', 'mais coisas', 'outras coisas'], 'outra foto': ['outra'], 'a minha evolucao': ['evolucao', 'progresso'], 'folha para imprimir': ['imprimir', 'folha'], plateia: ['familia', 'publico'], 'copiar ligacao': ['copiar'], 'fechar plateia': ['fechar'], som: ['musica'],
  };
  const JOGOS = { rua: ['rua', 'estrada'], muro: ['muro', 'parede'], chuva: ['chuva'], ritmo: ['ritmo'], voo: ['voo', 'aviao', 'argolas'], baliza: ['baliza', 'guarda redes'], maestro: ['maestro', 'orquestra'],
    salada: ['salada', 'fruta'], museu: ['museu'], lua: ['lua'], canoa: ['canoa'], vidros: ['vidros', 'limpa vidros', 'janelas'], mansao: ['mansao', 'fantasmas'] };
  // Palavras que aparecem a meio de qualquer conversa: só contam se se disser pouco mais do que elas
  const SOZINHAS = ['para', 'ja', 'segue', 'outro', 'vamos', 'sai', 'espera', 'lua', 'rua', 'som', 'voz', 'corpo', 'joga', 'normal', 'ao pe'];
  const nomeDoJogo = (id) => limpar(SOR.ranking.JOGOS.find((j) => j.id === id).nome);

  /** O que se pode dizer num botão: o texto dele, sem o que muda ("SOM: LIGADO" → "som"), e os sinónimos. */
  function chavesDoBotao(b) {
    const texto = limpar((b.dataset.texto || b.getAttribute('aria-label') || b.textContent).split(/[:·,]/)[0]);
    const id = b.dataset.acao === 'jogo' && b.dataset.valor;
    return [texto, ...(SINONIMOS[texto] || []), ...(id ? [nomeDoJogo(id), ...JOGOS[id]] : []), ...(b.dataset.acao === 'a-dois' ? ['a dois', 'dois', 'jogar a dois', 'bombeiros'] : []), ...(b.dataset.acao === 'sessao' ? ['sessao', 'sessao guiada', 'aula', 'ginastica'] : [])];
  }
  const carregar = (seletor) => () => document.querySelector(seletor).click();

  /** Tudo o que se pode dizer agora: [{ chaves, id, fazer }]. */
  function opcoes() {
    const ecra = SOR.menu.atual, lista = [{ id: 'ajuda', chaves: ['ajuda', 'ajuda me', 'socorro', 'o que faco'], fazer: () => emitir('sor-ajuda') }];
    if (ecra === null) { // a jogar (ou a preparar-se para isso)
      if (SOR.calibracao.ativa) lista.push({ id: 'comecar', chaves: ['comecar ja', 'comecar', 'comeca', 'ja'], fazer: () => SOR.calibracao.forcar() });
      lista.push({ id: 'pausa', chaves: ['pausa', 'para', 'parar', 'espera'], fazer: () => emitir('sor-pedir-pausa', { porque: 'pausa pedida em voz alta' }) });
      return lista;
    }
    if (ecra === 'ecra-escolha') lista.push({ id: 'corpo', chaves: ['corpo', 'com o corpo', 'sem comando', 'gestos'], fazer: carregar('#opcao-gestos') });
    if (ecra === 'ecra-mapa') {
      for (const id of Object.keys(JOGOS)) lista.push({ id, chaves: [nomeDoJogo(id), ...JOGOS[id]], fazer: carregar(`#grelha-jogos [data-valor="${id}"]`) });
      for (const id of ['garagem', 'ranking', 'instrucoes']) lista.push({ id, chaves: [id, ...(id === 'instrucoes' ? ['como se joga', 'como jogar'] : [])], fazer: () => emitir('sor-mundo', { tipo: 'entrar', zona: { id } }) });
      lista.push({ id: 'loja', chaves: ['loja'], fazer: () => SOR.menu.mostrar('ecra-loja') });
      lista.push({ id: 'plateia', chaves: ['plateia', 'familia'], fazer: () => SOR.menu.mostrar('ecra-plateia') });
      lista.push({ id: 'dificuldade', chaves: ['dificuldade'], fazer: () => SOR.menu.mostrar('ecra-dificuldade') });
    }
    if (ecra === 'ecra-pausa') lista.push({ id: 'mapa', chaves: ['mapa'], fazer: carregar('#ecra-pausa [data-acao="sair"]') });
    for (const b of $(ecra).querySelectorAll('button')) if (!b.disabled && b.offsetParent) lista.push({ id: limpar(b.dataset.texto || b.textContent), chaves: chavesDoBotao(b), fazer: () => b.click() });
    return lista;
  }

  /** Quantas letras é preciso trocar, juntar ou tirar para uma palavra passar a ser a outra. */
  function distancia(a, b) {
    let linha = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const nova = [i];
      for (let j = 1; j <= b.length; j++) nova[j] = Math.min(linha[j] + 1, nova[j - 1] + 1, linha[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      linha = nova;
    }
    return linha[b.length];
  }

  /** A opção que melhor condiz com o que se disse (a chave mais comprida ganha). */
  function entender(dito) {
    const lista = opcoes(), frase = semEco(limpar(dito), lista), palavras = frase.split(' ');
    if (!frase || palavras.length > cfg.PALAVRAS_MAX) return null; // é conversa, não um comando
    let melhor = null, tamanho = 0;
    for (const o of lista) {
      for (const chave of o.chaves) {
        if (!chave || chave.length <= tamanho || !contem(frase, chave) || (palavras.length > 3 && SOZINHAS.includes(chave))) continue;
        melhor = { ...o, chave };
        tamanho = chave.length;
      }
    }
    if (melhor || SOR.menu.atual === null || palavras.length > 2) return melhor;
    // Nada igual: num menu, uma ou duas palavras quase iguais ao que lá está ("dificio") também servem
    let menos = Infinity;
    for (const o of lista) {
      for (const chave of o.chaves) {
        if (!chave || chave.length < cfg.LETRAS_MIN || Math.abs(chave.length - frase.length) > 2) continue;
        const d = distancia(frase, chave);
        if (d > (chave.length >= 8 ? 2 : 1) || d >= menos) continue;
        melhor = { ...o, chave };
        menos = d;
      }
    }
    return melhor;
  }

  /* ---------------- Não se ouvir a si próprio ---------------- */
  let falado = '', faladoAte = 0, aFalar = false;
  document.addEventListener('sor-voz-fala', (e) => { // (emitido pelo voz.js ao começar e ao acabar cada frase)
    const agora = performance.now();
    aFalar = !!e.detail.texto;
    // (alguns browsers nunca avisam que a frase acabou: ao fim do tempo que leva a dizê-la, deixa de contar)
    if (aFalar) { falado = limpar(e.detail.texto); faladoAte = agora + 2500 + falado.length * 110; } else faladoAte = Math.min(faladoAte, agora + cfg.ECO_MS);
  });

  /**
   * O que se ouviu, sem os bocados da frase que a voz do jogo está a dizer. Depois de ela se calar, uma opção
   * dita sozinha já é a resposta da pessoa ("De pé ou sentado?" "Sentado."); "ou sentado" ainda é o eco.
   */
  function semEco(frase, lista) {
    if (!frase || performance.now() > faladoAte) return frase;
    const p = frase.split(' ');
    for (let n = p.length; n >= 1; n--) {
      for (let i = 0; i + n <= p.length; i++) {
        const bocado = p.slice(i, i + n).join(' ');
        if (!contem(falado, bocado)) continue;
        if (!aFalar && (n === 1 || lista.some((o) => o.chaves.includes(bocado)))) continue;
        p.splice(i, n);
        i--;
      }
    }
    return p.join(' ');
  }

  /* ---------------- O microfone ---------------- */
  let querOuvir = false, rec = null, aOuvir = false, falhas = 0, ultimo = 0;

  async function criar() {
    const r = new Reconhecedor();
    r.lang = 'pt-PT';
    r.continuous = true;
    r.interimResults = true; // (não espera pelo fim da frase: a pausa tem de ser logo)
    r.maxAlternatives = 3;
    try { // reconhecer no próprio computador, se o browser já tiver o português instalado
      if (Reconhecedor.available && await Reconhecedor.available({ langs: ['pt-PT'], processLocally: true }) === 'available') r.processLocally = true;
    } catch (e) { /* o browser não tem isto: usa o serviço normal */ }
    let gasto = { i: -1, texto: '' }; // o que já deu um comando: do mesmo resultado, só conta o que vier a seguir
    let espera = null;                 // um comando à espera de se confirmar: { id, desde, relogio }
    const largar = () => { if (espera) clearTimeout(espera.relogio); espera = null; };
    r.onstart = () => { aOuvir = true; gasto = { i: -1, texto: '' }; largar(); pintar(); };

    /** O que ficou por usar de um resultado que já deu um comando ("dificuldade média" → "média"). */
    const porUsar = (texto) => {
      const t = limpar(texto), em = gasto.texto ? ` ${t} `.lastIndexOf(` ${gasto.texto} `) : -1;
      return em < 0 ? '' : t.slice(em + gasto.texto.length).trim();
    };
    function cumprir(o, i, dito) {
      largar();
      gasto = { i, texto: limpar(dito) };
      ultimo = performance.now();
      mostrar(dito, true);
      SOR.registo.anotar('voz do jogador', `"${dito.trim()}" → ${o.id}`);
      emitir('sor-som', { nome: 'clique' });
      o.fazer();
    }
    r.onresult = (e) => {
      falhas = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const final = e.results[i].isFinal, dito = e.results[i][0].transcript;
        let alternativas = [...e.results[i]].map((a) => a.transcript);
        if (i === gasto.i) alternativas = alternativas.map(porUsar).filter(Boolean);
        if (!alternativas.length) continue;
        const o = alternativas.map(entender).find(Boolean), agora = performance.now();
        if (!o) {
          largar();
          if (final && semEco(limpar(alternativas[0]), [])) mostrar(alternativas[0], false);
          continue;
        }
        // A jogar é logo. Num menu, espera que o reconhecimento não mude de ideias; e nunca dois comandos colados
        const desde = espera && espera.id === o.id ? espera.desde : agora;
        const falta = Math.max(ultimo + cfg.ENTRE_MS, final || SOR.menu.atual === null ? 0 : desde + cfg.CONFIRMA_MS) - agora;
        largar();
        if (falta <= 0) { cumprir(o, i, dito); continue; }
        const ecra = SOR.menu.atual;
        espera = { id: o.id, desde, relogio: setTimeout(() => { if (SOR.menu.atual === ecra) cumprir(o, i, dito); else largar(); }, falta) };
      }
    };
    r.onerror = (e) => {
      if (['no-speech', 'aborted'].includes(e.error)) return; // silêncio: volta a ouvir sozinho (onend)
      falhas++;
      const razao = { 'not-allowed': 'O microfone está bloqueado: permite-o no cadeado, ao lado do endereço', 'service-not-allowed': 'Este browser não deixa usar comandos de voz', 'audio-capture': 'Não encontro nenhum microfone',
        'language-not-supported': 'Este browser não percebe português', network: 'Os comandos de voz precisam de internet' }[e.error] || `Comandos de voz indisponíveis (${e.error})`;
      if (e.error !== 'network' || falhas >= 3) desligar(razao);
    };
    r.onend = () => { // o Chrome pára ao fim de um bocado de silêncio
      aOuvir = false;
      pintar();
      if (querOuvir && !document.hidden) setTimeout(arrancar, Math.min(8000, 250 * 2 ** falhas));
    };
    return r;
  }

  async function arrancar() {
    if (!querOuvir || aOuvir) return;
    rec = rec || await criar();
    try { rec.start(); } catch (e) { /* já estava a ouvir */ }
  }
  function ligar() {
    if (!Reconhecedor) { mostrar('Este browser não tem comandos de voz. Usa o Chrome.', false, true); return; }
    querOuvir = true;
    falhas = 0;
    pintar();
    arrancar();
    mostrar('Podes falar: diz o que está escrito nos botões', true, true);
    emitir('sor-voz', { texto: 'Já te oiço. Diz o que está escrito nos botões ou, durante um jogo, pausa.', chave: 'ouvir', repetirMs: 0, prioridade: 2, semLegenda: true });
    SOR.registo.anotar('opção', 'comandos de voz ligados');
  }
  function desligar(razao = '') {
    querOuvir = false;
    if (rec) rec.abort();
    pintar();
    if (razao) mostrar(razao, false, true);
    SOR.registo.anotar('opção', `comandos de voz desligados${razao ? ` (${razao})` : ''}`);
  }
  const alternar = () => (querOuvir ? desligar() : ligar());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (rec) rec.abort(); } else arrancar(); });

  /* ---------------- O que se vê ---------------- */
  function pintar() {
    botao.classList.toggle('desligado', !querOuvir);
    botao.classList.toggle('a-ouvir', querOuvir && aOuvir);
    const texto = !Reconhecedor ? 'Este browser não tem comandos de voz' : querOuvir ? 'Desligar os comandos de voz (O)' : 'Ligar os comandos de voz (O)';
    botao.title = texto;
    botao.setAttribute('aria-label', texto);
    botao.setAttribute('aria-pressed', querOuvir);
  }
  let esconder = null;
  /** Mostra o que se ouviu, ao lado do microfone: a verde se deu um comando. nosso = é uma explicação. */
  function mostrar(texto, certo, nosso = false) {
    clearTimeout(esconder);
    aviso.textContent = nosso ? texto : `«${texto.trim()}»`;
    aviso.classList.toggle('certo', certo);
    aviso.classList.add('visivel');
    esconder = setTimeout(() => aviso.classList.remove('visivel'), nosso ? 5000 : 2200);
  }

  botao.addEventListener('click', alternar);
  document.addEventListener('keydown', (e) => { if ((e.key === 'o' || e.key === 'O') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) alternar(); });
  pintar();

  return { alternar, entender, get ligado() { return querOuvir; }, get disponivel() { return !!Reconhecedor; } };
})();
