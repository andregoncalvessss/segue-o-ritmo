/*
 * circuito.js — CIRCUITO: três jogos seguidos, com um resultado final e moedas de bónus.
 *
 * Começa-se na lista de todos os jogos (lista.js). O primeiro é o jogo do dia (carteira.js) e os outros saem à
 * sorte, com mais hipóteses para os que ainda têm estrelas por ganhar. No fim de cada jogo, o botão JOGAR OUTRA VEZ
 * passa a SEGUINTE; depois do último, o cartão do fim soma tudo. Voltar ao mapa a meio desiste do circuito.
 *
 *   SOR.circuito.comecar()             sorteia os jogos e devolve o primeiro
 *   SOR.circuito.acabou(id, n, pontos) no fim de um jogo: n = estrelas ganhas
 *   SOR.circuito.avancar()             o jogo seguinte, ou null se já se jogaram todos (é a vez do resultado)
 *   SOR.circuito.resultado()           { estrelas, pontos, titulo, dados } para o cartão do fim (fim.js)
 *   SOR.circuito.ativo                 há um circuito a decorrer?
 *   SOR.circuito.nome                  quem assinou no primeiro jogo: os outros vão para o ranking com o mesmo nome
 */
SOR.circuito = (function () {
  const QUANTOS = 3;
  const FORA = ['geral', 'ritmo']; // (no Segue o Ritmo é preciso escolher primeiro os movimentos)
  const passos = document.getElementById('circuito-passos');
  const botao = document.querySelector('#ecra-fim [data-acao="repetir"]'), TEXTO = botao.textContent;
  let jogos = [], feitos = [], acabado = false;
  const ficha = (id) => SOR.ranking.JOGOS.find((j) => j.id === id);
  const estrelinhas = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

  function sortear(evitar) {
    const todos = SOR.ranking.JOGOS.map((j) => j.id).filter((id) => !FORA.includes(id) && !evitar.includes(id));
    const sorte = new Map(todos.map((id) => [id, id === SOR.carteira.jogoDoDia ? -1 : Math.random() + SOR.recordes.resumo(id).estrelas * 0.25]));
    return todos.sort((a, b) => sorte.get(a) - sorte.get(b)).slice(0, QUANTOS);
  }

  /** Os três jogos num canto do ecrã: os feitos com as estrelas, o atual maior. */
  function mostrar() {
    document.body.classList.toggle('circuito', jogos.length > 0);
    passos.replaceChildren(...jogos.map((id, i) => {
      const s = document.createElement('span'), img = document.createElement('img'), b = document.createElement('b');
      img.src = SOR.lista.desenho(id); img.alt = '';
      s.style.setProperty('--cor', ficha(id).cor);
      s.classList.toggle('agora', i === feitos.length);
      s.classList.toggle('feito', i < feitos.length);
      b.textContent = i < feitos.length ? estrelinhas(feitos[i].estrelas) : i + 1;
      s.append(img, b);
      return s;
    }));
  }

  function largar() {
    jogos = []; feitos = []; acabado = false; api.nome = null;
    botao.textContent = TEXTO;
    mostrar();
  }

  const api = {
    nome: null,
    get ativo() { return jogos.length > 0; },
    comecar() {
      const antes = jogos; // (OUTRO CIRCUITO não repete os que se acabaram de jogar)
      largar();
      jogos = sortear(antes);
      mostrar();
      return jogos[0];
    },
    acabou(id, estrelas, pontos) {
      if (id !== jogos[feitos.length]) return;
      feitos.push({ id, estrelas, pontos });
      botao.textContent = feitos.length < QUANTOS ? `SEGUINTE: ${ficha(jogos[feitos.length]).curto}` : 'VER RESULTADO';
      mostrar();
    },
    avancar() {
      if (acabado) return api.comecar();
      if (feitos.length < QUANTOS) return jogos[feitos.length];
      acabado = true;
      botao.textContent = 'OUTRO CIRCUITO';
      return null;
    },
    resultado() {
      const soma = (campo) => feitos.reduce((s, f) => s + f[campo], 0);
      return {
        estrelas: Math.round(soma('estrelas') / QUANTOS), pontos: soma('pontos'), titulo: 'CIRCUITO FEITO!',
        dados: feitos.map((f) => [ficha(f.id).curto, estrelinhas(f.estrelas)]),
      };
    },
  };

  document.addEventListener('sor-ecra', (e) => { if (jogos.length && ['ecra-mapa', 'ecra-escolha', 'ecra-inicio'].includes(e.detail.id)) largar(); });
  return api;
})();
