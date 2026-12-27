/*
 * pessoas.js — QUEM ESTÁ A JOGAR? Várias pessoas no mesmo computador, cada uma com as suas coisas.
 *
 * Porquê: num centro de dia, ou em casa dos avós, o computador é de todos. Sem isto, os minutos, os braços e o cansaço de
 * várias pessoas ficavam misturados e a folha de evolução não dizia nada de ninguém.
 *
 * O que é de cada pessoa: o exercício de cada dia (progresso.js, evolucao.js), até onde levanta os braços (amplitude.js: já
 * não é preciso medir outra vez), o cansaço da última sessão, a personagem, a dificuldade e se joga de pé ou sentado (main.js). O nome assina sozinho no ranking (nome.js).
 * As moedas, os recordes e o ranking continuam a ser de todos. Quem não quiser dizer o nome joga SEM NOME, como até aqui.
 *
 * Privacidade: fica tudo no localStorage deste browser, e APAGAR tira a pessoa e tudo o que é dela (menos o que já
 * assinou no ranking, que se apaga lá com Shift+Backspace).
 *
 *   SOR.pessoas.atual                 o nome de quem está a jogar, ou '' (sem nome)
 *   SOR.pessoas.escolher(nome)        muda de pessoa (cria-a, se for nova) e emite 'sor-pessoa'
 *   SOR.pessoas.guardar({ bracos })   junta qualquer coisa à ficha dela
 *   SOR.pessoas.ficha                 { nome, bracos?, personagem?, jogo?: { dificuldade, modo } } ou null
 *   SOR.pessoas.abrir(), .juntar(), .apagar()   o ecrã 'ecra-pessoas' (main.js)
 */
SOR.pessoas = (function () {
  const CHAVE = 'segueoritmo2-pessoas', MAX = 8;
  const CORES = ['#ff8fc8', '#4cc9f0', '#ffd23f', '#7ae582', '#ffab4a', '#c9a5ff', '#ff7a8a', '#3fe0c5'];
  const $ = (id) => document.getElementById(id), campo = $('campo-pessoa');
  let dados = { lista: [], atual: '' };
  try { dados = { ...dados, ...JSON.parse(localStorage.getItem(CHAVE)) }; } catch (e) { /* sem localStorage */ }
  const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) { /* idem */ } };
  const ficha = (nome = dados.atual) => dados.lista.find((p) => p.nome === nome) || null;
  const dizer = (texto) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: 'pessoa', repetirMs: 0, prioridade: 2 } }));
  campo.maxLength = SOR.config.RANKING.NOME_MAX;

  /** O nome de quem joga nos botões que servem para mudar de pessoa. */
  function mostrar() {
    for (const el of document.querySelectorAll('.quem-joga')) el.textContent = dados.atual ? (el.dataset.antes || '') + dados.atual : el.dataset.semNome;
  }

  function escolher(nome) {
    const novo = SOR.ranking.arrumar(nome);
    if (novo && !ficha(novo)) {
      if (dados.lista.length >= MAX) return false;
      dados.lista.push({ nome: novo, personagem: SOR.personagens.atual.id });
    }
    dados.atual = novo;
    gravar();
    mostrar();
    const p = ficha();
    if (p && p.personagem && p.personagem !== SOR.personagens.atual.id) SOR.personagens.escolher(p.personagem);
    document.dispatchEvent(new CustomEvent('sor-pessoa', { detail: { nome: novo } }));
    if (p) dizer(`Olá, ${SOR.utils.capitalizar(p.nome)}!${p.bracos ? ' O jogo já está adaptado aos teus braços.' : ''}${p.jogo && p.jogo.modo === 'sentado' ? ' Jogas sentado, como da última vez.' : ''}`);
    return true;
  }
  function guardar(coisas) {
    const p = ficha();
    if (!p) return;
    Object.assign(p, coisas);
    gravar();
  }
  document.addEventListener('sor-personagem', (e) => guardar({ personagem: e.detail.personagem.id }));

  /* ---------------- O ecrã ---------------- */
  let aApagar = null;
  function abrir() {
    const grelha = $('grelha-pessoas');
    grelha.replaceChildren(...[...dados.lista.map((p) => p.nome), ''].map((nome, i) => {
      const b = document.createElement('button');
      b.className = 'botao-menu';
      b.dataset.acao = 'pessoa';
      b.dataset.valor = nome;
      b.textContent = nome || 'SEM NOME';
      b.classList.toggle('selecionado', nome === dados.atual);
      if (nome) b.style.setProperty('--cor', CORES[i % CORES.length]); else b.classList.add('voltar');
      return b;
    }));
    campo.value = '';
    $('pessoa-nova').classList.toggle('escondido', dados.lista.length >= MAX);
    largarApagar();
  }
  /** Junta a pessoa escrita na caixa. Devolve false se a caixa estiver vazia. */
  function juntar() {
    if (!SOR.ranking.arrumar(campo.value)) { campo.focus(); dizer('Escreve o nome no teclado.'); return false; }
    return escolher(campo.value);
  }
  function largarApagar() {
    clearTimeout(aApagar);
    aApagar = null;
    $('btn-pessoa-apagar').textContent = `APAGAR ${dados.atual}`;
    $('btn-pessoa-apagar').hidden = !dados.atual;
  }
  /** Apaga quem está escolhido e tudo o que é dele: carrega-se duas vezes. */
  function apagar() {
    if (!dados.atual) return;
    if (!aApagar) {
      $('btn-pessoa-apagar').textContent = 'APAGAR MESMO?';
      dizer('Carrega outra vez para apagar esta pessoa e o exercício dela.');
      aApagar = setTimeout(largarApagar, 5000);
      return;
    }
    const nome = dados.atual;
    dados.lista = dados.lista.filter((p) => p.nome !== nome);
    escolher('');
    try { localStorage.removeItem(`segueoritmo2-progresso:${nome}`); } catch (e) { /* sem localStorage */ }
    dizer('Apagado.');
    abrir();
  }

  // As letras do nome não podem chegar às teclas do jogo (P = pausa, M = som…)
  for (const ev of ['keydown', 'keyup', 'keypress']) campo.addEventListener(ev, (e) => e.stopPropagation());
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); $('btn-pessoa-juntar').click(); } });
  mostrar();

  return { get atual() { return dados.atual; }, get ficha() { return ficha(); }, escolher, guardar, abrir, juntar, apagar };
})();
