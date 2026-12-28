/*
 * fim.js — Os cartões que mostram o resultado no fim de um jogo (ecrã 'ecra-fim').
 *
 *   SOR.fim.rua(h, recorde)       Rua Maluca: pontos e a viagem pelos níveis até à faixa onde ficou
 *   SOR.fim.estrelas(resultado)   os outros jogos: três estrelas, pontos e números da partida
 *       { estrelas: 0..3, pontos, titulo?, dados: [['Melhor combo', '×7'], …], recorde, nota? }   nota = em vez do recorde
 *   SOR.fim.fechar()              ao começar outro jogo
 *
 * recorde = o que devolve SOR.recordes.registar: { melhor, novo }.
 */
SOR.fim = (function () {
  const $ = (id) => document.getElementById(id);
  const CONTAR_MS = 1400, ENTRAR_MS = 450; // o cartão entra e só depois os números contam
  const CORES = ['#ffd23f', '#ff5a5f', '#4cc9f0', '#6fdc7c', '#ff8fc8'];
  let vez = 0; // se entretanto começar outro jogo, a contagem antiga para

  // Confetes do novo recorde / vitória (cores e posições fixas; a animação está no hud.css)
  for (const caixa of document.querySelectorAll('.fim-confetes')) {
    for (let i = 0; i < 36; i++) {
      const c = document.createElement('i');
      c.style.cssText = `left:${(i * 37) % 100}%;background:${CORES[i % 5]};animation-delay:${((i * 53) % 100) / 60}s;animation-duration:${1.8 + ((i * 29) % 10) / 8}s`;
      caixa.appendChild(c);
    }
  }

  function fechar() {
    vez++;
    document.body.classList.remove('fim-cartao');
    for (const c of document.querySelectorAll('.cartao-fim')) c.classList.remove('aberto', 'contado', 'festa');
  }

  /** Abre o cartão e chama aCadaPasso(v) com v = 0..1 enquanto os números contam. */
  function abrir(cartao, festa, aCadaPasso) {
    fechar();
    cartao.classList.add('aberto');
    document.body.classList.add('fim-cartao');
    const minha = vez, inicio = performance.now() + ENTRAR_MS;
    const passo = () => {
      if (minha !== vez) return;
      const t = Math.max(0, Math.min(1, (performance.now() - inicio) / CONTAR_MS));
      aCadaPasso(1 - (1 - t) ** 3, t);
      if (t < 1) { SOR.oculos.proximaImagem(passo); return; }
      cartao.classList.add('contado');
      if (festa) cartao.classList.add('festa');
    };
    passo();
  }

  function medalha(cartao, recorde, texto) {
    const m = cartao.querySelector('.fim-recorde');
    m.classList.toggle('novo', recorde.novo);
    m.textContent = recorde.novo ? 'NOVO RECORDE!' : texto;
  }

  /** Quadradinhos com os números da partida: [['Melhor combo', '×7'], …]. */
  function numeros(caixa, dados) {
    caixa.replaceChildren(...dados.map(([nome, valor]) => {
      const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
      b.textContent = valor; s.textContent = nome;
      b.classList.toggle('longo', String(valor).length > 7);
      d.append(b, s);
      return d;
    }));
  }
  const RECORDE = (recorde, pontos) => (pontos && pontos === recorde.melhor ? 'Igualaste o teu recorde!' : `Recorde: ${recorde.melhor} pontos`);

  /* ---------------- Rua Maluca ---------------- */
  function rua(h, recorde) {
    const N = SOR.config.ESTRADA.NIVEIS;
    const total = N.MAX * N.FAIXAS_POR_NIVEL;
    const cartao = $('fim-rua'), carril = cartao.querySelector('.fim-carril');

    cartao.dataset.tema = h.ganhou ? 'final' : SOR.temasRua.doNivel(h.nivel).id;
    $('fim-titulo').textContent = h.ganhou ? 'GANHASTE!' : 'FIM DO JOGO!';
    numeros($('fim-dados'), [['Faixas', h.faixas], [h.rotulo, h.moedas], ['Nível', h.nivel]]);
    medalha(cartao, recorde, RECORDE(recorde, h.pontos));

    // Um medalhão por nível, no sítio onde começa, e a estrela no fim
    carril.innerHTML = '';
    const paragens = [];
    for (let n = 1; n <= N.MAX + 1; n++) {
      const p = document.createElement('b');
      const em = (n - 1) * N.FAIXAS_POR_NIVEL;
      p.textContent = n > N.MAX ? '★' : n;
      p.dataset.tema = n > N.MAX ? 'final' : SOR.temasRua.doNivel(n).id;
      p.style.left = `${(em / total) * 100}%`;
      carril.appendChild(p);
      paragens.push({ p, em });
    }
    const boneco = document.createElement('div');
    boneco.className = 'fim-boneco';
    boneco.appendChild(document.querySelector('.percurso-boneco img').cloneNode(true));
    carril.appendChild(boneco);

    abrir(cartao, h.ganhou || recorde.novo, (k) => {
      const v = h.faixas * k;
      $('fim-pontos').textContent = Math.round(h.pontos * k);
      cartao.style.setProperty('--feito', v / total);
      for (const { p, em } of paragens) p.classList.toggle('aceso', v >= em);
    });
  }

  /* ---------------- Muro Maluco, Chuva de Coisas e Segue o Ritmo ---------------- */
  const TITULOS = ['BOA TENTATIVA!', 'BOM COMEÇO!', 'MUITO BEM!', 'FANTÁSTICO!'];
  const TEMAS = ['inverno', 'primavera', 'outono', 'final']; // cor da faixa, pelo n.º de estrelas
  function estrelas({ estrelas: n, pontos, titulo = TITULOS[n], dados, recorde, nota }) {
    const cartao = $('fim-estrelas');
    cartao.dataset.tema = TEMAS[n];
    $('fe-titulo').textContent = titulo;
    numeros($('fe-dados'), dados);
    medalha(cartao, recorde, nota || RECORDE(recorde, pontos));
    const acesas = [...cartao.querySelectorAll('.fe-estrelas i')];
    abrir(cartao, n === 3 || recorde.novo, (k, t) => {
      $('fe-pontos').textContent = Math.round(pontos * k);
      acesas.forEach((e, i) => e.classList.toggle('acesa', i < n && t >= (i + 0.6) / 3)); // uma de cada vez
    });
  }

  return { rua, estrelas, fechar };
})();
