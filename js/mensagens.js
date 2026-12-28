/*
 * mensagens.js — As mensagens grandes dos jogos ("POW!", "SPLASH!", "NÍVEL 2"…), como
 * autocolantes de banda desenhada. As animações estão em css/mensagens.css.
 *
 * Qualquer jogo mostra uma com o evento
 *   'sor-flash' { texto, tipo, pos, lado }
 *     tipo   o desenho, as cores e o tempo no ecrã (TIPOS, em baixo). O som (audio.js) e a
 *            vibração do telemóvel (main.js) também dependem dele. As quedas da Rua Maluca
 *            usam o nome da animação do boneco ('afogar', 'queimar'…).
 *     pos    { x, y, z } no mundo 3D: a mensagem aparece aí (sem pos, aparece ao centro)
 *     tam    para a fazer maior ou mais pequena do que é costume (1 = normal)
 *     lado   -1 ou 1: afasta-se para esse lado, para se ver a queda (sem lado, fica por cima)
 *   e, para a faixa de um nível novo, { texto, tipo: 'nivel', nivel, tema }
 *
 * O balão é desenhado em SVG à medida da palavra, por isso o contorno tem sempre a mesma
 * grossura, e com as pontas ao acaso: nunca sai duas vezes igual.
 */
SOR.mensagens = (function () {
  const { PI, cos, sin, abs, max, round, random } = Math;
  const AZUL = '#0d1430';
  const LETRA = "900 100px 'Arial Black', 'Arial Rounded MT Bold', 'Trebuchet MS', system-ui, sans-serif";
  const ao = (a, b) => a + random() * (b - a); // número ao acaso entre a e b

  /*  cores   do balão, de fora para dentro
   *  letra   degradê da palavra, de cima para baixo
   *  voa     [forma, quantos, cores] do que salta à volta (FRAGMENTOS)
   *  tam     tamanho da letra (1 = normal);  ms = tempo no ecrã;  direito = sem inclinação */
  const VERDES = ['#2fb457', '#8fe39a', '#5fd077'], BRANCAS = ['#ffffff', '#ffe98a'];
  const TIPOS = {
    // Rua Maluca: choque e quedas na água, no gelo, na lava e no chocolate
    atropelar: { forma: 'explosao', cores: ['#ff3d43', '#ffd23f', '#ff9f1c'], letra: ['#ffffff', '#fff0a6'], ms: 1050, tam: 1.12, voa: ['estrela', 8, ['#ffd23f', '#ffffff']] },
    afogar: { forma: 'salpico', cores: ['#2492dd', '#8fdcff', '#5cc3f5'], letra: ['#ffffff', '#c4efff'], ms: 1200, voa: ['gota', 11, ['#8fdcff', '#ffffff', '#4bb8f0']] },
    congelar: { forma: 'gelo', cores: ['#62c6f7', '#d9f6ff', '#ffffff'], letra: ['#ffffff', '#b9ecff'], ms: 1300, voa: ['cristal', 9, ['#d9f6ff', '#ffffff']] },
    queimar: { forma: 'chamas', cores: ['#f2371f', '#ff8c1a', '#ffd23f'], letra: ['#ffffff', '#ffe98a'], ms: 1250, voa: ['brasa', 11, ['#ffd23f', '#ff8c1a']] },
    chocolate: { forma: 'chocolate', cores: ['#6b3a20', '#8b5231', '#ffffff'], letra: ['#fffaf0', '#ffc6de'], ms: 1300, voa: ['granulado', 12, ['#ff8fc8', '#ffd23f', '#4cc9f0', '#6fdc7c']] },
    poder: { forma: 'explosao', cores: ['#7b3fe4', '#ffd23f', '#ffb627'], letra: BRANCAS, ms: 1100, tam: 0.86, voa: ['estrela', 10, ['#ffd23f', '#ffffff', '#c9a6ff']] },
    // Todos os jogos
    vai: { forma: 'medalha', cores: VERDES, letra: ['#ffffff', '#e9ffd0'], ms: 850, tam: 1.3, voa: ['estrela', 8, ['#ffd23f', '#ffffff']] },
    boa: { forma: 'medalha', cores: VERDES, letra: ['#ffffff', '#e9ffd0'], ms: 800 },
    perfeito: { forma: 'explosao', cores: ['#ff9f1c', '#ffd23f', '#ffb627'], letra: ['#ffffff', '#fff0a6'], ms: 950, voa: ['estrela', 12, ['#ffd23f', '#ffffff', '#ff8fc8']] },
    orquestra: { forma: 'explosao', cores: ['#ff9f1c', '#ffd23f', '#ffb627'], letra: ['#ffffff', '#fff0a6'], ms: 1500, tam: 0.6, voa: ['estrela', 16, ['#ffd23f', '#ffffff', '#ff8fc8', '#4cc9f0']] },
    falha: { forma: 'explosao', cores: ['#7b3fe4', '#c9a6ff', '#a97bf5'], letra: ['#ffffff', '#ecdcff'], ms: 850 },
    // Mapa
    toque: { forma: 'explosao', cores: ['#ff7a1a', '#ffd23f', '#ffb627'], letra: BRANCAS, ms: 750, tam: 0.75, voa: ['estrela', 6, ['#ffd23f', '#ffffff']] },
    golpe: { forma: 'explosao', cores: ['#e0353b', '#ff8c1a', '#ffd23f'], letra: BRANCAS, ms: 850, tam: 0.66, voa: ['estrela', 8, ['#ffd23f', '#ffffff', '#ff8fc8']] },
    sumo: { forma: 'placa', cores: ['#f07c12', '#ffa94d'], letra: ['#ffffff', '#fff0c2'], ms: 1000, tam: 0.55, voa: ['estrela', 6, ['#ffd23f', '#ffffff']] },
    nojo: { forma: 'explosao', cores: ['#4b7a1c', '#a6d13b', '#7fb02a'], letra: ['#ffffff', '#efffc4'], ms: 850, tam: 0.7 },
    // Museu: a contagem do guarda, a estátua que aparece e o apito
    conta: { forma: 'medalha', cores: ['#3d4a97', '#9fb0ff', '#6f82e0'], letra: ['#ffffff', '#dfe5ff'], ms: 480, tam: 1.05, direito: true },
    estatua: { forma: 'explosao', cores: ['#5d6bb0', '#dfe5ff', '#a9b6ec'], letra: ['#ffffff', '#e8edff'], ms: 900, tam: 0.85 },
    apanhado: { forma: 'explosao', cores: ['#d8232f', '#ff8a5c', '#ff5a5f'], letra: BRANCAS, ms: 1100, tam: 0.9 },
    corre: { forma: 'chamas', cores: ['#2fb457', '#8fe39a', '#ffd23f'], letra: ['#ffffff', '#e9ffd0'], ms: 1100, tam: 0.75, voa: ['estrela', 6, ['#ffd23f', '#ffffff']] },
    imita: { forma: 'fala', cores: ['#ffffff'], letra: ['#5b7bf0', '#3346b8'], ms: 1400, tam: 0.55 },
    // Salto à Lua: truques no ar e o salto gigante do trampolim dourado
    truque: { forma: 'explosao', cores: ['#c9378c', '#ffd23f', '#ff8fc8'], letra: BRANCAS, ms: 1000, tam: 0.7, voa: ['estrela', 10, ['#ffd23f', '#ffffff', '#ff8fc8']] },
    lancar: { forma: 'chamas', cores: ['#f2371f', '#ff8c1a', '#ffd23f'], letra: ['#ffffff', '#fff0a6'], ms: 1300, tam: 0.8, voa: ['brasa', 12, ['#ffd23f', '#ff8c1a']] },
    // Canoa: a chegar a uma cascata e a subir de lugar na corrida
    cascata: { forma: 'salpico', cores: ['#2492dd', '#8fdcff', '#5cc3f5'], letra: ['#ffffff', '#c4efff'], ms: 1500, tam: 0.62, voa: ['gota', 11, ['#8fdcff', '#ffffff', '#4bb8f0']] },
    lugar: { forma: 'explosao', cores: ['#ff9f1c', '#ffd23f', '#ffb627'], letra: BRANCAS, ms: 1300, tam: 0.62, voa: ['estrela', 12, ['#ffd23f', '#ffffff', '#ff8fc8']] },
    // Limpa-Vidros: a janela a brilhar e a pata do gato
    brilho: { forma: 'explosao', cores: ['#1f8fe0', '#dff6ff', '#7fd8ff'], letra: ['#ffffff', '#d2f3ff'], ms: 950, tam: 0.68, voa: ['estrela', 14, ['#ffffff', '#ffd23f', '#8df0ff']] },
    miau: { forma: 'placa', cores: ['#e0457b', '#ff8fb8'], letra: ['#ffffff', '#ffe1ee'], ms: 1000, tam: 0.56, voa: ['estrela', 8, ['#ff8fc8', '#ffffff']] },
    // Mansão Maluca: fantasma apanhado, sustos e o nome de cada sala
    fantasma: { forma: 'explosao', cores: ['#5a3fa3', '#ffffff', '#b9a3ff'], letra: ['#ffe28a', '#ffb71c'], ms: 900, tam: 0.6, voa: ['estrela', 10, ['#ffe28a', '#ffffff', '#b9a3ff']] },
    buu: { forma: 'fala', cores: ['#ffffff'], letra: ['#8f74dc', '#5a3fa3'], ms: 1100, tam: 0.7 },
    sala: { forma: 'placa', cores: ['#5a3fa3', '#8f74dc'], letra: ['#ffffff', '#ffe9a8'], ms: 1300, tam: 0.62 },
    turbo: { forma: 'chamas', cores: ['#f2371f', '#ff8c1a', '#ffd23f'], letra: BRANCAS, ms: 900, tam: 0.72, voa: ['brasa', 8, ['#ffd23f', '#ff8c1a']] },
    buzina: { forma: 'fala', cores: ['#ffffff'], letra: ['#ff8a5c', '#ff3d43'], ms: 900, tam: 0.62 },
    ovelha: { forma: 'fala', cores: ['#ffffff'], letra: ['#8d7bd6', '#5b4aa8'], ms: 1000, tam: 0.55 },
    bloqueado: { forma: 'placa', cores: ['#8d99b3', '#a9b4cc'], letra: ['#ffffff', '#e6ebf7'], ms: 1100, tam: 0.7 },
    aviso: { forma: 'placa', cores: ['#2492dd', '#4cb4f5'], letra: ['#ffffff', '#d9f1ff'], ms: 1100, tam: 0.62 },
    // Contagem: cores de semáforo, até ao verde do VAI!
    3: { forma: 'medalha', cores: ['#e0353b', '#ff7a7f', '#ff5a5f'], letra: BRANCAS, ms: 1000, tam: 1.9, direito: true },
    2: { forma: 'medalha', cores: ['#f07c12', '#ffb35c', '#ff9f3a'], letra: BRANCAS, ms: 1000, tam: 1.9, direito: true },
    1: { forma: 'medalha', cores: ['#eeb400', '#ffe27a', '#ffd23f'], letra: ['#ffffff', '#fff7d6'], ms: 1000, tam: 1.9, direito: true },
  };

  /* ======================= Linhas ======================= */
  const n1 = (v) => round(v * 10) / 10;
  const P = ([x, y]) => `${n1(x)} ${n1(y)}`;
  const bicos = (pts) => `M${pts.map(P).join('L')}Z`;
  /** Linha fechada e macia que passa por todos os pontos (Catmull-Rom). */
  function curva(pts) {
    const n = pts.length, p = (i) => pts[(i + n) % n];
    let d = `M${P(pts[0])}`;
    for (let i = 0; i < n; i++) {
      const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
      d += `C${P([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${P([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${P(c)}`;
    }
    return `${d}Z`;
  }
  /** Distância do centro à borda de um oval cheio (entre a elipse e o retângulo) na direção a. */
  const oval = (rx, ry, a) => ((abs(cos(a)) / rx) ** 2.5 + (abs(sin(a)) / ry) ** 2.5) ** -0.4;
  /** n pontos à volta do oval, com a mesma distância entre eles; cada um sai fora(i, a) para além da borda. */
  function roda(rx, ry, n, fora) {
    const angulos = [], N = 180;
    let andado = 0, antes = null;
    for (let i = 0; i <= N; i++) { // quanto se andou à volta do oval até cada ângulo
      const a = (i / N) * 2 * PI, d = oval(rx, ry, a), p = [cos(a) * d, sin(a) * d];
      if (antes) andado += Math.hypot(p[0] - antes[0], p[1] - antes[1]);
      angulos.push([andado, a]);
      antes = p;
    }
    return Array.from({ length: n }, (_, i) => {
      const a = angulos.find(([l]) => l >= (i / n) * andado)[1], d = oval(rx, ry, a) + fora(i, a);
      return [cos(a) * d, sin(a) * d];
    });
  }

  /* ======================= Balões =======================
   * Cada um recebe meia largura e meia altura da palavra (com folga) e o corpo da letra F, e devolve
   *   fora: [[linha, cor], …]             as peças que levam contorno
   *   dentro: [[linha, cor, opacidade], …]  pintadas por cima;   pontos: linha com pontos de banda desenhada */
  const FORMAS = {
    explosao(rx, ry, F, [c1, c2, c3]) {
      const n = 2 * round((rx + ry) / (0.21 * F));
      const estrela = (k, curto, longo) => bicos(roda(rx * k, ry * k, n, (i) => (i % 2 ? 0 : ao(curto, longo) * F)));
      const meio = estrela(0.94, 0.08, 0.26);
      return { fora: [[estrela(1.02, 0.3, 0.66), c1]], dentro: [[meio, c2]], pontos: [meio, c3] };
    },
    medalha(rx, ry, F, [c1, c2, c3]) { // pontas todas iguais
      const n = 2 * max(9, round((rx + ry) / (0.19 * F)));
      const estrela = (k, ponta) => bicos(roda(rx * k, ry * k, n, (i) => (i % 2 ? 0 : ponta * F)));
      const meio = estrela(0.92, 0.1);
      return { fora: [[estrela(1.06, 0.17), c1]], dentro: [[meio, c2]], pontos: [meio, c3] };
    },
    salpico(rx, ry, F, [c1, c2, c3]) { // dedos de água redondos, mais compridos em cima
      const n = round((rx + ry) / (0.24 * F));
      const agua = (k, tam) => {
        const dedos = Array.from({ length: n }, () => ao(0.12, 0.42));
        return curva(roda(rx * k, ry * k, n * 4, (i, a) => [0, 1, 1, 0][i % 4] * tam * F * (dedos[i >> 2] + max(0, -sin(a)) * 0.34)));
      };
      const meio = agua(0.9, 0.55);
      return { fora: [[agua(1.02, 1), c1]], dentro: [[meio, c2]], pontos: [meio, c3] };
    },
    gelo(rx, ry, F, [c1, c2, c3]) { // bloco com neve em cima e pingentes em baixo
      const X = rx + 0.08 * F, n = max(5, round(X / (0.2 * F))), passo = (2 * X) / n;
      const bloco = (k) => {
        const p = [[-X * k, -ry * 0.6 * k], [-X * k + 0.18 * F, -ry * k], [X * k - 0.18 * F, -ry * k], [X * k, -ry * 0.6 * k], [X * k, ry * 0.7 * k]];
        for (let i = 0; i < n; i++) p.push([(X - (i + 0.5) * passo) * k, ry * k + ao(0.05, i % 2 ? 0.34 : 0.72) * F * k], [(X - (i + 1) * passo) * k, ry * 0.72 * k]);
        return bicos(p);
      };
      const m = max(4, round(X / (0.3 * F))), cima = [], baixo = [];
      for (let i = 0; i <= m; i++) {
        const x = -X * 1.03 + (2.06 * X * i) / m;
        cima.push([x, -ry - ao(0.1, 0.24) * F]);
        baixo.unshift([x, -ry + ao(0.02, 0.26) * F]);
      }
      const reflexo = (x, l) => bicos([[x, -ry], [x + l, -ry], [x + l - 0.42 * F, ry * 0.8], [x - 0.42 * F, ry * 0.8]]);
      return {
        fora: [[bloco(1), c1], [curva([...cima, ...baixo]), c3]],
        dentro: [[bloco(0.88), c2, 0.75], [reflexo(-X * 0.42, 0.2 * F), '#ffffff', 0.7], [reflexo(-X * 0.24, 0.08 * F), '#ffffff', 0.7], [reflexo(X * 0.78, 0.16 * F), '#ffffff', 0.7],
          [curva([...cima, ...baixo]), c3]],
      };
    },
    chamas(rx, ry, F, [c1, c2, c3]) { // línguas de fogo, mais altas ao meio
      const fogo = (k, alto) => {
        const X = rx * k, Y = ry * k, n = max(4, round(X / (0.27 * F))), passo = (2 * X) / n;
        let d = `M${P([-X, Y * 0.2])}`;
        for (let i = 0; i < n; i++) {
          const x = -X + i * passo, meio = 1 - (((i + 0.5) / n) * 2 - 1) ** 2;
          const topo = -Y * (0.55 + 0.4 * meio) - (0.25 + 0.45 * meio + ao(-0.1, 0.3)) * alto * F;
          const vale = i === n - 1 ? Y * 0.2 : -Y * (0.35 + 0.45 * meio);
          d += `C${P([x - passo * 0.25, topo * 0.6])} ${P([x + passo * 0.5, topo * 0.75])} ${P([x + passo * ao(0.3, 0.75), topo])}`;
          d += `C${P([x + passo * 0.7, topo * 0.7])} ${P([x + passo * 1.2, topo * 0.55])} ${P([x + passo, vale])}`;
        }
        return `${d}C${P([X * 1.06, Y * 1.42])} ${P([-X * 1.06, Y * 1.42])} ${P([-X, Y * 0.2])}Z`;
      };
      return { fora: [[fogo(1.14, 1.15), c1]], dentro: [[fogo(1, 0.8), c2], [fogo(0.84, 0.5), c3]] };
    },
    chocolate(rx, ry, F, [c1, c2, c3]) { // a escorrer
      const X = rx + 0.1 * F, Y = ry * 0.86;
      let x = X, d = `M${P([-X, 0])}C${P([-X, -ry * 1.5])} ${P([X, -ry * 1.5])} ${P([X, 0])}`;
      while (x > -X + 1) {
        const largo = Math.min(ao(0.2, 0.36) * F, x + X), y = Y + ao(0.05, 0.62) * F;
        d += `L${P([x, y])}A${n1(largo / 2)} ${n1(largo / 2)} 0 0 1 ${P([x - largo, y])}`;
        x -= largo;
        const vao = Math.min(0.12 * F, x + X); // entre dois pingos
        if (vao > 1) d += `L${P([x, Y])}A${n1(vao / 2)} ${n1(vao / 2)} 0 0 0 ${P([x - vao, Y])}`;
        x -= vao;
      }
      const luz = `M${P([-X * 0.86, -ry * 0.28])}C${P([-X * 0.74, -ry * 1.12])} ${P([-X * 0.2, -ry * 1.1])} ${P([X * 0.1, -ry * 1.08])}C${P([-X * 0.3, -ry * 0.98])} ${P([-X * 0.7, -ry * 0.86])} ${P([-X * 0.86, -ry * 0.28])}Z`;
      return { fora: [[`${d}Z`, c1]], dentro: [[curva(roda(X * 0.93, ry * 0.86, 14, () => ao(-0.03, 0.03) * F)), c2], [luz, c3, 0.55]] };
    },
    fala(rx, ry, F, [c1]) { // balão de fala, com o bico para baixo
      return { fora: [[curva(roda(rx * 1.04, ry * 1.2, 16, () => 0)), c1], [bicos([[-rx * 0.12, ry * 0.8], [rx * 0.26, ry * 0.8], [-rx * 0.1, ry + 0.8 * F]]), c1]], dentro: [] };
    },
    placa(rx, ry, F, [c1, c2]) {
      const caixa = (x, cima, baixo, r) => `M${P([-x + r, cima])}H${n1(x - r)}Q${P([x, cima])} ${P([x, cima + r])}V${n1(baixo - r)}Q${P([x, baixo])} ${P([x - r, baixo])}H${n1(-x + r)}Q${P([-x, baixo])} ${P([-x, baixo - r])}V${n1(cima + r)}Q${P([-x, cima])} ${P([-x + r, cima])}Z`;
      return { fora: [[caixa(rx, -ry, ry, 0.36 * F), c1]], dentro: [[caixa(rx, -ry, ry - 0.16 * F, 0.36 * F), c2]] };
    },
  };

  /** Pontos de banda desenhada: maiores em baixo, a desaparecer ao meio. */
  function pontinhos(rx, ry, F) {
    const passo = 0.135 * F;
    let d = '';
    for (let l = 0, y = -0.1 * ry; y < ry + F * 0.5; y += passo / 2, l++) {
      const r = n1(passo * 0.46 * Math.min(1, (y + 0.2 * ry) / (1.1 * ry)));
      for (let x = -rx - F * 0.4 + (l % 2) * (passo / 2); x < rx + F * 0.4; x += passo) d += `M${P([x - r, y])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    }
    return d;
  }

  /* Formas pequenas que saltam à volta (desenhadas à volta do centro, com raio 1 e viradas para cima) */
  const FRAGMENTOS = {
    estrela: bicos(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * PI - PI / 2, r = i % 2 ? 0.48 : 1; return [cos(a) * r, sin(a) * r].map((v) => v * 10); })),
    gota: 'M0-13C2-6 8-2 8 4A8 8 0 0 1-8 4C-8-2-2-6 0-13Z',
    cristal: 'M0-12L6-3L4 9L-4 9L-6-3Z',
    brasa: 'M0-11C5-5 7-1 6 4C5 9-5 9-6 4C-7 0-2-2 0-11Z',
    granulado: 'M-3-8A3 3 0 0 1 3-8V8A3 3 0 0 1-3 8Z',
  };

  /* ======================= Montar ======================= */
  const regua = document.createElement('canvas').getContext('2d');
  const semTags = (t) => t.replace(/[&<>]/g, '');
  let vez = 0;

  /** A palavra em letras soltas: as do meio são maiores e cada uma está um pouco torta. */
  function letras(texto, F) {
    regua.font = LETRA;
    const lista = [...semTags(texto)], n = lista.length;
    let x = 0;
    const L = lista.map((c, i) => {
      const s = n < 3 ? 1 : 0.92 + 0.2 * sin((PI * (i + 0.5)) / n);
      const l = regua.measureText(c).width * (F / 100) * s;
      const torto = i % 2 ? 1 : -1;
      const letra = { c, s, x: x + l / 2, y: n < 3 ? 0 : torto * ao(0, 0.05) * F, r: n < 3 ? 0 : torto * ao(2, 7) };
      x += l + 0.02 * F;
      return letra;
    });
    const desenhar = (atributos) => L.map((l) => `<text transform="translate(${n1(l.x - x / 2)} ${n1(l.y + 0.36 * F * l.s)})rotate(${n1(l.r)})scale(${n1(l.s * 100) / 100})" ${atributos}>${l.c}</text>`).join('');
    return { largura: x, desenhar };
  }

  const svg = (classe, l, a, dentro) => `<svg class="${classe}" width="${n1(l)}" height="${n1(a)}" viewBox="${n1(-l / 2)} ${n1(-a / 2)} ${n1(l)} ${n1(a)}" style="left:${n1(-l / 2)}px;top:${n1(-a / 2)}px">${dentro}</svg>`;

  function autocolante(T, texto) {
    let F = Math.min(108, max(50, SOR.escala.altura * 0.1)) * (T.tam || 1) * (texto.length > 6 ? 0.82 : 1);
    let palavra = letras(texto, F);
    const cabe = (SOR.escala.largura * 0.78) / palavra.largura; // palavras compridas em janelas estreitas
    if (cabe < 1) { F *= cabe; palavra = letras(texto, F); }

    const rx = palavra.largura / 2 + 0.22 * F, ry = 0.62 * F, id = ++vez;
    const { fora, dentro, pontos } = FORMAS[T.forma](rx, ry, F, T.cores);
    const L = 2 * rx + 1.9 * F, A = 2 * ry + 1.9 * F;
    const contorno = (cor, grosso) => fora.map(([d]) => `<path d="${d}" fill="${cor}" stroke="${cor}" stroke-width="${n1(grosso)}" stroke-linejoin="round"/>`).join('');
    const balao = contorno('#ffffff', max(22, 0.3 * F)) + contorno(AZUL, max(12, 0.15 * F)) +
      fora.map(([d, cor]) => `<path d="${d}" fill="${cor}"/>`).join('') +
      dentro.map(([d, cor, op = 1]) => `<path d="${d}" fill="${cor}" opacity="${op}"/>`).join('') +
      (pontos ? `<clipPath id="msg-corte-${id}"><path d="${pontos[0]}"/></clipPath><path d="${pontinhos(rx, ry, F)}" fill="${pontos[1]}" clip-path="url(#msg-corte-${id})"/>` : '');

    const fonte = `style="font:${LETRA.replace('100px', `${n1(F)}px`)}" text-anchor="middle" stroke-linejoin="round"`;
    const escrita = `<linearGradient id="msg-tinta-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="${T.letra[0]}"/><stop offset="0.85" stop-color="${T.letra[1]}"/></linearGradient>` +
      `<g transform="translate(0 ${n1(0.075 * F)})" fill="${AZUL}" stroke="${AZUL}" stroke-width="${n1(0.2 * F)}">${palavra.desenhar(fonte)}</g>` +
      `<g fill="${AZUL}" stroke="${AZUL}" stroke-width="${n1(0.2 * F)}">${palavra.desenhar(fonte)}</g>` +
      `<g fill="url(#msg-tinta-${id})">${palavra.desenhar(fonte)}</g>`;

    let voam = '';
    if (T.voa) {
      const [forma, n, cores] = T.voa;
      for (let i = 0; i < n; i++) {
        const a = ((i + ao(-0.3, 0.3)) / n) * 2 * PI, d = oval(rx, ry, a) + ao(0.75, 1.35) * F;
        voam += `<g style="--x:${n1(cos(a) * d)}px;--y:${n1(sin(a) * d)}px;--t:${round(ao(0, 90))}ms"><path transform="rotate(${round((a * 180) / PI + 90)})scale(${n1(ao(0.13, 0.22) * F) / 10})" d="${FRAGMENTOS[forma]}" fill="${cores[i % cores.length]}" stroke="${AZUL}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/></g>`;
      }
    }
    const el = document.createElement('div');
    el.className = 'autocolante';
    el.innerHTML = `<div>${voam ? svg('msg-voa', L, A, voam) : ''}${svg('msg-balao', L, A, balao)}${svg('msg-palavra', L, A, escrita)}</div>`;
    return { el, meiaLargura: rx + 0.5 * F, meiaAltura: ry + 0.5 * F, L, A, pintura: balao + escrita };
  }

  /** O mesmo autocolante numa só imagem SVG, parada (para os óculos de realidade virtual: oculos-paineis.js). */
  function desenho({ texto, tipo = 'aviso', nivel, tema }) {
    const T = tipo === 'nivel' ? TIPOS.sala : TIPOS[tipo] || TIPOS.aviso;
    const { L, A, pintura } = autocolante(T, String(tipo === 'nivel' ? `NÍVEL ${nivel}: ${tema.nome}` : texto));
    return { ms: tipo === 'nivel' ? 2000 : T.ms, l: L, a: A, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${n1(L)}" height="${n1(A)}" viewBox="${n1(-L / 2)} ${n1(-A / 2)} ${n1(L)} ${n1(A)}">${pintura}</svg>` };
  }

  /* ======================= Mostrar ======================= */
  const atuais = {}; // uma mensagem de cada vez em cada sítio: 'balao' e 'faixa' (nível novo)
  function trocar(sitio, el, ms) {
    limpar(sitio);
    if (!el) return;
    el.style.setProperty('--ms', `${ms}ms`);
    document.getElementById('mensagens').appendChild(el);
    atuais[sitio] = { el, relogio: setTimeout(() => limpar(sitio), ms) };
  }
  function limpar(sitio) {
    for (const s of sitio ? [sitio] : Object.keys(atuais)) {
      if (!atuais[s]) continue;
      clearTimeout(atuais[s].relogio);
      atuais[s].el.remove();
      delete atuais[s];
    }
  }

  /** Onde um ponto do mundo 3D aparece no ecrã (px da interface). */
  function noEcra({ x, y, z }) {
    const camara = document.getElementById('camara').getObject3D('camera');
    const v = new AFRAME.THREE.Vector3(x, y, z).project(camara);
    return [((v.x + 1) / 2) * SOR.escala.largura, ((1 - v.y) / 2) * SOR.escala.altura];
  }

  function mostrar({ texto, tipo = 'aviso', pos, lado = 0, nivel, tema, tam = 1 }) {
    if (tipo === 'nivel') { mostrarNivel(nivel, tema); return; }
    const T = TIPOS[tipo] || TIPOS.aviso;
    const { el, meiaLargura, meiaAltura } = autocolante({ ...T, tam: (T.tam || 1) * tam }, String(texto));
    const { largura, altura } = SOR.escala;
    let x = largura / 2, y = altura * (T.direito ? 0.36 : 0.28);
    if (pos) {
      [x, y] = noEcra(pos);
      x += lado * meiaLargura * 0.85;
      y -= meiaAltura * (lado ? 0.55 : 1);
    }
    const TOPO = pos ? 118 : 0; // (em cima estão o nível, a barra e as vidas)
    const dentro = (v, a, b) => (a > b ? (a + b) / 2 : SOR.utils.limitar(v, a, b));
    el.classList.add(`msg-${tipo}`);
    el.style.left = `${round(dentro(x, meiaLargura + 14, largura - meiaLargura - 14))}px`;
    el.style.top = `${round(dentro(y, TOPO + meiaAltura, altura - meiaAltura - 14))}px`;
    el.style.setProperty('--giro', `${T.direito ? 0 : n1((lado || (random() < 0.5 ? -1 : 1)) * ao(3, 8))}deg`);
    trocar('balao', el, T.ms);
  }

  /** Nível novo: o emblema do nível e uma faixa com o tema, por baixo da barra. */
  function mostrarNivel(nivel, tema) {
    const el = document.createElement('div');
    el.className = 'faixa-nivel';
    el.dataset.tema = tema.id; // cores do tema (hud.css)
    el.innerHTML = `<div class="rua-nivel"><small>NÍVEL</small><b>${nivel}</b></div><div class="faixa-nome"><span>${semTags(tema.nome)}</span><i>${tema.emoji}</i></div>`;
    trocar('faixa', el, 2000);
  }

  document.addEventListener('sor-flash', (e) => mostrar(e.detail));
  // Ao abrir ou fechar um menu, o que ficou no ecrã já não interessa
  document.addEventListener('sor-ecra', () => limpar());

  return { mostrar, limpar, desenho };
})();
