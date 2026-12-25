/*
 * estudio.js — O cenário do "Muro Maluco": um concurso de televisão com piscina.
 *
 * O boneco está numa plataforma no meio da água. As paredes saem do portão, ao fundo, e correm
 * pela passadeira até ele; quem não acerta na pose vai parar à piscina. À volta: bancadas cheias,
 * holofotes, colunas de luz ao ritmo da música, o apresentador, um júri que levanta as notas,
 * câmaras de televisão e dois ecrãs gigantes com a pose que é preciso fazer.
 *
 *   const estudio = SOR.estudio.criar(el);     el = entidade onde entra o apresentador
 *   cena.add(estudio.g);
 *   estudio.animar(t, dt, batida, avanco);     avanco = metros que as paredes andaram
 *   estudio.mostrar('estrela');                a pose nos ecrãs gigantes
 *   estudio.moldura('certa');                  cor dos ecrãs: '' | 'a-acertar' | 'certa'
 *   estudio.saida('#ff8fa3');                  uma parede sai do portão, com fumo
 *   estudio.reagir('perfeito');                'perfeito' | 'boa' | 'falhou': público, júri e apresentador
 *   estudio.chapinhar(x, z, 1);                água pelo ar (força 0 a 1)
 *   estudio.efeitos                            papelinhos e pontos (premios.js)
 *   estudio.libertar();
 */
SOR.estudio = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, abs, exp, floor, max, min, random } = Math;
  const AZUL = '#0d1430', AGUA = -0.55; // nível da água (m); a plataforma e a passadeira estão a 0
  const MEIA_PISTA = 2.45, FRENTE = 0.62, BORDA = 5.05;  // meia largura da passadeira, frente da plataforma e margem da piscina
  const PORTAO = -(SOR.config.MURO.DISTANCIA - 1.6);
  const CORES_MOLDURA = { '': '#ffffff', 'a-acertar': '#ffd23f', certa: '#3ddc84' };
  const meu = (m) => { m.geometry.userData.propria = m.material.userData.proprio = true; return m; };
  function tela(l, a, pintar) {
    const t = document.createElement('canvas');
    t.width = l; t.height = a;
    pintar(t.getContext('2d'), l, a);
    const tex = new THREE.CanvasTexture(t);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  /* ======================= Fundo e água ======================= */
  const FUNDO = `
    uniform float tempo, aspeto, batida;
    uniform vec2 centro;
    uniform vec3 clarao;
    float acaso(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec2 ecra = vPos * vec2(aspeto, 1.0), p = ecra - centro * vec2(aspeto, 1.0);
      float r = length(p), a = atan(p.y, p.x);
      vec3 c = mix(vec3(0.24, 0.62, 1.0), vec3(0.08, 0.21, 0.72), smoothstep(0.0, 0.9, r));
      c = mix(c, vec3(0.04, 0.07, 0.34), smoothstep(0.6, 1.9, r));
      float raio = sin(a * 16.0 + tempo * 0.25);
      raio = smoothstep(-0.6, 0.6, raio / max(fwidth(raio), 0.0001));
      c += raio * vec3(0.05, 0.14, 0.28) * smoothstep(1.8, 0.15, r) * (0.8 + 0.5 * batida);
      for (int i = 0; i < 2; i++) { // luzes desfocadas, em duas camadas
        vec2 g = ecra * (i == 0 ? 3.1 : 5.2) + vec2(tempo * 0.03, float(i) * 7.0), casa = floor(g);
        float h = acaso(casa + float(i) * 3.1), h2 = fract(h * 7.3), raioLuz = 0.1 + 0.13 * fract(h * 13.7);
        float d = length(fract(g) - 0.5 - (vec2(h, h2) - 0.5) * 0.5);
        float disco = smoothstep(raioLuz, raioLuz - 0.03, d) * (0.6 + 0.4 * smoothstep(raioLuz - 0.07, raioLuz, d));
        vec3 cor = h < 0.33 ? vec3(1.0, 0.45, 0.7) : h < 0.66 ? vec3(1.0, 0.84, 0.35) : vec3(0.4, 0.88, 1.0);
        c += cor * disco * step(0.5, fract(h * 5.1)) * (0.16 + 0.12 * sin(tempo * (1.0 + h * 2.0) + h * 30.0)) * smoothstep(0.0, 0.5, vPos.y);
      }
      gl_FragColor = vec4(c + clarao * smoothstep(1.7, 0.0, r), 1.0);
    }`;

  /** Água de desenhos animados: rede de luz a ondular, espuma nas margens e círculos onde algo cai. */
  function piscina() {
    const m = meu(new THREE.Mesh(new THREE.PlaneGeometry(24, 46), new THREE.ShaderMaterial({
      uniforms: { tempo: { value: 0 }, ondas: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 9, 0)) } },
      vertexShader: 'varying vec3 vMundo; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vMundo = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 vMundo; uniform float tempo; uniform vec4 ondas[3]; // x, z, idade, força
        vec2 acaso(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        float rede(vec2 p) { // distância à fronteira entre células
          vec2 casa = floor(p), f = fract(p);
          float d1 = 8.0, d2 = 8.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j)), o = 0.5 + 0.4 * sin(tempo * 0.9 + 6.2831 * acaso(casa + g));
            float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
          }
          return d2 - d1;
        }
        void main() {
          vec2 p = vMundo.xz;
          float longe = length(vMundo - cameraPosition);
          vec3 c = mix(vec3(0.13, 0.83, 0.95), vec3(0.03, 0.42, 0.88), smoothstep(6.0, 30.0, longe));
          float fio = 1.0 - smoothstep(0.02, 0.08 + 0.007 * longe, rede(p * 0.95 + vec2(0.0, tempo * 0.12)));
          c = mix(c, vec3(0.80, 0.98, 1.0), fio * 0.6 * smoothstep(30.0, 8.0, longe));
          vec2 q = abs(p - vec2(0.0, ${((PORTAO + FRENTE) / 2).toFixed(2)})) - vec2(${(MEIA_PISTA + 0.12).toFixed(2)}, ${((FRENTE - PORTAO) / 2).toFixed(2)});
          float margem = min(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0), ${BORDA.toFixed(2)} - abs(p.x));
          float mexe = 0.05 * sin(p.x * 5.0 + p.y * 4.0 + tempo * 2.2) + 0.03 * sin(p.y * 11.0 - tempo * 3.1);
          c = mix(c, vec3(0.05, 0.50, 0.80), 0.55 * smoothstep(0.5, 0.0, margem));
          c = mix(c, vec3(1.0), smoothstep(0.03, 0.0, abs(margem - 0.3 - mexe) - 0.025) * 0.55);
          c = mix(c, vec3(1.0), smoothstep(0.02, 0.0, margem - 0.12 - mexe));
          for (int i = 0; i < 3; i++) {
            float r = length(p - ondas[i].xy), k = ondas[i].z;
            for (int j = 0; j < 2; j++) {
              float anel = abs(r - k * 2.6 + float(j) * 0.55) - 0.09;
              c = mix(c, vec3(1.0), smoothstep(0.03, 0.0, anel) * step(float(j) * 0.55, k * 2.6) * ondas[i].w * max(0.0, 1.0 - k * 0.8));
            }
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    })));
    m.rotation.x = -PI / 2;
    m.position.set(0, AGUA, -14);
    return m;
  }

  /* ======================= Passadeira e plataforma ======================= */
  const SETAS = 3.4; // m de cada seta no chão
  function passadeira() {
    const comprido = -PORTAO + 1.2 - 0.9;
    const setas = tela(256, 256, (c, T) => {
      c.fillStyle = '#ffdc6b'; c.fillRect(0, 0, T, T);
      c.fillStyle = '#ffbf33';
      c.beginPath(); c.moveTo(0, 20); c.lineTo(128, 118); c.lineTo(256, 20); c.lineTo(256, 138); c.lineTo(128, 236); c.lineTo(0, 138); c.fill();
      for (const x of [0, T - 26]) { c.fillStyle = AZUL; c.fillRect(x, 0, 26, T); c.fillStyle = '#ffffff'; c.fillRect(x + (x ? 6 : 0), 0, 20, T); }
    });
    setas.wrapT = THREE.RepeatWrapping;
    setas.repeat.set(1, comprido / SETAS);
    const m = meu(new THREE.Mesh(new THREE.PlaneGeometry(MEIA_PISTA * 2, comprido), new THREE.MeshToonMaterial({ map: setas })));
    m.rotation.x = -PI / 2;
    m.position.set(0, -0.004, -0.9 - comprido / 2);
    return { m, setas };
  }

  function plataforma(p, luz) {
    const L = MEIA_PISTA * 2 + 0.3, meio = (FRENTE - 0.95) / 2, fundo = FRENTE + 0.95;
    p('caixa', '#ffffff', [0, -0.05, meio], [L, 0.1, fundo]);
    p('caixa', AZUL, [0, -0.36, meio], [L - 0.06, 0.52, fundo - 0.04]);
    p('caixa', AZUL, [0, -0.3, PORTAO / 2 - 0.5], [MEIA_PISTA * 2, 0.56, -PORTAO - 0.8]);
    // Riscas de aviso na borda da água
    const n = 13, passo = (L - 0.2) / n;
    for (let i = 0; i < n; i++) p('caixa', i % 2 ? '#0d1430' : '#ffd23f', [(i - (n - 1) / 2) * passo, -0.3, FRENTE + 0.01], [passo, 0.3, 0.04]);
    // Alvo onde está o boneco
    p('disco', '#ff5a8c', [0, 0.004, 0], [0.78, 0.012, 0.6]);
    p('disco', '#ffffff', [0, 0.008, 0], [0.66, 0.012, 0.5]);
    p('disco', '#ff5a8c', [0, 0.012, 0], [0.52, 0.012, 0.39]);
    luz(Array.from({ length: 22 }, (_, i) => [(i - 10.5) * 0.235, -0.05, FRENTE + 0.02]), 0.04);
    for (const l of [-1, 1]) luz(Array.from({ length: 30 }, (_, i) => [l * (MEIA_PISTA - 0.1), 0.03, -1.3 - i * 0.78]), 0.065);
  }

  /* ======================= Portão ======================= */
  function portao(p, luz) {
    const Z = PORTAO, rosa = '#ff4f8b', claro = '#ff8ab3';
    p('caixa', '#160b45', [0, 1.7, Z - 3.2], [8, 4.6, 0.2]);          // escuro lá dentro
    for (const l of [-1, 1]) p('caixa', '#1f1160', [l * 2.95, 1.7, Z - 1.9], [0.3, 4.6, 2.8]);
    for (const l of [-1, 1]) {
      p('caixa', rosa, [l * 3.4, 1.7, Z], [1.3, 4.7, 1.3]);
      p('caixa', claro, [l * 3.4, 1.7, Z + 0.67], [0.7, 4.2, 0.06]);
      p('caixa', '#ffd23f', [l * 3.4, 4.12, Z], [1.6, 0.26, 1.6]);
      p('esfera', '#ffd23f', [l * 3.4, 4.75, Z], 0.55);
      p('caixa', '#ffd23f', [l * 3.4, -0.42, Z], [1.6, 0.3, 1.6]);
    }
    p('caixa', rosa, [0, 3.85, Z], [5.6, 0.9, 1.2]);
    p('caixa', '#ffffff', [0, 3.38, Z + 0.62], [5.5, 0.1, 0.08]);
    luz([...Array.from({ length: 9 }, (_, i) => [-2.72, 0.1 + i * 0.4, Z + 0.7]), ...Array.from({ length: 13 }, (_, i) => [(i - 6) * 0.42, 3.85, Z + 0.66]),
      ...Array.from({ length: 9 }, (_, i) => [2.72, 0.1 + i * 0.4, Z + 0.7])], 0.13);
    // Parede do fundo do estúdio
    p('caixa', '#173ab0', [0, 0.6, Z - 1.6], [46, 2.6, 0.4]);
    p('caixa', '#ffd23f', [0, 1.95, Z - 1.6], [46, 0.14, 0.5]);
  }

  /** O nome do jogo, em letras gordas, por cima do portão. */
  function letreiro() {
    const g = new THREE.Group(), T = 1.95, espaco = 0.5;
    const palavras = [['MURO', ['#fffbd1', '#ffc21f'], '#e07a00'], ['MALUCO', ['#ffd9ec', '#ff5aa5'], '#c41f72']]
      .map(([texto, cor, lado]) => SOR.letras.palavra(texto, { cor, lado, contorno: 0.1, rebordo: 0.2 }));
    const total = palavras[0].largura + espaco + palavras[1].largura, letras = [];
    let x = -total / 2;
    for (const w of palavras) {
      w.grupo.position.x = x + w.largura / 2;
      x += w.largura + espaco;
      g.add(w.grupo);
      letras.push(...w.letras);
    }
    letras.forEach((l) => { // arco, com as palavras já juntas
      const k = (l.position.x + l.parent.position.x) / total;
      l.position.y = -k * k * 1.5;
      l.rotation.z = -k * 0.42;
      l.userData.y = l.position.y;
    });
    g.scale.setScalar(T);
    g.position.set(0, 7.1, PORTAO);
    return { g, letras };
  }

  /* ======================= Bancadas ======================= */
  const FILAS = 5, DEGRAU = 0.95;
  const alturaFila = (k) => 0.15 + k * 0.62;
  function bancadas(p) {
    const lugares = [], comprido = -PORTAO + 3, meio = PORTAO / 2 + 1.5;
    for (const l of [-1, 1]) {
      for (let k = 0; k < FILAS; k++) {
        const x = l * (BORDA + 0.42 + (k + 0.5) * DEGRAU), y = alturaFila(k);
        p('caixa', k % 2 ? '#2a56dc' : '#3466f0', [x, (y - 1) / 2, meio], [DEGRAU, y + 1, comprido]);
        p('caixa', '#8fb4ff', [x - l * (DEGRAU / 2 - 0.04), y - 0.03, meio], [0.08, 0.08, comprido]);
        for (let i = 0; i < 38; i++) {
          if (i % 13 === 8) { p('caixa', '#ffd23f', [x, y - 0.12, 1.4 - i * 0.68], [DEGRAU - 0.1, 0.26, 0.5]); continue; } // coxia
          const z = 1.4 - (i + (k % 2) * 0.5) * 0.68 + (random() - 0.5) * 0.14;
          lugares.push({ x: x + (random() - 0.5) * 0.14, y, z, giro: Math.atan2(-x, 5 - z * 0.55), tam: 1.05 });
        }
      }
      p('caixa', '#1a3fb8', [l * (BORDA + 0.3), 0, meio], [0.36, 1.1, comprido]); // muro da frente (leva o painel de letras)
      p('caixa', '#ffffff', [l * (BORDA + 0.3), 0.58, meio], [0.44, 0.08, comprido]);
    }
    return lugares;
  }

  /** Painel de luzes à frente das bancadas, com letras a correr. */
  function painelCorrido() {
    const texto = tela(2048, 96, (c, L, A) => {
      c.fillStyle = AZUL; c.fillRect(0, 0, L, A);
      c.font = '900 62px "Arial Black", system-ui, sans-serif'; c.textBaseline = 'middle';
      const frases = [['MURO MALUCO', '#ffd23f'], ['★', '#ff5aa5'], ['IMITA A POSE', '#5fe0ff'], ['★', '#ff5aa5'], ['SPLASH!', '#ffffff'], ['★', '#ff5aa5']];
      const folga = (L - frases.reduce((s, [t]) => s + c.measureText(t).width, 0)) / frases.length;
      let x = folga / 2;
      for (const [t, cor] of frases) { c.fillStyle = cor; c.fillText(t, x, A / 2 + 4); x += c.measureText(t).width + folga; }
      c.fillStyle = 'rgba(13, 20, 48, 0.4)'; // pontinhos de um painel de lâmpadas
      for (let i = 0; i < L; i += 6) c.fillRect(i, 0, 1.6, A);
      for (let j = 0; j < A; j += 6) c.fillRect(0, j, L, 1.6);
    });
    texto.wrapS = THREE.RepeatWrapping;
    const comprido = -PORTAO + 3, alto = 0.66;
    texto.repeat.set(comprido / (alto * 2048 / 96), 1);
    const mat = new THREE.MeshBasicMaterial({ map: texto }), geo = new THREE.PlaneGeometry(comprido, alto);
    return { texto, malhas: [-1, 1].map((l) => {
      const m = meu(new THREE.Mesh(geo, mat));
      m.rotation.y = -l * PI / 2;
      m.position.set(l * (BORDA + 0.1), 0.12, PORTAO / 2 + 1.5);
      return m;
    }) };
  }

  /** Colunas de luz ao fundo, como as de uma aparelhagem, a saltar com a música. */
  function colunas() {
    const N = 26, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.5).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ fog: false }), N);
    meu(m); m.frustumCulled = false;
    const c = new THREE.Color(), rosa = new THREE.Color('#ff4f9a'), ouro = new THREE.Color('#ffd23f'), mat = new THREE.Matrix4();
    const lugar = (i) => { const j = i - N / 2 + 0.5; return j * 1.15 + Math.sign(j) * 3.8; };
    for (let i = 0; i < N; i++) m.setColorAt(i, c.copy(rosa).lerp(ouro, abs(i - N / 2 + 0.5) / (N / 2)));
    return { m, animar(t, bate) {
      for (let i = 0; i < N; i++) {
        const h = 0.5 + 3.4 * abs(sin(i * 1.7 + t * 2.1) * sin(i * 0.63 - t * 1.3)) * (0.45 + 0.55 * bate);
        m.setMatrixAt(i, mat.makeScale(0.82, h, 1).setPosition(lugar(i), 2, PORTAO - 1.4));
      }
      m.instanceMatrix.needsUpdate = true;
    } };
  }

  /* ======================= Ecrãs gigantes ======================= */
  const ECRA = { x: 5.95, y: 3.6, z: -7.4, l: 2.7, a: 3.1 };
  function ecras() {
    const imagem = tela(432, 496, () => {}), quadro = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const s = new THREE.Shape(), l = ECRA.l / 2, a = ECRA.a / 2, r = 0.26;
    s.moveTo(-l + r, -a).lineTo(l - r, -a).quadraticCurveTo(l, -a, l, -a + r).lineTo(l, a - r).quadraticCurveTo(l, a, l - r, a)
      .lineTo(-l + r, a).quadraticCurveTo(-l, a, -l, a - r).lineTo(-l, -a + r).quadraticCurveTo(-l, -a, -l + r, -a);
    const placa = (fora, fundo) => new THREE.ExtrudeGeometry(s, { depth: 0.12, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelOffset: fora, bevelSegments: 2 }).translate(0, 0, fundo);
    const escuro = new THREE.MeshBasicMaterial({ color: AZUL }), vidro = new THREE.MeshBasicMaterial({ map: imagem });
    const geos = [placa(0.16, -0.3), placa(0.04, -0.2), placa(-0.08, -0.12), new THREE.PlaneGeometry(ECRA.l - 0.24, ECRA.a - 0.24)];
    const gs = [-1, 1].map((lado) => {
      const g = new THREE.Group(), p = SOR.pincel(g);
      g.add(meu(new THREE.Mesh(geos[0], escuro)), meu(new THREE.Mesh(geos[1], quadro)), meu(new THREE.Mesh(geos[2], escuro)), meu(new THREE.Mesh(geos[3], vidro)));
      g.children[3].position.z = 0.085;
      const poste = new THREE.Group(), q = SOR.pincel(poste);
      for (const x of [-0.8, 0.8]) q('cilindro', '#59607a', [x, 4, -0.25], [0.06, 5.4, 0.06]); // pendurados do teto
      g.add(SOR.fundir(poste, { volume: false }));
      g.position.set(lado * ECRA.x, ECRA.y, ECRA.z);
      g.rotation.y = -lado * 0.3;
      return g;
    });
    function pintar(idPose) {
      const t = imagem.image, c = t.getContext('2d'), L = t.width, A = t.height, pose = SOR.muro.POSES_MURO[idPose];
      const f = c.createLinearGradient(0, 0, 0, A);
      f.addColorStop(0, '#3b6cff'); f.addColorStop(1, '#1b2f9e');
      c.fillStyle = f; c.fillRect(0, 0, L, A);
      c.save(); // raios atrás da figura
      c.translate(L / 2, A * 0.5); c.fillStyle = 'rgba(255, 255, 255, 0.1)';
      for (let i = 0; i < 12; i++) { c.rotate(PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-70, 460); c.lineTo(70, 460); c.fill(); }
      c.restore();
      if (!pose) { imagem.needsUpdate = true; return; }
      SOR.muro.desenharFigura(c, idPose, L / 2, 382, 156);
      c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = AZUL; c.fillStyle = '#ffd23f';
      const linhas = pose.curto || [pose.nome.toUpperCase()];
      linhas.forEach((linha, i) => {
        let tam = linhas.length > 1 ? 44 : 50;
        do c.font = `900 ${tam--}px "Arial Black", system-ui, sans-serif`; while (c.measureText(linha).width > L - 44);
        const y = A - (linhas.length > 1 ? 74 - i * 46 : 46);
        c.lineWidth = 13; c.strokeText(linha, L / 2, y); c.fillText(linha, L / 2, y);
      });
      imagem.needsUpdate = true;
    }
    return { gs, quadro, pintar };
  }

  /* ======================= Júri, apresentador e câmaras ======================= */
  const personagem = (id) => SOR.personagens.LISTA.find((p) => p.id === id);
  const livres = (ids) => ids.filter((id) => id !== SOR.personagens.atual.id);
  const sorte = (a, b) => a + floor(random() * (b - a + 1));
  const NOTAS = { perfeito: () => 10, boa: () => sorte(7, 9), falhou: () => sorte(0, 3) };

  function juri(p) {
    const X = 3.78, Z = -3.5, g = new THREE.Group();
    p('caixa', '#ffffff', [X, -0.05, Z + 0.15], [2.36, 0.1, 1.9]);
    p('caixa', AZUL, [X, -0.36, Z + 0.15], [2.3, 0.52, 1.84]);
    p('caixa', '#7a4fe0', [X, 0.36, Z + 0.62], [2.2, 0.72, 0.5]); // mesa
    p('caixa', '#ffd23f', [X, 0.75, Z + 0.62], [2.34, 0.09, 0.62]);
    for (const i of [-1, 0, 1]) p('caixa', ['#ff5a8c', '#4cc9f0', '#6fdc7c'][i + 1], [X + i * 0.7, 0.36, Z + 0.88], [0.56, 0.5, 0.04]);
    const membros = livres(['avorosa', 'pinguim', 'avoze', 'gato']).slice(0, 3).map((id, i) => {
      const f = SOR.personagens.figura(personagem(id), { braco: [0.3, -0.75, 0.45], anteBraco: [-0.35, -0.05, 1] });
      f.children[0].geometry.userData.propria = true;
      f.position.set(X + (i - 1) * 0.72, -0.5, Z);
      f.rotation.y = -0.32;
      const nota = tela(96, 96, () => {});
      const placa = meu(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: nota, alphaTest: 0.5 })));
      placa.position.set(f.position.x, 0, Z + 0.34);
      g.add(f, placa);
      return { f, placa, nota };
    });
    let desde = -9;
    return {
      g,
      votar(tipo, t) {
        desde = t;
        for (const { nota } of membros) {
          const n = NOTAS[tipo](), c = nota.image.getContext('2d');
          c.clearRect(0, 0, 96, 96);
          c.fillStyle = AZUL; c.beginPath(); c.roundRect(1, 1, 94, 94, 22); c.fill();
          c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(8, 8, 80, 80, 16); c.fill();
          c.fillStyle = n > 9 ? '#1fae5b' : n > 5 ? '#ff9f1c' : '#ef3b4f';
          c.font = '900 58px "Arial Black", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(n, 48, 52, 74);
          nota.needsUpdate = true;
        }
      },
      animar(t, batida) {
        membros.forEach(({ f, placa }, i) => {
          const u = t - desde - i * 0.08, sobe = u < 0 ? 0 : 1 - exp(-11 * u) * cos(15 * u), desce = min(1, max(0, (u - 1.5) / 0.22));
          const k = u < 1.5 ? sobe : 1 - desce;
          placa.visible = k > 0.02;
          placa.position.y = 0.55 + 1.55 * k;
          placa.rotation.z = 0.1 * sin(t * 7 + i * 2) * k;
          f.position.y = -0.5 + 0.05 * abs(sin(PI * batida + i * 0.5)) + 0.08 * max(0, k - 0.9);
          f.rotation.z = 0.04 * sin(t * 1.4 + i * 2);
        });
      },
    };
  }

  function apresentador(pai) {
    const el = document.createElement('a-entity'), mic = new THREE.Group();
    let boneco = null;
    el.setAttribute('avatar-pose', { personagem: livres(['leo', 'bia'])[0] });
    el.addEventListener('loaded', () => {
      boneco = el.components['avatar-pose'];
      const p = SOR.pincel(mic);
      p('cilindro', '#2b2f45', [0, 0, 0], [0.026, 0.26, 0.026]);
      p('esfera', '#ffd23f', [0, 0.16, 0], 0.062);
      mic.rotation.set(-0.35, 0, 0.3);
      boneco.juntas.maoDir.add(SOR.fundir(mic, { volume: false }));
      mic.children[0].geometry.userData.propria = true;
      boneco.acao('apresentar', { ciclo: true });
    });
    pai.appendChild(el);
    el.object3D.position.set(-3.8, 0, -3.1);
    el.object3D.rotation.y = 0.35;
    const ACOES = { perfeito: 'festejar', boa: 'vitoria', falhou: 'susto' };
    let volta = 0;
    return {
      el,
      reagir(tipo) {
        if (!boneco) return;
        boneco.acao(ACOES[tipo]);
        clearTimeout(volta);
        volta = setTimeout(() => boneco && boneco.acao('apresentar', { ciclo: true }), SOR.animacoes.LISTA[ACOES[tipo]].ms);
      },
      libertar() { clearTimeout(volta); boneco = null; SOR.libertar(mic); el.remove(); },
    };
  }

  function camaraDeTv(p, l) { // de costas para nós, a filmar o concorrente
    const x = l * 4.35, z = -1.1;
    p('disco', AZUL, [x, -0.3, z], [0.5, 0.5, 0.5]); p('disco', '#ffffff', [x, -0.03, z], [0.52, 0.07, 0.52]);
    p('tronco', '#59607a', [x, 0.5, z], [0.13, 1.1, 0.13]);
    const g = new THREE.Group(), q = SOR.pincel(g);
    q('caixa', '#3a4163', [0, 0, 0], [0.42, 0.44, 0.78]);
    q('caixa', '#59607a', [0, 0.27, 0.05], [0.2, 0.12, 0.5]);
    q('cilindro', '#20243c', [0, 0, 0.52], [0.17, 0.34, 0.17], { rot: [PI / 2, 0, 0] });
    q('cilindro', '#5fe0ff', [0, 0, 0.7], [0.13, 0.02, 0.13], { rot: [PI / 2, 0, 0], luz: true });
    q('caixa', '#ffd23f', [0, -0.25, -0.05], [0.46, 0.07, 0.6]);
    q('esfera', '#ff3b4f', [0, 0.38, 0.2], 0.055, { luz: true });
    g.position.set(x, 1.3, z);
    g.rotation.y = -l * 1.25;
    return SOR.fundir(g, { volume: false });
  }

  /* ======================= Água pelo ar e fumo ======================= */
  /** Bolas que saem disparadas, crescem e encolhem: gotas de água e nuvens de fumo. */
  function bolas(n, raio, cor, { peso, dura, cresce }) {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(raio, 8, 6), new THREE.MeshToonMaterial(), n);
    meu(m); m.frustumCulled = false;
    const L = Array.from({ length: n }, (_, i) => { m.setColorAt(i, new THREE.Color(cor)); return { vida: 0, tam: 1, pos: new THREE.Vector3(0, -50, 0), vel: new THREE.Vector3() }; });
    const mat = new THREE.Matrix4(), c = new THREE.Color();
    let vez = 0;
    return {
      m,
      largar(pos, vel, tam = 1, tinta = cor) {
        const i = vez++ % n, p = L[i];
        p.vida = 1; p.tam = tam; p.pos.set(...pos); p.vel.set(...vel);
        m.setColorAt(i, c.set(tinta)); m.instanceColor.needsUpdate = true;
      },
      animar(dt) {
        const s = dt / 1000;
        L.forEach((p, i) => {
          if (p.vida > 0) { p.vida = max(0, p.vida - s / dura); p.vel.y -= peso * s; p.pos.addScaledVector(p.vel, s); }
          const k = 1 - p.vida, e = p.vida > 0 ? p.tam * (cresce ? sin(PI * k ** 0.6) : min(1, p.vida * 2.4)) : 0;
          m.setMatrixAt(i, mat.makeScale(e, e, e).setPosition(p.pos));
        });
        m.instanceMatrix.needsUpdate = true;
      },
    };
  }

  /* ======================= Tudo junto ======================= */
  function criar(pai) {
    const g = new THREE.Group(), fixo = new THREE.Group(), p = SOR.pincel(fixo);
    const lampadas = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: '#fff1a8', fog: false }));
    for (const m of lampadas) m.userData.proprio = true;
    const luz = (pontos, r) => SOR.lampadas(g, pontos, r, lampadas);

    const fundo = SOR.fundoDeEcra(FUNDO, { tempo: { value: 0 }, aspeto: { value: 1 }, batida: { value: 0 }, centro: { value: new THREE.Vector2(0, 0.24) }, clarao: { value: new THREE.Vector3() } });
    const agua = piscina(), pista = passadeira(), nome = letreiro(), painel = painelCorrido(), barras = colunas(), ecra = ecras();
    plataforma(p, luz);
    portao(p, luz);
    const gente = SOR.publico(bancadas(p)), jurados = juri(p), homemDoMicro = apresentador(pai);
    p('disco', AZUL, [-3.8, -0.34, -3.1], [0.95, 0.5, 0.95]); p('disco', '#ffffff', [-3.8, -0.05, -3.1], [0.98, 0.1, 0.98]); p('disco', '#ff5a8c', [-3.8, 0.002, -3.1], [0.8, 0.01, 0.8]);
    const tvs = [-1, 1].map((l) => camaraDeTv(p, l));
    // Viga do teto com os holofotes
    p('caixa', '#59607a', [0, 7.9, -13], [24, 0.14, 0.14]); p('caixa', '#59607a', [0, 8.5, -13], [24, 0.14, 0.14]);
    for (let i = 0; i < 24; i++) p('caixa', '#59607a', [i - 11.5, 8.2, -13], [0.09, 0.78, 0.09], { rot: [0, 0, i % 2 ? 0.95 : -0.95] });
    const HOLOFOTES = [[-7.2, '#8fd0ff'], [-2.6, '#ffe08a'], [2.6, '#ffa6d8'], [7.2, '#8fd0ff']];
    for (const [x] of HOLOFOTES) { p('caixa', '#2b2f45', [x, 7.65, -13], [0.5, 0.5, 0.5]); p('disco', '#ffffff', [x, 7.38, -13], [0.22, 0.05, 0.22], { luz: true }); }
    SOR.fundir(fixo, { volume: false });

    const feixes = [...HOLOFOTES.map(([x, cor], i) => ({ f: SOR.feixe(cor, 1.5, 11, { forca: 0.42 }), x, y: 7.4, z: -13, base: PI, i })),
      ...[[-10.6, '#ffa6d8'], [10.6, '#ffe08a']].map(([x, cor], i) => ({ f: SOR.feixe(cor, 1.6, 15, { forca: 0.4 }), x, y: 2.6, z: -19, base: 0, i: i + 4 }))];
    for (const { f, x, y, z } of feixes) f.position.set(x, y, z);

    const patos = [[-3.5, 1.05, 0.5], [3.35, 0.75, -0.9], [-3.1, -6.4, 0.3], [3.6, -7.6, -2.2]].map(([x, z, giro], i) => {
      const o = SOR.premios.modelo('pato');
      o.scale.setScalar(i < 2 ? 1.9 : 2.4);
      o.userData = { x, z, giro };
      return o;
    });
    const gotas = bolas(90, 0.075, '#dff8ff', { peso: 9, dura: 0.95 }), fumo = bolas(36, 0.6, '#f2f7ff', { peso: -0.5, dura: 1.15, cresce: true });
    const efeitos = SOR.premios.efeitos();
    g.add(fundo, agua, pista.m, fixo, nome.g, ...painel.malhas, barras.m, ...ecra.gs, gente.malha, jurados.g, ...tvs, ...feixes.map((x) => x.f), ...patos, gotas.m, fumo.m, efeitos.g);
    // As malhas juntas só para este cenário saem da memória com ele (SOR.libertar)
    g.traverse((o) => { if (o.isMesh && ![o.material].flat()[0].userData.proprio) o.geometry.userData.propria = true; });

    const camara = document.getElementById('camara').getObject3D('camera');
    const ACESA = new THREE.Color('#fff6c4'), APAGADA = new THREE.Color('#e08a2e'), corQuadro = new THREE.Color('#ffffff');
    const clarao = fundo.material.uniforms.clarao.value, ondas = agua.material.uniforms.ondas.value;
    let agora = 0, vezOnda = 0, poseNoEcra = null;

    const eu = {
      g, efeitos,
      animar(t, dt, batida, avanco = 0) {
        agora = t;
        const f = ((batida % 1) + 1) % 1, par = abs(floor(batida)) % 2, bate = exp(-f * 4), u = fundo.material.uniforms;
        u.tempo.value = agua.material.uniforms.tempo.value = t;
        u.aspeto.value = camara.aspect;
        u.batida.value = bate * SOR.calmo.luz;
        clarao.multiplyScalar(exp(-dt / 260));
        for (const o of ondas) o.z += dt / 1000;
        pista.setas.offset.y = (pista.setas.offset.y + avanco / SETAS) % 1;
        painel.texto.offset.x = (t * 0.055) % 1;
        lampadas.forEach((l, i) => l.color.copy(APAGADA).lerp(ACESA, i === par ? 1 - 0.35 * f : 0.25 * f));
        nome.letras.forEach((l, i) => { l.position.y = l.userData.y + 0.09 * bate * (i % 2 === par ? 1 : 0.2); });
        ecra.quadro.color.lerp(corQuadro, 1 - exp(-dt / 60));
        for (const { f: feixe, base, i } of feixes) {
          feixe.rotation.z = base + 0.42 * sin(t * (0.5 + i * 0.07) + i * 1.9);
          feixe.rotation.x = base ? -0.42 + 0.16 * sin(t * 0.7 + i) : 0.12 * sin(t * 0.6 + i * 2);
        }
        tvs.forEach((c, i) => { const l = i ? 1 : -1; c.rotation.y = -l * (1.25 + 0.16 * sin(t * 0.8 + i * 2)); c.rotation.x = 0.05 * sin(t * 1.1 + i); });
        patos.forEach((o, i) => { const { x, z, giro } = o.userData; o.position.set(x + 0.12 * sin(t * 0.5 + i * 2), AGUA + 0.14 + 0.04 * sin(t * 2.1 + i), z + 0.1 * cos(t * 0.4 + i)); o.rotation.set(0.05 * sin(t * 1.9 + i), giro + 0.35 * sin(t * 0.4 + i), 0.07 * sin(t * 2.3 + i)); });
        barras.animar(t, bate);
        gente.animar(t, dt, batida);
        jurados.animar(t, batida);
        gotas.animar(dt); fumo.animar(dt); efeitos.animar(dt);
      },
      mostrar(idPose) { if (idPose !== poseNoEcra) ecra.pintar((poseNoEcra = idPose)); },
      moldura(estado) { corQuadro.set(CORES_MOLDURA[estado]); },
      saida(cor) {
        const mista = `#${new THREE.Color(cor).lerp(new THREE.Color('#ffffff'), 0.62).getHexString()}`;
        for (let i = 0; i < 16; i++) {
          const l = i % 2 ? 1 : -1;
          fumo.largar([l * (1.6 + random()), 0.2 + random() * 0.5, PORTAO + 0.4 + random() * 0.8], [l * (0.7 + random() * 1.7), 0.5 + random() * 1.6, 0.8 + random() * 2.2], 0.7 + random() * 0.9, i % 3 ? '#f2f7ff' : mista);
        }
      },
      reagir(tipo) {
        if (tipo === 'falhou') gente.rir(); else gente.festejar(tipo === 'perfeito' ? 1 : 0.62);
        jurados.votar(tipo, agora);
        homemDoMicro.reagir(tipo);
        if (tipo === 'perfeito') {
          gente.onda();
          for (const l of [-1, 1]) efeitos.estalar(new THREE.Vector3(l * 2.2, 0.9, 0.1), ['#ffd23f', '#ff5aa5', '#5fe0ff', '#ffffff'], 24);
        }
        clarao.set(...{ perfeito: [0.42, 0.36, 0.08], boa: [0.05, 0.28, 0.16], falhou: [0.4, 0.02, 0.06] }[tipo].map((c) => c * SOR.calmo.luz));
      },
      chapinhar(x, z, forca) {
        ondas[vezOnda++ % 3].set(x, z, 0, forca);
        for (let i = 0; i < 34 * forca; i++) {
          const a = random() * PI * 2, v = 0.6 + random() * 1.7;
          gotas.largar([x + cos(a) * 0.25, AGUA, z + sin(a) * 0.25], [cos(a) * v, (2.6 + random() * 3.6) * (0.6 + 0.4 * forca), sin(a) * v * 0.8], 0.7 + random() * 1.1, i % 3 ? '#dff8ff' : '#8fe6fb');
        }
      },
      /** Linha de espuma a toda a largura, quando uma parede mergulha à frente da plataforma. */
      afundar(z) { for (let i = 0; i < 16; i++) gotas.largar([(random() * 2 - 1) * 2.2, AGUA, z + 0.1], [(random() - 0.5) * 1.2, 1.4 + random() * 2.2, 0.4 + random() * 0.8], 0.6 + random() * 0.8); },
      libertar() {
        homemDoMicro.libertar();
        efeitos.libertar();
        SOR.libertar(g);
      },
    };
    return eu;
  }

  return { criar, AGUA, FRENTE };
})();
