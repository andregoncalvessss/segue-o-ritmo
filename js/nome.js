/*
 * nome.js — Pede o nome no fim de um jogo, quando os pontos chegam ao ranking (como na v1).
 *
 * Escreve-se com o teclado do computador (o campo fica logo ativo) ou com o do telemóvel. Quem joga
 * só com gestos pode deixar o nome que lá está (o da última vez, ou JOGADOR) e pôr a mão em GUARDAR.
 * Enquanto se escreve, a frase por cima diz em que lugar se fica.
 *
 * Quem já está no ranking com mais pontos não tem de assinar outra vez: vê logo os botões do fim e,
 * se foi outra pessoa a jogar, há um botão OUTRO NOME.
 *
 *   SOR.nome.pedir('rua', 900, 'media')   no fim do jogo (se os pontos não chegarem, não pede nada)
 *   SOR.nome.outro()                      outra pessoa quer assinar os mesmos pontos
 *   SOR.nome.escrever('ANA')              texto que vem do telemóvel
 *   SOR.nome.fechar()
 */
SOR.nome = (function () {
  const $ = (id) => document.getElementById(id);
  const campo = $('campo-nome');
  let pedido = null;  // { jogo, pontos, dificuldade }: à espera do nome
  let deOutro = null; // os mesmos pontos, quando não foi preciso pedir o nome

  campo.maxLength = SOR.config.RANKING.NOME_MAX;

  function pedir(jogo, pontos, dificuldade) {
    fechar();
    if (!SOR.ranking.entra(jogo, pontos)) return;
    const assinou = SOR.circuito.nome || SOR.pessoas.atual; // num circuito só se escreve o nome uma vez; quem disse quem é (pessoas.js), nunca
    if (assinou) {
      if (!SOR.ranking.prever(jogo, assinou, pontos).jaTinha) SOR.ranking.guardar(jogo, { nome: assinou, pontos, dificuldade });
      return;
    }
    const nome = SOR.ranking.nome, dele = { jogo, pontos, dificuldade };
    if (!nome || !SOR.ranking.prever(jogo, nome, pontos).jaTinha) { abrir(dele, nome || 'JOGADOR'); return; }
    deOutro = dele;
    $('fim-ja-tem').textContent = frase(dele, nome);
    document.body.classList.add('ja-tem-nome');
  }

  function abrir(dele, nome) {
    pedido = dele;
    campo.value = nome;
    prever();
    document.body.classList.remove('ja-tem-nome');
    document.body.classList.add('pede-nome');
    // Só depois de o cartão entrar: a tecla com que se jogava não vai parar ao nome
    setTimeout(() => { if (pedido) { campo.focus({ preventScroll: true }); campo.select(); } }, 700);
  }

  function outro() { if (deOutro) abrir(deOutro, 'JOGADOR'); }

  function frase({ jogo, pontos }, nome) {
    const { lugar, jaTinha } = SOR.ranking.prever(jogo, nome, pontos);
    return jaTinha
      ? `${SOR.ranking.arrumar(nome)} já tem ${jaTinha} pontos (${lugar}.º lugar)`
      : `${lugar}.º LUGAR NO RANKING! Escreve o teu nome:`;
  }
  function prever() { $('fim-lugar').textContent = frase(pedido, campo.value); }

  function escrever(texto) {
    if (!pedido) return;
    campo.value = [...String(texto)].slice(0, campo.maxLength).join('');
    prever();
  }

  function guardar() {
    if (!pedido) return;
    const { jogo, pontos, dificuldade } = pedido;
    const nome = SOR.ranking.guardar(jogo, { nome: campo.value, pontos, dificuldade });
    fechar();
    if (SOR.circuito.ativo) { SOR.circuito.nome = nome; SOR.menu.mostrar('ecra-fim'); return; } // segue-se o próximo jogo
    SOR.classificacao.mostrar(jogo, { nome, repetir: jogo });
    SOR.menu.mostrar('ecra-ranking');
  }

  function fechar() {
    pedido = deOutro = null;
    campo.blur();
    document.body.classList.remove('pede-nome', 'ja-tem-nome');
  }

  campo.addEventListener('input', () => { if (pedido) prever(); });
  // As letras do nome não podem chegar às teclas do jogo (P = pausa, M = som…)
  for (const ev of ['keydown', 'keyup', 'keypress']) campo.addEventListener(ev, (e) => e.stopPropagation());
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); guardar(); } });

  return { pedir, outro, escrever, guardar, fechar, get aPedir() { return !!pedido; }, get valor() { return campo.value; } };
})();
