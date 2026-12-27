/*
 * treino.js — EXPERIMENTA: na primeira vez em cada jogo, faz-se o movimento uma vez antes de a contagem começar.
 *
 * Porquê: quem nunca jogou com o corpo não sabe até onde tem de levantar o braço para "contar", e descobria-o já com o
 * jogo a andar e a perder pontos. Aqui aprende-o sem pressa, e o jogo responde "Isso mesmo!" (heurísticas da NN/g:
 * ajuda no momento em que faz falta e retorno imediato). Quem não conseguir não fica preso: ao fim de ESPERAR_MS começa-se
 * na mesma, e a voz lembra que o jogo se pode adaptar aos braços da pessoa (amplitude.js).
 *
 * Cada pessoa (pessoas.js) só treina uma vez cada jogo. Quem joga SEM NOME treina outra vez quando se abre a página,
 * porque pode ser outra pessoa. É a preparação (calibracao.js) que chama isto, depois de a câmara ver tudo.
 *
 *   const t = SOR.treino.para('voo', { sentado, pernas });   null se já não é preciso
 *     t.texto, t.imagem         o que pedir e o desenho da pose
 *     t.ver(analise, pose, ms)  true quando a pessoa fez o movimento
 *     t.acabar(conseguiu)
 */
SOR.treino = (function () {
  const ladoOuCima = (a) => a.esqLado || a.dirLado;
  const umNoAr = (a) => a.esqNoAr || a.dirNoAr;
  const doisNoAr = (a) => a.esqNoAr && a.dirNoAr;

  /** Um braço em cima e, logo a seguir, em baixo. */
  const golpe = () => {
    const subiu = { esq: -Infinity, dir: -Infinity };
    return (a, pose, t) => ['esq', 'dir'].some((l) => { if (a[`${l}NoAr`]) subiu[l] = t; return a[`${l}Baixo`] && t - subiu[l] < 1500; });
  };
  /** Correr no lugar ou abanar os braços: três subidas de um joelho ou de uma mão em 3 s. Uma subida mede-se contra a altura
   *  média desse ponto, por isso serve a marcha calma de um senior e o tremer da deteção não conta. */
  const mexer = () => {
    const pontos = {}, subidas = [];
    let antes = null;
    return (a, pose, t) => {
      const dt = antes === null ? 0 : Math.min(200, t - antes);
      antes = t;
      for (const nome of ['left_wrist', 'right_wrist', 'left_knee', 'right_knee']) {
        const k = pose[nome];
        if (!k || k.confidence < 0.3) continue;
        const p = pontos[nome] || (pontos[nome] = { media: k.y, alto: false }), d = (p.media - k.y) / a.tronco;
        p.media += (k.y - p.media) * Math.min(1, dt / 800);
        if (!p.alto && d > 0.08) { p.alto = true; subidas.push(t); } else if (p.alto && d < 0.02) p.alto = false;
      }
      while (subidas.length && t - subidas[0] > 3000) subidas.shift();
      return subidas.length >= 3;
    };
  };

  // O que se pede em cada jogo: [frase, desenho em assets/poses, função que cria a verificação]
  const BRACO = ['levanta um braço', 'MaoEsquerdaLevantada', () => umNoAr], LADO = ['estica um braço para o lado', 'maoEsquerda', () => ladoOuCima], DOIS = ['levanta os dois braços', '2maosnoar', () => doisNoAr];
  const PEDIDOS = {
    rua: ({ sentado }) => (sentado ? BRACO : ['levanta um joelho', 'pernaEsquerda', () => (a) => a.pernaEsqNoAr || a.pernaDirNoAr]),
    muro: () => DOIS, ritmo: () => BRACO, chuva: () => ['levanta uma mão', 'MaoEsquerdaLevantada', () => umNoAr],
    voo: () => ['abre os braços, como um avião', 'posicaoT', () => (a) => a.esqLado && a.dirLado],
    baliza: () => LADO, maestro: () => LADO, mansao: () => LADO,
    salada: () => ['levanta um braço e baixa-o depressa', 'MaoDireitaLevantada', golpe],
    museu: ({ sentado }) => [sentado ? 'abana os braços, como a correr' : 'corre no lugar', sentado ? 'maoDireita' : 'pernaEsquerda', mexer],
    lua: () => ['atira os dois braços ao ar', '2maosnoar', () => doisNoAr],
    canoa: () => ['uma mão em cima, a outra em baixo', 'MaoDireitaLevantada', () => (a) => (a.esqNoAr && a.dirBaixo) || (a.dirNoAr && a.esqBaixo)],
    vidros: () => ['levanta uma mão até ao vidro', 'MaoEsquerdaLevantada', () => umNoAr],
  };

  const semNome = new Set(); // o que já treinou quem não disse o nome
  const chave = (jogo, sentado) => (sentado && ['rua', 'museu'].includes(jogo) ? `${jogo}-sentado` : jogo);
  const feitos = () => { const f = SOR.pessoas.ficha; return f ? new Set(f.treinos || []) : semNome; };
  document.addEventListener('sor-pessoa', () => semNome.clear());

  return {
    para(jogo, { sentado = false } = {}) {
      const pedido = PEDIDOS[jogo], id = chave(jogo, sentado);
      if (!pedido || !SOR.config.TREINO.LIGADO || feitos().has(id)) return null;
      const [frase, desenho, criar] = pedido({ sentado }), verificar = criar();
      return {
        texto: `Experimenta: ${frase}!`,
        imagem: `assets/poses/${desenho}.png`,
        desde: null,
        ver: (analise, pose, t) => !!analise && !!pose && !!verificar(analise, pose, t),
        acabar(conseguiu) {
          const lista = feitos().add(id);
          SOR.pessoas.guardar({ treinos: [...lista] });
          document.dispatchEvent(new CustomEvent('sor-treino', { detail: { jogo, conseguiu } }));
        },
      };
    },
  };
})();
