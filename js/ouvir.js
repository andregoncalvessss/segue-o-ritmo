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
 * O jogo não se ouve a si próprio: enquanto a voz das instruções fala, as palavras da frase dela não contam.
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
    saltar: ['salta'], espera: ['descansar', 'descansar mais', 'esperar'], seguinte: ['proximo', 'proxima', 'continuar'], guardar: ['guarda'], 'outro jogo': ['outro'], 'mais facil': ['facil'], 'mais dificil': ['dificil'], sentado: ['sentada'], 'de pe': ['em pe'],
    'todos os jogos': ['mais jogos'], comprar: ['compra'], bem: ['bom', 'otimo', 'optimo'], cansado: ['cansada'], 'muito cansado': ['muito cansada', 'exausto', 'exausta'], fotografia: ['foto', 'tira a foto', 'tirar foto'], 'espelho magico': ['espelho'], 'outra foto': ['outra'], 'a minha evolucao': ['evolucao', 'progresso'], 'folha para imprimir': ['imprimir', 'folha'], som: ['musica'],
  };
  const JOGOS = { rua: ['rua', 'estrada'], muro: ['muro', 'parede'], chuva: ['chuva'], ritmo: ['ritmo'], voo: ['voo', 'aviao', 'argolas'], baliza: ['baliza', 'guarda redes'], maestro: ['maestro', 'orquestra'],
    salada: ['salada', 'fruta'], museu: ['museu'], lua: ['lua'], canoa: ['canoa'], vidros: ['vidros', 'limpa vidros', 'janelas'], mansao: ['mansao', 'fantasmas'] };
  // Palavras que aparecem a meio de qualquer conversa: só contam se se disser pouco mais do que elas
  const SOZINHAS = ['para', 'ja', 'segue', 'outro', 'vamos', 'sai', 'espera', 'lua', 'rua', 'som', 'voz', 'corpo', 'joga'];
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
      lista.push({ id: 'pausa', chaves: ['pausa', 'para', 'parar', 'espera'], fazer: () => emitir('sor-pedir-pausa') });
      return lista;
    }
    if (ecra === 'ecra-escolha') lista.push({ id: 'corpo', chaves: ['corpo', 'com o corpo', 'sem comando', 'gestos'], fazer: carregar('#opcao-gestos') });
    if (ecra === 'ecra-mapa') {
      for (const id of Object.keys(JOGOS)) lista.push({ id, chaves: [nomeDoJogo(id), ...JOGOS[id]], fazer: carregar(`#grelha-jogos [data-valor="${id}"]`) });
      for (const id of ['garagem', 'ranking', 'instrucoes']) lista.push({ id, chaves: [id, ...(id === 'instrucoes' ? ['como se joga', 'como jogar'] : [])], fazer: () => emitir('sor-mundo', { tipo: 'entrar', zona: { id } }) });
      lista.push({ id: 'loja', chaves: ['loja'], fazer: () => SOR.menu.mostrar('ecra-loja') });
    }
    if (ecra === 'ecra-pausa') lista.push({ id: 'mapa', chaves: ['mapa'], fazer: carregar('#ecra-pausa [data-acao="sair"]') });
    for (const b of $(ecra).querySelectorAll('button')) if (!b.disabled && b.offsetParent) lista.push({ id: limpar(b.dataset.texto || b.textContent), chaves: chavesDoBotao(b), fazer: () => b.click() });
    return lista;
  }

  /** A opção que melhor condiz com o que se disse (a chave mais comprida ganha). */
  function entender(dito) {
    const frase = limpar(dito);
    if (!frase || frase.split(' ').length > cfg.PALAVRAS_MAX) return null; // é conversa, não um comando
    const palavras = frase.split(' ').length;
    let melhor = null, tamanho = 0;
    for (const o of opcoes()) {
      for (const chave of o.chaves) {
        if (!chave || chave.length <= tamanho || !contem(frase, chave) || eco(chave) || (palavras > 3 && SOZINHAS.includes(chave))) continue;
        melhor = { ...o, chave };
        tamanho = chave.length;
      }
    }
    return melhor;
  }

  /* ---------------- Não se ouvir a si próprio ---------------- */
  let falado = '', faladoAte = 0;
  document.addEventListener('sor-voz-fala', (e) => { // (emitido pelo voz.js ao começar e ao acabar cada frase)
    if (e.detail.texto) { falado = limpar(e.detail.texto); faladoAte = Infinity; } else faladoAte = performance.now() + cfg.ECO_MS;
  });
  const eco = (chave) => performance.now() < faladoAte && contem(falado, chave);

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
    r.onstart = () => { aOuvir = true; gasto = { i: -1, texto: '' }; pintar(); };
    r.onresult = (e) => {
      falhas = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        let alternativas = [...e.results[i]].map((a) => a.transcript);
        if (i === gasto.i) alternativas = alternativas.map(limpar).filter((a) => a.startsWith(gasto.texto)).map((a) => a.slice(gasto.texto.length).trim()).filter(Boolean);
        if (!alternativas.length) continue;
        const o = alternativas.map(entender).find(Boolean);
        if (o && performance.now() - ultimo > cfg.ENTRE_MS) {
          gasto = { i, texto: limpar(e.results[i][0].transcript) };
          ultimo = performance.now();
          mostrar(alternativas[0], true);
          SOR.registo.anotar('voz do jogador', `"${alternativas[0].trim()}" → ${o.id}`);
          emitir('sor-som', { nome: 'clique' });
          o.fazer();
        } else if (e.results[i].isFinal && !o && !eco(limpar(alternativas[0]))) mostrar(alternativas[0], false);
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
