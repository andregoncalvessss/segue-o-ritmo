/*
 * pincel.js — Desenha objetos 3D com formas simples (caixas, esferas, cilindros…) e os fundos
 * animados dos menus.
 *
 *   const p = SOR.pincel(grupo);
 *   p('caixa', '#ff5a5f', [x, y, z], [largura, altura, fundura], { rot: [rx, ry, rz], luz: true });
 *
 * As formas têm raio 1 e altura 1, por isso o tamanho é o que se lê na chamada. Em vez do nome de
 * uma forma também se pode dar uma geometria do three.js. luz: true = cor viva, que não depende da
 * luz da cena (lâmpadas, néons). Devolve a malha criada; no fim, o grupo junta-se numa só com
 * SOR.fundir (jogos/fundir.js).
 */
SOR.pincel = (function () {
  const THREE = AFRAME.THREE;
  let geos = null;
  function formas() {
    geos = geos || {
      caixa: new THREE.BoxGeometry(1, 1, 1),
      esfera: new THREE.SphereGeometry(1, 18, 14),
      bolinha: new THREE.SphereGeometry(1, 8, 6),                                      // para coisas pequenas
      meia: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      cilindro: new THREE.CylinderGeometry(1, 1, 1, 20),
      disco: new THREE.CylinderGeometry(1, 1, 1, 48),
      cone: new THREE.ConeGeometry(1, 1, 18),
      tronco: new THREE.CylinderGeometry(0.72, 1, 1, 20),                              // mais estreito em cima
      prisma: new THREE.CylinderGeometry(1, 1, 1, 3).rotateY(Math.PI / 3).rotateX(Math.PI / 2), // telhado, ao comprido em z
      fatia: new THREE.ExtrudeGeometry(new THREE.Shape().absarc(0, 0, 1, Math.PI, Math.PI * 2),         // meia roda, com o corte para cima
        { depth: 1, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -0.5),
      aro: new THREE.TorusGeometry(1, 0.14, 8, 20),
      arco: new THREE.TorusGeometry(1, 0.38, 12, 20, Math.PI),                         // meio aro, grosso
      cunha: (() => { // caixa com a frente (+x) mais baixa: capôs e narizes
        const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getX(i) > 0 && p.getY(i) > 0) p.setY(i, -0.1);
        g.computeVertexNormals();
        return g;
      })(),
    };
    return geos;
  }

  return (grupo) => (forma, cor, pos, tam = 1, { rot, luz } = {}) => {
    const M = luz ? THREE.MeshBasicMaterial : THREE.MeshToonMaterial;
    const m = new THREE.Mesh(forma.isBufferGeometry ? forma : formas()[forma], new M({ color: new THREE.Color(cor) }));
    m.position.set(...pos);
    if (typeof tam === 'number') m.scale.setScalar(tam); else m.scale.set(...tam);
    if (rot) m.rotation.set(...rot);
    grupo.add(m);
    return m;
  };
})();

/**
 * Fio de lâmpadas que piscam à vez: os pontos [x, y, z] alternam entre dois materiais, e quem
 * anima o cenário só tem de lhes mudar a cor.
 */
SOR.lampadas = function (pai, pontos, r, materiais) {
  for (const par of [0, 1]) {
    const g = new AFRAME.THREE.Group(), p = SOR.pincel(g);
    pontos.forEach((pt, i) => { if (i % 2 === par) p('bolinha', '#ffffff', pt, r, { luz: true }); });
    pai.add(SOR.fundir(g, { volume: false, brilho: materiais[par] }));
  }
};

/**
 * Fundo que enche o ecrã, pintado por um shader: vPos vai de −1 a 1 em x e em y.
 * É o último a ser desenhado, por isso só pinta o que a cena deixou livre.
 *
 * Com óculos VR (oculos.js) não há "ecrã": a mesma pintura fica à volta de quem joga, como um céu. Cada ponto sabe para que
 * lado do mundo está virado e vPos passa a ser esse ângulo; o que se via no ecrã fica em frente, com o mesmo tamanho.
 */
SOR.emVR = { sorVR: { value: 0 }, sorVista: { value: new AFRAME.THREE.Vector3(0.7, 0.44, 0) } }; // ligado? · meio campo de visão do jogo (x, y) e inclinação da câmara dele, em radianos
SOR.fundoDeEcra = function (pintura, uniforms) {
  const THREE = AFRAME.THREE;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vEcra; varying vec3 vPara; uniform float sorVR;
      void main() {
        vEcra = position.xy; vPara = vec3(0.0, 0.0, -1.0);
        if (sorVR > 0.5) { vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vPara = inverse(mat3(viewMatrix)) * (v.xyz / v.w); }
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: `varying vec2 vEcra; varying vec3 vPara; uniform float sorVR; uniform vec3 sorVista;
      vec2 vPos;
      ${pintura.replace(/varying vec2 vPos;/g, '').replace(/void main\(\s*\)/, 'void pintar()')}
      void main() {
        vec3 d = normalize(vPara);
        vPos = sorVR < 0.5 ? vEcra : vec2(atan(d.x, -d.z) / sorVista.x, (asin(clamp(d.y, -1.0, 1.0)) - sorVista.z) / sorVista.y);
        pintar();
      }`,
    uniforms: { ...uniforms, ...SOR.emVR }, depthWrite: false, fog: false,
  }));
  m.geometry.userData.propria = m.material.userData.proprio = true; // (SOR.libertar apaga-os)
  m.frustumCulled = false;
  m.renderOrder = 1500;
  return m;
};

/**
 * Feixe de um holofote: nasce na origem, abre para cima (+y) e desfaz-se com a distância e nas bordas.
 * forca = brilho; atras: true desenha só a metade de trás, para não tapar quem está dentro do feixe.
 */
SOR.feixe = function (cor, raio, comprido, { forca = 0.5, atras = false } = {}) {
  const THREE = AFRAME.THREE;
  const geo = new THREE.ConeGeometry(raio, comprido, 32, 1, true).rotateX(Math.PI).translate(0, comprido / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { cor: { value: new THREE.Color(cor).convertLinearToSRGB() }, forca: { value: forca } },
    vertexShader: `varying vec3 vNormal2, vOlhar; varying float vPerto;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormal2 = normalMatrix * normal; vOlhar = -p.xyz; vPerto = 1.0 - uv.y;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying vec3 vNormal2, vOlhar; varying float vPerto; uniform vec3 cor; uniform float forca;
      void main() {
        float meio = abs(dot(normalize(vNormal2), normalize(vOlhar)));
        gl_FragColor = vec4(cor * forca * pow(meio, 1.5) * (1.0 - vPerto) * min(1.0, vPerto * 8.0), 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: atras ? THREE.BackSide : THREE.FrontSide,
  }));
  m.geometry.userData.propria = m.material.userData.proprio = true;
  m.renderOrder = 1600; // depois do fundo do ecrã
  return m;
};

/**
 * Textura de símbolos brancos, casa sim, casa não, que se repete em todas as direções.
 * desenhos = lista de funções (g) que pintam num quadrado de lado 2, centrado na origem.
 */
SOR.azulejo = function (desenhos) {
  const T = 512, N = 4, passo = T / N, tela = document.createElement('canvas');
  tela.width = tela.height = T;
  const g = tela.getContext('2d');
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';
  let vez = 0;
  for (let l = 0; l < N; l++) {
    for (let c = l % 2; c < N; c += 2) {
      g.save();
      g.translate((c + 0.5) * passo, (l + 0.5) * passo);
      g.rotate(((vez * 5) % 7 - 3) * 0.13);
      g.scale(passo * 0.34, passo * 0.34);
      desenhos[(vez + l) % desenhos.length](g);
      g.restore();
      vez++;
    }
  }
  const t = new AFRAME.THREE.CanvasTexture(tela);
  t.wrapS = t.wrapT = AFRAME.THREE.RepeatWrapping;
  return t;
};
