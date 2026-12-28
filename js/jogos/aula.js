/*
 * aula.js — O AQUECIMENTO e os ALONGAMENTOS da sessão guiada (circuito.js): uma aula de ginástica no jardim.
 *
 * Quem ensina está à esquerda e faz o exercício ao ritmo da música; o jogador, à direita, acompanha como
 * num espelho. A voz diz o que é preciso fazer e o círculo ao lado conta as vezes (ou os segundos).
 *
 * Porquê: os jogos pedem movimentos rápidos logo ao começar. Aquecer antes e alongar depois é o que qualquer
 * aula de ginástica para seniores faz, e dá à sessão um princípio, um meio e um fim.
 *
 * Regras:
 *  - Não se perde e não há pressa: cada um faz ao seu ritmo e a vez só conta quando a câmara a vê.
 *  - Sem fazer nada, a voz explica outra vez; se não der (uma dor, um movimento que a câmara não vê), passa-se
 *    ao seguinte sem castigo.
 *  - Sentado não há marcha: todos os exercícios se fazem com os braços e o tronco.
 *
 * O cenário está em jardim.js, a contagem e as pausas em jogo-corpo.js e os tempos em config.js (AULA).
 * Uso:  SOR.aula.parte = 'aquecer' | 'alongar';   <a-entity jogo-aula="ativo: true; modo: sentado"></a-entity>
 */
SOR.aula = {
  parte: 'aquecer',
  /** Nome e cores de cada parte, como os jogos têm em ranking.js. */
  PARTES: {
    aquecer: { id: 'aquecer', nome: 'AQUECIMENTO', curto: 'AQUECER', cor: '#ffb14a', lado: '#cc6f12', musica: 'aula' },
    alongar: { id: 'alongar', nome: 'ALONGAMENTOS', curto: 'ALONGAR', cor: '#6fdc7c', lado: '#35a04a', musica: 'calma' },
  },
  /** A ficha de um jogo, também das duas partes da aula ('aula' = a que está a decorrer). */
  ficha: (id) => SOR.aula.PARTES[id === 'aula' ? SOR.aula.parte : id] || (id === 'bombeiros' ? SOR.bombeiros.FICHA : id === 'passeio' ? SOR.passeio.FICHA : SOR.ranking.JOGOS.find((j) => j.id === id)),
};

(function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, min, max, floor, ceil, atan2 } = Math;
  const $ = (id) => document.getElementById(id);
  const C = () => SOR.config.AULA;
  const { limitar } = SOR.utils;
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const dizer = (texto, chave) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: `aula-${chave}`, repetirMs: 0, prioridade: 2 } }));

  /* ---------------- O corpo de quem ensina ----------------
   * Cada exercício tem mostrar(q, por, k, l): k = 0..1 é a parte da vez e l o lado dela (−1 esquerdo, 1 direito). */
  const suave = (k) => k * k * (3 - 2 * k), parte = (k, a, b) => suave(limitar((k - a) / (b - a), 0, 1));
  const vaiEVem = (k) => parte(k, 0, 0.42) - parte(k, 0.54, 0.96); // 0 → 1 → 0, com uma paragem lá em cima
  /** Braço com a mão neste ângulo (graus: −90 em baixo, 0 para o lado, 90 em cima). */
  function braco(graus) {
    const a = (max(graus, -78) * PI) / 180, b = (graus * PI) / 180, sobe = max(0, graus) / 90;
    return { bracoSup: [cos(a * (1 - 0.3 * sobe)), sin(a * (1 - 0.3 * sobe)), 0.04], anteBraco: [cos(b), sin(b), 0.08] };
  }
  const BAIXO = -84, NA_ANCA = { bracoSup: [0.8, -0.7, -0.1], anteBraco: [-0.7, -0.5, 0.45] };
  const pernas = (l, r) => ({ coxa: [0.05 + l * 0.3 * r, -1, 0], canela: [l * 0.3 * r, -1, 0] });
  const respira = (t) => 0.012 * sin(t * 1.6);

  /* ---------------- O que a câmara tem de ver ----------------
   * ve(d) devolve, nos exercícios que alternam, de que lado é o movimento ('E', 'D' ou null); nos outros, sim ou não. */
  const zonas = (d, e, r) => d.zonas[0] === e && d.zonas[1] === r;
  const EXERCICIOS = {
    marchar: {
      nome: 'MARCHAR', frase: 'Marcha no lugar, a levantar os joelhos', alterna: true,
      ve: ({ analise: a }) => (a.pernaEsqNoAr ? 'E' : a.pernaDirNoAr ? 'D' : null),
      mostrar(q, por, k, l) {
        const a = sin(PI * k);
        q.y = 0.04 * a;
        por((m) => (m === l
          ? { bracoSup: [0.3, -0.9, -0.6 * a], anteBraco: [0.1, -0.5, 0.5], coxa: [0.1, -1 + 0.95 * a, 1.1 * a], canela: [0, -1, -0.2 * a] }
          : { bracoSup: [0.3, -0.9, 0.7 * a], anteBraco: [0.1, 0.1, 0.9] }));
      },
    },
    abrir: {
      nome: 'ABRIR OS BRAÇOS', frase: 'Abre os braços para os lados e baixa-os',
      ve: (d) => zonas(d, 'lado', 'lado'),
      mostrar(q, por, k) { const s = vaiEVem(k); por(() => braco(BAIXO + s * -BAIXO)); },
    },
    alternar: {
      nome: 'UM BRAÇO DE CADA VEZ', frase: 'Levanta um braço, baixa-o e levanta o outro', alterna: true,
      ve: ({ zonas: [e, d] }) => (e === 'cima' && d !== 'cima' ? 'E' : d === 'cima' && e !== 'cima' ? 'D' : null),
      mostrar(q, por, k, l) { const s = vaiEVem(k); q.rz = -l * 0.05 * s; por((m) => braco(m === l ? BAIXO + s * 168 : BAIXO)); },
    },
    inclinar: {
      nome: 'INCLINAR O TRONCO', frase: 'Mãos na cintura: inclina-te para um lado e para o outro', alterna: true,
      ve: ({ tombo }) => (tombo > C().INCLINAR ? 'E' : tombo < -C().INCLINAR ? 'D' : null),
      mostrar(q, por, k, l) { const s = vaiEVem(k) * l; q.rz = -0.3 * s; q.x = 0.1 * s; por((m) => ({ ...NA_ANCA, ...pernas(m, s) })); },
    },
    subir: {
      nome: 'BRAÇOS AO ALTO', frase: 'Sobe os dois braços o mais que conseguires',
      ve: (d) => zonas(d, 'cima', 'cima'),
      mostrar(q, por, k) { const s = vaiEVem(k); q.y = 0.03 * s; por(() => braco(BAIXO + s * 168)); },
    },
    esticarEsq: {
      nome: 'ESTICAR DE LADO', frase: 'Braço esquerdo no ar: inclina-te para a direita e fica',
      ve: ({ zonas: [e, d] }) => e === 'cima' && d !== 'cima',
      mostrar: (q, por, k, l, s, t) => deLado(q, por, -1, s, t),
    },
    esticarDir: {
      nome: 'ESTICAR DE LADO', frase: 'Agora o braço direito: inclina-te para a esquerda e fica',
      ve: ({ zonas: [e, d] }) => d === 'cima' && e !== 'cima',
      mostrar: (q, por, k, l, s, t) => deLado(q, por, 1, s, t),
    },
    peito: {
      nome: 'ABRIR O PEITO', frase: 'Braços bem abertos para os lados. Respira devagar',
      ve: (d) => zonas(d, 'lado', 'lado'),
      mostrar(q, por, k, l, s, t) {
        q.y = respira(t);
        por(() => { const b = braco(BAIXO + s * (6 - BAIXO)); b.bracoSup[2] = b.anteBraco[2] = -0.32 * s; return b; });
      },
    },
    abraco: {
      nome: 'DÁ-TE UM ABRAÇO', frase: 'Cruza os braços à frente e agarra os ombros',
      ve: ({ cruzados }) => cruzados,
      mostrar(q, por, k, l, s, t) {
        q.y = respira(t);
        por((m) => ({ bracoSup: [0.3 - 0.35 * s, -1 + 0.55 * s, 0.75 * s], anteBraco: [0.1 - 1.05 * s, -1 + 1.45 * s, (m < 0 ? 0.42 : 0.3) * s + 0.05] }));
      },
    },
    respirar: {
      nome: 'RESPIRAR FUNDO', frase: 'Sobe os braços a inspirar e baixa-os a expirar',
      ve: (d) => zonas(d, 'cima', 'cima'),
      ler: (k) => (k < 0.48 ? 'INSPIRA…' : 'EXPIRA…'),
      mostrar(q, por, k) { const s = vaiEVem(k); q.y = 0.025 * s; por(() => braco(BAIXO + s * 168)); },
    },
  };
  function deLado(q, por, l, s, t) { // um braço por cima da cabeça e o tronco a tombar para o lado contrário
    q.rz = l * 0.27 * s + 0.01 * sin(t * 1.6); q.x = -l * 0.12 * s;
    por((m) => (m === l ? { ...braco(BAIXO + s * 176), ...pernas(m, -l * s) } : { ...NA_ANCA, ...pernas(m, -l * s) }));
  }

  /** O cfg que jogo-corpo.js pede: a música de cada parte é que muda (a dificuldade aqui não conta). */
  const DIFICULDADES = Object.fromEntries(Object.entries(SOR.config.AULA.BPM).map(([id, bpm]) => [id, { media: { bpm } }]));
  const cfg = () => ({ ...C(), DIFICULDADES: DIFICULDADES[SOR.aula.parte] });

  AFRAME.registerComponent('jogo-aula', {
    ...SOR.jogoDeCorpo({ id: 'aula', estilo: () => SOR.aula.PARTES[SOR.aula.parte].musica, cfg }),

    init() {
      this.avatarEl = $('avatar');
      this.camaraEl = $('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = { painel: $('painel-aula'), parte: $('aula-parte'), nome: $('aula-nome'), frase: $('aula-frase'), conta: $('aula-conta'), numero: $('aula-numero'), de: $('aula-de') };
      this.iniciarBase();
      this.baseReceberPose = this.receberPose;
      this.receberPose = (d) => { this.baseReceberPose(d); this.verCorpo(d); };
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      this.lista = C().EXERCICIOS[SOR.aula.parte][this.data.modo].map(([id, vezes = 0, batidas = 4]) => ({ id, ...EXERCICIOS[id], vezes: vezes && max(3, 2 * Math.round((vezes * SOR.circuito.vezes) / 2)), batidas, feito: 0 }));
      Object.assign(this, { atual: -1, fase: 'espera', pontos: 0, corpo: null, movimentos: 0 });
      this.montar();
      this.els.painel.style.setProperty('--cor', SOR.aula.PARTES[SOR.aula.parte].cor);
      this.els.painel.classList.remove('escondido', 'com-exercicio');
      this.comecarBase();
    },

    montar() {
      const K = C(), avatar = this.avatarEl;
      this.jardim = SOR.jardim.criar({ lado: K.LADO, tarde: SOR.aula.parte === 'alongar' });
      this.efeitos = SOR.premios.efeitos();
      this.grupo.add(this.jardim.g, this.efeitos.g);
      avatar.object3D.visible = true;
      avatar.object3D.position.set(K.LADO, 0.045, 0);
      avatar.components['avatar-pose'].acao(null);
      // A Avó Rosa dá a aula (se for ela a jogar, é o Leo)
      this.professor = document.createElement('a-entity');
      this.professor.setAttribute('avatar-pose', { personagem: SOR.personagens.atual.id === 'avorosa' ? 'leo' : 'avorosa' });
      this.professor.object3D.position.set(-K.LADO, 0.045, 0);
      this.el.appendChild(this.professor);
      this.devolver = SOR.vista.tomar({ fov: K.CAMARA_FOV, near: 0.3, far: 120, ceu: false, chao: '#c9f2b0',
        nevoeiro: { type: 'linear', color: this.jardim.HORIZONTE, near: 16, far: 52 },
        ...(SOR.aula.parte === 'alongar' && { sol: { cor: '#ffd9a0', forca: 2.3 } }) });
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      if (!this.jardim) return;
      this.professor.remove();
      this.jardim.libertar();
      this.efeitos.libertar();
      this.grupo.clear();
      this.jardim = this.efeitos = this.professor = null;
      this.devolver();
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.components['avatar-pose'].acao(null);
    },

    /* ---------------- O que o corpo está a fazer ---------------- */
    verCorpo({ pose, crua, analise, t }) {
      if (!analise || !this.lista) return;
      const M = SOR.medidas, { left_shoulder: oe, right_shoulder: od } = crua, tam = M.tamanho(crua) || 1, meio = (oe.x + od.x) / 2;
      // Cruzados: cada mão passou para o outro lado do peito
      const mao = (lado) => crua[`${lado}_wrist`], e = mao('left'), d = mao('right'), topo = min(oe.y, od.y) - 0.45 * tam, fundo = max(oe.y, od.y) + 0.8 * tam;
      const noPeito = (k) => k && k.confidence >= SOR.config.CONFIANCA_MIN / 2 && k.y > topo && k.y < fundo;
      this.corpo = {
        t, analise,
        zonas: M.zonas(pose, this.corpo ? this.corpo.zonas : ['baixo', 'baixo']),
        tombo: (atan2(oe.y - od.y, oe.x - od.x) * 180) / PI, // positivo = inclinado para a esquerda do jogador
        cruzados: !!noPeito(e) && !!noPeito(d) && e.x < meio + 0.12 * tam && d.x > meio - 0.12 * tam && d.x - e.x > -0.05 * tam,
      };
    },

    /* ---------------- Exercícios ---------------- */
    seguinte(tj) {
      this.atual++;
      const x = this.lista[this.atual];
      if (!x) { this.terminar(); return; }
      this.fase = 'explica';
      this.desde = tj;
      this.inicio = ceil(tj / this.msBatida) * this.msBatida; // o movimento começa numa batida
      Object.assign(this, { ultimoLado: null, livre: false, visto: 0, ultimaVez: null, ajudado: false, seguro: 0 });
      const { els } = this, { nome } = SOR.aula.PARTES[SOR.aula.parte];
      els.parte.textContent = `${nome} · ${this.atual + 1} de ${this.lista.length}`;
      els.nome.textContent = x.nome;
      els.frase.textContent = x.frase;
      els.painel.classList.add('com-exercicio');
      els.painel.classList.remove('feito');
      this.contar();
      dizer(`${x.frase}.`, `ex-${x.id}`);
    },

    /** O círculo: quantas vezes já foram (ou quantos segundos faltam). */
    contar(cresceu = false) {
      const x = this.lista[this.atual], { conta, numero, de } = this.els, falta = ceil((C().SEGURAR_MS - this.seguro) / 1000);
      numero.textContent = x.vezes ? x.feito : max(0, falta);
      de.textContent = x.vezes ? `de ${x.vezes}` : falta === 1 ? 'segundo' : 'segundos';
      conta.style.setProperty('--feito', x.vezes ? x.feito / x.vezes : this.seguro / C().SEGURAR_MS);
      if (cresceu) { conta.classList.remove('salta'); void conta.offsetWidth; conta.classList.add('salta'); }
    },

    /** Vezes: conta quando o movimento aparece, e só volta a contar depois de o desfazer (ou de mudar de lado). */
    verVezes(x, tj) {
      const agora = x.ve(this.corpo), lado = x.alterna ? agora : agora ? 'sim' : null;
      if (lado === this.quase) this.visto++; else { this.quase = lado; this.visto = 1; } // (duas imagens iguais: uma só pode ser engano)
      if (this.visto < 2) return;
      if (!lado) { this.livre = true; return; }
      if (!this.livre && (!x.alterna || lado === this.ultimoLado)) return;
      this.livre = false;
      this.ultimoLado = lado;
      this.ultimaVez = tj;
      x.feito++;
      this.pontos += C().PONTOS.vez;
      this.movimento();
      som(x.feito % 4 ? 'confirmar' : 'boa');
      this.efeitos.estalar({ x: C().LADO, y: 1.75, z: 0.2 }, [SOR.aula.PARTES[SOR.aula.parte].cor, '#ffffff'], 7, 0.8);
      this.contar(true);
      if (x.feito === x.vezes - 2 && x.vezes > 5) dizer('Muito bem! Só mais duas vezes.', 'quase');
    },
    /** Segurar: o tempo só anda enquanto se está na posição. */
    verSegurar(x, dt, tj) {
      if (!x.ve(this.corpo)) return;
      const antes = ceil(this.seguro / 1000);
      this.seguro += dt;
      this.ultimaVez = tj;
      if (ceil(this.seguro / 1000) === antes) return;
      x.feito = min(1, this.seguro / C().SEGURAR_MS);
      this.pontos += C().PONTOS.segundo;
      if (antes % 3 === 0) this.movimento();
      this.contar(true);
    },
    movimento() { this.movimentos++; document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'aula' } })); },

    exercicio(dt, tj, agora) {
      const K = C(), x = this.lista[this.atual], passou = tj - this.desde;
      if (this.fase === 'espera') { if (tj > K.BATIDAS_CONTAGEM * this.msBatida + K.BOAS_VINDAS_MS * (SOR.circuito.vezes < 1 ? 1.8 : 1)) this.seguinte(tj); return; }
      if (this.fase === 'feito') { if (passou > K.FEITO_MS) this.seguinte(tj); return; }
      if (this.fase === 'explica' && passou > K.EXPLICAR_MS) this.fase = 'faz';
      if (this.corpo && agora - this.corpo.t < 400) { if (x.vezes) this.verVezes(x, tj); else this.verSegurar(x, dt, tj); }
      if (x.ler) this.els.frase.textContent = this.fase === 'faz' ? x.ler(this.vez().k) : x.frase;
      if (x.vezes ? x.feito >= x.vezes : this.seguro >= K.SEGURAR_MS) { this.acabar(x, tj, true); return; }

      const parado = tj - (this.ultimaVez === null ? this.desde + K.EXPLICAR_MS : this.ultimaVez);
      const limite = K.EXPLICAR_MS + K.FOLGA * (x.vezes ? x.vezes * x.batidas * this.msBatida : K.SEGURAR_MS * 1.4);
      if (parado > K.AJUDA_MS && !this.ajudado) { this.ajudado = true; dizer(`Faz como a pessoa do lado. ${x.frase}.`, `ajuda-${x.id}`); }
      if (passou > limite || parado > 2 * K.AJUDA_MS) this.acabar(x, tj, x.feito >= (x.vezes || 1) * 0.6);
    },
    acabar(x, tj, bem) {
      this.fase = 'feito';
      this.desde = tj;
      if (!x.vezes) x.feito = min(1, this.seguro / C().SEGURAR_MS);
      this.els.painel.classList.toggle('feito', bem);
      if (bem) {
        som('perfeito');
        this.efeitos.estalar({ x: C().LADO, y: 1.5, z: 0.3 }, ['#ffd23f', '#ffffff', '#ff8fc8'], 20, 1.3);
        dizer(['Muito bem!', 'Isso mesmo!', 'Boa!', 'Está ótimo!'][this.atual % 4], 'bem');
      } else dizer('Não faz mal. Vamos ao seguinte.', 'passar');
    },

    /** Em que vez vai quem ensina: k = 0..1 desta vez, l = o lado dela. */
    vez() {
      const x = this.lista[this.atual], u = max(0, (this.tj - this.inicio) / (x.batidas * this.msBatida)), n = floor(u);
      return { k: u - n, l: n % 2 ? 1 : -1 };
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo' || !this.jardim) return;
      dt = min(dt, 100);
      const agora = performance.now(), tj = (this.tj = this.avancar(agora)), t = tempo / 1000, batida = this.t0 === null ? tempo / this.msBatida : tj / this.msBatida;
      this.enquadrar();
      if (this.estado === 'pausa') return;
      if (this.estado === 'jogar') this.exercicio(dt, tj, agora);
      this.ensinar();
      this.jardim.animar(t, batida);
      this.efeitos.animar(dt);
    },

    ensinar() {
      const av = this.professor && this.professor.components['avatar-pose'];
      if (!av || !av.raiz) return;
      const x = this.estado === 'jogar' && ['explica', 'faz'].includes(this.fase) ? this.lista[this.atual] : null;
      const faz = x ? 'ensinar' : this.estado === 'fim' || this.fase === 'feito' ? 'festejar' : 'acenar';
      if (av.emAcao() !== faz) {
        av.acao(faz, { ciclo: true, mover: (q, por) => {
          const y = this.lista && this.lista[this.atual];
          if (!y) return;
          const { k, l } = this.vez();
          y.mostrar(q, por, k, l, suave(limitar((this.tj - this.inicio) / 1500, 0, 1)), performance.now() / 1000);
        } });
      }
    },

    /** A câmara recua o que for preciso para os dois caberem em janelas estreitas. */
    enquadrar() {
      const K = C(), cam = this.camaraEl.object3D, { aspect } = this.camaraEl.getObject3D('camera'), [x, y, z] = K.CAMARA, [ax, ay, az] = K.CAMARA_ALVO;
      const longe = max(1, (K.LADO + 1.15) / (z * Math.tan((K.CAMARA_FOV * PI) / 360) * aspect));
      cam.position.set(x, y, z * longe);
      cam.lookAt(2 * x - ax, 2 * y - ay, 2 * z * longe - az); // (as câmaras olham para −z: aponta-se o lado contrário)
    },

    /* ---------------- Fim ---------------- */
    terminar() {
      if (SOR.audio) SOR.audio.pararRitmo();
      const K = C(), feitos = this.lista.reduce((s, x) => s + min(1, x.feito / (x.vezes || 1)), 0), taxa = feitos / this.lista.length, estrelas = K.ESTRELAS.filter((e) => taxa >= e).length;
      const completos = this.lista.filter((x) => x.feito >= (x.vezes || 1)).length, alongar = SOR.aula.parte === 'alongar';
      this.els.painel.classList.remove('com-exercicio');
      if (estrelas) { som('ovacao'); this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true }); }
      const titulo = !estrelas ? 'COM CALMA!' : alongar ? 'BEM ESTICADO!' : 'JÁ ESTÁS QUENTE!';
      this.mudarEstado('fim', !estrelas ? 'Não faz mal, cada um faz o que pode.' : alongar ? 'Alongamentos feitos!' : 'Já estás quente!', '',
        { estrelas, pontos: this.pontos, titulo, recorde: { melhor: 0, novo: false }, nota: `${completos} de ${this.lista.length} exercícios completos`,
          dados: [['Exercícios', `${completos}/${this.lista.length}`], ['Movimentos', this.movimentos]] });
    },
  });
})();
