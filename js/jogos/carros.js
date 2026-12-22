/*
 * carros.js — Os carros do mapa que o jogador pode escolher.
 *
 * Mudam no aspeto e na condução. "conducao" são multiplicadores dos valores de
 * SOR.config.MUNDO (1 = normal): vel = velocidade máxima, acel = arranque e travagem,
 * viragem = rapidez a rodar, relva = velocidade fora da estrada. "barras" (1 a 5) é o que
 * o menu mostra.
 *
 *   SOR.carros.LISTA / .atual / .escolher('kart')   (guarda no browser; emite 'sor-carro')
 *   SOR.carros.criar(carro, personagem) → grupo three.js virado para +x, com userData:
 *       corpo (salta e inclina-se), rodas [{ gira, raio, x, z }], tubo (onde sai o fumo), conducao
 */
SOR.carros = (function () {
  const THREE = AFRAME.THREE;
  const CHAVE = 'segueoritmo2-carro';

  const pincel = SOR.pincel; // p('caixa', cor, [x,y,z], [sx,sy,sz], { rot, luz })
  const dosLados = (f) => { f(-1); f(1); };
  const VIDRO = '#bde0fe', ESCURO = '#2b2d42', METAL = '#aeb6c4';

  function luzes(p, { frente = 0.86, tras = -0.86, y = 0.45, z = 0.3 }) {
    dosLados((l) => {
      p('caixa', '#fff6c2', [frente, y, l * z], [0.05, 0.13, 0.2], { luz: true });
      p('caixa', '#ff3030', [tras, y + 0.03, l * z], [0.05, 0.1, 0.18], { luz: true });
    });
  }
  const tubo = (p, x, y, z) => p('cilindro', '#6c757d', [x, y, z], [0.06, 0.22, 0.06], { rot: [0, 0, Math.PI / 2] });
  const volante = (p, x, y) => p('aro', ESCURO, [x, y, 0], 0.13, { rot: [0, Math.PI / 2 - 0.35, 0] });

  /* ---------------- Os carros ---------------- */
  const quatro = (x, z, raio, larg = 0.18) => [[x, z], [x, -z], [-x, z], [-x, -z]].map(([a, b]) => ({ x: a, z: b, raio, larg }));
  const LISTA = [
    {
      id: 'cabrio', nome: 'Descapotável', frase: 'Equilibrado em tudo', cor: '#ff5a5f',
      conducao: { vel: 1, acel: 1, viragem: 1, relva: 0.85 }, barras: { vel: 3, acel: 3, viragem: 3, relva: 3 },
      rodas: quatro(0.55, 0.5, 0.22), condutor: [-0.25, 0.82], tubo: [-0.98, 0.28, -0.3],
      desenhar(p) {
        p('caixa', '#ff5a5f', [0, 0.42, 0], [1.7, 0.42, 0.95]);
        p('caixa', '#ffffff', [0, 0.64, 0], [1.72, 0.04, 0.25]);
        p('caixa', '#b8343a', [0, 0.25, 0], [1.74, 0.1, 0.97]);
        p('caixa', VIDRO, [0.25, 0.78, 0], [0.08, 0.3, 0.85], { rot: [0, 0, 0.25] });
        p('caixa', ESCURO, [-0.55, 0.74, 0], [0.12, 0.28, 0.75]);
        dosLados((l) => p('esfera', METAL, [0.22, 0.72, l * 0.54], [0.07, 0.06, 0.09]));
        p('caixa', METAL, [0.88, 0.28, 0], [0.06, 0.1, 0.9]);
        luzes(p, {}); volante(p, 0.08, 0.82); tubo(p, -0.9, 0.28, -0.3);
      },
    },
    {
      id: 'desportivo', nome: 'Relâmpago', frase: 'O mais rápido na estrada, péssimo na relva', cor: '#ffd23f',
      conducao: { vel: 1.3, acel: 1.35, viragem: 0.9, relva: 0.6 }, barras: { vel: 5, acel: 4, viragem: 2, relva: 1 },
      rodas: quatro(0.6, 0.48, 0.21, 0.22), condutor: [-0.22, 0.62], tubo: [-1.02, 0.24, -0.25],
      desenhar(p) {
        p('caixa', '#ffd23f', [-0.2, 0.36, 0], [1.4, 0.3, 0.98]);
        p('cunha', '#ffd23f', [0.7, 0.34, 0], [0.5, 0.3, 0.98]);
        p('caixa', ESCURO, [0, 0.2, 0], [1.9, 0.08, 1.02]);
        for (const z of [-0.14, 0.14]) p('caixa', ESCURO, [-0.55, 0.52, z], [0.7, 0.02, 0.12]);
        p('caixa', VIDRO, [0.18, 0.58, 0], [0.06, 0.2, 0.8], { rot: [0, 0, 0.7] });
        dosLados((l) => {
          p('caixa', ESCURO, [-0.82, 0.66, l * 0.32], [0.08, 0.3, 0.06]);       // apoios do aileron
          p('caixa', '#e0a800', [-0.35, 0.38, l * 0.5], [0.4, 0.14, 0.04]);     // entradas de ar
        });
        p('caixa', '#ff5a5f', [-0.86, 0.82, 0], [0.3, 0.05, 1.06], { rot: [0, 0, 0.14] });
        luzes(p, { frente: 0.93, tras: -0.91, y: 0.33, z: 0.34 }); volante(p, 0.08, 0.62);
        tubo(p, -0.93, 0.24, -0.25); tubo(p, -0.93, 0.24, 0.25);
      },
    },
    {
      id: 'jipe', nome: 'Trepa-Tudo', frase: 'Na relva anda como na estrada', cor: '#6fbf5a',
      conducao: { vel: 0.95, acel: 1.05, viragem: 1.05, relva: 1 }, barras: { vel: 3, acel: 3, viragem: 3, relva: 4 },
      rodas: quatro(0.55, 0.5, 0.3, 0.24), condutor: [-0.2, 0.98], tubo: [-0.95, 0.4, -0.3],
      desenhar(p) {
        const verde = '#5da84a';
        p('caixa', verde, [0, 0.6, 0], [1.6, 0.4, 0.9]);
        p('caixa', '#457f37', [0, 0.41, 0], [1.66, 0.08, 1.0]);
        p('caixa', '#3b6e2f', [0.55, 0.82, 0], [0.42, 0.05, 0.5]);
        p('caixa', VIDRO, [0.28, 0.98, 0], [0.06, 0.36, 0.82]);
        dosLados((l) => { // arcos de proteção
          p('caixa', ESCURO, [-0.62, 1.12, l * 0.4], [0.07, 0.66, 0.07]);
          p('caixa', ESCURO, [0.28, 1.0, l * 0.43], [0.07, 0.42, 0.05]);
          p('caixa', verde, [0.55, 0.62, l * 0.52], [0.56, 0.08, 0.16]);
          p('esfera', '#fff6c2', [-0.6, 1.52, l * 0.22], [0.07, 0.09, 0.09], { luz: true });
        });
        p('caixa', ESCURO, [-0.62, 1.44, 0], [0.07, 0.07, 0.87]);
        p('cilindro', '#22242e', [-0.88, 0.72, 0.05], [0.26, 0.16, 0.26], { rot: [0, 0, Math.PI / 2] }); // pneu de reserva
        p('cilindro', METAL, [-0.97, 0.72, 0.05], [0.12, 0.04, 0.12], { rot: [0, 0, Math.PI / 2] });
        for (let i = -2; i <= 2; i++) p('caixa', '#2f5a26', [0.81, 0.62, i * 0.07], [0.03, 0.2, 0.03]);
        luzes(p, { frente: 0.82, tras: -0.81, y: 0.62, z: 0.33 }); volante(p, 0.12, 0.98); tubo(p, -0.88, 0.4, -0.3);
      },
    },
    {
      id: 'gelados', nome: 'Carrinha dos Gelados', frase: 'Sem pressa e cheia de sabor', cor: '#ff8fc8',
      conducao: { vel: 0.8, acel: 0.7, viragem: 0.85, relva: 0.75 }, barras: { vel: 2, acel: 1, viragem: 2, relva: 2 },
      rodas: quatro(0.58, 0.48, 0.22), condutor: [0.34, 0.86], tubo: [-1.02, 0.26, -0.3],
      desenhar(p) {
        p('caixa', '#fff6ee', [-0.36, 0.86, 0], [1.1, 1.0, 0.98]);
        p('caixa', '#fff6ee', [0.52, 0.5, 0], [0.72, 0.34, 0.96]);
        p('caixa', '#ff8fc8', [0, 0.31, 0], [1.78, 0.14, 1.0]);
        p('caixa', VIDRO, [0.72, 0.84, 0], [0.06, 0.34, 0.84], { rot: [0, 0, 0.25] });
        for (const l of [-1, 1]) { // janela de venda com toldo às riscas
          p('caixa', ESCURO, [-0.36, 0.95, l * 0.49], [0.72, 0.36, 0.03]);
          for (let i = 0; i < 5; i++) p('caixa', i % 2 ? '#ffffff' : '#ff5a8f', [-0.68 + i * 0.16, 1.18, l * 0.6], [0.16, 0.04, 0.3], { rot: [l * 0.45, 0, 0] });
          p('caixa', '#ffd23f', [-0.36, 0.74, l * 0.54], [0.8, 0.05, 0.12]);
        }
        p('cone', '#e8a857', [-0.36, 1.58, 0], [0.22, 0.5, 0.22], { rot: [Math.PI, 0, 0] }); // gelado gigante
        p('esfera', '#ffb3d1', [-0.36, 1.92, 0], 0.27);
        p('esfera', '#9be3c4', [-0.36, 2.2, 0], 0.22);
        p('esfera', '#ff3b5c', [-0.36, 2.44, 0], 0.08);
        luzes(p, { frente: 0.88, tras: -0.91, y: 0.46, z: 0.33 }); volante(p, 0.6, 0.84); tubo(p, -0.94, 0.26, -0.3);
      },
    },
    {
      id: 'kart', nome: 'Kart', frase: 'Arranca e vira num instante', cor: '#4cc9f0',
      conducao: { vel: 1.1, acel: 1.6, viragem: 1.4, relva: 0.65 }, barras: { vel: 4, acel: 5, viragem: 5, relva: 1 },
      rodas: quatro(0.5, 0.48, 0.18, 0.24), condutor: [-0.24, 0.5], tubo: [-0.86, 0.38, -0.2],
      desenhar(p) {
        p('caixa', ESCURO, [0, 0.18, 0], [1.35, 0.08, 0.66]);
        p('cunha', '#4cc9f0', [0.52, 0.33, 0], [0.62, 0.26, 0.5]);
        p('caixa', '#ffffff', [0.78, 0.2, 0], [0.12, 0.12, 0.98]);
        dosLados((l) => {
          p('caixa', '#4cc9f0', [-0.02, 0.27, l * 0.42], [0.6, 0.2, 0.2]);
          p('caixa', '#ffd23f', [-0.02, 0.38, l * 0.42], [0.6, 0.03, 0.08]);
          p('caixa', '#fff6c2', [0.8, 0.31, l * 0.2], [0.05, 0.08, 0.12], { luz: true });
        });
        p('caixa', '#1f8fb8', [-0.48, 0.5, 0], [0.12, 0.5, 0.52], { rot: [0, 0, 0.15] });
        p('caixa', METAL, [-0.64, 0.32, 0.12], [0.24, 0.24, 0.3]);
        p('caixa', '#ff5a5f', [-0.66, 0.2, 0], [0.1, 0.1, 0.98]);
        volante(p, 0.16, 0.54); tubo(p, -0.78, 0.38, -0.2);
      },
    },
    {
      id: 'trator', nome: 'Trator', frase: 'Lento, mas a relva é a sua casa', cor: '#ff9f1c',
      conducao: { vel: 0.72, acel: 0.9, viragem: 1.15, relva: 1.3 }, barras: { vel: 1, acel: 2, viragem: 4, relva: 5 },
      rodas: [{ x: 0.62, z: 0.42, raio: 0.24, larg: 0.18 }, { x: 0.62, z: -0.42, raio: 0.24, larg: 0.18 },
        { x: -0.42, z: 0.52, raio: 0.46, larg: 0.28 }, { x: -0.42, z: -0.52, raio: 0.46, larg: 0.28 }],
      condutor: [-0.38, 1.04], tubo: [0.5, 1.4, 0.0],
      desenhar(p) {
        const laranja = '#ff8a1f';
        p('caixa', laranja, [0.38, 0.66, 0], [0.95, 0.42, 0.5]);
        p('caixa', '#d96a0c', [0.38, 0.89, 0], [0.97, 0.05, 0.52]);
        p('caixa', ESCURO, [0.1, 0.42, 0], [1.35, 0.14, 0.4]);
        p('caixa', laranja, [-0.38, 0.72, 0], [0.62, 0.3, 0.56]);
        p('caixa', ESCURO, [-0.66, 1.0, 0], [0.1, 0.4, 0.5]);
        dosLados((l) => {
          p('caixa', laranja, [-0.42, 1.0, l * 0.5], [0.7, 0.07, 0.32]);       // guarda-lamas
          p('caixa', laranja, [-0.05, 0.9, l * 0.5], [0.07, 0.24, 0.32]);
          for (let i = 0; i < 3; i++) p('caixa', '#a84f06', [0.24 + i * 0.16, 0.68, l * 0.255], [0.08, 0.22, 0.02]);
        });
        for (let i = 0; i < 3; i++) p('caixa', ESCURO, [0.865, 0.56 + i * 0.1, 0], [0.02, 0.04, 0.4]);
        luzes(p, { frente: 0.87, tras: -0.71, y: 0.8, z: 0.2 });
        p('cilindro', '#495057', [0.5, 1.12, 0], [0.05, 0.5, 0.05]);           // chaminé
        volante(p, 0.0, 1.06);
      },
    },
  ];
  const porId = (id) => LISTA.find((c) => c.id === id);

  /* ---------------- Construção ---------------- */
  function roda({ raio, larg }) {
    const g = new THREE.Group();     // rotation.x deita-a; "gira" roda no eixo
    const gira = new THREE.Group();
    const p = pincel(gira);
    p('cilindro', '#22242e', [0, 0, 0], [raio, larg, raio]);
    p('cilindro', METAL, [0, 0, 0], [raio * 0.58, larg + 0.02, raio * 0.58]);
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) p('caixa', '#5b6270', [0, 0, 0], [raio * 1.1, larg + 0.04, raio * 0.16], { rot: [0, a, 0] });
    SOR.fundir(gira, { volume: false });
    g.rotation.x = Math.PI / 2;
    g.add(gira);
    g.position.y = raio;
    return { g, gira };
  }

  /** O condutor: a cabeça da personagem (com os acessórios que usa), o tronco e as mãos no volante. */
  function condutor(personagem, [x, y], usa) {
    const g = new THREE.Group();
    const p = pincel(g), c = personagem.cores;
    p('esfera', c.camisola, [0, 0, 0], [0.17, 0.25, 0.23]);
    dosLados((l) => {
      p('cilindro', c.manga, [0.14, 0.04, l * 0.2], [0.05, 0.3, 0.05], { rot: [0, l * 0.35, -1.35] });
      p('esfera', c.mao, [0.29, 0.06, l * 0.14], 0.07);
    });
    SOR.fundir(g, { volume: false });
    const cabeca = SOR.personagens.cabeca(personagem, 0.27, usa);
    cabeca.rotation.y = Math.PI / 2; // as cabeças estão viradas para +z; o carro, para +x
    cabeca.position.y = 0.44;
    g.add(cabeca);
    g.position.set(x, y, 0);
    return g;
  }

  function criar(carro, personagem, usa) {
    const g = new THREE.Group();
    const corpo = new THREE.Group();
    carro.desenhar(pincel(corpo));
    SOR.fundir(corpo, { volume: false });
    const quem = condutor(personagem, carro.condutor, usa);
    corpo.add(quem);
    g.add(corpo);
    const rodas = carro.rodas.map((r) => {
      const { g: rg, gira } = roda(r);
      rg.position.x = r.x; rg.position.z = r.z;
      g.add(rg);
      return { gira, raio: r.raio, x: r.x, z: r.z };
    });
    g.userData = { corpo, condutor: quem, rodas, tubo: carro.tubo, conducao: carro.conducao, chave: SOR.carros.chave(carro, personagem, usa) };
    return g;
  }

  /* ---------------- Escolha (guardada no browser) ---------------- */
  let atual = LISTA[0];
  try { atual = porId(localStorage.getItem(CHAVE)) || atual; } catch (e) { /* sem localStorage */ }
  function escolher(id) {
    const c = porId(id);
    if (!c) return;
    atual = c;
    try { localStorage.setItem(CHAVE, id); } catch (e) { /* sem localStorage */ }
    document.dispatchEvent(new CustomEvent('sor-carro', { detail: { carro: c } }));
  }

  /** Texto igual para dois carros com o mesmo aspeto (os acessórios das costas não se veem ao volante). */
  const chave = (carro, p, usa) => [carro.id, p.id, usa && usa.chapeu, usa && usa.oculos].join('-');

  return { LISTA, criar, chave, escolher, get atual() { return atual; } };
})();
