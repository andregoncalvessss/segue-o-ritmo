/*
 * registo.js — Registo da sessão, para os testes com utilizadores.
 *
 * Durante um teste, quem observa quer saber quanto tempo a pessoa levou a escolher o
 * modo, a chegar a uma paragem, a preparar-se diante da câmara, quantas vezes saiu
 * da câmara, como acabou cada jogo… Este módulo anota tudo isso com a hora, a partir
 * dos eventos que o jogo já emite, e descarrega um ficheiro CSV com Shift+L
 * (abre no Excel/Google Sheets: colunas separadas por ";").
 *
 * Não grava imagens nem vídeo, e nada sai do computador: o ficheiro só é criado
 * quando se carrega em Shift+L. Ao fechar a página, o registo perde-se.
 *
 * Colunas: segundos desde que a página abriu; hora; tipo; detalhe.
 */
SOR.registo = (function () {
  const t0 = performance.now();
  const linhas = [];
  const movimentos = {};   // jogo → n.º de movimentos (somados, para o registo não crescer demais)
  const estadoJogo = {};   // jogo → último estado (só se anotam as mudanças)
  const inicioJogo = {};   // jogo → performance.now() quando começou a jogar

  function anotar(tipo, detalhe = '') {
    linhas.push({
      t: ((performance.now() - t0) / 1000).toFixed(1),
      hora: new Date().toLocaleTimeString('pt-PT'),
      tipo,
      detalhe: String(detalhe).replace(/[;\n]/g, ','),
    });
  }

  const duracao = (jogo) => (inicioJogo[jogo] ? `${((performance.now() - inicioJogo[jogo]) / 1000).toFixed(0)} s` : '?');

  anotar('sessão', 'página aberta' + (location.search ? ' ' + location.search : ''));

  document.addEventListener('sor-ecra', (e) => anotar('ecrã', e.detail.id || '(jogo)'));

  document.addEventListener('sor-mundo', (e) => {
    const m = e.detail;
    if (m.tipo === 'entrar') anotar('mapa', 'entrou em ' + m.zona.id);
    else if (m.tipo === 'zona' && m.zona) anotar('mapa', 'chegou a ' + m.zona.id);
  });

  document.addEventListener('sor-hud', (e) => {
    const h = e.detail;
    const jogo = h.jogo === 'estrada' ? 'rua' : h.jogo;
    if (estadoJogo[jogo] === h.estado) return;
    estadoJogo[jogo] = h.estado;
    if (['inativo', 'montra'].includes(h.estado)) {
      // Saiu a meio: sem isto, a partida seguinte deste jogo somava também o tempo desta
      if (inicioJogo[jogo]) anotar('jogo', `${jogo}: saiu a meio (${duracao(jogo)}; ${movimentos[jogo] || 0} movimentos)`);
      inicioJogo[jogo] = null;
      movimentos[jogo] = 0;
      return;
    }
    let detalhe = `${jogo}: ${h.estado}`;
    if (h.estado === 'pausa-auto') detalhe += ` (${h.mensagem})`; // saiu da imagem ou a câmara falhou
    if (SOR.utils.aJogar(h.estado) && !inicioJogo[jogo]) inicioJogo[jogo] = performance.now();
    if (h.estado === 'fim') {
      detalhe += ` (${duracao(jogo)}; ${movimentos[jogo] || 0} movimentos) ${h.mensagem || ''} ${h.submensagem || ''}`;
      inicioJogo[jogo] = null;
      movimentos[jogo] = 0;
    }
    anotar('jogo', detalhe.replace(/\s+/g, ' ').trim());
  });

  document.addEventListener('sor-movimento', (e) => {
    const j = e.detail && e.detail.jogo;
    movimentos[j] = (movimentos[j] || 0) + 1;
  });

  document.addEventListener('sor-calibracao', (e) => {
    const c = e.detail;
    anotar('preparação', c.fase === 'inicio' ? `${c.jogo} (${c.modo})`
      : `${c.jogo}: ${c.fase} em ${(c.ms / 1000).toFixed(1)} s` + (c.problemas ? ` — avisos: ${c.problemas}` : ''));
  });

  // Erros do programa: ajudam a perceber o que falhou num teste
  document.addEventListener('sor-erro', (e) => anotar('erro', e.detail.texto));
  window.addEventListener('error', (e) => { if (e.message) anotar('erro', e.message); });

  document.addEventListener('sor-jogador', () => anotar('câmara', 'outra pessoa pôs-se à frente e passou a jogar'));
  document.addEventListener('sor-moedas', (e) => { if (e.detail.mais < 0) anotar('loja', `gastou ${-e.detail.mais} moedas (ficou com ${e.detail.total})`); });
  document.addEventListener('sor-amplitude', (e) => { const { left, right, ativa } = e.detail; anotar('opção', left === undefined ? 'braços: sem adaptação' : `braços: esquerdo até ${left.toFixed(0)}°, direito até ${right.toFixed(0)}° (${ativa ? 'adaptado' : 'não foi preciso'})`); });
  document.addEventListener('sor-sessao', (e) => { const { fase, partes, feitas } = e.detail; anotar('sessão guiada', fase === 'inicio' ? `início: ${partes.join(' + ')}` : `${fase} (${feitas} de ${partes.length} partes)`); });
  document.addEventListener('sor-pessoa', (e) => anotar('opção', e.detail.nome ? 'mudou de pessoa' : 'sem nome')); // (o nome não vai para o registo)
  document.addEventListener('sor-esforco', (e) => anotar('sessão guiada', `como se sente: ${['', 'bem', 'cansado', 'muito cansado'][e.detail.n]}`));
  document.addEventListener('sor-foto', (e) => anotar('espelho', `fotografia ${e.detail.fase}`)); // (só que houve uma; a imagem nunca é registada)
  document.addEventListener('sor-plateia', (e) => anotar('plateia', `${e.detail.fase === 'rubro' ? 'ao rubro' : e.detail.fase}${e.detail.que ? `: ${e.detail.que}` : ''} (${e.detail.quantos} a ver)`)); // (sem nomes)
  document.addEventListener('sor-treino', (e) => anotar('preparação', `${e.detail.jogo}: experimentou o movimento (${e.detail.conseguiu ? 'conseguiu' : 'não conseguiu a tempo'})`));
  document.addEventListener('sor-so-bracos', () => anotar('preparação', 'sem espaço para ver as pernas: passou a jogar só com os braços'));
  document.addEventListener('sor-comando-ligado', () => anotar('telemóvel', 'ligado'));
  document.addEventListener('sor-comando-desligado', () => anotar('telemóvel', 'desligado'));
  document.addEventListener('sor-comando', (e) => { if (e.detail.tipo === 'inclinar') anotar('telemóvel', 'inclinar ' + (e.detail.ativo ? 'ligado' : 'desligado')); });
  document.addEventListener('sor-som-mudou', (e) => anotar('opção', 'som ' + (e.detail.ligado ? 'ligado' : 'desligado')));
  document.addEventListener('sor-voz-mudou', (e) => anotar('opção', 'voz ' + (e.detail.ligada ? 'ligada' : 'desligada')));
  document.addEventListener('sor-pedir-pausa', (e) => { if (SOR.menu.atual === null) anotar('jogo', (e.detail && e.detail.porque) || 'pausa automática longa (abriu o menu)'); });

  /** Cria e descarrega o CSV. */
  function descarregar() {
    anotar('sessão', 'registo descarregado');
    const cab = 'segundos;hora;tipo;detalhe';
    const corpo = linhas.map((l) => `${l.t};${l.hora};${l.tipo};${l.detalhe}`).join('\r\n');
    // BOM no início: o Excel abre os acentos corretamente
    const blob = new Blob(['\ufeff' + cab + '\r\n' + corpo + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const agora = new Date();
    const z = (n) => String(n).padStart(2, '0');
    const nome = `segue-o-ritmo-registo-${agora.getFullYear()}${z(agora.getMonth() + 1)}${z(agora.getDate())}-${z(agora.getHours())}${z(agora.getMinutes())}.csv`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo: 'aviso', texto: 'REGISTO GUARDADO' } }));
  }

  document.addEventListener('keydown', (e) => {
    if ((e.key === 'L' || e.key === 'l') && e.shiftKey && !e.repeat) descarregar();
  });

  return { anotar, descarregar, get linhas() { return linhas.slice(); } };
})();
