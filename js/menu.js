/*
 * menu.js — Ecrãs do menu e cursores das mãos.
 *
 * Interação alternativa ao rato: cada pulso do jogador controla um cursor no ecrã
 * (em espelho, como na v1). Manter um cursor em cima de um botão durante
 * MENU.TEMPO_HOVER_MS (2 s) é o mesmo que clicar nele. O rato continua a funcionar.
 *
 * Feedback enquanto se espera: o anel do cursor e uma barra dentro do botão enchem.
 * Uma mão que treme também escolhe: o botão "agarra" o cursor (só o larga a MENU.FOLGA px da borda) e, se a câmara
 * deixar de ver o pulso por instantes (até MENU.FALHA_MS), o cursor espera por ele em vez de recomeçar a contar.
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
  const ECRAS_SEM_HUD = ['ecra-inicio', 'ecra-escolha', 'ecra-personagem', 'ecra-carro', 'ecra-mapa', 'ecra-garagem', 'ecra-loja', 'ecra-dificuldade', 'ecra-modo', 'ecra-instrucoes', 'ecra-movimentos', 'ecra-ranking', 'ecra-jogos', 'ecra-simples', 'ecra-amplitude', 'ecra-evolucao', 'ecra-espelho', 'ecra-esforco', 'ecra-pessoas', 'ecra-plateia'];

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

  /* ---------------- O corpo que segura os cursores ----------------
   * Meio dos ombros e tamanho do tronco (px da imagem), suavizados para o cursor não tremer com eles. */
  let corpo = null;
  function medirCorpo(pose, largura, altura, dtMs) {
    const ve = (nome) => !!pose && !!pose[nome] && pose[nome].confidence >= cfg().CONFIANCA_PULSO;
    // Sem ombros à vista: as medidas de alguém a uns dois metros, ao centro
    const novo = { x: largura / 2, y: altura / 3, tronco: altura * 0.29 };
    if (ve('left_shoulder') && ve('right_shoulder')) {
      const e = pose.left_shoulder, d = pose.right_shoulder;
      novo.x = (e.x + d.x) / 2;
      novo.y = (e.y + d.y) / 2;
      novo.tronco = ve('left_hip') && ve('right_hip') ? (pose.left_hip.y + pose.right_hip.y) / 2 - novo.y : Math.abs(e.x - d.x) * 1.4;
      novo.tronco = Math.max(novo.tronco, altura * 0.08);
    }
    const k = SOR.utils.fatorSuavizacao(dtMs, 250);
    if (!corpo || !Number.isFinite(corpo.x + corpo.y + corpo.tronco)) corpo = novo;
    for (const m of ['x', 'y', 'tronco']) corpo[m] += (novo[m] - corpo[m]) * k;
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
      this.vistaEm = -Infinity; // última vez que a câmara viu o pulso (ms)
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

    /** O cursor saiu do botão, mas ainda está encostado a ele? */
    agarra(botao, folga) {
      if (botao.disabled || !botao.isConnected || !botao.offsetParent) return false;
      const r = botao.getBoundingClientRect();
      return this.x > r.left - folga && this.x < r.right + folga && this.y > r.top - folga && this.y < r.bottom + folga;
    }

    /** Recebe a pose, mexe o cursor e enche o botão em que ele está. */
    atualizar(pose, t, dtMs) {
      const p = pose && pose[this.keypoint];
      // Sem cursores nos ecrãs marcados com data-sem-cursor (ex.: escolha inicial)
      const semCursor = !ecraAtual || SOR.menu.maosDesligadas ||
        document.getElementById(ecraAtual).hasAttribute('data-sem-cursor');
      const C = cfg(), { lados, cima, baixo } = C.ALCANCE;
      if (semCursor) { this.esconder(); return; }
      if (!p || p.confidence < C.CONFIANCA_PULSO) {
        if (this.x === null || t - this.vistaEm > C.FALHA_MS) this.esconder();
        else this.desde += dtMs; // (falha curta: o que já encheu fica como está)
        return;
      }
      this.vistaEm = t;

      // Do corpo para o ecrã, em espelho: até onde o braço chega é a margem do ecrã
      const u = 0.5 + (corpo.x - p.x) / corpo.tronco / (2 * lados);
      const v = ((p.y - corpo.y) / corpo.tronco + cima) / (baixo + cima);
      this.el.classList.toggle('descanso', v >= 1);
      const alvoX = SOR.utils.limitar(u, 0, 1) * innerWidth;
      const alvoY = SOR.utils.limitar(v, 0, 1) * innerHeight;
      if (!Number.isFinite(alvoX + alvoY)) return;
      if (this.x === null) { this.x = alvoX; this.y = alvoY; }
      const k = SOR.utils.fatorSuavizacao(dtMs, C.SUAVIZACAO_CURSOR_MS);
      this.x += (alvoX - this.x) * k;
      this.y += (alvoY - this.y) * k;
      const e = SOR.escala.valor; // (o cursor está dentro da interface, que cresce com o ecrã)
      this.el.style.transform = `translate(${this.x / e}px, ${this.y / e}px)`;
      this.el.classList.add('visivel');

      // Que botão está por baixo? (os cursores têm pointer-events: none)
      const debaixo = document.elementFromPoint(this.x, this.y);
      let botao = debaixo && debaixo.closest('.ecra:not(.escondido) button:not(:disabled)');
      if (!botao && this.alvo && this.agarra(this.alvo, C.FOLGA * e)) botao = this.alvo;

      if (botao !== this.alvo) {
        if (this.alvo) this.alvo.style.removeProperty('--progresso');
        this.alvo = botao;
        if (botao) botao.dispatchEvent(new Event('apontado', { bubbles: true })); // como o 'pointerover' do rato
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

  const maos = [
    new Mao(document.getElementById('cursor-esq'), 'left_wrist'),
    new Mao(document.getElementById('cursor-dir'), 'right_wrist'),
  ];

  let ultimoT = null;
  document.addEventListener('sor-pose', (e) => {
    const { pose, t, largura, altura } = e.detail;
    const dt = ultimoT === null ? 33 : SOR.utils.limitar(t - ultimoT, 0, 200);
    ultimoT = t;
    medirCorpo(pose, largura, altura, dt);
    for (const m of maos) m.atualizar(pose, t, dt);
  });

  SOR.menu = {
    mostrar,
    get atual() { return ecraAtual; },
    aoMudar: null,
    maosDesligadas: false, // true no modo comando (os menus usam-se no telemóvel)
  };
})();
