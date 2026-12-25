/*
 * espelho.js — ESPELHO MÁGICO: realidade aumentada. O jogador vê-se a si próprio na câmara, com chapéus, óculos e
 * asas em 3D que acompanham a cabeça e o corpo, e pode tirar uma fotografia de recordação. Dá para uma ou duas pessoas.
 *
 * Porquê: nos jogos, a pessoa vê um boneco; aqui vê-se a ela. É a parte de AR do projeto e é o que fica depois de jogar:
 * uma fotografia para mandar à família.
 *
 * Como funciona:
 *   - a imagem da câmara é o fundo da cena (em espelho, a encher o ecrã);
 *   - cada ponto que o MoveNet vê (orelhas, olhos, nariz, ombros, ancas) passa para a mesma posição num plano 3D. Daí sai o
 *     sítio, o tamanho e a inclinação da cabeça, e para que lado ela está virada (o nariz mais perto de uma orelha);
 *   - os acessórios são os da loja (acessorios.js), postos numa "personagem" com as proporções de uma pessoa;
 *   - para as asas ficarem ATRÁS da pessoa, há uma cabeça e um tronco invisíveis que só escrevem na profundidade: o que está
 *     para lá deles não se desenha;
 *   - as mãos deixam um rasto de estrelas, corações ou notas quando se mexem.
 *
 * Privacidade: a fotografia só existe na memória da página até se carregar em GUARDAR. Nada é enviado.
 *
 *   const espelho = document.getElementById('espelho').components['espelho-magico'];
 *   espelho.abrir();  espelho.vestir('realeza');  espelho.fotografar();  espelho.fechar();
 */
(function () {
  const THREE = AFRAME.THREE;
  const { min, max, abs, atan2, hypot, random, sin, tan, PI } = Math;
  const $ = (id) => document.getElementById(id);
  const cfg = () => SOR.config.ESPELHO;
  const { limitar, fatorSuavizacao } = SOR.utils;
  const LONGE = 10, FOV = 24;                                   // a que distância está a pessoa, para a câmara da cena
  const PESSOA = { topo: { y: 0.62, z: -0.02, tam: 1.12, rx: -0.06 }, vista: { x: 0.37, y: 0.02, z: 0.54, r: 0.2, lado: 0.95 } }; // em raios da cabeça

  /* Cada visual: o que se veste e o que as mãos deitam. A segunda pessoa leva o visual a seguir na lista. */
  const VISUAIS = [
    { id: 'realeza', nome: 'REALEZA', usa: { chapeu: 'coroa', costas: 'capa' }, icone: 'coroa', simbolo: '★', cores: ['#ffd23f', '#fff3b0'] },
    { id: 'festa', nome: 'FESTA', usa: { chapeu: 'festa', oculos: 'estrelas', costas: 'baloes' }, icone: 'festa', simbolo: '★', cores: ['#ff8fc8', '#4cc9f0', '#ffd23f'] },
    { id: 'primavera', nome: 'PRIMAVERA', usa: { chapeu: 'flores', costas: 'borboleta' }, icone: 'borboleta', simbolo: '♥', cores: ['#ff8fc8', '#c9a5ff'] },
    { id: 'faroeste', nome: 'FAROESTE', usa: { chapeu: 'cowboy', oculos: 'sol' }, icone: 'cowboy', simbolo: '♪', cores: ['#ffa63d', '#fff3b0'] },
    { id: 'anjo', nome: 'ANJO', usa: { oculos: 'coracoes', costas: 'anjo' }, icone: 'anjo', simbolo: '♥', cores: ['#ff5a8c', '#ffffff'] },
    { id: 'heroi', nome: 'HERÓI', usa: { oculos: 'heroi', costas: 'capa' }, icone: 'heroi', simbolo: '★', cores: ['#ff5a5f', '#ffd23f'] },
    { id: 'viking', nome: 'VIKING', usa: { chapeu: 'viking', oculos: 'pala' }, icone: 'viking', simbolo: '♪', cores: ['#9cc2ff', '#ffffff'] },
    { id: 'magia', nome: 'MAGIA', usa: { chapeu: 'cartola', oculos: 'redondos' }, icone: 'cartola', simbolo: '★', cores: ['#c9a5ff', '#7ae582'] },
  ];

  const FUNDO = `uniform sampler2D imagem; uniform vec2 corte; uniform float sobe;
    void main() { gl_FragColor = vec4(texture2D(imagem, vec2(0.5 - 0.5 * vPos.x * corte.x, 0.5 + sobe + 0.5 * vPos.y * corte.y)).rgb, 1.0); }`;

  /** Só escreve na profundidade: tapa o que está atrás e deixa ver a imagem da câmara. */
  const invisivel = new THREE.MeshBasicMaterial({ colorWrite: false });
  const esfera = new THREE.SphereGeometry(1, 20, 14), cilindro = new THREE.CylinderGeometry(1, 1, 1, 14);
  const oculto = (geo) => { const m = new THREE.Mesh(geo, invisivel); m.renderOrder = -10; m.frustumCulled = false; return m; };

  function simbolo(texto) {
    const t = document.createElement('canvas'), c = t.getContext('2d');
    t.width = t.height = 96;
    c.font = '900 74px "Arial Black", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 13; c.strokeStyle = '#0d1430'; c.strokeText(texto, 48, 52); c.fillStyle = '#ffffff'; c.fillText(texto, 48, 52);
    const mapa = new THREE.CanvasTexture(t);
    mapa.colorSpace = THREE.SRGBColorSpace;
    return mapa;
  }

  AFRAME.registerComponent('espelho-magico', {
    init() {
      this.aberto = false;
      this.visual = 0;
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.aoReceber = (e) => { if (this.aberto) this.receber(e.detail); };
      document.addEventListener('sor-dupla', this.aoReceber);
    },
    remove() { document.removeEventListener('sor-dupla', this.aoReceber); },

    /* ---------------- Abrir e fechar ---------------- */
    abrir() {
      if (this.aberto) return;
      this.aberto = true;
      this.fazerCartoes();
      const video = $('video'), comVideo = video.videoWidth > 0;
      this.tela = comVideo ? null : Object.assign(document.createElement('canvas'), { width: SOR.config.CAMARA.largura, height: SOR.config.CAMARA.altura }); // (simulador: em vez da câmara)
      this.imagem = comVideo ? new THREE.VideoTexture(video) : new THREE.CanvasTexture(this.tela);
      this.fundo = SOR.fundoDeEcra(FUNDO, { imagem: { value: this.imagem }, corte: { value: new THREE.Vector2(1, 1) }, sobe: { value: 0 } });
      this.fundo.renderOrder = -20;                             // (aqui o fundo é a pessoa: desenha-se antes de tudo)
      this.fundo.material.depthTest = false;
      this.grupo.add(this.fundo);
      this.rasto = Array.from({ length: cfg().RASTO }, () => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
        s.visible = false; s.renderOrder = 20;
        this.grupo.add(s);
        return s;
      });
      this.pessoas = [0, 1].map(() => this.criarPessoa());
      this.devolver = SOR.vista.tomar({ fov: FOV, near: 1, far: 40, ceu: false, chao: '#ffffff', nevoeiro: { type: 'linear', color: '#ffffff', near: 900, far: 1000 }, luz: { cor: '#ffffff', forca: 2.1 }, sol: { cor: '#fff6e8', forca: 2 } });
      const cam = $('camara').object3D;
      cam.position.set(0, 0, 0);
      cam.quaternion.identity();
      SOR.detetorPose.jogarADois(true);
      this.vestir(VISUAIS[this.visual].id);
      this.largarFoto();
    },
    fechar() {
      if (!this.aberto) return;
      this.aberto = false;
      clearTimeout(this.contagem);
      SOR.detetorPose.jogarADois(false);
      for (const p of this.pessoas) this.despir(p);
      for (const s of this.rasto) s.material.dispose();
      this.imagem.dispose();
      SOR.libertar(this.fundo);
      this.grupo.clear();
      this.devolver();
      this.largarFoto();
    },

    fazerCartoes() {
      if (this.cartoes) return;
      this.cartoes = VISUAIS.map((v, i) => {
        const b = SOR.selecao.cartao('visual', { id: v.id, nome: v.nome, cor: v.cores[0] });
        b.querySelector('img').src = SOR.retratos.objeto(v.icone, () => SOR.acessorios.modelo(v.icone));
        $(i < 4 ? 'visuais-esq' : 'visuais-dir').appendChild(b);
        return b;
      });
    },

    /* ---------------- Vestir ---------------- */
    criarPessoa() {
      const cabeca = new THREE.Group(), corpo = new THREE.Group(), tapa = { cabeca: oculto(esfera), pescoco: oculto(cilindro), tronco: oculto(esfera), ancas: oculto(esfera) };
      cabeca.visible = corpo.visible = false;
      this.grupo.add(cabeca, corpo, ...Object.values(tapa));
      for (const m of Object.values(tapa)) m.visible = false;
      return { cabeca, corpo, tapa, mexem: [], visto: -1e9, s: null, maos: [null, null] };
    },
    vestir(id) {
      this.visual = max(0, VISUAIS.findIndex((v) => v.id === id));
      this.cartoes.forEach((b, i) => b.classList.toggle('selecionado', i === this.visual));
      this.pessoas.forEach((p, i) => {
        const v = (p.visual = VISUAIS[(this.visual + i) % VISUAIS.length]), { fixos, moveis } = SOR.acessorios.naCabeca(PESSOA, v.usa), costas = SOR.acessorios.nasCostas(PESSOA, v.usa, { icone: true }); // (sem alças)
        this.despir(p);
        const juntar = (pai, fixo, soltos) => {
          const g = new THREE.Group();
          g.add(...fixo);
          pai.add(SOR.fundir(g, { volume: false }), ...soltos);
          for (const m of soltos) m.traverse((o) => { if (o.userData.mover) p.mexem.push(o); });
        };
        juntar(p.cabeca, fixos, moveis);
        if (costas) juntar(p.corpo, [costas.fixo], costas.moveis);
        v.mapa = v.mapa || simbolo(v.simbolo);
      });
    },
    despir(p) {
      p.mexem = [];
      for (const g of [p.cabeca, p.corpo]) { SOR.libertar(g); g.clear(); }
    },

    /* ---------------- Da imagem para a cena ---------------- */
    /** Quanto vale 1 px da câmara em metros da cena, com a imagem a encher o ecrã. Num ecrã largo não cabe a altura toda:
     *  corta-se quase tudo em baixo, para não se perderem as cabeças (desce = quanto se baixa a imagem, em m). */
    medir(largura, altura) {
      const { aspect } = $('camara').getObject3D('camera'), A = 2 * LONGE * tan((FOV * PI) / 360), L = A * aspect, px = max(L / largura, A / altura);
      const { corte, sobe } = this.fundo.material.uniforms;
      corte.value.set(L / (largura * px), A / (altura * px));
      sobe.value = ((1 - corte.value.y) / 2) * cfg().CORTAR_EM_BAIXO;
      this.desce = sobe.value * altura * px;
      return px;
    },
    receber({ pessoas, t, largura, altura }) {
      const px = this.medir(largura, altura), M = SOR.medidas;
      const ponto = (k) => ({ x: (largura / 2 - k.x) * px, y: (altura / 2 - k.y) * px - this.desce }); // (em espelho)
      this.quantas = pessoas.filter(Boolean).length;
      pessoas.forEach((pose, i) => {
        const p = this.pessoas[i], ve = (nome, c = cfg().CONFIANCA) => pose[nome] && pose[nome].confidence >= c;
        if (!pose || !M.ok(pose.left_shoulder) || !M.ok(pose.right_shoulder)) return;
        const oe = ponto(pose.left_shoulder), od = ponto(pose.right_shoulder), ombros = hypot(oe.x - od.x, oe.y - od.y), novo = { ombros: max(ombros, 0.01) };
        // Cabeça: entre as orelhas (se só se vir uma, ou nenhuma, pelos olhos e pelo nariz)
        const e = ve('left_ear') ? ponto(pose.left_ear) : null, d = ve('right_ear') ? ponto(pose.right_ear) : null, le = ve('left_eye') ? ponto(pose.left_eye) : null, re = ve('right_eye') ? ponto(pose.right_eye) : null, nariz = ve('nose') ? ponto(pose.nose) : null;
        if (nariz && le && re) {
          const olhos = hypot(le.x - re.x, le.y - re.y), meio = { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2 };
          novo.R = max(olhos * 1.32, e && d ? hypot(e.x - d.x, e.y - d.y) * 0.56 : 0, ombros * 0.24);
          novo.roda = atan2(re.y - le.y, re.x - le.x);           // inclinação da cabeça (em espelho, o olho direito está à direita)
          const lado = e && d ? (nariz.x - (e.x + d.x) / 2) / max(0.01, abs(e.x - d.x)) : (nariz.x - meio.x) / max(0.01, olhos) * 0.6;
          novo.vira = limitar(lado * 1.8, -0.9, 0.9);            // para que lado está virada
          novo.x = meio.x - sin(novo.vira) * novo.R * 0.8; novo.y = meio.y;
        }
        const ae = M.ok(pose.left_hip) ? ponto(pose.left_hip) : null, ad = M.ok(pose.right_hip) ? ponto(pose.right_hip) : null;
        novo.ox = (oe.x + od.x) / 2; novo.oy = (oe.y + od.y) / 2;
        novo.tomba = limitar(atan2(od.y - oe.y, od.x - oe.x), -0.6, 0.6);
        novo.tronco = ae && ad ? max(ombros * 0.9, novo.oy - (ae.y + ad.y) / 2) : ombros * 1.45;
        const k = p.s && t - p.visto < 500 ? fatorSuavizacao(min(200, t - p.visto), cfg().SUAVIZAR_MS) : 1;
        p.s = p.s || {};
        for (const [c, v] of Object.entries(novo)) p.s[c] = p.s[c] === undefined ? v : p.s[c] + (v - p.s[c]) * k;
        p.visto = t;
        p.cara = 'R' in novo ? t : p.cara;
        ['left_wrist', 'right_wrist'].forEach((nome, m) => this.largarRasto(p, m, ve(nome) ? ponto(pose[nome]) : null, t));
      });
      if (this.tela) this.pintarSimulador(pessoas);
    },

    /** Sem câmara (?simular): um fundo com o corpo desenhado, para se ver que os acessórios assentam no sítio. */
    pintarSimulador(pessoas) {
      const c = this.tela.getContext('2d'), { width: L, height: A } = this.tela, f = c.createLinearGradient(0, 0, 0, A);
      f.addColorStop(0, '#7f8fc7'); f.addColorStop(1, '#4d5b93');
      c.fillStyle = f; c.fillRect(0, 0, L, A);
      for (const p of pessoas) SOR.esqueleto.desenhar(c, p, { escala: 1.2 });
      this.imagem.needsUpdate = true;
    },

    /* ---------------- O rasto das mãos ---------------- */
    largarRasto(p, m, onde, t) {
      const antes = p.maos[m];
      if (!onde) { p.maos[m] = null; return; }
      if (antes && t - antes.t < 300) {
        const andou = hypot(onde.x - antes.x, onde.y - antes.y) / p.s.ombros;
        antes.falta = (antes.falta || 0) + andou * cfg().RASTO_POR_OMBROS;
        while (antes.falta >= 1) { antes.falta--; this.soltar(p, onde, t); }
      }
      p.maos[m] = { ...onde, t, falta: antes ? antes.falta : 0 };
    },
    soltar(p, { x, y }, t) {
      const s = this.rasto.find((q) => !q.visible);
      if (!s) return;
      s.visible = true;
      s.material.map = p.visual.mapa;
      s.material.color.set(SOR.utils.escolherAleatorio(p.visual.cores));
      s.material.needsUpdate = true;
      s.userData = { t, x: x + (random() - 0.5) * p.s.ombros * 0.3, y, vx: (random() - 0.5) * 0.5, tam: p.s.ombros * (0.22 + random() * 0.16), roda: (random() - 0.5) * 0.8 };
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo) {
      if (!this.aberto) return;
      if (this.tela && $('video').srcObject && $('video').videoWidth > 0) { this.fechar(); this.abrir(); return; } // (a câmara só ligou agora)
      const agora = performance.now(), t = tempo / 1000;
      this.medir(this.tela ? this.tela.width : $('video').videoWidth || 640, this.tela ? this.tela.height : $('video').videoHeight || 480);
      for (const p of this.pessoas) {
        const s = p.s, visivel = !!s && agora - p.visto < 700, comCara = visivel && s.R !== undefined && agora - p.cara < 900;
        p.corpo.visible = visivel; p.cabeca.visible = comCara;
        for (const m of Object.values(p.tapa)) m.visible = visivel;
        p.tapa.cabeca.visible = comCara;
        if (!visivel) { if (agora - p.visto > 1500) p.s = null; continue; }
        const E = s.ombros / 0.42; // tamanho da pessoa em relação ao boneco
        p.corpo.position.set(s.ox + sin(s.tomba) * 0.5 * E, s.oy - 0.5 * E, -LONGE); p.corpo.rotation.z = s.tomba; p.corpo.scale.setScalar(E * 1.12);
        p.tapa.tronco.position.set(s.ox, s.oy - s.tronco * 0.46, -LONGE); p.tapa.tronco.scale.set(s.ombros * 0.62, s.tronco * 0.68, s.ombros * 0.22); p.tapa.tronco.rotation.z = s.tomba;
        p.tapa.ancas.position.set(s.ox, s.oy - s.tronco, -LONGE); p.tapa.ancas.scale.set(s.ombros * 0.52, s.tronco * 0.4, s.ombros * 0.22);
        p.tapa.pescoco.position.set(s.ox, s.oy + s.ombros * 0.12, -LONGE); p.tapa.pescoco.scale.set(s.ombros * 0.2, s.ombros * 0.5, s.ombros * 0.18);
        if (comCara) {
          p.cabeca.position.set(s.x, s.y, -LONGE + s.R * 0.2); p.cabeca.rotation.set(0, s.vira, s.roda, 'ZYX'); p.cabeca.scale.setScalar(s.R);
          p.tapa.cabeca.position.copy(p.cabeca.position); p.tapa.cabeca.rotation.copy(p.cabeca.rotation); p.tapa.cabeca.scale.set(s.R * 0.88, s.R * 1.18, s.R * 0.42); // (pouco funda: as máscaras ficam rente à cara)
        }
        for (const o of p.mexem) o.userData.mover(o, t, 0.12);
      }
      for (const s of this.rasto) {
        if (!s.visible) continue;
        const k = (agora - s.userData.t) / cfg().RASTO_MS, { x, y, vx, tam, roda } = s.userData;
        if (k >= 1) { s.visible = false; continue; }
        s.position.set(x + vx * k, y + 0.55 * k * (1.6 - k), -LONGE + 1.5);
        s.scale.setScalar(tam * (0.4 + 0.9 * sin(PI * min(1, k + 0.18))));
        s.material.opacity = min(1, (1 - k) * 2.2); s.material.rotation = roda * k;
      }
    },

    /* ---------------- A fotografia ---------------- */
    /** 3, 2, 1 e tira. */
    fotografar() {
      const ecra = $('ecra-espelho'), voz = (texto) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: 'foto', repetirMs: 0, prioridade: 2 } }));
      if (!this.aberto || ecra.classList.contains('a-contar')) return;
      if (!this.quantas) { voz('Ainda não te vejo. Põe-te em frente à câmara.'); return; }
      ecra.classList.add('a-contar');
      ecra.dataset.semCursor = '';
      voz(this.quantas > 1 ? 'Sorriam!' : 'Sorri!');
      let n = 3;
      const passo = () => {
        if (n) { SOR.mensagens.mostrar({ texto: String(n), tipo: String(n) }); SOR.audio.tocar('bip'); n--; this.contagem = setTimeout(passo, 1000); return; }
        this.tirar();
      };
      this.contagem = setTimeout(passo, 700);
    },
    tirar() {
      const cena = this.el.sceneEl, { renderer } = cena, ecra = $('ecra-espelho');
      renderer.render(cena.object3D, cena.camera); // (o desenho só se pode copiar logo a seguir)
      $('foto').src = this.moldura(renderer.domElement);
      SOR.audio.tocar('confirmar'); SOR.audio.tocar('aplausos');
      ecra.classList.remove('a-contar');
      ecra.classList.add('com-foto');
      delete ecra.dataset.semCursor;
      document.dispatchEvent(new CustomEvent('sor-foto', { detail: { fase: 'tirada', pessoas: this.quantas } }));
    },
    /** A imagem com moldura, título e data, pronta a guardar (JPEG). */
    moldura(origem) {
      const L = 1600, A = 1200, M = 46, BAIXO = 190, t = document.createElement('canvas'), c = t.getContext('2d'), l = L - 2 * M, a = A - M - BAIXO;
      t.width = L; t.height = A;
      const f = c.createLinearGradient(0, 0, L, A);
      f.addColorStop(0, '#ffd23f'); f.addColorStop(0.5, '#ff8fc8'); f.addColorStop(1, '#4cc9f0');
      c.fillStyle = f; c.fillRect(0, 0, L, A);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      for (let y = 0; y < 26; y++) for (let x = 0; x < 34; x++) { c.beginPath(); c.arc(x * 48 + (y % 2) * 24, y * 48, 7, 0, PI * 2); c.fill(); }
      const e = max(l / origem.width, a / origem.height), sl = l / e, sa = a / e;
      c.save();
      c.beginPath(); c.roundRect(M, M, l, a, 34); c.clip();
      c.drawImage(origem, (origem.width - sl) / 2, (origem.height - sa) / 2, sl, sa, M, M, l, a);
      c.restore();
      c.lineWidth = 12; c.strokeStyle = '#0d1430'; c.beginPath(); c.roundRect(M, M, l, a, 34); c.stroke();
      const letra = (texto, x, y, tam, cor, onde) => { c.font = `900 ${tam}px "Arial Black", "Arial Rounded MT Bold", Arial, sans-serif`; c.textAlign = onde; c.lineJoin = 'round'; c.lineWidth = tam * 0.28; c.strokeStyle = '#0d1430'; c.strokeText(texto, x, y); c.fillStyle = cor; c.fillText(texto, x, y); };
      letra('SEGUE O RITMO 2', M + 14, A - 68, 82, '#ffd23f', 'left');
      letra(new Date().toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }), L - M - 14, A - 72, 42, '#ffffff', 'right');
      return t.toDataURL('image/jpeg', 0.92);
    },
    guardarFoto() {
      const d = new Date(), z = (n) => String(n).padStart(2, '0'), a = document.createElement('a');
      a.href = $('foto').src;
      a.download = `segue-o-ritmo-foto-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.jpg`;
      a.click();
      document.dispatchEvent(new CustomEvent('sor-foto', { detail: { fase: 'guardada' } }));
    },
    largarFoto() {
      const ecra = $('ecra-espelho');
      ecra.classList.remove('com-foto', 'a-contar');
      delete ecra.dataset.semCursor;
      $('foto').removeAttribute('src'); // (a fotografia deixa de existir)
    },
  });
})();
