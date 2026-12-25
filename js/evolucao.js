/*
 * evolucao.js — A evolução ao longo das semanas: contas e gráficos feitos a partir do exercício de cada dia,
 * que o progresso.js guarda neste browser. Usado em dois sítios:
 *   - no jogo, o ecrã 'ecra-evolucao' (Garagem → A MINHA EVOLUÇÃO): as últimas semanas em letras grandes;
 *   - em evolucao.html, uma folha para imprimir e mostrar à família ou ao fisioterapeuta.
 *
 * Porquê: um dia sozinho não diz nada. Ver as semanas lado a lado motiva quem joga e dá a quem acompanha uma
 * coisa concreta para conversar: quantos dias se mexeu, quanto tempo e até onde levanta cada braço.
 *
 * Os braços: o progresso.js guarda, em cada dia, o ponto mais alto a que cada mão chegou durante os jogos, em graus
 * (0 = braço caído, 90 = à altura do ombro, 180 = na vertical). É uma câmara comum a ver em duas dimensões: serve
 * para acompanhar a tendência, não é uma medida clínica.
 *
 *   SOR.evolucao.pessoas()           { lista, atual }: cada pessoa tem os seus dados
 *   SOR.evolucao.ler(nome)           { 'AAAA-MM-DD': { ms, movimentos, sessoes?, bracos?: [esq, dir], esforco?: 1 a 3 } }
 *   SOR.evolucao.semanas(dados, n)   as últimas n semanas (de segunda a domingo), a mais antiga primeiro
 *   SOR.evolucao.frase(semanas)      o resumo em palavras
 *   SOR.evolucao.barras(caixa, semanas, op), .linhas(caixa, semanas)   os gráficos (SVG)
 */
window.SOR = window.SOR || {};
SOR.evolucao = (function () {
  const CHAVE = 'segueoritmo2-progresso', NS = 'http://www.w3.org/2000/svg';
  const z = (n) => String(n).padStart(2, '0');
  const chave = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const curta = (d) => `${d.getDate()}/${d.getMonth() + 1}`;
  const minutos = (ms) => Math.round(ms / 60000);
  const plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;

  const abrirCaixa = (k, vazio) => { try { return JSON.parse(localStorage.getItem(k)) || vazio; } catch (e) { return vazio; } };
  /** Quem joga neste computador (pessoas.js) e quem está escolhido: { lista: [nomes], atual }. */
  function pessoas() { const { lista = [], atual = '' } = abrirCaixa('segueoritmo2-pessoas', {}); return { lista: lista.map((p) => p.nome), atual }; }
  const ler = (nome = pessoas().atual) => abrirCaixa(nome ? `${CHAVE}:${nome}` : CHAVE, {});

  function semanas(dados, n, hoje = new Date()) {
    const segunda = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - ((hoje.getDay() + 6) % 7));
    return Array.from({ length: n }, (_, i) => {
      const inicio = new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() - 7 * (n - 1 - i));
      const s = { inicio, rotulo: curta(inicio), atual: i === n - 1, dias: [], ativos: 0, ms: 0, movimentos: 0, sessoes: 0, bracos: [null, null], esforcos: [] };
      for (let k = 0; k < 7; k++) {
        const data = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + k), d = dados[chave(data)] || { ms: 0, movimentos: 0 };
        s.dias.push({ data, ms: d.ms, futuro: data > hoje });
        if (d.ms >= 60000) s.ativos++; // (menos de um minuto foi só espreitar)
        s.ms += d.ms; s.movimentos += d.movimentos; s.sessoes += d.sessoes || 0;
        if (d.esforco) s.esforcos.push(d.esforco);
        if (d.bracos) d.bracos.forEach((g, l) => { if (g !== null) s.bracos[l] = Math.max(s.bracos[l] || 0, g); });
      }
      return s;
    });
  }

  /** Como se sentiu no fim das sessões dessa semana, em média (1 bem … 3 muito cansado). */
  const ESFORCO = ['—', 'bem', 'cansado', 'muito cansado'];
  const esforco = (s) => ESFORCO[s.esforcos.length ? Math.round(s.esforcos.reduce((a, b) => a + b, 0) / s.esforcos.length) : 0];

  /** Esta semana em palavras, comparada com a anterior. */
  function frase(lista) {
    const [antes, agora] = lista.slice(-2), min = minutos(agora.ms), dif = min - minutos(antes.ms);
    if (!lista.some((s) => s.ms)) return 'Ainda não há exercício guardado. Joga um jogo com o corpo e volta cá!';
    if (!min) return antes.ms ? `Na semana passada foram ${plural(minutos(antes.ms), 'minuto', 'minutos')}. Esta ainda não começou: vamos a isso?` : 'Esta semana ainda não começou. Vamos a isso?';
    return `Esta semana já jogaste em ${plural(agora.ativos, 'dia', 'dias')}, ${plural(min, 'minuto', 'minutos')} no total. ${!antes.ms ? '' : dif > 0 ? `Já são mais ${dif} do que na semana passada!` : dif === 0 ? 'Tantos como na semana passada.' : `Na semana passada foram ${minutos(antes.ms)}.`}`.trim();
  }

  /* ---------------- Gráficos ---------------- */
  function no(pai, nome, atributos, texto) {
    const e = document.createElementNS(NS, nome);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    if (texto !== undefined) e.textContent = texto;
    pai.appendChild(e);
    return e;
  }
  function tela(caixa, L, A, rotulo) {
    caixa.replaceChildren();
    return no(caixa, 'svg', { viewBox: `0 0 ${L} ${A}`, role: 'img', 'aria-label': rotulo, class: 'grafico' });
  }
  /** Um teto redondo para o eixo: 7 → 10, 34 → 40, 130 → 150. */
  const teto = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((t) => t >= v); };
  /** Os rótulos das semanas que cabem: todos ou, com muitas, um sim outro não (a última aparece sempre). */
  const cabe = (i, n) => (n - 1 - i) % Math.ceil(n / 13) === 0;

  /** Minutos por semana: uma barra por semana, com o valor por cima. */
  function barras(caixa, lista, { L = 640, A = 230, letra = 14 } = {}) {
    const g = tela(caixa, L, A, `Minutos de exercício por semana: ${lista.map((s) => `${s.rotulo}, ${minutos(s.ms)}`).join('; ')}`);
    const cimo = letra * 1.8, base = A - letra * 1.9, max = teto(Math.max(10, ...lista.map((s) => minutos(s.ms)))), passo = L / lista.length, largo = Math.min(56, passo * 0.68);
    no(g, 'line', { x1: 0, x2: L, y1: base + 0.5, y2: base + 0.5, class: 'eixo' });
    lista.forEach((s, i) => {
      const v = minutos(s.ms), h = (v / max) * (base - cimo), x = passo * (i + 0.5), r = Math.min(4, h);
      const barra = no(g, 'g', { class: s.atual ? 'semana atual' : 'semana' });
      no(barra, 'title', {}, `Semana de ${s.rotulo}: ${plural(v, 'minuto', 'minutos')}, ${plural(s.ativos, 'dia', 'dias')}`);
      no(barra, 'rect', { x: x - passo / 2, y: 0, width: passo, height: A, fill: 'transparent' }); // (alvo grande para o rato)
      if (h > 0) no(barra, 'path', { class: 'barra', d: `M${x - largo / 2} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${largo - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` });
      if (v && (lista.length <= 13 || s.atual || cabe(i, lista.length))) no(barra, 'text', { x, y: base - h - letra * 0.45, class: 'valor', 'font-size': letra }, v);
      if (cabe(i, lista.length)) no(barra, 'text', { x, y: A - letra * 0.5, class: 'rotulo', 'font-size': letra }, s.rotulo);
    });
  }

  /** Até onde se levanta cada braço: duas linhas, com o nome e o valor na ponta. */
  function linhas(caixa, lista, { L = 640, A = 240, letra = 14 } = {}) {
    const NOMES = ['Esquerdo', 'Direito'], g = tela(caixa, L, A, `Ponto mais alto de cada braço por semana, em graus: ${lista.map((s) => `${s.rotulo}, esquerdo ${s.bracos[0] === null ? 'sem dados' : Math.round(s.bracos[0])}, direito ${s.bracos[1] === null ? 'sem dados' : Math.round(s.bracos[1])}`).join('; ')}`);
    const esq = letra * 8.8, dir = L - letra * 9.8, cimo = letra * 0.9, base = A - letra * 1.9, Y = (v) => base - (v / 180) * (base - cimo), passo = (dir - esq) / Math.max(1, lista.length - 1);
    for (const [v, nome] of [[0, 'Em baixo'], [90, 'Ombro'], [180, 'Na vertical']]) {
      no(g, 'line', { x1: esq, x2: dir, y1: Y(v), y2: Y(v), class: v ? 'grelha' : 'eixo' });
      no(g, 'text', { x: esq - 10, y: Y(v) + letra * 0.35, class: 'rotulo fim', 'font-size': letra }, `${nome} ${v}°`);
    }
    lista.forEach((s, i) => { if (cabe(i, lista.length)) no(g, 'text', { x: esq + passo * i, y: A - letra * 0.5, class: 'rotulo', 'font-size': letra }, s.rotulo); });
    const pontas = NOMES.map((nome, l) => {
      const pontos = lista.map((s, i) => (s.bracos[l] === null ? null : [esq + passo * i, Y(s.bracos[l]), s])).filter(Boolean);
      if (!pontos.length) return null;
      no(g, 'path', { class: `linha braco${l}`, d: pontos.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') });
      for (const [x, y, s] of pontos) no(no(g, 'circle', { cx: x, cy: y, r: 4.5, class: `ponto braco${l}` }), 'title', {}, `Semana de ${s.rotulo}: braço ${nome.toLowerCase()} até ${Math.round(s.bracos[l])}°`);
      const [x, y, s] = pontos.at(-1);
      return { l, nome, x, y, v: Math.round(s.bracos[l]) };
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    if (pontas.length === 2 && pontas[1].y - pontas[0].y < letra * 1.25) { const meio = (pontas[0].y + pontas[1].y) / 2; pontas[0].y = meio - letra * 0.63; pontas[1].y = meio + letra * 0.63; }
    for (const { l, nome, y, v } of pontas) { // (o nome a preto; a cor vai no traço ao lado)
      no(g, 'line', { x1: dir + 10, x2: dir + 22, y1: y, y2: y, class: `linha braco${l}` });
      no(g, 'text', { x: dir + 27, y: y + letra * 0.35, class: 'ponta', 'font-size': letra }, `${nome} ${v}°`);
    }
    return pontas.length > 0;
  }

  /* ---------------- O ecrã no jogo ---------------- */
  function abrir() {
    const $ = (id) => document.getElementById(id), lista = semanas(ler(), 8), agora = lista.at(-1), [e, d] = agora.bracos;
    $('evolucao-frase').textContent = frase(lista);
    $('evolucao-numeros').replaceChildren(...[[agora.ativos, agora.ativos === 1 ? 'dia' : 'dias'], [minutos(agora.ms), 'minutos'], [agora.movimentos, 'movimentos'], [e === null && d === null ? '—' : `${Math.round(Math.max(e || 0, d || 0))}°`, 'braço mais alto']].map(([v, nome]) => {
      const caixa = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
      b.textContent = v; s.textContent = nome;
      caixa.append(b, s);
      return caixa;
    }));
    barras($('evolucao-grafico'), lista, { L: 560, A: 210, letra: 20 });
  }

  return { ler, pessoas, semanas, frase, esforco, barras, linhas, minutos, plural, chave, abrir };
})();
