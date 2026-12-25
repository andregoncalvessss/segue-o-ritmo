/*
 * amplitude.js — ADAPTAR AOS MEUS BRAÇOS: o jogo mede até onde a pessoa consegue levantar cada braço e
 * passa a contar esse sítio como "braço no ar".
 *
 * Porquê: muitos seniores não chegam com a mão acima da cabeça (ombros presos, uma operação, dores). Sem
 * isto, as poses com os braços no ar nunca lhes contavam e ficavam a perder em quase todos os jogos.
 * É o desenho universal levado ao corpo: em vez de baixar as regras para todos, adapta-se o movimento de cada um.
 *
 * Como se mede: no ecrã 'ecra-amplitude' levantam-se os dois braços até onde se conseguir, SEM FORÇAR. Fica
 * o ponto mais alto de cada um, em graus (−90 = caído, 0 = à altura do ombro, 90 = na vertical).
 * O que muda: em cada imagem da câmara, o ângulo do braço é esticado em proporção, de modo a que o máximo da
 * pessoa passe a ser CHEIO. O caminho todo cresce por igual: quem só chega aos 10° faz "braço para o lado"
 * um pouco abaixo do ombro. O boneco mostra o braço já esticado; a miniatura da câmara mostra o verdadeiro.
 *
 * Todos os jogos e os menus recebem a pose já adaptada (detetor-pose.js, publicar), por isso nenhum precisa
 * de saber disto. Não se usa com o telemóvel. Dura até se fechar a página, porque o jogador seguinte pode ser outro;
 * se a pessoa disser quem é (pessoas.js), fica guardado para a próxima vez.
 *
 *   SOR.amplitude.aplicar(pose)   a pose com os braços adaptados (a mesma, se não for preciso)
 *   SOR.amplitude.abrir()         começa a medir (ao entrar no ecrã)
 *   SOR.amplitude.tirar()         volta ao normal
 *   SOR.amplitude.ativa           há algum braço a ser ajudado?
 *   SOR.amplitude.angulo(ombro, pulso, lado)   em graus; lado = 1 o esquerdo, −1 o direito
 */
SOR.amplitude = (function () {
  const $ = (id) => document.getElementById(id);
  const cfg = SOR.config.AMPLITUDE;
  const LADOS = [['left', 1], ['right', -1]];
  const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));
  let maximos = { left: null, right: null }; // graus; null = não precisa de ajuda
  let medida = null;                         // a medir: { left, right, subiu, inicio }

  /** Ângulo do braço em graus: −90 caído, 0 para o lado, 90 para cima (passa dos 90 se cruzar a cabeça). */
  const angulo = (o, p, s) => Math.atan2(o.y - p.y, s * (p.x - o.x)) * 180 / Math.PI;
  const ve = (k) => !!k && k.confidence >= SOR.config.CONFIANCA_MIN;

  /** Roda um ponto do braço à volta do ombro, do ângulo que tem para o que passa a contar. */
  function esticar(o, p, s, maximo) {
    const a = angulo(o, p, s);
    if (a > 135 || a < -135) return p; // (braço caído um pouco para dentro do corpo)
    const novo = Math.min(cfg.CHEIO + 5, -90 + (a + 90) * ((cfg.CHEIO + 90) / (maximo + 90))) * Math.PI / 180, r = Math.hypot(p.x - o.x, p.y - o.y);
    return { ...p, x: o.x + s * Math.cos(novo) * r, y: o.y - Math.sin(novo) * r };
  }

  function aplicar(pose) {
    if (!pose || (maximos.left === null && maximos.right === null) || medida) return pose;
    const nova = { ...pose };
    for (const [lado, s] of LADOS) {
      const o = pose[`${lado}_shoulder`];
      if (maximos[lado] === null || !ve(o)) continue;
      for (const ponto of [`${lado}_elbow`, `${lado}_wrist`]) if (pose[ponto]) nova[ponto] = esticar(o, pose[ponto], s, maximos[lado]);
    }
    if (pose.keypoints) nova.keypoints = pose.keypoints.map((k) => (k.name && nova[k.name] ? { ...k, x: nova[k.name].x, y: nova[k.name].y } : k));
    return nova;
  }

  /* ---------------- Medir ---------------- */
  const dizer = (texto, chave) => emitir('sor-voz', { texto, chave: `amplitude-${chave}`, repetirMs: 0, prioridade: 2 });

  function abrir() {
    medida = { left: -90, right: -90, subiu: performance.now(), visto: { left: [], right: [] } };
    $('ecra-amplitude').dataset.semCursor = ''; // (as mãos no ar não podem carregar em botões)
    $('ecra-amplitude').classList.remove('medido');
    $('amplitude-frase').textContent = 'Levanta os dois braços até onde conseguires, sem forçar';
    pintar();
  }

  document.addEventListener('sor-pose', (e) => {
    if (!medida || SOR.menu.atual !== 'ecra-amplitude') return;
    const { crua, t } = e.detail;
    if (!crua) return;
    for (const [lado, s] of LADOS) {
      const o = crua[`${lado}_shoulder`], p = crua[`${lado}_wrist`];
      if (!ve(o) || !p || p.confidence < cfg.CONFIANCA) continue;
      const a = angulo(o, p, s), l = medida.visto[lado];
      l.push(a < -135 ? -90 : Math.min(a, 90)); // cruzar a cabeça também é chegar lá acima
      if (l.length > 5) l.shift();
      const certo = [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)]; // a mediana: uma leitura errada da câmara não conta
      if (l.length === 5 && certo > medida[lado] + 1.5) { medida[lado] = certo; medida.subiu = t; }
    }
    pintar();
    if (Math.max(medida.left, medida.right) > cfg.LEVANTOU && t - medida.subiu > cfg.PARADO_MS) acabar();
  });

  function acabar() {
    const { left, right } = medida;
    medida = null;
    for (const [lado] of LADOS) {
      const m = { left, right }[lado];
      maximos[lado] = m >= cfg.CHEGA || m < cfg.LEVANTOU ? null : Math.max(cfg.MINIMO, m); // (um braço que não se levanta não se pode adivinhar)
    }
    SOR.pessoas.guardar({ bracos: api.ativa ? { ...maximos } : null });
    delete $('ecra-amplitude').dataset.semCursor;
    $('ecra-amplitude').classList.add('medido');
    const parado = Math.min(left, right) < cfg.LEVANTOU; // só levantou um
    const texto = parado ? `Só vi o braço ${left < right ? 'direito' : 'esquerdo'} levantar-\u2060se. Se foi engano, faz outra vez` : maximos.left === null && maximos.right === null ? 'Chegas bem lá acima: não é preciso mudar nada' : 'Pronto! O jogo adaptou-\u2060se aos teus braços';
    $('amplitude-frase').textContent = texto;
    dizer(`${texto}.`, 'pronto');
    emitir('sor-som', { nome: 'perfeito' });
    emitir('sor-amplitude', { left, right, ativa: api.ativa });
  }

  /** As duas barras enchem-se até ao ponto mais alto de cada braço. */
  function pintar() {
    for (const [lado] of LADOS) $(`amplitude-${lado}`).style.setProperty('--feito', Math.max(0, Math.min(1, ((medida ? medida[lado] : 0) + 90) / 180)));
  }

  const api = {
    aplicar, abrir, angulo,
    /** Ao sair do ecrã a meio, fica como estava. */
    fechar() { medida = null; },
    tirar() { maximos = { left: null, right: null }; SOR.pessoas.guardar({ bracos: null }); emitir('sor-amplitude', { ativa: false }); },
    get ativa() { return maximos.left !== null || maximos.right !== null; },
    get maximos() { return { ...maximos }; },
  };
  // Quem já disse quem é não tem de medir os braços outra vez (pessoas.js)
  function repor() { maximos = { left: null, right: null, ...((SOR.pessoas.ficha || {}).bracos) }; emitir('sor-amplitude', { ativa: api.ativa }); }
  document.addEventListener('sor-pessoa', repor);
  if (SOR.pessoas.atual) repor();
  return api;
})();
