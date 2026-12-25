/*
 * jardim.js — O cenário da sessão guiada (aula.js): uma aula de ginástica no jardim, de manhã.
 *
 * Os dois bonecos estão em z = 0, virados para a câmara (+z), cada um no seu tapete: quem ensina à
 * esquerda e o jogador à direita. Nos alongamentos o sol está mais baixo e a luz é mais quente.
 *
 *   const jardim = SOR.jardim.criar({ lado: 1.02, tarde: false });   cena.add(jardim.g);
 *   jardim.animar(t, batida);       batida = batidas desde o início da música
 *   jardim.libertar();
 */
SOR.jardim = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, exp, abs } = Math;
  const FLORES = ['#ff5a5f', '#ffd23f', '#ff8fc8', '#ffffff', '#b48cff'];

  function arvore(p, x, z, k, copa, clara) {
    p('tronco', '#8a5a3a', [x, 0.75 * k, z], [0.2 * k, 1.6 * k, 0.2 * k]);
    p('esfera', copa, [x, 2.2 * k, z], [1.05 * k, 1.1 * k, 1 * k]); p('esfera', clara, [x + 0.5 * k, 2.7 * k, z + 0.25 * k], 0.68 * k); p('esfera', clara, [x - 0.55 * k, 1.9 * k, z + 0.4 * k], 0.55 * k);
    for (const [dx, y] of [[-0.3, 2.6], [0.35, 2.05], [0.75, 2.75], [-0.75, 2.1]]) p('bolinha', '#ff7a6b', [x + dx * k, y * k, z + 0.98 * k], 0.085 * k);
  }

  function chao() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('disco', '#7ed56f', [0, -0.1, -14], [40, 0.2, 40]);
    p('esfera', '#a5e57f', [0, -0.35, -0.8], [6.4, 0.37, 3.6]);                       // clareira onde se faz a aula
    for (const [x, z, r, h, c] of [[-13, -27, 11, 4.4, '#6cc566'], [12, -29, 13, 5.6, '#5fb95f'], [0, -33, 15, 4.2, '#83d477']]) p('esfera', c, [x, -0.6, z], [r, h, r * 0.7]);
    // Caminho de pedras até ao fundo
    for (let i = 0; i < 15; i++) p('disco', i % 2 ? '#f3dfb4' : '#e8cf9a', [sin(i * 0.55) * 0.9, 0.012, -3.4 - i * 0.95], [0.46 - i * 0.008, 0.03, 0.34 - i * 0.006]);
    // Lago com nenúfares
    p('disco', '#f3dfb4', [5.6, 0.005, -8.2], [2.75, 0.05, 1.75]); p('disco', '#5cc8ff', [5.6, 0.025, -8.2], [2.5, 0.05, 1.5]); p('disco', '#9be2ff', [5.2, 0.045, -8.4], [1.5, 0.03, 0.6]);
    for (const [x, z] of [[4.4, -7.7], [6.8, -8.1], [5.9, -7.4]]) { p('disco', '#3da35a', [x, 0.07, z], [0.28, 0.03, 0.24]); p('bolinha', '#ff8fc8', [x + 0.08, 0.13, z], 0.09); }
    arvore(p, -4.5, -5.6, 1.25, '#4fae5c', '#6cc566'); arvore(p, 4.5, -4.9, 1.05, '#43a056', '#63bf62'); arvore(p, -7.6, -9.5, 1.7, '#43a056', '#5fb95f'); arvore(p, 9.4, -11.5, 1.9, '#4fae5c', '#6cc566'); arvore(p, -2.9, -14, 1.6, '#4fae5c', '#74cc6c');
    // Banco de jardim
    for (const y of [0.45, 0.72, 0.9]) p('caixa', '#d98a4a', [-2.9, y, y > 0.5 ? -3.75 : -3.5], [1.5, 0.07, y > 0.5 ? 0.06 : 0.46]);
    for (const s of [-1, 1]) { p('caixa', '#59607a', [-2.9 + s * 0.62, 0.22, -3.5], [0.07, 0.44, 0.42]); p('caixa', '#59607a', [-2.9 + s * 0.62, 0.68, -3.79], [0.07, 0.56, 0.05]); }
    // Canteiros
    for (let i = 0; i < 64; i++) {
      const s = i % 2 ? 1 : -1, x = s * (2.5 + ((i * 37) % 100) / 34), z = -0.4 - ((i * 53) % 100) / 38, h = 0.16 + ((i * 7) % 5) * 0.03;
      p('cilindro', '#3da35a', [x, h / 2, z], [0.014, h, 0.014]); p('bolinha', FLORES[i % 5], [x, h + 0.02, z], [0.07, 0.05, 0.07]); p('bolinha', FLORES[i % 5] === '#ffd23f' ? '#ff9f45' : '#ffd23f', [x, h + 0.055, z + 0.02], 0.028);
    }
    return SOR.fundir(g);
  }

  /** Tapetes, a coluna de som e as garrafas de água. */
  function aula(lado) {
    const g = new THREE.Group(), p = SOR.pincel(g);
    for (const [x, cor, risca] of [[-lado, '#b48cff', '#d9c4ff'], [lado, '#ff8f6b', '#ffd0b8']]) {
      p('caixa', cor, [x, 0.02, 0.1], [1.25, 0.05, 1.5]);
      for (const s of [-1, 1]) p('caixa', risca, [x + s * 0.52, 0.05, 0.1], [0.05, 0.01, 1.5]);
      p('cilindro', '#e6f7ff', [x + 0.82, 0.16, 0.25], [0.06, 0.27, 0.06]); p('cilindro', '#4cc9f0', [x + 0.82, 0.33, 0.25], [0.035, 0.07, 0.035]); p('cilindro', '#4cc9f0', [x + 0.82, 0.13, 0.25], [0.063, 0.1, 0.063]);
    }
    return SOR.fundir(g);
  }
  function coluna() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('caixa', '#ff5a5f', [0, 0.26, 0], [0.86, 0.46, 0.26]); p('caixa', '#fff3cf', [0, 0.41, 0.135], [0.3, 0.1, 0.01]);
    for (const s of [-1, 1]) for (const [c, r, z] of [['#20253f', 0.155, 0.12], ['#59607a', 0.11, 0.135], ['#ffd23f', 0.045, 0.15]]) p('cilindro', c, [s * 0.26, 0.24, z], [r, 0.03, r], { rot: [PI / 2, 0, 0] });
    p('arco', '#20253f', [0, 0.47, 0], [0.3, 0.17, 0.08]);
    return SOR.fundir(g);
  }
  function borboleta(cor) {
    const g = new THREE.Group(), asas = [-1, 1].map((s) => {
      const a = new THREE.Group(), p = SOR.pincel(a);
      p('esfera', cor, [s * 0.075, 0.03, 0], [0.075, 0.06, 0.008]); p('esfera', '#fff3cf', [s * 0.055, -0.045, 0], [0.05, 0.04, 0.008]);
      const f = SOR.fundir(a); g.add(f);
      return f;
    });
    return { g, asas };
  }

  const ceu = (tarde) => SOR.fundoDeEcra(`uniform float tempo, aspeto, tarde;
    float bola(vec2 p, vec2 c, float r) { return smoothstep(r, r * 0.86, length((p - c) * vec2(0.62, 1.0))); }
    float nuvem(vec2 p) { return max(max(bola(p, vec2(0.0), 0.075), bola(p, vec2(0.11, -0.02), 0.055)), max(bola(p, vec2(-0.12, -0.02), 0.055), bola(p, vec2(0.02, -0.035), 0.05))); }
    void main() {
      vec2 p = vPos * vec2(aspeto, 1.0);
      float y = vPos.y * 0.5 + 0.5;
      vec3 manha = mix(vec3(0.86, 0.96, 1.0), vec3(0.36, 0.72, 0.98), smoothstep(0.35, 1.0, y));
      vec3 poente = mix(vec3(1.0, 0.86, 0.66), vec3(0.62, 0.66, 0.95), smoothstep(0.4, 1.0, y));
      vec3 c = mix(manha, poente, tarde);
      vec2 s = p - vec2(-0.05 * aspeto, mix(0.74, 0.44, tarde));
      float r = length(s), a = atan(s.y, s.x);
      vec3 luz = mix(vec3(1.0, 0.93, 0.62), vec3(1.0, 0.72, 0.42), tarde);
      c = mix(c, luz, 0.5 * smoothstep(0.75, 0.1, r) * (0.75 + 0.25 * smoothstep(-0.2, 0.2, sin(a * 14.0 + tempo * 0.12))));
      c = mix(c, vec3(1.0, 0.97, 0.82), smoothstep(0.125, 0.115, r));
      for (int i = 0; i < 4; i++) {
        float f = float(i), x = mod(f * 1.27 + tempo * (0.008 + 0.003 * f), 2.0 * aspeto + 0.8) - aspeto - 0.4;
        c = mix(c, vec3(1.0), 0.9 * nuvem((p - vec2(x, 0.5 + 0.13 * sin(f * 2.4 + 1.0))) / (1.5 + 0.3 * f)));
      }
      gl_FragColor = vec4(c, 1.0);
    }`, { tempo: { value: 0 }, aspeto: { value: 1.6 }, tarde: { value: tarde ? 1 : 0 } });

  function criar({ lado, tarde = false }) {
    const g = new THREE.Group(), fundo = ceu(tarde), musica = coluna();
    musica.position.set(0, 0, -0.75);
    const bichos = ['#ff9f45', '#5cc8ff', '#ff8fc8'].map(borboleta);
    g.add(fundo, chao(), aula(lado), musica, ...bichos.map((b) => b.g));
    return {
      g, HORIZONTE: tarde ? '#ffe0b8' : '#dff3ff',
      animar(t, batida) {
        const { width, height } = document.querySelector('a-scene').canvas, pulso = exp(-5 * (((batida % 1) + 1) % 1));
        fundo.material.uniforms.tempo.value = t;
        fundo.material.uniforms.aspeto.value = width / height;
        musica.scale.set(1 + 0.05 * pulso, 1 - 0.05 * pulso, 1 + 0.05 * pulso);
        bichos.forEach(({ g: b, asas }, i) => {
          const a = t * (0.32 + i * 0.07) + i * 2.1, abre = 0.25 + 0.95 * abs(sin(t * 9 + i));
          b.position.set(sin(a) * (2.2 + i * 0.5), 1.05 + 0.4 * sin(a * 2.3 + i), -1.3 + 0.7 * cos(a * 1.4));
          b.rotation.y = 0.5 * sin(a);
          asas[0].rotation.y = abre; asas[1].rotation.y = -abre;
        });
      },
      libertar() { SOR.libertar(g); },
    };
  }

  return { criar };
})();
