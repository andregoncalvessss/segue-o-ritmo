/*
 * aviao.js — O avião de cartão do "Voo das Argolas".
 *
 * Uma caixa à volta da cintura, com nariz, hélice e cauda. As asas são os braços do boneco: cada
 * uma é uma tábua presa do ombro à mão, por isso mostram sempre como estão os braços do jogador.
 *
 *   const aviao = SOR.aviao.criar();
 *   aviao.vestir(avatar);        avatar = componente avatar-pose
 *   aviao.animar(dt, forca);     forca: 0 = hélice parada, 1 = a voar
 *   aviao.libertar();
 *   SOR.aviao.maquete()          o avião inteiro com as asas abertas, para o mapa
 */
SOR.aviao = (function () {
  const THREE = AFRAME.THREE;
  const { PI, exp } = Math;
  const CARTAO = '#dfab6a', ESCURO = '#b27f43', DENTRO = '#7a5230';
  const Y = 0.84; // altura da caixa: a cintura do boneco

  function fuselagem() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('caixa', CARTAO, [0, Y, 0], [0.6, 0.34, 0.8]);
    p('caixa', DENTRO, [0, Y + 0.171, 0], [0.5, 0.012, 0.62]);
    for (const l of [-1, 1]) p('caixa', ESCURO, [l * 0.285, Y + 0.18, 0], [0.034, 0.03, 0.8]); // borda da caixa
    p('caixa', '#ffffff', [0, Y, 0.27], [0.61, 0.35, 0.09]);
    p('caixa', '#ff5a5f', [0, Y, 0.17], [0.608, 0.348, 0.06]);
    p('caixa', CARTAO, [0, Y - 0.01, 0.5], [0.46, 0.28, 0.24]);
    p('cilindro', '#ff5a5f', [0, Y - 0.01, 0.66], [0.17, 0.12, 0.17], { rot: [PI / 2, 0, 0] });
    p('caixa', CARTAO, [0, Y + 0.03, -0.58], [0.34, 0.22, 0.42]);            // cauda
    p('caixa', '#ff5a5f', [0, Y + 0.33, -0.7], [0.045, 0.42, 0.24]);
    p('caixa', '#ffffff', [0, Y + 0.38, -0.7], [0.05, 0.08, 0.245]);
    p('caixa', '#4cc9f0', [0, Y + 0.12, -0.7], [0.92, 0.04, 0.24]);
    for (const l of [-1, 1]) {
      p('cilindro', '#ffd23f', [l * 0.302, Y, -0.12], [0.12, 0.02, 0.12], { rot: [0, 0, PI / 2] }); // autocolantes
      p('cilindro', '#ff5a5f', [l * 0.312, Y, -0.12], [0.06, 0.02, 0.06], { rot: [0, 0, PI / 2] });
      p('cilindro', '#2b2d42', [l * 0.2, Y - 0.25, 0.22], [0.09, 0.07, 0.09], { rot: [0, 0, PI / 2] }); // rodas
      p('cilindro', '#ffffff', [l * 0.2, Y - 0.25, 0.22], [0.035, 0.076, 0.035], { rot: [0, 0, PI / 2] });
      for (const z of [-0.2, 0.2]) p('caixa', '#3a5bd9', [l * 0.13, Y + 0.32, z], [0.055, 0.36, 0.02]); // alças
    }
    return SOR.fundir(g);
  }

  function helice() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('caixa', '#8a5a34', [0, 0, 0], [0.075, 0.6, 0.025]);
    for (const l of [-1, 1]) p('caixa', '#ffd23f', [0, l * 0.27, 0], [0.077, 0.07, 0.027]);
    p('cone', '#ffd23f', [0, 0, 0.05], [0.065, 0.13, 0.065], { rot: [PI / 2, 0, 0] });
    const h = SOR.fundir(g, { volume: false });
    h.position.set(0, Y - 0.01, 0.75);
    return h;
  }

  /** Asa com 1 m, a partir da origem, para o lado l (+1 = esquerdo do boneco). */
  function asa(l) {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('caixa', '#ff5a5f', [l * 0.36, -0.07, -0.05], [0.72, 0.04, 0.6]);
    p('caixa', '#ffffff', [l * 0.75, -0.07, -0.05], [0.09, 0.044, 0.58]);
    p('caixa', '#ffd23f', [l * 0.9, -0.07, -0.05], [0.24, 0.042, 0.52]);
    p('caixa', '#ffffff', [l * 0.36, -0.07, -0.33], [0.72, 0.044, 0.06]);
    for (const y of [-0.047, -0.093]) { // autocolantes, por cima e por baixo
      p('cilindro', '#ffffff', [l * 0.44, y, -0.05], [0.13, 0.006, 0.165]);
      p('cilindro', '#3a5bd9', [l * 0.44, y, -0.05], [0.085, 0.01, 0.108]);
    }
    return SOR.fundir(g);
  }

  function criar() {
    const g = new THREE.Group(), h = helice(), asas = { Esq: asa(1), Dir: asa(-1) };
    g.add(fuselagem(), h, asas.Esq, asas.Dir);
    g.traverse((o) => { if (o.isMesh) o.geometry.userData.propria = true; });
    const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4();
    let av = null, roda = 0;
    return {
      g, asas,
      vestir(avatar) { av = avatar; av.raiz.add(g); },
      animar(dt, forca) {
        roda += (forca - roda) * (1 - exp(-dt / 350));
        h.rotation.z += roda * dt * 0.034;
        if (!av) return;
        for (const [lado, l] of [['Esq', 1], ['Dir', -1]]) { // do ombro até um pouco depois da mão
          const ombro = av.juntas[`ombro${lado}`].position, mao = av.juntas[`mao${lado}`].position, a = asas[lado];
          x.subVectors(mao, ombro);
          const comprido = x.length();
          x.multiplyScalar(l / (comprido || 1));
          z.set(0, 0.36, 0.93); // a parte de trás descaída: quem vem atrás vê a asa por cima
          z.addScaledVector(x, -z.dot(x)).normalize();
          y.crossVectors(z, x);
          a.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z));
          a.position.copy(ombro);
          a.scale.set(comprido * 1.45, 1, 1);
        }
      },
      libertar() { if (av) av.raiz.remove(g); av = null; SOR.libertar(g); },
    };
  }

  function maquete() {
    const g = new THREE.Group(), h = helice();
    g.add(fuselagem(), h);
    for (const l of [-1, 1]) { const a = asa(l); a.position.set(l * 0.28, Y + 0.14, 0.12); a.scale.x = 0.95; g.add(a); }
    g.userData.helice = h;
    return g;
  }

  return { criar, maquete };
})();
