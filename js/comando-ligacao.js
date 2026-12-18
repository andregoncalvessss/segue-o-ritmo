/*
 * comando-ligacao.js — Ligação entre o PC (jogo) e o telemóvel (comando).
 *
 * Usa PeerJS (WebRTC): o telemóvel e o PC falam DIRETAMENTE um com o outro.
 * O servidor gratuito do PeerJS (0.peerjs.com) só serve para os dois se
 * encontrarem, pelo "nome" do PC: PREFIXO + código de 4 números (ex.: 4821).
 * Documentação: https://peerjs.com/docs/
 *
 * Todo o código que depende do PeerJS está AQUI: para trocar por outra ligação
 * (Firebase, MQTT…) basta reescrever este ficheiro com as mesmas funções.
 *
 * PC (jogo):
 *   const sala = SOR.ligacao.criarSala({
 *     aoCodigo(codigo) {},         // código de 4 números já reservado
 *     aoLigar() {},                // um telemóvel ligou-se
 *     aoMensagem(msg) {},          // mensagem do telemóvel (objeto)
 *     aoDesligar() {},             // o telemóvel desligou-se
 *     aoErro(texto) {},
 *   });
 *   sala.enviar({ tipo: 'vibrar' });
 *
 * Telemóvel (comando):
 *   const ligacao = SOR.ligacao.ligarAoJogo('4821', { aoLigar, aoMensagem, aoDesligar, aoErro });
 *   ligacao.enviar({ tipo: 'entrar' });
 */
window.SOR = window.SOR || {};

SOR.ligacao = (function () {
  const PREFIXO = 'segueoritmo2-';   // evita choques com outros projetos no servidor público
  const TENTATIVAS_CODIGO = 5;
  // "Sinal de vida": cada lado manda { tipo: '_vivo' } a cada segundo. Se não chegar
  // NADA durante SILENCIO_MS, a ligação conta como perdida. (O evento 'close' do WebRTC
  // nem sempre chega quando o outro lado fecha o separador ou o telemóvel bloqueia.)
  const VIVO_MS = 1000;
  const SILENCIO_MS = 3500;

  /** Liga os eventos de uma conexão, com o sinal de vida. Devolve uma função para a fechar. */
  function vigiar(conexao, cb, aoFechar) {
    let ultimaMensagem = performance.now();
    let fechada = false;
    const fechar = () => {
      if (fechada) return;
      fechada = true;
      clearInterval(relogio);
      conexao.close();
      aoFechar();
    };
    const relogio = setInterval(() => {
      if (!conexao.open) return;
      conexao.send({ tipo: '_vivo' });
      if (performance.now() - ultimaMensagem > SILENCIO_MS) fechar();
    }, VIVO_MS);
    conexao.on('open', () => { ultimaMensagem = performance.now(); cb.aoLigar && cb.aoLigar(); });
    conexao.on('data', (msg) => {
      ultimaMensagem = performance.now();
      if (msg && msg.tipo !== '_vivo' && cb.aoMensagem) cb.aoMensagem(msg);
    });
    conexao.on('close', fechar);
    return fechar;
  }

  const codigoAleatorio = () => String(Math.floor(1000 + Math.random() * 9000));

  /** Traduz os erros do PeerJS para mensagens que o jogador percebe. */
  function textoErro(erro) {
    switch (erro && erro.type) {
      case 'peer-unavailable': return 'Código não encontrado. Confirma os 4 números no ecrã do jogo.';
      case 'network':
      case 'server-error':
      case 'socket-error':
      case 'socket-closed': return 'Sem ligação ao servidor. Confirma a internet.';
      case 'browser-incompatible': return 'Este browser não suporta a ligação (WebRTC).';
      case 'webrtc': return 'A rede bloqueou a ligação direta entre os aparelhos.';
      default: return 'Erro na ligação: ' + ((erro && (erro.type || erro.message)) || 'desconhecido');
    }
  }

  /* ======================= Lado do PC ======================= */
  function criarSala(cb) {
    let peer = null;
    let conexao = null;
    let tentativas = 0;

    function abrir() {
      const codigo = codigoAleatorio();
      peer = new Peer(PREFIXO + codigo);

      peer.on('open', () => cb.aoCodigo && cb.aoCodigo(codigo));

      let fecharAtual = null;
      peer.on('connection', (c) => {
        // Só um comando de cada vez: o novo substitui o antigo
        if (fecharAtual) fecharAtual();
        conexao = c;
        fecharAtual = vigiar(c, cb, () => {
          if (conexao === c) { conexao = null; fecharAtual = null; cb.aoDesligar && cb.aoDesligar(); }
        });
      });

      peer.on('disconnected', () => {
        // Perdeu o servidor de "apresentações" (as ligações já feitas continuam): volta a tentar
        if (!peer.destroyed) setTimeout(() => peer.reconnect(), 1000);
      });

      peer.on('error', (erro) => {
        if (erro.type === 'unavailable-id' && ++tentativas < TENTATIVAS_CODIGO) {
          peer.destroy(); // código já em uso por outro jogo: tenta outro
          abrir();
          return;
        }
        cb.aoErro && cb.aoErro(textoErro(erro));
      });
    }
    abrir();

    return {
      enviar(msg) { if (conexao && conexao.open) conexao.send(msg); },
      get ligado() { return !!(conexao && conexao.open); },
      fechar() { if (peer) peer.destroy(); },
    };
  }

  /* ======================= Lado do telemóvel ======================= */
  function ligarAoJogo(codigo, cb) {
    const peer = new Peer();
    let conexao = null;

    peer.on('open', () => {
      conexao = peer.connect(PREFIXO + codigo, { reliable: true });
      vigiar(conexao, cb, () => cb.aoDesligar && cb.aoDesligar());
    });
    peer.on('error', (erro) => cb.aoErro && cb.aoErro(textoErro(erro)));

    return {
      enviar(msg) { if (conexao && conexao.open) conexao.send(msg); },
      get ligado() { return !!(conexao && conexao.open); },
      fechar() { peer.destroy(); },
    };
  }

  return { criarSala, ligarAoJogo, PREFIXO };
})();
