/*
 * ritmo.js — Mini jogo 4: "SEGUE O RITMO", o jogo da primeira versão, agora em 3D.
 *
 * Decorar uma sequência de movimentos e repeti-la pela mesma ordem. O boneco imita o jogador, como
 * num espelho, numa sala de jogos com um ecrã gigante (arcada.js).
 *
 * Regras (as da v1):
 *  - Joga-se com os movimentos escolhidos antes (movimentos.js), pelo menos 3.
 *  - 5 níveis: 2 movimentos no primeiro, mais um em cada nível. Nunca saem dois iguais seguidos.
 *  - MEMORIZAR: as cartas ficam à vista enquanto a barra verde se gasta.
 *  - REPETIR: as cartas viram-se. Cada movimento conta quando se mantém durante 1/3 de segundo e vale
 *    100 pontos, menos 5 por cada segundo que demorou (nunca menos de 10).
 *  - Na média e na difícil cada movimento tem um limite: se o rastilho chegar ao fim, a carta leva um
 *    X e passa-se à seguinte.
 *  - Na fácil não há limite, mas ninguém fica preso: ao fim de um bocado a carta volta a mostrar-se e,
 *    se mesmo assim não der (um braço que não chega lá, uma pose que a câmara não vê), passa-se à seguinte.
 *  - O tempo para enquanto a câmara não vê ninguém.
 *  - Funciona igual com o telemóvel: os polegares são os braços e há botões para as pernas.
 *
 * Uso:  <a-entity jogo-ritmo="ativo: true; dificuldade: media"></a-entity>
 * Eventos emitidos: 'sor-hud' { jogo: 'ritmo', ... }, 'sor-flash', 'sor-movimento', 'sor-pedir-pausa'.
 */
(function () {
  const THREE = AFRAME.THREE;
  const { atan, ceil, floor, max, min, random, sin, tan, PI } = Math;
  const cfg = () => SOR.config.RITMO;
  const som = (nome) => SOR.audio.tocar(nome);
  const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));

  const ELOGIOS = ['BOA!', 'ISSO MESMO!', 'EXCELENTE!', 'PERFEITO!'];
  const ELOGIO_MS = 1100;   // no letreiro, antes de voltar a "AGORA É A TUA VEZ!"
  const VIRAR_MS = 600;     // as cartas viram-se: o tempo do primeiro movimento só conta depois
  const A_CORRER = ['memorizar', 'repetir', 'intervalo']; // estados em que o relógio do jogo anda

  AFRAME.registerComponent('jogo-ritmo', {
    schema: {
      ativo: { type: 'boolean', default: false },
      dificuldade: { type: 'string', default: 'media', oneOf: ['facil', 'media', 'dificil'] },
      modo: { type: 'string', default: 'pe', oneOf: ['pe', 'sentado'] },
      controlo: { type: 'string', default: 'gestos', oneOf: ['gestos', 'comando'] },
    },

    init() {
      this.avatarEl = document.getElementById('avatar');
      this.camaraEl = document.getElementById('camara');
      this.estado = 'inativo';
      this.els = {
        painel: document.getElementById('painel-ritmo'),
        nivel: document.getElementById('ritmo-nivel'),
        pontos: document.getElementById('ritmo-pontos'),
        dificuldade: document.getElementById('ritmo-dificuldade'),
      };
      this.aoReceberPose = (e) => {
        this.analise = e.detail.analise;
        if (e.detail.pose) this.ultimaPoseT = e.detail.t;
      };
      document.addEventListener('sor-pose', this.aoReceberPose);
    },

    update(antigo) {
      if (this.data.ativo && !antigo.ativo) this.comecar();
      if (!this.data.ativo && antigo.ativo) this.parar();
    },

    remove() { document.removeEventListener('sor-pose', this.aoReceberPose); },

    /* ======================= Ciclo de jogo ======================= */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.escolhidos = SOR.movimentos.escolhidos;
      this.niveis = SOR.simples.ativo ? SOR.config.SIMPLES.NIVEIS_RITMO : C.NIVEIS;
      this.usaPernas = C.MOVIMENTOS.some((m) => m.pernas && this.escolhidos.includes(m.id));
      if (!this.sala) this.montar();
      this.nivel = 0;
      this.pontos = 0;
      this.certos = 0;
      this.total = 0;
      this.pressa = 1;
      this.demorou = 0; // ms gastos nos movimentos certos
      this.analise = null;
      this.ultimaPoseT = performance.now();
      this.tremerAte = 0;

      this.sala.cartas([]);
      this.sala.vez(-1);
      this.sala.tempo(null);
      this.sala.segurar(0);
      this.sala.letreiro('PREPARA-TE!', 'amarelo');
      this.avatarEl.object3D.position.set(0, this.sala.TAPETE_Y, 0);
      this.avatarEl.object3D.visible = true;
      this.avatar().acao(null);
      this.els.painel.classList.remove('escondido');
      this.atualizarPainel();
      this.posicionarCamara(0);
      this.mudarEstado('preparar', 'Mostra-te à câmara, com os braços visíveis');
      this.prepararCorpo();
    },

    avatar() { return this.avatarEl.components['avatar-pose']; },

    /** A sala só existe enquanto se joga: ao sair, a câmara e as luzes voltam ao que eram. */
    montar() {
      this.sala = SOR.arcada.criar(this.el);
      this.el.object3D.add(this.sala.g);
      this.devolver = SOR.vista.tomar({
        fov: 44, near: 0.3, far: 60, ceu: false, chao: '#8f7dff',
        luz: { cor: '#ffffff', forca: 1.9 }, sol: { cor: '#fff1e6', forca: 1.9 },
      });
    },

    /** Ecrã PREPARA-TE (calibracao.js): começa quando a câmara vê o que os movimentos escolhidos precisam. */
    prepararCorpo() {
      const comecarJa = () => { if (this.estado === 'preparar') this.novoNivel(); };
      if (this.data.controlo === 'comando') { // só com o telemóvel não há câmara para preparar
        this.mudarEstado('preparar', 'Cada polegar é um braço', this.usaPernas ? 'As pernas têm botões ao meio' : '');
        clearTimeout(this.esperaComando);
        this.esperaComando = setTimeout(comecarJa, 3000);
        return;
      }
      SOR.calibracao.iniciar({ jogo: 'ritmo', modo: this.data.modo, pernas: this.usaPernas, aoPronto: comecarJa });
    },

    parar() {
      clearTimeout(this.esperaComando);
      if (this.estado === 'preparar') SOR.calibracao.terminar();
      this.els.painel.classList.add('escondido');
      if (this.sala) {
        this.el.object3D.remove(this.sala.g);
        this.sala.libertar();
        this.sala = null;
        this.devolver();
      }
      this.avatarEl.object3D.position.y = 0;
      this.avatar().acao(null);
      this.mudarEstado('inativo', '');
    },

    mudarEstado(estado, mensagem, submensagem = '', resultado) {
      this.estado = estado;
      this.mensagem = mensagem;
      emitir('sor-hud', { jogo: 'ritmo', estado, mensagem, submensagem, resultado, nivel: this.nivel });
    },

    /* ======================= Níveis ======================= */
    novoNivel() {
      const C = cfg();
      this.nivel++;
      this.sequencia = [];
      while (this.sequencia.length < this.nivel + 1) {
        const id = this.escolhidos[floor(random() * this.escolhidos.length)];
        if (id !== this.sequencia.at(-1)) this.sequencia.push(id);
      }
      this.total += this.sequencia.length;
      this.tempoMemorizar = this.sequencia.length * this.dif.tempo * C.MEMORIZAR;
      this.relogio = -(this.sala.cartas(this.sequencia)); // conta a partir de quando estão todas no sítio
      this.sala.letreiro('MEMORIZA A SEQUÊNCIA!', 'amarelo');
      this.atualizarPainel();
      this.mudarEstado('memorizar', '');
    },

    memorizar() {
      const k = 1 - max(0, this.relogio) / this.tempoMemorizar;
      this.sala.tempo(k, 'verde');
      if (k > 0) return;
      this.passo = 0;
      this.seguro = 0;
      this.relogio = -VIRAR_MS;
      this.elogioAte = 0;
      this.ajudado = false;
      this.sala.tapar();
      this.sala.vez(0);
      this.sala.tempo(this.dif.limite ? 1 : null, 'vermelho');
      this.sala.letreiro('AGORA É A TUA VEZ!', 'vermelho');
      this.mudarEstado('repetir', '');
    },

    repetir(dt) {
      const C = cfg(), { limite } = this.dif, gasto = max(0, this.relogio);
      if (this.elogioAte && performance.now() > this.elogioAte && !this.ajudado) {
        this.elogioAte = 0;
        this.sala.letreiro('AGORA É A TUA VEZ!', 'vermelho');
      }
      if (limite) this.sala.tempo(1 - gasto / limite, 'vermelho');
      this.seguro = this.estaCerto(this.sequencia[this.passo]) ? this.seguro + dt : 0;
      this.sala.segurar(this.seguro / C.SEGURAR_MS);
      if (this.seguro >= C.SEGURAR_MS) this.acertar(gasto);
      else if (limite && gasto >= limite) this.falhar();
      else if (!limite && gasto >= C.PASSAR_MS / this.pressa) this.passar();
      else if (!limite && gasto >= C.AJUDA_MS / this.pressa && !this.ajudado) this.ajudar();
    },

    /** Na fácil, ao fim de um bocado: a carta vira-se outra vez e a voz diz o movimento. */
    ajudar() {
      this.ajudado = true;
      this.sala.espreitar(this.passo);
      this.sala.letreiro('FAZ COMO NA CARTA!', 'azul');
      const { nome } = cfg().MOVIMENTOS.find((m) => m.id === this.sequencia[this.passo]);
      emitir('sor-voz', { texto: `Faz como na carta: ${nome}.`, chave: 'ritmo-ajuda', repetirMs: 0 });
    },
    passar() {
      this.pressa = 2; // se o seguinte também não der, espera-se metade do tempo
      this.sala.mostrar(this.passo, false);
      this.sala.letreiro('NÃO FAZ MAL! SEGUINTE...', 'azul');
      this.elogioAte = performance.now() + ELOGIO_MS;
      emitir('sor-voz', { texto: 'Não faz mal. Vamos ao seguinte!', chave: 'ritmo-passar', repetirMs: 0 });
      this.seguinte(false);
    },

    estaCerto(id) {
      let a = this.analise;
      if (!a || performance.now() - this.ultimaPoseT > 300) return false;
      // Sem movimentos de pernas na escolha, elas não contam (nem para quem joga sentado)
      if (!this.usaPernas) a = { ...a, pernasNoChao: true, pernasAfastadas: false };
      return SOR.poses.verificarPose(a, id);
    },

    acertar(gasto) {
      const P = cfg().PONTOS, base = floor(max(P.min, P.max - (P.porSegundo * gasto) / 1000));
      const ganho = SOR.valer(base, this.data.dificuldade);
      this.pontos += ganho;
      this.certos++;
      this.pressa = 1;
      this.demorou += this.relogio + (this.passo ? 0 : VIRAR_MS);
      this.sala.mostrar(this.passo, true);
      this.sala.clarao('#3dff8b');
      this.sala.festejar(0.7);
      this.sala.letreiro(ELOGIOS[floor(random() * ELOGIOS.length)], 'azul');
      this.elogioAte = performance.now() + ELOGIO_MS;
      this.avatar().acao('toque');
      this.colar('boa', `+${ganho}`);
      som('acerto');
      emitir('sor-movimento', { jogo: 'ritmo' });
      this.atualizarPainel(true);
      this.seguinte(true);
    },

    falhar() {
      this.sala.mostrar(this.passo, false);
      this.sala.rebentar();
      this.sala.clarao('#ff2f4e');
      this.sala.letreiro('TEMPO ESGOTADO!', 'vermelho');
      this.elogioAte = performance.now() + ELOGIO_MS;
      this.tremerAte = performance.now() + 350;
      this.colar('falha', 'BUM!');
      som('erro');
      this.seguinte(false);
    },

    /** Autocolante ao lado do boneco, uma vez de cada lado: nunca tapa as cartas. */
    colar(tipo, texto) {
      const lado = this.passo % 2 ? -1 : 1;
      emitir('sor-flash', { tipo, texto, lado, pos: { x: lado * 0.75, y: 1.15, z: 0 } });
    },

    seguinte(certa) {
      if (this.data.controlo === 'comando') SOR.corpoComando.baixarPernas();
      this.passo++;
      this.ajudado = false;
      this.relogio = 0;
      this.seguro = 0;
      this.sala.segurar(0);
      if (this.passo < this.sequencia.length) { this.sala.vez(this.passo); return; }

      // Nível feito
      const ultimo = this.nivel >= this.niveis;
      this.sala.vez(-1);
      this.sala.tempo(null);
      this.sala.letreiro(ultimo ? 'TERMINASTE!' : certa ? 'MUITO BOM! PREPARA-TE...' : 'FIM DA RONDA! PREPARA-TE...', 'verde');
      if (certa) { this.sala.festejar(2); this.avatar().acao('festejar'); som('perfeito'); }
      if (!ultimo) emitir('sor-flash', { tipo: 'nivel', texto: `NÍVEL ${this.nivel + 1}`, nivel: this.nivel + 1, tema: { id: 'arcada', nome: `${this.nivel + 2} MOVIMENTOS`, emoji: '🕹️' } });
      this.mudarEstado('intervalo', '');
    },

    intervalo() {
      if (this.relogio < cfg().INTERVALO_MS) return;
      if (this.nivel < this.niveis) this.novoNivel(); else this.terminar();
    },

    terminar() {
      const C = cfg(), parte = this.pontos / SOR.valer(this.total * C.PONTOS.max, this.data.dificuldade);
      const estrelas = C.ESTRELAS.filter((e) => parte >= e).length;
      const recorde = SOR.recordes.registar('ritmo', `${this.data.dificuldade}-${this.data.modo}${this.niveis < C.NIVEIS ? '-simples' : ''}`, this.pontos);
      const segundos = this.certos ? `${(this.demorou / this.certos / 1000).toFixed(1).replace('.', ',')} s` : '—';
      if (estrelas) { this.sala.festejar(3); this.avatar().acao('festejar', { ciclo: true }); }
      this.mudarEstado('fim', `Acertaste ${this.certos} de ${this.total} movimentos`, `${this.pontos} pontos`,
        { estrelas, pontos: this.pontos, recorde, dados: [['Movimentos', `${this.certos}/${this.total}`], ['Tempo médio', segundos], ['Dificuldade', this.dif.nome]] });
    },

    /* ======================= Pausas ======================= */
    pausar() {
      if (![...A_CORRER, 'preparar', 'pausa-auto', 'retomar'].includes(this.estado)) return false;
      if (this.estado === 'preparar') { clearTimeout(this.esperaComando); SOR.calibracao.terminar(); }
      this.estadoAntesPausa = ['pausa-auto', 'retomar'].includes(this.estado) ? 'repetir' : this.estado;
      this.mudarEstado('pausa', '');
      return true;
    },

    continuar() {
      if (this.estado !== 'pausa') return;
      this.ultimaPoseT = performance.now();
      const antes = this.estadoAntesPausa;
      if (antes === 'preparar') { this.mudarEstado('preparar', this.mensagem); this.prepararCorpo(); return; }
      if (antes !== 'repetir') { this.mudarEstado(antes, ''); return; }
      this.inicioRetomar = performance.now(); // 3, 2, 1: dá tempo de voltar à posição
      this.mudarEstado('retomar', '3');
    },

    /* ======================= Cada frame ======================= */
    tick(tempo, dt) {
      if (!dt || ['inativo', 'pausa'].includes(this.estado)) return;
      dt = min(dt, 100);
      const C = cfg(), agora = performance.now(), visto = agora - this.ultimaPoseT < C.SEM_JOGADOR_MS;

      if (this.estado === 'repetir' && !visto) {
        this.semJogadorDesde = agora;
        this.pausaPedida = false;
        this.seguro = 0;
        this.mudarEstado('pausa-auto', SOR.camara.porqueNaoVe());
      } else if (this.estado === 'pausa-auto' && visto) {
        this.mudarEstado('repetir', '');
      } else if (this.estado === 'pausa-auto' && !this.pausaPedida && agora - this.semJogadorDesde > C.PAUSA_LONGA_MS) {
        this.pausaPedida = true;
        emitir('sor-pedir-pausa');
        return;
      }
      if (this.estado === 'retomar') {
        const n = ceil((C.CONTAGEM_RETOMAR_MS - (agora - this.inicioRetomar)) / 1000);
        if (n <= 0) this.mudarEstado('repetir', '');
        else if (String(n) !== this.mensagem) this.mudarEstado('retomar', String(n));
      }
      if (A_CORRER.includes(this.estado)) {
        this.relogio += dt;
        this[this.estado](dt);
      }

      const batida = SOR.audio.batidaMenu(); // sem som, as luzes seguem o mesmo andamento
      this.sala.animar(tempo / 1000, dt, batida ?? (tempo / 60000) * SOR.config.SOM.MUSICA_MENU.bpm);
      this.posicionarCamara(tempo / 1000);
    },

    /* ======================= Câmara e painel ======================= */
    /** Abre a câmara o necessário para caberem o letreiro, o ecrã de lado a lado e os pés do boneco. */
    posicionarCamara(t) {
      const { posicao: [x, y, z], topo, lado, chao } = cfg().CAMARA;
      const cam = this.camaraEl.object3D, camara = this.camaraEl.getObject3D('camera');
      const cima = atan((topo.y - y) / (z - topo.z)), baixo = atan((y - chao) / z);
      const altura = max(cima + baixo, 2 * atan(lado.x / (z - lado.z) / camara.aspect));
      const sobra = altura - cima - baixo; // janelas altas: o que sobra vai quase todo para o chão
      camara.fov = (altura * 180) / PI;
      camara.updateProjectionMatrix();
      const treme = performance.now() < this.tremerAte ? 0.09 : 0;
      cam.position.set(x + 0.1 * sin(t * 0.4) + treme * (random() - 0.5), y + treme * (random() - 0.5), z);
      const alvo = new THREE.Vector3(0, y + tan(cima + sobra * 0.35 - altura / 2) * z, 0);
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(alvo));
    },

    atualizarPainel(cresceu = false) {
      const e = this.els;
      e.nivel.textContent = max(1, this.nivel);
      e.pontos.textContent = this.pontos;
      e.dificuldade.textContent = this.dif.nome;
      if (cresceu) { e.pontos.classList.remove('salta'); void e.pontos.offsetWidth; e.pontos.classList.add('salta'); }
    },
  });
})();
