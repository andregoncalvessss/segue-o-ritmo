/*
 * lista.js — "TODOS OS JOGOS": um atalho para quem não quer atravessar a estrada toda.
 *
 * Abre-se a partir do mapa: as duas mãos no ar, o botão ☰ (no ecrã ou no telemóvel) ou a tecla L. Cada quadrado
 * mostra as estrelas já ganhas neste computador (em cima está a soma de todas), ou NOVO! se o jogo ainda não foi
 * experimentado. Ao apontar para um, a personagem faz no palco o gesto desse jogo e a placa diz o recorde. Ao sair do
 * jogo, o carro está estacionado na paragem dele.
 * O jogo do dia (carteira.js), que dá moedas a dobrar, leva uma moeda com ×2 no canto e é o primeiro a ir ao palco.
 *
 * Os dois lugares que sobram na última fila são do CIRCUITO (circuito.js): três jogos seguidos.
 *
 *   SOR.lista.abrir()        atualiza os quadrados (chamado pelo main.js quando o ecrã abre)
 *   SOR.lista.desenho(id)    o desenho de um jogo
 *   SOR.lista.gesto(id)      o gesto que o boneco faz para o demonstrar
 */
SOR.lista = (function () {
  // O desenho (os mesmos da ajuda: instrucoes.js) e o gesto (avatar-animacoes.js) de cada jogo
  const COMO = {
    rua: ['carro', 'joelhos'], muro: ['estrela', 'poses'], chuva: ['pato', 'apanhar'], ritmo: ['teclas', 'maos'], voo: ['aviao', 'asas'], baliza: ['luva', 'defender'],
    maestro: ['batuta', 'apontar'], salada: ['melancia', 'cortar'], museu: ['osso', 'correr'], lua: ['lua', 'saltar'], canoa: ['remo', 'remar'], vidros: ['esponja', 'limpar'], mansao: ['fantasma', 'alumiar'],
    circuito: ['taca', 'circuito'],
  };
  const CIRCUITO = { id: 'circuito', nome: 'CIRCUITO', cor: '#ff9a3c', desc: 'Três jogos seguidos, com moedas de bónus no fim' };
  const desenho = (id) => SOR.instrucoes.foto(COMO[id][0]);
  const $ = (id) => document.getElementById(id);

  function quadrado(j, acao = 'jogo') {
    const b = document.createElement('button'), img = document.createElement('img'), nome = document.createElement('span'), nota = document.createElement('b'), dobro = document.createElement('i');
    b.className = 'cartao-escolha';
    b.dataset.acao = acao;
    b.dataset.valor = j.id;
    b.dataset.texto = j.nome;
    b.style.setProperty('--cor', j.cor);
    img.alt = '';
    nome.textContent = j.id === 'circuito' ? j.nome : j.curto; // (curto = letras grandes, para se ler a 2 m; a placa mostra o nome todo)
    nota.className = 'etiqueta';
    dobro.className = 'do-dia';
    dobro.textContent = `×${SOR.config.MOEDAS.DIA}`;
    b.append(img, nome, nota, dobro);
    $('grelha-jogos').appendChild(b);
    return { j, b, img, nota, dobro };
  }
  const cartoes = SOR.ranking.JOGOS.filter((j) => j.id !== 'geral').map((j) => quadrado(j));
  const circuito = quadrado({ ...CIRCUITO, nome: 'CIRCUITO DE 3 JOGOS' }, 'circuito');
  circuito.b.classList.add('largo');
  circuito.nota.remove(); circuito.dobro.remove();

  const TRES = [1, 2, 3];

  /** Mostra um jogo no palco: o nome, uma frase, o recorde, a cor e o gesto. */
  let mostrado = null;
  function mostrar(id) {
    if (id === mostrado) return;
    mostrado = id;
    const { nome, cor } = id === 'circuito' ? CIRCUITO : SOR.ranking.JOGOS.find((j) => j.id === id), { melhor } = SOR.recordes.resumo(id);
    $('jogos-placa').style.setProperty('--cor', cor);
    $('jogos-nome').textContent = nome;
    $('jogos-frase').textContent = (id === 'circuito' ? CIRCUITO : $('mundo').components['mundo-menu'].zonas.find((z) => z.id === id)).desc;
    $('jogos-recorde').textContent = [SOR.carteira.jogoDoDia === id && 'Hoje dá moedas a dobrar!', melhor && `Recorde: ${melhor} pontos`].filter(Boolean).join(' ');
    $('palco').components['palco-escolha'].mudarCor(cor);
    $('avatar').components['avatar-pose'].acao('demonstrar', { gesto: COMO[id][1], ciclo: true });
  }
  for (const evento of ['pointerover', 'apontado', 'focusin']) {
    $('grelha-jogos').addEventListener(evento, (e) => { const b = e.target.closest('button'); if (b) mostrar(b.dataset.valor); });
  }

  return {
    desenho,
    gesto: (id) => COMO[id][1],
    abrir() {
      circuito.img.src = desenho('circuito');
      const doDia = SOR.carteira.jogoDoDia;
      let soma = 0;
      for (const { j, b, img, nota, dobro } of cartoes) {
        const { melhor, estrelas } = SOR.recordes.resumo(j.id);
        soma += estrelas;
        img.src = desenho(j.id);
        nota.replaceChildren(...(melhor ? TRES.map((n) => { const e = document.createElement('em'); e.textContent = '★'; e.classList.toggle('acesa', n <= estrelas); return e; }) : ['NOVO!']));
        nota.classList.toggle('novo', !melhor);
        dobro.hidden = j.id !== doDia;
        b.setAttribute('aria-label', (melhor ? `${j.nome}, ${estrelas} de 3 estrelas, recorde: ${melhor} pontos` : `${j.nome}, ainda por jogar`) + (j.id === doDia ? ', jogo do dia: moedas a dobrar' : ''));
      }
      const total = `${soma}/${cartoes.length * 3}`;
      $('jogos-estrelas').querySelector('b').textContent = total;
      $('jogos-estrelas').setAttribute('aria-label', `Estrelas ganhas: ${total}`);
      mostrado = null;
      mostrar(doDia);
    },
  };
})();
