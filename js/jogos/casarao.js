/*
 * casarao.js — O cenário da Mansão Maluca (mansao.js): as salas às escuras, as lanternas, os fantasmas e os morcegos.
 *
 * As salas estão em fila e a porta do fundo de cada uma dá para a seguinte. Tudo o que está parado numa sala é uma
 * malha só (fundir.js). A luz calcula-se para cada ponto do ecrã (TINTA): quase nada no escuro e a cor inteira
 * dentro do cone de uma lanterna ou com o candeeiro aceso.
 *
 *   const c = SOR.casarao.criar({ salas: 5, feixe: 0.17 });   cena.add(c.g);
 *   c.apontar(0, de, dir);          lanterna 0 (esquerda) ou 1: de onde sai a luz e para onde vai (Vector3)
 *   c.salas[i].acender(k);          0 = às escuras, 1 = candeeiro aceso
 *   c.salas[i].porta(k);            0 = fechada, 1 = aberta
 *   c.salas[i].sitios               esconderijos: { lado, de: Vector3, ate: Vector3, teto }
 *   c.mostrar(i);                   só esta sala e a seguinte ficam visíveis
 *   c.apagar();                     guarda as lanternas
 *   c.animar(t);   c.libertar();
 *   SOR.casarao.fantasma('gordo')   → { g, cara('susto'), chapeu(sim), luz, alfa, animar(t) }
 *   SOR.casarao.morcego()           → { g, acordar(), bater(t) }
 */
SOR.casarao = (function () {
  const THREE = AFRAME.THREE;
  const { PI, sin, cos, tan, atan2, floor, random } = Math;
  const COMP = 8, LARG = 10.4, ALTO = 4.7, FUNDO = -3.4; // m: comprimento, largura e altura das salas; z da parede do fundo
  const PORTA = [1.9, 2.7];
  const um = (l) => l[floor(random() * l.length)];
  const CIMA = new THREE.Vector3(0, 1, 0);
  const deitado = { rot: [PI / 2, 0, 0] };
  const montar = (f) => { const g = new THREE.Group(); f(SOR.pincel(g), g); return SOR.fundir(g); };

  /* ======================= A luz das lanternas ======================= */
  const TINTA = {
    vertexShader: `varying vec3 vP, vN, vC;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xyz; vN = mat3(modelMatrix) * normal; vC = pow(color, vec3(0.4545));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `varying vec3 vP, vN, vC; uniform vec3 de[2], dir[2]; uniform float abre, acesa;
      void main() {
        vec3 n = normalize(vN);
        vec3 luz = mix(vec3(0.17, 0.17, 0.36) * (0.85 + 0.25 * n.y), vec3(1.0, 0.95, 0.86) * (0.88 + 0.14 * n.y), acesa);
        for (int i = 0; i < 2; i++) {
          vec3 d = vP - de[i]; d /= length(d);
          float a = acos(clamp(dot(d, dir[i]), -1.0, 1.0)) / abre;                       // 1 = na borda do cone
          float k = smoothstep(1.05, 0.95, a) * mix(1.0, 0.68, smoothstep(0.5, 0.95, a)); // mais forte ao meio
          luz += vec3(1.0, 0.9, 0.62) * k * (0.6 + 0.45 * max(0.0, -dot(n, d))) * (1.0 - 0.75 * acesa);
        }
        gl_FragColor = vec4(vC * min(luz, vec3(1.2)), 1.0);
      }`,
  };

  /* ======================= Móveis ======================= */
  // Cada um tem a base no chão, a frente virada para nós (+z) e h = altura a que um fantasma espreita por trás dele
  const MOVEIS = {
    arca: { h: 1.05, faz(p) {
      p('caixa', '#9a5b2e', [0, 0.36, 0], [1.5, 0.72, 0.8]); p('cilindro', '#b87342', [0, 0.72, 0], [0.4, 1.5, 0.4], { rot: [0, 0, PI / 2] });
      for (const x of [-0.6, 0, 0.6]) { p('caixa', '#ffd23f', [x, 0.36, 0.01], [0.1, 0.74, 0.82]); p('cilindro', '#ffd23f', [x, 0.72, 0], [0.42, 0.1, 0.42], { rot: [0, 0, PI / 2] }); }
      p('caixa', '#fff0a8', [0, 0.66, 0.44], [0.22, 0.26, 0.06]);
    } },
    relogio: { h: 2.25, faz(p) {
      p('caixa', '#8a4b26', [0, 1.05, 0], [0.82, 2.1, 0.5]); p('caixa', '#a8622f', [0, 0.16, 0], [1, 0.32, 0.62]); p('caixa', '#a8622f', [0, 2.12, 0], [1, 0.14, 0.62]); p('bolinha', '#ffd23f', [0, 2.26, 0.1], 0.09);
      p('disco', '#fff3dc', [0, 1.7, 0.25], [0.32, 0.04, 0.32], deitado); p('caixa', '#0d1430', [0, 1.79, 0.29], [0.035, 0.2, 0.01]); p('caixa', '#0d1430', [0.07, 1.7, 0.29], [0.15, 0.035, 0.01]);
      p('caixa', '#3a2416', [0, 0.82, 0.252], [0.5, 0.95, 0.01]); p('caixa', '#ffd23f', [0.05, 0.92, 0.27], [0.03, 0.6, 0.01], { rot: [0, 0, 0.12] }); p('disco', '#ffd23f', [0.09, 0.6, 0.27], [0.12, 0.02, 0.12], deitado);
    } },
    armadura: { h: 2.05, faz(p) {
      const A = '#a9bcd6', E = '#7d90ad';
      p('caixa', '#8a4b26', [0, 0.1, 0], [0.95, 0.2, 0.7]); for (const l of [-1, 1]) { p('cilindro', A, [l * 0.15, 0.55, 0], [0.11, 0.7, 0.11]); p('esfera', E, [l * 0.15, 0.62, 0.06], 0.12); p('esfera', E, [l * 0.4, 1.42, 0], 0.17); p('cilindro', A, [l * 0.46, 1.08, 0.03], [0.09, 0.6, 0.09]); }
      p('tronco', A, [0, 1.18, 0], [0.34, 0.66, 0.26], { rot: [PI, 0, 0] }); p('caixa', '#ffd23f', [0, 0.9, 0], [0.5, 0.08, 0.38]);
      p('cilindro', A, [0, 1.74, 0], [0.2, 0.34, 0.2]); p('meia', A, [0, 1.9, 0], 0.2); p('caixa', '#1c2440', [0, 1.8, 0.17], [0.28, 0.05, 0.08]); p('caixa', E, [0, 1.7, 0.18], [0.05, 0.22, 0.06]);
      p('cone', '#ff5a5f', [0, 2.2, -0.04], [0.1, 0.36, 0.1]); p('cilindro', '#8a5a34', [0.62, 1.1, 0.12], [0.03, 2.1, 0.03]); p('cone', '#dfe8f5', [0.62, 2.28, 0.12], [0.09, 0.34, 0.05]);
    } },
    planta: { h: 1.5, faz(p) {
      p('tronco', '#e07a4a', [0, 0.3, 0], [0.42, 0.6, 0.42], { rot: [PI, 0, 0] }); p('cilindro', '#f09a68', [0, 0.6, 0], [0.45, 0.1, 0.45]);
      for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.16 + (i % 3) * 0.14; p('esfera', i % 2 ? '#3fae5c' : '#5fc872', [cos(a) * r, 0.95 + (i % 4) * 0.16, sin(a) * r * 0.6], [0.13, 0.36, 0.06], { rot: [0, -a, cos(a) * -0.55] }); }
    } },
    barril: { h: 1.2, faz(p) {
      p('cilindro', '#b0713f', [0, 0.58, 0], [0.5, 1.16, 0.5]); for (const y of [0.16, 0.58, 1]) p('cilindro', '#5a6378', [0, y, 0], [0.53, 0.09, 0.53]); p('disco', '#d79a5f', [0, 1.165, 0], [0.44, 0.02, 0.44]);
      p('cilindro', '#ffd23f', [0, 0.4, 0.55], [0.05, 0.2, 0.05], deitado); p('esfera', '#6fdc7c', [0.75, 0.24, 0.2], 0.24); p('esfera', '#ff5a5f', [0.98, 0.18, 0.42], 0.17);
    } },
    fogao: { h: 1.6, faz(p) {
      p('caixa', '#f4f1e8', [0, 0.52, 0], [1.4, 1.04, 0.8]); p('caixa', '#39415c', [0, 1.06, 0], [1.44, 0.06, 0.84]); p('caixa', '#39415c', [0, 0.42, 0.41], [0.96, 0.5, 0.03]); p('caixa', '#ff9f45', [0, 0.36, 0.43], [0.8, 0.26, 0.02]); p('caixa', '#c8cfdd', [0, 0.74, 0.45], [0.9, 0.05, 0.05]);
      for (let i = 0; i < 4; i++) p('cilindro', '#ff5a5f', [-0.45 + i * 0.3, 0.92, 0.41], [0.06, 0.06, 0.06], deitado);
      p('cilindro', '#e8453c', [-0.28, 1.28, 0], [0.33, 0.38, 0.33]); p('disco', '#ff7a6e', [-0.28, 1.49, 0], [0.35, 0.05, 0.35]); p('bolinha', '#ffd23f', [-0.28, 1.56, 0], 0.07); p('cilindro', '#5a6378', [0.4, 1.14, 0], [0.25, 0.1, 0.25]);
    } },
    frigorifico: { h: 2.25, faz(p) {
      p('caixa', '#8fe3d4', [0, 1.1, 0], [1.15, 2.2, 0.76]); p('caixa', '#5fbfae', [0, 1.45, 0.385], [1.15, 0.03, 0.01]); for (const [y, a] of [[1.75, 0.36], [0.95, 0.6]]) p('caixa', '#ffffff', [-0.44, y, 0.42], [0.06, a, 0.06]);
      for (const [x, y, c] of [[0.2, 1.8, '#ffd23f'], [0.36, 1.68, '#ff5a8f'], [0.12, 1.16, '#5b9bff']]) p('esfera', c, [x, y, 0.39], [0.075, 0.075, 0.03]); p('caixa', '#ffffff', [0.24, 0.86, 0.39], [0.32, 0.4, 0.01], { rot: [0, 0, 0.08] });
    } },
    mesa: { h: 1.45, faz(p) { // com uma abóbora
      p('caixa', '#c98f4e', [0, 0.82, 0], [1.6, 0.09, 0.9]); for (const x of [-0.66, 0.66]) for (const z of [-0.32, 0.32]) p('cilindro', '#a8703a', [x, 0.4, z], [0.06, 0.8, 0.06]);
      p('caixa', '#ffffff', [0, 0.875, 0], [0.66, 0.02, 0.92]); p('caixa', '#ff5a5f', [0, 0.7, 0.46], [0.66, 0.34, 0.015]);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; p('esfera', i % 2 ? '#ff9f2e' : '#f58a1c', [cos(a) * 0.14, 1.13, sin(a) * 0.12], [0.19, 0.25, 0.19]); } p('cilindro', '#4f8f3a', [0, 1.42, 0], [0.04, 0.14, 0.04], { rot: [0, 0, 0.2] });
    } },
    poltrona: { h: 1.6, faz(p) {
      const R = '#e0457b', E = '#b52d5f';
      p('caixa', R, [0, 0.42, 0.04], [1.2, 0.36, 0.95]); p('caixa', E, [0, 0.14, 0], [1.3, 0.2, 0.9]); p('caixa', R, [0, 0.98, -0.34], [1.2, 1.05, 0.26]); p('esfera', R, [0, 1.46, -0.34], [0.6, 0.18, 0.14]);
      for (const l of [-1, 1]) { p('caixa', E, [l * 0.66, 0.5, 0.04], [0.24, 0.56, 0.98]); p('cilindro', E, [l * 0.66, 0.78, 0.04], [0.15, 0.98, 0.15], deitado); } for (const x of [-0.3, 0, 0.3]) p('bolinha', '#ffd23f', [x, 1.1, -0.2], 0.045); p('caixa', '#ffd23f', [0.2, 0.74, 0.06], [0.4, 0.34, 0.14], { rot: [-0.5, 0, 0.3] });
    } },
    estante: { h: 2.35, faz(p) {
      p('caixa', '#7a4424', [0, 1.14, -0.1], [1.5, 2.28, 0.4]); p('caixa', '#4a2815', [0, 1.16, 0.08], [1.32, 2.06, 0.06]);
      const cores = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#6fdc7c', '#b48cff', '#ff9f45', '#ffffff'];
      for (let a = 0; a < 4; a++) { p('caixa', '#a8622f', [0, 0.14 + a * 0.52, 0.14], [1.4, 0.06, 0.32]); for (let i = 0, x = -0.62; x < 0.56; i++) { const l = 0.08 + ((i * 7 + a * 3) % 4) * 0.022, h = 0.28 + ((i * 5 + a) % 4) * 0.035; p('caixa', cores[(i * 3 + a * 2) % 7], [x + l / 2, 0.17 + a * 0.52 + h / 2, 0.16], [l * 0.92, h, 0.22]); x += l; } }
    } },
    globo: { h: 1.55, faz(p) {
      p('cilindro', '#8a4b26', [0, 0.06, 0], [0.42, 0.12, 0.42]); p('cilindro', '#a8622f', [0, 0.4, 0], [0.06, 0.6, 0.06]); p('esfera', '#3f8fe8', [0, 1.06, 0], 0.46); p('aro', '#ffd23f', [0, 1.06, 0], 0.5, { rot: [0, 0.5, 0] });
      for (const [x, y, z, a, b] of [[-0.18, 1.2, 0.36, 0.2, 0.15], [0.2, 0.98, 0.37, 0.15, 0.2], [-0.1, 0.8, 0.34, 0.12, 0.09], [0.2, 1.38, 0.22, 0.14, 0.08]]) p('esfera', '#6fdc7c', [x, y, z], [a, b, 0.09], { rot: [0, x * 1.6, 0] });
    } },
    bau: { h: 1.2, faz(p) { // dos brinquedos
      p('caixa', '#4cc9f0', [0, 0.34, 0], [1.4, 0.68, 0.8]); p('caixa', '#ffffff', [0, 0.66, 0.01], [1.46, 0.08, 0.86]); for (const [x, c] of [[-0.45, '#ffd23f'], [0, '#ff5a8f'], [0.45, '#6fdc7c']]) p('esfera', c, [x, 0.34, 0.4], [0.15, 0.15, 0.03]);
      p('esfera', '#ff5a5f', [-0.42, 0.82, 0.05], 0.24); p('caixa', '#ffd23f', [0.05, 0.84, 0], 0.3, { rot: [0.2, 0.5, 0.2] }); p('esfera', '#b07a4a', [0.46, 0.9, 0.05], 0.22); for (const l of [-1, 1]) { p('esfera', '#b07a4a', [0.46 + l * 0.17, 1.08, 0.05], 0.09); p('bolinha', '#0d1430', [0.46 + l * 0.08, 0.94, 0.25], 0.03); } p('esfera', '#e8c79a', [0.46, 0.85, 0.24], [0.09, 0.07, 0.05]);
    } },
    cama: { h: 1.75, faz(p) {
      p('caixa', '#a8622f', [0, 0.95, -0.4], [1.9, 1.5, 0.14]); p('esfera', '#a8622f', [0, 1.62, -0.4], [0.7, 0.24, 0.07]); p('caixa', '#a8622f', [0, 0.45, 0.42], [1.9, 0.7, 0.12]); for (const l of [-1, 1]) { p('cilindro', '#8a4b26', [l * 0.95, 0.9, -0.4], [0.08, 1.8, 0.08]); p('esfera', '#ffd23f', [l * 0.95, 1.86, -0.4], 0.12); p('cilindro', '#8a4b26', [l * 0.95, 0.5, 0.42], [0.08, 1, 0.08]); p('esfera', '#ffd23f', [l * 0.95, 1.04, 0.42], 0.1); p('caixa', '#ffffff', [l * 0.42, 0.92, -0.22], [0.72, 0.3, 0.26], { rot: [-0.3, 0, 0] }); }
      p('caixa', '#b48cff', [0, 0.72, 0.1], [1.8, 0.24, 0.6]); for (const x of [-0.6, 0, 0.6]) p('caixa', '#ffd23f', [x, 0.845, 0.1], [0.2, 0.01, 0.6]);
    } },
    roupeiro: { h: 2.4, faz(p) {
      p('caixa', '#e8b07a', [0, 1.16, 0], [1.5, 2.2, 0.66]); p('caixa', '#c98f4e', [0, 2.3, 0], [1.62, 0.14, 0.76]); p('caixa', '#c98f4e', [0, 0.08, 0], [1.6, 0.16, 0.74]); p('caixa', '#8a5a34', [0, 1.16, 0.335], [0.03, 2.1, 0.01]);
      for (const l of [-1, 1]) { p('caixa', '#f5cf9f', [l * 0.37, 1.55, 0.335], [0.54, 0.95, 0.02]); p('caixa', '#f5cf9f', [l * 0.37, 0.6, 0.335], [0.54, 0.66, 0.02]); p('bolinha', '#ffd23f', [l * 0.09, 1.05, 0.37], 0.05); } p('caixa', '#c9ecff', [0.37, 1.55, 0.35], [0.42, 0.82, 0.01]);
    } },
    cavalinho: { h: 1.5, faz(p) { // de baloiço
      const B = '#ffffff', C = '#ff5a8f'; for (const z of [-0.2, 0.2]) p('arco', C, [0, 0.62, z], [0.62, 0.62, 0.12], { rot: [PI, 0, 0] });
      p('esfera', B, [0, 0.72, 0], [0.46, 0.25, 0.22]); for (const x of [-0.27, 0.27]) for (const z of [-0.14, 0.14]) p('cilindro', B, [x, 0.4, z], [0.055, 0.5, 0.055]); p('cilindro', B, [0.4, 0.98, 0], [0.12, 0.5, 0.12], { rot: [0, 0, -0.5] }); p('esfera', B, [0.58, 1.24, 0], [0.24, 0.13, 0.12], { rot: [0, 0, -0.35] });
      for (let i = 0; i < 5; i++) p('esfera', '#ffd23f', [0.22 + i * 0.07, 0.9 + i * 0.1, 0], 0.09); p('bolinha', '#0d1430', [0.6, 1.29, 0.11], 0.035); p('caixa', C, [-0.02, 0.93, 0], [0.34, 0.08, 0.3]); p('esfera', '#ffd23f', [-0.5, 0.72, 0], [0.07, 0.26, 0.07], { rot: [0, 0, -0.5] });
    } },
    gramofone: { h: 1.75, faz(p) {
      p('tronco', '#8a4b26', [0, 0.4, 0], [0.5, 0.8, 0.44]); p('caixa', '#b0713f', [0, 0.92, 0], [0.9, 0.26, 0.74]); p('disco', '#1c2440', [0, 1.07, 0.02], [0.33, 0.03, 0.33]); p('disco', '#ff5a5f', [0, 1.09, 0.02], [0.1, 0.02, 0.1]);
      p('cilindro', '#ffd23f', [-0.3, 1.3, -0.2], [0.04, 0.5, 0.04]); p('cone', '#ffd23f', [0.02, 1.62, 0.02], [0.44, 0.66, 0.44], { rot: [-1.2, 0, 0.5] }); p('disco', '#e09a1c', [0.17, 1.74, 0.3], [0.37, 0.02, 0.37], { rot: [PI / 2 - 1.2 + 1.2, 0, 0.5] });
    } },
    coluna: { h: 1.75, faz(p) { // com um vaso de flores
      p('caixa', '#f4f1e8', [0, 0.1, 0], [0.86, 0.2, 0.86]); p('cilindro', '#ffffff', [0, 0.6, 0], [0.3, 0.86, 0.3]); p('caixa', '#f4f1e8', [0, 1.06, 0], [0.76, 0.12, 0.76]); p('esfera', '#5b9bff', [0, 1.3, 0], [0.22, 0.24, 0.22]); p('cilindro', '#8fc0ff', [0, 1.5, 0], [0.13, 0.1, 0.13]);
      for (const [x, y, c] of [[-0.2, 1.72, '#ff5a8f'], [0, 1.82, '#ffd23f'], [0.2, 1.7, '#ff9f45']]) p('esfera', c, [x, y, 0], 0.13);
    } },
    banquete: { h: 1.6, faz(p) { // bolo, sumo e presentes
      p('caixa', '#ffffff', [0, 0.45, 0], [1.9, 0.9, 0.9]); for (let i = 0; i < 6; i++) p('fatia', i % 2 ? '#ff5a8f' : '#ffd23f', [-0.79 + i * 0.316, 0.9, 0.46], [0.155, 0.2, 0.02]); p('caixa', '#ff5a8f', [0, 0.915, 0], [1.94, 0.04, 0.94]);
      p('disco', '#ffb3cf', [-0.05, 1.06, 0], [0.38, 0.26, 0.38]); p('disco', '#ffffff', [-0.05, 1.27, 0], [0.26, 0.2, 0.26]); for (const x of [-0.17, -0.05, 0.07]) { p('cilindro', '#4cc9f0', [x, 1.44, 0], [0.02, 0.16, 0.02]); p('bolinha', '#ffd23f', [x, 1.55, 0], [0.03, 0.05, 0.03]); }
      p('caixa', '#6fdc7c', [0.66, 1.08, 0], 0.32); p('caixa', '#ffffff', [0.66, 1.08, 0], [0.34, 0.33, 0.06]); p('cilindro', '#ff9f45', [-0.7, 1.05, 0.05], [0.09, 0.26, 0.09]);
    } },
  };
  // Cor da parede, dos lambris e do chão; móveis: à esquerda à frente, à esquerda ao fundo, à direita ao fundo, à direita à frente
  const TEMAS = [
    { parede: ['#8f74dc', '#7d61cf'], madeira: '#5b3d9e', chao: ['#b98050', '#a8703f'], tapete: '#e0454f', moveis: ['arca', 'relogio', 'armadura', 'planta'] },
    { parede: ['#6fc9bb', '#5cb9aa'], madeira: '#f4f1e8', chao: ['#ffffff', '#39415c'], xadrez: true, tapete: '#ffd23f', moveis: ['barril', 'fogao', 'frigorifico', 'mesa'] },
    { parede: ['#d8734f', '#c96342'], madeira: '#7a4424', chao: ['#9a6238', '#8a542e'], tapete: '#3f7fd0', moveis: ['poltrona', 'estante', 'estante', 'globo'] },
    { parede: ['#f29ac0', '#e88ab2'], madeira: '#ffffff', chao: ['#d9a066', '#cb915a'], tapete: '#8f74dc', moveis: ['bau', 'cama', 'roupeiro', 'cavalinho'] },
    { parede: ['#5f8fe8', '#4f7fdc'], madeira: '#ffd23f', chao: ['#f4e6cc', '#e6c896'], xadrez: true, tapete: '#c0397a', moveis: ['gramofone', 'coluna', 'coluna', 'banquete'] },
  ];

  function retrato(p, x, y) { // quadro com moldura dourada
    const pele = um(['#ffd9b8', '#c98a5e', '#8fdc9a', '#b9a3ff']), roupa = um(['#ff5a5f', '#4cc9f0', '#6fdc7c', '#ffd23f']), z = FUNDO + 0.1;
    p('caixa', '#ffc42e', [x, y, z], [1.4, 1.16, 0.12]); p('caixa', um(['#39415c', '#3f6f5c', '#6a3f5f']), [x, y, z + 0.04], [1.16, 0.92, 0.1]);
    p('esfera', roupa, [x, y - 0.36, z + 0.09], [0.36, 0.22, 0.03]); p('esfera', pele, [x, y + 0.02, z + 0.1], [0.22, 0.26, 0.04]); p('esfera', um(['#3a2416', '#ff9f45', '#e8e8f0']), [x, y + 0.22, z + 0.11], [0.25, 0.12, 0.04]);
    for (const l of [-1, 1]) p('bolinha', '#0d1430', [x + l * 0.08, y + 0.03, z + 0.15], [0.03, 0.04, 0.01]); p('caixa', '#0d1430', [x, y - 0.1, z + 0.145], [0.14, 0.025, 0.01]);
  }

  /** Uma sala inteira, com a porta e o candeeiro. */
  function sala(i, ultima, luz) {
    const T = TEMAS[i % TEMAS.length], g = new THREE.Group(), acesa = { value: 0 };
    const material = new THREE.ShaderMaterial({ uniforms: { ...luz, acesa }, vertexColors: true, fog: false, ...TINTA });
    const escura = (o) => { o.traverse((m) => { if (m.isMesh && m.material.isMeshToonMaterial) m.material = material; }); return o; };
    const lados = [-1, 1], meia = (LARG - PORTA[0]) / 2, fora = (LARG + PORTA[0]) / 4; // pedaços da parede ao lado da porta
    const sitios = [];

    g.add(escura(montar((p) => {
      p('caixa', '#2a2350', [0, ALTO, FUNDO + COMP / 2], [LARG, 0.1, COMP]);
      if (T.xadrez) for (let x = 0; x < 10; x++) for (let z = 0; z < 8; z++) p('caixa', T.chao[(x + z) % 2], [-4.68 + x * 1.04, -0.05, FUNDO + 0.5 + z], [1.04, 0.1, 1]);
      else for (let x = 0; x < 13; x++) p('caixa', T.chao[x % 2], [-4.8 + x * 0.8, -0.05, FUNDO + COMP / 2], [0.8, 0.1, COMP]);
      p('caixa', '#ffe9a8', [0, 0.012, FUNDO + COMP / 2], [2.5, 0.03, COMP - 0.6]); p('caixa', T.tapete, [0, 0.02, FUNDO + COMP / 2], [2.2, 0.03, COMP - 0.8]);
      // Paredes às riscas, com lambris de madeira em baixo
      const riscas = (n, x0, passo, onde) => { for (let k = 0; k < n; k++) onde(x0 + (k + 0.5) * passo, T.parede[k % 2], passo); };
      for (const l of lados) {
        riscas(6, 0, meia / 6, (x, c, w) => p('caixa', c, [l * (PORTA[0] / 2 + x), ALTO / 2, FUNDO - 0.05], [w, ALTO, 0.1]));
        riscas(10, FUNDO, COMP / 10, (z, c, w) => p('caixa', c, [l * LARG / 2, ALTO / 2, z], [0.1, ALTO, w]));
        p('caixa', T.madeira, [l * fora, 0.5, FUNDO + 0.02], [meia, 1, 0.1]); p('caixa', T.madeira, [l * fora, 1.04, FUNDO + 0.04], [meia, 0.1, 0.16]);
        p('caixa', T.madeira, [l * (LARG / 2 - 0.05), 0.5, FUNDO + COMP / 2], [0.1, 1, COMP]); p('caixa', T.madeira, [l * fora, ALTO - 0.12, FUNDO + 0.06], [meia, 0.2, 0.2]);
        for (let k = 0; k < 4; k++) p('caixa', T.parede[1], [l * (PORTA[0] / 2 + 0.55 + k * 1.03), 0.52, FUNDO + 0.075], [0.7, 0.6, 0.02]);
        p('caixa', T.madeira, [l * (PORTA[0] / 2 + 0.09), PORTA[1] / 2, FUNDO + 0.04], [0.18, PORTA[1], 0.2]);
        p('cilindro', '#ffc42e', [l * 1.42, 2, FUNDO + 0.14], [0.05, 0.2, 0.05]); p('esfera', '#ffc42e', [l * 1.42, 1.88, FUNDO + 0.12], [0.1, 0.05, 0.1]); // castiçais
        // Teias de aranha nos cantos do teto
        for (let k = 0; k < 4; k++) p('caixa', '#cfd6f4', [l * (LARG / 2 - 0.42), ALTO - 0.5, FUNDO + 0.1], [0.012, 1.3 - 0.12 * k, 0.012], { rot: [0, 0, l * (0.3 + k * 0.33)] });
      }
      p('caixa', T.parede[0], [0, (ALTO + PORTA[1]) / 2, FUNDO - 0.05], [PORTA[0], ALTO - PORTA[1], 0.1]); p('caixa', T.madeira, [0, PORTA[1] + 0.09, FUNDO + 0.04], [PORTA[0] + 0.5, 0.2, 0.24]);
      for (const l of lados) {
        retrato(p, l * 2.45, 3.15);
        sitios.push({ lado: l, de: [l * 2.45, 3.05, FUNDO - 0.7], ate: [l * 2.45, 3.05, FUNDO + 0.6] });
      }
    })));
    [[-3.95, -1.35], [-2.95, -2.6], [2.95, -2.6], [3.95, -1.35]].forEach(([x, z], k) => {
      const m = MOVEIS[T.moveis[k]], o = escura(montar(m.faz));
      o.position.set(x, 0, z); o.rotation.y = -x * 0.05;
      g.add(o);
      sitios.push({ lado: Math.sign(x), de: [x, m.h - 0.75, z - 0.62], ate: [x, m.h + 0.4, z - 0.5] });
    });
    sitios.push({ lado: 0, teto: true, de: [0, ALTO + 0.8, -2.5], ate: [0, 3.05, -2.5] });

    // Portas (abrem para a sala seguinte), chamas dos castiçais e candeeiro
    const folhas = lados.map((l) => {
      const f = escura(montar((p) => {
        p('caixa', '#a8622f', [-l * PORTA[0] / 4, PORTA[1] / 2, 0], [PORTA[0] / 2, PORTA[1], 0.08]); for (const y of [0.75, 1.95]) p('caixa', '#c98548', [-l * PORTA[0] / 4, y, 0.04], [0.62, y > 1 ? 1.05 : 0.95, 0.03]); p('esfera', '#ffd23f', [-l * (PORTA[0] / 2 - 0.12), 1.3, 0.09], 0.07);
      }));
      f.position.set(l * PORTA[0] / 2, 0, FUNDO - 0.02);
      f.visible = !ultima;
      g.add(f);
      return f;
    });
    if (ultima) g.add(escura(montar((p) => { p('caixa', T.parede[0], [0, PORTA[1] / 2, FUNDO - 0.05], [PORTA[0], PORTA[1], 0.1]); p('caixa', '#ffc42e', [0, 1.5, FUNDO + 0.03], [1.5, 2.1, 0.08]); p('caixa', '#bfe6ff', [0, 1.5, FUNDO + 0.06], [1.3, 1.9, 0.05]); }))); // um espelho
    const chamas = montar((p) => { for (const l of lados) { p('esfera', '#ff9f2e', [l * 1.42, 2.19, FUNDO + 0.14], [0.055, 0.11, 0.055], { luz: true }); p('esfera', '#fff3b0', [l * 1.42, 2.17, FUNDO + 0.17], [0.03, 0.065, 0.03], { luz: true }); } });
    const lustre = new THREE.Group(), vidro = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
    lustre.add(escura(montar((p) => { p('cilindro', '#ffc42e', [0, 0.36, 0], [0.025, 0.7, 0.025]); p('aro', '#ffc42e', [0, 0, 0], 0.62, deitado); p('esfera', '#ffc42e', [0, 0.02, 0], 0.13); for (let k = 0; k < 3; k++) p('cilindro', '#ffc42e', [0, 0, 0], [0.02, 1.24, 0.02], { rot: [0, k * PI / 3, PI / 2] }); })));
    const luzes = montar((p) => { for (let k = 0; k < 6; k++) p('esfera', '#ffffff', [cos(k * PI / 3) * 0.62, 0.15, sin(k * PI / 3) * 0.62], 0.12, { luz: true }); });
    luzes.traverse((m) => { if (m.isMesh) m.material = vidro; });
    vidro.userData.proprio = material.userData.proprio = true;
    lustre.add(luzes);
    lustre.position.set(0, 4, -1.3);
    g.add(chamas, lustre);
    g.position.z = -COMP * i;
    g.visible = false;

    const APAGADA = new THREE.Color('#4a4a78'), ACESA = new THREE.Color('#fff0b0');
    return {
      g, chamas, lustre,
      sitios: sitios.map((s) => ({ ...s, de: new THREE.Vector3(...s.de).setZ(s.de[2] - COMP * i), ate: new THREE.Vector3(...s.ate).setZ(s.ate[2] - COMP * i) })),
      acender(k) { acesa.value = k; vidro.color.lerpColors(APAGADA, ACESA, Math.min(1, k * 1.3)); },
      porta(k) { folhas.forEach((f, n) => { f.rotation.y = (n ? -1 : 1) * 1.75 * k; }); },
    };
  }

  /* ======================= Fantasmas ======================= */
  const TIPOS = {
    normal: { cor: '#e9f3ff', tam: 1 },
    veloz: { cor: '#9dffb8', tam: 0.82 },             // atravessa a sala de um lado ao outro
    gordo: { cor: '#d3a6ff', tam: 1.55 },             // precisa das duas lanternas
    rei: { cor: '#ffe28a', tam: 1.65, coroa: true },
  };
  let lencol = null; // a forma é a mesma para todos
  function forma() {
    if (lencol) return lencol;
    const perfil = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * PI / 2; perfil.push(new THREE.Vector2(0.4 * sin(a), 0.12 + 0.44 * cos(a))); }
    perfil.push(new THREE.Vector2(0.41, 0), new THREE.Vector2(0.42, -0.16), new THREE.Vector2(0.45, -0.32), new THREE.Vector2(0.5, -0.48));
    lencol = new THREE.LatheGeometry(perfil.reverse(), 36); // (de baixo para cima, para as faces ficarem viradas para fora)
    const p = lencol.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.25) p.setY(i, p.getY(i) + 0.085 * cos(6 * atan2(p.getZ(i), p.getX(i)))); // orla às ondas
    lencol.computeVertexNormals();
    return lencol;
  }
  const CARAS = { // olho: [largura, altura], menina: deslocação
    escuro(p) { for (const l of [-1, 1]) { p('esfera', '#fff6c8', [l * 0.14, 0.2, 0.37], [0.085, 0.115, 0.04], { luz: true }); p('esfera', '#0d1430', [l * 0.13, 0.19, 0.405], [0.036, 0.055, 0.02], { luz: true }); } },
    riso(p) {
      for (const l of [-1, 1]) { p('esfera', '#0d1430', [l * 0.14, 0.2, 0.375], [0.07, 0.1, 0.035], { luz: true }); p('bolinha', '#ffffff', [l * 0.14 + 0.02, 0.245, 0.41], 0.026, { luz: true }); p('esfera', '#ff9fc4', [l * 0.25, 0.07, 0.335], [0.055, 0.035, 0.02], { luz: true, rot: [0, l * 0.6, 0] }); }
      p('fatia', '#0d1430', [0, 0.07, 0.41], [0.095, 0.11, 0.03], { luz: true }); p('esfera', '#ff5a7a', [0, 0.0, 0.425], [0.05, 0.03, 0.01], { luz: true });
    },
    susto(p) {
      for (const l of [-1, 1]) { p('esfera', '#ffffff', [l * 0.15, 0.21, 0.365], [0.115, 0.135, 0.04], { luz: true }); p('bolinha', '#0d1430', [l * 0.13, 0.2, 0.405], 0.038, { luz: true }); p('caixa', '#0d1430', [l * 0.17, 0.39, 0.32], [0.13, 0.03, 0.02], { luz: true, rot: [0, 0, -l * 0.45] }); }
      p('esfera', '#0d1430', [0, -0.02, 0.4], [0.075, 0.1, 0.03], { luz: true }); p('esfera', '#ff5a7a', [0, -0.07, 0.418], [0.042, 0.035, 0.015], { luz: true });
    },
    tonto(p) {
      for (const l of [-1, 1]) for (const a of [-PI / 4, PI / 4]) p('caixa', '#0d1430', [l * 0.15, 0.2, 0.4], [0.17, 0.035, 0.02], { luz: true, rot: [0, 0, a] });
      p('esfera', '#0d1430', [0, 0.0, 0.41], [0.1, 0.035, 0.02], { luz: true });
    },
  };
  function fantasma(tipo) {
    const T = TIPOS[tipo], g = new THREE.Group(), dentro = new THREE.Group();
    const u = { cor: { value: new THREE.Color(T.cor).convertLinearToSRGB() }, luz: { value: 0 }, alfa: { value: 1 }, tempo: { value: 0 } };
    const vertexShader = `varying vec3 vN; uniform float tempo;
      void main() {
        vec3 q = position; float k = smoothstep(0.1, -0.5, q.y);
        q.x += 0.05 * k * sin(tempo * 5.0 + q.y * 7.0); q.z += 0.04 * k * cos(tempo * 4.2 + q.x * 5.0);
        vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
      }`;
    // Primeiro só a profundidade, depois a cor: assim é transparente sem se ver por dentro dele próprio
    const fundo = new THREE.Mesh(forma(), new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false, side: THREE.DoubleSide, transparent: true }));
    const corpo = new THREE.Mesh(forma(), new THREE.ShaderMaterial({
      uniforms: u, vertexShader, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false,
      fragmentShader: `varying vec3 vN; uniform vec3 cor; uniform float luz, alfa;
        void main() {
          vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); float borda = smoothstep(0.35, 1.0, 1.0 - abs(n.z));
          vec3 c = cor * (gl_FrontFacing ? 0.9 + 0.12 * n.y : 0.6); c = mix(c, vec3(1.0), 0.45 * borda);
          gl_FragColor = vec4(mix(cor * vec3(0.5, 0.56, 1.0), c, luz), alfa * mix(0.10 + 0.34 * borda, 0.97, luz));
        }`,
    }));
    fundo.renderOrder = 1300; corpo.renderOrder = 1301;
    fundo.material.userData.proprio = corpo.material.userData.proprio = true;
    dentro.add(fundo, corpo);
    const caras = Object.fromEntries(Object.entries(CARAS).map(([nome, f]) => { const c = montar(f); c.visible = nome === 'escuro'; dentro.add(c); return [nome, c]; }));
    const maos = montar((p) => { for (const l of [-1, 1]) p('esfera', T.cor, [l * 0.46, -0.02, 0.16], [0.1, 0.075, 0.08], { rot: [0, 0, l * 0.5], luz: true }); });
    maos.visible = false;
    dentro.add(maos);
    if (T.coroa) dentro.add(montar((p) => { p('cilindro', '#ffb71c', [0, 0.58, 0], [0.25, 0.14, 0.25], { luz: true }); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; p('cone', '#ffb71c', [cos(a) * 0.2, 0.71, sin(a) * 0.2], [0.075, 0.18, 0.05], { luz: true, rot: [0, -a, 0] }); p('bolinha', i % 2 ? '#ff5a5f' : '#4cc9f0', [cos(a) * 0.25, 0.58, sin(a) * 0.25], 0.035, { luz: true }); } }));
    const cor = um(['#ff5a5f', '#4cc9f0', '#6fdc7c', '#ff8fc8', '#ffd23f']), chapeu = montar((p) => { p('cone', cor, [0, 0.72, 0], [0.17, 0.42, 0.17], { luz: true }); p('bolinha', '#ffffff', [0, 0.94, 0], 0.06, { luz: true }); for (const y of [0.6, 0.72]) p('aro', '#ffffff', [0, y, 0], [0.16 - (y - 0.6) * 0.42, 0.16 - (y - 0.6) * 0.42, 0.1], { ...deitado, luz: true }); });
    chapeu.visible = false;
    dentro.add(chapeu);
    g.add(dentro);
    let atual = 'escuro';
    return {
      g, dentro, tipo, tam: T.tam, cor: T.cor,
      get luz() { return u.luz.value; }, set luz(v) { u.luz.value = v; },
      get alfa() { return u.alfa.value; }, set alfa(v) { u.alfa.value = v; },
      cara(nome) { if (nome === atual) return; caras[atual].visible = false; caras[atual = nome].visible = true; maos.visible = nome !== 'escuro'; },
      chapeu(sim) { chapeu.visible = sim && !T.coroa; },
      animar(t) { u.tempo.value = t; },
    };
  }

  /** Dorme pendurado no teto. Acordado, bate as asas. */
  function morcego() {
    const g = new THREE.Group(), C = '#7a62b8', A = '#5a4596';
    const corpo = montar((p) => {
      p('esfera', C, [0, 0, 0], [0.17, 0.2, 0.15]); for (const l of [-1, 1]) { p('cone', A, [l * 0.1, 0.22, 0], [0.06, 0.16, 0.04], { rot: [0, 0, -l * 0.25] }); p('cone', '#ffffff', [l * 0.035, -0.07, 0.14], [0.016, 0.06, 0.016], { rot: [PI, 0, 0] }); }
      p('esfera', '#ffd9b8', [0, -0.03, 0.12], [0.09, 0.07, 0.05]);
    });
    const dorme = montar((p) => { for (const l of [-1, 1]) p('caixa', '#0d1430', [l * 0.07, 0.05, 0.145], [0.075, 0.018, 0.01], { luz: true }); });
    const olhos = montar((p) => { for (const l of [-1, 1]) { p('esfera', '#ffe14d', [l * 0.07, 0.06, 0.13], [0.05, 0.06, 0.03], { luz: true }); p('bolinha', '#0d1430', [l * 0.065, 0.06, 0.158], 0.02, { luz: true }); } });
    const asas = [-1, 1].map((l) => { const a = montar((p) => { p('esfera', A, [l * 0.24, 0.04, 0], [0.26, 0.15, 0.02]); for (const x of [0.12, 0.26, 0.4]) p('cone', A, [l * x, -0.1, 0], [0.07, 0.16, 0.015], { rot: [PI, 0, 0] }); }); a.position.x = l * 0.1; g.add(a); return a; });
    olhos.visible = false;
    g.add(corpo, dorme, olhos);
    g.rotation.z = PI; // de cabeça para baixo
    return {
      g,
      acordar() { dorme.visible = false; olhos.visible = true; g.rotation.z = 0; },
      bater(t, acordado) { asas.forEach((a, i) => { a.rotation.y = (i ? 1 : -1) * (acordado ? 0.75 * sin(t * 22) : 1.15 + 0.05 * sin(t * 2)); }); },
    };
  }

  /* ======================= Tudo junto ======================= */
  function criar({ salas: quantas, feixe }) {
    const g = new THREE.Group();
    const luz = { de: { value: [new THREE.Vector3(), new THREE.Vector3()] }, dir: { value: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)] }, abre: { value: feixe } };
    const salas = Array.from({ length: quantas }, (_, i) => sala(i, i === quantas - 1, luz));
    for (const s of salas) { s.acender(0); g.add(s.g); }
    // Lanternas: apontam para +y e levam consigo o feixe
    const lanternas = [0, 1].map(() => {
      const l = montar((p) => {
        p('cilindro', '#ff5a5f', [0, 0, 0], [0.055, 0.26, 0.055]); p('cilindro', '#ffd23f', [0, 0.02, 0], [0.06, 0.05, 0.06]); p('tronco', '#39415c', [0, 0.18, 0], [0.12, 0.13, 0.12], { rot: [PI, 0, 0] }); p('disco', '#fff6c8', [0, 0.25, 0], [0.108, 0.012, 0.108], { luz: true });
      });
      const f = SOR.feixe('#ffe2a0', tan(feixe) * 7, 7, { forca: 0.3 });
      f.position.y = 0.2;
      f.renderOrder = 1250;
      l.add(f);
      l.userData.feixe = f;
      g.add(l);
      return l;
    });

    return {
      g, salas, COMP, lanternas,
      apontar(i, de, dir) {
        luz.de.value[i].copy(de); luz.dir.value[i].copy(dir);
        lanternas[i].position.copy(de); lanternas[i].quaternion.setFromUnitVectors(CIMA, dir);
      },
      apagar() { luz.abre.value = 1e-4; for (const l of lanternas) l.visible = false; },
      mostrar(i) { salas.forEach((s, n) => { s.g.visible = n === i || n === i + 1; }); },
      animar(t) { for (const s of salas) if (s.g.visible) { s.chamas.scale.y = 1 + 0.012 * sin(t * 13) + 0.01 * sin(t * 21); s.lustre.rotation.z = 0.03 * sin(t * 1.1); } },
      libertar() { SOR.libertar(g); g.clear(); },
    };
  }

  return { criar, fantasma, morcego, COMP };
})();
