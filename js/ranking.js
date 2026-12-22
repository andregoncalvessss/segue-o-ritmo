/*
 * ranking.js — As melhores pontuações de cada jogo, com o nome de quem as fez (como na v1).
 *
 * Fica guardado no browser deste computador. Cada nome aparece uma vez por jogo, com o seu melhor
 * resultado. As tabelas começam vazias; as personagens do jogo podem lá estar como rivais (config RANKING.RIVAIS).
 *
 *   SOR.valer(100, 'dificil')            → 200: os pontos valem mais nas dificuldades mais altas
 *   SOR.ranking.tabela('rua')            → [{ nome, pontos, personagem, dificuldade | rival }, …]
 *   SOR.ranking.tabela('geral')          → a soma do melhor de cada um em todos os jogos
 *   SOR.ranking.entra('rua', 900)        → true se estes pontos chegam à tabela
 *   SOR.ranking.prever('rua', nome, 900) → { lugar, jaTinha }: o que acontece se este nome guardar
 *   SOR.ranking.guardar('rua', { nome, pontos, dificuldade })   (com a personagem e os acessórios do momento)
 *   Evento 'sor-ranking' (document) sempre que a tabela muda.
 */
SOR.valer = (pontos, dificuldade) => Math.round(pontos * (SOR.config.PONTOS_DIFICULDADE[dificuldade] || 1));

SOR.ranking = (function () {
  const CHAVE = 'segueoritmo2-ranking', CHAVE_NOME = 'segueoritmo2-nome';
  const cfg = () => SOR.config.RANKING;
  const JOGOS = [
    { id: 'rua', nome: 'RUA MALUCA', curto: 'RUA', cor: '#6fdc7c', lado: '#35a04a' },
    { id: 'muro', nome: 'MURO MALUCO', curto: 'MURO', cor: '#ff6b5e', lado: '#b8343a' },
    { id: 'chuva', nome: 'CHUVA DE COISAS', curto: 'CHUVA', cor: '#ff8fc8', lado: '#c94f8e' },
    { id: 'ritmo', nome: 'SEGUE O RITMO', curto: 'RITMO', cor: '#b48cff', lado: '#7a4fd0' },
    { id: 'voo', nome: 'VOO DAS ARGOLAS', curto: 'VOO', cor: '#5cc8ff', lado: '#2479c4' },
    { id: 'baliza', nome: 'BALIZA MALUCA', curto: 'BALIZA', cor: '#ffab4a', lado: '#cc6f12' },
    { id: 'maestro', nome: 'MAESTRO MALUCO', curto: 'MAESTRO', cor: '#3fe0c5', lado: '#1a9c88' },
    { id: 'salada', nome: 'SALADA MALUCA', curto: 'SALADA', cor: '#ff7a8a', lado: '#cf3b52' },
    { id: 'museu', nome: 'MUSEU MALUCO', curto: 'MUSEU', cor: '#8fa2ff', lado: '#4a5cc9' },
    { id: 'lua', nome: 'SALTO À LUA', curto: 'LUA', cor: '#c3e84a', lado: '#7fa31c' },
    { id: 'canoa', nome: 'CANOA MALUCA', curto: 'CANOA', cor: '#35c9bd', lado: '#1b8f86' },
    { id: 'vidros', nome: 'LIMPA-VIDROS MALUCO', curto: 'VIDROS', cor: '#5b9bff', lado: '#2f62c9' },
    { id: 'mansao', nome: 'MANSÃO MALUCA', curto: 'MANSÃO', cor: '#9b7bff', lado: '#5f3fc9' },
    { id: 'geral', nome: 'CAMPEÕES', curto: 'GERAL', cor: '#ffd23f', lado: '#e0a800' }, // todos os jogos somados
  ];

  const ler = (chave, vazio) => { try { return JSON.parse(localStorage.getItem(chave)) || vazio; } catch (e) { return vazio; } };
  const gravar = (chave, valor) => { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem localStorage: dura até fechar a página */ } };
  let dados = ler(CHAVE, {});       // jogo → [{ nome, pontos, personagem, usa, dificuldade, data }]
  let ultimoNome = ler(CHAVE_NOME, '');

  /** Sem espaços a mais, em maiúsculas e com o tamanho certo. */
  function arrumar(nome) {
    const limpo = String(nome || '').replace(/\s+/g, ' ').trim().toLocaleUpperCase('pt');
    return [...limpo].slice(0, cfg().NOME_MAX).join('').trim();
  }

  /** Todas as linhas de um jogo, por ordem. Em caso de empate fica à frente quem já lá estava. */
  function todas(jogo) {
    const rivais = Object.entries(cfg().RIVAIS).map(([id, pontos]) => {
      const p = SOR.personagens.LISTA.find((x) => x.id === id);
      const total = jogo === 'geral' ? Object.values(pontos).reduce((a, b) => a + b, 0) : pontos[jogo];
      return { nome: p.nome.toLocaleUpperCase('pt'), pontos: total || 0, personagem: id, rival: true };
    });
    let pessoas = dados[jogo] || [];
    if (jogo === 'geral') {
      const soma = new Map();
      for (const linha of JOGOS.flatMap((j) => dados[j.id] || [])) {
        const s = soma.get(linha.nome) || { nome: linha.nome, pontos: 0, melhor: 0 };
        s.pontos += linha.pontos;
        if (linha.pontos > s.melhor) Object.assign(s, { melhor: linha.pontos, personagem: linha.personagem, usa: linha.usa }); // a cara do seu melhor jogo
        soma.set(linha.nome, s);
      }
      pessoas = [...soma.values()];
    }
    return [...rivais, ...pessoas].sort((a, b) => b.pontos - a.pontos);
  }
  const tabela = (jogo) => todas(jogo).slice(0, cfg().LUGARES);

  const entra = (jogo, pontos) => pontos > 0 && todas(jogo).filter((l) => l.pontos >= pontos).length < cfg().LUGARES;

  function prever(jogo, nome, pontos) {
    const meu = arrumar(nome), antiga = (dados[jogo] || []).find((l) => l.nome === meu);
    const melhor = Math.max(pontos, antiga ? antiga.pontos : 0);
    const outros = todas(jogo).filter((l) => l !== antiga && l.pontos >= melhor);
    return { lugar: outros.length + 1, jaTinha: antiga && antiga.pontos >= pontos ? antiga.pontos : 0 };
  }

  function guardar(jogo, { nome, pontos, dificuldade }) {
    const meu = arrumar(nome) || 'JOGADOR';
    const linhas = dados[jogo] || [], antiga = linhas.find((l) => l.nome === meu);
    if (!antiga || pontos > antiga.pontos) {
      const nova = { nome: meu, pontos, personagem: SOR.personagens.atual.id, usa: SOR.acessorios.vestidos, dificuldade, data: new Date().toISOString().slice(0, 10) };
      // (guarda-se mais do que se mostra: a soma do "geral" conta com todos)
      dados[jogo] = [...linhas.filter((l) => l !== antiga), nova].sort((a, b) => b.pontos - a.pontos).slice(0, 50);
      gravar(CHAVE, dados);
    }
    ultimoNome = meu;
    gravar(CHAVE_NOME, meu);
    document.dispatchEvent(new CustomEvent('sor-ranking'));
    return meu;
  }

  function apagar() {
    dados = {};
    gravar(CHAVE, dados);
    document.dispatchEvent(new CustomEvent('sor-ranking'));
  }

  return { JOGOS, tabela, entra, prever, guardar, apagar, arrumar, get nome() { return ultimoNome; }, get vazio() { return !Object.values(dados).some((l) => l.length); } };
})();
