/*
 * coreto.js — O palco do "Maestro Maluco": um concerto ao ar livre, ao anoitecer.
 *
 * O maestro está em z = 0, em cima do pódio, virado para o palco (−z). Os cinco músicos ficam em
 * leque, cada um para o lado para onde se aponta o braço: em baixo, em cima e ao meio.
 *
 *   const coreto = SOR.coreto.criar();       cena.add(coreto.g);
 *   SOR.coreto.MUSICOS[i]                    { id, cor, pos, animacao }
 *   coreto.tocar(i, true);                   o músico i está a tocar: acende-se o arco e o holofote dele
 *   coreto.animar(t, dt, batida);            batida = batidas desde o início da música
 *   coreto.libertar();
 *   SOR.coreto.instrumento('bateria')        um instrumento sozinho (no mapa e no COMO JOGAR)
 */
SOR.coreto = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, exp, random, floor, min } = Math;

  // Da esquerda para a direita de quem joga. A ordem é a das camadas da música (audio.js)
  const MUSICOS = [
    { id: 'bateria', cor: '#ff5a5f', pos: [-4, 0.75, -4], animacao: 'tocarBateria' },
    { id: 'trompete', cor: '#ffd23f', pos: [-2.75, 2.3, -5.2], animacao: 'tocarTrompete' },
    { id: 'piano', cor: '#ff8fc8', pos: [0, 2.75, -5.6], animacao: 'tocarTeclas' },
    { id: 'xilofone', cor: '#6fdc7c', pos: [2.75, 2.3, -5.2], animacao: 'tocarTeclas' },
    { id: 'contrabaixo', cor: '#4cc9f0', pos: [4, 0.75, -4], animacao: 'tocarCordas' },
  ];

  /* Instrumentos, já no sítio certo à frente de um boneco virado para +z. */
  const INSTRUMENTOS = {
    bateria(p) {
      p('cilindro', '#e0353b', [0, 0.44, 0.62], [0.42, 0.42, 0.42], { rot: [PI / 2, 0, 0] });
      p('cilindro', '#fffaf0', [0, 0.44, 0.84], [0.37, 0.02, 0.37], { rot: [PI / 2, 0, 0] });
      p('aro', '#ffd23f', [0, 0.44, 0.84], [0.42, 0.42, 0.3]);
      p('esfera', '#ffd23f', [0, 0.44, 0.85], [0.15, 0.15, 0.02]);
      for (const s of [-1, 1]) {
        p('cilindro', '#ff7a7f', [s * 0.24, 0.98, 0.58], [0.2, 0.2, 0.2], { rot: [0.25, 0, 0] });
        p('cilindro', '#fffaf0', [s * 0.24, 1.085, 0.605], [0.18, 0.02, 0.18], { rot: [0.25, 0, 0] });
        p('cilindro', '#c7d0e0', [s * 0.72, 0.68, 0.42], [0.022, 1.36, 0.022]);
        p('cilindro', '#ffcf3a', [s * 0.72, 1.36, 0.42], [0.31, 0.025, 0.31], { rot: [0.2, 0, -s * 0.22] });
      }
    },
    trompete(p) {
      const y = 1.43, tubo = (x, dy, z, l) => p('cilindro', '#ffcf3a', [x, y + dy, z], [0.03, l, 0.03], { rot: [PI / 2, 0, 0] });
      tubo(0, 0, 0.62, 0.6); tubo(0, -0.12, 0.6, 0.36);
      p('cone', '#ffcf3a', [0, y, 0.98], [0.17, 0.26, 0.17], { rot: [-PI / 2, 0, 0] });
      p('cilindro', '#e09b12', [0, y, 1.11], [0.15, 0.01, 0.15], { rot: [PI / 2, 0, 0] });
      for (let i = 0; i < 3; i++) { p('cilindro', '#fff3b0', [0, y + 0.02, 0.5 + i * 0.09], [0.032, 0.18, 0.032]); p('bolinha', '#ff5a5f', [0, y + 0.13, 0.5 + i * 0.09], 0.035); }
    },
    piano(p) {
      p('caixa', '#d94f96', [0, 0.72, 0.62], [1.5, 0.3, 0.3]); p('caixa', '#ff8fc8', [0, 0.9, 0.62], [1.6, 0.08, 0.36]);
      for (const s of [-1, 1]) p('caixa', '#d94f96', [s * 0.62, 0.3, 0.62], [0.12, 0.6, 0.22]);
      p('caixa', '#ffffff', [0, 0.88, 0.36], [1.36, 0.07, 0.26]);
      for (let i = 0; i < 9; i++) if (i % 3) p('caixa', '#20253f', [-0.6 + i * 0.15, 0.925, 0.4], [0.07, 0.05, 0.15]);
      p('esfera', '#ffd23f', [0, 0.72, 0.77], [0.12, 0.12, 0.03]);
    },
    xilofone(p) {
      const cores = ['#ff5a5f', '#ff9f3a', '#ffd23f', '#6fdc7c', '#4cc9f0', '#5b7bf0', '#b48cff', '#ff8fc8'];
      cores.forEach((c, i) => { p('caixa', c, [-0.63 + i * 0.18, 0.98, 0.56], [0.14, 0.05, 0.56 - i * 0.035]); p('cilindro', '#dfe6f2', [-0.63 + i * 0.18, 0.72 + i * 0.02, 0.56], [0.045, 0.42 - i * 0.03, 0.045]); });
      for (const s of [-1, 1]) { p('caixa', '#a5673f', [0, 0.92, 0.56 + s * 0.17], [1.5, 0.05, 0.05]); for (const x of [-0.72, 0.72]) { p('cilindro', '#a5673f', [x, 0.46, 0.56 + s * 0.2], [0.035, 0.92, 0.035]); p('bolinha', '#20253f', [x, 0.05, 0.56 + s * 0.2], 0.06); } }
    },
    contrabaixo(p) { // ao lado do músico, para não lhe tapar a cara
      const x = 0.46, z = 0.42;
      p('esfera', '#c96a2b', [x, 0.52, z], [0.4, 0.44, 0.17]); p('esfera', '#c96a2b', [x, 1.02, z], [0.31, 0.34, 0.15]);
      p('esfera', '#e08a45', [x, 0.52, z + 0.05], [0.33, 0.36, 0.14]); p('esfera', '#e08a45', [x, 1.02, z + 0.05], [0.25, 0.27, 0.12]);
      p('caixa', '#3a2416', [x, 1.45, z + 0.08], [0.085, 1.1, 0.07]); p('caixa', '#3a2416', [x, 2.02, z + 0.06], [0.13, 0.2, 0.1]); p('esfera', '#3a2416', [x, 2.16, z + 0.05], [0.08, 0.08, 0.07]);
      p('caixa', '#3a2416', [x, 0.62, z + 0.2], [0.2, 0.05, 0.04]);
      for (const s of [-1, 1]) { p('caixa', '#fff3b0', [x + s * 0.02, 1.25, z + 0.2], [0.008, 1.5, 0.008]); p('caixa', '#3a2416', [x + s * 0.17, 0.75, z + 0.17], [0.03, 0.22, 0.03]); }
      p('cilindro', '#c7d0e0', [x, 0.06, z], [0.02, 0.14, 0.02]);
    },
  };
  function instrumento(id) {
    const g = new THREE.Group();
    INSTRUMENTOS[id](SOR.pincel(g));
    return SOR.fundir(g);
  }

  /* ---------------- Concha acústica: cinco arcos, um por músico ---------------- */
  const dentro = (i) => 5.55 - i * 0.62, fundoArco = (i) => -5.6 - i * 0.74;
  function concha() {
    const g = new THREE.Group(), p = SOR.pincel(g), CORES = ['#6b46c1', '#5a38ab', '#4c2e96', '#402681', '#35206d'];
    const plano = (geo, cor, z) => { p(geo, cor, [0, 0.2, z]); geo.userData.propria = true; };
    for (let i = 0; i < 5; i++) plano(new THREE.RingGeometry(dentro(i), dentro(i) + (i ? 1.6 : 0.85), 56, 1, 0, PI), CORES[i], fundoArco(i));
    plano(new THREE.TorusGeometry(dentro(0) + 0.85, 0.13, 8, 56, PI), '#ffd23f', fundoArco(0) + 0.05);
    // Parede do fundo com raios de sol
    for (let i = 0; i < 12; i++) plano(new THREE.CircleGeometry(4.6, 6, i * PI / 12, PI / 12), i % 2 ? '#7b4fd0' : '#9166e0', fundoArco(4) - 0.6);
    return SOR.fundir(g, { volume: false });
  }

  function arcosDeLuz() {
    return MUSICOS.map(({ cor }, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(dentro(i) + 0.02, 0.1, 8, 64, PI), new THREE.MeshBasicMaterial({ fog: false }));
      m.position.set(0, 0.2, fundoArco(i) + 0.06);
      m.geometry.userData.propria = m.material.userData.proprio = true;
      m.userData = { cor: new THREE.Color(cor), apagado: new THREE.Color(cor).multiplyScalar(0.3) };
      return m;
    });
  }

  function palco() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('disco', '#3c6e52', [0, -0.35, -8], [70, 0.2, 70]);                                        // relva ao anoitecer
    p('disco', '#8a4f2a', [0, -0.16, -2.6], [8.6, 0.3, 8.6]); p('disco', '#d99a5b', [0, -0.05, -2.6], [8.4, 0.12, 8.4]);
    p('disco', '#c98647', [0, 0.012, -2.6], [6.2, 0.01, 6.2]); p('disco', '#e3a868', [0, 0.018, -2.6], [5.9, 0.01, 5.9]);
    for (let i = -7; i <= 7; i++) p('caixa', '#c98647', [i * 0.8, 0.026, -2.6], [0.03, 0.006, 2 * Math.sqrt(34.8 - i * i * 0.64)]);
    // Pódio do maestro e a estante com a partitura
    p('disco', '#ffd23f', [0, 0.1, 0], [1.02, 0.2, 1.02]); p('disco', '#e0353b', [0, 0.13, 0], [0.95, 0.24, 0.95]);
    p('cilindro', '#59607a', [0, 0.6, -0.95], [0.03, 1.2, 0.03]); p('caixa', '#3a4160', [0, 1.16, -0.98], [0.95, 0.5, 0.04], { rot: [-0.5, 0, 0] });
    for (const s of [-1, 1]) p('caixa', '#fffaf0', [s * 0.22, 1.18, -0.95], [0.4, 0.42, 0.02], { rot: [-0.5, 0, 0] });
    // Um pedestal por músico, como um tambor às riscas
    MUSICOS.forEach(({ cor, pos: [x, y, z] }) => {
      p('disco', '#f7ecff', [x, y / 2, z], [1.12, y - 0.02, 1.12]); p('disco', cor, [x, y - 0.09, z], [1.2, 0.18, 1.2]); p('disco', cor, [x, 0.1, z], [1.2, 0.2, 1.2]);
      for (let k = 0; k < 16; k++) { const a = k * PI / 8; p('caixa', cor, [x + sin(a) * 1.105, y / 2, z + cos(a) * 1.105], [0.17, y - 0.3, 0.05], { rot: [0, a, 0] }); }
    });
    // Árvores dos lados
    for (const s of [-1, 1]) for (const [x, z, k] of [[8.2, -7.5, 1.2], [10.4, -5.2, 1.5], [10.8, -10, 1.9], [13.8, -7.4, 2]]) {
      p('cilindro', '#5b3a4a', [s * x, 0.8 * k, z], [0.18 * k, 1.8 * k, 0.18 * k]);
      p('esfera', '#2f7f6a', [s * x, 2.5 * k, z], [1.2 * k, 1.3 * k, 1.2 * k]); p('esfera', '#3a9478', [s * x + 0.35 * k, 3.1 * k, z + 0.3], [0.85 * k, 0.9 * k, 0.85 * k]);
    }
    for (const s of [-1, 1]) p('cilindro', '#3a2a5e', [s * 7.7, 2.1, -2.6], [0.07, 4.4, 0.07]);
    return SOR.fundir(g);
  }

  function luzes(pai) {
    const quente = ['#ffe9a8', '#ffb84a'].map((c) => { const m = new THREE.MeshBasicMaterial({ color: c }); m.userData.proprio = true; return m; });
    const arco = [], fios = [];
    for (let i = 0; i <= 30; i++) { const a = (i / 30) * PI, r = dentro(0) + 0.44; arco.push([cos(a) * r, 0.2 + sin(a) * r, fundoArco(0) + 0.1]); }
    for (const s of [-1, 1]) for (let i = 0; i <= 11; i++) { const k = i / 11; fios.push([s * (7.7 - 3.5 * k), 4.2 + 1 * k - 1.1 * sin(PI * k), -2.6 - 2.9 * k]); }
    for (let i = 0; i < 26; i++) { const a = PI + (i / 25) * PI; fios.push([cos(a) * 8.4, 0.1, -2.6 - sin(a) * -8.4]); }
    SOR.lampadas(pai, arco, 0.1, quente);
    SOR.lampadas(pai, fios, 0.085, quente);
    return quente;
  }

  const ceu = () => SOR.fundoDeEcra(`uniform float tempo;
    float acaso(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      float y = vPos.y * 0.5 + 0.5;
      vec3 c = mix(vec3(1.0, 0.66, 0.5), vec3(0.62, 0.34, 0.72), smoothstep(0.38, 0.66, y));
      c = mix(c, vec3(0.13, 0.1, 0.36), smoothstep(0.6, 1.0, y));
      vec2 q = vPos * vec2(46.0, 26.0), casa = floor(q);
      float a = acaso(casa);
      vec2 d = fract(q) - 0.5 - 0.3 * (vec2(acaso(casa + 3.1), acaso(casa + 7.7)) - 0.5);
      float brilho = step(0.86, a) * smoothstep(0.13, 0.02, length(d)) * (0.6 + 0.4 * sin(tempo * (1.0 + 3.0 * a) + a * 40.0));
      gl_FragColor = vec4(c + brilho * smoothstep(0.6, 0.85, y), 1.0);
    }`, { tempo: { value: 0 } });

  /** Desenho pequeno (nota ou Zzz), com contorno escuro, para usar em sprites. */
  function desenho(texto) {
    const tela = document.createElement('canvas'), n = tela.width = tela.height = 128, g = tela.getContext('2d');
    g.font = `900 ${texto.length > 1 ? 58 : 104}px "Arial Rounded MT Bold", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 20; g.strokeStyle = '#0d1430'; g.strokeText(texto, n / 2, n / 2 + 4);
    g.fillStyle = '#ffffff'; g.fillText(texto, n / 2, n / 2 + 4);
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function criar() {
    const g = new THREE.Group(), fundo = ceu(), arcos = arcosDeLuz(), texturas = [desenho('♪'), desenho('Zzz')];
    const sprite = (t, cor) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: cor, transparent: true, depthWrite: false, fog: false })); s.visible = false; g.add(s); return s; };
    g.add(fundo, concha(), ...arcos, palco());
    const quente = luzes(g), alvo = new THREE.Vector3(), cima = new THREE.Vector3(0, 1, 0);
    const lugares = MUSICOS.map(({ id, cor, pos: [x, y, z] }, i) => {
      const inst = instrumento(id), luz = SOR.feixe(cor, 1.25, 7.5, { forca: 0 });
      inst.position.set(x, y, z);
      inst.rotation.y = -Math.atan2(x, 6 - z) * 0.8;
      luz.position.set(x * 0.45, y + 6, z + 2.6);
      luz.quaternion.setFromUnitVectors(cima, alvo.set(x, y, z).sub(luz.position).normalize());
      g.add(inst, luz);
      return { inst, luz, arco: arcos[i], zzz: sprite(texturas[1], '#dfe6ff'), notas: [0, 1, 2].map(() => sprite(texturas[0], cor)), toca: false, brilho: 0, ultima: -1, x, y, z };
    });
    return {
      g, lugares, HORIZONTE: '#b98acb',
      /** Para onde o músico i tem de estar virado (o mesmo que o instrumento). */
      giro: (i) => lugares[i].inst.rotation.y,
      tocar(i, toca) { lugares[i].toca = toca; },
      animar(t, dt, batida) {
        const s = dt / 1000, pulso = exp(-4 * (((batida % 1) + 1) % 1)), n = floor(batida);
        fundo.material.uniforms.tempo.value = t;
        quente[n & 1].color.set('#fff6d0'); quente[1 - (n & 1)].color.set('#ff9f3a');
        lugares.forEach((L, i) => {
          L.brilho += ((L.toca ? 1 : 0) - L.brilho) * min(1, s * 7);
          const { cor, apagado } = L.arco.userData;
          L.arco.material.color.copy(apagado).lerp(cor, L.brilho * (0.72 + 0.28 * pulso));
          L.arco.scale.setScalar(1 + 0.012 * L.brilho * pulso);
          L.luz.material.uniforms.forca.value = 0.62 * L.brilho * (0.75 + 0.25 * pulso);
          L.luz.visible = L.brilho > 0.02;
          L.inst.scale.set(1 + 0.03 * L.brilho * pulso, 1 - 0.035 * L.brilho * pulso, 1 + 0.03 * L.brilho * pulso);
          // Uma nota por batida, a subir; a dormir, um Zzz
          if (L.toca && n !== L.ultima) { L.ultima = n; const s1 = L.notas.find((k) => !k.visible); if (s1) { s1.visible = true; s1.userData = { v: 0, dx: (random() - 0.5) * 0.9 }; } }
          for (const k of L.notas) {
            if (!k.visible) continue;
            const v = (k.userData.v += s / 1.5);
            if (v >= 1) { k.visible = false; continue; }
            k.position.set(L.x + k.userData.dx + 0.18 * sin(v * 9 + i), L.y + 1.75 + 1.25 * v, L.z + 0.5);
            k.scale.setScalar(0.8 * min(1, v * 6));
            k.material.opacity = min(1, (1 - v) * 3);
          }
          L.zzz.visible = !L.toca;
          if (L.zzz.visible) {
            const v = (t * 0.45 + i * 0.37) % 1;
            L.zzz.position.set(L.x + 0.42 + 0.12 * sin(v * 7), L.y + 1.75 + 0.6 * v, L.z + 0.4);
            L.zzz.scale.setScalar(0.45 + 0.3 * v);
            L.zzz.material.opacity = min(1, v * 5, (1 - v) * 3);
          }
        });
      },
      libertar() {
        for (const L of lugares) for (const k of [L.zzz, ...L.notas]) k.material.dispose();
        texturas.forEach((t) => t.dispose());
        SOR.libertar(g);
      },
    };
  }

  return { criar, instrumento, MUSICOS };
})();
