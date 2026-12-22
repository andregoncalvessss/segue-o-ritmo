/*
 * loja.js — A loja da Garagem (ecrã 'ecra-loja'): chapéus, óculos e coisas para as costas
 * (acessorios.js), pagos com as moedas dos jogos (carteira.js).
 *
 * Três abas com oito quadrados cada. Escolher um quadrado mostra-o logo no boneco, em cima do palco,
 * mesmo sem o ter comprado; o botão amarelo compra, veste ou tira. Escolher um que já é do jogador
 * veste-o. Ao sair, o boneco fica só com o que é dele.
 *
 *   SOR.loja.abrir()   SOR.loja.fechar()    ao entrar e ao sair do ecrã (selecao.js)
 *   SOR.loja.aba('oculos')                  muda de prateleira
 *   SOR.loja.escolher('cartola')            carregou num quadrado
 *   SOR.loja.confirmar()                    carregou no botão amarelo
 */
SOR.loja = (function () {
  const $ = (id) => document.getElementById(id);
  const A = SOR.acessorios;
  const VISTAS = { chapeu: [0.35, 0.3, 1], oculos: [0.3, 0.16, 1], costas: [-0.4, 0.2, -1] }; // de onde se fotografam
  const GESTOS = { chapeu: 'acenar', oculos: 'musculo', costas: 'saltitar' };                 // o que o boneco faz ao experimentar
  const boneco = () => $('avatar').components['avatar-pose'];
  const palco = () => $('palco').components['palco-escolha'];
  const dizer = (texto) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: 'escolha', repetirMs: 0 } }));
  let tipo = A.TIPOS[0], visto = null, aberta = false; // visto = o acessório do quadrado escolhido

  for (const t of A.TIPOS) {
    const b = document.createElement('button');
    b.className = 'aba';
    b.dataset.acao = 'loja-aba';
    b.dataset.valor = t.id;
    b.textContent = t.nome;
    b.style.setProperty('--cor', t.cor);
    b.style.setProperty('--lado', t.lado);
    $('loja-abas').appendChild(b);
  }

  /** O que se pode fazer ao acessório que está à vista: [texto do botão, frase da placa, ligado?] */
  function estado(item) {
    if (!item) return ['COMPRAR', 'Escolhe um para o experimentar', false];
    if (A.tem(item.id)) return A.vestidos[item.tipo] === item.id ? ['TIRAR', item.frase, true] : ['USAR', item.frase, true];
    const falta = item.preco - SOR.carteira.total;
    return falta > 0 ? [falta === 1 ? 'FALTA 1 MOEDA' : `FALTAM ${falta} MOEDAS`, item.frase, false] : ['COMPRAR', item.frase, true];
  }

  /** Etiqueta de um quadrado: o preço ou, se já é do jogador, se está a uso. */
  function etiqueta(item) {
    if (!A.tem(item.id)) return { classe: item.preco > SOR.carteira.total ? 'caro' : 'preco', texto: `${item.preco}` };
    return A.vestidos[item.tipo] === item.id ? { classe: 'posto', texto: 'A USO' } : { classe: 'meu', texto: 'É TEU' };
  }

  function desenhar() {
    $('ecra-loja').style.setProperty('--cor-aba', tipo.cor);
    for (const b of $('loja-abas').children) b.classList.toggle('selecionado', b.dataset.valor === tipo.id);
    const grelha = $('grelha-loja');
    if (grelha.dataset.tipo !== tipo.id) {
      grelha.dataset.tipo = tipo.id;
      grelha.replaceChildren(...tipo.itens.map((item) => {
        const b = SOR.selecao.cartao('acessorio', item);
        b.querySelector('img').src = SOR.retratos.objeto(item.id, () => A.modelo(item.id), VISTAS[item.tipo]);
        return b;
      }));
    }
    [...grelha.children].forEach((b, i) => {
      const item = tipo.itens[i], { classe, texto } = etiqueta(item);
      b.classList.toggle('selecionado', item === visto);
      b.dataset.nota = classe === 'caro' ? 'preco caro' : classe; // (o telemóvel também a mostra)
      b.dataset.etiqueta = texto;
      const s = b.querySelector('span');
      s.className = `etiqueta ${classe}`;
      s.textContent = texto;
      b.setAttribute('aria-label', `${item.nome}: ${/\d/.test(texto) ? `${texto} moedas` : texto.toLowerCase()}`);
    });
    const [acao, frase, ligado] = estado(visto), b = $('btn-loja');
    $('loja-nome').textContent = visto ? visto.nome : tipo.nome;
    $('loja-frase').textContent = frase;
    $('loja-placa').style.setProperty('--cor', visto ? visto.cor : tipo.cor);
    b.textContent = acao;
    b.dataset.texto = acao.replace(/ MOEDAS?$/, ''); // (no telemóvel há menos espaço)
    b.disabled = !ligado;
    b.classList.toggle('amarelo', acao !== 'TIRAR');
  }

  function aba(id) {
    tipo = A.TIPOS.find((t) => t.id === id) || tipo;
    visto = A.porId(A.vestidos[tipo.id]);
    A.provar(null);
    desenhar();
    palco().mudarCor(visto ? visto.cor : tipo.cor);
    palco().rodar(tipo.id === 'costas' ? 'costas' : 'frente');
  }

  function escolher(id) {
    visto = A.porId(id);
    if (A.tem(id)) { if (A.vestidos[visto.tipo] !== id) A.vestir(id); else A.provar(null); } else A.provar(id);
    desenhar();
    palco().mudarCor(visto.cor);
    boneco().acao(GESTOS[visto.tipo]);
    dizer(A.tem(id) ? visto.nome : `${visto.nome}: ${visto.preco} moedas`);
  }

  function confirmar() {
    if (!visto) return;
    if (A.tem(visto.id)) {
      A.vestir(visto.id);
      dizer(A.vestidos[visto.tipo] ? visto.nome : 'Tirado');
    } else if (A.comprar(visto.id)) {
      boneco().acao('festejar');
      palco().mudarCor(visto.cor);
      document.dispatchEvent(new CustomEvent('sor-som', { detail: { nome: 'comprar' } }));
      document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo: 'perfeito', texto: 'É TEU!', pos: { x: 0, y: 1.75, z: 0 } } }));
      dizer(`${visto.nome}: já é teu!`);
    }
    desenhar();
  }

  function abrir() {
    aberta = true;
    aba(tipo.id);
  }
  function fechar() {
    if (!aberta) return;
    aberta = false;
    A.provar(null);
    palco().rodar(null);
  }

  return { abrir, fechar, aba, escolher, confirmar };
})();
