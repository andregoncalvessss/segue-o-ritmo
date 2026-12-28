/*
 * palco-escolha.js — Componente A-Frame: o palco 3D dos ecrãs "ESCOLHE A PERSONAGEM" e
 * "ESCOLHE O CARRO" (é o js/selecao.js que o comanda).
 *
 *   fundo    raios a rodar, pontos de banda desenhada e símbolos a passar, pintados por um
 *            shader que enche o ecrã. Ao escolher outra opção, a cor nova abre em estrela a
 *            partir do palco e tapa a antiga.
 *   palco    'personagem': pódio com lâmpadas a piscar. 'carro': plataforma giratória com
 *            asfalto, corretor vermelho e branco e bandeiras de xadrez a abanar.
 *   à volta  estrelas e notas de música, ou estrelas e raios, a flutuar.
 *
 * Enquanto está aberto, esconde a fotografia do céu e usa a sua própria câmara; ao fechar, fica
 * tudo como estava.
 *
 *   const palco = document.getElementById('palco').components['palco-escolha'];
 *   palco.abrir('personagem');  palco.mudarCor('#ff5a5f');  palco.porCarro(modelo);  palco.fechar();
 *   palco.rodar('costas')   o boneco vai-se virando, para se ver o que tem vestido ('frente', 'costas' ou null)
 */
(function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, exp } = Math;
  const AZUL = '#0d1430', CREME = '#fff3cf', OURO = '#ffd23f';

  /* A câmara está mesmo em frente ao palco e a imagem é deslocada para a direita (DESVIO, em
   * parte da largura): os cartões ficam à esquerda e o modelo não aparece torto. */
  const FOV = 36, ALTURA_CAMARA = 1.41, ALVO = 1.07, DESVIO = 0.25, DESCER = 0.09;
  const MEIA_ALTURA = 1.84;   // m que se veem do meio do ecrã até cima
  const LARGURA_MIN = 2.75;   // m: em janelas estreitas a câmara recua para o palco caber

  /* ======================= Fundo ======================= */
  const PINTURA = `
    uniform float tempo, aspeto, onda;
    uniform vec2 centro;
    uniform vec3 corAntes, corAgora;
    uniform sampler2D simbolos;

    void main() {
      vec2 ecra = vPos * vec2(aspeto, 1.0);
      vec2 p = ecra - centro * vec2(aspeto, 1.0);
      float r = length(p), a = atan(p.y, p.x), px = fwidth(ecra.y);

      // A cor nova abre em estrela, com um rebordo branco
      float frente = onda * (1.0 + 0.09 * sin(a * 14.0 + tempo));
      vec3 cor = mix(corAgora, corAntes, smoothstep(-px, px, r - frente));

      vec3 clara = mix(cor, vec3(1.0), 0.66);
      vec3 escura = mix(cor * cor, vec3(0.09, 0.12, 0.40), 0.30);
      vec3 c = mix(clara, cor, smoothstep(0.1, 1.15, r));
      c = mix(c, escura, smoothstep(0.9, 3.3, r));

      float raio = sin(a * 12.0 + r * 0.45 - tempo * 0.35);
      raio = smoothstep(-0.5, 0.5, raio / max(fwidth(raio), 0.0001));
      c = mix(c, clara, raio * 0.24 * smoothstep(0.1, 0.7, r));

      // Símbolos claros a subir na diagonal
      vec2 u = mat2(0.966, 0.259, -0.259, 0.966) * ecra * 0.62 + vec2(-0.012, -0.03) * tempo;
      c = mix(c, vec3(1.0), texture2D(simbolos, u).a * 0.17 * smoothstep(0.7, 1.5, r));

      // Pontos de banda desenhada: crescem para os cantos
      vec2 g = mat2(0.707, 0.707, -0.707, 0.707) * ecra * 17.0;
      float ponto = length(fract(g) - 0.5), tam = 0.62 * smoothstep(1.1, 3.4, r + max(0.0, -vPos.y - 0.2) * 1.6);
      c = mix(c, escura, 0.4 * smoothstep(17.0 * px, -17.0 * px, ponto - tam));

      c = mix(c, vec3(1.0), 0.9 * smoothstep(0.075, 0.045, abs(r - frente)));
      gl_FragColor = vec4(c, 1.0);
    }`;

  const criarFundo = () => SOR.fundoDeEcra(PINTURA, {
    tempo: { value: 0 }, aspeto: { value: 1 }, onda: { value: 0 },
    centro: { value: new THREE.Vector2(DESVIO * 2, -0.02) },
    corAntes: { value: new THREE.Vector3() }, corAgora: { value: new THREE.Vector3() },
    simbolos: { value: null },
  });

  /* ---------------- Símbolos do fundo (desenhados num quadrado de lado 2, centrado) ---------------- */
  const PONTAS_ESTRELA = Array.from({ length: 10 }, (_, i) => {
    const raio = i % 2 ? 0.5 : 1, a = (i / 10) * PI * 2 - PI / 2;
    return [cos(a) * raio, sin(a) * raio];
  });
  const PONTAS_RAIO = [[0.25, -1], [-0.6, 0.18], [-0.08, 0.18], [-0.28, 1], [0.6, -0.28], [0.08, -0.28]];
  function poligono(g, pontos) {
    g.beginPath();
    pontos.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath(); g.fill();
  }
  const SIMBOLOS = {
    personagem: [
      (g) => poligono(g, PONTAS_ESTRELA),
      (g) => { // colcheia
        g.beginPath(); g.ellipse(-0.32, 0.68, 0.42, 0.3, -0.35, 0, PI * 2); g.fill();
        g.fillRect(-0.02, -0.95, 0.16, 1.6);
        g.beginPath(); g.moveTo(0, -0.95); g.quadraticCurveTo(0.2, -0.5, 0.75, -0.3); g.quadraticCurveTo(0.5, 0, 0.66, 0.3); g.quadraticCurveTo(0.35, -0.15, 0, -0.2); g.fill();
      },
    ],
    carro: [
      (g) => { // roda
        g.lineWidth = 0.38; g.beginPath(); g.arc(0, 0, 0.78, 0, PI * 2); g.stroke();
        g.lineWidth = 0.16; for (let i = 0; i < 3; i++) { const a = (i / 3) * PI; g.beginPath(); g.moveTo(cos(a) * 0.6, sin(a) * 0.6); g.lineTo(-cos(a) * 0.6, -sin(a) * 0.6); g.stroke(); }
      },
      (g) => poligono(g, PONTAS_RAIO),
      (g) => { // bandeira de xadrez
        g.fillRect(-0.95, -0.95, 0.14, 1.95);
        for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2 === 0) g.fillRect(-0.78 + x * 0.42, -0.95 + y * 0.42, 0.42, 0.42);
      },
    ],
  };

  /* ======================= Palco ======================= */
  const toon = (cor) => new THREE.MeshToonMaterial({ color: new THREE.Color(cor) });
  const luz = (cor) => new THREE.MeshBasicMaterial({ color: new THREE.Color(cor) });

  /** Um degrau redondo com o topo à altura y. */
  function degrau(raio, alto, material, y) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, alto, 72), material);
    m.position.y = y - alto / 2;
    return m;
  }
  /** Desenho deitado no tampo do palco. */
  function deitado(geo, material, y) {
    const m = new THREE.Mesh(geo, material);
    m.rotation.x = -PI / 2;
    m.position.y = y;
    return m;
  }
  const forma = (pontos) => new THREE.Shape(pontos.map(([x, y]) => new THREE.Vector2(x, -y)));

  /** Xadrez com casas nítidas (bandeiras e lado da plataforma). */
  function xadrez(colunas, linhas) {
    const tela = document.createElement('canvas');
    tela.width = colunas; tela.height = linhas;
    const g = tela.getContext('2d');
    for (let y = 0; y < linhas; y++) for (let x = 0; x < colunas; x++) { g.fillStyle = (x + y) % 2 ? '#ffffff' : '#23263a'; g.fillRect(x, y, 1, 1); }
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  function palcoPersonagem(matCor) {
    const g = new THREE.Group(), fixo = new THREE.Group();
    fixo.add(degrau(1, 0.06, toon(CREME), 0), degrau(1.06, 0.08, toon(OURO), -0.015),
      degrau(1.05, 0.05, toon(AZUL), -0.4), degrau(1.24, 0.07, toon(OURO), -0.45), degrau(1.22, 0.05, toon(AZUL), -0.86));
    SOR.fundir(fixo, { volume: false });
    g.add(fixo, degrau(1.01, 0.32, matCor, -0.09), degrau(1.19, 0.36, matCor, -0.51),
      deitado(new THREE.RingGeometry(0.83, 0.9, 72), matCor, 0.003), deitado(new THREE.ShapeGeometry(forma(PONTAS_ESTRELA.map(([x, y]) => [x * 0.66, y * 0.66]))), matCor, 0.003));
    // Lâmpadas à volta: metade acende enquanto a outra metade apaga
    const N = 26, bola = new THREE.SphereGeometry(0.05, 12, 8), mats = [luz('#ffffff'), luz('#ffffff')];
    for (let par = 0; par < 2; par++) {
      const lampadas = new THREE.InstancedMesh(bola, mats[par], N / 2), m = new THREE.Matrix4();
      for (let i = 0; i < N / 2; i++) {
        const a = ((i * 2 + par) / N) * PI * 2;
        lampadas.setMatrixAt(i, m.makeTranslation(sin(a) * 1.02, -0.25, cos(a) * 1.02));
      }
      lampadas.frustumCulled = false;
      g.add(lampadas);
    }
    const acesa = new THREE.Color('#fffbe0'), apagada = new THREE.Color('#c98a1b');
    return { g, animar(t) {
      const vez = Math.floor(t * 2.6) % 2;
      mats[0].color.copy(vez ? acesa : apagada);
      mats[1].color.copy(vez ? apagada : acesa);
    } };
  }

  function palcoCarro(matCor) {
    const g = new THREE.Group(), fixo = new THREE.Group(), prato = new THREE.Group();
    // Prato de asfalto com o traço branco: roda devagar por baixo do carro
    prato.add(degrau(1.02, 0.06, toon('#5d6074'), 0));
    const traco = new THREE.BoxGeometry(0.2, 0.012, 0.06), branco = toon('#ffffff');
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * PI * 2, m = new THREE.Mesh(traco, branco);
      m.position.set(sin(a) * 0.83, 0.002, cos(a) * 0.83);
      m.rotation.y = a;
      prato.add(m);
    }
    SOR.fundir(prato, { volume: false });
    // Corretor vermelho e branco à volta (cada peça é uma fatia; o prato, 1 cm acima, tapa o meio)
    const N = 32, arco = new THREE.CylinderGeometry(1.14, 1.17, 0.1, 3, 1, false, 0, (PI * 2) / N), cores = [toon('#ff4d52'), toon('#ffffff')];
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(arco, cores[i % 2]);
      m.rotation.y = (i / N) * PI * 2;
      m.position.y = -0.06;
      fixo.add(m);
    }
    fixo.add(degrau(1.13, 0.05, toon(AZUL), -0.34), degrau(1.3, 0.06, toon(OURO), -0.56), degrau(1.28, 0.05, toon(AZUL), -0.95));
    SOR.fundir(fixo, { volume: false });
    const lado = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.2, 72, 1, true), new THREE.MeshToonMaterial({ map: xadrez(64, 2) }));
    lado.position.y = -0.45;
    g.add(prato, fixo, degrau(1.09, 0.24, matCor, -0.09), lado, degrau(1.25, 0.36, matCor, -0.6));

    // Duas bandeiras cruzadas atrás do carro
    const pano = xadrez(6, 4), bandeiras = [];
    for (const l of [-1, 1]) {
      const b = new THREE.Group();
      const pau = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.1, 10), toon('#f1e3c6'));
      pau.position.y = 1.05;
      const ponta = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), toon(OURO));
      ponta.position.y = 2.12;
      const geo = new THREE.PlaneGeometry(0.96, 0.64, 12, 1).translate(0.48, 0, 0);
      const tecido = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: pano, side: THREE.DoubleSide }));
      tecido.position.set(0, 1.74, 0);
      tecido.scale.x = l;
      b.add(pau, ponta, tecido);
      b.position.set(-l * 0.35, -0.1, -0.86);
      b.rotation.z = -l * 0.44;
      g.add(b);
      bandeiras.push(geo);
    }
    return { g, animar(t) {
      prato.rotation.y = -t * 0.5;
      for (const geo of bandeiras) {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, sin(p.getX(i) * 6 - t * 5.5) * 0.11 * p.getX(i));
        p.needsUpdate = true;
        geo.computeVertexNormals();
      }
    } };
  }

  /* ---------------- Coisas a flutuar à volta (com contorno, como os autocolantes) ---------------- */
  const EXTRUSAO = { depth: 0.34, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 };
  let geosFlutuar = null;
  function flutuante(tipo, cor) {
    geosFlutuar = geosFlutuar || {
      estrela: new THREE.ExtrudeGeometry(forma(PONTAS_ESTRELA), EXTRUSAO).center(),
      raio: new THREE.ExtrudeGeometry(forma(PONTAS_RAIO), EXTRUSAO).center(),
      cabeca: new THREE.SphereGeometry(1, 16, 12).scale(0.46, 0.34, 0.3),
      haste: new THREE.BoxGeometry(0.16, 1.7, 0.16),
      gancho: new THREE.BoxGeometry(0.62, 0.3, 0.16),
    };
    const G = geosFlutuar;
    const pecas = tipo !== 'nota' ? [[G[tipo], 0, 0, 0]] : [
      [G.cabeca, -0.7, -0.75, 0.3], [G.cabeca, 0.55, -0.6, 0.3], [G.haste, -0.33, 0, 0], [G.haste, 0.92, 0.15, 0],
      [G.gancho, 0, 0.86, 0.12], [G.gancho, 0.58, 0.93, 0.12]]; // duas colcheias ligadas
    const g = new THREE.Group(), por_fora = new THREE.MeshBasicMaterial({ color: AZUL, side: THREE.BackSide }), por_dentro = toon(cor);
    for (const [geo, x, y, rz] of pecas) {
      const dentro = new THREE.Mesh(geo, por_dentro), contorno = new THREE.Mesh(geo, por_fora);
      dentro.position.set(x, y, 0); dentro.rotation.z = rz;
      contorno.position.copy(dentro.position); contorno.rotation.copy(dentro.rotation);
      geo.computeBoundingBox(); // o contorno é a mesma forma, 0,11 maior para cada lado
      const tam = geo.boundingBox.getSize(new THREE.Vector3());
      contorno.scale.set(1 + 0.22 / tam.x, 1 + 0.22 / tam.y, 1 + 0.22 / tam.z);
      g.add(contorno, dentro);
    }
    return g;
  }
  SOR.flutuante = flutuante; // (também no ecrã inicial e no "Como queres jogar?")
  // [forma, cor, x, y, z, tamanho]
  const FLUTUANTES = {
    personagem: [['estrela', OURO, -1.32, 1.95, -0.9, 0.17], ['nota', '#ffffff', 1.3, 1.8, -0.9, 0.17], ['nota', OURO, -1.5, 0.95, -0.6, 0.15],
      ['estrela', '#ffffff', 1.5, 0.75, -0.8, 0.13], ['estrela', '#ffffff', -0.98, 0.3, -1.6, 0.1], ['estrela', OURO, 1.06, 0.35, -1.6, 0.11]],
    carro: [['raio', OURO, -1.5, 1.5, -0.9, 0.18], ['estrela', '#ffffff', 1.5, 1.3, -0.9, 0.14], ['estrela', OURO, -1.45, 0.45, -0.8, 0.12], ['raio', '#ffffff', 1.52, 0.42, -0.9, 0.13]],
  };

  /* ======================= Componente ======================= */
  const emVetor = (cor, v) => { const c = new THREE.Color(cor).convertLinearToSRGB(); return v.set(c.r, c.g, c.b); }; // o shader pinta já em sRGB
  const mola = (t, forca = 1) => 1 - forca * exp(-7 * t) * cos(13 * t); // chega ao sítio a saltar

  AFRAME.registerComponent('palco-escolha', {
    init() {
      this.tipo = null;           // 'personagem' | 'carro' | null (fechado)
      this.partes = {};           // cada palco é construído da primeira vez que se abre
      this.fechadoEm = -Infinity;
      this.cor = AZUL;
      this.lado = null;
      this.giro = 0;              // para onde o boneco está virado (radianos)
      this.el.object3D.visible = false;
    },

    construir(tipo) {
      if (!this.fundo) {
        this.fundo = criarFundo();
        this.matCor = toon(AZUL);  // as partes do palco que mudam de cor com a escolha
        this.corAlvo = new THREE.Color(AZUL);
        this.el.object3D.add(this.fundo);
      }
      const p = tipo === 'carro' ? palcoCarro(this.matCor) : palcoPersonagem(this.matCor);
      p.simbolos = SOR.azulejo(SIMBOLOS[tipo]);
      p.flutuam = FLUTUANTES[tipo].map(([forma3d, cor, x, y, z, tam], i) => {
        const obj = flutuante(forma3d, cor);
        this.el.object3D.add(obj);
        return { obj, x, y, z, tam, fase: i * 1.9 };
      });
      this.el.object3D.add(p.g);
      return p;
    },

    abrir(tipo, baixo = false) {
      const agora = performance.now();
      if (this.tipo) this.fechar();
      const partes = (this.partes[tipo] = this.partes[tipo] || this.construir(tipo));
      for (const [nome, p] of Object.entries(this.partes)) {
        p.g.visible = nome === tipo;
        for (const f of p.flutuam) f.obj.visible = nome === tipo;
      }
      this.tipo = tipo;
      this.abriuEm = agora;
      // Do menu da personagem para o do carro a cor continua; vindo de outro ecrã, começa do escuro
      if (agora - this.fechadoEm > 100) this.cor = AZUL;
      this.fundo.material.uniforms.simbolos.value = partes.simbolos;
      this.matCor.color.set(this.cor);

      // Esconde a fotografia do céu e põe a câmara em frente ao palco
      const cenaEl = this.el.sceneEl, camaraEl = document.getElementById('camara');
      this.camara = camaraEl.getObject3D('camera');
      this.luz = document.getElementById('luz-ambiente').getObject3D('light');
      this.antes = {
        posicao: camaraEl.object3D.position.clone(), rotacao: camaraEl.object3D.quaternion.clone(),
        fov: camaraEl.getAttribute('camera').fov, near: camaraEl.getAttribute('camera').near, chao: this.luz.groundColor.clone(),
      };
      this.foto = cenaEl.querySelector('a-sky').object3D;
      this.foto.visible = false;
      camaraEl.setAttribute('camera', { fov: FOV, near: 0.5 });
      this.camara.view = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: -DESVIO, offsetY: baixo ? -DESCER : 0, width: 1, height: 1 }; // (mais baixo onde há uma placa por cima)
      this.enquadrar();
      this.el.object3D.visible = true;
    },

    /** Distância da câmara conforme a forma da janela. */
    enquadrar() {
      this.aspeto = this.camara.aspect;
      const d = Math.max(MEIA_ALTURA, LARGURA_MIN / this.aspeto) / Math.tan((FOV * PI) / 360);
      const cam = document.getElementById('camara').object3D;
      cam.position.set(0, ALTURA_CAMARA, d);
      cam.rotation.set(-Math.atan((ALTURA_CAMARA - ALVO) / d), 0, 0);
      this.camara.updateProjectionMatrix();
      this.fundo.material.uniforms.aspeto.value = this.aspeto;
    },

    fechar() {
      if (!this.tipo) return;
      this.tipo = null;
      this.fechadoEm = performance.now();
      this.el.object3D.visible = false;
      this.foto.visible = true;
      const camaraEl = document.getElementById('camara'), v = this.antes;
      this.camara.view = null;
      camaraEl.object3D.position.copy(v.posicao);
      camaraEl.object3D.quaternion.copy(v.rotacao);
      camaraEl.setAttribute('camera', { fov: v.fov, near: v.near });
      this.camara.updateProjectionMatrix();
      this.luz.groundColor.copy(v.chao);
      this.porCarro(null);
    },

    /** Nova escolha: a cor abre em onda no fundo e o palco dá um salto. */
    mudarCor(cor) {
      if (!this.fundo) return; // o palco ainda não abriu: ao abrir, pede a cor outra vez
      const u = this.fundo.material.uniforms;
      emVetor(this.cor, u.corAntes.value);
      emVetor(cor, u.corAgora.value);
      this.cor = cor;
      this.corAlvo.set(cor);
      this.luz.groundColor.set(cor).lerp(new THREE.Color('#ffffff'), 0.5); // o chão do palco reflete a cor dele
      this.mudouEm = performance.now();
    },

    /** Loja: o boneco balança de um lado para o outro, de frente ou de costas; null = para, de frente. */
    rodar(lado) {
      this.lado = lado;
      if (lado) return;
      this.giro = 0;
      document.getElementById('avatar').object3D.rotation.y = 0;
    },

    /** Põe um carro (carros.js) na plataforma; null = tira. */
    porCarro(modelo) {
      if (this.carro) { this.el.object3D.remove(this.carro); SOR.libertar(this.carro); }
      this.carro = modelo;
      if (!modelo) return;
      const alto = new THREE.Box3().setFromObject(modelo).max.y;
      modelo.scale.setScalar(Math.min(0.76, 1.7 / alto)); // (a carrinha dos gelados é alta: tem de caber por baixo da placa)
      this.el.object3D.add(modelo);
    },

    tick(tempo, dt) {
      if (!this.tipo) return;
      if (this.camara.aspect !== this.aspeto) this.enquadrar(); // a janela mudou de tamanho
      const agora = performance.now(), t = tempo / 1000;
      const aberto = (agora - this.abriuEm) / 1000, mudou = (agora - this.mudouEm) / 1000;
      const u = this.fundo.material.uniforms, p = this.partes[this.tipo];
      u.tempo.value = t;
      u.onda.value = Math.min(6, 1.2 * mudou + 6.5 * mudou * mudou); // devagar ao sair do palco, depressa no fim
      this.matCor.color.lerp(this.corAlvo, 0.14);

      const entrada = mola(aberto), pulo = exp(-6 * mudou) * sin(20 * mudou);
      p.g.scale.set(entrada, entrada * (1 + 0.1 * pulo), entrada); // (o topo do palco não sai do sítio)
      p.animar(t);
      p.flutuam.forEach((f, i) => {
        const fora = 1 + 0.22 * pulo;                              // são empurrados pela onda
        f.obj.position.set(f.x * fora + sin(t * 0.7 + f.fase) * 0.05, f.y + sin(t * 1.3 + f.fase) * 0.08, f.z);
        f.obj.rotation.set(0, sin(t * 0.9 + f.fase) * 0.6, sin(t * 0.6 + f.fase) * 0.25);
        f.obj.scale.setScalar(f.tam * Math.max(0.001, mola(Math.max(0, aberto - 0.15 - i * 0.06))));
      });
      if (this.carro) this.animarCarro(mudou);
      if (this.lado) {
        const alvo = this.lado === 'costas' ? PI + sin(t * 1.1) * 0.6 : sin(t * 1.1) * 0.5;
        this.giro += (alvo - this.giro) * SOR.utils.fatorSuavizacao(dt, 160);
        document.getElementById('avatar').object3D.rotation.y = this.giro;
      }
    },

    /** O carro cai na plataforma, balança nas molas e mostra-se dos dois lados (sempre com a frente à vista). */
    animarCarro(t) {
      const c = this.carro, molas = t > 0.3 ? exp(-(t - 0.3) * 6) * sin((t - 0.3) * 22) : 0;
      c.rotation.y = -0.95 + sin(t * 0.8) * 0.75;
      c.position.y = Math.max(0, 1 - t * 3.2) ** 2 * 1.4;
      c.userData.corpo.position.y = -0.09 * molas;
      c.userData.corpo.rotation.x = 0.05 * molas;
      for (const r of c.userData.rodas) r.gira.rotation.y = -t * 5;
    },
  });
})();
