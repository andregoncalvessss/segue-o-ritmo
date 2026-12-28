/*
 * selecao.js — Os ecrãs "ESCOLHE A PERSONAGEM" e "ESCOLHE O CARRO", e o cenário 3D de cada menu.
 *
 * O ecrã inicial tem a festa (componentes/festa.js) e o "Como queres jogar?" o duelo entre o
 * corpo e o telemóvel (componentes/duelo.js) e o ranking o pódio (componentes/podio.js). Os outros
 * têm o palco com raios de cor, com o boneco em cima a imitar o jogador.
 *
 * À esquerda, um cartão por opção (rato, mão 2 s em cima ou os mesmos quadrados no telemóvel);
 * à direita, o modelo em cima do palco 3D (componentes/palco-escolha.js): a personagem imita o
 * jogador e faz a sua pose quando é escolhida; o carro roda com a personagem ao volante.
 *
 *   SOR.selecao.sair()        antes de mudar de cena (fecha o cenário aberto)
 *   SOR.selecao.entrar(id)    depois de mudar de cena (abre o cenário deste ecrã, se tiver)
 *   SOR.selecao.cartao(acao, { id, nome, cor })   um cartão quadrado (movimentos.js também os usa)
 */
SOR.selecao = (function () {
  const $ = (id) => document.getElementById(id);
  const palco = () => $('palco').components['palco-escolha'];
  const festa = () => $('festa').components['festa-inicio'];
  const duelo = () => $('duelo').components['duelo-escolha'];
  const BARRAS = [['vel', 'Velocidade'], ['acel', 'Arranque'], ['viragem', 'Curvas'], ['relva', 'Relva']];

  /* ---------------- Cartões ---------------- */
  function cartao(acao, item) {
    const b = document.createElement('button');
    b.className = 'cartao-escolha';
    b.dataset.acao = acao;
    b.dataset.valor = item.id;
    b.dataset.texto = item.nome; // (é o que o telemóvel mostra)
    b.style.setProperty('--cor', item.cor);
    const img = document.createElement('img');
    img.alt = '';
    const nome = document.createElement('span');
    nome.textContent = item.nome;
    b.append(img, nome);
    return b;
  }
  for (const p of SOR.personagens.LISTA) $('grelha-personagens').appendChild(cartao('personagem', p));
  for (const c of SOR.carros.LISTA) $('grelha-carros').appendChild(cartao('carro', c));
  const marcar = (grelha, id) => grelha.querySelectorAll('button').forEach((b) => b.classList.toggle('selecionado', b.dataset.valor === id));

  function placa(prefixo, item) {
    $(`${prefixo}-nome`).textContent = item.nome;
    $(`${prefixo}-frase`).textContent = item.frase;
    $(`${prefixo}-placa`).style.setProperty('--cor', item.cor);
  }

  /* ---------------- Mostrar a escolha atual ---------------- */
  function mostrarPersonagem() {
    const p = SOR.personagens.atual;
    marcar($('grelha-personagens'), p.id);
    placa('personagem', p);
    palco().mudarCor(p.cor);
  }
  function mostrarCarro() {
    const c = SOR.carros.atual;
    marcar($('grelha-carros'), c.id);
    placa('carro', c);
    $('carro-barras').innerHTML = BARRAS.map(([k, nome]) =>
      `<div class="barra-carro" role="img" aria-label="${nome}: ${c.barras[k]} em 5"><span>${nome}</span>` +
      `${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= c.barras[k] ? 'cheio' : ''}"></i>`).join('')}</div>`).join('');
    palco().porCarro(SOR.carros.criar(c, SOR.personagens.atual, SOR.acessorios.usados));
    palco().mudarCor(c.cor);
  }
  const fazerPose = () => $('avatar').components['avatar-pose'].acao(SOR.personagens.atual.pose);
  const dizer = (texto) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: 'escolha', repetirMs: 0 } }));

  document.addEventListener('sor-personagem', (e) => { mostrarPersonagem(); fazerPose(); dizer(e.detail.personagem.nome); });
  document.addEventListener('sor-carro', (e) => { mostrarCarro(); dizer(e.detail.carro.nome); });

  /* ---------------- Entrar e sair ---------------- */
  const MENUS_DO_PALCO = ['ecra-oculos', 'ecra-mais', 'ecra-garagem', 'ecra-loja', 'ecra-dificuldade', 'ecra-modo', 'ecra-instrucoes', 'ecra-movimentos', 'ecra-jogos', 'ecra-simples', 'ecra-amplitude', 'ecra-evolucao', 'ecra-esforco', 'ecra-pessoas', 'ecra-plateia'];
  function sair() {
    festa().fechar();
    duelo().fechar();
    $('espelho').components['espelho-magico'].fechar();
    SOR.classificacao.fechar();
    SOR.loja.fechar();
    SOR.instrucoes.fechar();
    if (!palco().tipo) return;
    palco().fechar();
    $('avatar').components['avatar-pose'].acao(null);
  }
  function entrar(id) {
    if (id === 'ecra-inicio') {
      $('avatar').object3D.visible = false; // dança com as outras
      festa().abrir();
    }
    if (id === 'ecra-escolha') duelo().abrir();
    if (id === 'ecra-espelho') { $('avatar').object3D.visible = false; $('espelho').components['espelho-magico'].abrir(); }
    if (id === 'ecra-ranking') { $('avatar').object3D.visible = false; SOR.classificacao.abrir(); }
    if (MENUS_DO_PALCO.includes(id)) {
      palco().abrir('personagem', ['ecra-simples', 'ecra-jogos'].includes(id)); // (aí há uma placa por cima da cabeça)
      palco().mudarCor(SOR.personagens.atual.cor);
    }
    if (id === 'ecra-loja') SOR.loja.abrir();
    if (id !== 'ecra-personagem' && id !== 'ecra-carro') return;
    // As fotografias fazem-se aqui, e não ao abrir a página, para o jogo arrancar mais depressa
    const fotos = (grelha, lista, foto) => [...$(grelha).querySelectorAll('img')].forEach((img, i) => { img.src = foto(lista[i]); });
    if (id === 'ecra-personagem') {
      fotos('grelha-personagens', SOR.personagens.LISTA, SOR.retratos.personagem);
      palco().abrir('personagem');
      mostrarPersonagem();
      fazerPose();
    } else {
      fotos('grelha-carros', SOR.carros.LISTA, (c) => SOR.retratos.carro(c, SOR.personagens.atual, SOR.acessorios.usados));
      $('avatar').object3D.visible = false; // vai ao volante
      palco().abrir('carro');
      mostrarCarro();
    }
  }

  return { entrar, sair, cartao };
})();
