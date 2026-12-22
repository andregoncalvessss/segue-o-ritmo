/*
 * personagens.js — As personagens que o jogador pode escolher (4 pessoas e 4 animais).
 *
 * Todas têm o MESMO esqueleto (avatar-pose.js): assim imitam o jogador da mesma forma e
 * cabem nas poses do Muro Maluco. O que muda é a cabeça, as cores e os adereços do corpo.
 *
 *   SOR.personagens.LISTA             todas, pela ordem do menu
 *   SOR.personagens.atual             a escolhida (guardada no browser)
 *   SOR.personagens.escolher('panda') muda, guarda e emite 'sor-personagem'
 *   SOR.personagens.cabeca(p, R, usa)      grupo three.js com a cabeça (virada para +z), já numa só malha
 *   SOR.personagens.adereco(p, usa)        o que vai preso ao tronco (cauda, cachecol, mochila…)
 *   SOR.personagens.figura(p, pose, usa)   a personagem inteira e parada, numa só malha (pódio do mapa…)
 *
 * usa = { chapeu, oculos, costas }: acessórios da loja (acessorios.js); sem ele, a personagem vai como é.
 */
SOR.personagens = (function () {
  const THREE = AFRAME.THREE;
  const CHAVE = 'segueoritmo2-personagem';
  const PRETO = '#1b1b1b', BRANCO = '#ffffff';

  /* ---------------- Formas base (partilhadas por todas) ---------------- */
  let geos = null;
  function formas() {
    geos = geos || {
      esfera: new THREE.SphereGeometry(1, 22, 16),
      meia: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      caixa: new THREE.BoxGeometry(1, 1, 1),
      cone: new THREE.ConeGeometry(1, 1, 16),
      saia: new THREE.CylinderGeometry(0.6, 1, 1, 20),
      cilindro: new THREE.CylinderGeometry(1, 1, 1, 20),
      pala: new THREE.CylinderGeometry(1, 1, 1, 24, 1, false, -Math.PI / 2, Math.PI),
      aro: new THREE.TorusGeometry(1, 0.13, 8, 22),
      arco: new THREE.TorusGeometry(1, 0.16, 8, 20, Math.PI),
    };
    return geos;
  }

  /** Devolve uma função que põe uma forma no grupo: p('esfera', cor, [x,y,z], [sx,sy,sz], [rx,ry,rz]). */
  function pincel(grupo) {
    return (forma, cor, pos, tam = 1, rot) => {
      const m = new THREE.Mesh(formas()[forma], new THREE.MeshToonMaterial({ color: new THREE.Color(cor) }));
      m.position.set(...pos);
      if (typeof tam === 'number') m.scale.setScalar(tam); else m.scale.set(...tam);
      if (rot) m.rotation.set(...rot);
      grupo.add(m);
      return m;
    };
  }
  const dosLados = (f) => { f(-1); f(1); };

  /* ---------------- Partes da cara (medidas em raios da cabeça) ---------------- */
  const OLHOS = { x: 0.36, y: 0.08, z: 0.86, r: 0.2 };
  function olhos(p, { x, y, z, r } = OLHOS) {
    dosLados((l) => {
      p('esfera', BRANCO, [l * x, y, z], r);
      p('esfera', PRETO, [l * x, y, z + r * 0.8], r * 0.56);
      p('esfera', BRANCO, [l * x + r * 0.2, y + r * 0.25, z + r * 1.28], r * 0.16); // brilho
    });
  }
  const bochechas = (p, cor = '#ff9aa2') => dosLados((l) => p('esfera', cor, [l * 0.6, -0.22, 0.74], [0.13, 0.08, 0.06]));
  const sorriso = (p, y = -0.25, tam = 0.22, z = 0.93) => p('arco', PRETO, [0, y, z], tam, [0, 0, Math.PI]);
  function cabelo(p, cor) { // tapa a nuca e o topo; a cara fica à frente
    p('esfera', cor, [0, 0.1, -0.16], 1.05);
    p('esfera', cor, [0, 0.8, 0.42], [0.72, 0.28, 0.45]);
  }
  function oculos(p, cor) {
    dosLados((l) => {
      p('aro', cor, [l * 0.37, 0.08, 1.06], 0.29);
      p('caixa', cor, [l * 0.83, 0.1, 0.62], [0.05, 0.06, 0.8], [0, l * -0.25, 0]);
    });
    p('caixa', cor, [0, 0.1, 1.08], [0.16, 0.06, 0.05]);
  }

  /* ---------------- As personagens ----------------
   * cores: roupa e pele de cada parte do corpo
   * corpo: [largura, fundura] do tronco em relação ao normal
   * pose:  animação que faz quando é escolhida (avatar-pose.js)
   * cabeca / adereco: desenham com o pincel (cabeça em raios; adereços em metros, a partir da anca).
   *        cabeca recebe também o que o acessório pede: { chapeu } há algo no topo, { semChapeu } tirar
   *        o chapéu da própria personagem, { semOculos } tirar-lhe os óculos
   * topo / vista: onde assentam os chapéus e os óculos da loja, se não for no sítio do costume */
  const LISTA = [
    {
      id: 'leo', nome: 'Leo', frase: 'Nunca para quieto', pose: 'acenar', cor: '#4cc9f0',
      cores: { camisola: '#ff5a5f', manga: '#ff5a5f', braco: '#ffcf9e', mao: '#ffcf9e', calcas: '#2b59c3', perna: '#ffcf9e', sapato: '#ffd23f' },
      cabeca(p, com) {
        p('esfera', '#ffcf9e', [0, 0, 0]);
        olhos(p); bochechas(p); sorriso(p);
        if (com.semChapeu) { cabelo(p, '#7a4a22'); return; }
        p('meia', '#2ec4b6', [0, 0.12, 0], 1.04);
        p('pala', '#2ec4b6', [0, 0.14, 0.35], [0.75, 0.07, 0.83]);
        p('esfera', '#1f9e93', [0, 1.15, 0], [0.12, 0.07, 0.12]);
      },
    },
    {
      id: 'bia', nome: 'Bia', frase: 'Salta mais alto do que todos', pose: 'vitoria', cor: '#ffd23f',
      cores: { camisola: '#ffd23f', manga: '#ffd23f', braco: '#9a5f3c', mao: '#9a5f3c', calcas: '#8338ec', perna: '#8338ec', sapato: '#ff5a5f' },
      cabeca(p, com) {
        const pele = '#9a5f3c', escuro = '#2d1b16';
        p('esfera', pele, [0, 0, 0]);
        olhos(p); bochechas(p, '#c96f5a'); sorriso(p);
        cabelo(p, escuro);
        if (com.chapeu) { // os totós descem, para o chapéu caber
          dosLados((l) => { p('esfera', escuro, [l * 1.08, -0.42, -0.3], [0.42, 0.5, 0.42]); p('aro', '#ff5a5f', [l * 0.95, -0.02, -0.3], 0.2, [Math.PI / 2, l * 0.4, 0]); });
          return;
        }
        dosLados((l) => {
          p('esfera', escuro, [l * 0.86, 0.86, -0.12], 0.5);
          p('aro', '#ff5a5f', [l * 0.62, 0.62, -0.1], 0.24, [Math.PI / 2, l * 0.78, 0]);
        });
      },
      adereco(p) { p('esfera', '#ff5a5f', [0, 0.32, 0.17], [0.07, 0.07, 0.02]); },
    },
    {
      id: 'avoze', nome: 'Avô Zé', frase: 'Devagar se vai ao longe', pose: 'musculo', cor: '#8fb35a', corpo: [1.12, 1.3],
      cores: { camisola: '#6f8f4e', manga: '#6f8f4e', braco: '#6f8f4e', mao: '#f3c7a0', calcas: '#7a5a3c', perna: '#7a5a3c', sapato: '#4a3426' },
      cabeca(p, com) {
        const pele = '#f3c7a0', branco = '#f1f3f5';
        p('esfera', pele, [0, 0, 0]);
        olhos(p); bochechas(p);
        p('esfera', branco, [0, -0.02, -0.14], [1.04, 0.72, 0.98]); // cabelo só dos lados e atrás
        p('esfera', pele, [0, -0.2, 0.96], 0.15);                    // nariz
        dosLados((l) => {
          p('esfera', branco, [l * 0.2, -0.4, 0.92], [0.26, 0.11, 0.12], [0, 0, l * -0.25]); // bigode
          p('caixa', branco, [l * 0.36, 0.42, 0.9], [0.32, 0.08, 0.1], [0, 0, l * -0.12]);
        });
        if (com.semChapeu) return;
        p('esfera', '#5b4a38', [0, 0.72, 0.02], [1.1, 0.4, 1.12]); // boina
        p('pala', '#4a3b2c', [0, 0.6, 0.52], [0.7, 0.09, 0.72]);
      },
      adereco(p) { // botões do casaco e gola
        for (const y of [0.16, 0.28, 0.4]) p('esfera', '#f1e3c6', [0, y, y < 0.35 ? 0.225 : 0.2], [0.022, 0.022, 0.014]);
        dosLados((l) => p('caixa', '#f1f3f5', [l * 0.05, 0.53, 0.11], [0.1, 0.035, 0.05], [0, 0, l * 0.5]));
      },
    },
    {
      id: 'avorosa', nome: 'Avó Rosa', frase: 'Dança em todas as festas', pose: 'dancar', cor: '#ff8fc8', corpo: [1.05, 1.2],
      cores: { camisola: '#ff8fc8', manga: '#ff8fc8', braco: '#ffd9b8', mao: '#ffd9b8', calcas: '#ff8fc8', perna: '#ffd9b8', sapato: '#8338ec' },
      cabeca(p, com) {
        const lilas = '#c9b8e8';
        p('esfera', '#ffd9b8', [0, 0, 0]);
        olhos(p); bochechas(p, '#ff8fa3'); sorriso(p, -0.3, 0.2);
        cabelo(p, lilas);
        if (com.chapeu) p('esfera', lilas, [0, -0.12, -1.2], 0.4); // carrapito na nuca, por baixo do chapéu
        else {
          p('esfera', lilas, [0, 1.22, -0.2], 0.42);
          p('aro', '#ff5a5f', [0, 0.98, -0.15], [0.34, 0.34, 0.5], [Math.PI / 2, 0, 0]);
        }
        if (!com.semOculos) oculos(p, '#d1495b');
        dosLados((l) => p('esfera', '#ffd23f', [l * 1.0, -0.42, 0.05], 0.11));
      },
      adereco(p) {
        p('saia', '#f072b0', [0, -0.05, 0], [0.31, 0.24, 0.27]);
        for (let i = -3; i <= 3; i++) p('esfera', BRANCO, [i * 0.034, 0.47 + Math.abs(i) * 0.012, 0.155 - Math.abs(i) * 0.012], 0.021); // colar
      },
    },
    {
      id: 'gato', nome: 'Mia', frase: 'Cai sempre de pé', pose: 'rodar', cor: '#ff9f45',
      cores: { camisola: '#4cc9f0', manga: '#4cc9f0', braco: '#ff9f45', mao: '#fff1dc', calcas: '#ff9f45', perna: '#ff9f45', sapato: '#fff1dc' },
      topo: { y: 0.74, z: -0.1, tam: 0.62, rx: -0.12, orelhas: true }, vista: { lado: 1.08 }, // chapéus entre as orelhas
      cabeca(p) {
        const pelo = '#ff9f45', risca = '#d9721c', claro = '#fff1dc';
        p('esfera', pelo, [0, 0, 0], [1.06, 0.95, 1]);
        olhos(p);
        dosLados((l) => {
          p('cone', pelo, [l * 0.62, 0.95, -0.02], [0.36, 0.72, 0.26], [0, 0, l * -0.35]);
          p('cone', '#ffb3c6', [l * 0.62, 0.92, 0.13], [0.2, 0.46, 0.16], [0, 0, l * -0.35]);
          p('esfera', claro, [l * 0.17, -0.3, 0.9], [0.24, 0.18, 0.18]);
          for (const a of [-0.16, 0.12]) p('caixa', '#7a4a22', [l * 0.78, -0.26 + a * 0.5, 0.82], [0.62, 0.03, 0.03], [0, l * 0.35, l * a]);
          p('caixa', risca, [l * 0.98, 0.12, 0.05], [0.16, 0.1, 0.5]);
        });
        p('esfera', '#ff5a7a', [0, -0.18, 1.08], [0.1, 0.07, 0.07]);
        for (const x of [-0.26, 0, 0.26]) p('caixa', risca, [x, 0.8, 0.5], [0.1, 0.32, 0.2], [-0.75, 0, 0]);
        p('caixa', risca, [0, 0.86, -0.35], [0.14, 0.2, 0.7], [0.4, 0, 0]);
      },
      adereco(p) { // cauda às riscas
        const cauda = [[0.02, -0.02, -0.2], [0.06, 0.02, -0.3], [0.1, 0.1, -0.37], [0.12, 0.2, -0.4], [0.11, 0.3, -0.4], [0.08, 0.39, -0.37]];
        cauda.forEach((c, i) => p('esfera', i === 5 ? '#fff1dc' : i % 2 ? '#d9721c' : '#ff9f45', c, 0.062));
      },
    },
    {
      id: 'panda', nome: 'Bambu', frase: 'Come, dorme e atravessa estradas', pose: 'dancar', cor: '#7ae582', corpo: [1.14, 1.4],
      cores: { camisola: '#fafafa', manga: '#2b2b33', braco: '#2b2b33', mao: '#2b2b33', calcas: '#fafafa', perna: '#2b2b33', sapato: '#2b2b33' },
      topo: { y: 0.76, z: -0.04, tam: 0.62, rx: -0.08, orelhas: true }, vista: { x: 0.38, z: 0.92, r: 0.16, lado: 1.1 },
      cabeca(p) {
        const preto = '#2b2b33';
        p('esfera', '#fafafa', [0, 0, 0], [1.08, 0.98, 1]);
        dosLados((l) => {
          p('esfera', preto, [l * 0.76, 0.8, -0.08], 0.36);
          p('esfera', preto, [l * 0.4, 0.04, 0.78], [0.29, 0.35, 0.24], [0, 0, l * 0.5]);
        });
        olhos(p, { x: 0.37, y: 0.08, z: 0.92, r: 0.16 });
        p('esfera', '#ffffff', [0, -0.3, 0.88], [0.32, 0.22, 0.2]);
        p('esfera', preto, [0, -0.2, 1.08], [0.12, 0.08, 0.07]);
        sorriso(p, -0.33, 0.13, 1.05);
      },
      adereco(p) {
        p('cilindro', '#3aa64a', [0, 0.52, 0], [0.19, 0.09, 0.17]); // cachecol
        p('caixa', '#2f8f3e', [0.09, 0.38, 0.23], [0.09, 0.24, 0.035], [0.1, 0, 0.1]);
        p('esfera', '#fafafa', [0, 0, -0.22], 0.07);
      },
    },
    {
      id: 'sapo', nome: 'Girino', frase: 'O rei dos nenúfares', pose: 'saltitar', cor: '#6ccf5a', corpo: [1.1, 1.25],
      cores: { camisola: '#6ccf5a', manga: '#6ccf5a', braco: '#6ccf5a', mao: '#a6e86f', calcas: '#ff8c42', perna: '#6ccf5a', sapato: '#a6e86f' },
      olhos: { x: 0.52, y: 0.82, z: 0.62, r: 0.28 },
      topo: { y: 0.78, z: -0.3, tam: 0.7, rx: -0.3 }, vista: { x: 0.52, y: 0.82, z: 0.55, r: 0.28, lado: 0.86 }, // chapéu atrás dos olhos
      cabeca(p) {
        const verde = '#6ccf5a';
        p('esfera', verde, [0, -0.02, 0], [1.16, 0.84, 1.02]);
        dosLados((l) => p('esfera', verde, [l * 0.52, 0.72, 0.3], 0.42));
        olhos(p, { x: 0.52, y: 0.82, z: 0.55, r: 0.28 });
        p('esfera', '#d5f5a8', [0, -0.34, 0.42], [0.86, 0.42, 0.66]);
        p('arco', '#24602a', [0, -0.08, 0.97], [0.5, 0.26, 0.4], [0.12, 0, Math.PI]);
        bochechas(p, '#ff9f8a');
        dosLados((l) => p('esfera', '#24602a', [l * 0.1, 0.16, 1.02], 0.035));
      },
      adereco(p) { p('esfera', '#d5f5a8', [0, 0.26, 0.09], [0.17, 0.23, 0.145]); },
    },
    {
      id: 'pinguim', nome: 'Pipo', frase: 'Adora o nível do gelo', pose: 'bambolear', cor: '#ff5a5f', corpo: [1.16, 1.4],
      cores: { camisola: '#2f4180', manga: '#2f4180', braco: '#2f4180', mao: '#2f4180', calcas: '#2f4180', perna: '#ff9f1c', sapato: '#ff9f1c' },
      topo: { y: 0.44, z: 0, tam: 1 }, vista: { y: 0.1, z: 0.98, r: 0.12 },
      cabeca(p, com) {
        p('esfera', '#2f4180', [0, 0, 0]);
        dosLados((l) => p('esfera', '#ffffff', [l * 0.3, -0.04, 0.5], [0.5, 0.6, 0.52]));
        p('esfera', '#ffffff', [0, -0.42, 0.5], [0.5, 0.4, 0.46]);
        dosLados((l) => {
          p('esfera', PRETO, [l * 0.36, 0.1, 0.98], 0.12);
          p('esfera', BRANCO, [l * 0.36 + 0.04, 0.15, 1.08], 0.04);
        });
        bochechas(p);
        p('cone', '#ff9f1c', [0, -0.14, 1.16], [0.2, 0.42, 0.13], [Math.PI / 2, 0, 0]);
        if (com.semChapeu) return;
        p('meia', '#ff5a5f', [0, 0.2, -0.03], [1.05, 0.95, 1.05]); // gorro
        p('cilindro', '#ffffff', [0, 0.26, -0.03], [1.09, 0.22, 1.09]);
        p('esfera', '#ffffff', [0, 1.2, -0.03], 0.24);
      },
      adereco(p) { p('esfera', '#ffffff', [0, 0.24, 0.1], [0.19, 0.27, 0.165]); },
    },
  ];
  const porId = (id) => LISTA.find((p) => p.id === id);

  /* ---------------- Construção ---------------- */
  /** Junta tudo numa malha. As partes que se mexem (hélice, asas…) ficam à parte. */
  function fundido(desenhar, escala, fixos = [], moveis = []) {
    const g = new THREE.Group(), dentro = new THREE.Group();
    dentro.scale.setScalar(escala);
    if (desenhar) desenhar(pincel(dentro));
    if (fixos.length) dentro.add(...fixos);
    g.add(dentro);
    SOR.fundir(g, { volume: false });
    for (const m of moveis) {
      const fora = new THREE.Group();
      fora.scale.setScalar(escala);
      fora.add(m);
      g.add(fora);
    }
    return g;
  }
  function cabeca(p, R, usa) {
    const com = SOR.acessorios.naCabeca(p, usa);
    return fundido((pin) => p.cabeca(pin, com), R, com.fixos, com.moveis);
  }
  function adereco(p, usa) {
    const costas = SOR.acessorios.nasCostas(p, usa);
    if (!p.adereco && !costas) return null;
    return fundido(p.adereco && ((pin) => p.adereco(pin)), 1, costas ? [costas.fixo] : [], costas ? costas.moveis : []);
  }

  /** Boneco parado, com as medidas do avatar-pose.js. Braços e pernas: [para fora, para cima, para a frente].
   *  A pose é igual dos dois lados; para ser diferente, é uma função do lado (−1 ou 1). */
  function figura(p, pose = {}, usa) {
    const g = new THREE.Group(), pin = pincel(g), c = p.cores, [gordo, fundo] = p.corpo || [1, 1];
    const cima = new THREE.Vector3(0, 1, 0), ANCA = 0.83, OMBRO = 1.33;
    const osso = (cor, a, [x, y, z], l, comprido, r) => { // devolve a ponta, para o osso seguinte
      const d = new THREE.Vector3(l * x, y, z).normalize(), b = a.clone().addScaledVector(d, comprido);
      pin('cilindro', cor, a.clone().lerp(b, 0.5).toArray(), [r, comprido, r]).quaternion.setFromUnitVectors(cima, d);
      return b;
    };
    pin('esfera', c.camisola, [0, 1.105, 0], [0.231 * gordo, 0.31, 0.17 * fundo]);
    pin('esfera', c.calcas, [0, ANCA, 0], [0.195 * gordo, 0.13, 0.16 * fundo]);
    dosLados((l) => {
      const { braco = [0.7, 1, 0], anteBraco = [0.45, 1, 0], perna = [0.12, -1, 0] } = typeof pose === 'function' ? pose(l) : pose;
      const ombro = new THREE.Vector3(l * 0.21, OMBRO, 0), cotovelo = osso(c.manga, ombro, braco, l, 0.28, 0.055);
      const mao = osso(c.braco, cotovelo, anteBraco, l, 0.26, 0.05);
      pin('esfera', c.manga, ombro.toArray(), 0.074); pin('esfera', c.braco, cotovelo.toArray(), 0.055); pin('esfera', c.mao, mao.toArray(), 0.083);
      const anca = new THREE.Vector3(l * 0.13, ANCA, 0), joelho = osso(c.calcas, anca, perna, l, 0.38, 0.07), pe = osso(c.perna, joelho, [perna[0] * 0.6, -1, 0], l, 0.38, 0.06);
      pin('esfera', c.perna, joelho.toArray(), 0.066);
      pin('esfera', c.sapato, [pe.x, pe.y - 0.01, pe.z + 0.05], [0.085, 0.06, 0.14]);
    });
    const topo = cabeca(p, 0.27, usa), costas = adereco(p, usa);
    topo.position.y = OMBRO + 0.37;
    g.add(topo);
    if (costas) { costas.position.y = ANCA; g.add(costas); }
    return SOR.fundir(g, { volume: false });
  }

  /* ---------------- Escolha (guardada no browser) ---------------- */
  let atual = LISTA[0];
  try { atual = porId(localStorage.getItem(CHAVE)) || atual; } catch (e) { /* sem localStorage */ }

  function escolher(id) {
    const p = porId(id);
    if (!p) return;
    atual = p;
    try { localStorage.setItem(CHAVE, id); } catch (e) { /* sem localStorage */ }
    document.dispatchEvent(new CustomEvent('sor-personagem', { detail: { personagem: p } }));
  }

  return { LISTA, OLHOS, cabeca, adereco, figura, escolher, get atual() { return atual; } };
})();
