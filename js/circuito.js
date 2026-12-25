/*
 * circuito.js — Vários jogos seguidos, com um resultado final e moedas de bónus. Há dois:
 *
 *   CIRCUITO         três jogos. O primeiro é o jogo do dia (carteira.js) e os outros saem à sorte, com mais
 *                    hipóteses para os que ainda têm estrelas por ganhar.
 *   SESSÃO GUIADA    uns 10 minutos: aquecimento, três jogos à sorte e alongamentos (aula.js). É a mesma ideia de uma
 *                    aula de ginástica e chega para o exercício do dia. Entre as partes há uma pausa para descansar e
 *                    a seguinte começa sozinha: quem joga não precisa de escolher nada. Quem quiser descansar mais
 *                    carrega em ESPERA. No fim pergunta-se COMO TE SENTES? e a sessão seguinte adapta-se à resposta.
 *                    Não se escreve o nome nem conta para o ranking. Só se faz com o corpo.
 *
 * O circuito começa na lista de todos os jogos (lista.js); a sessão também no modo simples (simples.js). No fim de
 * cada jogo, o botão JOGAR OUTRA VEZ passa a SEGUINTE; depois do último, o cartão do fim soma tudo. Sair a meio desiste.
 *
 *   SOR.circuito.comecar(tipo)         'circuito' ou 'sessao': sorteia os jogos e devolve o primeiro
 *   SOR.circuito.acabou(id, n, pontos) no fim de um jogo: n = estrelas ganhas
 *   SOR.circuito.avancar()             o jogo seguinte, ou null se já se jogaram todos (é a vez do resultado)
 *   SOR.circuito.resultado()           { estrelas, pontos, titulo, dados } para o cartão do fim (fim.js)
 *   SOR.circuito.descansar()           (sessão) começa a contar o tempo até à parte seguinte
 *   SOR.circuito.esperar()             (sessão) deixa de contar: segue-se quando se carregar no botão
 *   SOR.circuito.vezes                 (sessão) mais ou menos repetições, conforme o cansaço da última vez
 *   SOR.circuito.ativo, .sessao        há um circuito ou uma sessão a decorrer? é uma sessão?
 *   SOR.circuito.nome                  quem assinou no primeiro jogo: os outros vão para o ranking com o mesmo nome
 */
SOR.circuito = (function () {
  const QUANTOS = 3, cfg = SOR.config.SESSAO;
  const FORA = ['geral', 'ritmo']; // (no Segue o Ritmo é preciso escolher primeiro os movimentos)
  const $ = (id) => document.getElementById(id);
  const passos = $('circuito-passos');
  const botao = document.querySelector('#ecra-fim [data-acao="repetir"]'), TEXTO = botao.textContent;
  let jogos = [], feitos = [], acabado = false, sessao = false, antesDe = null, relogio = null, ultimos = [];
  const { ficha } = SOR.aula;
  const estrelinhas = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  const dizer = (texto) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: 'sessao', repetirMs: 0 } }));

  function sortear(evitar) {
    const todos = SOR.ranking.JOGOS.map((j) => j.id).filter((id) => !FORA.includes(id) && !evitar.includes(id));
    const sorte = new Map(todos.map((id) => [id, id === SOR.carteira.jogoDoDia ? -1 : Math.random() + SOR.recordes.resumo(id).estrelas * 0.25]));
    return todos.sort((a, b) => sorte.get(a) - sorte.get(b)).slice(0, QUANTOS);
  }
  /** Os jogos da sessão: à sorte, com os da sessão anterior no fim da fila. */
  function sortearSessao() {
    const lista = (SOR.simples.ativo ? SOR.simples.JOGOS : cfg.ESCOLHA).map((id) => [id, Math.random() + (ultimos.includes(id) ? 1 : 0)]);
    ultimos = lista.sort((a, b) => a[1] - b[1]).slice(0, hoje.jogos).map(([id]) => id);
    return ['aquecer', ...ultimos, 'alongar'];
  }

  /** Os jogos num canto do ecrã: os feitos com as estrelas, o atual maior. */
  function mostrar() {
    document.body.classList.toggle('circuito', jogos.length > 0);
    document.body.classList.toggle('sessao', sessao);
    $('btn-fim-sair').textContent = sessao && !acabado ? 'ACABAR' : SOR.simples.ativo ? 'OUTRO JOGO' : 'MAPA';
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
    esperar();
    if (sessao && feitos.length < jogos.length) avisar('interrompida');
    jogos = []; feitos = []; acabado = false; sessao = false; api.nome = null;
    botao.textContent = TEXTO;
    mostrar();
  }
  /** Quanto se pede hoje, conforme a resposta ao COMO TE SENTES? da última sessão. */
  let hoje = cfg.ESFORCO[2];
  function adaptar() {
    hoje = cfg.ESFORCO[SOR.progresso.ultimoEsforco(cfg.ESFORCO_DIAS) || 2]; // (a voz di-lo no aquecimento: narrador.js)
  }
  const exercicio = () => SOR.progresso.aberta;
  const avisar = (fase) => document.dispatchEvent(new CustomEvent('sor-sessao', { detail: { fase, partes: jogos.slice(), feitas: feitos.length } }));

  /* ---------------- Descansar entre duas partes ---------------- */
  function esperar() {
    clearTimeout(relogio);
    relogio = null;
    botao.classList.remove('a-contar');
    $('btn-fim-esperar').hidden = true;
  }
  function descansar() {
    esperar();
    if (!sessao || acabado || !feitos.length) return;
    const seguinte = jogos[feitos.length];
    botao.style.setProperty('--ms', `${hoje.descanso_ms}ms`);
    botao.classList.add('a-contar'); // (a barra do botão enche-se: menu.css)
    $('btn-fim-esperar').hidden = false;
    dizer(seguinte ? `Descansa um pouco e bebe água. A seguir: ${SOR.utils.capitalizar(ficha(seguinte).nome)}.` : 'Terminaste a sessão. Parabéns!');
    relogio = setTimeout(() => { if (SOR.menu.atual === 'ecra-fim') botao.click(); }, seguinte ? hoje.descanso_ms : hoje.descanso_ms / 2);
  }

  const api = {
    nome: null,
    get ativo() { return jogos.length > 0; },
    get sessao() { return sessao; },
    /** Parte das repetições de cada exercício que se pede hoje (1 = o normal; aula.js). */
    get vezes() { return sessao ? hoje.vezes : 1; },
    esperar, descansar,
    comecar(tipo = sessao ? 'sessao' : 'circuito') {
      const antes = jogos; // (OUTRO CIRCUITO não repete os que se acabaram de jogar)
      largar();
      sessao = tipo === 'sessao';
      if (sessao) adaptar();
      jogos = sessao ? sortearSessao() : sortear(antes);
      antesDe = exercicio();
      if (sessao) avisar('inicio');
      mostrar();
      return jogos[0];
    },
    acabou(id, estrelas, pontos) {
      if (id !== jogos[feitos.length]) return;
      feitos.push({ id, estrelas, pontos });
      botao.textContent = feitos.length < jogos.length ? `SEGUINTE: ${ficha(jogos[feitos.length]).curto}` : 'VER RESULTADO';
      mostrar();
    },
    avancar() {
      esperar();
      if (acabado) return api.comecar();
      if (feitos.length < jogos.length) return jogos[feitos.length];
      acabado = true;
      botao.textContent = sessao ? 'OUTRA SESSÃO' : 'OUTRO CIRCUITO';
      if (sessao) avisar('feita');
      mostrar();
      return null;
    },
    resultado() {
      const soma = (campo) => feitos.reduce((s, f) => s + f[campo], 0), estrelas = Math.round(soma('estrelas') / jogos.length), pontos = soma('pontos');
      if (sessao) {
        const agora = exercicio(), min = Math.max(1, Math.round((agora.ms - antesDe.ms) / 60000)), movimentos = agora.movimentos - antesDe.movimentos, n = SOR.progresso.sessoesDaSemana();
        dizer(`Sessão feita! Mexeste-te ${min === 1 ? 'um minuto' : `${min} minutos`}. ${n > 1 ? `É a tua ${n}.ª sessão nestes sete dias.` : 'Volta quando quiseres!'}`);
        return { estrelas, pontos, titulo: 'SESSÃO FEITA!', nota: n > 1 ? `${n}.ª sessão em 7 dias` : 'A primeira desta semana!', dados: [['Exercício', `${min} min`], ['Movimentos', movimentos], ['Jogos', jogos.length - 2]] };
      }
      return { estrelas, pontos, titulo: 'CIRCUITO FEITO!', dados: feitos.map((f) => [ficha(f.id).curto, estrelinhas(f.estrelas)]) };
    },
  };

  document.addEventListener('sor-ecra', (e) => {
    const { id } = e.detail; // (null = a jogar)
    if (jogos.length && id && !['ecra-fim', 'ecra-esforco', 'ecra-pausa'].includes(id)) largar();
    else if (!['ecra-fim', 'ecra-esforco'].includes(id)) esperar();
  });
  return api;
})();
