/*
 * escolha.js — Ecrã inicial "COMO QUERES JOGAR?".
 *
 *   ESQUERDA — SEM COMANDO: vê-se a câmara com o esqueleto. Esticar o BRAÇO ESQUERDO
 *              para o lado durante TEMPO_ESCOLHA_GESTO_MS escolhe jogar com gestos.
 *              (No ecrã em espelho, esse braço aponta para o lado desta opção.)
 *              Clicar no cartão com o rato também escolhe (para testar).
 *   DIREITA  — COM COMANDO: QR + código de 4 números. Assim que um telemóvel se
 *              liga, o jogo passa sozinho para o modo comando.
 *
 * A "sala" (ligação ao telemóvel) fica aberta durante todo o jogo: um telemóvel
 * pode ligar-se a qualquer momento, e as mensagens dele chegam como eventos:
 *   'sor-comando'            detail = mensagem do telemóvel ({ tipo: 'comando' | 'entrar' | … })
 *   'sor-comando-ligado'     um telemóvel ligou-se (ou voltou a ligar-se)
 *   'sor-comando-desligado'  o telemóvel desligou-se (main.js põe o jogo em pausa, à espera dele)
 *
 * Uso: SOR.escolha.iniciar({ aoEscolherGestos() {}, aoEscolherComando() {} })
 *      SOR.escolha.enviar({ tipo: 'layout', layout: 'conduzir' })   // para o telemóvel
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));

  let sala = null;
  let cb = {};
  let bracoDesde = null;   // quando começou o braço esquerdo de lado (ms)
  let ultimaVez = 0;       // última deteção com o braço de lado (tolera falhas curtas)
  let progresso = 0;       // 0..1: quanto falta para escolher com o gesto

  const visivel = () => SOR.menu.atual === 'ecra-escolha';

  /** Endereço do comando: no PC em localhost, o telemóvel usa o GitHub Pages (HTTPS). */
  function urlComando() {
    const local = ['localhost', '127.0.0.1', ''].includes(location.hostname);
    return local ? SOR.config.COMANDO.URL_PUBLICO : new URL('comando.html', location.href).href;
  }

  function abrirSala() {
    if (typeof Peer === 'undefined') {
      $('estado-comando-escolha').textContent = 'Sem ligação à internet: só é possível jogar com gestos.';
      return;
    }
    sala = SOR.ligacao.criarSala({
      aoCodigo(codigo) {
        const base = urlComando();
        $('codigo-escolha').textContent = codigo;
        $('url-escolha').textContent = base.replace(/^https?:\/\//, '');
        const qr = qrcode(0, 'M'); // 0 = tamanho automático; M = correção de erros média
        qr.addData(`${base}?codigo=${codigo}`);
        qr.make();
        $('qr-escolha').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2 });
        // (também chega aqui quando volta ao servidor de "apresentações": o telemóvel pode já estar ligado)
        $('estado-comando-escolha').textContent = sala.ligado ? 'Telemóvel ligado ✔' : 'À espera do telemóvel…';
      },
      aoLigar() {
        $('estado-comando-escolha').textContent = 'Telemóvel ligado ✔';
        sala.enviar({ tipo: 'vibrar', ms: 120 });
        emitir('sor-comando-ligado');
        if (cb.aoEscolherComando) cb.aoEscolherComando();
      },
      aoMensagem(msg) { emitir('sor-comando', msg); },
      aoDesligar() {
        $('estado-comando-escolha').textContent = 'À espera do telemóvel…';
        emitir('sor-comando-desligado');
      },
      aoErro(texto) { $('estado-comando-escolha').textContent = texto; },
    });
  }

  /* ---------------- Gesto: braço esquerdo para o lado ---------------- */
  function mostrarProgresso(p) {
    progresso = p;
    $('progresso-gestos').style.width = `${Math.round(p * 100)}%`;
    $('opcao-gestos').classList.toggle('a-escolher', p > 0);
  }

  document.addEventListener('sor-pose', (e) => {
    if (!visivel()) { bracoDesde = null; return; }
    const { analise, t } = e.detail;
    if (SOR.poses.verificarPose(analise, 'bracoEsqLado')) {
      if (bracoDesde === null) bracoDesde = t;
      ultimaVez = t;
    } else if (bracoDesde !== null && t - ultimaVez > 250) {
      bracoDesde = null; // largou o gesto (pequenas falhas da deteção são toleradas)
    }
    const p = bracoDesde === null ? 0 : Math.min(1, (t - bracoDesde) / SOR.config.TEMPO_ESCOLHA_GESTO_MS);
    mostrarProgresso(p);
    if (p >= 1) {
      bracoDesde = null;
      mostrarProgresso(0);
      if (cb.aoEscolherGestos) cb.aoEscolherGestos();
    }
  });

  // Rato (para testar sem câmara)
  $('opcao-gestos').addEventListener('click', (e) => { if (visivel() && !e.target.closest('button') && cb.aoEscolherGestos) cb.aoEscolherGestos(); });

  SOR.escolha = {
    iniciar(callbacks) { cb = callbacks || {}; abrirSala(); },
    /** Mostra a imagem da câmara no cartão "sem comando". */
    ligarVideo(stream) { const v = $('video-escolha'); v.srcObject = stream; v.play().catch(() => {}); },
    enviar(msg) { if (sala) sala.enviar(msg); },
    /** Joga-se com gestos: o telemóvel que cá esteve não volta sozinho a tomar conta do jogo. */
    dispensarTelemovel() { if (sala) sala.dispensar(); },
    get progresso() { return progresso; },
    get comandoLigado() { return !!(sala && sala.ligado); },
  };
})();
