/*
 * letras.js — As letras 3D do logótipo: gordas, arredondadas e com volume.
 *
 * Não vêm de nenhuma fonte: cada letra é uma lista de cantos [x, y, raio] numa caixa com 100 de
 * altura (y para baixo). O contorno ganha volume (extrusão com arestas redondas) e leva por trás
 * duas capas maiores: a azul-escura é o contorno e a branca o rebordo de autocolante.
 *
 *   const { grupo, letras } = SOR.letras.palavra('RITMO', { cor: ['#fff06b', '#ffb31a'], lado: '#e07a00' });
 *     cor    degradê da frente, de cima para baixo     lado    cor da grossura
 *     junto  espaço entre letras (1 = altura da letra)  arco   quanto a palavra se curva (rad)
 *   Cada letra é um grupo three.js com 1 de altura, centrado na origem.
 */
SOR.letras = (function () {
  const THREE = AFRAME.THREE;
  const AZUL = '#0d1430';
  const FUNDURA = 0.3;

  /* letra: [largura, contorno, buraco, contorno das capas]
   * As capas crescem para fora e fechariam os cortes estreitos da letra (S, E, U…): usam um
   * contorno sem eles, e o corte fica azul-escuro. */
  const FORMAS = {
    S: [80, [[0, 0, 27], [78, 0, 9], [77, 28, 9], [34, 28, 5], [34, 36, 5], [80, 36, 27], [80, 100, 27], [2, 100, 9], [3, 72, 9], [46, 72, 5], [46, 64, 5], [0, 64, 27]], null,
      [[0, 0, 27], [78, 0, 9], [80, 100, 27], [2, 100, 9]]],
    E: [72, [[0, 0, 12], [71, 0, 9], [69, 28, 9], [36, 28, 5], [36, 37, 5], [63, 37, 9], [63, 63, 9], [36, 63, 5], [36, 72, 5], [71, 72, 9], [72, 100, 9], [0, 100, 12]], null,
      [[0, 0, 12], [71, 0, 9], [72, 100, 9], [0, 100, 12]]],
    G: [84, [[0, 0, 32], [81, 0, 10], [78, 29, 9], [36, 29, 8], [36, 71, 8], [50, 71, 4], [50, 65, 4], [43, 65, 7], [43, 43, 7], [84, 43, 9], [84, 100, 26], [0, 100, 32]], null,
      [[0, 0, 32], [81, 0, 10], [84, 100, 26], [0, 100, 32]]],
    U: [82, [[0, 0, 10], [35, 0, 10], [35, 69, 6], [47, 69, 6], [47, 0, 10], [82, 0, 10], [82, 100, 32], [0, 100, 32]], null,
      [[0, 0, 10], [82, 0, 10], [82, 100, 32], [0, 100, 32]]],
    O: [96, [[0, 0, 44], [96, 0, 44], [96, 100, 44], [0, 100, 44]], [[24, 26, 22], [72, 26, 22], [72, 74, 22], [24, 74, 22]]],
    R: [86, [[0, 0, 12], [82, 0, 32], [82, 62, 20], [70, 65, 4], [86, 100, 10], [50, 100, 9], [38, 74, 4], [35, 74, 4], [35, 100, 10], [0, 100, 12]], [[35, 26, 5], [50, 26, 8], [50, 44, 8], [35, 44, 5]],
      [[0, 0, 12], [82, 0, 32], [81, 62, 12], [86, 100, 10], [0, 100, 12]]],
    I: [38, [[0, 0, 11], [38, 0, 11], [38, 100, 11], [0, 100, 11]]],
    A: [96, [[29, 0, 11], [67, 0, 11], [96, 100, 10], [62, 100, 9], [58, 85, 4], [38, 85, 4], [34, 100, 9], [0, 100, 10]], [[48, 30, 4], [55, 60, 4], [41, 60, 4]],
      [[29, 0, 11], [67, 0, 11], [96, 100, 10], [0, 100, 10]]],
    L: [68, [[0, 0, 11], [36, 0, 10], [36, 69, 5], [67, 69, 9], [68, 100, 10], [0, 100, 12]]],
    C: [82, [[0, 0, 32], [80, 0, 10], [77, 29, 9], [36, 29, 8], [36, 71, 8], [78, 71, 9], [81, 100, 10], [0, 100, 32]], null,
      [[0, 0, 32], [80, 0, 10], [81, 100, 10], [0, 100, 32]]],
    T: [84, [[0, 0, 10], [84, 0, 10], [83, 32, 9], [60, 32, 4], [60, 100, 11], [24, 100, 11], [24, 32, 4], [1, 32, 9]]],
    M: [110, [[0, 0, 11], [36, 0, 9], [55, 38, 4], [74, 0, 9], [110, 0, 11], [110, 100, 11], [76, 100, 9], [76, 62, 3], [63, 88, 7], [47, 88, 7], [34, 62, 3], [34, 100, 9], [0, 100, 11]], null,
      [[0, 0, 11], [36, 0, 9], [55, 32, 4], [74, 0, 9], [110, 0, 11], [110, 100, 11], [0, 100, 11]]],
    1: [54, [[0, 12, 7], [22, 0, 8], [54, 0, 10], [54, 100, 11], [18, 100, 11], [18, 42, 4], [0, 42, 8]], null,
      [[0, 10, 7], [22, 0, 8], [54, 0, 10], [54, 100, 11], [18, 100, 11], [18, 52, 9], [0, 44, 8]]],
    3: [80, [[3, 0, 9], [80, 0, 28], [80, 43, 10], [71, 50, 5], [80, 57, 10], [80, 100, 28], [0, 100, 9], [2, 72, 9], [45, 72, 5], [45, 63, 5], [20, 63, 8], [20, 37, 8], [45, 37, 5], [45, 28, 5], [3, 28, 9]], null,
      [[3, 0, 9], [80, 0, 28], [80, 100, 28], [0, 100, 9]]],
    2: [82, [[2, 0, 27], [82, 0, 29], [82, 63, 26], [36, 63, 6], [36, 71, 5], [81, 71, 9], [82, 100, 9], [0, 100, 11], [0, 37, 26], [46, 37, 6], [46, 29, 5], [4, 29, 9]], null,
      [[2, 0, 27], [82, 0, 29], [82, 100, 9], [0, 100, 11]]],
    '×': [80, [[24, 14, 8], [40, 30, 3], [56, 14, 8], [80, 38, 8], [64, 54, 3], [80, 70, 8], [56, 94, 8], [40, 78, 3], [24, 94, 8], [0, 70, 8], [16, 54, 3], [0, 38, 8]]],
  };

  /** Desenha o contorno num THREE.Shape (ou Path), com cada canto arredondado. */
  function desenhar(alvo, largura, cantos) {
    const n = cantos.length, P = cantos.map(([x, y]) => new THREE.Vector2((x - largura / 2) / 100, 0.5 - y / 100));
    cantos.forEach(([, , r], i) => {
      const p = P[i];
      const [a, b] = [P[(i + n - 1) % n], P[(i + 1) % n]].map((v) => {
        const d = v.clone().sub(p), l = d.length();
        return d.multiplyScalar(Math.min(r / 100, l / 2) / l).add(p);
      });
      if (i) alvo.lineTo(a.x, a.y); else alvo.moveTo(a.x, a.y);
      alvo.quadraticCurveTo(p.x, p.y, b.x, b.y);
    });
    alvo.closePath();
    return alvo;
  }

  /** Volume de um contorno. fora = quanto cresce para cada lado (as capas de trás). */
  function volume(forma, fundura, fora) {
    const g = new THREE.ExtrudeGeometry(forma, {
      depth: fundura, curveSegments: 7, bevelEnabled: true, bevelSegments: fora ? 2 : 3,
      bevelThickness: fora ? 0.03 : 0.05, bevelSize: fora ? 0.03 : 0.045, bevelOffset: fora ? fora - 0.03 : -0.045,
    });
    g.translate(0, 0, -fundura / 2);
    g.userData.propria = true;
    return g;
  }

  /** Frente das letras: degradê, um reflexo de borda nítida em cima e pontos em baixo. */
  function pintura([clara, forte]) {
    const T = 256, tela = document.createElement('canvas');
    tela.width = tela.height = T;
    const g = tela.getContext('2d');
    const d = g.createLinearGradient(0, 0, 0, T);
    d.addColorStop(0.1, clara); d.addColorStop(0.85, forte);
    g.fillStyle = d; g.fillRect(0, 0, T, T);
    g.fillStyle = 'rgba(255,255,255,0.38)'; // reflexo
    g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T, T * 0.34);
    g.quadraticCurveTo(T * 0.5, T * 0.54, 0, T * 0.4); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.28)';
    for (let l = 0; l < 8; l++) for (let c = 0; c < 17; c++) {
      const y = T * (0.6 + l * 0.055), r = T * 0.021 * (1 - l / 9);
      g.beginPath(); g.arc((c + (l % 2) / 2) * T * 0.066, y, r, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(tela);
    t.colorSpace = THREE.SRGBColorSpace;
    t.offset.set(0.5, 0.5); // a letra vai de −0,5 a 0,5
    t.anisotropy = 8;
    return t;
  }

  function materiais(cor, lado) {
    const frente = new THREE.MeshBasicMaterial({ map: pintura(cor), fog: false });
    const grossura = new THREE.MeshToonMaterial({ color: lado, fog: false });
    for (const m of [frente, grossura]) m.userData.proprio = true;
    return [frente, grossura];
  }
  /* empurra: afasta a capa da câmara só na profundidade (não muda de sítio nem de tamanho). Assim,
   * numa palavra, as capas brancas ficam todas por trás das azuis, e estas por trás das letras. */
  const capa = (cor, empurra) => new THREE.MeshBasicMaterial({
    color: cor, side: THREE.BackSide, fog: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: empurra,
  });

  /** A forma com volume, contorno e rebordo. mats = [frente, grossura]; cheia = contorno das capas. */
  function montar(forma, mats, { cheia, fundura = FUNDURA, contorno = 0.075, rebordo = 0.15, empurra = 12000 } = {}) {
    const g = new THREE.Group();
    cheia = cheia || new THREE.Shape(forma.getPoints(7)); // (as capas não têm buracos)
    const letra = new THREE.Mesh(volume(forma, fundura, 0), mats);
    const azul = new THREE.Mesh(volume(cheia, fundura, contorno), capa(AZUL, empurra));
    const branca = new THREE.Mesh(volume(cheia, fundura * 1.7, rebordo), capa('#ffffff', empurra * 4));
    branca.position.z = -fundura * 0.35; // começa à frente como as outras, mas acaba mais atrás
    g.add(branca, azul, letra);
    return g;
  }

  /** Só o contorno (THREE.Shape), para letras simples: a de uma placa, o número de um degrau… */
  function forma(c) {
    const [largura, fora, buraco] = FORMAS[c], s = desenhar(new THREE.Shape(), largura, fora);
    if (buraco) s.holes.push(desenhar(new THREE.Path(), largura, buraco));
    return s;
  }

  function letra(c, mats, opcoes) {
    const [largura, , , capas] = FORMAS[c];
    const g = montar(forma(c), mats, { cheia: capas && desenhar(new THREE.Shape(), largura, capas), ...opcoes });
    g.userData.largura = largura / 100;
    return g;
  }

  function palavra(texto, { cor, lado, junto = 0.06, arco = 0, espaco = 0.34, ...opcoes }) {
    const grupo = new THREE.Group(), mats = materiais(cor, lado), letras = [];
    let x = 0;
    for (const c of texto) {
      if (c === ' ') { x += espaco; continue; }
      const g = letra(c, mats, opcoes);
      g.userData.x = x + g.userData.largura / 2;
      x += g.userData.largura + junto;
      letras.push(g);
      grupo.add(g);
    }
    const largura = x - junto;
    for (const g of letras) { // centra a palavra e curva-a
      const k = g.userData.x / largura - 0.5, a = -k * arco;
      g.position.set(g.userData.x - largura / 2, arco ? ((Math.cos(a) - 1) * largura) / arco : 0, 0);
      g.rotation.z = a;
      g.userData.sitio = g.position.clone();
      g.userData.giro = a;
    }
    return { grupo, letras, largura };
  }

  return { palavra, letra, forma, montar, materiais, desenhar };
})();
