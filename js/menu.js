/*
 * menu.js — Ecrãs do menu e cursores das mãos.
 *
 * Interação alternativa ao rato: cada pulso do jogador controla um cursor no ecrã
 * (em espelho, como na v1). Manter um cursor em cima de um botão durante
 * MENU.TEMPO_HOVER_MS (2 s) é o mesmo que clicar nele. O rato continua a funcionar.
 *
 * Feedback enquanto se espera: o anel do cursor e uma barra dentro do botão enchem.
 * Depois de um "clique" com a mão, essa mão só volta a contar quando sair do botão
 * (assim não se ativam dois botões seguidos sem querer, quando o ecrã muda).
 *
 * Uso:
 *   SOR.menu.mostrar('ecra-mapa')        // mostra um ecrã (esconde os outros)
 *   SOR.menu.mostrar(null)               // esconde todos (durante o jogo)
 *   SOR.menu.aoMudar = (id) => { ... }   // avisado sempre que o ecrã muda
 */
(function () {
  const cfg = () => SOR.config.MENU;
  const ecras = () => document.querySelectorAll('.ecra');
  // Ecrãs que tapam o jogo (o HUD do jogo fica escondido enquanto estão abertos)
  const ECRAS_SEM_HUD = ['ecra-inicio', 'ecra-escolha', 'ecra-mapa', 'ecra-dificuldade', 'ecra-modo', 'ecra-instrucoes'];

  let ecraAtual = null;

  function mostrar(id) {
    for (const e of ecras()) e.classList.toggle('escondido', e.id !== id);
    ecraAtual = id;
    document.body.classList.toggle('menu-aberto', ECRAS_SEM_HUD.includes(id));
    for (const m of maos) m.reiniciar();
    if (SOR.menu.aoMudar) SOR.menu.aoMudar(id);
    // Para quem só quer saber que o ecrã mudou (ex.: a voz, em narrador.js)
    document.dispatchEvent(new CustomEvent('sor-ecra', { detail: { id } }));
  }

  /* ---------------- Uma mão = um cursor ---------------- */
  class Mao {
    constructor(elemento, keypoint) {
      this.el = elemento;
      this.keypoint = keypoint; // 'left_wrist' ou 'right_wrist'
      this.x = null;            // posição no ecrã (px), já suavizada
      this.y = null;
      this.alvo = null;         // botão por baixo do cursor
      this.desde = 0;           // quando entrou nesse botão (ms)
      this.bloqueado = null;    // botão já ativado: ignorar até a mão sair dele
    }

    reiniciar() {
      if (this.alvo) this.alvo.style.removeProperty('--progresso');
      this.alvo = null;
      this.bloqueado = null;
      this.el.style.setProperty('--progresso', 0);
    }

    esconder() {
      this.el.classList.remove('visivel');
      this.x = this.y = null;
      this.reiniciar();
    }

    /** Recebe a pose, mexe o cursor e devolve o progresso (0..1) do botão em que está. */
    atualizar(pose, largura, altura, t, dtMs) {
      const p = pose && pose[this.keypoint];
      // Sem cursores nos ecrãs marcados com data-sem-cursor (ex.: escolha inicial)
      const semCursor = !ecraAtual || SOR.menu.maosDesligadas ||
        document.getElementById(ecraAtual).hasAttribute('data-sem-cursor');
      if (semCursor || !p || p.confidence < cfg().CONFIANCA_PULSO) { this.esconder(); return; }

      // Imagem → ecrã: espelhar (x), centrar na zona das mãos e ampliar
      const C = cfg();
      const u = 0.5 + ((1 - p.x / largura) - (1 - C.CENTRO.x)) * C.ZOOM;
      const v = 0.5 + (p.y / altura - C.CENTRO.y) * C.ZOOM;
      const alvoX = SOR.utils.limitar(u, 0, 1) * innerWidth;
      const alvoY = SOR.utils.limitar(v, 0, 1) * innerHeight;
      if (this.x === null) { this.x = alvoX; this.y = alvoY; }
      const k = SOR.utils.fatorSuavizacao(dtMs, C.SUAVIZACAO_CURSOR_MS);
      this.x += (alvoX - this.x) * k;
      this.y += (alvoY - this.y) * k;
      this.el.style.transform = `translate(${this.x}px, ${this.y}px)`;
      this.el.classList.add('visivel');

      // Que botão está por baixo? (os cursores têm pointer-events: none)
      const debaixo = document.elementFromPoint(this.x, this.y);
      const botao = debaixo && debaixo.closest('.ecra:not(.escondido) button:not(:disabled)');

      if (botao !== this.alvo) {
        if (this.alvo) this.alvo.style.removeProperty('--progresso');
        this.alvo = botao;
        this.desde = t;
        if (botao !== this.bloqueado) this.bloqueado = null;
      }
      if (!botao || botao === this.bloqueado) { this.el.style.setProperty('--progresso', 0); return; }

      const progresso = Math.min(1, (t - this.desde) / C.TEMPO_HOVER_MS);
      this.el.style.setProperty('--progresso', progresso);
      botao.style.setProperty('--progresso', progresso);
      if (progresso >= 1) {
        this.bloqueado = botao;
        botao.style.removeProperty('--progresso');
        botao.click(); // o mesmo caminho que o rato
      }
    }
  }

  /* A fonte arcade da v1 desenha Á É Í Ó Ú como minúsculas. Troca-as por
     <span class="acento">A</span> (letra sem acento + acento desenhado em CSS). */
  function corrigirAcentos(raiz) {
    // Guarda o texto original (com acentos): é o que se envia para o telemóvel
    if (!raiz.dataset.texto) raiz.dataset.texto = raiz.textContent.replace(/\s+/g, ' ').trim();
    const SEM = { 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U' };
    const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    const nos = [];
    while (andar.nextNode()) if (/[ÁÉÍÓÚ]/.test(andar.currentNode.nodeValue)) nos.push(andar.currentNode);
    for (const no of nos) {
      const frag = document.createDocumentFragment();
      for (const parte of no.nodeValue.split(/([ÁÉÍÓÚ])/)) {
        if (!SEM[parte]) { frag.appendChild(document.createTextNode(parte)); continue; }
        const span = document.createElement('span');
        span.className = 'acento';
        span.textContent = SEM[parte];
        frag.appendChild(span);
      }
      no.replaceWith(frag);
    }
  }
  // Só nos títulos e botões com a fonte arcade (o texto das instruções usa outra fonte)
  document.querySelectorAll('.estilo-v1 .titulo-v1, .botao-v1').forEach(corrigirAcentos);

  const maos = [
    new Mao(document.getElementById('cursor-esq'), 'left_wrist'),
    new Mao(document.getElementById('cursor-dir'), 'right_wrist'),
  ];

  let ultimoT = null;
  document.addEventListener('sor-pose', (e) => {
    const { pose, t, largura, altura } = e.detail;
    const dt = ultimoT === null ? 33 : Math.min(200, t - ultimoT);
    ultimoT = t;
    for (const m of maos) m.atualizar(pose, largura, altura, t, dt);
  });

  SOR.menu = {
    mostrar,
    get atual() { return ecraAtual; },
    aoMudar: null,
    maosDesligadas: false, // true no modo comando (os menus usam-se no telemóvel)
  };
})();
