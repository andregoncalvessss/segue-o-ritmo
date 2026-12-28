/*
 * passeio.js — PASSEIO DE BALÃO: respirar fundo por cima de Viana do Castelo, num vídeo 360º.
 *
 * Porquê: nem tudo tem de ser depressa. Subir os braços a inspirar e baixá-los a expirar é o exercício com que acabam as aulas
 * de ginástica para seniores: acalma, mexe os ombros e pode fazê-lo quem já está cansado para os outros jogos. O vídeo dá a
 * razão para levantar a cabeça e olhar à volta.
 *
 * Como se joga: uma argola cresce (INSPIRA, braços para cima) e encolhe (EXPIRA, braços para baixo), de 8 em 8 segundos. A bola
 * amarela lá dentro é a respiração de quem joga: cresce com os braços e acende a chama do balão. Não se perde nem há pressa.
 * Pelo caminho, a voz vai contando o que se vê.
 *
 * O vídeo (assets/360/passeio.mp4) mostra-se com o a-videosphere do A-Frame. Foi filmado por nós num mundo 3D nosso
 * (ferramentas/passeio360.js): dá uma volta fechada, por isso repete-se sem se notar. Enquanto não chega, ou sem internet, fica
 * uma fotografia 360º do mesmo sítio. O cesto, a chama e o boneco são 3D verdadeiro, por cima do vídeo: com óculos de
 * realidade virtual, está-se dentro do cesto e olha-se para onde se quiser. No ecrã, é o balão que vai rodando.
 */
SOR.passeio = {
  FICHA: { id: 'passeio', nome: 'PASSEIO DE BALÃO', curto: 'PASSEIO', cor: '#ffb37a', lado: '#d9743a' },
  VIDEO: 'assets/360/passeio.mp4',
  FOTO: 'assets/360/passeio.jpg',
};

(function () {
  const THREE = AFRAME.THREE, { sin, cos, PI, min, max, exp, atan2, floor } = Math;
  const $ = (id) => document.getElementById(id), C = () => SOR.config.PASSEIO, { limitar } = SOR.utils;
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const dizer = (texto, chave, prioridade = 1) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: `passeio-${chave}`, repetirMs: 0, prioridade } }));
  const suave = (k) => k * k * (3 - 2 * k);

  /* O que se vê e quando: em = parte do vídeo (0..1); olha = para onde o balão roda no ecrã (graus; 0 = norte, + = direita) */
  const VISTAS = [
    { em: 0.04, olha: 74, diz: 'À tua direita, a ponte Eiffel. Foi feita pela casa de Gustave Eiffel, em 1878. Os comboios passam por baixo e os carros por cima.' },
    { em: 0.24, olha: 6, diz: 'À tua frente, a cidade de Viana do Castelo. Lá no alto do monte está o templo de Santa Luzia.' },
    { em: 0.47, olha: 62, diz: 'Em baixo, à direita, está o Gil Eannes. Foi o navio-hospital dos pescadores do bacalhau.' },
    { em: 0.68, olha: -78, diz: 'À tua esquerda, o sol a pôr-se no mar. Que bonito!' },
    { em: 0.88, olha: 20, diz: 'E agora por cima dos telhados. Consegues ver a praça, com o chafariz?' },
  ];

  /* ---------------- O balão ---------------- */
  function cesto(cor) {
    const g = new THREE.Group(), obra = new THREE.Group(), p = SOR.pincel(obra), L = 1.12, VIME = ['#d99a55', '#c98743', '#e0a765'];
    p('caixa', '#a86a35', [0, 0.03, 0], [2 * L, 0.06, 2 * L]);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const y = 0.12 + i * 0.12, c = VIME[(i + (s > 0 ? 1 : 0)) % 3]; p('caixa', c, [0, y, s * L], [2 * L + 0.05, 0.105, 0.07]); p('caixa', VIME[(i + 1) % 3], [s * L, y, 0], [0.07, 0.105, 2 * L]); }
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const u = -L + (i + 0.5) * (2 * L / 7); p('caixa', '#b87838', [u, 0.55, s * (L + 0.035)], [0.05, 0.98, 0.03]); p('caixa', '#b87838', [s * (L + 0.035), 0.55, u], [0.03, 0.98, 0.05]); }
    for (const s of [-1, 1]) { p('cilindro', '#7a3f22', [0, 1.08, s * L], [0.075, 2 * L + 0.15, 0.075], { rot: [0, 0, PI / 2] }); p('cilindro', '#7a3f22', [s * L, 1.08, 0], [0.075, 2 * L + 0.15, 0.075], { rot: [PI / 2, 0, 0] }); }
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      p('esfera', '#7a3f22', [x * L, 1.08, z * L], 0.1);
      const de = new THREE.Vector3(x * L, 1.05, z * L), ate = new THREE.Vector3(x * 0.72, 4.1, z * 0.72), m = p('cilindro', '#6a4a2c', [0, 0, 0], [0.026, de.distanceTo(ate), 0.026]);
      m.position.copy(de).lerp(ate, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ate.clone().sub(de).normalize());
      p('esfera', cor, [x * (L + 0.14), 0.5, z * 0.62], [0.13, 0.19, 0.13]); p('cilindro', '#6a4a2c', [x * (L + 0.12), 0.84, z * 0.62], [0.012, 0.5, 0.012]); // sacos de areia
    }
    p('aro', '#59607a', [0, 3.3, 0], [0.42, 0.42, 0.42], { rot: [PI / 2, 0, 0] }); for (const s of [-1, 1]) p('caixa', '#59607a', [s * 0.62, 3.3, 0], [0.5, 0.05, 0.05]); p('cilindro', '#8d99b3', [0, 3.22, 0], [0.16, 0.34, 0.16]);
    g.add(SOR.fundir(obra));
    // A chama, que cresce com a respiração
    const chama = new THREE.Group();
    for (const [c, r, a, o] of [['#ff7a1c', 0.27, 1.5, 0.75], ['#ffd23f', 0.18, 1.1, 0.9], ['#ffffff', 0.09, 0.7, 1]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, a, 18, 1, true).translate(0, a / 2, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.geometry.userData.propria = m.material.userData.proprio = true; m.renderOrder = 1602;
      chama.add(m);
    }
    chama.position.y = 3.4;
    // O pano, visto por dentro e por baixo
    const perfil = [[0.95, 4.4], [2.1, 5.7], [3.7, 7.7], [4.6, 10.2], [4.3, 12.8], [2.9, 14.8], [0.05, 15.8]].map(([x, y]) => new THREE.Vector2(x, y)), GOMOS = 16, POR = 3, geo = new THREE.LatheGeometry(new THREE.SplineCurve(perfil).getPoints(24), GOMOS * POR), cores = [];
    const c1 = new THREE.Color(cor), c2 = new THREE.Color('#fff4dc'), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const coluna = floor(i / 25), c = floor(coluna / POR) % 2 ? c1 : c2, k = 0.86 + 0.14 * sin(((coluna % POR) + 0.5) / POR * PI); cores.push(c.r * k, c.g * k, c.b * k); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    const pano = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, emissive: '#ff9a4a', emissiveIntensity: 0.12 }));
    geo.userData.propria = pano.material.userData.proprio = true;
    g.add(chama, pano);
    return { g, chama, pano };
  }

  /** A argola que manda (branca) e a bola de quem respira (amarela, verde quando vão as duas juntas). */
  function guia() {
    const g = new THREE.Group(), mat = (cor, o) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: o, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    const fora = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 10, 60), mat('#0d1430', 0.55)), aro = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 10, 60), mat('#ffffff', 1)), bola = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mat('#ffd23f', 0.5));
    [bola, fora, aro].forEach((m, i) => { m.renderOrder = 1700 + i; m.geometry.userData.propria = m.material.userData.proprio = true; });
    g.add(bola, fora, aro);
    return { g, aro, fora, bola };
  }

  const cfg = () => C();
  AFRAME.registerComponent('jogo-passeio', {
    ...SOR.jogoDeCorpo({ id: 'passeio', estilo: 'calma', cfg }),

    init() {
      this.avatarEl = $('avatar');
      this.camaraEl = $('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = { painel: $('painel-passeio'), nome: $('passeio-nome'), frase: $('passeio-frase'), conta: $('passeio-conta'), numero: $('passeio-numero'), de: $('passeio-de') };
      this.iniciarBase();
      const base = this.receberPose;
      this.receberPose = (d) => { base.call(this, d); this.verBracos(d); };
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      Object.assign(this, { feitas: 0, certas: 0, pontos: 0, altura: 0, sopro: 0, subiu: false, naHora: false, zonas: ['baixo', 'baixo'], proximaVista: 0, giro: 0, giroAlvo: 0, comecou: null, ciclo: -1, inclina: 0, voltas: 0 });
      this.vezes = C().RESPIRACOES[this.data.dificuldade];
      this.montar();
      this.els.painel.classList.remove('escondido', 'com-exercicio');
      this.els.painel.style.setProperty('--cor', SOR.passeio.FICHA.cor);
      this.contar();
      this.comecarBase();
    },

    montar() {
      this.balao = cesto(SOR.personagens.atual.cor);
      this.guia = guia();
      this.guia.g.position.set(...(SOR.oculos.ativo ? C().GUIA_OCULOS : C().GUIA));
      this.efeitos = SOR.premios.efeitos();
      this.grupo.add(this.balao.g, this.guia.g, this.efeitos.g);
      // A paisagem: a fotografia 360º já está lá quando o vídeo chega
      this.foto = document.createElement('a-sky');
      this.foto.setAttribute('radius', 90);
      this.foto.setAttribute('material', 'fog: false');
      this.foto.setAttribute('src', SOR.passeio.FOTO);
      this.esfera = document.createElement('a-videosphere');
      this.esfera.setAttribute('radius', 88);
      this.esfera.setAttribute('material', 'fog: false');
      this.esfera.object3D.visible = false;
      this.video = Object.assign(document.createElement('video'), { id: 'video-passeio', muted: true, loop: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous', src: SOR.passeio.VIDEO });
      this.video.addEventListener('timeupdate', () => { if (this.esfera && this.video && this.video.currentTime > 0) this.esfera.object3D.visible = true; });
      this.el.sceneEl.querySelector('a-assets').append(this.video);
      this.esfera.setAttribute('src', '#video-passeio');
      this.el.append(this.foto, this.esfera);
      this.video.play().catch(() => {}); // (se o browser não deixar, fica a fotografia)
      this.avatarEl.object3D.visible = true;
      this.avatarEl.object3D.position.set(0, 0.06, 0);
      this.avatarEl.components['avatar-pose'].acao(null);
      this.devolver = SOR.vista.tomar({ fov: C().CAMARA_FOV, near: 0.2, far: 200, ceu: false, chao: '#ffd9b8', luz: { cor: '#dfeaff', forca: 1.9 }, sol: { cor: '#ffd9a0', forca: 2.2 } });
    },

    parar() {
      this.pararBase();
      this.els.painel.classList.add('escondido');
      if (!this.balao) return;
      this.video.pause(); this.video.removeAttribute('src'); this.video.load(); this.video.remove(); // (larga a memória do vídeo)
      this.esfera.remove(); this.foto.remove();
      SOR.libertar(this.balao.g); SOR.libertar(this.guia.g); this.efeitos.libertar();
      this.grupo.clear();
      this.balao = this.guia = this.video = this.esfera = this.foto = null;
      this.devolver();
      this.avatarEl.object3D.position.set(0, 0, 0);
      this.avatarEl.components['avatar-pose'].acao(null);
    },

    /* ---------------- Os braços ---------------- */
    /** altura: 0 com as mãos em baixo … 1 com as duas no ar (a média dos dois braços). */
    verBracos({ pose, analise }) {
      if (!pose || !analise || !this.balao) return;
      const M = SOR.medidas, alturas = [['left', 1], ['right', -1]].map(([lado, s]) => {
        const o = pose[`${lado}_shoulder`], m = M.mao(pose, lado);
        return m ? limitar((atan2(o.y - m.y, s * (m.x - o.x)) * 180 / PI + 75) / 145, 0, 1) : null;
      }).filter((a) => a !== null);
      if (alturas.length) this.altura = alturas.reduce((a, b) => a + b, 0) / alturas.length;
      this.zonas = M.zonas(pose, this.zonas);
    },

    contar(cresceu = false) {
      const { conta, numero, de } = this.els;
      numero.textContent = this.feitas;
      de.textContent = `de ${this.vezes}`;
      conta.style.setProperty('--feito', this.feitas / this.vezes);
      if (cresceu) { conta.classList.remove('salta'); void conta.offsetWidth; conta.classList.add('salta'); }
    },

    /** Uma respiração são os braços lá em cima e outra vez em baixo. Se subirem com a argola, conta como certinha. */
    respirar(tj) {
      const K = C(), u = (tj - this.comecou) / K.CICLO_MS, k = u - floor(u);
      if (u < 0) return 0;
      if (floor(u) !== this.ciclo) {
        this.ciclo = floor(u);
        if (this.ciclo < 2) dizer('Inspira… e sobe os braços.', `inspira-${this.ciclo}`, 2);
        this.meio = false;
      }
      if (k > 0.5 && !this.meio) { this.meio = true; if (this.ciclo < 2) dizer('Expira… e baixa os braços.', `expira-${this.ciclo}`, 2); }
      const texto = k < 0.5 ? 'INSPIRA…' : 'EXPIRA…';
      if (this.els.nome.textContent !== texto) this.els.nome.textContent = texto;
      const frase = k < 0.5 ? 'Sobe os braços devagar' : 'Baixa os braços devagar';
      if (this.els.frase.textContent !== frase) this.els.frase.textContent = frase;

      const [e, d] = this.zonas, emCima = e === 'cima' && d === 'cima', emBaixo = e === 'baixo' && d === 'baixo';
      if (emCima && !this.subiu) { this.subiu = true; this.naHora = k > 0.1 && k < 0.7; this.desceDesde = tj; }
      if (this.subiu && emBaixo && tj - this.desceDesde > 500) {
        this.subiu = false;
        this.feitas++;
        if (this.naHora) this.certas++;
        this.pontos += this.naHora ? K.PONTOS.certa : K.PONTOS.outra;
        som(this.naHora ? 'perfeito' : 'boa');
        this.efeitos.estalar(this.guia.g.position, [this.naHora ? '#6fdc7c' : '#ffd23f', '#ffffff'], this.naHora ? 16 : 8, 1);
        document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'passeio' } }));
        this.contar(true);
        if (this.feitas === this.vezes - 2) dizer('Muito bem. Só mais duas.', 'quase');
      }
      return k < 0.5 ? suave(k * 2) : 1 - suave((k - 0.5) * 2);
    },

    /** A voz conta o que se está a ver, cada coisa uma só vez; no ecrã, o balão roda para esse lado. */
    mostrarVistas(tj) {
      const { currentTime: s, duration: d } = this.video || {}, em = d > 0 ? s / d : ((tj || 0) / 40000) % 1;
      const atual = VISTAS.reduce((a, v, i) => (em >= v.em ? i : a), VISTAS.length - 1);
      this.giroAlvo = VISTAS[atual].olha;
      if (this.estado !== 'jogar' || this.ciclo < 2 || atual === this.vistaDita || this.voltas >= VISTAS.length || em - VISTAS[atual].em > 0.12 || em < VISTAS[atual].em) return;
      this.vistaDita = atual;
      this.voltas++;
      dizer(VISTAS[atual].diz, `vista-${atual}`);
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo' || !this.balao) return;
      dt = min(dt, 100);
      const agora = performance.now(), tj = this.avancar(agora), t = tempo / 1000, K = C(), k = (ms) => 1 - exp(-dt / ms);
      if (this.video.paused !== (this.estado === 'pausa')) { if (this.estado === 'pausa') this.video.pause(); else if (this.video.src) this.video.play().catch(() => {}); }
      if (this.estado === 'pausa') return;
      let guia = 0;
      if (this.estado === 'jogar') {
        if (this.comecou === null) { this.comecou = tj + K.BOAS_VINDAS_MS; this.els.painel.classList.add('com-exercicio'); this.els.nome.textContent = 'A BORDO!'; this.els.frase.textContent = 'Os teus braços são a respiração'; }
        guia = this.respirar(tj);
        if (this.feitas >= this.vezes || tj - this.comecou > this.vezes * K.CICLO_MS * K.FOLGA) { this.terminar(); return; }
      }
      this.mostrarVistas(tj);

      this.sopro += (this.altura - this.sopro) * k(160);
      const { g, aro, fora, bola } = this.guia, R = (x) => 0.2 + 0.5 * x, juntos = this.estado === 'jogar' && Math.abs(guia - this.sopro) < 0.22;
      g.visible = this.estado === 'jogar';
      aro.scale.setScalar(R(guia)); fora.scale.setScalar(R(guia)); bola.scale.setScalar(R(this.sopro));
      bola.material.color.lerp(COR.set(juntos ? '#6fdc7c' : '#ffd23f'), k(200));

      const { chama, pano, g: cestoG } = this.balao, fogo = this.estado === 'fim' ? 0.6 : this.sopro, treme = SOR.calmo.ativo ? 1 : 0.92 + 0.08 * sin(t * 31) * sin(t * 17);
      chama.scale.set(0.35 + 0.65 * fogo, (0.12 + 1.15 * fogo) * treme, 0.35 + 0.65 * fogo);
      pano.material.emissiveIntensity = 0.08 + 0.3 * fogo;
      const nosOculos = SOR.oculos.ativo;
      cestoG.rotation.z = nosOculos ? 0 : 0.012 * sin(t * 0.7); // (de óculos postos o cesto não abana)
      this.giro += ((nosOculos ? 0 : this.giroAlvo) - this.giro) * k(3800);
      // (dentro dos óculos o browser pode não avisar que há uma imagem nova do vídeo: pede-se sempre)
      const ecra = nosOculos && this.esfera.getObject3D('mesh');
      if (ecra && ecra.material.map && this.video.readyState > 1) ecra.material.map.needsUpdate = true;
      const roda = (-90 + this.giro) * PI / 180;
      this.esfera.object3D.rotation.y = roda; this.foto.object3D.rotation.y = roda;
      this.enquadrar(t);
      this.efeitos.animar(dt);
    },

    enquadrar(t) {
      const K = C(), cam = this.camaraEl.object3D, { aspect } = this.camaraEl.getObject3D('camera'), [x, y, z] = K.CAMARA, [ax, ay, az] = K.CAMARA_ALVO, longe = max(1, 1.45 / aspect);
      const sobe = SOR.calmo.ativo ? 0 : 0.05 * sin(t * 0.8);
      cam.position.set(x, y + sobe, z * longe);
      cam.lookAt(2 * x - ax, 2 * (y + sobe) - ay, 2 * z * longe - az); // (as câmaras olham para −z: aponta-se o lado contrário)
    },

    terminar() {
      if (SOR.audio) SOR.audio.pararRitmo();
      const taxa = this.feitas / this.vezes, estrelas = C().ESTRELAS.filter((e) => taxa >= e).length;
      this.guia.g.visible = false;
      this.els.painel.classList.remove('com-exercicio');
      if (estrelas) { som('ovacao'); this.avatarEl.components['avatar-pose'].acao('festejar', { ciclo: true }); }
      this.mudarEstado('fim', estrelas ? 'Boa viagem! Já respiraste fundo hoje.' : 'Que bela vista! Da próxima, sobe os braços com a argola.', '',
        { estrelas, pontos: this.pontos, titulo: 'BOA VIAGEM!', recorde: { melhor: 0, novo: false }, nota: `${this.certas} ${this.certas === 1 ? 'respiração certinha' : 'respirações certinhas'} com a argola`,
          dados: [['Respirações', `${this.feitas}/${this.vezes}`], ['Com a argola', this.certas]] });
    },
  });
  const COR = new THREE.Color();
})();
