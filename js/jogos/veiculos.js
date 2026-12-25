/*
 * veiculos.js — Veículos "brinquedo" feitos com formas simples (three.js).
 *
 * Para o jogo só há cinco TIPOS (carro, camião, mota, bicicleta e comboio), cada um com a sua
 * velocidade e o seu tamanho. O que se vê é um dos MODELOS desse tipo: um "carro" pode ser um
 * táxi ou um jipe e um "camião" pode ser um autocarro. Cada tema da Rua Maluca junta os seus:
 * tratores no Outono, limpa-neves no Inverno, carrinhas de gelados no Verão, queques nos Doces…
 *
 * Todos são construídos virados para +x (sentido do movimento) e com as
 * rodas no chão (y = 0). Quem os usa roda-os 180º para o sentido contrário.
 *
 *   SOR.veiculos.criar('carro', 'outono')   → THREE.Group com
 *       userData.metade = meio comprimento (m), usado nas colisões
 *       userData.modelo = nome do modelo (a mensagem do choque depende dele)
 *   SOR.veiculos.preparar('outono')         constrói mais um modelo desse tema, se faltar algum
 *   SOR.veiculos.animar(tempo)              pirilampos da polícia, dos bombeiros e do limpa-neves
 */
SOR.veiculos = (function () {
  const THREE = AFRAME.THREE;
  const escolher = (lista) => SOR.utils.escolherAleatorio(lista);

  /* ---------- Geometrias e materiais partilhados (criados uma vez) ---------- */
  let R = null;
  function recursos() {
    if (R) return R;
    const mat = (c) => new THREE.MeshToonMaterial({ color: new THREE.Color(c) });
    R = {
      caixa: new THREE.BoxGeometry(1, 1, 1),
      esfera: new THREE.SphereGeometry(1, 14, 10),
      meiaEsfera: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      roda: new THREE.CylinderGeometry(1, 1, 1, 14),
      cone: new THREE.ConeGeometry(1, 1, 12),
      forma: new THREE.CylinderGeometry(1, 0.78, 1, 16), // mais larga em cima (forma de queque)
      gelatina: new THREE.TorusGeometry(1, 0.42, 8, 16), // aro grosso (donuts, riscas)
      trapezio: (() => { // caixa com o topo mais estreito (vidros, capôs)
        const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 0.76, p.getY(i), p.getZ(i) * 0.88);
        g.computeVertexNormals();
        return g;
      })(),
      aro: new THREE.TorusGeometry(0.2, 0.03, 8, 20), // roda de bicicleta (plano xy)
      m: {
        pneu: mat('#222222'), vidro: mat('#7fb4da'), metal: mat('#9aa0a6'),
        assento: mat('#2b2d42'), pele: mat('#ffcf9e'),
        calcas: mat('#3d405b'), mala: mat('#a5673f'), jante: mat('#c9ced6'),
        // Luzes: MeshBasicMaterial não é afetado pela iluminação → parecem acesas
        farol: new THREE.MeshBasicMaterial({ color: '#fff6c2' }),
        traseira: new THREE.MeshBasicMaterial({ color: '#ff3030' }),
      },
      // Pirilampos: cada cor é um só material, que acende e apaga em todos ao mesmo tempo (animar)
      pirilampo: Object.fromEntries(['azul', 'vermelho', 'laranja'].map((c) => [c, new THREE.MeshBasicMaterial()])),
      cor: (() => { const feitas = new Map(); return (c) => { if (!feitas.has(c)) feitas.set(c, mat(c)); return feitas.get(c); }; })(),
      plano: new THREE.PlaneGeometry(1, 1),
      sombra: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }),
      vivas: ['#ff5a5f', '#ffd23f', '#3a86ff', '#8338ec', '#fb5607', '#06d6a0'].map(mat),
      cargas: ['#f1faee', '#ffe8a3', '#cdeac0', '#ffd6e0'].map(mat),
    };
    return R;
  }

  function malha(geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  }

  /** Par de faróis (frente, x positivo) e de luzes traseiras (x negativo). */
  function luzes(g, xFrente, xTras, y, z, alt = 0.13, larg = 0.2) {
    const r = recursos();
    for (const lado of [-z, z]) {
      g.add(malha(r.caixa, r.m.farol, xFrente, y, lado, 0.06, alt, larg));
      g.add(malha(r.caixa, r.m.traseira, xTras, y, lado, 0.06, alt, larg));
    }
  }

  /** Roda de carro/camião/mota: cilindro com o eixo ao longo de z, com jante clara. */
  function roda(x, z, raio, largura) {
    const r = recursos();
    const g = new THREE.Group();
    g.add(malha(r.roda, r.m.pneu, 0, 0, 0, raio, largura, raio));
    g.add(malha(r.roda, r.m.jante, 0, 0, 0, raio * 0.5, largura + 0.03, raio * 0.5));
    g.position.set(x, raio, z);
    g.rotation.x = Math.PI / 2;
    return g;
  }

  /** Condutor sentado (mota/bicicleta): corpo, cabeça, capacete e braços. */
  function condutor(corCamisola, corCapacete) {
    const r = recursos();
    const g = new THREE.Group();
    g.add(malha(r.caixa, corCamisola, 0, 0.2, 0, 0.2, 0.38, 0.28));         // tronco
    g.add(malha(r.esfera, r.m.pele, 0.02, 0.5, 0, 0.12, 0.12, 0.12));       // cabeça
    g.add(malha(r.meiaEsfera, corCapacete, 0.02, 0.52, 0, 0.14, 0.12, 0.14)); // capacete
    for (const z of [-0.12, 0.12]) {
      const braco = malha(r.caixa, corCamisola, 0.16, 0.24, z, 0.3, 0.06, 0.06);
      braco.rotation.z = -0.5;
      g.add(braco);
      g.add(malha(r.caixa, r.m.calcas, 0.08, 0.0, z * 0.9, 0.3, 0.09, 0.09)); // coxas
    }
    return g;
  }

  /** Quatro rodas (ou mais): uma de cada lado em cada x. */
  function rodas(g, xs, z, raio, largura) {
    for (const x of xs) for (const lado of [-z, z]) g.add(roda(x, lado, raio, largura));
  }
  /** Roda uma malha já criada e devolve-a. */
  const inclinar = (m, x = 0, y = 0, z = 0) => { m.rotation.set(x, y, z); return m; };
  /** Luz que pisca: fica fora da fusão, com o material partilhado da sua cor. */
  function pirilampo(g, cor, ...onde) {
    const m = malha(recursos().caixa, recursos().pirilampo[cor], ...onde);
    m.userData.pisca = true;
    g.add(m);
  }

  /* ------------------------------ Carros (1,6 m) ------------------------------ */

  /** Fundo, faróis e rodas, iguais em quase todos os carros. */
  function chassisCarro(g, raio = 0.19) {
    const r = recursos();
    g.add(malha(r.caixa, r.m.assento, 0, 0.24, 0, 1.66, 0.12, 0.8));
    luzes(g, 0.8, -0.8, 0.44, 0.28);
    rodas(g, [-0.5, 0.5], 0.39, raio, 0.13);
  }

  function carocha() {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    g.add(malha(r.caixa, r.m.assento, 0, 0.24, 0, 1.6, 0.1, 0.74));
    g.add(malha(r.meiaEsfera, cor, 0, 0.28, 0, 0.78, 0.4, 0.4));               // corpo redondo
    g.add(malha(r.meiaEsfera, r.m.vidro, -0.08, 0.52, 0, 0.5, 0.4, 0.36));     // vidros
    g.add(malha(r.meiaEsfera, cor, -0.08, 0.74, 0, 0.37, 0.21, 0.29));         // tejadilho
    g.add(malha(r.meiaEsfera, cor, -0.08, 0.5, 0, 0.045, 0.43, 0.375));        // pilar do meio
    for (const x of [-0.5, 0.5]) for (const z of [-0.37, 0.37]) g.add(malha(r.esfera, cor, x, 0.3, z, 0.26, 0.21, 0.09)); // guarda-lamas
    for (const z of [-0.23, 0.23]) {
      g.add(malha(r.esfera, r.m.farol, 0.69, 0.47, z, 0.07, 0.09, 0.09));
      g.add(malha(r.esfera, r.m.traseira, -0.71, 0.42, z, 0.05, 0.07, 0.06));
    }
    rodas(g, [-0.5, 0.5], 0.4, 0.19, 0.12);
    g.userData.metade = 0.8;
    return g;
  }

  /** Jipe; no Inverno leva esquis no tejadilho. */
  function jipe(esquis) {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    g.add(malha(r.caixa, r.m.assento, 0, 0.3, 0, 1.6, 0.14, 0.74));
    g.add(malha(r.caixa, cor, 0, 0.52, 0, 1.5, 0.32, 0.8));                    // carroçaria
    g.add(malha(r.caixa, r.m.vidro, -0.24, 0.84, 0, 0.98, 0.34, 0.74));        // vidros a direito
    for (const x of [-0.72, -0.2, 0.24]) g.add(malha(r.caixa, cor, x, 0.84, 0, 0.07, 0.36, 0.78));
    g.add(malha(r.caixa, cor, -0.24, 1.04, 0, 1.08, 0.08, 0.8));               // tejadilho
    g.add(malha(r.caixa, r.m.assento, 0.77, 0.5, 0, 0.04, 0.2, 0.36));         // grelha
    g.add(inclinar(malha(r.roda, r.m.pneu, -0.8, 0.62, 0, 0.2, 0.12, 0.2), 0, 0, Math.PI / 2)); // roda suplente
    g.add(inclinar(malha(r.roda, r.m.jante, -0.83, 0.62, 0, 0.1, 0.12, 0.1), 0, 0, Math.PI / 2));
    for (const x of [-0.56, 0.08]) g.add(malha(r.caixa, r.m.metal, x, 1.1, 0, 0.05, 0.05, 0.76)); // barras
    if (esquis) for (const [z, c] of [[-0.16, '#ff5a5f'], [-0.05, '#ff5a5f'], [0.1, '#4cc9f0'], [0.21, '#4cc9f0']]) {
      g.add(malha(r.caixa, r.cor(c), -0.24, 1.14, z, 1.3, 0.03, 0.08));
      g.add(inclinar(malha(r.caixa, r.cor(c), 0.45, 1.18, z, 0.16, 0.03, 0.08), 0, 0, 0.5));
    }
    luzes(g, 0.77, -0.77, 0.54, 0.3);
    rodas(g, [-0.47, 0.5], 0.38, 0.23, 0.16);
    g.userData.metade = 0.82;
    return g;
  }

  /** Carrinha de caixa aberta, com a carga de cada tema. */
  function carrinha(carga) {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    chassisCarro(g);
    g.add(malha(r.caixa, cor, 0, 0.42, 0, 1.6, 0.28, 0.84));
    g.add(malha(r.trapezio, cor, 0.56, 0.6, 0, 0.48, 0.1, 0.8));               // capô
    g.add(malha(r.trapezio, r.m.vidro, 0.12, 0.76, 0, 0.62, 0.34, 0.78));      // cabine
    g.add(malha(r.caixa, cor, 0.12, 0.95, 0, 0.48, 0.06, 0.68));
    for (const z of [-0.39, 0.39]) g.add(malha(r.caixa, cor, -0.49, 0.64, z, 0.62, 0.18, 0.06));
    g.add(malha(r.caixa, cor, -0.78, 0.64, 0, 0.05, 0.18, 0.84));
    const c = (geo, corC, x, y, z, ...t) => g.add(malha(r[geo], r.cor(corC), -0.49 + x, y, z, ...t));
    if (carga === 'flores') {
      c('caixa', '#7a4b2a', 0, 0.64, 0, 0.56, 0.12, 0.72);
      for (let i = 0; i < 11; i++) {
        const x = (i % 4 - 1.5) * 0.15, z = (Math.floor(i / 4) - 1) * 0.24, y = 0.8 + (i * 7 % 5) * 0.02;
        c('esfera', '#4fa85a', x, y - 0.06, z, 0.1, 0.09, 0.1);
        c('esfera', ['#ff8fb1', '#ffd23f', '#ffffff', '#c77dff'][i % 4], x, y + 0.05, z, 0.075, 0.065, 0.075);
      }
    } else if (carga === 'aboboras') {
      for (const [x, y, z, t] of [[-0.12, 0.74, -0.2, 0.17], [0.14, 0.73, 0.02, 0.16], [-0.13, 0.75, 0.2, 0.18], [0.15, 0.71, -0.26, 0.12], [0.14, 0.72, 0.28, 0.13], [0, 0.96, 0.04, 0.15]]) {
        c('esfera', '#ff8c1a', x, y, z, t, t * 0.82, t); c('caixa', '#4f7a35', x, y + t * 0.86, z, 0.035, 0.07, 0.035);
      }
    } else if (carga === 'doces') {
      for (const [x, y, z, k] of [[-0.14, 0.72, -0.22, 0], [0.13, 0.72, -0.08, 1], [-0.12, 0.72, 0.1, 2], [0.14, 0.72, 0.24, 3], [0, 0.92, 0, 4], [-0.15, 0.72, 0.3, 1]]) {
        c('esfera', ['#ff5a5f', '#4cc9f0', '#ffd23f', '#c77dff', '#7ae582'][k], x, y, z, 0.14, 0.13, 0.14);
        c('caixa', '#ffffff', x, y, z, 0.05, 0.268, 0.1);
      }
    } else { // melancias, no Verão
      for (const [x, y, z] of [[-0.12, 0.74, -0.2], [0.14, 0.74, -0.02], [-0.12, 0.74, 0.18], [0.02, 0.96, 0]]) {
        c('esfera', '#3a9d4a', x, y, z, 0.18, 0.15, 0.15);
        for (const a of [-0.07, 0.07]) c('esfera', '#1f6b35', x + a, y, z, 0.03, 0.152, 0.152);
      }
    }
    g.userData.metade = 0.8;
    return g;
  }

  /** Carroçaria do carro normal, na cor pedida (táxi e polícia). */
  function berlina(g, cor) {
    const r = recursos();
    chassisCarro(g);
    g.add(malha(r.caixa, cor, 0, 0.4, 0, 1.6, 0.26, 0.84));
    g.add(malha(r.trapezio, cor, 0, 0.57, 0, 1.56, 0.1, 0.82));
    g.add(malha(r.trapezio, r.m.vidro, -0.1, 0.75, 0, 1.0, 0.3, 0.74));
    g.add(malha(r.caixa, cor, -0.1, 0.92, 0, 0.78, 0.06, 0.66));
    for (const z of [-0.45, 0.45]) g.add(malha(r.caixa, cor, 0.32, 0.64, z, 0.1, 0.08, 0.1));
    g.userData.metade = 0.8;
  }

  function taxi() {
    const r = recursos(), g = new THREE.Group();
    berlina(g, r.cor('#ffd23f'));
    for (let i = 0; i < 20; i++) for (const z of [-0.424, 0.424]) // xadrez nas portas
      g.add(malha(r.caixa, (i + Math.floor(i / 10)) % 2 ? r.m.pneu : r.cor('#ffffff'), -0.45 + (i % 10) * 0.1, i < 10 ? 0.44 : 0.51, z, 0.1, 0.07, 0.012));
    g.add(malha(r.caixa, r.m.pneu, -0.1, 0.97, 0, 0.2, 0.06, 0.4), malha(r.caixa, r.m.farol, -0.1, 1.06, 0, 0.16, 0.14, 0.36));
    return g;
  }

  function policia() {
    const r = recursos(), g = new THREE.Group();
    berlina(g, r.cor('#f4f7fb'));
    g.add(malha(r.caixa, r.cor('#2f5fd0'), -0.08, 0.4, 0, 0.84, 0.24, 0.86));  // portas azuis
    g.add(malha(r.caixa, r.cor('#2f5fd0'), 0.66, 0.605, 0, 0.2, 0.05, 0.6));
    g.add(malha(r.caixa, r.m.assento, -0.1, 0.97, 0, 0.2, 0.05, 0.62));
    pirilampo(g, 'azul', -0.1, 1.04, -0.17, 0.17, 0.12, 0.26);
    pirilampo(g, 'vermelho', -0.1, 1.04, 0.17, 0.17, 0.12, 0.26);
    return g;
  }

  /** Buggy da praia: gaiola aberta, rodas grandes atrás e uma prancha. */
  function buggy() {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    g.add(malha(r.caixa, cor, 0.06, 0.34, 0, 1.34, 0.18, 0.54));
    g.add(inclinar(malha(r.caixa, cor, 0.58, 0.42, 0, 0.46, 0.14, 0.5), 0, 0, -0.25));
    g.add(malha(r.caixa, r.m.assento, -0.1, 0.5, 0, 0.36, 0.14, 0.44));
    for (const z of [-0.27, 0.27]) {
      g.add(malha(r.caixa, r.m.metal, -0.36, 0.72, z, 0.05, 0.62, 0.05));
      g.add(inclinar(malha(r.caixa, r.m.metal, 0.22, 0.74, z, 0.05, 0.62, 0.05), 0, 0, 0.45));
      g.add(malha(r.caixa, r.m.metal, -0.12, 1.02, z, 0.52, 0.05, 0.05));
      g.add(malha(r.esfera, r.m.farol, 0.76, 0.46, z * 0.75, 0.06, 0.08, 0.08));
    }
    for (const x of [-0.36, 0.12]) g.add(malha(r.caixa, r.m.metal, x, 1.02, 0, 0.05, 0.05, 0.56));
    const c = condutor(escolher(r.vivas), escolher(r.vivas));
    c.position.set(-0.12, 0.44, 0);
    g.add(c);
    g.add(malha(r.esfera, r.cor('#fff3dc'), -0.1, 1.08, 0, 0.74, 0.04, 0.17), malha(r.caixa, r.cor('#ff5a5f'), -0.1, 1.1, 0, 1.2, 0.03, 0.04)); // prancha
    rodas(g, [-0.5], 0.4, 0.27, 0.2);
    rodas(g, [0.52], 0.37, 0.2, 0.13);
    g.userData.metade = 0.8;
    return g;
  }

  /** Queque com rodas de bolacha: forma de papel às riscas, creme e cereja. */
  function queque() {
    const r = recursos(), g = new THREE.Group();
    const [papel, risca, creme] = escolher([['#ff8fab', '#ffd6e0', '#fff6f0'], ['#4cc9f0', '#d5f3ff', '#ffe3ee'], ['#ffd23f', '#fff1b8', '#ff9ecb'], ['#b48cff', '#e6d9ff', '#fff6f0']]);
    g.add(malha(r.forma, r.cor(papel), 0, 0.42, 0, 0.72, 0.42, 0.42));
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      g.add(inclinar(malha(r.caixa, r.cor(risca), Math.cos(a) * 0.655, 0.42, Math.sin(a) * 0.385, 0.09, 0.42, 0.06), 0, -a, 0));
    }
    g.add(malha(r.esfera, r.cor(creme), 0, 0.68, 0, 0.74, 0.2, 0.45), malha(r.esfera, r.cor(creme), 0, 0.86, 0, 0.52, 0.18, 0.34), malha(r.esfera, r.cor(creme), 0, 1.02, 0, 0.3, 0.15, 0.21));
    g.add(malha(r.esfera, r.cor('#e8283c'), 0, 1.2, 0, 0.11, 0.11, 0.11), inclinar(malha(r.caixa, r.cor('#4f7a35'), 0.03, 1.33, 0, 0.02, 0.13, 0.02), 0, 0, -0.35));
    for (let i = 0; i < 12; i++) { // granulado
      const a = i * 2.4, k = 0.35 + (i % 3) * 0.2;
      g.add(inclinar(malha(r.caixa, r.cor(['#ff5a5f', '#4cc9f0', '#7ae582', '#8338ec'][i % 4]), Math.cos(a) * 0.62 * k * 1.1, 0.97 - k * 0.23, Math.sin(a) * 0.4 * k * 1.1, 0.09, 0.03, 0.03), 0, a, 0.3));
    }
    g.add(malha(r.trapezio, r.m.vidro, 0.44, 0.76, 0, 0.36, 0.2, 0.42));       // para-brisas
    luzes(g, 0.7, -0.7, 0.44, 0.16, 0.11, 0.12);
    for (const x of [-0.42, 0.42]) for (const z of [-0.38, 0.38]) g.add(bolacha(x, z, 0.2));
    g.userData.metade = 0.8;
    return g;
  }

  /** Roda feita de bolacha com pepitas. */
  function bolacha(x, z, raio) {
    const r = recursos(), g = new THREE.Group();
    g.add(malha(r.roda, r.cor('#c98d4e'), 0, 0, 0, raio, 0.11, raio));
    for (const [a, k] of [[0.4, 0.5], [2, 0.6], [3.4, 0.45], [4.9, 0.62], [0, 0]]) g.add(malha(r.caixa, r.cor('#5b341c'), Math.cos(a) * raio * k, 0, Math.sin(a) * raio * k, 0.05, 0.135, 0.05));
    g.position.set(x, raio, z);
    g.rotation.x = Math.PI / 2;
    return g;
  }

  /** Rebuçado embrulhado, com as pontas do papel à frente e atrás. */
  function rebucado() {
    const r = recursos(), g = new THREE.Group();
    const [cor, risca] = escolher([['#ff5a5f', '#ffffff'], ['#4cc9f0', '#ffffff'], ['#7ae582', '#fff6c2'], ['#ff9f1c', '#fff1d6'], ['#c77dff', '#ffffff']]);
    g.add(malha(r.esfera, r.cor(cor), 0, 0.56, 0, 0.56, 0.36, 0.42));
    for (const x of [-0.27, 0, 0.27]) g.add(malha(r.esfera, r.cor(risca), x, 0.56, 0, 0.055, 0.375 - Math.abs(x) * 0.17, 0.435 - Math.abs(x) * 0.2));
    for (const s of [-1, 1]) {
      g.add(inclinar(malha(r.cone, r.cor(risca), s * 0.62, 0.56, 0, 0.26, 0.3, 0.3), 0, 0, s * Math.PI / 2));
      g.add(malha(r.esfera, r.cor(cor), s * 0.75, 0.56, 0, 0.05, 0.27, 0.31));
    }
    g.add(malha(r.meiaEsfera, r.m.vidro, 0.04, 0.8, 0, 0.3, 0.26, 0.26), malha(r.meiaEsfera, r.cor(cor), 0.04, 0.94, 0, 0.2, 0.14, 0.19));
    luzes(g, 0.78, -0.79, 0.56, 0.12, 0.1, 0.1);
    for (const x of [-0.34, 0.34]) for (const z of [-0.36, 0.36]) g.add(bolacha(x, z, 0.2));
    g.userData.metade = 0.82;
    return g;
  }

  function carro() {
    const r = recursos();
    const g = new THREE.Group();
    const cor = escolher(r.vivas);
    g.add(malha(r.caixa, r.m.assento, 0, 0.24, 0, 1.66, 0.12, 0.8));           // para-choques e fundo
    g.add(malha(r.caixa, cor, 0, 0.4, 0, 1.6, 0.26, 0.84));                    // carroçaria
    g.add(malha(r.trapezio, cor, 0, 0.57, 0, 1.56, 0.1, 0.82));                // capô e mala
    g.add(malha(r.trapezio, r.m.vidro, -0.1, 0.75, 0, 1.0, 0.3, 0.74));        // vidros
    g.add(malha(r.caixa, cor, -0.1, 0.92, 0, 0.78, 0.06, 0.66));               // tejadilho
    for (const z of [-0.45, 0.45]) g.add(malha(r.caixa, cor, 0.32, 0.64, z, 0.1, 0.08, 0.1)); // espelhos
    luzes(g, 0.8, -0.8, 0.44, 0.28);
    for (const x of [-0.5, 0.5]) for (const z of [-0.39, 0.39]) g.add(roda(x, z, 0.19, 0.13));
    // Alguns levam qualquer coisa no tejadilho
    const extra = Math.random();
    if (extra < 0.25) {                                                        // malas
      g.add(malha(r.caixa, r.m.mala, -0.24, 1.04, 0.08, 0.34, 0.18, 0.4));
      g.add(malha(r.caixa, escolher(r.vivas), 0.1, 1.01, -0.05, 0.24, 0.13, 0.34));
    } else if (extra < 0.4) {                                                  // prancha de surf
      g.add(malha(r.esfera, escolher(r.cargas), -0.05, 1.0, 0, 0.72, 0.04, 0.17));
    }
    g.userData.metade = 0.8;
    return g;
  }

  /* ------------------------------ Camiões (2,8 m) ------------------------------ */

  /** Chassis, cabine, luzes e rodas, iguais em todos os camiões. */
  function cabineCamiao(g, cor) {
    const r = recursos();
    g.add(malha(r.caixa, r.m.assento, 0, 0.36, 0, 2.7, 0.14, 0.78));
    g.add(malha(r.caixa, cor, 0.96, 0.68, 0, 0.82, 0.56, 0.94));
    g.add(malha(r.trapezio, r.m.vidro, 0.93, 1.1, 0, 0.8, 0.3, 0.9));
    g.add(malha(r.caixa, cor, 0.88, 1.28, 0, 0.62, 0.08, 0.82));
    luzes(g, 1.36, -1.36, 0.52, 0.32, 0.14, 0.2);
    rodas(g, [-1.05, -0.5, 0.95], 0.42, 0.23, 0.16);
    g.userData.metade = 1.4;
  }

  /** Autocarro; o da escola (amarelo) só anda na Primavera. */
  function autocarro(escola) {
    const r = recursos(), g = new THREE.Group();
    const cor = escola ? r.cor('#ffc928') : escolher(r.vivas), risca = escola ? r.m.pneu : r.cor('#ffffff');
    g.add(malha(r.caixa, r.m.assento, 0, 0.32, 0, 2.7, 0.16, 0.84));
    g.add(malha(r.caixa, cor, 0, 0.88, 0, 2.72, 1.0, 0.94));
    g.add(malha(r.caixa, risca, 0, 0.7, 0, 2.73, 0.07, 0.95));
    if (escola) g.add(malha(r.caixa, risca, 0, 0.54, 0, 2.73, 0.05, 0.95));
    g.add(malha(r.caixa, r.cor('#f4f1e6'), 0, 1.42, 0, 2.6, 0.12, 0.86));     // teto
    for (const x of [-0.7, 0.4]) g.add(malha(r.caixa, r.m.metal, x, 1.5, 0, 0.42, 0.08, 0.42)); // ar condicionado
    for (const x of [-1.08, -0.64, -0.2, 0.24, 0.68]) g.add(malha(r.caixa, r.m.vidro, x, 1.06, 0, 0.36, 0.36, 0.955));
    g.add(malha(r.caixa, r.m.vidro, 1.12, 0.92, 0, 0.3, 0.66, 0.955));         // porta
    g.add(malha(r.caixa, r.m.vidro, 1.345, 1.02, 0, 0.05, 0.44, 0.82), malha(r.caixa, r.m.vidro, -1.345, 1.08, 0, 0.05, 0.32, 0.7));
    g.add(malha(r.caixa, r.m.farol, 1.36, 1.32, 0, 0.04, 0.12, 0.5));          // destino, aceso
    for (const z of [-0.54, 0.54]) g.add(malha(r.caixa, r.m.pneu, 1.24, 1.12, z, 0.06, 0.18, 0.1)); // espelhos
    luzes(g, 1.36, -1.36, 0.52, 0.32, 0.14, 0.2);
    rodas(g, [-0.84, 0.76], 0.42, 0.24, 0.16);
    g.userData.metade = 1.4;
    return g;
  }

  function betoneira() {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    cabineCamiao(g, cor);
    const tambor = new THREE.Group();
    tambor.add(malha(r.esfera, r.cor('#f4f1e6'), 0, 0, 0, 0.7, 0.48, 0.48));
    for (const x of [-0.36, -0.02, 0.32]) tambor.add(inclinar(malha(r.gelatina, cor, x, 0, 0, 0.36 - Math.abs(x) * 0.18, 0.36 - Math.abs(x) * 0.18, 0.14), 0, Math.PI / 2, 0.2));
    tambor.add(inclinar(malha(r.roda, r.m.metal, -0.66, 0, 0, 0.2, 0.24, 0.2), 0, 0, Math.PI / 2));
    tambor.position.set(-0.42, 1.02, 0); tambor.rotation.z = -0.24;
    g.add(tambor);
    g.add(inclinar(malha(r.caixa, r.m.metal, -1.22, 0.84, 0, 0.34, 0.06, 0.26), 0, 0, 0.7)); // calha
    for (const x of [-0.98, 0.18]) g.add(malha(r.caixa, r.m.metal, x, 0.62, 0, 0.12, 0.42, 0.7));
    return g;
  }

  function cisterna() {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    cabineCamiao(g, cor);
    g.add(inclinar(malha(r.roda, r.cor('#eef2f7'), -0.42, 0.96, 0, 0.46, 1.66, 0.46), 0, 0, Math.PI / 2));
    for (const x of [-1.25, 0.41]) g.add(malha(r.esfera, r.cor('#eef2f7'), x, 0.96, 0, 0.12, 0.46, 0.46));
    for (const x of [-1.1, -0.42, 0.26]) g.add(inclinar(malha(r.roda, cor, x, 0.96, 0, 0.475, 0.1, 0.475), 0, 0, Math.PI / 2)); // cintas
    for (const x of [-0.76, -0.08]) g.add(malha(r.roda, r.m.metal, x, 1.44, 0, 0.14, 0.1, 0.14)); // tampas
    g.add(malha(r.caixa, r.m.metal, -0.42, 1.5, 0.2, 1.5, 0.03, 0.03), malha(r.caixa, r.m.metal, -0.42, 1.5, -0.2, 1.5, 0.03, 0.03));
    return g;
  }

  function bombeiros() {
    const r = recursos(), g = new THREE.Group(), cor = r.cor('#e8323c');
    cabineCamiao(g, cor);
    g.add(malha(r.caixa, cor, -0.42, 0.82, 0, 1.84, 0.76, 0.94), malha(r.caixa, r.cor('#ffffff'), 0, 0.62, 0, 2.735, 0.1, 0.955));
    for (const x of [-1.05, -0.42, 0.21]) g.add(malha(r.caixa, r.m.metal, x, 0.92, 0, 0.5, 0.34, 0.955)); // portas de enrolar
    const escada = new THREE.Group();
    for (const z of [-0.17, 0.17]) escada.add(malha(r.caixa, r.cor('#f4f7fb'), 0, 0, z, 2.1, 0.07, 0.06));
    for (let x = -0.9; x < 1; x += 0.3) escada.add(malha(r.caixa, r.cor('#f4f7fb'), x, 0, 0, 0.05, 0.05, 0.34));
    escada.position.set(-0.3, 1.38, 0); escada.rotation.z = 0.06;
    g.add(escada);
    pirilampo(g, 'azul', 0.92, 1.38, -0.24, 0.18, 0.13, 0.22);
    pirilampo(g, 'azul', 0.92, 1.38, 0.24, 0.18, 0.13, 0.22);
    return g;
  }

  /** Trator com um reboque de abóboras (Outono). */
  function trator() {
    const r = recursos(), g = new THREE.Group(), cor = r.cor(escolher(['#e2502f', '#3a9d4a', '#2f7fd0']));
    g.add(malha(r.caixa, cor, 1.02, 0.62, 0, 0.66, 0.34, 0.4), malha(r.caixa, r.m.assento, 1.36, 0.6, 0, 0.04, 0.24, 0.3)); // capô e grelha
    g.add(malha(r.caixa, cor, 0.52, 0.56, 0, 0.5, 0.3, 0.5));
    for (const x of [0.32, 0.72]) for (const z of [-0.24, 0.24]) g.add(malha(r.caixa, r.m.assento, x, 0.98, z, 0.05, 0.6, 0.05));
    g.add(malha(r.caixa, cor, 0.52, 1.3, 0, 0.62, 0.08, 0.66));                // toldo
    g.add(malha(r.roda, r.m.metal, 1.14, 0.94, 0.12, 0.035, 0.36, 0.035));     // escape
    const c = condutor(r.cor('#4c7bd9'), r.cor('#ffd23f'));
    c.position.set(0.44, 0.66, 0); c.scale.setScalar(0.92);
    g.add(c);
    rodas(g, [0.42], 0.36, 0.37, 0.18);
    rodas(g, [1.12], 0.28, 0.21, 0.13);
    for (const z of [-0.36, 0.36]) g.add(malha(r.caixa, cor, 0.42, 0.78, z, 0.5, 0.06, 0.2)); // guarda-lamas
    for (const z of [-0.13, 0.13]) g.add(malha(r.esfera, r.m.farol, 1.37, 0.72, z, 0.05, 0.06, 0.06));
    g.add(malha(r.caixa, r.m.metal, 0.06, 0.4, 0, 0.36, 0.06, 0.08));          // engate
    g.add(malha(r.caixa, r.m.mala, -0.74, 0.46, 0, 1.3, 0.1, 0.92));           // reboque
    for (const z of [-0.44, 0.44]) for (const y of [0.58, 0.72]) g.add(malha(r.caixa, r.cor('#c98a52'), -0.74, y, z, 1.3, 0.09, 0.05));
    for (const x of [-1.38, -0.1]) for (const y of [0.58, 0.72]) g.add(malha(r.caixa, r.cor('#c98a52'), x, y, 0, 0.05, 0.09, 0.92));
    rodas(g, [-0.95, -0.5], 0.4, 0.2, 0.12);
    [[-1.12, 0.66, -0.22, 0.22], [-0.68, 0.68, -0.2, 0.24], [-0.3, 0.64, -0.22, 0.18], [-1.1, 0.66, 0.2, 0.21], [-0.66, 0.67, 0.22, 0.22], [-0.3, 0.65, 0.18, 0.2], [-0.88, 0.96, 0, 0.21], [-0.46, 0.94, 0.02, 0.18]].forEach(([x, y, z, t], i) => {
      g.add(malha(r.esfera, r.cor(i % 3 ? '#ff8c1a' : '#f0a12e'), x, y, z, t, t * 0.8, t), malha(r.caixa, r.cor('#4f7a35'), x, y + t * 0.84, z, 0.04, 0.08, 0.04));
    });
    g.userData.metade = 1.4;
    return g;
  }

  /** Limpa-neves (Inverno): lâmina à frente e um monte de sal atrás. */
  function limpaneves() {
    const r = recursos(), g = new THREE.Group(), cor = r.cor('#ff8c1a');
    cabineCamiao(g, cor);
    for (const z of [-0.45, 0.45]) g.add(malha(r.caixa, cor, -0.44, 0.74, z, 1.74, 0.6, 0.06));
    for (const x of [-1.3, 0.42]) g.add(malha(r.caixa, cor, x, 0.74, 0, 0.06, 0.6, 0.94));
    g.add(malha(r.esfera, r.cor('#ffffff'), -0.44, 0.92, 0, 0.82, 0.34, 0.42), malha(r.esfera, r.cor('#eaf4ff'), -0.7, 1.08, 0.06, 0.4, 0.24, 0.3));
    for (const [y, x, a] of [[0.24, 1.5, 0.35], [0.46, 1.44, -0.05], [0.68, 1.48, -0.45]]) g.add(inclinar(malha(r.caixa, r.cor('#ffd23f'), x, y, 0, 0.06, 0.26, 1.12), 0, 0, a)); // lâmina curva
    for (const z of [-0.48, -0.16, 0.16, 0.48]) g.add(malha(r.caixa, r.m.pneu, 1.485, 0.46, z, 0.03, 0.2, 0.09));
    g.add(malha(r.esfera, r.cor('#ffffff'), 1.52, 0.12, 0.2, 0.2, 0.14, 0.34), malha(r.esfera, r.cor('#ffffff'), 1.5, 0.1, -0.3, 0.17, 0.12, 0.26)); // neve empurrada
    pirilampo(g, 'laranja', 0.9, 1.38, 0, 0.18, 0.13, 0.4);
    g.userData.metade = 1.48;
    return g;
  }

  /** Carrinha dos gelados (Verão), com um cone gigante no teto. */
  function gelados() {
    const r = recursos(), g = new THREE.Group(), rosa = r.cor('#ff8fc8'), creme = r.cor('#fff3dc');
    cabineCamiao(g, rosa);
    g.add(malha(r.caixa, creme, -0.42, 0.98, 0, 1.86, 1.08, 0.94), malha(r.caixa, rosa, -0.42, 0.62, 0, 1.87, 0.22, 0.955));
    g.add(malha(r.caixa, r.m.vidro, -0.5, 1.12, 0, 0.92, 0.44, 0.955));        // balcão
    for (let i = 0; i < 7; i++) for (const z of [-0.56, 0.56]) g.add(inclinar(malha(r.caixa, i % 2 ? r.cor('#ffffff') : r.cor('#ff5a5f'), -0.95 + i * 0.15, 1.4, z, 0.15, 0.04, 0.26), z > 0 ? 0.45 : -0.45, 0, 0)); // toldo
    g.add(inclinar(malha(r.cone, r.cor('#d99a55'), -0.5, 1.78, 0, 0.22, 0.52, 0.22), Math.PI, 0, 0));
    g.add(malha(r.esfera, r.cor('#ffb3d1'), -0.5, 2.1, 0, 0.26, 0.24, 0.26), malha(r.esfera, creme, -0.5, 2.32, 0, 0.19, 0.18, 0.19), malha(r.esfera, r.cor('#e8283c'), -0.5, 2.52, 0, 0.07, 0.07, 0.07));
    return g;
  }

  /** Bolo de anos às camadas (Doces). */
  function bolo() {
    const r = recursos(), g = new THREE.Group();
    const [creme, recheio] = escolher([['#ffb3d1', '#e8283c'], ['#fff6e8', '#ff8fab'], ['#b9efff', '#ffffff'], ['#e2ccff', '#ffd23f']]).map(r.cor);
    cabineCamiao(g, r.cor('#ff8fab'));
    g.add(malha(r.caixa, r.cor('#e0a462'), -0.42, 0.6, 0, 1.84, 0.26, 0.92), malha(r.caixa, recheio, -0.42, 0.77, 0, 1.86, 0.09, 0.94));
    g.add(malha(r.caixa, r.cor('#e0a462'), -0.42, 0.94, 0, 1.84, 0.26, 0.92), malha(r.caixa, creme, -0.42, 1.16, 0, 1.92, 0.2, 0.98));
    for (let i = 0; i < 9; i++) for (const z of [-0.47, 0.47]) g.add(malha(r.esfera, creme, -1.28 + i * 0.215, 1.04 - (i % 3) * 0.05, z, 0.11, 0.14, 0.06)); // cobertura a escorrer
    for (const [x, z, k] of [[-1.05, 0, 0], [-0.42, 0, 1], [0.21, 0, 2]]) {
      g.add(malha(r.roda, r.cor(['#4cc9f0', '#ffd23f', '#7ae582'][k]), x, 1.42, z, 0.045, 0.34, 0.045), malha(r.esfera, r.m.farol, x, 1.66, z, 0.05, 0.09, 0.05));
    }
    for (const x of [-0.74, -0.1]) for (const z of [-0.28, 0.28]) g.add(malha(r.esfera, r.cor('#e8283c'), x, 1.32, z, 0.12, 0.11, 0.12), malha(r.caixa, r.cor('#4f7a35'), x, 1.43, z, 0.08, 0.03, 0.08)); // morangos
    return g;
  }

  function camiao() {
    const r = recursos();
    const g = new THREE.Group();
    const cor = escolher(r.vivas), carga = escolher(r.cargas);
    g.add(malha(r.caixa, carga, -0.4, 0.98, 0, 1.9, 1.05, 0.96));              // caixa de carga
    g.add(malha(r.caixa, cor, -0.4, 0.8, 0, 1.91, 0.18, 0.98));                // risca da marca
    for (const x of [-1.33, -0.4, 0.53]) g.add(malha(r.caixa, r.m.metal, x, 1.5, 0, 0.05, 0.05, 0.98)); // travessas do teto
    g.add(malha(r.caixa, r.m.assento, 0, 0.36, 0, 2.7, 0.14, 0.78));           // chassis
    g.add(malha(r.caixa, cor, 0.96, 0.68, 0, 0.82, 0.56, 0.94));               // cabine
    g.add(malha(r.trapezio, r.m.vidro, 0.93, 1.1, 0, 0.8, 0.3, 0.9));          // vidros da cabine
    g.add(malha(r.caixa, cor, 0.88, 1.28, 0, 0.62, 0.08, 0.82));               // teto da cabine
    luzes(g, 1.36, -1.36, 0.52, 0.32, 0.14, 0.2);
    for (const z of [-0.42, 0.42]) for (const x of [-1.05, -0.5, 0.95]) g.add(roda(x, z, 0.23, 0.16));
    g.userData.metade = 1.4;
    return g;
  }

  /* ------------------------------ Motas (1,2 m) ------------------------------ */

  /** Scooter de entregas: a caixa de trás muda de desenho com a cor; no Verão leva uma prancha. */
  function scooter(prancha) {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    g.add(roda(-0.4, 0, 0.17, 0.12), roda(0.42, 0, 0.17, 0.12));
    g.add(malha(r.caixa, cor, -0.02, 0.24, 0, 0.6, 0.08, 0.28));               // estrado
    g.add(malha(r.esfera, cor, -0.32, 0.42, 0, 0.3, 0.2, 0.16));               // traseira redonda
    g.add(inclinar(malha(r.caixa, cor, 0.36, 0.52, 0, 0.08, 0.56, 0.32), 0, 0, 0.22)); // escudo
    g.add(malha(r.caixa, r.m.assento, -0.22, 0.6, 0, 0.44, 0.08, 0.24));
    g.add(malha(r.caixa, r.m.metal, 0.28, 0.82, 0, 0.05, 0.05, 0.5));
    g.add(malha(r.esfera, r.m.farol, 0.4, 0.72, 0, 0.06, 0.08, 0.08), malha(r.caixa, r.m.traseira, -0.61, 0.44, 0, 0.04, 0.07, 0.14));
    if (prancha) {
      g.add(malha(r.esfera, r.cor('#fff3dc'), -0.06, 0.52, 0.27, 0.66, 0.17, 0.04), malha(r.caixa, r.cor('#ff5a5f'), -0.06, 0.52, 0.29, 1.06, 0.035, 0.05));
    } else {
      g.add(malha(r.caixa, r.cor('#ff5a5f'), -0.46, 0.8, 0, 0.34, 0.32, 0.36), malha(r.caixa, r.cor('#ffffff'), -0.46, 0.92, 0, 0.35, 0.06, 0.37), malha(r.esfera, r.cor('#ffd23f'), -0.46, 0.78, 0, 0.1, 0.1, 0.19));
    }
    const c = condutor(escolher(r.vivas), escolher(r.vivas));
    c.position.set(-0.12, 0.64, 0);
    g.add(c);
    g.userData.metade = 0.62;
    return g;
  }

  /** Mota de neve (Inverno): esquis à frente e lagarta atrás. */
  function motaneve() {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    g.add(malha(r.caixa, r.m.pneu, -0.24, 0.15, 0, 0.72, 0.22, 0.3), inclinar(malha(r.roda, r.m.pneu, 0.12, 0.15, 0, 0.11, 0.3, 0.11), Math.PI / 2), inclinar(malha(r.roda, r.m.pneu, -0.6, 0.15, 0, 0.11, 0.3, 0.11), Math.PI / 2));
    g.add(malha(r.esfera, cor, 0.22, 0.42, 0, 0.42, 0.2, 0.24), malha(r.caixa, cor, -0.26, 0.36, 0, 0.7, 0.18, 0.32), malha(r.caixa, r.m.assento, -0.28, 0.5, 0, 0.56, 0.1, 0.26));
    g.add(inclinar(malha(r.caixa, r.m.vidro, 0.3, 0.68, 0, 0.04, 0.3, 0.36), 0, 0, 0.45)); // para-brisas
    for (const z of [-0.24, 0.24]) {
      g.add(malha(r.caixa, r.cor('#f4f7fb'), 0.36, 0.05, z, 0.56, 0.05, 0.11), inclinar(malha(r.caixa, r.cor('#f4f7fb'), 0.66, 0.1, z, 0.16, 0.05, 0.11), 0, 0, 0.6));
      g.add(malha(r.caixa, r.m.metal, 0.34, 0.2, z * 0.8, 0.05, 0.28, 0.05));
    }
    g.add(malha(r.esfera, r.m.farol, 0.6, 0.44, 0, 0.06, 0.07, 0.12), malha(r.caixa, r.m.traseira, -0.62, 0.42, 0, 0.03, 0.07, 0.18));
    const c = condutor(escolher(r.vivas), escolher(r.vivas));
    c.position.set(-0.16, 0.56, 0);
    g.add(c);
    g.add(malha(r.esfera, r.cor('#ffffff'), -0.68, 0.06, 0, 0.18, 0.1, 0.22)); // neve levantada
    g.userData.metade = 0.66;
    return g;
  }

  /** Mota de donuts (Doces): duas rodas com cobertura e um chupa-chupa. */
  function motadonut() {
    const r = recursos(), g = new THREE.Group(), cor = escolher(r.vivas);
    const cobertura = r.cor(escolher(['#ff8fab', '#6b3a20', '#b9efff', '#ffd23f']));
    for (const x of [-0.4, 0.42]) {
      g.add(malha(r.gelatina, r.cor('#dda05a'), x, 0.25, 0, 0.17, 0.17, 0.19), malha(r.gelatina, cobertura, x, 0.25, 0.022, 0.172, 0.172, 0.17), malha(r.gelatina, cobertura, x, 0.25, -0.022, 0.172, 0.172, 0.17));
    }
    g.add(malha(r.caixa, cor, 0, 0.46, 0, 0.72, 0.18, 0.22), malha(r.caixa, cor, 0.14, 0.62, 0, 0.36, 0.16, 0.27), malha(r.caixa, r.m.assento, -0.18, 0.6, 0, 0.36, 0.08, 0.26));
    g.add(malha(r.caixa, r.m.metal, 0.36, 0.76, 0, 0.05, 0.05, 0.5), malha(r.esfera, r.m.farol, 0.47, 0.6, 0, 0.06, 0.06, 0.06), malha(r.caixa, r.m.traseira, -0.4, 0.56, 0, 0.03, 0.06, 0.1));
    g.add(malha(r.caixa, r.cor('#ffffff'), -0.44, 0.98, 0, 0.03, 0.72, 0.03));  // pau do chupa-chupa
    g.add(malha(r.esfera, cobertura, -0.44, 1.42, 0, 0.18, 0.18, 0.07), malha(r.gelatina, r.cor('#ffffff'), -0.44, 1.42, 0, 0.09, 0.09, 0.17));
    const c = condutor(escolher(r.vivas), escolher(r.vivas));
    c.position.set(-0.12, 0.64, 0);
    g.add(c);
    g.userData.metade = 0.62;
    return g;
  }

  function mota() {
    const r = recursos();
    const g = new THREE.Group();
    const cor = escolher(r.vivas);
    g.add(roda(-0.42, 0, 0.21, 0.12));
    g.add(roda(0.42, 0, 0.21, 0.12));
    g.add(malha(r.caixa, cor, 0, 0.42, 0, 0.75, 0.22, 0.24));                  // corpo
    g.add(malha(r.caixa, cor, 0.14, 0.6, 0, 0.36, 0.18, 0.28));                // depósito
    g.add(malha(r.caixa, r.m.assento, -0.18, 0.58, 0, 0.36, 0.08, 0.26));      // assento
    g.add(malha(r.caixa, r.m.metal, 0.36, 0.72, 0, 0.05, 0.05, 0.5));          // guiador
    g.add(malha(r.esfera, r.m.farol, 0.46, 0.55, 0, 0.06, 0.06, 0.06));        // farol
    g.add(malha(r.caixa, r.m.traseira, -0.4, 0.55, 0, 0.03, 0.06, 0.1));       // luz traseira
    const c = condutor(escolher(r.vivas), escolher(r.vivas));
    c.position.set(-0.12, 0.62, 0);
    g.add(c);
    g.userData.metade = 0.6;
    return g;
  }

  function bicicleta() {
    const r = recursos();
    const g = new THREE.Group();
    const cor = escolher(r.vivas);
    for (const x of [-0.34, 0.34]) g.add(malha(r.aro, r.m.pneu, x, 0.22, 0)); // rodas (toros)
    const quadro = malha(r.caixa, cor, 0, 0.36, 0, 0.62, 0.04, 0.04);
    quadro.rotation.z = 0.12;
    g.add(quadro);
    g.add(malha(r.caixa, cor, -0.12, 0.44, 0, 0.04, 0.26, 0.04));              // tubo do selim
    g.add(malha(r.caixa, cor, 0.3, 0.46, 0, 0.04, 0.3, 0.04));                 // garfo
    g.add(malha(r.caixa, r.m.metal, 0.3, 0.62, 0, 0.04, 0.04, 0.36));          // guiador
    g.add(malha(r.caixa, r.m.assento, -0.12, 0.58, 0, 0.16, 0.04, 0.1));       // selim
    g.add(malha(r.esfera, r.m.farol, 0.33, 0.55, 0, 0.035, 0.035, 0.035));     // farolim
    const c = condutor(escolher(r.vivas), escolher(r.vivas));
    c.position.set(-0.08, 0.62, 0);
    g.add(c);
    g.userData.metade = 0.45;
    return g;
  }

  /**
   * Comboio: locomotiva + 3 carruagens (~13,6 m). Construído virado para +x
   * e depois centrado, para que userData.metade sirva nas colisões.
   */
  function comboio() {
    const r = recursos();
    const g = new THREE.Group();
    const corpo = new THREE.Group();
    const cor = escolher(r.vivas);
    // Locomotiva (de −1,7 a +2,15 m)
    corpo.add(malha(r.caixa, cor, 0, 0.8, 0, 3.4, 1.1, 1.0));
    corpo.add(malha(r.caixa, cor, -0.8, 1.6, 0, 1.4, 0.55, 0.96));              // cabine
    corpo.add(malha(r.caixa, r.m.vidro, -0.8, 1.62, 0, 1.0, 0.3, 0.98));        // janelas da cabine
    corpo.add(malha(r.caixa, r.m.assento, -0.8, 1.92, 0, 1.6, 0.1, 1.06));      // teto da cabine
    corpo.add(malha(r.caixa, r.m.farol, 0, 0.62, 0, 3.42, 0.1, 1.02));          // risca clara
    corpo.add(malha(r.caixa, r.m.metal, 1.9, 0.55, 0, 0.5, 0.6, 0.9));          // nariz
    corpo.add(malha(r.caixa, r.m.assento, 0.9, 1.5, 0, 0.3, 0.35, 0.3));        // chaminé
    luzes(corpo, 2.16, -1.71, 0.7, 0.3);
    // Carruagens
    for (let k = 0; k < 3; k++) {
      const x = -3.45 - k * 3.25;
      corpo.add(malha(r.caixa, escolher(r.cargas), x, 0.85, 0, 3.0, 1.1, 0.95));
      for (const dx of [-1.05, -0.35, 0.35, 1.05]) corpo.add(malha(r.caixa, r.m.vidro, x + dx, 1.02, 0, 0.5, 0.34, 0.97)); // janelas
      corpo.add(malha(r.caixa, cor, x, 0.45, 0, 3.02, 0.2, 0.97));              // saia
      corpo.add(malha(r.caixa, r.m.assento, x + 1.62, 0.6, 0, 0.3, 0.3, 0.4));  // engate
      corpo.add(malha(r.caixa, cor, x, 1.45, 0, 2.9, 0.12, 0.8));               // faixa no tejadilho
    }
    // Rodas (pequenas, várias)
    for (let x = 1.3; x > -11.2; x -= 1.1) for (const z of [-0.42, 0.42]) corpo.add(roda(x, z, 0.18, 0.1));
    corpo.position.x = 4.65; // centra o comboio (frente em +6,8; cauda em −6,8)
    g.add(corpo);
    g.userData.metade = 6.8;
    return g;
  }

  /* ------------------------------ Que modelos andam em cada tema ------------------------------
   * [nome, quantos em cada volta, como se constrói]. Os de "sempre" andam em todos os temas. */
  const MODELOS = {
    carro: {
      sempre: [['carro', 3, carro], ['carocha', 3, carocha], ['jipe', 2, () => jipe(false)], ['taxi', 2, taxi], ['policia', 1, policia]],
      primavera: [['carrinha', 3, () => carrinha('flores')]],
      outono: [['carrinha', 4, () => carrinha('aboboras')]],
      inverno: [['jipe', 3, () => jipe(true)]],
      fogo: [['buggy', 4, buggy], ['carrinha', 2, () => carrinha('melancias')]],
      doces: [['queque', 5, queque], ['rebucado', 5, rebucado], ['carrinha', 2, () => carrinha('doces')]],
    },
    camiao: {
      sempre: [['camiao', 3, camiao], ['autocarro', 2, () => autocarro(false)], ['betoneira', 1, betoneira], ['cisterna', 2, cisterna], ['bombeiros', 1, bombeiros]],
      primavera: [['autocarro', 2, () => autocarro(true)]],
      outono: [['trator', 5, trator]],
      inverno: [['limpaneves', 4, limpaneves]],
      fogo: [['gelados', 5, gelados]],
      doces: [['bolo', 6, bolo], ['gelados', 2, gelados]],
    },
    mota: {
      sempre: [['mota', 3, mota], ['scooter', 2, () => scooter(false)]],
      inverno: [['motaneve', 5, motaneve]],
      fogo: [['scooter', 3, () => scooter(true)]],
      doces: [['motadonut', 5, motadonut]],
    },
    bicicleta: { sempre: [['bicicleta', 1, bicicleta]] },
    comboio: { sempre: [['comboio', 1, comboio]] },
  };

  const VARIANTES = 16;  // de cada tipo em cada tema: os veículos que se repetem na estrada
  const feitas = {};     // 'carro/outono' → { fila: construtores por fazer, lista: variantes prontas }
  let ultima = null;

  function gaveta(tipo, tema) {
    const chave = `${tipo}/${tema}`;
    if (!feitas[chave]) {
      const m = MODELOS[tipo];
      const volta = [...m.sempre, ...(m[tema] || [])].flatMap(([nome, n, criar]) => Array(n).fill([nome, criar]));
      const fila = [];
      while (fila.length < VARIANTES) fila.push(...volta.slice().sort(() => Math.random() - 0.5));
      feitas[chave] = { fila: fila.slice(0, VARIANTES), lista: [] };
    }
    return feitas[chave];
  }

  /** Constrói o próximo modelo da fila, já fundido (fundir.js). */
  function fazer(gav) {
    const [modelo, criar] = gav.fila.pop();
    const g = criar();
    const metade = g.userData.metade;
    const luzesQuePiscam = g.children.filter((m) => m.userData.pisca);
    g.remove(...luzesQuePiscam);
    SOR.fundir(g);
    const malhas = g.children.slice();
    for (const m of malhas) m.geometry.userData.propria = false; // partilhada: não se apaga com a faixa
    for (const m of luzesQuePiscam) { m.updateMatrix(); malhas.push(new THREE.Mesh(m.geometry.clone().applyMatrix4(m.matrix), m.material)); }
    const base = { modelo, metade, malhas };
    gav.lista.push(base);
    return base;
  }

  return {
    tipos: Object.keys(MODELOS),
    MODELOS,

    /**
     * Cria um veículo do tipo indicado (virado para +x). Cada tipo tem algumas variantes por
     * tema, já fundidas; os veículos partilham essas geometrias, por isso criar e apagar
     * trânsito não gasta memória.
     */
    criar(tipo, tema = 'sempre') {
      if (!MODELOS[tipo]) tipo = 'carro';
      const gav = gaveta(tipo, tema);
      let base;
      if (gav.fila.length) base = fazer(gav);
      else do base = escolher(gav.lista); while (base === ultima); // nunca dois iguais seguidos
      ultima = base;
      const v = new THREE.Group();
      v.userData.metade = base.metade;
      v.userData.modelo = base.modelo;
      for (const m of base.malhas) {
        const copia = new THREE.Mesh(m.geometry, m.material);
        copia.castShadow = m.castShadow;
        copia.receiveShadow = m.receiveShadow;
        v.add(copia);
      }
      // Sombra simples por baixo (só quando não há sombras reais), um pouco
      // deslocada para o lado oposto à luz principal da cena
      if (!SOR.sombrasReais) {
        const r = recursos();
        const largura = tipo === 'carro' || tipo === 'camiao' ? 1.0 : 0.45;
        const s = malha(r.plano, r.sombra, -0.08, 0.025, -0.08, base.metade * 2 + 0.15, largura, 1);
        s.rotation.x = -Math.PI / 2;
        v.add(s);
      }
      return v;
    },

    /** O carro dos bombeiros sozinho, para um cenário (só ele, com as suas geometrias). */
    carroDosBombeiros() { const g = bombeiros(); SOR.fundir(g); return g; },

    /** Adianta trabalho: constrói UM modelo que ainda falte a este tema (devolve false se já estão todos). */
    preparar(tema) {
      for (const tipo of ['carro', 'camiao', 'mota']) {
        const gav = gaveta(tipo, tema);
        if (gav.fila.length) { fazer(gav); return true; }
      }
      return false;
    },

    /** Pirilampos: o azul e o vermelho alternam; o laranja pisca mais devagar. */
    animar(tempo) {
      const p = recursos().pirilampo, aceso = Math.floor(tempo / 170) % 2;
      p.azul.color.set(aceso ? '#5ab4ff' : '#1d3f8a');
      p.vermelho.color.set(aceso ? '#7a1420' : '#ff5a5a');
      p.laranja.color.set(Math.floor(tempo / 330) % 2 ? '#ffb52e' : '#8a4a10');
    },
  };
})();
