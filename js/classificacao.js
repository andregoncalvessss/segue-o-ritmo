/*
 * classificacao.js — O ecrã do ranking: uma aba por jogo, os três primeiros no pódio 3D
 * (componentes/podio.js) e os outros na lista.
 *
 *   SOR.classificacao.mostrar('rua', { nome: 'ANA', repetir: 'rua' })
 *       escolhe a aba; nome = linha a destacar; repetir = jogo do botão JOGAR OUTRA VEZ
 *   SOR.classificacao.abrir() / fechar()   ao entrar e ao sair do ecrã (js/selecao.js)
 */
SOR.classificacao = (function () {
  const $ = (id) => document.getElementById(id);
  const R = SOR.ranking;
  const podio = () => $('podio').components['podio-ranking'];
  const TAGS = { facil: 'FÁCIL', media: 'MÉDIA', dificil: 'DIFÍCIL' };
  let atual = 'geral', destaque = null, repetir = null, aberto = false;

  function criar(tipo, classe, pai, texto = '') {
    const el = document.createElement(tipo);
    el.className = classe;
    el.textContent = texto;
    pai.appendChild(el);
    return el;
  }

  for (const j of R.JOGOS) {
    const b = criar('button', 'aba', $('ranking-abas'), j.curto);
    b.dataset.acao = 'ranking';
    b.dataset.valor = j.id;
    b.style.setProperty('--cor', j.cor);
    b.style.setProperty('--lado', j.lado);
  }
  // Placas por cima das cabeças do pódio (a posição vem da cena 3D)
  const placas = [0, 1, 2].map((i) => {
    const p = criar('div', 'placa-podio', $('ranking-podio'));
    p.dataset.lugar = i + 1;
    return { el: p, nome: criar('b', '', p), pontos: criar('span', '', p) };
  });

  function mostrar(jogo, opcoes = {}) {
    atual = jogo;
    if ('nome' in opcoes) destaque = opcoes.nome;
    if ('repetir' in opcoes) repetir = opcoes.repetir;
    if (aberto) desenhar();
  }

  const deJogador = (l) => !!destaque && !l.rival && l.nome === destaque;

  /** Enquanto não há ninguém abaixo do pódio, a lista é um convite, com o boneco de quem joga já de coroa. */
  function convidar(lista, quantos) {
    const li = criar('li', 'convite', lista), img = criar('img', '', li), texto = criar('div', '', li);
    img.alt = '';
    img.src = SOR.retratos.personagem(SOR.personagens.atual, { ...SOR.acessorios.vestidos, chapeu: 'coroa' });
    criar('b', '', texto, !quantos ? 'O 1.º lugar está à tua espera!' : quantos < 3 ? 'Ainda há lugar no pódio!' : 'O 4.º lugar está livre!');
    criar('p', '', texto, atual === 'geral' ? 'Joga um dos jogos e escreve o teu nome no fim: aqui somam-se os teus melhores resultados.' : 'Joga e, no fim, escreve o teu nome.');
  }

  function desenhar() {
    const jogo = R.JOGOS.find((j) => j.id === atual), linhas = R.tabela(atual);
    $('ecra-ranking').style.setProperty('--cor', jogo.cor);
    $('ecra-ranking').style.setProperty('--lado', jogo.lado);
    $('ranking-jogo').textContent = jogo.nome;
    document.querySelectorAll('#ranking-abas .aba').forEach((b) => {
      b.classList.toggle('selecionado', b.dataset.valor === atual);
      b.setAttribute('aria-pressed', b.dataset.valor === atual);
    });
    $('btn-ranking-repetir').hidden = !repetir;

    placas.forEach(({ el, nome, pontos }, i) => {
      const l = linhas[i];
      el.classList.toggle('livre', !l);
      el.classList.toggle('minha', !!l && deJogador(l));
      nome.textContent = l ? l.nome : 'LIVRE';
      pontos.textContent = l ? l.pontos : '';
    });
    const lista = $('ranking-lista');
    lista.replaceChildren();
    if (linhas.length < 4) convidar(lista, linhas.length);
    else for (let i = 3; i < SOR.config.RANKING.LUGARES; i++) {
      const l = linhas[i], li = criar('li', l ? '' : 'livre', lista);
      li.style.setProperty('--i', i - 3);
      criar('i', 'lugar', li, `${i + 1}`);
      if (!l) { criar('b', '', li, i === linhas.length ? 'Lugar livre: é teu?' : ''); continue; }
      li.classList.toggle('minha', deJogador(l));
      const img = criar('img', '', li);
      img.alt = '';
      img.src = SOR.retratos.personagem(SOR.personagens.LISTA.find((p) => p.id === l.personagem) || SOR.personagens.LISTA[0], l.usa);
      criar('b', '', li, l.nome);
      const tag = l.rival ? 'RIVAL' : TAGS[l.dificuldade];
      if (tag) criar('small', l.rival ? 'rival' : l.dificuldade, li, tag);
      criar('span', '', li, l.pontos);
    }
    podio().porCampeoes(linhas.slice(0, 3), jogo.cor, linhas.findIndex(deJogador));
  }

  function abrir() {
    aberto = true;
    podio().abrir(placas.map((p) => p.el));
    desenhar();
  }
  function fechar() {
    if (!aberto) return;
    aberto = false;
    podio().fechar();
  }

  return { mostrar, abrir, fechar, get jogo() { return atual; }, get repetir() { return repetir; } };
})();
