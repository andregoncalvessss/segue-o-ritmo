/*
 * calibracao.js — Preparação antes de cada jogo com o corpo.
 *
 * Antes de a contagem começar, confirma que a câmara vê o que o jogo precisa e
 * diz (no ecrã e em voz alta) o que corrigir:
 *   ✔ Vejo-te                 — ombros detetados
 *   ✔ Corpo inteiro / Braços  — joelhos (jogos de pé) e/ou braços visíveis
 *   ✔ Espaço para os braços   — os braços no ar cabem na imagem e não há ninguém colado ao jogador
 *   ✔ Ao centro               — o jogador está no meio da imagem
 * Com tudo certo durante CALIBRACAO.PRONTO_MS, o jogo começa sozinho.
 *
 * Porquê: com o jogador perto demais (joelhos fora da imagem) ou encostado a um
 * lado, os gestos não são reconhecidos e o jogo parece não responder. Mostrar a
 * imagem da câmara com o esqueleto e uma frase concreta ("dá um passo atrás")
 * resolve-o antes de o jogo começar (heurísticas da NN/g: visibilidade do estado
 * do sistema e prevenção de erros).
 *
 * Quem acompanha o jogador pode saltar a preparação: Enter ou botão COMEÇAR JÁ.
 *
 * Uso pelos jogos:
 *   SOR.calibracao.iniciar({ jogo: 'muro', modo: 'pe', aoPronto() { ... } })
 *     pernas: true | false   se o jogo sabe que precisa (ou não) delas nesta partida
 *   SOR.calibracao.terminar()   // ao pausar ou sair durante a preparação
 *
 * Emite 'sor-calibracao' { fase: 'inicio' | 'pronta' | 'saltada' | 'interrompida', jogo, modo,
 * ms, problemas } — usado pelo registo da sessão (registo.js) nos testes com utilizadores.
 */
SOR.calibracao = (function () {
  const cfg = () => SOR.config.CALIBRACAO;
  const $ = (id) => document.getElementById(id);

  // O que cada jogo precisa de ver: pernas (joelhos), braços, espaço acima da cabeça
  const REQUISITOS = {
    rua: {
      pe: { pernas: true, bracos: false, espaco: false },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    muro: {
      pe: { pernas: true, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    chuva: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    voo: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    maestro: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    salada: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    museu: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    lua: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    canoa: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    vidros: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    mansao: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    baliza: {
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
    ritmo: { // (as pernas dependem dos movimentos escolhidos)
      pe: { pernas: false, bracos: true, espaco: true },
      sentado: { pernas: false, bracos: true, espaco: true },
    },
  };

  let ativa = null;          // { jogo, modo, req, aoPronto, inicio }
  let precisaPernas = false; // o que a última preparação pediu (o aviso da câmara, durante o jogo, usa-o)
  let prontoDesde = null;    // quando ficou tudo certo (ms)
  let problema = null;       // chave do problema atual
  let problemaDesde = 0;
  let ultimoResultado = null;

  const els = {
    painel: $('painel-preparar'), titulo: $('preparar-titulo'), lugar: $('preparar-lugar'), canvas: $('preparar-canvas'),
    mensagem: $('preparar-mensagem'), progresso: $('preparar-progresso'), seta: $('preparar-seta'),
    corpo: $('prep-corpo'), botao: $('btn-comecar-ja'),
    itens: { visto: $('prep-visto'), corpo: $('prep-corpo'), espaco: $('prep-espaco'), centro: $('prep-centro') },
  };

  const voz = (texto, op) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: Object.assign({ texto }, op) }));
  const avisar = (fase) => document.dispatchEvent(new CustomEvent('sor-calibracao', { detail: {
    fase, jogo: ativa.jogo, modo: ativa.modo, ms: performance.now() - ativa.inicio, problemas: [...ativa.problemas].join(', '),
  } }));

  /* ======================= Avaliar a pose ======================= */
  /**
   * Compara a pose com os requisitos do jogo. Coordenadas da imagem da câmara
   * (não espelhada: o lado esquerdo da pessoa fica à direita da imagem). `acompanhado`: há alguém tão
   * perto que os braços dos dois se confundem.
   * Devolve { visto, corpo, espaco, centro, pronto, chave, mensagem, seta }.
   */
  function avaliar(pose, req, largura, altura, sentado, acompanhado = false) {
    const C = cfg();
    // Um ponto conta se tiver confiança E estiver dentro da imagem (o MoveNet às vezes
    // adivinha um joelho fora da imagem com alguma confiança: isso não é "ver os joelhos")
    const m = 0.01 * altura;
    const ok = (k) => !!k && k.confidence >= C.CONFIANCA &&
      k.x >= -m && k.x <= largura + m && k.y >= -m && k.y <= altura - m;
    const r = { visto: false, corpo: false, espaco: false, centro: false, pronto: false, chave: '', mensagem: '', seta: null };

    if (!pose || !ok(pose.left_shoulder) || !ok(pose.right_shoulder)) {
      r.chave = 'nao-vejo';
      r.mensagem = 'Não te vejo. Põe-te em frente à câmara.';
      return r;
    }
    r.visto = true;

    const oe = pose.left_shoulder, od = pose.right_shoulder;
    const largOmbros = Math.abs(oe.x - od.x) / largura;
    const meioX = (oe.x + od.x) / 2 / largura;
    const ombroY = Math.min(oe.y, od.y);
    const ancas = ok(pose.left_hip) && ok(pose.right_hip);
    const joelhos = ok(pose.left_knee) && ok(pose.right_knee);
    const bracos = ok(pose.left_wrist) && ok(pose.right_wrist) && ok(pose.left_elbow) && ok(pose.right_elbow);
    // "Tronco" = régua do corpo (a mesma ideia de poses.js): ombros → ancas
    const tronco = ancas
      ? Math.abs((oe.y + od.y) / 2 - (pose.left_hip.y + pose.right_hip.y) / 2)
      : Math.abs(oe.x - od.x) * 1.5;

    const pernasOk = !req.pernas || (ancas && joelhos);
    const bracosOk = !req.bracos || bracos;
    r.corpo = pernasOk && bracosOk;
    r.espaco = !req.espaco || ombroY - C.ESPACO_BRACOS * tronco >= 0;
    r.centro = Math.abs(meioX - 0.5) <= C.CENTRO_MAX;
    const perto = largOmbros > C.OMBROS_MAX;
    const longe = largOmbros < C.OMBROS_MIN;
    if (perto) r.corpo = false;

    // A primeira coisa a corrigir (por ordem de importância)
    const recuar = sentado ? 'Afasta-te um pouco da câmara' : 'Dá um passo atrás';
    if (perto) {
      r.chave = 'perto'; r.mensagem = `Estás muito perto. ${recuar}.`;
    } else if (!pernasOk) {
      r.chave = 'joelhos'; r.mensagem = `${recuar}: preciso de ver os teus joelhos.`;
    } else if (!bracosOk) {
      r.chave = 'bracos'; r.mensagem = 'Mostra os dois braços à câmara.';
    } else if (!r.espaco) {
      r.chave = 'espaco'; r.mensagem = `${recuar}: os braços no ar têm de caber na imagem.`;
    } else if (!r.centro) {
      // Imagem não espelhada: x pequeno = o jogador está à direita dele próprio → vai para a esquerda.
      // No ecrã (em espelho) isso é andar para a ESQUERDA do ecrã: a seta aponta para lá.
      const esq = meioX < 0.5;
      r.seta = esq ? 'esq' : 'dir';
      r.chave = esq ? 'centro-esq' : 'centro-dir';
      r.mensagem = `Chega-te um pouco para a tua ${esq ? 'esquerda' : 'direita'}.`;
    } else if (longe) {
      r.chave = 'longe'; r.mensagem = 'Estás longe. Chega-te um pouco à frente.';
      r.corpo = false;
    } else if (acompanhado && req.bracos) {
      r.chave = 'gente'; r.mensagem = 'Pede a quem está ao teu lado para se afastar um pouco.';
      r.espaco = false;
    } else {
      r.pronto = true;
      r.chave = 'pronto';
      r.mensagem = 'Muito bem! Fica assim.';
    }
    return r;
  }

  /* ======================= Ciclo ======================= */
  function iniciar({ jogo, modo, aoPronto, pernas }) {
    const req = { ...(REQUISITOS[jogo] || REQUISITOS.chuva)[modo === 'sentado' ? 'sentado' : 'pe'] };
    if (pernas !== undefined) req.pernas = pernas;
    ativa = { jogo, modo, req, aoPronto, inicio: performance.now(), problemas: new Set() };
    precisaPernas = req.pernas;
    prontoDesde = null;
    problema = null;
    ultimoResultado = null;

    // Onde se pôr: fica escrito no painel e é dito em voz alta
    const lugar = modo === 'sentado'
      ? 'Senta-te de frente para a câmara, com os dois braços à vista'
      : req.pernas
        ? 'Põe-te de pé, de frente para a câmara, a dois ou três metros'
        : 'Põe-te de frente para a câmara, com os dois braços à vista';
    voz(`Vamos preparar. ${lugar}.`, { chave: 'calib-intro-' + jogo + '-' + modo, repetirMs: 20000 });
    if (els.painel) {
      els.lugar.textContent = lugar;
      const { nome, cor, lado } = SOR.ranking.JOGOS.find((j) => j.id === jogo);
      els.titulo.textContent = nome;
      els.painel.style.setProperty('--cor', cor);
      els.painel.style.setProperty('--lado', lado);
      const corpoTxt = els.corpo.querySelector('.texto');
      corpoTxt.textContent = req.pernas && req.bracos ? 'Corpo inteiro' : req.pernas ? 'Pernas e joelhos' : 'Os dois braços';
      els.itens.espaco.classList.toggle('escondido', !req.espaco);
      els.mensagem.textContent = 'À procura do jogador…';
      els.progresso.style.width = '0%';
      els.painel.classList.remove('escondido');
    }
    document.body.classList.add('a-preparar');

    avisar('inicio');

    // Sem câmara nem simulador, nunca chegam poses: mostra o estado assim mesmo
    desenhar(null, 640, 480, avaliar(null, req, 640, 480, modo === 'sentado'));
  }

  function terminar() {
    if (ativa) avisar('interrompida');
    fechar();
  }

  function fechar() {
    ativa = null;
    prontoDesde = null;
    if (els.painel) els.painel.classList.add('escondido');
    document.body.classList.remove('a-preparar');
  }

  /** Salta a preparação (Enter ou botão COMEÇAR JÁ). */
  function forcar() {
    if (!ativa) return;
    concluir('saltada');
  }

  function concluir(fase) {
    const cb = ativa.aoPronto;
    avisar(fase);
    fechar();
    if (cb) cb();
  }

  /** Cada deteção: avalia, mostra e, se tudo estiver certo há tempo suficiente, começa. */
  function aoPose(e) {
    if (!ativa) return;
    const { crua: pose, t, largura, altura } = e.detail; // (aqui interessa onde os braços estão mesmo)
    const C = cfg();
    const sentado = ativa.modo === 'sentado';
    // (se quem está ao lado não puder sair, ao fim de um bocado joga-se na mesma)
    const pedir = SOR.detetorPose.acompanhado && !(t - ativa.pedido > C.PEDIR_ESPACO_MS);
    const r = avaliar(pose, ativa.req, largura || 640, altura || 480, sentado, pedir);
    if (r.chave === 'gente' && !ativa.pedido) ativa.pedido = t;
    ultimoResultado = r;

    // Problema estável há FALAR_DEPOIS_MS → diz a frase (e repete-a de vez em quando)
    if (r.chave !== problema) { problema = r.chave; problemaDesde = t; }
    if (!r.pronto && t - problemaDesde >= C.FALAR_DEPOIS_MS) {
      voz(r.mensagem, { chave: 'calib-' + r.chave, repetirMs: C.REPETIR_MS });
      ativa.problemas.add(r.chave);
    }

    let progresso = 0;
    if (r.pronto) {
      if (prontoDesde === null) {
        prontoDesde = t;
        voz(r.mensagem, { chave: 'calib-pronto', repetirMs: 4000 });
      }
      progresso = Math.min(1, (t - prontoDesde) / C.PRONTO_MS);
    } else {
      prontoDesde = null;
    }

    desenhar(pose, largura || 640, altura || 480, r, progresso);
    if (r.pronto && progresso >= 1) concluir('pronta');
  }
  document.addEventListener('sor-pose', aoPose);

  /* ======================= Painel ======================= */
  const VERDE = '#7ae582';

  function desenhar(pose, largura, altura, r, progresso = 0) {
    if (!els.painel || !ativa) return;
    for (const [nome, li] of Object.entries(els.itens)) {
      li.classList.toggle('ok', !!r[nome]);
    }
    els.mensagem.textContent = r.mensagem;
    els.mensagem.classList.toggle('pronto', r.pronto);
    els.progresso.style.width = `${Math.round(progresso * 100)}%`;
    els.seta.className = 'preparar-seta' + (r.seta ? ' ' + r.seta : '');

    const c = els.canvas, { silhueta, desenhar: desenharCorpo } = SOR.esqueleto;
    if (c.width !== largura) { c.width = largura; c.height = altura; }
    const ctx = c.getContext('2d');
    ctx.save();
    // Espelho (como a miniatura da câmara): o jogador vê-se como num espelho
    ctx.translate(largura, 0);
    ctx.scale(-1, 1);
    const video = $('video');
    if (video && video.readyState >= 2 && video.srcObject) ctx.drawImage(video, 0, 0, largura, altura);
    else { ctx.fillStyle = '#5b6ba8'; ctx.fillRect(0, 0, largura, altura); }

    // A silhueta onde o jogador tem de caber: fica verde e enche-se dos pés à cabeça quando está tudo certo
    const forma = ativa.req.pernas ? 'inteiro' : 'bracos';
    ctx.drawImage(silhueta(largura, altura, forma, r.pronto ? VERDE : '#ffffff'), 0, 0);
    const cheio = Math.round(altura * progresso);
    if (cheio) {
      ctx.globalAlpha = 0.55;
      ctx.drawImage(silhueta(largura, altura, forma, VERDE, true), 0, altura - cheio, largura, cheio, 0, altura - cheio, largura, cheio);
      ctx.globalAlpha = 1;
    }
    desenharCorpo(ctx, pose, { cor: r.pronto ? VERDE : '#4cc9f0' });
    ctx.restore();
  }

  if (els.botao) els.botao.addEventListener('click', forcar);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && ativa && !e.repeat) { e.preventDefault(); forcar(); }
  });

  return {
    iniciar, terminar, forcar, avaliar,
    get ativa() { return !!ativa; },
    get resultado() { return ultimoResultado; },
    get precisaPernas() { return precisaPernas; },
    REQUISITOS,
  };
})();
