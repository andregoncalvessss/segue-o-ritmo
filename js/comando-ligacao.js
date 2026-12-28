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
 *     aoLigar() {},                // um telemóvel ligou-se (ou voltou a ligar-se)
 *     aoMensagem(msg) {},          // mensagem do telemóvel (objeto)
 *     aoDesligar() {},             // o telemóvel desligou-se
 *     aoErro(texto) {},
 *   });
 *   sala.enviar({ tipo: 'vibrar' });
 *   sala.dispensar();              // joga-se sem ele: não volta a ligar-se sozinho (só se carregar em LIGAR)
 *
 * Telemóvel (comando):
 *   const ligacao = SOR.ligacao.ligarAoJogo('4821', { aoLigar, aoMensagem, aoPerder, aoDesligar, aoErro });
 *   ligacao.enviar({ tipo: 'entrar' });
 *   Se a ligação cair (ecrã bloqueado, uma chamada, a rede), chama aoPerder() e volta a tentar sozinho
 *   durante INSISTIR_MS: ou se liga outra vez (aoLigar) ou desiste (aoDesligar).
 *   aoDesligar('trocado') = ligou-se outro telemóvel ao mesmo jogo; 'dispensado' = o jogo continuou sem ele.
 *
 * Plateia (plateia.js no PC, plateia.html em casa de quem vê): a mesma ligação, mas com várias pessoas ao mesmo tempo.
 *   const plateia = SOR.ligacao.criarPlateia({ aoCodigo, aoEntrar(id, dados), aoMensagem(id, msg), aoSair(id), aoErro }, maximo);
 *   plateia.enviar(msg);          // a toda a gente
 *   const ligacao = SOR.ligacao.ligarAoJogo('4821', { … }, { plateia: true, dados: { nome: 'JOÃO' } });
 *   aoDesligar('cheia') = já não há lugares.
 *
 * Óculos (oculos-ponte.js): igual à plateia, com outro nome: criarPlateia(…, 1, 'oculos') e ligarAoJogo(…, { porta: 'oculos' }).
 */
window.SOR = window.SOR || {};

SOR.ligacao = (function () {
  const PREFIXO = 'segueoritmo2-';   // evita choques com outros projetos no servidor público
  const PORTAS = { plateia: 'segueoritmo2-plateia-', oculos: 'segueoritmo2-oculos-' };
  const TENTATIVAS_CODIGO = 5;
  // "Sinal de vida": cada lado manda { tipo: '_vivo' } a cada segundo. Se não chegar
  // NADA durante SILENCIO_MS, a ligação conta como perdida. (O evento 'close' do WebRTC
  // nem sempre chega quando o outro lado fecha o separador ou o telemóvel bloqueia.)
  const VIVO_MS = 1000;
  const SILENCIO_MS = 3500;
  // O telemóvel que perdeu a ligação tenta de TENTAR_MS em TENTAR_MS, durante INSISTIR_MS
  const TENTAR_MS = 1500;
  const INSISTIR_MS = 60000;
  const ABRIR_MS = 15000;            // uma tentativa que não deu em nada ao fim disto conta como falhada

  /** Liga os eventos de uma conexão, com o sinal de vida. Devolve uma função para a fechar (com uma despedida, se for preciso). */
  function vigiar(conexao, cb, aoFechar) {
    let ultimaMensagem = performance.now();
    let fechada = false;
    const fechar = (despedida) => {
      if (fechada) return;
      fechada = true;
      clearInterval(relogio);
      if (despedida && conexao.open) {
        conexao.send(despedida);
        setTimeout(() => conexao.close(), 500); // dá-lhe tempo de chegar
      } else {
        conexao.close();
      }
      aoFechar();
    };
    const relogio = setInterval(() => {
      if (!conexao.open) return;
      conexao.send({ tipo: '_vivo' });
      if (performance.now() - ultimaMensagem > SILENCIO_MS) fechar();
    }, VIVO_MS);
    conexao.on('open', () => { ultimaMensagem = performance.now(); cb.aoLigar && cb.aoLigar(); });
    conexao.on('data', (msg) => {
      if (fechada) return;
      ultimaMensagem = performance.now();
      if (msg && msg.tipo !== '_vivo' && cb.aoMensagem) cb.aoMensagem(msg);
    });
    conexao.on('close', () => fechar());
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
  /** Reserva um código no servidor de "apresentações" e fica à espera de ligações. Devolve { fechar() }. */
  function abrirPorta(prefixo, cb, aoChegar) {
    let peer = null, tentativas = 0;
    function abrir() {
      const codigo = codigoAleatorio();
      peer = new Peer(prefixo + codigo);
      peer.on('open', () => cb.aoCodigo && cb.aoCodigo(codigo));
      peer.on('connection', aoChegar);

      peer.on('disconnected', () => {
        // Perdeu o servidor de "apresentações" (as ligações já feitas continuam): volta a tentar
        const este = peer;
        if (!este.destroyed) setTimeout(() => { if (!este.destroyed) este.reconnect(); }, 1000);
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
    return { fechar() { if (peer) peer.destroy(); } };
  }

  /** Um telemóvel de cada vez, a servir de comando. */
  function criarSala(cb) {
    let conexao = null;
    let fecharAtual = null;
    let aparelho = null, dispensado = null; // o último telemóvel, e o que já não é preciso

    const porta = abrirPorta(PREFIXO, cb, (c) => {
      const quem = c.metadata ? c.metadata.aparelho : null;
      if (quem && quem === dispensado) {
        c.on('open', () => { c.send({ tipo: 'dispensado' }); setTimeout(() => c.close(), 500); });
        return;
      }
      // Só um comando de cada vez: o novo substitui o antigo. Se for outro telemóvel, o antigo fica a
      // saber: senão voltava a ligar-se sozinho e os dois andavam a tirar o lugar um ao outro.
      if (fecharAtual) fecharAtual(quem && quem === aparelho ? null : { tipo: 'trocado' });
      aparelho = quem;
      conexao = c;
      fecharAtual = vigiar(c, cb, () => {
        if (conexao === c) { conexao = null; fecharAtual = null; cb.aoDesligar && cb.aoDesligar(); }
      });
    });

    return {
      enviar(msg) { if (conexao && conexao.open) conexao.send(msg); },
      get ligado() { return !!(conexao && conexao.open); },
      dispensar() {
        dispensado = aparelho;
        if (fecharAtual) fecharAtual({ tipo: 'dispensado' });
      },
      fechar() { porta.fechar(); },
    };
  }

  /** Várias pessoas ao mesmo tempo, a ver (plateia.js). Quem perde a ligação e volta fica com o mesmo lugar. */
  function criarPlateia(cb, maximo, qual = 'plateia') {
    const gente = new Map(); // aparelho → { c, fechar }
    const porta = abrirPorta(PORTAS[qual], cb, (c) => {
      const dados = c.metadata || {}, id = String(dados.aparelho || c.connectionId), antes = gente.get(id);
      if (!antes && gente.size >= maximo) {
        c.on('open', () => { c.send({ tipo: 'cheia' }); setTimeout(() => c.close(), 500); });
        return;
      }
      if (antes) antes.fechar();
      const lugar = { c };
      lugar.fechar = vigiar(c, {
        aoLigar: () => { gente.set(id, lugar); cb.aoEntrar(id, dados); },
        aoMensagem: (msg) => cb.aoMensagem(id, msg),
      }, () => { if (gente.get(id) === lugar) { gente.delete(id); cb.aoSair(id); } });
    });
    return {
      enviar(msg) {
        // (a quem tiver a rede atrasada não se junta mais: perde-se um instante, em vez de ver tudo com atraso)
        for (const { c } of gente.values()) if (c.open && !(msg.tipo === 'pose' && c.dataChannel && c.dataChannel.bufferedAmount > 30000)) c.send(msg);
      },
      get quantos() { return gente.size; },
      fechar() {
        for (const l of [...gente.values()]) l.fechar({ tipo: 'dispensado' });
        setTimeout(() => porta.fechar(), 700);
      },
    };
  }

  /* ======================= Lado do telemóvel ======================= */
  function ligarAoJogo(codigo, cb, { plateia = false, porta = plateia ? 'plateia' : null, dados = {} } = {}) {
    const aparelho = Math.random().toString(36).slice(2); // para o PC o distinguir de outro telemóvel
    let peer = null, conexao = null;
    let fase = 'nova';                 // 'nova' → 'ligado' ⇄ 'perdido' → 'fim'
    let perdidoEm = 0, relogio = null;

    function tentar() {
      clearTimeout(relogio);
      if (document.hidden && fase === 'perdido') return; // ecrã bloqueado: tenta quando voltar (acordar)
      const anterior = peer, este = peer = new Peer();
      if (anterior) anterior.destroy();
      relogio = setTimeout(() => falhou({ type: 'webrtc' }), ABRIR_MS);
      este.on('open', () => {
        if (este !== peer) return;
        conexao = este.connect((PORTAS[porta] || PREFIXO) + codigo, { reliable: true, metadata: { ...dados, aparelho } });
        vigiar(conexao, {
          aoLigar() {
            clearTimeout(relogio);
            fase = 'ligado';
            if (cb.aoLigar) cb.aoLigar();
          },
          aoMensagem(msg) {
            if (['trocado', 'dispensado', 'cheia'].includes(msg.tipo)) acabar(() => cb.aoDesligar && cb.aoDesligar(msg.tipo));
            else if (cb.aoMensagem) cb.aoMensagem(msg);
          },
        }, () => { if (este === peer) falhou(); });
      });
      este.on('error', (erro) => {
        // (já ligado: só se perdeu o servidor de "apresentações", que já não faz falta)
        if (este === peer && fase !== 'ligado') falhou(erro);
      });
    }

    /** A ligação caiu ou a tentativa não deu: tenta outra vez daqui a pouco, até desistir. */
    function falhou(erro) {
      if (fase === 'fim') return;
      if (fase === 'nova') { // nem chegou a ligar-se: provavelmente o código está errado
        acabar(() => (erro ? cb.aoErro && cb.aoErro(textoErro(erro)) : cb.aoDesligar && cb.aoDesligar()));
        return;
      }
      if (fase === 'ligado') {
        fase = 'perdido';
        perdidoEm = performance.now();
        if (cb.aoPerder) cb.aoPerder();
      }
      clearTimeout(relogio);
      if (!document.hidden && performance.now() - perdidoEm > INSISTIR_MS) acabar(() => cb.aoDesligar && cb.aoDesligar());
      else relogio = setTimeout(tentar, TENTAR_MS);
    }

    /** O ecrã do telemóvel voltou a acender-se: tenta logo. */
    function acordar() {
      if (document.hidden || fase !== 'perdido') return;
      perdidoEm = performance.now();
      tentar();
    }
    document.addEventListener('visibilitychange', acordar);

    function acabar(depois) {
      if (fase === 'fim') return;
      fase = 'fim';
      clearTimeout(relogio);
      document.removeEventListener('visibilitychange', acordar);
      peer.destroy();
      if (depois) depois();
    }

    tentar();
    return {
      enviar(msg) { if (conexao && conexao.open) conexao.send(msg); },
      aparelho,
      get ligado() { return fase === 'ligado'; },
      fechar() { acabar(); },
    };
  }

  return { criarSala, criarPlateia, ligarAoJogo, PREFIXO };
})();
