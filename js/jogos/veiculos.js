/*
 * veiculos.js — Veículos "brinquedo" feitos com formas simples (three.js):
 * carro, camião, mota e bicicleta (estes dois com condutor de capacete).
 *
 * Todos são construídos virados para +x (sentido do movimento) e com as
 * rodas no chão (y = 0). Quem os usa roda-os 180º para o sentido contrário.
 *
 * SOR.veiculos.criar(tipo) devolve um THREE.Group com
 *   userData.metade = meio comprimento (m), usado nas colisões.
 *
 * No Passo 5 podem ser trocados por modelos glTF sem mexer no jogo.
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

  /* ------------------------------ Modelos ------------------------------ */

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
    if (extra < 0.2) {                                                         // táxi
      g.add(malha(r.caixa, r.m.farol, -0.1, 1.01, 0, 0.14, 0.12, 0.3));
    } else if (extra < 0.4) {                                                  // malas
      g.add(malha(r.caixa, r.m.mala, -0.24, 1.04, 0.08, 0.34, 0.18, 0.4));
      g.add(malha(r.caixa, escolher(r.vivas), 0.1, 1.01, -0.05, 0.24, 0.13, 0.34));
    } else if (extra < 0.55) {                                                 // prancha de surf
      g.add(malha(r.esfera, escolher(r.cargas), -0.05, 1.0, 0, 0.72, 0.04, 0.17));
    }
    g.userData.metade = 0.8;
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

  const FABRICAS = { carro, camiao, mota, bicicleta, comboio };

  const VARIANTES = 24; // por tipo de veículo
  const variantes = {};
  let ultima = null;
  function prepararVariante(fabrica) {
    const g = fabrica();
    const metade = g.userData.metade;
    SOR.fundir(g);
    for (const m of g.children) m.geometry.userData.propria = false; // partilhada: não se apaga com a faixa
    return { metade, malhas: g.children.slice() };
  }

  return {
    tipos: Object.keys(FABRICAS),
    /**
     * Cria um veículo do tipo indicado (virado para +x). Cada tipo tem algumas
     * variantes já fundidas (fundir.js); os veículos partilham essas geometrias, por
     * isso criar e apagar trânsito não gasta memória.
     */
    criar(tipo) {
      const fabrica = FABRICAS[tipo] || carro;
      const lista = (variantes[tipo] = variantes[tipo] || []);
      let base;
      if (lista.length < VARIANTES) lista.push(base = prepararVariante(fabrica));
      else do base = escolher(lista); while (base === ultima); // nunca dois iguais seguidos
      ultima = base;
      const v = new THREE.Group();
      v.userData.metade = base.metade;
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
  };
})();
