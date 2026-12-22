/*
 * publico.js — Público de bancada: centenas de pessoas a saltar, desenhadas de uma só vez.
 *
 * São todas a mesma figura (corpo, cabeça, cabelo, olhos e braços), cada uma com as suas cores,
 * tamanho e ritmo. Quem as faz saltar e levantar os braços é a placa gráfica (no shader), por
 * isso ter 40 ou 400 pessoas quase não faz diferença ao jogo.
 *
 *   const gente = SOR.publico([{ x, y, z, giro }, …]);   lugares: pés da pessoa e para onde olha
 *   pai.add(gente.malha);
 *   gente.animar(t, dt, batida);    batida = batidas desde o início da música
 *   gente.festejar(1);              braços no ar durante um bocado (0 a 1)
 *   gente.rir();                    encolhem-se a rir
 *   gente.onda();                   a "onda" percorre a bancada
 */
SOR.publico = (function () {
  const THREE = AFRAME.THREE;
  const PELES = ['#ffd9b0', '#f1b98a', '#c98a5b', '#8a5a3a'];
  const ROUPAS = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#6fdc7c', '#ff8fc8', '#b48cff', '#ffffff', '#ff9f45'];
  const CABELOS = ['#3a2417', '#6b4226', '#f0b43c', '#1f1f2e', '#c4552d'];
  const OMBRO = [0.16, 0.6]; // m: onde o braço roda

  /** Uma pessoa com 1,05 m. A cor de cada vértice diz o que ele é: r = pele, g = roupa, b = cabelo. */
  function pessoa() {
    const partes = [];
    const parte = (geo, [r, g, b], x, y, z, lado = 0) => {
      geo.translate(x, y, z);
      const n = geo.attributes.position.count, cor = new Float32Array(n * 3), braco = new Float32Array(n).fill(lado);
      for (let i = 0; i < n; i++) cor.set([r, g, b], i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
      geo.setAttribute('braco', new THREE.BufferAttribute(braco, 1));
      partes.push(geo);
    };
    parte(new THREE.CapsuleGeometry(0.17, 0.36, 3, 9), [0, 1, 0], 0, 0.36, 0);
    parte(new THREE.SphereGeometry(0.19, 12, 9), [1, 0, 0], 0, 0.86, 0);
    parte(new THREE.SphereGeometry(0.203, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.47).rotateX(-0.22), [0, 0, 1], 0, 0.875, -0.012);
    for (const l of [-1, 1]) {
      parte(new THREE.SphereGeometry(0.026, 6, 4), [0, 0, 0], l * 0.062, 0.88, 0.178);
      parte(new THREE.CapsuleGeometry(0.05, 0.3, 2, 6), [1, 0, 0], l * OMBRO[0], OMBRO[1] - 0.17, 0.03, l);
    }
    const junta = new THREE.BufferGeometry(), nv = partes.reduce((s, g) => s + g.attributes.position.count, 0);
    for (const [nome, tam] of [['position', 3], ['normal', 3], ['color', 3], ['braco', 1]]) {
      const tudo = new Float32Array(nv * tam);
      let i = 0;
      for (const g of partes) { tudo.set(g.attributes[nome].array, i); i += g.attributes[nome].array.length; }
      junta.setAttribute(nome, new THREE.BufferAttribute(tudo, tam));
    }
    const indices = [];
    let base = 0;
    for (const g of partes) { for (const i of g.index.array) indices.push(i + base); base += g.attributes.position.count; g.dispose(); }
    junta.setIndex(indices);
    return junta;
  }

  const CABECALHO = `
    attribute vec3 corPele, corRoupa, corCabelo, jeito; // jeito = fase, energia, segundo ritmo
    attribute float braco;
    uniform float tempo, batida, alegria, riso, onda;
    vec3 mexer(vec3 p, vec3 onde) {
      float passa = exp(-pow((onde.z - onda) * 0.42, 2.0));
      float ar = clamp(alegria * 1.4 * jeito.y + passa * 1.3, 0.0, 1.0);
      if (braco != 0.0) { // em baixo → no ar, a abanar
        float a = braco * (0.42 + 2.2 * ar + sin(tempo * 9.0 + jeito.x + braco) * 0.28 * ar);
        vec2 ombro = vec2(braco * ${OMBRO[0].toFixed(2)}, ${OMBRO[1].toFixed(2)}), q = p.xy - ombro;
        p.xy = ombro + mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
      }
      float tomba = sin(tempo * 1.6 + jeito.x) * 0.1 + sin(tempo * 17.0 + jeito.x) * 0.06 * riso;
      p.x += tomba * p.y;
      p.y += abs(sin(3.14159 * batida + jeito.z)) * (0.05 + 0.24 * alegria * jeito.y) + passa * 0.2 + abs(sin(tempo * 13.0 + jeito.x * 2.0)) * 0.07 * riso;
      return p;
    }
    void main() {`;

  return function (lugares) {
    const geo = pessoa(), n = lugares.length, cor = new THREE.Color();
    const um = (l) => l[Math.floor(Math.random() * l.length)];
    const porPessoa = (nome, valor) => {
      const dados = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) dados.set(valor(i), i * 3);
      geo.setAttribute(nome, new THREE.InstancedBufferAttribute(dados, 3));
    };
    const sorteada = (lista) => () => cor.set(um(lista)).toArray();
    porPessoa('corPele', sorteada(PELES));
    porPessoa('corRoupa', sorteada(ROUPAS));
    porPessoa('corCabelo', sorteada(CABELOS));
    porPessoa('jeito', () => { const f = Math.random() * Math.PI * 2; return [f, 0.55 + Math.random() * 0.75, f * 0.12]; });

    const uniforms = { tempo: { value: 0 }, batida: { value: 0 }, alegria: { value: 0 }, riso: { value: 0 }, onda: { value: 99 } };
    const mat = new THREE.MeshToonMaterial({ vertexColors: true });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('void main() {', CABECALHO)
        .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = color.r * corPele + color.g * corRoupa + color.b * corCabelo;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = mexer(transformed, instanceMatrix[3].xyz);');
    };
    const malha = new THREE.InstancedMesh(geo, mat, n);
    geo.userData.propria = mat.userData.proprio = true; // (SOR.libertar apaga-os)
    malha.frustumCulled = false;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), eixo = new THREE.Vector3(0, 1, 0);
    lugares.forEach(({ x, y, z, giro = 0, tam = 1 }, i) => {
      const t = tam * (0.94 + Math.random() * 0.14);
      malha.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(eixo, giro), new THREE.Vector3(t, t, t)));
    });
    const zs = lugares.map((l) => l.z), perto = Math.max(...zs) + 3, longe = Math.min(...zs) - 3;

    return {
      malha,
      animar(t, dt, batida) {
        uniforms.tempo.value = t;
        uniforms.batida.value = batida;
        for (const u of [uniforms.alegria, uniforms.riso]) u.value = Math.max(0, u.value - dt / 1500);
        if (uniforms.onda.value < 90) { uniforms.onda.value -= dt * 0.022; if (uniforms.onda.value < longe) uniforms.onda.value = 99; }
      },
      festejar(k) { uniforms.alegria.value = Math.max(uniforms.alegria.value, k); },
      rir() { uniforms.riso.value = 1; },
      onda() { uniforms.onda.value = perto; },
    };
  };
})();
