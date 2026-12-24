/*
 * movimentos.js — Escolher os movimentos do "Segue o Ritmo" (ecrã 'ecra-movimentos').
 *
 * Como na v1: começa-se sem nenhum, cada cartão liga e desliga um movimento e são precisos pelo
 * menos 3 para jogar. Um botão escolhe todos; outro, com a cadeira de rodas, escolhe os que só usam
 * os braços. A escolha mantém-se até se fechar a página. Ao escolher um movimento, o boneco faz a
 * demonstração em cima do palco.
 *
 *   SOR.movimentos.abrir('sentado')   ao entrar no ecrã (sentado: já com os movimentos de braços)
 *   SOR.movimentos.escolhidos         ids, pela ordem de config.RITMO.MOVIMENTOS
 *   SOR.movimentos.pernas             ['joelho', 'afastadas']: só as que os escolhidos usam
 *   SOR.movimentos.resumo             { conta, frase, chega }, para mostrar também no telemóvel
 *   SOR.movimentos.alternar(id)   .todos()   .soBracos()   .simples()
 */
SOR.movimentos = (function () {
  const $ = (id) => document.getElementById(id);
  const C = SOR.config.RITMO, TODOS = C.MOVIMENTOS.map((m) => m.id);
  let escolhidos = [];
  const resumo = () => {
    const n = escolhidos.length, chega = n >= C.MIN_MOVIMENTOS;
    return { conta: `${n} DE ${TODOS.length}`, chega, frase: chega ? 'Carrega em JOGAR quando quiseres' : `Escolhe pelo menos ${C.MIN_MOVIMENTOS} movimentos` };
  };
  const iguais = (lista) => lista.length === escolhidos.length && lista.every((id) => escolhidos.includes(id));

  for (const m of C.MOVIMENTOS) {
    const b = SOR.selecao.cartao('movimento', m);
    b.querySelector('img').src = m.img;
    $('grelha-movimentos').appendChild(b);
  }

  function mostrar() {
    const { conta, frase, chega } = resumo();
    for (const b of $('grelha-movimentos').children) {
      const sim = escolhidos.includes(b.dataset.valor);
      b.classList.toggle('selecionado', sim);
      b.setAttribute('aria-pressed', sim);
    }
    $('movimentos-conta').textContent = conta;
    $('movimentos-placa').style.setProperty('--cor', chega ? '#6fdc7c' : '#ff6b5e');
    $('movimentos-frase').textContent = frase;
    $('btn-movimentos-todos').textContent = iguais(TODOS) ? 'NENHUM' : 'TODOS';
    $('btn-movimentos-bracos').classList.toggle('selecionado', iguais(C.SENTADO));
    $('btn-movimentos-jogar').disabled = !chega;
  }

  function escolher(lista) {
    escolhidos = TODOS.filter((id) => lista.includes(id));
    mostrar();
  }

  return {
    abrir(modo) {
      if (modo === 'sentado' && !escolhidos.length) escolher(C.SENTADO); else mostrar();
    },
    alternar(id) {
      const tinha = escolhidos.includes(id);
      escolher(tinha ? escolhidos.filter((x) => x !== id) : [...escolhidos, id]);
      if (!tinha) $('avatar').components['avatar-pose'].acao('posar', { pose: id });
    },
    /** Modo simples: os movimentos de braços, sem passar por este ecrã. */
    simples() { escolher(C.SENTADO); },
    todos() { escolher(iguais(TODOS) ? [] : TODOS); },
    soBracos() { escolher(iguais(C.SENTADO) ? [] : C.SENTADO); },
    get escolhidos() { return [...escolhidos]; },
    get pernas() { return C.MOVIMENTOS.filter((m) => m.pernas && escolhidos.includes(m.id)).map((m) => m.pernas); },
    get resumo() { return resumo(); },
  };
})();
