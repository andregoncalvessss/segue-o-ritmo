/*
 * quartel.js — O cenário dos "Bombeiros Malucos" (bombeiros.js): uma rua da cidade com um prédio a deitar fumo
 * (foi só uma torrada), a rede de salvamento e o carro dos bombeiros.
 *
 * Os dois bombeiros estão em z = 0, virados para a câmara (+z), com a rede esticada entre eles. O prédio fica
 * à esquerda, com os bichos à janela, e o carro à direita: é para cima dele que vão os que já estão a salvo.
 *
 *   const quartel = SOR.quartel.criar();        cena.add(quartel.g);
 *   quartel.JANELA                              de onde saltam os bichos { x, y, z }
 *   quartel.lugar(n)                            o sítio do n.º bicho salvo, em pirâmide em cima do carro
 *   quartel.rede.por(esq, dir, dip)             pontas da rede (THREE.Vector3) e onde afunda { x, z, y }
 *   quartel.rede.altura(x)                      altura da rede nesse x (sem contar com o que lá caiu)
 *   quartel.animar(t, dt, batida);  quartel.libertar();
 */
SOR.quartel = (function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, exp, max, abs, floor, random } = Math;
  const JANELA = { x: -3.55, y: 3.62, z: -1.0 }, CARRO = { x: 3.75, y: 0, z: -1.35 }, ESCALA = 1.42;

  function predio() {
    const g = new THREE.Group(), p = SOR.pincel(g), X = -4.35, Z = -2.1;
    p('caixa', '#ffb487', [X, 2.7, Z], [2.7, 5.6, 2]); p('caixa', '#e8875f', [X, 0.45, Z + 0.02], [2.78, 0.9, 2.04]);
    p('caixa', '#fff3dc', [X, 5.55, Z], [2.95, 0.22, 2.2]); p('caixa', '#e8875f', [X, 5.76, Z], [2.5, 0.24, 1.8]);
    p('caixa', '#c85a3c', [X - 0.7, 6.2, Z - 0.2], [0.42, 0.9, 0.42]);
    for (let andar = 0; andar < 4; andar++) for (const dx of [-0.66, 0.8]) {
      const y = 1.35 + andar * 1.14, aberta = andar === 2 && dx > 0;
      if (aberta) continue;
      p('caixa', '#fff3dc', [X + dx, y, Z + 1.01], [0.78, 0.84, 0.05]); p('caixa', andar % 2 ? '#7cc9f5' : '#9bdcff', [X + dx, y, Z + 1.03], [0.62, 0.68, 0.05]); p('caixa', '#fff3dc', [X + dx, y, Z + 1.06], [0.045, 0.68, 0.03]); p('caixa', '#fff3dc', [X + dx, y + 0.06, Z + 1.06], [0.62, 0.045, 0.03]);
      p('caixa', '#e8875f', [X + dx, y - 0.48, Z + 1.09], [0.88, 0.1, 0.18]);
      if (andar === 1) for (let i = -2; i <= 2; i++) p('bolinha', ['#ff5a5f', '#ffd23f', '#ff8fc8'][abs(i) % 3], [X + dx + i * 0.16, y - 0.36, Z + 1.12], 0.075);
    }
    // A janela de onde saltam: aberta, com a chama da torrada lá dentro
    const { x, y } = JANELA;
    p('caixa', '#fff3dc', [x, y + 0.12, Z + 1.01], [1.06, 1.22, 0.06]); p('caixa', '#4a2b35', [x, y + 0.12, Z + 1.035], [0.86, 1.02, 0.05]);
    for (const s of [-1, 1]) p('caixa', '#3aa0a0', [x + s * 0.72, y + 0.12, Z + 1.16], [0.4, 1.1, 0.06], { rot: [0, -s * 0.75, 0] });
    p('caixa', '#c85a3c', [x, y - 0.5, Z + 1.16], [1.2, 0.12, 0.34]);
    p('caixa', '#8a4f2a', [X, 0.62, Z + 1.02], [0.72, 1.24, 0.06]); p('bolinha', '#ffd23f', [X + 0.24, 0.6, Z + 1.07], 0.05);
    return SOR.fundir(g);
  }

  function rua() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('caixa', '#8fd67a', [0, -0.16, -14], [90, 0.2, 24]);
    p('caixa', '#c9cfdd', [0, -0.06, -0.35], [60, 0.12, 4.6]); // passeio
    for (let i = -14; i <= 14; i++) p('caixa', '#b4bccd', [i * 1.25, 0.002, -0.35], [0.03, 0.006, 4.6]);
    p('caixa', '#eef1f7', [0, -0.05, 1.98], [60, 0.14, 0.16]); p('caixa', '#59607a', [0, -0.12, 5.4], [60, 0.1, 6.8]);
    for (let i = -8; i <= 8; i++) p('caixa', '#ffffff', [i * 2.4, -0.06, 4.1], [1.2, 0.01, 0.14]);
    // Casas ao fundo, com cores claras para não roubarem a atenção
    const CORES = ['#ffd9a8', '#bfe3c8', '#c8d4f5', '#f7c6cf', '#d9ccf2', '#ffe7a8'];
    for (let i = 0; i < 11; i++) {
      const x = -13 + i * 2.7, h = 2.3 + ((i * 7) % 5) * 0.42, z = -6.4 - (i % 3) * 0.7;
      p('caixa', CORES[i % 6], [x, h / 2, z], [2.4, h, 1.6]); p('prisma', '#d98a78', [x, h + 0.42, z], [1.5, 0.9, 1.8]);
      for (const dx of [-0.6, 0.6]) for (let k = 0; k < floor(h); k++) p('caixa', '#ffffff', [x + dx, 0.75 + k * 0.95, z + 0.81], [0.5, 0.5, 0.03]);
    }
    for (const [x, z, k] of [[-1.7, -3.6, 0.8], [1.5, -3.9, 0.95], [6.9, -3.4, 1.05], [-7.4, -3.2, 1.1]]) { p('tronco', '#8a5a3a', [x, 0.7 * k, z], [0.15 * k, 1.5 * k, 0.15 * k]); p('esfera', '#5fb95f', [x, 1.95 * k, z], 0.8 * k); p('esfera', '#7ccf74', [x + 0.35 * k, 2.35 * k, z + 0.2], 0.52 * k); }
    // Boca de incêndio
    p('cilindro', '#ff5a5f', [2.55, 0.25, 0.75], [0.12, 0.5, 0.12]); p('meia', '#ff5a5f', [2.55, 0.5, 0.75], 0.14); p('cilindro', '#ffd23f', [2.55, 0.32, 0.75], [0.06, 0.36, 0.06], { rot: [0, 0, PI / 2] }); p('bolinha', '#ffd23f', [2.55, 0.65, 0.75], 0.045);
    return SOR.fundir(g);
  }

  /* ---------------- A rede ----------------
   * Uma malha que se estica entre as mãos dos dois bombeiros, com uma barriga ao meio e uma cova onde alguém cai. */
  const NX = 28, NZ = 10, FUNDA = 0.62;
  function desenhoDaRede() {
    const t = document.createElement('canvas'), L = (t.width = 512), A = (t.height = 320), c = t.getContext('2d');
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, L, A);
    c.strokeStyle = '#ffd9c4'; c.lineWidth = 5;
    for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo((i * L) / 12, 0); c.lineTo((i * L) / 12, A); c.stroke(); }
    for (let i = 1; i < 7; i++) { c.beginPath(); c.moveTo(0, (i * A) / 7); c.lineTo(L, (i * A) / 7); c.stroke(); }
    for (const [r, cor] of [[118, '#ff5a5f'], [84, '#fffaf0'], [50, '#ff5a5f']]) { c.fillStyle = cor; c.beginPath(); c.ellipse(L / 2, A / 2, r * 1.15, r, 0, 0, PI * 2); c.fill(); }
    c.strokeStyle = '#e0353b'; c.lineWidth = 34; c.strokeRect(0, 0, L, A);
    const mapa = new THREE.CanvasTexture(t);
    mapa.colorSpace = THREE.SRGBColorSpace;
    return mapa;
  }
  function criarRede() {
    const geo = new THREE.PlaneGeometry(1, 1, NX, NZ), pos = geo.attributes.position, mat = new THREE.MeshToonMaterial({ map: desenhoDaRede(), side: THREE.DoubleSide });
    geo.userData.propria = mat.userData.proprio = true;
    const malha = new THREE.Mesh(geo, mat), e = new THREE.Vector3(-0.95, 1, 0), d = new THREE.Vector3(0.95, 1, 0);
    malha.frustumCulled = false;
    let onda = 0, forca = 0;
    const barriga = (u) => 0.15 * (1 - (2 * u - 1) ** 2);
    const rede = {
      malha,
      altura(x) { const u = SOR.utils.limitar((x - e.x) / (d.x - e.x), 0, 1); return e.y + (d.y - e.y) * u - barriga(u); },
      tremer(f = 1) { forca = f; onda = 0; },
      por(esq, dir, dip, dt) {
        e.copy(esq); d.copy(dir);
        onda += dt / 1000; forca *= exp(-dt / 260);
        for (let j = 0, i = 0; j <= NZ; j++) for (let k = 0; k <= NX; k++, i++) {
          const u = k / NX, v = j / NZ - 0.5, x = e.x + (d.x - e.x) * u, z = v * 2 * FUNDA * (0.62 + 0.38 * sin(PI * u)), y = this.altura(x);
          const cova = dip ? dip.y * exp(-((x - dip.x) ** 2 + (z - dip.z) ** 2) / 0.16) : 0;
          pos.setXYZ(i, x, y - cova + forca * 0.1 * sin(onda * 34) * sin(PI * u), z);
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
      },
    };
    return rede;
  }

  const ceu = () => SOR.fundoDeEcra(`uniform float tempo, aspeto;
    float bola(vec2 p, vec2 c, float r) { return smoothstep(r, r * 0.9, length(p - c)); }
    float nuvem(vec2 p) { return max(max(bola(p, vec2(0.0), 0.09), bola(p, vec2(0.12, -0.03), 0.07)), max(bola(p, vec2(-0.13, -0.03), 0.065), bola(p, vec2(0.03, -0.05), 0.075))); }
    void main() {
      vec2 p = vPos * vec2(aspeto, 1.0);
      vec3 c = mix(vec3(0.80, 0.94, 1.0), vec3(0.30, 0.66, 0.97), smoothstep(-0.2, 1.0, vPos.y));
      for (int i = 0; i < 4; i++) {
        float f = float(i), x = mod(f * 1.1 + 0.6 + tempo * (0.01 + 0.004 * f), 2.0 * aspeto + 0.8) - aspeto - 0.4;
        c = mix(c, vec3(1.0), 0.92 * nuvem((p - vec2(x, 0.42 + 0.15 * sin(f * 2.1))) / (1.0 + 0.3 * f)));
      }
      gl_FragColor = vec4(c, 1.0);
    }`, { tempo: { value: 0 }, aspeto: { value: 1.7 } });

  function criar() {
    const g = new THREE.Group(), fundo = ceu(), rede = criarRede(), carro = SOR.veiculos.carroDosBombeiros();
    carro.scale.setScalar(ESCALA); carro.rotation.y = PI; carro.position.set(CARRO.x, 0, CARRO.z);
    g.add(fundo, rua(), predio(), carro, rede.malha);
    // Chama e fumo da torrada
    const chama = new THREE.Group(), pc = SOR.pincel(chama);
    pc('cone', '#ff9f3a', [0, 0.2, 0], [0.17, 0.46, 0.1], { luz: true }); pc('cone', '#ffd23f', [0, 0.13, 0.05], [0.1, 0.28, 0.07], { luz: true });
    const chamas = [-0.3, 0.3].map((dx) => { const c = SOR.fundir(chama.clone(), { volume: false }); c.position.set(JANELA.x + dx, JANELA.y - 0.38, JANELA.z - 0.02); g.add(c); return c; });
    const matFumo = new THREE.MeshBasicMaterial({ color: '#8d93a8', transparent: true, opacity: 0.75, depthWrite: false });
    matFumo.userData.proprio = true;
    const bola = new THREE.SphereGeometry(1, 12, 9);
    bola.userData.propria = true;
    const fumo = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(bola, matFumo); m.userData = { k: i / 9, dx: random() - 0.5 }; g.add(m); return m; });
    return {
      g, rede, JANELA,
      HORIZONTE: '#cfeaff',
      /** Pirâmide em cima do carro (6 em baixo, depois 5, 4 e 3); os que já não cabem ficam à frente dele. */
      lugar(n) {
        let fila = 0, nesta = 6;
        while (n >= nesta && nesta > 2) { n -= nesta; nesta--; fila++; }
        if (nesta < 3) return { x: 2.5 + (n % 6) * 0.5, y: 0, z: 0.1 + 0.5 * floor(n / 6) };
        return { x: CARRO.x - 0.1 + (n - (nesta - 1) / 2) * 0.62, y: 1.98 + fila * 0.72, z: CARRO.z + 0.1 };
      },
      animar(t, dt, batida) {
        const { width, height } = document.querySelector('a-scene').canvas, pulso = exp(-5 * (((batida % 1) + 1) % 1));
        fundo.material.uniforms.tempo.value = t;
        fundo.material.uniforms.aspeto.value = width / height;
        SOR.veiculos.animar(t * 1000);
        carro.scale.set(ESCALA, ESCALA * (1 + 0.012 * pulso), ESCALA);
        chamas.forEach((c, i) => c.scale.set(1 + 0.12 * sin(t * 11 + i * 2), 1 + 0.22 * sin(t * 13 + i * 3), 1));
        for (const m of fumo) {
          const k = (m.userData.k = (m.userData.k + dt / 4200) % 1), r = 0.1 + 0.42 * k;
          m.position.set(JANELA.x + m.userData.dx * 0.5 - 0.9 * k * k, JANELA.y + 0.55 + 2.2 * k, JANELA.z - 0.25 + 0.05 * cos(t + m.userData.dx * 9));
          m.scale.setScalar(r * max(0.01, 1 - k ** 4));
        }
      },
      libertar() { SOR.libertar(g); },
    };
  }

  return { criar };
})();
