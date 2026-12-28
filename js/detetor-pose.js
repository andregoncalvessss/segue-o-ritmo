/*
 * detetor-pose.js — Corre o MoveNet (via ml5.bodyPose) sobre o vídeo e
 * publica o resultado para o resto do jogo.
 *
 * Comunicação por EVENTOS: a cada deteção é disparado no `document` o evento
 *   'sor-pose'  com  detail = { pose, crua, analise, t, largura, altura }
 *   (crua = o que a câmara viu; pose = com os braços adaptados ao jogador, se ele o pediu: amplitude.js)
 * (e 'sor-jogador' quando outra pessoa se põe à frente e passa a ser ela a jogar).
 * Qualquer módulo (boneco, mini jogo, menu) só tem de o escutar. Assim os
 * módulos não dependem uns dos outros e podem ser testados em separado.
 *
 * Três ajudas ao modelo, para jogar bem a 3 ou 4 metros da câmara (medidas com um manequim 3D):
 *   - ajustarZona(): só se analisa a parte da imagem onde está o jogador, que assim fica maior;
 *   - segundo olhar: se um braço ou uma perna se vir mal, analisa-se também a imagem toda e
 *     fica-se com o melhor de cada uma (malVistas() e juntar());
 *   - deFrente(): se o modelo achar que está a ver as costas, os lados trocados voltam ao sítio.
 *
 * No jogo a dois (bombeiros.js) seguem-se duas pessoas ao mesmo tempo: com aDois = true publica-se também
 *   'sor-dupla'  com  detail = { pessoas: [quem está à esquerda no ecrã, quem está à direita], t, largura, altura }
 * (null no lugar de quem não se vê). O modelo já vê várias pessoas de uma vez, por isso não custa mais.
 *
 * Com mais gente na imagem (a assistir, a passar por trás), joga quem está à frente e ao centro, e a
 * partir daí segue-se sempre essa pessoa: ver obterPosePrincipal() e vigiar().
 */
SOR.detetorPose = {
  BRACOS: [['left_elbow', 'left_wrist'], ['right_elbow', 'right_wrist']],
  PERNAS: ['left_knee', 'right_knee', 'left_ankle', 'right_ankle'],

  modelo: null,
  video: null,
  ultimo: null,        // último detail publicado
  /** Quanto demora, em média, desde que chega uma imagem da câmara até se saber a pose (ms). */
  get demora() { return this._duracao; },
  /** Atraso a mais (ou a menos) deste computador em relação ao normal, em ms. Os jogos de ritmo juntam-no ao seu ATRASO_MS,
   *  para quem acerta na batida não perder o "NO TEMPO!" por ter um portátil mais lento. */
  get atrasoAMais() {
    const { DETECAO_NORMAL_MS, ATRASO_MAX_MS } = SOR.config.CAMARA;
    if (this.demoraFora && SOR.oculos.ativo) return SOR.utils.limitar(this.demoraFora + 40 - DETECAO_NORMAL_MS, 0, ATRASO_MAX_MS); // (vem de outro computador, pela rede)
    return this.aCorrer && this._duracao ? SOR.utils.limitar(this._duracao - DETECAO_NORMAL_MS, -DETECAO_NORMAL_MS / 2, ATRASO_MAX_MS) : 0;
  },
  /** Tempo a mais que os jogos dão antes de dizerem que se falhou (ms): num computador lento, o que se fez a horas chega tarde.
   *  É o atraso a mais e, em média, meio intervalo entre duas análises. */
  get folga() {
    if (!this.aCorrer) return Math.max(0, this.atrasoAMais);
    const intervalo = this.deteccoesPorSeg > 0 ? 1000 / this.deteccoesPorSeg : 33;
    return SOR.utils.limitar(this.atrasoAMais + Math.max(0, intervalo - 40) / 2, 0, SOR.config.CAMARA.FOLGA_MAX_MS);
  },
  deteccoesPorSeg: 0,  // medido, para mostrar no debug
  zona: null,          // parte da imagem que se analisa { x, y, lado } em px do vídeo; null = toda
  _perdidas: 0,        // imagens seguidas sem ver o jogador
  _duracao: 0,         // quanto demora uma análise (ms, média)
  _emVao: 0,           // segundos olhares seguidos que não serviram de nada
  _jogador: null,      // quem se está a seguir: o seu sítio (ver sitio()) e quando se viu (t)
  acompanhado: false,  // há alguém tão perto do jogador que as mãos dos dois se confundem
  _substituto: false,  // entrou outra pessoa a meio de um jogo, porque o jogador desapareceu
  _proximaVigia: 0,
  _aFrente: 0,         // vigias seguidas com alguém à frente do jogador
  aDois: false,        // jogo a dois: ver escolherDois()
  _par: [null, null],  // os sítios dos dois jogadores (como _jogador)
  aJogar: () => false, // a meio de um jogo não se troca de jogador (definido no main.js)

  enderecoModelo() { return new URL(SOR.config.CAMARA.MODELO, document.baseURI).href; },

  /**
   * Vai buscar o ml5 (5 MB). Quem o usa é o worker: a página só o descarrega e entrega-lho, por isso abre mais depressa do que
   * se o carregasse num <script>, e quem não precisa da câmara (?demo, ?oculos) nem o descarrega. Pede-se logo ao abrir, para
   * vir a caminho enquanto se dá a permissão da câmara.
   */
  buscarML5() {
    if (!this._ml5) { // (e o modelo, para já estar no computador quando o worker o pedir)
      const modelo = this.enderecoModelo();
      fetch(modelo).then((r) => r.json()).then((j) => Promise.all(j.weightsManifest[0].paths.map((p) => fetch(new URL(p, modelo)).then((r) => r.arrayBuffer())))).catch(() => { /* o worker trata disso */ });
    }
    this._ml5 = this._ml5 || fetch(SOR.config.CAMARA.ML5)
      .then((r) => { if (!r.ok) throw new Error('ml5: ' + r.status); return r.blob(); })
      .catch((e) => { this._ml5 = null; throw e; }); // (da próxima vez tenta outra vez)
    return this._ml5;
  },

  /**
   * Carrega o modelo e começa a deteção contínua. Corre num Web Worker
   * (detetor-trabalhador.js), para não travar o jogo; se o browser não deixar,
   * corre na própria página, como antes.
   */
  async iniciar(video) {
    this.video = video;
    try {
      this.modelo = await this.criarTrabalhador();
    } catch (erro) {
      console.warn('Deteção na página (sem worker):', erro.message);
      this.modelo = await this.criarNaPagina();
    }
    this.retomar(video);
  },

  /** Deteção num worker: devolve { analisar(video, zona) → poses } (sem zona, a imagem toda). */
  criarTrabalhador() {
    return new Promise((resolver, rejeitar) => {
      if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) {
        throw new Error('browser sem suporte');
      }
      const w = new Worker('js/detetor-trabalhador.js?v=3');
      const desistir = (mensagem) => { clearTimeout(limite); w.terminate(); rejeitar(new Error(mensagem)); };
      const limite = setTimeout(() => desistir('demorou demasiado a carregar'), 30000);
      let pendente = null, vezes = 0, respondeu = false; // (a primeira análise demora mais: o modelo ainda se está a preparar)
      w.onerror = (e) => { if (pendente) pendente.rejeitar(new Error(e.message)); else desistir(e.message || 'erro no worker'); };
      w.onmessage = ({ data }) => {
        if (data.tipo === 'pronto') {
          clearTimeout(limite);
          resolver({
            recorta: true,
            terminar: () => w.terminate(),
            analisar: async (video, zona) => {
              // O modelo trabalha a 256 px: enviar a imagem já pequena dá o mesmo resultado e é mais leve
              const z = zona ? { ...zona, l: zona.lado, a: zona.lado } : { x: 0, y: 0, l: video.videoWidth, a: video.videoHeight };
              const escala = 256 / Math.max(z.l, z.a);
              const largura = Math.round(z.l * escala), altura = Math.round(z.a * escala);
              const imagem = await createImageBitmap(video, z.x, z.y, z.l, z.a, { resizeWidth: largura, resizeHeight: altura, resizeQuality: 'medium' });
              let relogio;
              const poses = await new Promise((r, x) => {
                // (se a placa gráfica encravar, o worker nunca responde: sem limite, o jogo ficava à espera para sempre)
                relogio = setTimeout(() => x(new Error('o worker não respondeu')), respondeu ? SOR.config.CAMARA.RESPOSTA_MS : SOR.config.CAMARA.RESPOSTA_MS * 5);
                pendente = { resolver: r, rejeitar: x };
                w.postMessage({ tipo: 'analisar', imagem, t: performance.now(), vez: ++vezes }, [imagem]);
              }).finally(() => { clearTimeout(relogio); pendente = null; });
              respondeu = true;
              return this.prepararPoses(poses, z.l / largura, z.a / altura, z.x, z.y);
            },
          });
        } else if (data.tipo === 'poses') {
          if (pendente && (data.vez === undefined || data.vez === vezes)) pendente.resolver(data.poses); // (uma resposta atrasada já não interessa)
        } else if (pendente) pendente.rejeitar(new Error(data.mensagem));
        else desistir(data.mensagem);
      };
      // O ml5 vem de outro site e nem sempre o worker o pode importar diretamente: recebe uma cópia local.
      this.buscarML5()
        .then((b) => w.postMessage({ tipo: 'iniciar', modelo: this.enderecoModelo(), ml5: URL.createObjectURL(new Blob([b], { type: 'text/javascript' })) }))
        .catch((e) => desistir(e.message));
    });
  },

  /** Deteção na página (alternativa): o mesmo modelo do ml5, sem worker. */
  async criarNaPagina() {
    // Sem p5, ml5.bodyPose() devolve uma Promise (confirmado no ml5 1.5.1).
    // Por precaução, aceitamos também um objeto com .ready.
    if (!window.ml5) await new Promise((r, x) => document.head.append(Object.assign(document.createElement('script'), { src: SOR.config.CAMARA.ML5, onload: r, onerror: () => x(new Error('o ml5 não carregou')) })));
    const pedir = async (opcoes) => {
      let m = ml5.bodyPose('MoveNet', opcoes);
      if (m && typeof m.then === 'function') m = await m;
      else if (m && m.ready) await m.ready;
      return m;
    };
    const m = await pedir({ modelUrl: this.enderecoModelo() }).catch(() => pedir());
    return {
      analisar: async (video) => this.prepararPoses(await m.model.estimatePoses(video),
        video.videoWidth / video.width, video.videoHeight / video.height),
    };
  },

  /** Formato usado no jogo (o mesmo do ml5): confidence em vez de score e pose.nose, pose.left_wrist… */
  prepararPoses(poses, ex, ey, x0 = 0, y0 = 0) {
    for (const p of poses) {
      for (const k of p.keypoints) {
        k.x = x0 + k.x * ex;
        k.y = y0 + k.y * ey;
        k.confidence = k.score;
        p[k.name] = k;
      }
    }
    return poses;
  },

  /**
   * Espera por uma imagem nova da câmara. O ecrã refresca 60 ou 120 vezes por segundo e a
   * câmara só dá umas 30 imagens: analisar a mesma duas vezes só gastava placa gráfica.
   * (Ao fim de 100 ms avança na mesma, para nunca ficar preso.)
   */
  imagemNova(video) {
    return new Promise((r) => {
      const limite = setTimeout(r, 100);
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(() => { clearTimeout(limite); r(); });
      else { clearTimeout(limite); setTimeout(r, 33); }
    });
  },

  /** Ciclo de deteção: uma análise de cada vez, sempre com a imagem mais recente. */
  async ciclo(vez) {
    let contagem = 0, falhas = 0;
    let inicioJanela = performance.now();
    while (vez === this._vez) {
      await this.imagemNova(this.video);
      if (vez !== this._vez) return;
      let pose;
      try {
        if (this.video.readyState < 2) continue;
        pose = this.aDois ? await this.olharDois() : await this.olhar();
        falhas = 0;
      } catch (erro) {
        if (vez !== this._vez) return; // a câmara desligou-se a meio
        console.warn('Falha na deteção:', erro.message);
        // Falhas seguidas no worker (ex.: a placa gráfica reiniciou): passa para a página
        if (++falhas === 5 || (falhas === 2 && /não respondeu/.test(erro.message))) {
          if (this.modelo.terminar) this.modelo.terminar();
          this.modelo = await this.criarNaPagina();
        }
        continue;
      }
      if (vez !== this._vez) return; // parou enquanto analisava: ignora o resultado
      const t = performance.now();
      contagem++;
      this.analises++; // (ver desempenho.js)
      if (t - inicioJanela >= 1000) {
        this.deteccoesPorSeg = (contagem * 1000) / (t - inicioJanela);
        contagem = 0;
        inicioJanela = t;
      }
      if (Array.isArray(pose)) { if (this.aDois) this.publicarDois(pose, t); continue; }
      this.ajustarZona(pose);
      this.publicar(pose, t);
    }
  },

  /** Analisa a imagem atual da câmara e devolve a pose do jogador (ou null). */
  async olhar() {
    const agora = performance.now(), zona = this.zona;
    let todas = await this.modelo.analisar(this.video, zona);
    this._duracao = SOR.utils.lerp(this._duracao, performance.now() - agora, 0.1);
    const pose = this.deFrente(this.obterPosePrincipal(todas, agora)), eu = this.sitio(pose);
    this.acompanhado = !!eu && todas.some((p) => {
      const s = p !== pose && this.sitio(p);
      return s && s.confianca > 0.3 && s.tronco > eu.tronco * 0.4 && Math.abs(s.x - eu.x) < eu.tronco * 2.2;
    });
    // Segundo olhar, à imagem toda. Num computador lento não se faz; e se não estiver a servir de nada
    // (um braço tapado, as pernas atrás de uma mesa), só se faz de vez em quando.
    const mal = zona && this.malVistas(pose) && this._duracao <= SOR.config.SEGUNDO_OLHAR.DURACAO_MAX_MS &&
      !(this._emVao >= 8 && this._emVao++ % 6);
    const vigia = agora >= this._proximaVigia && (this._substituto || !this.aJogar());
    if (zona && (mal || vigia)) todas = await this.modelo.analisar(this.video, null);
    if (vigia) {
      this._proximaVigia = agora + SOR.config.JOGADOR.VIGIA_MS;
      if (this.vigiar(todas)) return this.deFrente(this.obterPosePrincipal(todas, agora));
    }
    if (!mal) return pose;
    const outra = eu ? this.quemEsta(todas, eu, 0.6) : this.obterPosePrincipal(todas, agora);
    const [melhor, serviu] = this.juntar(pose, this.deFrente(outra), todas.filter((p) => p !== outra));
    this._emVao = serviu ? 0 : this._emVao + 1;
    return melhor;
  },

  /** As partes do corpo que se veem mal: { bracos: [pontos de cada um], pernas }, ou null se está tudo bem. */
  malVistas(pose) {
    if (!pose) return { bracos: [], pernas: false };
    const { BRACOS_MIN, PERNAS_MIN } = SOR.config.SEGUNDO_OLHAR;
    const pior = (nomes) => Math.min(...nomes.map((k) => (pose[k] ? pose[k].confidence : 0)));
    const bracos = this.BRACOS.filter((b) => pior(b) < BRACOS_MIN), pernas = pior(this.PERNAS) < PERNAS_MIN;
    return bracos.length || pernas ? { bracos, pernas } : null;
  },

  /**
   * Junta dois olhares ao mesmo jogador: cada braço mal visto passa a ser o do olhar que o vê melhor;
   * as pernas só se trocam se o outro olhar as vir e este não, ou se vir uma levantada que escapou a
   * este (é quando se levanta que uma perna se vê mal). `gente` são as outras pessoas que estão na
   * imagem. Se uma delas tiver uma mão (ou um pé, ou um joelho) no sítio do ponto novo ou do antigo, o
   * modelo baralhou as duas pessoas, e fica o antigo. Devolve [pose, serviu?].
   */
  juntar(pose, outra, gente = []) {
    if (!pose || !outra) return [pose || outra, !!outra];
    const mal = this.malVistas(pose), perto = 0.25 * (this.sitio(outra) || { tronco: 0 }).tronco;
    const alheio = (k) => gente.some((p) => ['left_', 'right_'].some((lado) => {
      const q = p[lado + k.split('_')[1]];
      return q && q.confidence > 0.1 && [outra[k], pose[k]].some((meu) => Math.hypot(q.x - meu.x, q.y - meu.y) < perto);
    }));
    const trocar = (nomes) => { for (const k of nomes) { const { x, y, confidence } = outra[k]; Object.assign(pose[k], { x, y, confidence }); } };
    const pior = (p, nomes) => Math.min(...nomes.map((k) => p[k].confidence));
    let serviu = false;
    for (const braco of mal.bracos) if (pior(outra, braco) > pior(pose, braco) + 0.05 && !alheio(braco[1])) { trocar(braco); serviu = true; }
    if (mal.pernas && !this.PERNAS.some(alheio)) {
      const a = SOR.poses.subidaPernas(pose), b = SOR.poses.subidaPernas(outra);
      if (b !== null && (a === null || (Math.abs(b) > 1 && Math.abs(a) <= 1))) { trocar(this.PERNAS); serviu = true; }
    }
    return [pose, serviu];
  },

  /**
   * O jogador está sempre virado para o ecrã: na imagem, o seu lado esquerdo fica à direita. De longe
   * ou com pouca luz, o modelo às vezes julga que o vê de costas e troca os lados do corpo todo.
   * (De lado, com os ombros quase sobrepostos, não se mexe em nada.)
   */
  deFrente(pose) {
    const e = pose && pose.left_shoulder, d = pose && pose.right_shoulder;
    if (!e || !d || !pose.left_hip || !pose.right_hip) return pose;
    const tronco = Math.abs(pose.left_hip.y + pose.right_hip.y - e.y - d.y) / 2;
    if (e.x - d.x > -0.3 * tronco || pose.left_hip.x > pose.right_hip.x) return pose;
    for (const k of pose.keypoints) {
      if (k.name.startsWith('left_')) k.name = k.name.replace('left_', 'right_');
      else if (k.name.startsWith('right_')) k.name = k.name.replace('right_', 'left_');
      pose[k.name] = k;
    }
    return pose;
  },

  /**
   * Escolhe a parte da imagem a analisar a seguir: um quadrado à volta do jogador, com 6,4 troncos de
   * lado (cabem os braços no ar, os braços abertos e um passo ao lado). O modelo reduz o que recebe a
   * 256 px: com a imagem toda, quem está a 3 m fica com uns 100 px de altura e os joelhos perdem-se.
   * O quadrado só muda quando o jogador sai do meio dele. Sem jogador, volta a procurar na imagem
   * toda; perto da câmara (menos de uns 2 m) também a usa toda, porque aí já se vê bem.
   */
  ajustarZona(pose) {
    if (!SOR.config.RECORTAR || !this.modelo.recorta) { this.zona = null; return; }
    const s = this.sitio(pose);
    if (!s || s.confianca < 0.3) {
      if (++this._perdidas > 4) this.zona = null; // (numa falha curta ainda lá está)
      return;
    }
    this._perdidas = 0;
    const { limitar } = SOR.utils, w = this.video.videoWidth, h = this.video.videoHeight;
    const { x, tronco } = s;
    if (tronco * 4 > Math.min(w, h)) { this.zona = null; return; }
    const lado = Math.round(limitar(tronco * 6.4, h * 0.4, Math.min(w, h)));
    const y = s.y + tronco * 0.8;
    const z = this.zona;
    if (z && Math.abs(x - z.cx) < z.lado * 0.06 && Math.abs(y - z.cy) < z.lado * 0.06 && Math.abs(lado - z.lado) < z.lado * 0.15) return;
    this.zona = { cx: x, cy: y, lado, x: Math.round(limitar(x - lado / 2, 0, w - lado)), y: Math.round(limitar(y - lado / 2, 0, h - lado)) };
  },

  /** Pára a deteção (modo comando: o corpo deixa de contar). */
  parar() {
    this._vez = (this._vez || 0) + 1; // o ciclo que está a correr termina sozinho
    this.aCorrer = false;
    this._jogador = this.zona = null;
    this.acompanhado = false;
  },

  /** (Re)começa a deteção sobre o vídeo (também depois de a câmara voltar a ligar). */
  retomar(video) {
    this.video = video;
    this._vez = (this._vez || 0) + 1;
    this.aCorrer = true;
    this.analises = 0;
    this.ciclo(this._vez);
  },

  /** Publica uma pose (também usado pelo simulador). */
  publicar(pose, t, origem = 'camara') {
    // Modo comando nos jogos de corpo: quem manda é o "corpo" gerado pelo telemóvel
    // (corpo-comando.js); as poses da câmara (e do simulador) são ignoradas.
    // Com óculos de realidade virtual, são as mãos e a cabeça de quem os tem (oculos.js).
    const dosOculos = origem === 'oculos', doComando = origem === 'comando' || dosOculos; // (o corpo não vem da câmara)
    if (SOR.oculos && SOR.oculos.ativo ? !dosOculos : !doComando && SOR.corpoComando && SOR.corpoComando.ativo) return;
    const crua = pose;
    if ((!doComando || dosOculos) && SOR.amplitude && !this.aDois) pose = SOR.amplitude.aplicar(pose);
    const analise = pose ? SOR.poses.analisarPose(pose, this.ultimo && this.ultimo.analise) : null;
    this.ultimo = {
      pose,
      crua,
      analise,
      t,
      largura: this.video && !doComando ? this.video.videoWidth : SOR.config.CAMARA.largura,
      altura: this.video && !doComando ? this.video.videoHeight : SOR.config.CAMARA.altura,
    };
    document.dispatchEvent(new CustomEvent('sor-pose', { detail: this.ultimo }));
  },

  /* ---------------- Dois jogadores ao mesmo tempo ---------------- */
  /** Analisa a imagem toda (os dois podem estar longe um do outro) e devolve [esquerda, direita]. */
  async olharDois() {
    const inicio = performance.now();
    this.zona = null;
    const todas = await this.modelo.analisar(this.video, null);
    this._duracao = SOR.utils.lerp(this._duracao, performance.now() - inicio, 0.1);
    return this.escolherDois(todas, inicio).map((p) => this.deFrente(p));
  },

  /**
   * Os dois jogadores: quem já lá estava fica com o seu lugar e um lugar vazio é da pessoa que está mais perto da
   * câmara (quem está a ver, lá atrás, aparece muito mais pequeno). O da esquerda é sempre o que aparece à
   * esquerda no ecrã, que é um espelho: na imagem da câmara está à direita.
   */
  escolherDois(poses, t) {
    const { PERDIDO_MS } = SOR.config.JOGADOR, par = [null, null];
    const visto = (p) => this.sitio(p), perto = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.5 * Math.max(a.tronco, b.tronco);
    let livres = poses.filter((p) => visto(p) && visto(p).confianca >= 0.2);
    const sentar = (i, p) => { par[i] = p; livres = livres.filter((q) => q !== p && !perto(visto(q), visto(p))); }; // (às vezes o modelo vê a mesma pessoa duas vezes)
    this._par.forEach((j, i) => {
      if (j && t - j.t > PERDIDO_MS) this._par[i] = null;
      const p = this._par[i] && this.quemEsta(livres, j, 0.9);
      if (p) sentar(i, p);
    });
    for (const i of [0, 1]) {
      if (par[i] || this._par[i]) continue;
      const outro = par[1 - i], maior = livres.sort((a, b) => visto(b).tronco - visto(a).tronco)[0];
      if (maior && (!outro || visto(maior).tronco > 0.45 * visto(outro).tronco)) sentar(i, maior);
    }
    if (par[0] && par[1] ? visto(par[1]).x - visto(par[0]).x > 0.3 * visto(par[0]).tronco : false) { par.reverse(); this._par.reverse(); }
    return par;
  },

  /** Publica as duas pessoas (também usado pelo simulador). A da esquerda vai também no 'sor-pose' do costume. */
  publicarDois(par, t) {
    this._par = par.map((p, i) => (p ? { ...this.sitio(p), t } : this._par[i]));
    this.publicar(par[0] || par[1], t); // (nos menus, aponta quem lá estiver)
    const { largura, altura } = this.ultimo;
    document.dispatchEvent(new CustomEvent('sor-dupla', { detail: { pessoas: par, t, largura, altura } }));
  },

  /** Liga ou desliga os dois jogadores. */
  jogarADois(sim) {
    if (sim === this.aDois) return;
    this.aDois = sim;
    this._par = [null, null];
    this._jogador = this.zona = null;
    this.acompanhado = false;
  },

  /* ---------------- Quem está a jogar? ---------------- */
  /**
   * Onde está uma pessoa e que tamanho tem, em px do vídeo: o meio dos ombros, a largura deles, a altura
   * até às ancas (0 se não se veem) e o "tronco", a maior das duas. Null se os ombros não se veem.
   * `confianca` é a do ombro que se vê pior: de muito perto, ou com pouca luz, pode ser baixa.
   */
  sitio(pose) {
    const e = pose && pose.left_shoulder, d = pose && pose.right_shoulder;
    const confianca = e && d ? Math.min(e.confidence, d.confidence) : 0;
    if (confianca < SOR.config.CONFIANCA_MIN) return null;
    const ancas = [pose.left_hip, pose.right_hip].filter((k) => k && k.confidence >= 0.3);
    const x = (e.x + d.x) / 2, y = (e.y + d.y) / 2, ombros = Math.abs(e.x - d.x);
    const altura = ancas.length ? Math.max(0, ancas.reduce((s, k) => s + k.y, 0) / ancas.length - y) : 0;
    return { x, y, ombros, altura, tronco: Math.max(ombros, altura), confianca };
  },

  /**
   * Os dois sítios têm um tamanho parecido? Compara-se a mesma medida nos dois: a altura ou, se as ancas
   * não se virem, os ombros, com mais folga (com os braços no ar, o modelo vê-os mais juntos).
   */
  parecidos(a, b, [menor, maior]) {
    const alturas = a.altura && b.altura, vezes = alturas ? a.altura / b.altura : a.ombros / Math.max(1, b.ombros);
    return vezes >= (alturas ? menor : menor * 0.75) && vezes <= (alturas ? maior : maior / 0.75);
  },

  /**
   * A pessoa que está num sítio (até `alcance` troncos de distância e com um tamanho parecido), ou null.
   * Quando se vê mal, as medidas não dizem nada: basta estar no sítio.
   */
  quemEsta(poses, onde, alcance) {
    let melhor = null, perto = alcance * onde.tronco;
    for (const p of poses) {
      const s = this.sitio(p);
      if (!s || (s.confianca >= 0.3 && !this.parecidos(s, onde, SOR.config.JOGADOR.TAMANHO))) continue;
      const d = Math.hypot(s.x - onde.x, s.y - onde.y);
      if (d < perto) { perto = d; melhor = p; }
    }
    return melhor;
  },

  /** Quanto uma pessoa "está à frente": quem joga está mais perto da câmara (maior) e mais ao centro. */
  destaque(s) {
    const meio = (this.video ? this.video.videoWidth : SOR.config.CAMARA.largura) / 2;
    return s.tronco * (1 - 0.7 * Math.abs(s.x - meio) / meio) * Math.min(1, s.confianca / 0.4);
  },
  maisAFrente(poses, serve = () => true) {
    let melhor = null, nota = 0;
    for (const p of poses) {
      const s = this.sitio(p);
      if (s && serve(s) && this.destaque(s) > nota) { nota = this.destaque(s); melhor = p; }
    }
    return melhor;
  },

  /**
   * Escolhe o jogador entre as pessoas que a câmara vê. A primeira vez é quem está mais à frente;
   * depois é sempre a mesma pessoa: a que estiver no sítio onde ela estava. Se ela desaparecer,
   * ninguém a substitui durante PERDIDO_MS; e, a meio de um jogo, durante ESPERAR_MS só alguém que
   * esteja à mesma distância da câmara (o jogo fica em pausa, em vez de passar a imitar quem está
   * atrás a ver).
   */
  obterPosePrincipal(poses, t = performance.now()) {
    const { PERDIDO_MS, ESPERAR_MS } = SOR.config.JOGADOR;
    const j = this._jogador, semVer = j ? t - j.t : Infinity;
    const pose = semVer < PERDIDO_MS
      ? this.quemEsta(poses, j, 0.8)
      : this.maisAFrente(poses, semVer < ESPERAR_MS && this.aJogar() ? (s) => this.parecidos(s, j, [0.9, Infinity]) : undefined);
    if (pose) {
      if (semVer >= PERDIDO_MS) this._substituto = !!j && this.aJogar();
      // Uma imagem má aproveita-se, mas não serve de referência (a não ser que não haja melhor há algum tempo)
      const s = this.sitio(pose);
      if (s.confianca >= 0.3 || semVer >= PERDIDO_MS) this._jogador = { ...s, t };
    }
    // Só se vê a cara (muito perto da câmara): serve para o jogo pedir que mostre os ombros
    return pose || (j ? null : poses.find((p) => p.nose && p.nose.confidence > 0.3) || null);
  },

  /**
   * Nos menus e na preparação: se alguém se puser bem à frente do jogador (em duas vigias seguidas),
   * passa a ser essa pessoa a jogar. Sem isto, quem fosse visto primeiro (por exemplo, sentado lá
   * atrás) ficava com o jogo para sempre. A meio de um jogo só serve para o jogador recuperar o lugar,
   * se tiver saído e outra pessoa tiver ficado com ele. Devolve true se trocou.
   */
  vigiar(todas) {
    const j = this._jogador, quem = j && this.maisAFrente(todas), s = quem && this.sitio(quem);
    const outro = s && Math.hypot(s.x - j.x, s.y - j.y) > j.tronco * 0.6 && this.destaque(s) > this.destaque(j) * SOR.config.JOGADOR.A_FRENTE;
    this._aFrente = outro ? this._aFrente + 1 : 0;
    if (this._aFrente < 2) return false;
    this._aFrente = 0;
    this._jogador = this.zona = null;
    document.dispatchEvent(new CustomEvent('sor-jogador'));
    return true;
  },
};
