/*
 * acessorios.js — Chapéus, óculos e coisas para as costas que se compram na loja da Garagem (loja.js).
 *
 * Servem a todas as personagens: o chapéu assenta onde cada uma diz (topo, em personagens.js), os
 * óculos ficam nos olhos dela (vista) e o que vai às costas ajusta-se ao corpo. Quem já usa boné,
 * boina ou gorro tira-o para pôr um chapéu.
 *
 *   SOR.acessorios.TIPOS             as três prateleiras da loja
 *   SOR.acessorios.LISTA             [{ id, tipo, nome, frase, preco, cor }]
 *   SOR.acessorios.usados            { chapeu, oculos, costas }: ids do que o boneco mostra (ou null)
 *   SOR.acessorios.tem(id)           já é do jogador?
 *   SOR.acessorios.comprar(id)       paga com a carteira e veste; false = as moedas não chegam
 *   SOR.acessorios.vestir(id)        veste o que já é do jogador; se já o tinha posto, tira
 *   SOR.acessorios.provar(id)        mostra no boneco sem comprar; provar(null) = volta ao que tinha
 *   SOR.acessorios.naCabeca(p, usa)  .nasCostas(p, usa)   as malhas (é o personagens.js que as pede)
 *   SOR.acessorios.modelo(id)        só o objeto, para o ícone da loja (retratos.js)
 *
 * Avisa com 'sor-acessorios' quando o boneco muda de aspeto. As partes que se mexem (hélice, asas,
 * capa…) têm userData.mover(parte, segundos, agito), que o avatar-pose.js chama: agito = 0 parado,
 * 1 a saltar. Guardado só neste browser (localStorage).
 */
SOR.acessorios = (function () {
  const THREE = AFRAME.THREE;
  const { PI, sin, cos, sqrt, max } = Math;
  const CHAVE = 'segueoritmo2-acessorios';
  const CIMA = new THREE.Vector3(0, 1, 0), FRENTE = new THREE.Vector3(0, 0, 1);
  const PRETO = '#23263a', BRANCO = '#ffffff', OURO = '#ffd23f', DOURADO = '#f5b91f';
  const DEITADO = [PI / 2, 0, 0]; // um cilindro ou um aro virado para a frente ↔ para cima
  const dosLados = (f) => { f(-1); f(1); };
  const aVolta = (n, f) => { for (let i = 0; i < n; i++) f((i / n) * PI * 2, i); };

  /* ---------------- Formas que só os acessórios usam ---------------- */
  let geos = null;
  function formas() {
    if (geos) return geos;
    const grossa = (forma, fundo, borda) => new THREE.ExtrudeGeometry(forma, {
      depth: fundo, bevelEnabled: true, bevelThickness: borda, bevelSize: borda, bevelSegments: 2, curveSegments: 12,
    }).center();
    const estrela = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? 0.52 : 1, a = (i / 10) * PI * 2 + PI / 2;
      return new THREE.Vector2(cos(a) * r, sin(a) * r);
    }));
    const coracao = new THREE.Shape();
    coracao.moveTo(0, -0.95);
    coracao.bezierCurveTo(-0.35, -0.6, -1.05, -0.15, -1.05, 0.38);
    coracao.bezierCurveTo(-1.05, 0.98, -0.3, 1.1, 0, 0.5);
    coracao.bezierCurveTo(0.3, 1.1, 1.05, 0.98, 1.05, 0.38);
    coracao.bezierCurveTo(1.05, -0.15, 0.35, -0.6, 0, -0.95);
    const quadrado = new THREE.Shape(), m = 0.4, r = 0.16; // caixa de lado 1 com os cantos redondos
    quadrado.moveTo(-m + r, -m); quadrado.lineTo(m - r, -m); quadrado.quadraticCurveTo(m, -m, m, -m + r);
    quadrado.lineTo(m, m - r); quadrado.quadraticCurveTo(m, m, m - r, m); quadrado.lineTo(-m + r, m);
    quadrado.quadraticCurveTo(-m, m, -m, m - r); quadrado.lineTo(-m, -m + r); quadrado.quadraticCurveTo(-m, -m, -m + r, -m);
    // Asas de borboleta: nascem na origem e abrem para +x
    const cima = new THREE.Shape(), baixo = new THREE.Shape();
    cima.moveTo(0, 0); cima.bezierCurveTo(0.1, 0.5, 0.5, 1.05, 0.95, 0.98); cima.bezierCurveTo(1.25, 0.9, 1.05, 0.3, 0.75, 0.08); cima.bezierCurveTo(0.5, -0.06, 0.2, -0.05, 0, 0);
    baixo.moveTo(0, 0); baixo.bezierCurveTo(0.3, 0, 0.75, -0.02, 0.8, -0.35); baixo.bezierCurveTo(0.85, -0.78, 0.5, -0.95, 0.3, -0.78); baixo.bezierCurveTo(0.1, -0.6, 0, -0.3, 0, 0);
    const fina = (forma) => new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -0.025);
    geos = {
      estrela: grossa(estrela, 0.2, 0.08), coracao: grossa(coracao, 0.2, 0.08), almofada: grossa(quadrado, 0.8, 0.1),
      asaCima: fina(cima), asaBaixo: fina(baixo),
      fio: new THREE.TorusGeometry(1, 0.045, 6, 40), vidro: new THREE.SphereGeometry(1, 24, 16),
      arcoFino: new THREE.TorusGeometry(1, 0.09, 8, 28, PI),
      pala: new THREE.CylinderGeometry(1, 1, 1, 24, 1, false, -PI / 2, PI),
      capa: capa(),
    };
    return geos;
  }
  const tronco = (cima, baixo, alto) => new THREE.CylinderGeometry(cima, baixo, alto, 24);

  /** Aba de chapéu: um anel à volta da cabeça, com os lados levantados. */
  function aba(raio, sobe) {
    const g = new THREE.LatheGeometry([[0.86, 0], [1.2, 0], [raio * 0.85, 0], [raio, 0.03], [raio, 0.09], [raio * 0.85, 0.08], [1.2, 0.08], [0.86, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 36);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + sobe * max(0, Math.abs(p.getX(i)) / raio - 0.45) ** 1.6 * 2.6);
    g.computeVertexNormals();
    return g;
  }

  /** Capa: pende dos ombros (y = 0) até aos joelhos, com pregas em baixo; tem direito e avesso. */
  function capa() {
    const C = 14, L = 12, pos = [], idx = [];
    for (const lado of [0, 1]) {
      for (let l = 0; l <= L; l++) {
        for (let c = 0; c <= C; c++) {
          const v = l / L, u = (c / C) * 2 - 1, meia = 0.2 + 0.17 * v ** 0.8;
          pos.push(u * meia, -0.84 * v, 0.07 * u * u * (1 - v * 0.4) - 0.1 * v - 0.03 * v * cos(u * 9.4) + lado * 0.014);
        }
      }
      const base = lado * (C + 1) * (L + 1);
      for (let l = 0; l < L; l++) {
        for (let c = 0; c < C; c++) {
          const a = base + l * (C + 1) + c, b = a + 1, d = a + C + 1, e = d + 1;
          if (lado) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /** Cilindro entre dois pontos. */
  function ligar(p, cor, a, b, r) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length();
    p('cilindro', cor, A.addScaledVector(d, 0.5).toArray(), [r, l, r]).quaternion.setFromUnitVectors(CIMA, d.divideScalar(l));
  }
  /** Tubo dobrado que passa pelos pontos [x, y, z, raio]. */
  function tubo(p, cores, pontos) {
    pontos.forEach((a, i) => {
      const cor = Array.isArray(cores) ? cores[i] : cores, b = pontos[i + 1];
      p('esfera', cor, a.slice(0, 3), a[3]);
      if (b) ligar(p, cor, a, b, (a[3] + b[3]) / 2);
    });
  }

  /* ======================= Chapéus =======================
   * Medidos em raios da cabeça: y = 0 é a testa, onde a cabeça tem raio 1.
   * aberto: true = não tapa a cabeça (quem tem chapéu próprio fica com ele). */
  const CHAPEUS = [
    {
      id: 'festa', nome: 'Chapéu de festa', frase: 'Todos os dias são dia de anos', preco: 30, cor: '#ff8fc8', inclina: 0.14,
      desenhar(p) {
        const N = 5, R = 0.68, ALTO = 1.5, CORES = ['#ff5a8a', '#ffd23f', '#4cc9f0', '#ff5a8a', '#ffd23f'];
        CORES.forEach((c, i) => p(tronco(R * (1 - (i + 1) / N) + 0.02, R * (1 - i / N) + 0.02, ALTO / N), c, [0, 0.42 + ((i + 0.5) / N) * ALTO, 0]));
        aVolta(12, (a) => p('bolinha', BRANCO, [sin(a) * 0.7, 0.42, cos(a) * 0.7], 0.12));
        p('esfera', BRANCO, [0, 1.98, 0], 0.2);
        aVolta(7, (a, i) => p('bolinha', i % 2 ? '#4cc9f0' : '#ff8fc8', [sin(a) * 0.17, 1.98 + cos(i * 2.4) * 0.1, cos(a) * 0.17], 0.09));
      },
    },
    {
      id: 'flores', nome: 'Coroa de flores', frase: 'Cheira a primavera o ano todo', preco: 40, cor: '#7ae582',
      desenhar(p) {
        p('aro', '#3aa64a', [0, 0.12, 0], [1.02, 1.02, 0.7], { rot: DEITADO });
        aVolta(20, (a, i) => p('bolinha', i % 2 ? '#2f8f3e' : '#5cc46a', [sin(a + 0.15) * 1.1, 0.12 + (i % 2 ? 0.11 : -0.1), cos(a + 0.15) * 1.1], [0.13, 0.07, 0.13]));
        const CORES = ['#ff8fc8', BRANCO, '#ffd23f', '#c9a5ff', '#ff6b6b'];
        aVolta(10, (a, i) => {
          const cx = sin(a) * 1.13, cz = cos(a) * 1.13, y = 0.14 + (i % 2) * 0.05;
          aVolta(5, (b) => p('bolinha', CORES[i % 5], [cx + cos(a) * cos(b) * 0.14, y + sin(b) * 0.14, cz - sin(a) * cos(b) * 0.14], 0.115));
          p('bolinha', i % 5 === 2 ? '#ff9f1c' : DOURADO, [sin(a) * 1.21, y, cos(a) * 1.21], 0.085);
        });
      },
    },
    {
      id: 'auscultadores', nome: 'Auscultadores', frase: 'O ritmo entra pelos dois ouvidos', preco: 50, cor: '#8338ec', aberto: true,
      desenhar(p, { lado, tras }) { // com a origem no meio da cabeça
        const x = lado + 0.1;
        p(formas().arcoFino, PRETO, [0, 0, 0], [x + 0.02, 1.16, 1.9], { rot: [tras, 0, 0] });
        p(formas().arcoFino, '#ff8fc8', [0, 0, 0], [x + 0.08, 1.24, 1.1], { rot: [tras, 0, 0] });
        dosLados((l) => {
          p('cilindro', PRETO, [l * x, -0.02, 0], [0.42, 0.2, 0.42], { rot: [0, 0, PI / 2] });
          p('cilindro', '#8338ec', [l * (x + 0.15), -0.02, 0], [0.38, 0.14, 0.38], { rot: [0, 0, PI / 2] });
          p('cilindro', '#ff8fc8', [l * (x + 0.22), -0.02, 0], [0.24, 0.06, 0.24], { rot: [0, 0, PI / 2] });
        });
      },
    },
    {
      id: 'cowboy', nome: 'Chapéu de cowboy', frase: 'Esta rua é pequena para nós dois', preco: 70, cor: '#ffa63d',
      desenhar(p) {
        const couro = '#b06a34', escuro = '#6f3f1d';
        p(aba(1.78, 0.62), couro, [0, 0, 0], [1, 1, 1.12]);
        p(tronco(0.76, 1.0, 0.78), couro, [0, 0.42, 0]);
        dosLados((l) => p('esfera', couro, [l * 0.3, 0.78, 0], [0.45, 0.24, 0.72]));
        p('esfera', couro, [0, 0.8, 0.42], [0.34, 0.18, 0.32]);
        p(tronco(0.97, 1.03, 0.2), escuro, [0, 0.18, 0]);
        p(formas().estrela, OURO, [0, 0.22, 1.05], [0.2, 0.2, 0.2], { rot: [-0.25, 0, 0] });
      },
    },
    {
      id: 'viking', nome: 'Capacete viking', frase: 'Os rios já não metem medo', preco: 80, cor: '#9cc2ff',
      desenhar(p) {
        p('meia', '#c3cedd', [0, 0.02, 0], [1.08, 1.0, 1.08]);
        p('cilindro', DOURADO, [0, 0.08, 0], [1.12, 0.26, 1.12]);
        p(formas().arcoFino, DOURADO, [0, 0.05, 0], [1.07, 0.98, 1.5], { rot: [0, PI / 2, 0] });
        aVolta(10, (a) => p('bolinha', '#fff3cf', [sin(a + 0.31) * 1.12, 0.08, cos(a + 0.31) * 1.12], 0.075));
        dosLados((l) => {
          p('cilindro', DOURADO, [l * 1.08, 0.34, 0], [0.27, 0.16, 0.27], { rot: [0, 0, l * -1.25] });
          tubo(p, ['#fff1cf', '#fff1cf', '#f3dcae', '#e2bf85', '#c99a5b'],
            [[l * 1.1, 0.36, 0, 0.23], [l * 1.42, 0.5, 0, 0.2], [l * 1.62, 0.8, 0, 0.155], [l * 1.66, 1.12, 0, 0.1], [l * 1.58, 1.38, 0, 0.045]]);
        });
      },
    },
    {
      id: 'helice', nome: 'Boné com hélice', frase: 'Quase, quase a levantar voo', preco: 100, cor: '#4cc9f0',
      desenhar(p) {
        const CORES = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#7ae582', '#ff5a5f', '#ffd23f', '#4cc9f0', '#7ae582'];
        aVolta(8, (a, i) => p(new THREE.SphereGeometry(1, 5, 8, a, PI / 4, 0, PI / 2), CORES[i], [0, 0, 0], [1.08, 0.86, 1.08]));
        p('cilindro', '#ff5a5f', [0, 0.02, 0], [1.1, 0.12, 1.1]);
        p(formas().pala, '#ff5a5f', [0, 0.02, 0.4], [0.78, 0.08, 0.98]);
        p('esfera', OURO, [0, 0.88, 0], [0.16, 0.1, 0.16]);
        p('cilindro', '#8d99ae', [0, 1.0, 0], [0.04, 0.28, 0.04]);
      },
      moveis: () => [{
        em: [0, 1.15, 0],
        desenhar(p) {
          p('esfera', OURO, [0, 0, 0], 0.1);
          dosLados((l) => p('esfera', l > 0 ? '#ff5a5f' : '#4cc9f0', [l * 0.42, 0, 0], [0.42, 0.035, 0.15], { rot: [l * 0.35, 0, 0] }));
        },
        mover(o, t, agito) { o.userData.giro = (o.userData.giro || 0) + 0.12 + agito * 0.5; o.rotation.y = o.userData.giro; },
      }],
    },
    {
      id: 'cartola', nome: 'Cartola mágica', frase: 'Alguém ainda está lá dentro', preco: 120, cor: '#c9a5ff',
      desenhar(p) {
        p(aba(1.5, 0.3), PRETO, [0, 0, 0]);
        p(tronco(0.96, 0.9, 0.95), PRETO, [0, 0.5, 0]);
        p(tronco(0.945, 0.92, 0.24), '#ff5a5f', [0, 0.2, 0]);
        // O coelho espreita
        p('esfera', BRANCO, [0, 1.12, 0.08], [0.52, 0.46, 0.48]);
        dosLados((l) => {
          p('esfera', BRANCO, [l * 0.2, 1.78, 0], [0.13, 0.44, 0.1], { rot: [0, 0, l * -0.16] });
          p('esfera', '#ffb3c6', [l * 0.205, 1.78, 0.07], [0.07, 0.33, 0.06], { rot: [0, 0, l * -0.16] });
          p('esfera', PRETO, [l * 0.2, 1.24, 0.5], 0.065);
          p('esfera', BRANCO, [l * 0.44, 0.98, 0.72], [0.14, 0.11, 0.17]); // patas na borda
        });
        p('esfera', '#ff8fa3', [0, 1.12, 0.57], [0.07, 0.05, 0.05]);
      },
    },
    {
      id: 'coroa', nome: 'Coroa real', frase: 'Sua majestade o ritmo', preco: 200, cor: '#ffd23f',
      desenhar(p) {
        p('esfera', '#d7263d', [0, 0.3, 0], [0.86, 0.66, 0.86]);
        p('cilindro', OURO, [0, 0.24, 0], [1.03, 0.34, 1.03]);
        p('aro', BRANCO, [0, 0.06, 0], [1.02, 1.02, 0.9], { rot: DEITADO });
        aVolta(12, (a) => p('bolinha', PRETO, [sin(a) * 1.15, 0.08, cos(a) * 1.15], [0.045, 0.07, 0.045]));
        const JOIAS = ['#ff3d5a', '#4cc9f0', '#7ae582', '#c9a5ff'];
        aVolta(8, (a, i) => {
          p('cone', OURO, [sin(a) * 0.98, 0.66, cos(a) * 0.98], [0.25, 0.56, 0.12], { rot: [0, a, 0] });
          p('esfera', i % 2 ? BRANCO : '#ff3d5a', [sin(a) * 0.98, 0.98, cos(a) * 0.98], 0.1);
          p('esfera', JOIAS[i % 4], [sin(a) * 1.03, 0.3, cos(a) * 1.03], [0.11, 0.11, 0.11]);
        });
        dosLados((l) => p(formas().arcoFino, DOURADO, [0, 0.4, 0], [0.92, 0.7, 1.1], { rot: [0, l * PI / 4, 0] }));
        p('esfera', OURO, [0, 1.16, 0], 0.15);
      },
    },
  ];

  /* ======================= Óculos =======================
   * o = os olhos desta personagem, em raios da cabeça: { x, y, z, r, lado }. lado = até onde vão as
   * hastes. R = raio de uma lente e z = onde ela fica, à frente da pupila. icone = é só para a
   * fotografia da loja: sem hastes nem alças, que só se percebem vestidas. */
  function hastes(p, cor, { o, R, z, icone }) {
    if (!icone) dosLados((l) => ligar(p, cor, [l * (o.x + R * 0.95), o.y + 0.05, z - 0.02], [l * o.lado, o.y + 0.02, z - 1.1], 0.045));
  }
  function brilho(p, { o, R, z }, tam = 1) { // reflexo branco em cada lente
    dosLados((l) => {
      p('caixa', BRANCO, [l * o.x - R * 0.2, o.y + R * 0.18, z + 0.09], [R * 0.6 * tam, R * 0.16 * tam, 0.02], { rot: [0, 0, 0.75] });
      p('caixa', BRANCO, [l * o.x + R * 0.12, o.y - R * 0.05, z + 0.09], [R * 0.34 * tam, R * 0.1 * tam, 0.02], { rot: [0, 0, 0.75] });
    });
  }
  const OCULOS = [
    {
      id: 'sol', nome: 'Óculos de sol', frase: 'Ninguém vê para onde olhas', preco: 30, cor: '#4cc9f0',
      desenhar(p, c) {
        const { o, R, z } = c;
        dosLados((l) => {
          p(formas().almofada, PRETO, [l * o.x, o.y - 0.01, z], [R * 2.7, R * 2.2, 0.16]);
          p(formas().almofada, '#3f4766', [l * o.x, o.y - 0.02, z + 0.03], [R * 2.25, R * 1.75, 0.14]);
        });
        p('caixa', PRETO, [0, o.y + R * 0.62, z], [o.x * 2, 0.1, 0.1]);
        hastes(p, PRETO, c); brilho(p, c);
      },
    },
    {
      id: 'pala', nome: 'Pala de pirata', frase: 'Só preciso de um olho para ganhar', preco: 30, cor: '#ff5a5f',
      desenhar(p, { o, R, z }) {
        p('esfera', PRETO, [-o.x, o.y, z - 0.13], [R * 1.08, R * 1.12, 0.2]);
        p('esfera', '#3f4766', [-o.x - R * 0.25, o.y + R * 0.35, z + 0.02], [R * 0.3, R * 0.2, 0.05]);
        // A fita passa pelo olho tapado e dá a volta à cabeça, na diagonal
        const olho = new THREE.Vector3(-o.x, o.y, o.z), volta = new THREE.Vector3(0.62, 0.78, 0);
        const m = p(formas().fio, PRETO, [0, 0, 0], [1.08, 1.08, 1.6]);
        m.quaternion.setFromUnitVectors(FRENTE, olho.cross(volta).normalize());
      },
    },
    {
      id: 'redondos', nome: 'Óculos redondos', frase: 'Paz, amor e boa música', preco: 40, cor: '#c9a5ff',
      desenhar(p, c) {
        const { o, R, z } = c;
        dosLados((l) => {
          p('cilindro', '#a06bff', [l * o.x, o.y, z], [R * 1.05, 0.05, R * 1.05], { rot: DEITADO });
          p('aro', OURO, [l * o.x, o.y, z + 0.01], [R * 1.05, R * 1.05, R * 0.9]);
        });
        p('arco', OURO, [0, o.y - 0.01, z + 0.02], [0.09, 0.1, 0.09]);
        hastes(p, OURO, c); brilho(p, c, 0.9);
      },
    },
    {
      id: 'tres-d', nome: 'Óculos 3D', frase: 'Agora sim, vê-se tudo em 3D', preco: 50, cor: '#ffffff',
      desenhar(p, c) {
        const { o, R, z } = c;
        dosLados((l) => {
          p(formas().almofada, BRANCO, [l * o.x, o.y, z], [R * 2.85, R * 2.3, 0.14]);
          p(formas().almofada, l < 0 ? '#ff3d4f' : '#22b8f0', [l * o.x, o.y, z + 0.04], [R * 2.1, R * 1.55, 0.14]);
        });
        p('caixa', BRANCO, [0, o.y + R * 0.3, z], [o.x, R * 0.7, 0.1]);
        hastes(p, BRANCO, c); brilho(p, c, 0.8);
      },
    },
    {
      id: 'estrelas', nome: 'Óculos estrela', frase: 'Próxima paragem: o palco', preco: 60, cor: '#ffd23f',
      desenhar(p, c) {
        const { o, R, z } = c;
        dosLados((l) => {
          p(formas().estrela, OURO, [l * (o.x + 0.02), o.y, z], [R * 1.36, R * 1.36, 0.32], { rot: [0, 0, l * -0.12] });
          p(formas().estrela, '#ff5a8a', [l * (o.x + 0.02), o.y, z + 0.04], [R * 0.86, R * 0.86, 0.32], { rot: [0, 0, l * -0.12] });
        });
        p('caixa', OURO, [0, o.y + R * 0.2, z], [0.2, 0.08, 0.08]);
        hastes(p, OURO, c);
      },
    },
    {
      id: 'coracoes', nome: 'Óculos coração', frase: 'Amor à primeira batida', preco: 60, cor: '#ff8fc8',
      desenhar(p, c) {
        const { o, R, z } = c;
        dosLados((l) => {
          p(formas().coracao, '#ff3d6e', [l * (o.x + 0.01), o.y - 0.02, z], [R * 1.18, R * 1.18, 0.32], { rot: [0, 0, l * -0.14] });
          p(formas().coracao, '#ff9cc0', [l * (o.x + 0.01), o.y - 0.02, z + 0.04], [R * 0.8, R * 0.8, 0.32], { rot: [0, 0, l * -0.14] });
        });
        p('caixa', '#ff3d6e', [0, o.y + R * 0.2, z], [0.2, 0.08, 0.08]);
        hastes(p, '#ff3d6e', c); brilho(p, c, 0.7);
      },
    },
    {
      id: 'heroi', nome: 'Máscara de herói', frase: 'A tua identidade está segura', preco: 80, cor: '#ff5a5f',
      desenhar(p, { o, icone }) {
        const meio = o.z - 0.71, fundo = (o.z + o.r * 0.58 - meio) / sqrt(1 - (o.x / 1.05) ** 2); // passa atrás das pupilas
        p('esfera', '#e63946', [0, o.y, meio], [1.05, max(0.34, o.r * 1.7), fundo]);
        dosLados((l) => p('esfera', '#e63946', [l * 0.7, o.y + 0.17, meio + 0.5], [0.32, 0.12, 0.3], { rot: [0, l * 0.5, l * 0.55] }));
        if (icone) { dosLados((l) => p('esfera', PRETO, [l * o.x, o.y, meio + fundo * 0.86], [0.2, 0.15, 0.2])); return; } // buracos dos olhos
        p('esfera', '#b3202e', [0, o.y, meio - 0.86], 0.14);
        dosLados((l) => p('caixa', '#e63946', [l * 0.16, o.y - 0.2, meio - 1.0], [0.18, 0.56, 0.05], { rot: [0.5, 0, l * 0.35] }));
      },
    },
    {
      id: 'mergulho', nome: 'Máscara de mergulho', frase: 'Caíste ao rio? Aproveita a vista', preco: 100, cor: '#22b8f0',
      desenhar(p, { o }, grupo) {
        const L = o.x + o.r * 1.9, A = max(o.r, 0.2) * 2.2, z = o.z + o.r * 0.5;
        p('aro', '#ff9f1c', [0, o.y, z], [L, A, 1.3]);
        p(formas().arcoFino, PRETO, [0, o.y, z - 0.9], [1.08, 1.12, 1.3], { rot: [-PI / 2, 0, 0] }); // elástico, só por trás
        const vidro = new THREE.Mesh(formas().vidro, new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0.38, depthWrite: false }));
        vidro.material.userData.proprio = true;
        vidro.position.set(0, o.y, z - 0.05);
        vidro.scale.set(L * 0.98, A * 0.96, 0.34);
        grupo.add(vidro);
        p('caixa', BRANCO, [-L * 0.45, o.y + A * 0.45, z + 0.24], [0.26, 0.07, 0.02], { rot: [0, -0.4, 0.6] });
        tubo(p, ['#ffd23f', '#ffd23f', '#ffd23f', '#ffd23f', '#ff5a5f', '#ff5a5f'],
          [[0.3, o.y - 0.62, z, 0.09], [0.95, o.y - 0.6, z - 0.35, 0.09], [1.2, o.y - 0.1, z - 0.72, 0.09], [1.2, o.y + 0.85, z - 0.85, 0.09], [1.2, o.y + 0.9, z - 0.85, 0.1], [1.19, o.y + 1.2, z - 0.87, 0.1]]);
      },
    },
  ];

  /* ======================= Costas =======================
   * Em metros, a partir da anca (os ombros estão a 0,5). c.tras = onde acabam as costas (z negativo). */
  const alcas = (p, cor, c) => c.icone || dosLados((l) => p('aro', cor, [l * 0.13, 0.29, c.tras * 0.1], [0.19 - c.tras * 0.2, 0.245, 0.12], { rot: [0, PI / 2, 0] }));
  const COSTAS = [
    {
      id: 'mochila', nome: 'Mochila da escola', frase: 'Com lanche para o caminho', preco: 40, cor: '#4cc9f0',
      desenhar(p, c) {
        const z = c.tras - 0.05, B = formas().almofada;
        p(B, '#2f8fe0', [0, 0.27, z], [0.42, 0.5, 0.24]);
        p(B, '#ff5a5f', [0, 0.41, z - 0.02], [0.43, 0.2, 0.26]);
        p(B, '#ffd23f', [0, 0.15, z - 0.1], [0.32, 0.22, 0.13]);
        p('caixa', '#ffffff', [0, 0.3, z - 0.115], [0.05, 0.07, 0.02]);
        p(formas().estrela, '#ff5a5f', [0, 0.15, z - 0.155], [0.05, 0.05, 0.05]);
        p('arco', '#1f5f9e', [0, 0.47, z], [0.055, 0.06, 0.03]);
        alcas(p, '#1f5f9e', c);
      },
    },
    {
      id: 'baloes', nome: 'Balões', frase: 'Se segurares três, saltas mais alto', preco: 50, cor: '#ff5a5f',
      desenhar(p, c) { p('esfera', OURO, [0, 0.36, c.tras - 0.02], 0.045); alcas(p, OURO, c); },
      moveis: (c) => [{
        em: [0, 0.36, c.tras - 0.03],
        desenhar(p) {
          for (const [cor, x, y, z] of [['#ff5a5f', -0.24, 0.72, -0.16], ['#ffd23f', 0.23, 0.78, -0.18], ['#4cc9f0', 0, 1.0, -0.26]]) {
            ligar(p, BRANCO, [0, 0, 0], [x, y - 0.17, z], 0.006);
            p('esfera', cor, [x, y, z], [0.145, 0.175, 0.145]);
            p('cone', cor, [x, y - 0.18, z], [0.035, 0.05, 0.035]);
            p('esfera', BRANCO, [x - 0.055, y + 0.07, z + 0.1], [0.026, 0.04, 0.02]);
            p('esfera', BRANCO, [x + 0.055, y + 0.07, z - 0.1], [0.026, 0.04, 0.02]);
          }
        },
        mover(o, t, agito) { o.rotation.set(-0.1 + sin(t * 1.3) * 0.05 - agito * 0.3, 0, sin(t * 1.7) * 0.08); },
      }],
    },
    {
      id: 'capa', nome: 'Capa de herói', frase: 'Atravessa estradas num piscar de olhos', preco: 80, cor: '#ff5a5f',
      desenhar(p, c) {
        p('aro', '#c81d30', [0, 0.485, c.tras * 0.12], [0.15, 0.15 - c.tras * 0.12, 0.2], { rot: [PI / 2 - 0.12, 0, 0] });
        dosLados((l) => p('esfera', OURO, [l * 0.1, 0.47, 0.13 - c.tras * 0.1], [0.035, 0.035, 0.02]));
      },
      moveis: (c) => [{
        em: [0, 0.49, c.tras * 0.72],
        desenhar(p) { p(formas().capa, '#e63946', [0, 0, 0]); p(formas().estrela, OURO, [0, -0.3, -0.075], [0.1, 0.1, 0.08], { rot: [0.13, PI, 0] }); },
        mover(o, t, agito) { o.rotation.x = 0.06 + sin(t * 2.1) * 0.035 + agito * 0.75; o.rotation.z = sin(t * 1.4) * 0.03; },
      }],
    },
    {
      id: 'guitarra', nome: 'Guitarra', frase: 'Nunca se sabe quando há concerto', preco: 90, cor: '#ff9f1c',
      desenhar(p, c, grupo) {
        const g = new THREE.Group(), q = SOR.pincel(g), costas = (r, h) => [r, h, r];
        g.position.set(0.05, 0.13, c.tras - 0.06); g.rotation.z = 0.62; g.rotation.x = 0.08;
        for (const [cor, a, h] of [['#8f1d1d', 0.018, 0.07], ['#ff5a2e', 0, 0.085]]) { // rebordo escuro e tampo
          q('cilindro', cor, [0, 0, 0], costas(0.165 + a, h), { rot: DEITADO });
          q('cilindro', cor, [0, 0.19, 0], costas(0.125 + a, h), { rot: DEITADO });
          q('caixa', cor, [0, 0.1, 0], [0.2 + a, 0.16, h]);
        }
        q('cilindro', '#fff3cf', [0.03, 0.05, -0.04], costas(0.09, 0.02), { rot: DEITADO });
        q('cilindro', PRETO, [0, 0.12, -0.045], costas(0.045, 0.02), { rot: DEITADO });
        q('caixa', PRETO, [0, -0.06, -0.047], [0.11, 0.025, 0.02]);
        q('caixa', '#7a4a22', [0, 0.47, -0.03], [0.05, 0.42, 0.04]);
        for (let i = 0; i < 6; i++) q('caixa', '#fff3cf', [0, 0.32 + i * 0.06, -0.052], [0.05, 0.008, 0.006]);
        q(formas().almofada, '#5b3214', [0, 0.72, -0.03], [0.12, 0.17, 0.05]);
        dosLados((l) => { for (const y of [0.68, 0.72, 0.76]) q('bolinha', OURO, [l * 0.062, y, -0.03], 0.016); });
        for (const x of [-0.016, 0, 0.016]) q('caixa', BRANCO, [x, 0.33, -0.058], [0.004, 0.78, 0.004]);
        grupo.add(g);
        if (c.icone) return;
        const m = p('aro', PRETO, [0, 0.27, c.tras * 0.05], [0.26, 0.3, 0.12]); // correia ao peito
        m.rotation.set(0, PI / 2 - 0.25, 0); m.rotateX(0.62);
      },
    },
    {
      id: 'carapaca', nome: 'Carapaça', frase: 'Devagar, mas sempre em casa', preco: 100, cor: '#7ae582',
      desenhar(p, c) {
        const M = [0.27 * c.gordo, 0.33, 0.17], Y = 0.26, Z = c.tras + 0.03;
        p('esfera', '#3f8f45', [0, Y, Z], M);
        p('aro', '#ffe9b0', [0, Y, Z - 0.005], [M[0] * 0.98, M[1] * 0.98, 0.3]);
        const placa = (x, y, tam) => { // assenta na carapaça, virada para fora
          const fora = sqrt(max(0, 1 - x * x - y * y)), n = new THREE.Vector3(x / M[0], y / M[1], -fora / M[2]).normalize();
          p('esfera', '#8bd46e', [x * M[0], Y + y * M[1], Z - fora * M[2]], [tam, tam * 1.1, 0.022]).quaternion.setFromUnitVectors(FRENTE, n);
        };
        placa(0, 0, 0.1);
        aVolta(6, (a) => placa(sin(a) * 0.6, cos(a) * 0.6, 0.076));
        alcas(p, '#8a5a2b', c);
      },
    },
    {
      id: 'anjo', nome: 'Asas de anjo', frase: 'Protegem quando mais é preciso', preco: 120, cor: '#fff3cf',
      desenhar(p, c) { p('esfera', '#ffffff', [0, 0.36, c.tras], [0.09, 0.12, 0.05]); alcas(p, '#e3ecfb', c); },
      moveis: (c) => [-1, 1].map((l) => ({
        em: [l * 0.04, 0.38, c.tras - 0.03],
        desenhar(p) {
          const pena = (cor, a, comprido, largo, x, y, z) => p('esfera', cor, [l * (x + cos(a) * comprido * 0.5), y + sin(a) * comprido * 0.5, z], [comprido * 0.52, largo, 0.022], { rot: [0, 0, l > 0 ? a : PI - a] });
          for (let i = 0; i < 6; i++) pena(BRANCO, 1.0 - i * 0.36, 0.6 - i * 0.055, 0.062, 0.05, -i * 0.018, -i * 0.006);
          for (let i = 0; i < 5; i++) pena('#dbe8ff', 0.95 - i * 0.4, 0.36 - i * 0.035, 0.055, 0.03, -i * 0.018, -0.045);
          for (let i = 0; i < 5; i++) pena('#dbe8ff', 0.95 - i * 0.4, 0.36 - i * 0.035, 0.055, 0.03, -i * 0.018, 0.03);
        },
        mover(o, t, agito) { o.rotation.set(0, l * (0.42 + sin(t * 2.4) * 0.12 + agito * sin(t * 26) * 0.5), l * agito * 0.12); },
      })),
    },
    {
      id: 'borboleta', nome: 'Asas de borboleta', frase: 'Já foste lagarta, agora danças', preco: 140, cor: '#c9a5ff',
      desenhar(p, c) { p('esfera', '#5a2ca0', [0, 0.3, c.tras - 0.01], [0.045, 0.2, 0.04]); alcas(p, '#5a2ca0', c); },
      moveis: (c) => [-1, 1].map((l) => ({
        em: [l * 0.02, 0.33, c.tras - 0.03],
        desenhar(p) {
          const G = formas(), rot = { rot: [0, l > 0 ? 0 : PI, 0] };
          p(G.asaCima, '#5a2ca0', [0, 0, 0], 0.6, rot);
          p(G.asaBaixo, '#5a2ca0', [0, 0, 0], 0.55, rot);
          p(G.asaCima, '#ff8fc8', [l * 0.07, 0.05, 0], [0.45, 0.45, 0.85], rot);
          p(G.asaBaixo, '#ffa63d', [l * 0.06, -0.04, 0], [0.4, 0.4, 0.85], rot);
          for (const [x, y, r, cor] of [[0.45, 0.47, 0.05, OURO], [0.36, 0.33, 0.035, BRANCO], [0.5, 0.33, 0.03, BRANCO], [0.3, -0.27, 0.045, BRANCO]]) p('esfera', cor, [l * x, y, 0], [r, r, 0.032]);
        },
        mover(o, t, agito) { o.rotation.y = l * (0.4 + sin(t * 3.2) * 0.28 + agito * sin(t * 24) * 0.55); },
      })),
    },
    {
      id: 'foguete', nome: 'Mochila-foguete', frase: 'Três, dois, um… salta!', preco: 200, cor: '#ff9f1c',
      desenhar(p, c) {
        const z = c.tras - 0.09;
        p(formas().almofada, '#3b4766', [0, 0.27, z + 0.04], [0.32, 0.36, 0.15]);
        p('esfera', '#7ae582', [0, 0.33, z - 0.03], [0.03, 0.03, 0.02], { luz: true });
        dosLados((l) => {
          const x = l * 0.115;
          p('cilindro', '#eef2f8', [x, 0.28, z], [0.09, 0.34, 0.09]);
          p('cilindro', '#ff5a5f', [x, 0.36, z], [0.094, 0.05, 0.094]);
          p('cilindro', '#ff5a5f', [x, 0.19, z], [0.094, 0.05, 0.094]);
          p('meia', '#ff5a5f', [x, 0.45, z], [0.09, 0.13, 0.09]);
          p('tronco', '#59637d', [x, 0.075, z], [0.085, 0.08, 0.085]);
          p('caixa', '#ff9f1c', [x + l * 0.1, 0.17, z], [0.09, 0.12, 0.025], { rot: [0, 0, l * -0.5] });
        });
        alcas(p, '#59637d', c);
      },
      moveis: (c) => [-1, 1].map((l) => ({
        em: [l * 0.115, 0.045, c.tras - 0.09],
        desenhar(p) {
          p('cone', '#ff7a1a', [0, -0.17, 0], [0.075, 0.34, 0.075], { rot: [PI, 0, 0], luz: true });
          p('cone', '#ffe066', [0, -0.11, 0], [0.05, 0.22, 0.05], { rot: [PI, 0, 0], luz: true });
          p('cone', '#fff7d6', [0, -0.07, 0], [0.028, 0.14, 0.028], { rot: [PI, 0, 0], luz: true });
        },
        mover(o, t, agito) { const f = 0.32 + agito * 1.1; o.scale.set(0.75 + agito * 0.4, f * (0.85 + sin(t * 40 + l) * 0.15), 0.75 + agito * 0.4); },
      })),
    },
  ];

  const TIPOS = [
    { id: 'chapeu', nome: 'CHAPÉUS', cor: '#ff6b5e', lado: '#c43a34', itens: CHAPEUS },
    { id: 'oculos', nome: 'ÓCULOS', cor: '#4cc9f0', lado: '#1f8fb8', itens: OCULOS },
    { id: 'costas', nome: 'COSTAS', cor: '#7ae582', lado: '#3aa64a', itens: COSTAS },
  ];
  const LISTA = [];
  for (const t of TIPOS) for (const item of t.itens) { item.tipo = t.id; LISTA.push(item); }
  const porId = (id) => LISTA.find((a) => a.id === id) || null;

  /* ======================= Montar numa personagem ======================= */
  const TOPO = { y: 0.46, z: -0.06, tam: 1.04, rx: -0.1 };           // onde assenta um chapéu
  const VISTA = { x: 0.36, y: 0.08, z: 0.86, r: 0.2, lado: 1.02 };   // olhos, para os óculos

  /** Desenha um acessório: { fixo, moveis }, com cada parte já no sítio (por(grupo) coloca-a). */
  function montar(item, c, por = () => {}) {
    const fixo = new THREE.Group();
    por(fixo);
    item.desenhar(SOR.pincel(fixo), c, fixo);
    const moveis = (item.moveis ? item.moveis(c) : []).map((m) => {
      const sitio = new THREE.Group(), parte = new THREE.Group();
      por(sitio);
      parte.position.set(...m.em);
      m.desenhar(SOR.pincel(parte));
      SOR.fundir(parte, { volume: false });
      parte.userData.mover = m.mover;
      sitio.add(parte);
      return sitio;
    });
    return { fixo, moveis };
  }

  /** O que esta personagem leva na cabeça e o que tem de tirar para o pôr (medidas em raios da cabeça). */
  function naCabeca(p, usa) {
    const chapeu = usa && porId(usa.chapeu), oculos = usa && porId(usa.oculos);
    const r = { chapeu: !!chapeu, semChapeu: !!chapeu && !chapeu.aberto, semOculos: !!oculos, fixos: [], moveis: [] };
    const juntar = ({ fixo, moveis }) => { r.fixos.push(fixo); r.moveis.push(...moveis); };
    if (chapeu) {
      const t = { ...TOPO, ...p.topo }, lado = { ...VISTA, ...p.vista }.lado;
      juntar(montar(chapeu, { lado, tras: t.orelhas ? -0.36 : 0 }, chapeu.aberto ? undefined : (g) => {
        g.position.set(0, t.y, t.z);
        g.rotation.set(t.rx, 0, chapeu.inclina || 0);
        g.scale.setScalar(t.tam);
      }));
    }
    if (oculos) {
      const o = { ...VISTA, ...p.vista };
      juntar(montar(oculos, { o, R: Math.min(o.x * 0.92, max(o.r, 0.2) * 1.5), z: o.z + o.r * 1.36 + 0.04 }));
    }
    return r;
  }
  /** O que leva às costas (em metros, a partir da anca), ou null. */
  function nasCostas(p, usa, mais = {}) {
    const item = usa && porId(usa.costas), [gordo, fundo] = p.corpo || [1, 1];
    return item ? montar(item, { gordo, fundo, tras: -0.17 * fundo, ...mais }) : null;
  }
  /** Só o acessório, para o fotografar. */
  function modelo(id) {
    const item = porId(id), g = new THREE.Group();
    const c = { o: VISTA, R: 0.3, z: 1.17, lado: 1, gordo: 1, fundo: 1, tras: item.tipo === 'costas' ? -0.17 : 0, icone: true };
    const { fixo, moveis } = montar(item, c);
    g.add(fixo, ...moveis);
    moveis.forEach((m) => { const parte = m.children[0]; parte.userData.mover(parte, 0.4, 0.45); });
    return SOR.fundir(g, { volume: false });
  }

  /* ======================= O que o jogador tem (guardado no browser) ======================= */
  const NADA = { chapeu: null, oculos: null, costas: null };
  let comprados = new Set(), vestidos = { ...NADA }, prova = null;
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE)) || {};
    comprados = new Set((d.comprados || []).filter(porId));
    for (const t of TIPOS) if (comprados.has((d.vestidos || {})[t.id])) vestidos[t.id] = d.vestidos[t.id];
  } catch (e) { /* sem localStorage */ }

  const usados = () => (prova ? { ...vestidos, [prova.tipo]: prova.id } : { ...vestidos });
  function mudou(guardar) {
    if (guardar) { try { localStorage.setItem(CHAVE, JSON.stringify({ comprados: [...comprados], vestidos })); } catch (e) { /* sem localStorage */ } }
    document.dispatchEvent(new CustomEvent('sor-acessorios', { detail: { usa: usados() } }));
  }

  return {
    TIPOS, LISTA, porId, naCabeca, nasCostas, modelo,
    get usados() { return usados(); },
    get vestidos() { return { ...vestidos }; },
    tem: (id) => comprados.has(id),
    comprar(id) {
      const item = porId(id);
      if (!item || comprados.has(id) || !SOR.carteira.gastar(item.preco)) return false;
      comprados.add(id);
      vestidos[item.tipo] = id;
      prova = null;
      mudou(true);
      return true;
    },
    vestir(id) {
      const item = porId(id);
      if (!item || !comprados.has(id)) return;
      vestidos[item.tipo] = vestidos[item.tipo] === id ? null : id;
      prova = null;
      mudou(true);
    },
    provar(id) {
      const nova = porId(id);
      if (nova === prova) return;
      prova = nova;
      mudou(false);
    },
    /** Para recomeçar entre testes: o jogador fica sem nada. */
    apagar() { comprados = new Set(); vestidos = { ...NADA }; prova = null; mudou(true); },
  };
})();
