/*
 * mundo.js — Menu em forma de MUNDO: uma pequena ilha vista de cima, com uma
 * estrada e um carro que o jogador conduz até às "paragens" (zonas):
 *   Instruções · Garagem (dificuldade e modo) · Ranking · Rua Maluca · Muro Maluco · Chuva de Coisas ·
 *   Segue o Ritmo
 *
 * Duas formas de conduzir (schema "controlo"):
 *   'comando' — joystick do telemóvel: o carro vira para onde o joystick aponta
 *               (cima = para longe da câmara) e anda conforme o quanto se empurra.
 *               Botão A (ENTRAR) entra na zona; B (BUZINA) buzina.
 *   'gestos'  — braço DIREITO esticado para o lado = andar para a direita,
 *               braço ESQUERDO = para a esquerda (o ecrã está em espelho).
 *               O carro anda só pela estrada. Ficar PARADO numa zona durante
 *               MUNDO.TEMPO_PARADO_MS entra nela.
 *
 * Uso: <a-entity mundo-menu="ativo: true; controlo: comando"></a-entity>
 * Eventos emitidos no document:
 *   'sor-mundo' { tipo: 'zona', zona }      o carro entrou/saiu de uma zona (zona pode ser null)
 *   'sor-mundo' { tipo: 'entrar', zona }    o jogador escolheu a zona
 *   'sor-mundo' { tipo: 'buzina' }
 * Lê 'sor-comando' (telemóvel) e 'sor-pose' (corpo).
 *
 * Cenário (mundo-cenario.js): terreno até ao horizonte (colinas, montanhas, lago,
 * floresta ao longe), vários tipos de árvores e arbustos (com colisão), marcas dos
 * pneus na estrada e mini-mapa. O carro deita fumo pelo escape.
 * O que se mexe (mundo-vida.js): comboio, moinho, roda gigante, balões, animais,
 * personagens que acenam nas paragens e moedas na estrada.
 * A câmara vai mais baixa, para se ver o céu e o horizonte.
 *
 * Tudo é feito com formas simples (three.js), como os veículos da Rua Maluca.
 */
(function () {
  const THREE = AFRAME.THREE;
  const cfg = () => SOR.config.MUNDO;
  const emitir = (detail) => document.dispatchEvent(new CustomEvent('sor-mundo', { detail }));

  /* As zonas ficam ao longo da estrada (eixo x). bloqueada = "em breve". */
  const ZONAS = [
    { id: 'instrucoes', nome: 'INSTRUÇÕES', emoji: '📖', desc: 'Como se joga', x: -22, cor: '#4cc9f0' },
    { id: 'garagem', nome: 'GARAGEM', emoji: '🔧', desc: 'Loja, personagem, carro e dificuldade', x: -11, cor: '#9aa0a6' },
    { id: 'ranking', nome: 'RANKING', emoji: '🏆', desc: 'Os melhores de cada jogo', x: 0, cor: '#ffb31a' },
    { id: 'rua', nome: 'RUA MALUCA', emoji: '🚦', desc: 'Atravessa estradas, comboios e rios', x: 11, cor: '#ffd23f' },
    { id: 'muro', nome: 'MURO MALUCO', emoji: '🧱', desc: 'Imita a pose antes de a parede chegar (joga-se com o corpo)', x: 21, cor: '#ff5a5f' },
    { id: 'chuva', nome: 'CHUVA DE COISAS', emoji: '🎪', desc: 'Apanha com as mãos os prémios da feira e foge das bombas', x: 31, cor: '#ff5fa8' },
    { id: 'ritmo', nome: 'SEGUE O RITMO', emoji: '🕹️', desc: 'Decora os movimentos e repete-os pela mesma ordem', x: 41, cor: '#a35bff' },
    { id: 'voo', nome: 'VOO DAS ARGOLAS', emoji: '✈️', desc: 'Voa num avião de cartão: os teus braços são as asas', x: 51, cor: '#38b6ff' },
    { id: 'baliza', nome: 'BALIZA MALUCA', emoji: '⚽', desc: 'És o guarda-redes: defende os penáltis com os braços', x: 61, cor: '#ff9f45' },
    { id: 'maestro', nome: 'MAESTRO MALUCO', emoji: '🎼', desc: 'Dirige a orquestra: aponta os braços aos músicos', x: 71, cor: '#2ec4ab' },
    { id: 'salada', nome: 'SALADA MALUCA', emoji: '🍉', desc: 'Corta a fruta com golpes de braço e enche os copos', x: 81, cor: '#ff6b81' },
    { id: 'museu', nome: 'MUSEU MALUCO', emoji: '🦖', desc: 'Corre com o guarda de costas e faz de estátua quando ele olha', x: 91, cor: '#7488f5' },
    { id: 'lua', nome: 'SALTO À LUA', emoji: '🌙', desc: 'Salta de trampolim em trampolim e faz truques no ar', x: 101, cor: '#b5dd3a' },
    { id: 'canoa', nome: 'CANOA MALUCA', emoji: '🛶', desc: 'Rema no ritmo da música e ganha a corrida no rio', x: 111, cor: '#35c9bd' },
    { id: 'vidros', nome: 'LIMPA-VIDROS MALUCO', emoji: '🧽', desc: 'Lava as janelas do prédio até chegares ao terraço', x: 121, cor: '#5b9bff' },
    { id: 'mansao', nome: 'MANSÃO MALUCA', emoji: '👻', desc: 'Aponta a luz aos fantasmas escondidos no escuro', x: 131, cor: '#9b7bff' },
  ];

  const PARTIDA = 5.5; // onde o carro começa: entre o ranking e a Rua Maluca

  /* ---------------- Ajudas de construção ---------------- */
  const mats = {};
  const mat = (cor) => (mats[cor] = mats[cor] || new THREE.MeshToonMaterial({ color: new THREE.Color(cor) }));
  const caixa = new THREE.BoxGeometry(1, 1, 1);
  const esfera = new THREE.SphereGeometry(1, 16, 12);
  const cilindro = new THREE.CylinderGeometry(1, 1, 1, 16);
  const cone = new THREE.ConeGeometry(1, 1, 8);

  function malha(geo, m, x, y, z, sx = 1, sy = 1, sz = 1) {
    const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  }

  function sombra(largura, comprimento) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(largura, comprimento),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
    s.rotation.x = -Math.PI / 2;
    s.position.y = 0.03;
    return s;
  }

  /** Placa com texto desenhado num canvas (a letra dos menus). */
  function placa(texto, sub, cor) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 200;
    const textura = new THREE.CanvasTexture(canvas);
    const desenhar = () => {
      const c = canvas.getContext('2d');
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, 512, 200);
      c.lineWidth = 14; c.strokeStyle = '#0d1430'; c.strokeRect(7, 7, 498, 186);
      c.fillStyle = cor; c.fillRect(14, 14, 484, 26);
      c.fillStyle = '#0d1430'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let tam = 46;
      do { c.font = `900 ${tam}px 'Arial Black', Arial, sans-serif`; tam -= 2; } while (c.measureText(texto).width > 460);
      c.fillText(texto, 256, sub ? 88 : 115);
      if (sub) { c.font = "900 40px 'Arial Black', Arial, sans-serif"; c.fillStyle = '#d1343c'; c.fillText(sub, 256, 146); }
      textura.needsUpdate = true;
    };
    desenhar();
    const g = new THREE.Group();
    g.add(malha(cilindro, '#6b4f2a', -1.1, 0.7, 0, 0.07, 1.4, 0.07));
    g.add(malha(cilindro, '#6b4f2a', 1.1, 0.7, 0, 0.07, 1.4, 0.07));
    const quadro = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.0), new THREE.MeshBasicMaterial({ map: textura }));
    quadro.position.set(0, 1.55, 0.05);
    g.add(quadro);
    g.add(malha(caixa, '#000', 0, 1.55, 0, 2.7, 1.1, 0.06));
    SOR.fundir(g, { volume: false }); // (o quadro com o texto fica à parte)
    return g;
  }

  /* ---------------- Adereços de cada zona ---------------- */
  const ADERECOS = {
    instrucoes(g) { // um livro gigante aberto, em cima de um estrado, com desenhos nas páginas e um "?" a flutuar
      const p = SOR.pincel(g);
      p('caixa', '#b8763c', [0, 0.3, 0], [3.1, 0.6, 1.1]); p('caixa', '#d99a57', [0, 0.62, 0], [3.4, 0.12, 1.3]);
      for (const l of [-1, 1]) {
        const folha = new THREE.Group(), f = SOR.pincel(folha);
        f('caixa', '#e8414b', [l * 0.88, 0, -0.06], [1.84, 2.5, 0.1]);
        f('caixa', '#fffdf4', [l * 0.84, 0, 0.04], [1.66, 2.3, 0.14]);
        if (l < 0) ['#ff5a5f', '#ffd23f', '#4cc9f0', '#7ae582'].forEach((cor, i) => { // uma lista
          f('cilindro', cor, [-1.36, 0.75 - i * 0.5, 0.12], [0.15, 0.06, 0.15], { rot: [Math.PI / 2, 0, 0] });
          f('caixa', '#c3cbe0', [-0.66, 0.75 - i * 0.5, 0.115], [0.86, 0.13, 0.03]);
        });
        else { // um boneco de braços no ar
          const t = (cor, x, y, c, a) => f('caixa', cor, [0.84 + x, y, 0.13], [0.17, c, 0.06], { rot: [0, 0, a] });
          f('cilindro', '#ffc79a', [0.84, 0.62, 0.13], [0.24, 0.06, 0.24], { rot: [Math.PI / 2, 0, 0] });
          f('caixa', '#ff5a5f', [0.84, 0.02, 0.13], [0.36, 0.66, 0.06]);
          for (const m of [-1, 1]) { t('#ffc79a', m * 0.37, 0.42, 0.62, -m * 0.7); t('#3a63c8', m * 0.15, -0.58, 0.62, m * 0.18); }
        }
        folha.position.set(0, 1.95, 0); folha.rotation.set(-0.16, -l * 0.26, 0);
        g.add(folha);
      }
      const q = new THREE.Group(), i = SOR.pincel(q);
      i(new THREE.TorusGeometry(0.34, 0.13, 12, 28, Math.PI * 1.5), '#ffd23f', [0, 0.45, 0], 1, { rot: [0, 0, -Math.PI / 2] });
      i('esfera', '#ffd23f', [-0.34, 0.45, 0], 0.13); i('cilindro', '#ffd23f', [0, -0.02, 0], [0.13, 0.24, 0.13]); i('esfera', '#ffd23f', [0, -0.14, 0], 0.13); i('esfera', '#ffd23f', [0, -0.45, 0], 0.16);
      SOR.fundir(q, { volume: false });
      q.userData.flutuar = 4.15;
      g.add(q);
    },
    garagem(g) { // a garagem, com o portão a meio, e a loja dos acessórios ao lado
      const p = SOR.pincel(g);
      p('caixa', '#f1f4fa', [0.3, 1.1, -0.3], [3.2, 2.2, 2.4]);
      p('caixa', '#ff5a5f', [0.3, 2.32, -0.3], [3.5, 0.3, 2.7]); p('caixa', '#ffffff', [0.3, 2.5, -0.3], [3.3, 0.08, 2.5]);
      p('caixa', '#2b2f45', [0.3, 0.85, 0.9], [2.2, 1.7, 0.06]);                                          // lá dentro está escuro
      for (let i = 0; i < 4; i++) p('caixa', i % 2 ? '#ffb03a' : '#ffc65c', [0.3, 1.62 - i * 0.2, 0.95], [2.2, 0.2, 0.08]); // portão, meio aberto
      for (const [y, l] of [[0.14, 0], [0.4, 0.06], [0.66, -0.04]]) p('aro', '#2b2f45', [2.3 + l, y, 0.5], [0.3, 0.3, 0.9], { rot: [Math.PI / 2, 0, 0] }); // pneus
      // loja: balcão, toldo às riscas e uma cartola enorme em cima
      p('caixa', '#7b3fe4', [-2.45, 1.05, -0.45], [1.9, 2.1, 1.7]); p('caixa', '#5a2bb8', [-2.45, 1.2, 0.42], [1.5, 1.1, 0.06]);
      p('caixa', '#ffd23f', [-2.45, 0.62, 0.62], [1.9, 0.14, 0.6]); p('caixa', '#ffffff', [-2.45, 0.28, 0.55], [1.7, 0.56, 0.34]);
      for (let i = 0; i < 6; i++) {
        const cor = i % 2 ? '#ffffff' : '#ff5fa8', x = -3.32 + i * 0.35;
        p('caixa', cor, [x, 1.93, 0.7], [0.35, 0.07, 0.85], { rot: [0.32, 0, 0] }); p('cilindro', cor, [x, 1.79, 1.1], [0.175, 0.05, 0.16], { rot: [Math.PI / 2, 0, 0] });
      }
      p('cilindro', '#2b2350', [-2.45, 2.18, -0.45], [1.05, 0.12, 1.05]); p('cilindro', '#2b2350', [-2.45, 2.85, -0.45], [0.68, 1.3, 0.68]); p('cilindro', '#ff5a5f', [-2.45, 2.42, -0.45], [0.71, 0.3, 0.71]);
      ['cowboy', 'helice', 'coroa'].forEach((id, i) => {
        const o = SOR.acessorios.modelo(id), caixa = new THREE.Box3().setFromObject(o), meio = caixa.getCenter(new THREE.Vector3());
        const suporte = new THREE.Group(); suporte.add(o); o.position.set(-meio.x, -caixa.min.y, -meio.z);
        suporte.position.set(-2.98 + i * 0.53, 0.7, 0.7); suporte.scale.setScalar(0.5 / (caixa.max.x - caixa.min.x));
        g.add(suporte);
      });
    },
    ranking(g) { // pódio com os três primeiros da tabela geral e uma taça a flutuar
      const top = SOR.ranking.tabela('geral');
      const poses = [{}, { braco: [0.9, 0.5, 0.2], anteBraco: [0, 1, 0.1] }, { braco: [0.8, -0.7, 0.1], anteBraco: [-0.8, -0.5, 0.35] }];
      [[0, 1.7, '#ffc42e', '#f59a1b'], [-1.32, 1.3, '#d5deef', '#93a4c6'], [1.32, 1, '#f0a26a', '#cf7238']].forEach(([x, alto, cor, painel], i) => {
        const numero = new THREE.ExtrudeGeometry(SOR.letras.forma(String(i + 1)), { depth: 0.08, bevelEnabled: false, curveSegments: 4 });
        g.add(malha(caixa, cor, x, alto / 2, 0, 1.3, alto, 1.3), malha(caixa, '#fff6de', x, alto, 0, 1.38, 0.1, 1.38),
          malha(caixa, painel, x, alto - 0.5, 0.65, 0.92, 0.74, 0.05), malha(numero, '#ffffff', x, alto - 0.5, 0.67, 0.54, 0.54, 1));
        if (!top[i]) return;
        const quem = SOR.personagens.figura(SOR.personagens.LISTA.find((p) => p.id === top[i].personagem), poses[i], top[i].usa);
        quem.position.set(x, alto + 0.05, 0);
        quem.scale.setScalar(0.85);
        g.add(quem);
      });
      const taca = new THREE.Group(), perfil = [[0, 0], [0.3, 0], [0.3, 0.1], [0.12, 0.16], [0.07, 0.36], [0.24, 0.46], [0.4, 0.72], [0.44, 1.02], [0.38, 1.02], [0.3, 0.74], [0, 0.6]];
      taca.add(malha(new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), 24), '#ffc42e', 0, 0, 0), malha(caixa, '#7a4b2a', 0, -0.1, 0, 0.62, 0.2, 0.62));
      for (const l of [-1, 1]) { const asa = malha(new THREE.TorusGeometry(0.2, 0.05, 8, 18), '#ffc42e', l * 0.46, 0.76, 0); taca.add(asa); }
      SOR.fundir(taca, { volume: false });
      taca.userData.flutuar = top[0] && top[0].usa && top[0].usa.chapeu ? 4.2 : 3.55; // por cima do chapéu
      g.add(taca);
    },
    rua(g) { // um cruzamento da cidade: prédios, passadeira com dois carros e um semáforo
      const p = SOR.pincel(g);
      for (const [x, z, l, h, cor, janela] of [[-1.35, -1.75, 1.5, 3.7, '#ff9f6b', '#fff3b8'], [0.3, -1.95, 1.5, 4.5, '#5fb7ea', '#ffffff'], [1.8, -1.75, 1.2, 3.2, '#c79bf2', '#fff3b8']]) {
        p('caixa', cor, [x, h / 2, z], [l, h, 1.1]); p('caixa', '#ffffff', [x, h + 0.05, z], [l + 0.12, 0.14, 1.22]);
        for (let y = 0.75; y < h - 0.35; y += 0.62) for (const k of [-0.28, 0, 0.28]) p('caixa', janela, [x + k * l, y, z + 0.56], [l * 0.19, 0.36, 0.04]);
      }
      p('cilindro', '#8d99b3', [0.3, 5, -1.95], [0.04, 0.9, 0.04]); p('bolinha', '#ff3030', [0.3, 5.48, -1.95], 0.09, { luz: true });
      p('caixa', '#4a4e69', [0, 0.03, 0], [4.4, 0.04, 1.8]);
      for (let i = -3; i <= 3; i++) p('caixa', '#ffffff', [i * 0.5, 0.06, 0], [0.28, 0.02, 1.5]);
      for (const l of [-1, 1]) {
        const c = SOR.veiculos.criar('carro');
        c.scale.setScalar(0.6); c.position.set(l * 1.7, 0.05, l * 0.45); c.rotation.y = l > 0 ? Math.PI : 0;
        g.add(c);
      }
      p('cilindro', '#3b3f58', [2.5, 1.35, -0.6], [0.07, 2.7, 0.07]); p('caixa', '#262a3f', [2.5, 2.75, -0.6], [0.44, 1.1, 0.36]);
      [['#ff3030', 3.08], ['#ffd23f', 2.75], ['#3ddc84', 2.42]].forEach(([cor, y]) => p('esfera', cor, [2.5, y, -0.4], [0.13, 0.13, 0.06], { luz: true }));
    },
    muro(g) { // o concurso de televisão: a parede com a silhueta, holofotes, uma câmara e a piscina
      const p = SOR.pincel(g), AZUL = '#2b1766';
      p('caixa', '#7b3fe4', [0, 0.25, -0.3], [4.4, 0.5, 1.5]); p('caixa', '#ffd23f', [0, 0.53, -0.3], [4.5, 0.08, 1.6]);
      p('caixa', '#ffffff', [0, 2.3, -0.5], [3.3, 3.5, 0.36]); p('caixa', '#4cc9f0', [0, 2.3, -0.47], [3, 3.2, 0.36]);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) p('caixa', '#6fd8f7', [-1.12 + x * 0.75, 1 + y * 0.64, -0.285], [0.69, 0.58, 0.02]);
      for (const [cor, d, z] of [['#ffffff', 0.09, -0.27], [AZUL, 0, -0.25]]) { // silhueta com o rebordo branco: braços abertos
        const b = (x, y, l, a, r) => p('caixa', cor, [x, y, z], [r * 2 + d * 2, l + d * 2, 0.04], { rot: [0, 0, a] });
        p('cilindro', cor, [0, 3.2, z], [0.3 + d, 0.04, 0.3 + d], { rot: [Math.PI / 2, 0, 0] });
        b(0, 2.35, 1, 0, 0.26);
        for (const l of [-1, 1]) {
          b(l * 0.68, 2.92, 0.95, -l * 1.05, 0.12); p('cilindro', cor, [l * 1.07, 3.14, z], [0.14 + d, 0.04, 0.14 + d], { rot: [Math.PI / 2, 0, 0] });
          b(l * 0.36, 1.4, 1.25, l * 0.3, 0.14);
        }
      }
      for (const l of [-1, 1]) { // holofotes
        p('cilindro', '#3b3f58', [l * 2.15, 2, -0.6], [0.06, 3.2, 0.06]);
        p('cilindro', '#3b3f58', [l * 2.05, 3.7, -0.5], [0.3, 0.5, 0.3], { rot: [1.2, 0, l * 0.5] }); p('cilindro', '#fff6c4', [l * 1.95, 3.62, -0.26], [0.26, 0.06, 0.26], { rot: [1.2, 0, l * 0.5], luz: true });
      }
      p('caixa', '#ffffff', [0, 0.12, 1.15], [3.9, 0.24, 1.3]); p('caixa', '#2fb8f0', [0, 0.2, 1.15], [3.6, 0.12, 1.05], { luz: true }); // piscina, com uma boia
      p('aro', '#ff5a5f', [-0.95, 0.32, 1.15], [0.3, 0.3, 0.6], { rot: [Math.PI / 2, 0, 0] });
      p('caixa', '#2b2f45', [2.5, 1.6, 0.7], [0.8, 0.5, 0.42], { rot: [0, 0.7, 0] }); p('cilindro', '#59607a', [2.15, 1.6, 0.42], [0.17, 0.36, 0.17], { rot: [Math.PI / 2, 0, -0.87] }); // câmara
      p('bolinha', '#ff3030', [2.42, 1.93, 0.86], 0.07, { luz: true });
      for (const a of [0, 2.1, 4.2]) p('cilindro', '#59607a', [2.5 + Math.sin(a) * 0.22, 0.68, 0.7 + Math.cos(a) * 0.22], [0.035, 1.4, 0.035], { rot: [-Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3] });
    },
    chuva(g) { // barraca da feira: toldo às riscas e prémios a cair
      g.add(malha(caixa, '#c22672', 0, 0.4, 0.55, 3.4, 0.8, 0.5), malha(caixa, '#ffd23f', 0, 0.84, 0.55, 3.6, 0.1, 0.7));
      for (let i = 0; i < 6; i++) g.add(malha(caixa, i % 2 ? '#ffffff' : '#ff5fa8', -1.42 + i * 0.57, 0.4, 0.81, 0.3, 0.62, 0.02));
      g.add(malha(caixa, '#7a2a6b', 0, 1.3, -0.75, 3.4, 2.6, 0.12));
      for (const x of [-1.65, 1.65]) g.add(malha(cilindro, '#ffffff', x, 1.3, 0.75, 0.07, 2.6, 0.07));
      for (let i = 0; i < 9; i++) { // cada risca acaba num bico redondo
        const cor = i % 2 ? '#ffffff' : '#ff3d6e', x = -1.72 + i * 0.43;
        const risca = malha(caixa, cor, x, 2.82, 0.1, 0.43, 0.1, 2.1); risca.rotation.x = 0.2;
        const bico = malha(cilindro, cor, x, 2.6, 1.13, 0.215, 0.06, 0.24); bico.rotation.x = Math.PI / 2;
        g.add(risca, bico);
      }
      ['moeda', 'gelado', 'maca', 'pato', 'urso', 'presente'].forEach((tipo, i) => {
        const o = SOR.premios.modelo(tipo);
        o.position.set(-1.25 + i * 0.5, 1.5, 0.05 + (i % 2) * 0.35);
        o.scale.setScalar(1.7);
        o.userData.cair = { fase: i * 0.37 };
        g.add(o);
      });
    },
    voo(g) { // pista com o avião de cartão em cima de um suporte, argolas no ar e manga de vento
      const p = SOR.pincel(g), aviao = SOR.aviao.maquete();
      p('caixa', '#59607a', [0, 0.06, 0.2], [4.6, 0.12, 2.6]);
      for (let i = 0; i < 4; i++) p('caixa', '#ffffff', [-1.65 + i * 1.1, 0.125, 0.2], [0.6, 0.02, 0.14]);
      p('cilindro', '#ffffff', [0, 1.5, 0], [0.09, 2.9, 0.09]); p('disco', '#ffd23f', [0, 0.16, 0], [0.5, 0.1, 0.5]);
      aviao.position.set(0, 1.35, 0); aviao.rotation.set(-0.16, 0.6, 0.2); aviao.scale.setScalar(2.1); // por cima da placa
      g.add(aviao);
      p('cilindro', '#ffffff', [2.55, 1.6, -0.5], [0.05, 3.2, 0.05]);
      for (let i = 0; i < 4; i++) p('cone', i % 2 ? '#ffffff' : '#ff5a5f', [2.78 + i * 0.3, 3.05, -0.5], [0.28 - i * 0.045, 0.32, 0.28 - i * 0.045], { rot: [0, 0, Math.PI / 2] });
      for (const [cor, x, y] of [['#ffd23f', -2.7, 2.2], ['#6fdc7c', -2, 4.6], ['#ff8fc8', 1.7, 5.1]]) {
        const a = new THREE.Group(), q = SOR.pincel(a);
        q('aro', cor, [0, 0, 0], 0.62);
        for (let k = 0; k < 6; k++) q('bolinha', '#ffffff', [Math.cos(k * 1.047) * 0.62, Math.sin(k * 1.047) * 0.62, 0], 0.115);
        SOR.fundir(a, { volume: false });
        a.position.set(x, y, -0.7);
        a.rotation.y = 0.4;
        a.userData.flutuar = y;
        g.add(a);
      }
    },
    lua(g) { // trampolim no relvado e a Lua, a dormir em cima de uma nuvem, com uma escada para lá chegar
      const p = SOR.pincel(g), { cos, sin, PI } = Math;
      p('disco', '#27326f', [-1.7, 0.6, 0.5], [1.1, 0.05, 1.1]); p('aro', '#3a86ff', [-1.7, 0.62, 0.5], [1.15, 1.15, 0.95], { rot: [PI / 2, 0, 0] });
      for (let i = 0; i < 8; i++) { const a = i * PI / 4; p('cilindro', '#8d99b3', [-1.7 + cos(a) * 1.12, 0.3, 0.5 + sin(a) * 1.12], [0.05, 0.6, 0.05]); p('bolinha', '#ffffff', [-1.7 + cos(a) * 1.15, 0.68, 0.5 + sin(a) * 1.15], [0.2, 0.15, 0.2]); }
      p(SOR.subida.estrela(0.1), '#ffd23f', [-1.7, 0.65, 0.5], 0.5, { rot: [-PI / 2, 0, 0] });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI; p('esfera', i % 2 ? '#ffffff' : '#e3f2ff', [0.9 + cos(a) * 1.35, 2.05 + 0.14 * (i % 2), -0.9 + sin(a) * 0.6], [0.8, 0.52, 0.62]); }
      p('esfera', '#fff3d0', [0.9, 3.45, -0.9], 1.25);
      for (const [x, y, r] of [[-0.62, 0.55, 0.24], [0.68, -0.4, 0.2], [0.5, 0.72, 0.15]]) p('esfera', '#e2cf9a', [0.9 + x, 3.45 + y, -0.9 + Math.sqrt(1.56 - x * x - y * y) - 0.05], [r, r, 0.09]);
      for (const l of [-1, 1]) { p('arco', '#1b1b2b', [0.9 + l * 0.4, 3.5, 0.29], [0.15, 0.12, 0.08], { rot: [0, 0, PI] }); p('esfera', '#ffab9a', [0.9 + l * 0.68, 3.24, 0.14], [0.16, 0.11, 0.06]); } // olhos fechados
      p('arco', '#1b1b2b', [0.9, 3.2, 0.33], [0.13, 0.1, 0.07], { rot: [0, 0, PI] });
      p('cone', '#5b7bf0', [0.75, 4.95, -0.9], [0.72, 1.15, 0.72], { rot: [0, 0, 0.32] }); p('esfera', '#ffffff', [0.55, 5.52, -0.9], 0.19); p('aro', '#ffffff', [0.9, 4.48, -0.9], [0.68, 0.68, 0.9], { rot: [PI / 2, 0.3, 0] }); // barrete
      for (const x of [2.12, 2.62]) p('cilindro', '#b9803f', [x, 1.15, 0.1], [0.05, 2.5, 0.05], { rot: [-0.26, 0, 0] });
      for (let i = 0; i < 6; i++) p('caixa', '#d99a52', [2.37, 0.25 + i * 0.4, 0.34 - i * 0.107], [0.56, 0.07, 0.07]);
    },
    canoa(g) { // laguinho com um cais, uma canoa à espera, o totem e uma palmeira
      const p = SOR.pincel(g), { PI } = Math;
      p('disco', '#ecd398', [0, 0.03, -0.1], [2.95, 0.06, 2.35]); p('disco', '#ffffff', [0.1, 0.05, 0.1], [2.5, 0.06, 1.9]); p('disco', '#2fb8cf', [0.1, 0.06, 0.1], [2.38, 0.06, 1.78]);
      for (const [x, z, a] of [[1.7, 0.5, 0.7], [0.2, 1.4, 0.9], [-0.3, -0.9, 0.6], [1.5, 1.05, 0.4]]) p('caixa', '#a5ecec', [x, 0.095, z], [a, 0.01, 0.07]);
      for (let i = 0; i < 8; i++) p('caixa', i % 2 ? '#b67d3f' : '#c98f4e', [-1.75, 0.42, -1.15 + i * 0.29], [1.05, 0.09, 0.27]);
      for (const x of [-2.25, -1.25]) for (const z of [-1.1, 0.95]) { p('cilindro', '#8a5a34', [x, 0.42, z], [0.08, 0.95, 0.08]); p('esfera', '#ffffff', [x, 0.93, z], 0.11); }
      const canoa = SOR.rio.canoa('#ff5a5f', '#ffd23f', 'pato'), totem = new THREE.Group(), remo = SOR.rio.remo('#ff5a5f');
      canoa.position.set(0.55, 0.02, 0.35); canoa.rotation.y = -PI / 2 - 0.42;
      SOR.rio.TUFOS.totem(SOR.pincel(totem));
      totem.position.set(1.7, 0, -1.25); totem.rotation.y = -PI / 2 + 0.25; totem.scale.setScalar(0.74);
      remo.position.set(-1.35, 1.35, -1.15); remo.rotation.z = 1.35;
      g.add(canoa, totem, remo);
      SOR.ilhas.palmeira(p, -0.35, -1.75, 3.1, 0.6, 0.05);
    },
    vidros(g) { // prédio com um andaime de lavar janelas, uma delas ainda cheia de lama
      const p = SOR.pincel(g), { PI } = Math;
      p('caixa', '#ffd08a', [0, 2.1, -1], [3.7, 4.2, 1.7]); p('caixa', '#ffffff', [0, 4.26, -1], [3.95, 0.16, 1.95]); p('caixa', '#ffffff', [0, 1.42, -0.12], [3.74, 0.09, 0.1]);
      for (const y of [2.05, 3.4]) for (const x of [-1, 1]) {
        p('caixa', '#ffffff', [x, y, -0.13], [1.32, 1, 0.08]); p('caixa', '#7fd0ff', [x, y, -0.1], [1.12, 0.8, 0.06]); p('caixa', '#ffffff', [x, y - 0.54, -0.03], [1.46, 0.09, 0.24]);
        for (const [d, a] of [[-0.18, 0.1], [0.02, 0.05]]) p('caixa', '#d9f5ff', [x + d, y, -0.068], [a, 0.72, 0.01], { rot: [0, 0, -0.4] });
      }
      for (const [x, y, r] of [[0.72, 2.2, 0.17], [1, 2, 0.21], [1.27, 2.22, 0.14], [0.85, 1.82, 0.09], [1.18, 1.79, 0.07]]) p('esfera', '#8a5a34', [x, y, -0.06], [r, r, 0.025]); // lama
      p('caixa', '#7a4d2c', [0, 0.6, -0.12], [0.86, 1.2, 0.08]); p('bolinha', '#ffd23f', [0.29, 0.58, -0.05], 0.05); for (const x of [-1.2, 1.2]) p('caixa', '#7fd0ff', [x, 0.72, -0.13], [1.05, 0.78, 0.06]);
      for (let i = 0; i < 8; i++) p('caixa', i % 2 ? '#ffffff' : '#5b9bff', [-1.61 + i * 0.46, 1.24, 0.2], [0.46, 0.05, 0.66], { rot: [0.32, 0, 0] });
      // Andaime, balde de espuma e esponja
      p('caixa', '#c98f4e', [-1, 2.66, 0.42], [1.7, 0.09, 0.62]); p('cilindro', '#ff9f1c', [-1, 3.2, 0.7], [0.03, 1.6, 0.03], { rot: [0, 0, PI / 2] });
      for (const x of [-1.8, -0.2]) { p('cilindro', '#e9e2d0', [x, 3.55, 0.42], [0.022, 1.75, 0.022]); p('cilindro', '#ff9f1c', [x, 2.95, 0.7], [0.03, 0.55, 0.03]); p('caixa', '#8d99b3', [x, 4.42, 0.05], [0.09, 0.09, 0.9]); }
      p('tronco', '#4cc9f0', [-1.42, 2.88, 0.42], [0.18, 0.34, 0.18], { rot: [PI, 0, 0] }); for (const [x, y, r] of [[-1.5, 3.08, 0.11], [-1.34, 3.09, 0.12], [-1.42, 3.17, 0.1]]) p('esfera', '#ffffff', [x, y, 0.42], r);
      p('caixa', '#ffd23f', [-0.72, 2.83, 0.42], [0.42, 0.25, 0.26], { rot: [0, 0.3, 0] }); p('caixa', '#3fae4c', [-0.72, 2.98, 0.42], [0.42, 0.06, 0.26], { rot: [0, 0.3, 0] });
      for (const [x, y, z, r] of [[1.9, 1.7, 0.7, 0.2], [2.15, 2.5, 0.5, 0.13], [1.75, 3.1, 0.6, 0.1], [-2.2, 1.5, 0.7, 0.15], [-2.35, 2.3, 0.5, 0.1]]) { p('esfera', '#c9f1ff', [x, y, z], r); p('bolinha', '#ffffff', [x - r * 0.35, y + r * 0.4, z + r * 0.75], r * 0.24); } // bolhas
    },
    mansao(g) { // casarão torto com janelas acesas, um fantasma à janela e morcegos
      const p = SOR.pincel(g), { PI } = Math, P = '#8f74dc', E = '#7259bf', T = '#3d3470', L = '#ffe27a';
      p('caixa', P, [0, 1.45, -1.05], [2.7, 2.9, 1.5]); p('caixa', E, [0, 0.14, -1], [3, 0.28, 1.7]); p('caixa', E, [0, 2.92, -1.02], [2.95, 0.12, 1.7]); p('prisma', T, [0, 3.4, -1.05], [1.75, 0.95, 1.75]);
      for (const [l, h, a] of [[-1, 3.5, 0.05], [1, 3, -0.07]]) { // torres
        p('cilindro', E, [l * 1.55, h / 2, -0.75], [0.5, h, 0.5]); p('cilindro', T, [l * 1.55, h + 0.03, -0.75], [0.6, 0.1, 0.6]); p('cone', T, [l * 1.55 - a * 0.6, h + 0.65, -0.75], [0.62, 1.2, 0.62], { rot: [0, 0, a] }); p('bolinha', '#ffd23f', [l * 1.55 - a * 1.4, h + 1.28, -0.75], 0.08);
        p('caixa', L, [l * 1.55, h - 0.75, -0.26], [0.28, 0.5, 0.06], { luz: true }); p('caixa', T, [l * 1.55, h - 0.75, -0.225], [0.04, 0.5, 0.02]); p('caixa', T, [l * 1.55, h - 0.75, -0.225], [0.28, 0.04, 0.02]);
      }
      for (const [x, y, c] of [[-0.75, 2.1, L], [0.75, 2.1, '#5a4a9a'], [-0.8, 0.95, '#5a4a9a'], [0.8, 0.95, L]]) { p('caixa', '#ffffff', [x, y, -0.3], [0.62, 0.8, 0.06], { rot: [0, 0, x * 0.05] }); p('caixa', c, [x, y, -0.27], [0.48, 0.66, 0.06], { luz: c === L, rot: [0, 0, x * 0.05] }); if (c === L) { p('caixa', '#ffffff', [x, y, -0.23], [0.04, 0.66, 0.02]); p('caixa', '#ffffff', [x, y, -0.23], [0.48, 0.04, 0.02]); } }
      p('caixa', '#5b3524', [0, 0.72, -0.26], [0.72, 1.2, 0.08]); p('meia', '#5b3524', [0, 1.3, -0.26], [0.36, 0.3, 0.04]); p('bolinha', '#ffd23f', [0.22, 0.7, -0.19], 0.05); p('caixa', '#cfc6ee', [0, 0.06, 0.12], [1.1, 0.12, 0.6]); p('disco', L, [0, 2.3, -0.28], [0.2, 0.05, 0.2], { rot: [PI / 2, 0, 0], luz: true });
      // O fantasma à janela
      p('meia', '#ffffff', [0.76, 2.14, -0.14], [0.21, 0.27, 0.15]); p('cilindro', '#ffffff', [0.76, 1.99, -0.14], [0.21, 0.32, 0.15]); for (const l of [-1, 1]) { p('esfera', '#0d1430', [0.76 + l * 0.075, 2.2, 0], [0.035, 0.05, 0.02]); p('esfera', '#ffffff', [0.76 + l * 0.25, 1.9, -0.05], 0.08); } p('esfera', '#0d1430', [0.76, 2.07, 0.005], [0.04, 0.05, 0.02]);
      for (const [x, y, z, s] of [[-0.55, 4.3, -0.4, 1], [0.6, 4.55, -0.7, 0.75], [2.25, 3.95, -0.3, 0.8]]) { p('esfera', T, [x, y, z], 0.1 * s); for (const l of [-1, 1]) p('esfera', T, [x + l * 0.2 * s, y + 0.06 * s, z], [0.19 * s, 0.07 * s, 0.03], { rot: [0, 0, l * 0.45] }); }
      // Árvore seca, abóbora e cerca
      p('tronco', '#6b4a3a', [-2.35, 0.75, 0.1], [0.13, 1.5, 0.13], { rot: [0, 0, 0.1] }); for (const [x, y, a, h] of [[-2.65, 1.75, 0.8, 0.8], [-2.2, 1.8, -0.55, 0.9], [-2.45, 1.95, 0.15, 0.8]]) p('cone', '#6b4a3a', [x, y, 0.1], [0.06, h, 0.06], { rot: [0, 0, a] });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; p('esfera', i % 2 ? '#ff9f2e' : '#f58a1c', [1.25 + Math.cos(a) * 0.12, 0.24, 0.5 + Math.sin(a) * 0.1], [0.17, 0.23, 0.17]); } p('cilindro', '#4f8f3a', [1.25, 0.5, 0.5], [0.035, 0.12, 0.035]); for (const l of [-1, 1]) p('cone', L, [1.25 + l * 0.1, 0.3, 0.74], [0.05, 0.09, 0.02], { luz: true }); p('caixa', L, [1.25, 0.17, 0.76], [0.18, 0.04, 0.02], { luz: true });
      for (const l of [-1, 1]) for (let i = 0; i < 4; i++) { const x = l * (0.85 + i * 0.36) + (l > 0 ? 0.75 : 0); p('caixa', T, [x, 0.3, 0.75], [0.06, 0.6, 0.06]); p('cone', T, [x, 0.68, 0.75], [0.06, 0.16, 0.06]); if (i < 3) p('caixa', T, [x + l * 0.18, 0.4, 0.75], [0.36, 0.05, 0.03]); }
    },
    museu(g) { // fachada com colunas e escadas, e o dinossauro cá fora, em cima de um estrado
      const p = SOR.pincel(g), telhado = new THREE.CylinderGeometry(1, 1, 1, 3).rotateY(Math.PI / 3).rotateX(Math.PI / 2);
      telhado.userData.propria = true;
      for (let i = 0; i < 3; i++) p('caixa', i % 2 ? '#c3ccf2' : '#dfe5ff', [0, 0.07 + i * 0.14, 0.32 - i * 0.18], [4.9 - i * 0.2, 0.14, 2.2]);
      p('caixa', '#5d6fd0', [0, 1.5, -0.65], [4, 2.2, 0.7]); p('caixa', '#27326f', [0, 1.12, -0.28], [0.86, 1.4, 0.06]); p('caixa', '#ffcf4a', [0, 1.86, -0.27], [1.06, 0.1, 0.08]);
      for (const x of [-1.8, -0.75, 0.75, 1.8]) { p('cilindro', '#f2f4ff', [x, 1.5, 0.35], [0.17, 2.1, 0.17]); p('caixa', '#c3ccf2', [x, 0.52, 0.35], [0.48, 0.16, 0.48]); p('caixa', '#c3ccf2', [x, 2.52, 0.35], [0.48, 0.14, 0.48]); }
      p('caixa', '#dfe5ff', [0, 2.72, -0.1], [4.5, 0.26, 1.6]); p(telhado, '#c3ccf2', [0, 3.07, -0.1], [2.6, 0.85, 1.5]); p(telhado, '#7488f5', [0, 3.09, -0.02], [2.1, 0.62, 1.5]);
      p('disco', '#ffcf4a', [0, 3.05, 0.72], [0.24, 0.05, 0.24], { rot: [Math.PI / 2, 0, 0] });
      for (const s of [-1, 1]) { p('caixa', '#e0353b', [s * 1.27, 1.6, 0.2], [0.5, 1.5, 0.05]); p('caixa', '#ffcf4a', [s * 1.27, 1.6, 0.23], [0.3, 0.3, 0.05], { rot: [0, 0, Math.PI / 4] }); }
      const dino = SOR.galeria.dinossauro().g;
      p('disco', '#c3ccf2', [-3.7, 0.12, -0.5], [1.15, 0.24, 1.15]); p('disco', '#ffcf4a', [-3.7, 0.24, -0.5], [1.17, 0.05, 1.17]);
      dino.position.set(-3.7, 0.26, -0.4); dino.rotation.y = 0.75; dino.scale.setScalar(0.95);
      g.add(dino);
    },
    salada(g) { // bar de sumos com telhado de colmo, na areia
      const p = SOR.pincel(g);
      p('disco', '#ffe2a6', [0, 0.05, -0.1], [2.8, 0.1, 2.3]);
      for (const x of [-1.35, 1.35]) for (const z of [-1, 0.5]) p('cilindro', '#d9b35c', [x, 1.15, z], [0.07, 2.2, 0.07]);
      p('caixa', '#a5673f', [0, 0.5, 0.5], [2.9, 0.85, 0.45]); for (let i = 0; i < 9; i++) p('caixa', i % 2 ? '#ff8c5a' : '#fff3dc', [-1.28 + i * 0.32, 0.5, 0.74], [0.31, 0.83, 0.03]);
      p('caixa', '#e0a565', [0, 0.96, 0.5], [3.1, 0.08, 0.66]);
      p('cone', '#c9942f', [0, 2.62, -0.25], [2.35, 1, 1.75]); p('cone', '#e3b34f', [0, 2.85, -0.25], [1.7, 0.85, 1.25]);
      for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; p('cone', i % 2 ? '#e3b34f' : '#c9942f', [Math.sin(a) * 2.2, 2.08, -0.25 + Math.cos(a) * 1.62], [0.17, 0.4, 0.17], { rot: [Math.PI, 0, 0] }); }
      // Fruta em cima do balcão e meia melancia por cima do telhado
      [['laranja', -1.05], ['ananas', -0.6], ['maca', 0.72], ['limao', 1.05]].forEach(([tipo, x]) => { const f = SOR.frutas.criar(tipo); f.g.position.set(x, 1 + f.raio * (tipo === 'ananas' ? 1.45 : tipo === 'limao' ? 1.32 : 1), 0.55); f.g.scale.setScalar(1.15); g.add(f.g); });
      p('fatia', '#3fae4b', [0, 3.95, -0.2], [0.98, 0.9, 0.3]); p('fatia', '#e9ffd9', [0, 3.96, -0.16], [0.9, 0.8, 0.3]); p('fatia', '#ff4f62', [0, 3.97, -0.12], [0.82, 0.71, 0.3]);
      for (const [x, y] of [[-0.45, 3.78], [-0.15, 3.78], [0.15, 3.78], [0.45, 3.78], [-0.3, 3.52], [0, 3.52], [0.3, 3.52]]) p('esfera', '#20253f', [x, y, 0.17], [0.045, 0.075, 0.03]);
      SOR.ilhas.palmeira(p, -2.1, -0.9, 3, 0.8, 0.05); SOR.ilhas.palmeira(p, 2.15, -1.1, 2.6, -0.7, 0.05);
      p('esfera', '#ff5a5f', [1.95, 0.38, 0.95], 0.3); p('meia', '#ffffff', [1.95, 0.38, 0.95], [0.31, 0.31, 0.1], { rot: [0.4, 0.5, 0.3] });
    },
    maestro(g) { // concha acústica pequena, com arcos às cores, bateria e contrabaixo
      const p = SOR.pincel(g), T = (r, tubo) => { const geo = new THREE.TorusGeometry(r, tubo, 8, 32, Math.PI); geo.userData.propria = true; return geo; };
      p('disco', '#8a4f2a', [0, 0.1, -0.3], [2.7, 0.2, 2.1]); p('disco', '#e3a868', [0, 0.21, -0.3], [2.5, 0.03, 1.9]);
      ['#ffd23f', '#ff5a5f', '#ff8fc8', '#6fdc7c', '#4cc9f0'].forEach((c, i) => p(T(2.5 - i * 0.3, 0.17), c, [0, 0.2, -0.55 - i * 0.22]));
      const fundo = new THREE.CircleGeometry(1.5, 32, 0, Math.PI); fundo.userData.propria = true;
      p(fundo, '#7b4fd0', [0, 0.2, -1.6]);
      for (const [id, x, z, s] of [['bateria', -0.62, -0.5, 1], ['contrabaixo', 0.55, -0.45, 1]]) { const i = SOR.coreto.instrumento(id); i.position.set(x, 0.2, z); i.scale.setScalar(s); g.add(i); }
      p('disco', '#e0353b', [0, 0.3, 1.05], [0.45, 0.2, 0.45]);
    },
    baliza(g) { // meio relvado às riscas, baliza com rede, bola gigante e bandeirolas
      const p = SOR.pincel(g);
      for (let i = 0; i < 6; i++) p('caixa', i % 2 ? '#4fb53a' : '#79dc58', [-2 + i * 0.8, 0.05, 0.2], [0.8, 0.1, 3]);
      for (const l of [-1, 1]) {
        p('cilindro', '#ffffff', [l * 1.9, 1.35, -0.5], [0.08, 2.7, 0.08]); p('cilindro', '#dfe6f2', [l * 1.9, 1.35, -1.6], [0.04, 2.7, 0.04]);
        for (let i = 0; i < 7; i++) p('caixa', '#eef3fb', [l * 1.9, 0.2 + i * 0.4, -1.05], [0.025, 0.025, 1.1]);
        p('cilindro', '#ffffff', [l * 2.7, 1.9, 0.9], [0.045, 3.8, 0.045]); p('caixa', l < 0 ? '#ff5a5f' : '#4cc9f0', [l * 2.7 + 0.42, 3.45, 0.9], [0.8, 0.55, 0.04]);
      }
      p('cilindro', '#ffffff', [0, 2.7, -0.5], [0.08, 3.9, 0.08], { rot: [0, 0, Math.PI / 2] });
      for (let i = 0; i < 10; i++) p('caixa', '#eef3fb', [-1.71 + i * 0.38, 1.35, -1.6], [0.025, 2.7, 0.025]);
      for (let i = 0; i < 7; i++) p('caixa', '#eef3fb', [0, 0.2 + i * 0.4, -1.6], [3.8, 0.025, 0.025]);
      const bola = SOR.estadio.bola();
      bola.scale.setScalar(0.62); bola.position.set(0.5, 3.5, -0.3); bola.userData.flutuar = 3.6;
      g.add(bola);
    },
    ritmo(g) { // duas máquinas de arcada, um tapete de dança e uma estrela a flutuar
      const luz = (cor) => new THREE.MeshBasicMaterial({ color: cor });
      [[-1.05, '#35c759', '#2fd9ff', 0.16], [1.05, '#ff8a2b', '#ff5fa8', -0.16]].forEach(([x, cor, ecra, giro]) => {
        const m = new THREE.Group();
        m.add(malha(caixa, '#2b1766', 0, 0.55, 0, 1.3, 1.1, 1.1), malha(caixa, '#2b1766', 0, 1.5, -0.2, 1.3, 1.2, 0.7), malha(caixa, '#2b1766', 0, 2.35, 0, 1.3, 0.5, 1.1));
        for (const l of [-1, 1]) m.add(malha(caixa, cor, l * 0.7, 0.55, 0, 0.12, 1.14, 1.2), malha(caixa, cor, l * 0.7, 1.5, -0.2, 0.12, 1.3, 0.8), malha(caixa, cor, l * 0.7, 2.35, 0, 0.12, 0.6, 1.2));
        const painel = malha(caixa, cor, 0, 1.13, 0.4, 1.3, 0.08, 0.62); painel.rotation.x = 0.2;
        const vidro = malha(caixa, luz(ecra), 0, 1.62, 0.17, 1.06, 0.76, 0.04); vidro.rotation.x = -0.12;
        m.add(painel, vidro, malha(caixa, luz('#ffd23f'), 0, 2.35, 0.56, 1.16, 0.38, 0.04));
        for (let i = 0; i < 5; i++) m.add(malha(caixa, luz('#ffffff'), -0.38 + i * 0.19, 1.4 + [0.1, 0.2, 0.14, 0.26, 0.08][i], 0.21, 0.12, [0.1, 0.3, 0.18, 0.42, 0.06][i] + 0.1, 0.04));
        m.add(malha(cilindro, '#e8ecf5', -0.32, 1.32, 0.42, 0.03, 0.3, 0.03), malha(esfera, '#ff3b4e', -0.32, 1.5, 0.42, 0.11, 0.11, 0.11));
        ['#4cc9f0', '#ffd23f', '#ff8fc8'].forEach((c, i) => m.add(malha(cilindro, c, 0.02 + i * 0.22, 1.21, 0.42 + (i % 2) * 0.12, 0.09, 0.08, 0.09)));
        m.position.x = x; m.rotation.y = giro;
        g.add(m);
      });
      g.add(malha(caixa, '#3b2a8c', 0, 0.06, 1.75, 2.0, 0.12, 1.5));
      ['#ff5fa8', '#ffd23f', '#2fd9ff', '#ffd23f', '#a35bff', '#ffd23f', '#2fd9ff', '#ffd23f', '#ff5fa8'].forEach((cor, i) =>
        g.add(malha(caixa, luz(cor), -0.62 + (i % 3) * 0.62, 0.13, 1.28 + Math.floor(i / 3) * 0.47, 0.54, 0.03, 0.4)));
      const e = new THREE.Group();
      for (let i = 0; i < 5; i++) { const b = malha(cone, luz('#ffd23f'), Math.sin(i * 0.4 * Math.PI) * 0.24, Math.cos(i * 0.4 * Math.PI) * 0.24, 0, 0.16, 0.34, 0.1); b.rotation.z = -i * 0.4 * Math.PI; e.add(b); }
      e.add(malha(cilindro, luz('#ffd23f'), 0, 0, 0, 0.17, 0.12, 0.17)); e.children[5].rotation.x = Math.PI / 2;
      SOR.fundir(e, { volume: false });
      e.userData.flutuar = 3.25;
      g.add(e);
    },
  };

  /** Adereço de uma paragem: o que está parado fica numa só malha; o que flutua ou cai continua à parte. */
  function adereco(id) {
    const g = new THREE.Group();
    g.position.set(0, 0, -5.2);
    ADERECOS[id](g);
    const animados = g.children.filter((o) => o.userData.flutuar || o.userData.cair);
    g.remove(...animados);
    SOR.fundir(g, { volume: false });
    if (animados.length) g.add(...animados);
    g.userData.animados = animados;
    return g;
  }

  /* ======================= Componente ======================= */
  AFRAME.registerComponent('mundo-menu', {
    schema: {
      ativo: { type: 'boolean', default: false },
      controlo: { type: 'string', default: 'gestos', oneOf: ['gestos', 'comando'] },
    },

    init() {
      this.camaraEl = document.getElementById('camara');
      this.grupo = new THREE.Group();
      this.grupo.visible = false;
      this.el.object3D.add(this.grupo);
      this.construir();

      // Estado do carro (mantém-se entre visitas ao mapa)
      this.pos = new THREE.Vector3(PARTIDA, 0, 0);
      this.direcao = 0;      // ângulo (rad); 0 = virado para +x
      this.vel = 0;          // m/s no sentido para onde está virado (negativa só ao ressaltar num choque)
      this.zona = null;
      this.zonaBloqueada = null; // zona onde acabou de estar: só conta depois de sair dela
      this.paradoDesde = null;
      this.saltoAte = 0;
      this.ultimoChoque = 0;
      this.arranqueAte = 0;   // fumo mais escuro logo a seguir a arrancar
      this.aFundo = { sentido: 0, desde: 0 }; // há quanto tempo vai a fundo para o mesmo lado
      this.turbo = false;
      this.destino = null;    // x da paragem onde vai estacionar sozinho (gestos, ao largar o turbo)
      this.viragem = 0;       // rad/s (marcas mais fortes nas curvas)
      this.aceleracao = 0;    // m/s² (marcas mais fortes a arrancar/travar)

      this.entrada = { x: 0, y: 0, gestoDir: false, gestoEsq: false };
      this.aoComando = (e) => this.receberComando(e.detail);
      this.aoPose = (e) => this.receberPose(e.detail);
      document.addEventListener('sor-comando', this.aoComando);
      document.addEventListener('sor-pose', this.aoPose);
    },

    remove() {
      document.removeEventListener('sor-comando', this.aoComando);
      document.removeEventListener('sor-pose', this.aoPose);
    },

    update(antigo) {
      if (this.data.ativo && !antigo.ativo) this.mostrar();
      if (!this.data.ativo && antigo.ativo) this.esconder();
    },

    /* ---------------- Construção da ilha ---------------- */
    construir() {
      const g = this.grupo;
      const C = cfg();
      const [xMin, xMax] = C.LIMITES.x;
      const meioX = (xMin + xMax) / 2;
      // Obstáculos para o carro: círculos { x, z, r } (árvores, arbustos, adereços)
      this.obstaculos = [];

      // Terreno até ao horizonte: relva, colinas, montanhas, lago e floresta ao longe
      this.terreno = SOR.cenario.terreno(C.LIMITES);
      g.add(this.terreno);
      // Céu do mapa (degradê, nuvens e sol desenhado; não muda a luz)
      this.ceu = SOR.cenario.ceu({ horizonte: C.NEVOEIRO.cor });
      g.add(this.ceu.grupo);
      // O que está parado vai para blocos de BLOCO × BLOCO metros, cada um fundido numa só
      // malha no fim: poucos desenhos, e os blocos fora do ecrã nem são desenhados.
      const BLOCO = 14, blocos = new Map();
      const parado = (o, x, z = 0) => {
        const k = `${Math.floor(x / BLOCO)},${Math.floor(z / BLOCO + 0.5)}`;
        if (!blocos.has(k)) blocos.set(k, new THREE.Group());
        blocos.get(k).add(o);
      };
      // Estrada principal (continua para lá da área de jogo) com risca tracejada
      g.add(malha(caixa, '#4a4e69', meioX, 0.01, 0, 260, 0.02, 3.2));
      for (let x = meioX - 128; x <= meioX + 128; x += 2) parado(malha(caixa, '#ffffff', x, 0.025, 0, 1.0, 0.01, 0.12), x);
      g.add(malha(caixa, '#ffffff', meioX, 0.025, 1.5, 260, 0.01, 0.08));
      g.add(malha(caixa, '#ffffff', meioX, 0.025, -1.5, 260, 0.01, 0.08));
      // Marcas dos pneus (canvas transparente por cima da estrada)
      this.marcas = new SOR.cenario.Marcas(xMin - 4, xMax + 4, -1.6, 1.6, 20);
      g.add(this.marcas.malha);
      // Marcas na relva: relva pisada (verde-acastanhado), abaixo da estrada e apagam-se mais devagar
      const [zMinM, zMaxM] = C.LIMITES.z;
      this.marcasRelva = new SOR.cenario.Marcas(xMin - 3, xMax + 3, zMinM - 3, zMaxM + 3, 12,
        { altura: 0.008, cor: '74,92,38', apagar: 0.02 });
      g.add(this.marcasRelva.malha);

      // Paragens: círculo colorido na estrada + placa + adereço atrás
      this.zonas = ZONAS.map((z) => {
        const zg = new THREE.Group();
        zg.position.set(z.x, 0, 0);
        const disco = malha(cilindro, z.cor, 0, 0.03, 0, cfg().RAIO_ZONA * 0.75, 0.02, cfg().RAIO_ZONA * 0.75);
        zg.add(disco);
        const anel = new THREE.Mesh(new THREE.RingGeometry(cfg().RAIO_ZONA * 0.75, cfg().RAIO_ZONA * 0.88, 32),
          new THREE.MeshBasicMaterial({ color: '#ffffff' }));
        anel.rotation.x = -Math.PI / 2; anel.position.y = 0.05;
        zg.add(anel);
        const p = placa(z.nome, z.bloqueada ? 'EM BREVE' : z.id === SOR.carteira.jogoDoDia ? '★ MOEDAS ×2 ★' : null, z.cor);
        p.position.set(0, 0, -2.4);
        zg.add(p);
        const ad = adereco(z.id);
        zg.add(ad);
        this.obstaculos.push({ x: z.x, z: -5.2, r: 1.9, cor: z.cor }); // o carro não atravessa o adereço
        if (z.id === 'garagem') this.obstaculos.push({ x: z.x - 2.6, z: -5.4, r: 1.1, cor: '#7b3fe4' }); // nem a loja
        g.add(zg);
        return { ...z, grupo: zg, anel, adereco: ad };
      });

      // Comboio, moinho, animais, gente e moedas
      this.vida = SOR.vida.criar({ limites: C.LIMITES, lago: this.terreno.userData.lago, zonas: ZONAS, obstaculos: this.obstaculos });
      g.add(this.vida.g);

      // Ponto de partida
      g.add(malha(caixa, '#ffffff', PARTIDA, 0.03, 0, 0.12, 0.01, 3.0));

      // Árvores e arbustos variados (com colisão), longe da estrada e das paragens
      const [zMin, zMax] = C.LIMITES.z;
      const livre = (x, z, r) =>
        Math.abs(z) > 3 &&                                                           // fora da estrada
        ZONAS.every((zz) => !(Math.abs(zz.x - x) < 5 && z < -1 && z > -8.5)) &&      // não tapa placas/adereços
        this.obstaculos.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 1.2);
      let tentativas = 0, plantas = 0;
      while (plantas < C.PLANTAS && tentativas++ < 1500) {
        const x = xMin - 2 + Math.random() * (xMax - xMin + 4);
        const z = zMin - 2 + Math.random() * (zMax - zMin + 4);
        // a sul da estrada (entre a câmara e o carro) só plantas baixas, para não tapar o carro
        const p = SOR.cenario.plantaAleatoria(z > 0);
        const escala = (p.pequena ? 1.1 : 1.35) * (0.8 + Math.random() * 0.4);
        if (!livre(x, z, p.r * escala)) continue;
        p.g.position.set(x, 0, z);
        p.g.scale.setScalar(escala);
        parado(p.g, x, z);
        this.obstaculos.push({ x, z, r: p.r * escala, cor: p.pequena ? '#3f8f4f' : '#1f6b40' });
        plantas++;
      }
      const flores = ['#ff5a5f', '#ffd23f', '#ffffff', '#c77dff'];
      for (let i = 0; i < 110; i++) {
        const x = xMin + Math.random() * (xMax - xMin), z = (Math.random() < 0.5 ? 1 : -1) * (2.4 + Math.random() * (zMax - 2));
        parado(malha(esfera, flores[i % 4], x, 0.06, z, 0.09, 0.09, 0.09), x, z);
      }
      for (const b of blocos.values()) g.add(SOR.fundir(b, { volume: false }));

      this.trocarCarro();
      this.atualizarPodio();
      this.criarFumo();
    },

    /** O pódio do mapa tem sempre os três primeiros de agora. */
    atualizarPodio() {
      const z = this.zonas.find((x) => x.id === 'ranking');
      const quem = JSON.stringify(SOR.ranking.tabela('geral').slice(0, 3).map((l) => [l.personagem, l.usa]));
      if (this.noPodio && this.noPodio !== quem) {
        z.grupo.remove(z.adereco);
        SOR.libertar(z.adereco);
        z.adereco = adereco('ranking');
        z.grupo.add(z.adereco);
      }
      this.noPodio = quem;
    },

    /** Põe no mapa o carro escolhido, com a personagem escolhida ao volante (carros.js). */
    trocarCarro() {
      const carro = SOR.carros.atual, quem = SOR.personagens.atual, usa = SOR.acessorios.usados;
      if (this.carro) {
        if (this.carro.userData.chave === SOR.carros.chave(carro, quem, usa)) return;
        this.grupo.remove(this.carro);
        SOR.libertar(this.carro);
      }
      this.carro = SOR.carros.criar(carro, quem, usa);
      this.carro.add(sombra(2.0, 1.2));
      this.grupo.add(this.carro);
    },

    /* ---------------- Fumo do escape ----------------
     * Um "monte" de bolinhas reaproveitadas: cada uma nasce no tubo de escape,
     * sobe, cresce e desaparece. Sai mais fumo quanto mais depressa o carro vai
     * (e de vez em quando com o carro parado, como um motor ao ralenti). */
    criarFumo() {
      const geo = new THREE.SphereGeometry(1, 10, 8);
      this.fumo = [];
      for (let i = 0; i < 40; i++) {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#e9ecef', transparent: true, opacity: 0, depthWrite: false }));
        m.visible = false;
        m.userData = { vida: 0, duracao: 1, vel: new THREE.Vector3() };
        this.grupo.add(m);
        this.fumo.push(m);
      }
      this.proximoFumo = 0;
    },

    soltarFumo(agora) {
      const p = this.fumo.find((m) => !m.visible);
      if (!p) return;
      // Posição do tubo de escape (atrás, à direita) em coordenadas do mundo
      const tubo = this.carro.localToWorld(new THREE.Vector3(...this.carro.userData.tubo));
      this.grupo.worldToLocal(tubo);
      p.position.copy(tubo);
      const tras = new THREE.Vector3(-Math.cos(this.direcao), 0, Math.sin(this.direcao));
      p.userData.vel.copy(tras.multiplyScalar(0.8 + this.vel * 0.15))
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.7 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4));
      p.userData.vida = 0;
      p.userData.duracao = 700 + Math.random() * 500;
      p.userData.escuro = this.vel > cfg().VEL_MAX * 0.7 || agora < this.arranqueAte;
      p.material.color.set(this.turbo ? ['#ffd23f', '#ff9a3c', '#ff5a5f'][Math.floor(Math.random() * 3)] : p.userData.escuro ? '#9aa0a6' : '#e9ecef');
      p.visible = true;
    },

    animarFumo(dt, agora) {
      const s = dt / 1000;
      // Ritmo: ao ralenti uma baforada a cada ~0,5 s; a andar, até 25 por segundo
      const rapidez = Math.abs(this.vel);
      const intervalo = rapidez > 0.3 ? Math.max(40, 160 - rapidez * 18) : 480;
      if (agora >= this.proximoFumo) { this.soltarFumo(agora); this.proximoFumo = agora + intervalo; }
      for (const p of this.fumo) {
        if (!p.visible) continue;
        const u = p.userData;
        u.vida += dt;
        const k = u.vida / u.duracao;
        if (k >= 1) { p.visible = false; continue; }
        p.position.addScaledVector(u.vel, s);
        u.vel.multiplyScalar(1 - 1.5 * s); // abranda no ar
        p.scale.setScalar(0.12 + k * 0.5);
        p.material.opacity = (u.escuro ? 0.75 : 0.6) * (1 - k);
      }
    },

    /** Distância (até à superfície) de um ponto a um obstáculo: círculo {r} ou caixa {hx, hz}. */
    distanciaA(o, x, z) {
      if (o.r !== undefined) return Math.hypot(x - o.x, z - o.z) - o.r;
      const dx = Math.max(Math.abs(x - o.x) - o.hx, 0), dz = Math.max(Math.abs(z - o.z) - o.hz, 0);
      return Math.hypot(dx, dz);
    },

    /**
     * Colisões melhores: o carro é visto como DOIS círculos (frente e trás), por isso
     * bate com a frente, com a traseira ou de lado, como um carro comprido.
     * Para cada contacto, o carro é empurrado para fora; depois a velocidade perde a
     * parte que "entra" no obstáculo e ressalta um pouco (coeficiente RESSALTO):
     * se bater de raspão desliza ao longo dele, se bater de frente recua.
     */
    colidir() {
      const RAIO = 0.55, AFASTAMENTO = 0.5, RESSALTO = 0.35;
      const fx = Math.cos(this.direcao), fz = -Math.sin(this.direcao);
      const normal = new THREE.Vector2();
      let bateu = false;
      for (let iter = 0; iter < 2; iter++) {
        for (const lado of [AFASTAMENTO, -AFASTAMENTO]) {
          for (const o of this.obstaculos) {
            const cx = this.pos.x + fx * lado, cz = this.pos.z + fz * lado;
            // ponto do obstáculo mais perto do círculo do carro
            let qx, qz, raioO = 0;
            if (o.r !== undefined) { qx = o.x; qz = o.z; raioO = o.r; } else {
              qx = SOR.utils.limitar(cx, o.x - o.hx, o.x + o.hx);
              qz = SOR.utils.limitar(cz, o.z - o.hz, o.z + o.hz);
            }
            let dx = cx - qx, dz = cz - qz;
            let d = Math.hypot(dx, dz);
            const pen = raioO + RAIO - d;
            if (pen <= 0) continue;
            if (d < 1e-4) { dx = this.pos.x - o.x; dz = this.pos.z - o.z; d = Math.hypot(dx, dz) || 1; }
            this.pos.x += (dx / d) * pen;
            this.pos.z += (dz / d) * pen;
            normal.x += dx / d; normal.y += dz / d;
            bateu = true;
          }
        }
      }
      if (!bateu) return;
      normal.normalize();
      // Velocidade do carro no chão → tira a parte que vai contra o obstáculo
      let vx = fx * this.vel, vz = fz * this.vel;
      const vn = vx * normal.x + vz * normal.y;
      if (vn < 0) {
        vx -= (1 + RESSALTO) * vn * normal.x;
        vz -= (1 + RESSALTO) * vn * normal.y;
        this.vel = vx * fx + vz * fz; // pode ficar negativa: o carro recua um bocadinho
        const agora = performance.now();
        if (-vn > 2.2 && agora > this.ultimoChoque + 600) {
          this.ultimoChoque = agora;
          this.saltoAte = agora + 250;
          if (SOR.audio) SOR.audio.tocar('pow');
          this.gritar('toque', 'TOINC!');
          emitir({ tipo: 'choque' });
        }
      }
    },

    /* ---------------- Marcas dos pneus na estrada ---------------- */
    animarMarcas(agora) {
      const c = Math.cos(this.direcao), sn = Math.sin(this.direcao);
      const rodas = this.carro.userData.rodas.map(({ x: lx, z: lz }) =>
        [this.pos.x + lx * c + lz * sn, this.pos.z - lx * sn + lz * c]);
      const rapidez = Math.abs(this.vel);
      // marcas mais fortes ao arrancar/travar a fundo e nas curvas apertadas
      const forca = Math.min(0.7, 0.32 + Math.abs(this.aceleracao || 0) * 0.03 + Math.abs(this.viragem || 0) * 0.05 * rapidez / 4);
      if (this.rodasAntes && rapidez > 0.2) {
        rodas.forEach(([x, z], i) => {
          const [xa, za] = this.rodasAntes[i];
          if (Math.hypot(x - xa, z - za) >= 1.5) return;
          const f = this.carro.userData.rodas[i].x < 0 ? forca : forca * 0.6; // as de trás marcam mais
          // na estrada: borracha escura; fora dela: relva pisada (um pouco mais larga)
          if (Math.abs(z) < 1.6 && Math.abs(za) < 1.6) this.marcas.marca(xa, za, x, z, 0.2, f);
          else this.marcasRelva.marca(xa, za, x, z, 0.26, Math.min(0.6, f + 0.1));
        });
      }
      this.rodasAntes = rodas;
      this.marcas.atualizar(agora);
      this.marcasRelva.atualizar(agora);
    },

    /* ---------------- Mini-mapa ---------------- */
    desenharMinimapa(tempo) {
      if (tempo - (this.ultimoMinimapa || 0) < 32) return; // ~30× por segundo chega
      this.ultimoMinimapa = tempo;
      const cv = document.getElementById('minimapa');
      if (!cv) return;
      SOR.cenario.desenharMinimapa(cv, {
        limites: cfg().LIMITES, zonas: this.zonas, obstaculos: this.obstaculos,
        lago: this.terreno.userData.lago, zonaAtual: this.zona, tempo,
        carro: { x: this.pos.x, z: this.pos.z, direcao: this.direcao }, vida: this.vida,
      });
      const leg = document.getElementById('minimapa-legenda');
      if (leg) leg.textContent = this.zona ? `📍 ${this.zona.nome}` : '📍 A conduzir…';
    },

    /* ---------------- Mostrar / esconder ---------------- */
    mostrar() {
      const C = cfg();
      const cam = this.camaraEl;
      this.vistaOriginal = {
        posicao: cam.object3D.position.clone(),
        rotacao: cam.object3D.quaternion.clone(),
        fov: cam.getAttribute('camera').fov,
        fog: { ...this.el.sceneEl.getAttribute('fog') },
      };
      cam.setAttribute('camera', 'fov', C.CAMARA_FOV);
      // near maior = mais precisão de profundidade (sem "tremer" entre estrada, riscas e marcas)
      this.vistaOriginal.near = cam.getAttribute('camera').near;
      this.vistaOriginal.far = cam.getAttribute('camera').far;
      cam.setAttribute('camera', { near: 0.3, far: 700 });
      this.el.sceneEl.setAttribute('fog', { near: C.NEVOEIRO.perto, far: C.NEVOEIRO.longe, color: C.NEVOEIRO.cor });
      this.grupo.visible = true;
      this.trocarCarro();
      this.atualizarPodio();
      this.vida.aoEntrar(this.pos.x);
      this.ligarSonsParagens(true);
      this.vel = 0;
      this.entrada.x = this.entrada.y = 0;
      this.zonaBloqueada = this.zonaEm(this.pos); // não entra logo na zona de onde veio
      this.paradoDesde = null;
      this.rodasAntes = null;
      this.foco = null;
      this.posicionarCamara(1000);
      this.atualizarZona(true);
    },

    esconder() {
      this.grupo.visible = false;
      this.ligarSonsParagens(false);
      const v = this.vistaOriginal;
      if (v) {
        this.camaraEl.object3D.position.copy(v.posicao);
        this.camaraEl.object3D.quaternion.copy(v.rotacao);
        this.camaraEl.setAttribute('camera', { fov: v.fov, near: v.near, far: v.far });
        this.el.sceneEl.setAttribute('fog', v.fog);
      }
    },

    /**
     * Som posicional das paragens (som-3d.js): cada paragem tem um som em ciclo, posto
     * atrás da placa. Como o "ouvinte" anda com a câmara, ao conduzir ouve-se mais a
     * paragem de que o carro se aproxima, e do lado em que ela está.
     */
    ligarSonsParagens(ligar) {
      if (!SOR.som3d) return;
      if (ligar && !this.sonsParagens) {
        const mapa = SOR.config.SOM.POSICIONAL.MAPA;
        this.sonsParagens = this.zonas.filter((z) => mapa[z.id])
          .map((z) => SOR.som3d.criar(mapa[z.id], { pai: this.el, posicao: [z.x, 1.2, -4.5] }));
      }
      for (const el of this.sonsParagens || []) {
        if (ligar) SOR.som3d.tocar(el); else SOR.som3d.parar(el);
      }
    },

    /* ---------------- Entradas ---------------- */
    receberComando(m) {
      if (!this.data.ativo || this.data.controlo !== 'comando') return;
      if (m.tipo === 'comando') { this.entrada.x = m.x; this.entrada.y = m.y; }
      if (m.tipo === 'botao' && m.botao === 'a') this.entrar();
      if (m.tipo === 'botao' && m.botao === 'b') this.buzinar();
    },

    receberPose({ analise }) {
      if (!this.data.ativo || this.data.controlo !== 'gestos') return;
      this.entrada.gestoDir = SOR.poses.verificarPose(analise, 'bracoDirLado');
      this.entrada.gestoEsq = SOR.poses.verificarPose(analise, 'bracoEsqLado');
    },

    /** Teclado (para testar no PC): setas conduzem, Enter entra, Espaço buzina. */
    teclado(teclas) { this.teclas = teclas; },

    entrar() {
      if (!this.zona) return;
      if (this.zona.bloqueada) {
        this.gritar('bloqueado', 'EM BREVE!');
        this.saltoAte = performance.now() + 300;
        return;
      }
      emitir({ tipo: 'entrar', zona: this.zona });
    },

    /** Põe o carro parado numa paragem (escolhida na lista de todos os jogos). Devolve a paragem. */
    estacionar(id) {
      const z = this.zonas.find((x) => x.id === id);
      this.pos.set(z.x, 0, 0);
      this.direcao = this.vel = 0;
      return z;
    },
    buzinar() {
      this.saltoAte = performance.now() + 300;
      this.gritar('buzina', 'BIP BIP!');
      this.vida.buzina(this.pos.x, this.pos.z);
      emitir({ tipo: 'buzina' });
    },

    /** Mensagem grande por cima do carro (mensagens.js). */
    gritar(tipo, texto) {
      const { x, z } = this.pos;
      document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, pos: { x, y: 2.4, z } } }));
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!this.data.ativo || !dt) return;
      dt = Math.min(dt, 100);
      const s = dt / 1000;
      const C = cfg();
      const agora = performance.now();
      const t = this.teclas || {};

      // Cada carro conduz-se à sua maneira (carros.js); fora da estrada a velocidade muda
      const K = this.carro.userData.conducao;
      const naRelva = Math.abs(this.pos.z) > 1.7 ? K.relva : 1;
      const virar = C.VIRAGEM * K.viragem * s;

      let velAlvo = 0, sentido = 0; // sentido: 0 = não vai a fundo
      if (this.data.controlo === 'comando') {
        // Joystick (ou setas): direção no chão; cima = para longe da câmara (−z)
        let jx = this.entrada.x, jy = this.entrada.y;
        if (t.ArrowLeft) jx = -1; if (t.ArrowRight) jx = 1;
        if (t.ArrowUp) jy = 1; if (t.ArrowDown) jy = -1;
        const forca = Math.min(1, Math.hypot(jx, jy));
        if (forca > 0.15) {
          const alvo = Math.atan2(jy, jx);
          let d = alvo - this.direcao;
          d = Math.atan2(Math.sin(d), Math.cos(d)); // caminho mais curto
          this.direcao += SOR.utils.limitar(d, -virar, virar);
          // Só acelera a fundo quando já está quase virado para onde se quer ir
          if (forca > 0.94 && naRelva === 1) sentido = Math.cos(alvo) > 0.9 ? 1 : Math.cos(alvo) < -0.9 ? -1 : 0;
          velAlvo = forca * C.VEL_MAX * K.vel * naRelva * Math.max(0.25, Math.cos(d)) * (this.ligarTurbo(sentido, agora) ? C.TURBO.COMANDO : 1);
        }
      } else {
        // Gestos: braço direito → direita (+x), esquerdo → esquerda; só pela estrada
        const dir = (this.entrada.gestoDir || t.ArrowRight ? 1 : 0) - (this.entrada.gestoEsq || t.ArrowLeft ? 1 : 0);
        if (dir !== 0) {
          const alvo = dir > 0 ? 0 : Math.PI;
          let d = Math.atan2(Math.sin(alvo - this.direcao), Math.cos(alvo - this.direcao));
          this.direcao += SOR.utils.limitar(d, -virar, virar);
          sentido = dir;
          this.destino = null;
          velAlvo = C.VEL_GESTOS * K.vel * Math.max(0.2, Math.cos(d)) * (this.ligarTurbo(sentido, agora) ? C.TURBO.GESTOS : 1);
        } else {
          if (this.turbo) this.destino = this.paragemPerto();
          velAlvo = this.velParaEstacionar();
        }
        this.pos.z += (0 - this.pos.z) * SOR.utils.fatorSuavizacao(dt, 200); // volta ao meio da estrada
      }

      if (!sentido) this.ligarTurbo(0, agora);

      // Acelerar / travar suavemente (ao arrancar sai uma baforada mais escura)
      if (Math.abs(this.vel) < 0.3 && velAlvo > 1) this.arranqueAte = agora + 350;
      const direcaoAntes = this.direcao, velAntes = this.vel;
      const dv = velAlvo - this.vel, rapido = this.vel > C.VEL_MAX * K.vel || (this.vel > 0 && this.destino !== null);
      this.vel += SOR.utils.limitar(dv, -(rapido ? C.TURBO.TRAVAO : C.ACELERACAO * K.acel) * s, C.ACELERACAO * K.acel * s);
      this.pos.x += Math.cos(this.direcao) * this.vel * s;
      this.pos.z -= Math.sin(this.direcao) * this.vel * s;
      this.pos.x = SOR.utils.limitar(this.pos.x, C.LIMITES.x[0], C.LIMITES.x[1]);
      this.pos.z = SOR.utils.limitar(this.pos.z, C.LIMITES.z[0], C.LIMITES.z[1]);
      if (this.pos.x === C.LIMITES.x[0] || this.pos.x === C.LIMITES.x[1]) this.vel *= 0.5;

      // Carro: posição, direção, rodas a girar, pequeno salto (buzina) e balanço ao virar
      this.colidir();
      let dDir = this.direcao - direcaoAntes;
      dDir = Math.atan2(Math.sin(dDir), Math.cos(dDir));
      this.viragem += (dDir / s - this.viragem) * 0.3;
      this.aceleracao += ((this.vel - velAntes) / s - this.aceleracao) * 0.3;
      this.carro.position.copy(this.pos);
      this.carro.rotation.y = this.direcao;
      for (const r of this.carro.userData.rodas) r.gira.rotation.y -= this.vel * s / r.raio;
      const salto = agora < this.saltoAte ? Math.sin((1 - (this.saltoAte - agora) / 300) * Math.PI) * 0.35 : 0;
      const { corpo, condutor } = this.carro.userData;
      corpo.position.y = salto + Math.abs(Math.sin(tempo / 90)) * 0.02 * Math.min(1, Math.abs(this.vel));
      // A carroçaria inclina-se nas curvas e levanta o nariz a arrancar; o condutor acompanha
      const curva = SOR.utils.limitar(this.viragem * Math.abs(this.vel) * 0.008, -0.16, 0.16);
      const arranque = SOR.utils.limitar(this.aceleracao * 0.007, -0.09, 0.09);
      corpo.rotation.x += (curva - corpo.rotation.x) * SOR.utils.fatorSuavizacao(dt, 90);
      corpo.rotation.z += (arranque - corpo.rotation.z) * SOR.utils.fatorSuavizacao(dt, 90);
      condutor.rotation.x = -corpo.rotation.x * 1.8;
      condutor.rotation.z = corpo.rotation.z * 2.5;

      this.animarAderecos(tempo);
      this.vida.animar(dt, tempo, { x: this.pos.x, z: this.pos.z, vel: this.vel });
      this.posicionarCamara(dt);
      this.animarFumo(dt, agora);
      this.animarMarcas(agora);
      if (this.terreno.userData.animar) this.terreno.userData.animar(tempo); // água do lago
      this.ceu.animar(dt, this.camaraEl.object3D.position);
      this.desenharMinimapa(tempo);
      this.atualizarZona(false); // no fim: pode começar um jogo, e a câmara passa a ser dele
    },

    /** Conta o tempo a fundo para o mesmo lado; devolve true com o turbo ligado. */
    ligarTurbo(sentido, agora) {
      if (sentido !== this.aFundo.sentido) this.aFundo = { sentido, desde: agora };
      const antes = this.turbo;
      this.turbo = sentido !== 0 && agora - this.aFundo.desde > cfg().TURBO.ESPERA_MS;
      if (this.turbo && !antes) { this.gritar('turbo', 'TURBO!'); this.arranqueAte = agora + 400; }
      return this.turbo;
    },

    /** Ao largar o braço em turbo: a paragem mais perto do sítio onde o carro ia conseguir parar
     *  (pode ter acabado de passar por ela: a câmara demora a ver o braço a descer). */
    paragemPerto() {
      const ate = this.pos.x + Math.sign(Math.cos(this.direcao)) * this.vel * this.vel / (2 * cfg().TURBO.TRAVAO);
      const perto = this.zonas.reduce((a, z) => (Math.abs(z.x - ate) < Math.abs(a.x - ate) ? z : a));
      return Math.abs(perto.x - ate) < 5.5 ? perto.x : null;
    },

    /** Velocidade para chegar certinho à paragem escolhida, de frente ou de marcha atrás (0 sem destino). */
    velParaEstacionar() {
      if (this.destino === null) return 0;
      const falta = (this.destino - this.pos.x) * Math.sign(Math.cos(this.direcao));
      if (Math.abs(falta) < 0.12) { this.destino = null; return 0; }
      if (falta < 0) return Math.max(-4, falta * 3 - 0.4);
      const C = cfg();
      return Math.min(C.VEL_GESTOS * C.TURBO.GESTOS, Math.sqrt(1.4 * C.TURBO.TRAVAO * falta), 0.4 + falta * 5);
    },

    zonaEm(p) {
      let melhor = null;
      for (const z of this.zonas) {
        const d = Math.hypot(p.x - z.x, p.z);
        if (d < cfg().RAIO_ZONA && (!melhor || d < melhor.d)) melhor = { z, d };
      }
      return melhor ? melhor.z : null;
    },

    /** Deteta a entrada/saída de zonas e, nos gestos, conta o tempo parado. */
    atualizarZona(forcar) {
      const z = this.zonaEm(this.pos);
      if (z !== this.zona || forcar) {
        this.zona = z;
        this.paradoDesde = null;
        if (this.zonaBloqueada && z !== this.zonaBloqueada) this.zonaBloqueada = null;
        emitir({ tipo: 'zona', zona: z });
        this.mostrarPlaca();
      }
      // Anel da zona a "pulsar" quando o carro está lá
      for (const zz of this.zonas) {
        const k = zz === z ? 1 + Math.sin(performance.now() / 150) * 0.06 : 1;
        zz.anel.scale.set(k, k, 1);
      }
      if (this.data.controlo !== 'gestos' || !z || z.bloqueada || z === this.zonaBloqueada) { this.progresso(0); return; }
      const agora = performance.now();
      if (Math.abs(this.vel) < 0.25) {
        if (this.paradoDesde === null) this.paradoDesde = agora;
        const p = Math.min(1, (agora - this.paradoDesde) / cfg().TEMPO_PARADO_MS);
        this.progresso(p);
        if (p >= 1) { this.paradoDesde = null; this.zonaBloqueada = z; this.entrar(); }
      } else {
        this.paradoDesde = null;
        this.progresso(0);
      }
    },

    /* ---------------- Placa HTML (nome da zona e o que fazer) ---------------- */
    mostrarPlaca() {
      const el = document.getElementById('placa-mapa');
      if (!el) return;
      const z = this.zona;
      el.classList.toggle('escondido', !z);
      if (!z) return;
      el.style.setProperty('--cor-zona', z.cor);
      document.getElementById('placa-nome').textContent = z.nome;
      const { melhor, estrelas } = SOR.recordes.resumo(z.id);
      document.getElementById('placa-nota').textContent = melhor ? `${'★'.repeat(estrelas)}${'☆'.repeat(3 - estrelas)} Recorde: ${melhor} pontos` : '';
      document.getElementById('placa-desc').textContent = z.bloqueada ? 'Em breve!' : z.desc + (z.id === SOR.carteira.jogoDoDia ? '. Hoje dá moedas a dobrar!' : '');
      document.getElementById('placa-acao').textContent = z.bloqueada ? ''
        : this.data.controlo === 'comando' ? 'Carrega em ENTRAR no telemóvel'
        : z === this.zonaBloqueada ? 'Anda um pouco e volta para entrar outra vez'
        : 'Fica parado aqui para entrar';
    },

    progresso(p) {
      const el = document.getElementById('placa-progresso');
      if (el) el.style.width = `${Math.round(p * 100)}%`;
    },

    animarAderecos(tempo) {
      for (const z of this.zonas) {
        z.adereco.userData.animados.forEach((o) => {
          if (o.userData.flutuar) { o.position.y = o.userData.flutuar + Math.sin(tempo / 400) * 0.15; o.rotation.y = tempo / 900; }
          if (o.userData.cair) o.position.y = 2.2 - (((tempo / 1000) + o.userData.cair.fase) % 1) * 2.1;
        });
      }
    },

    posicionarCamara(dt) {
      const cam = this.camaraEl.object3D;
      const C = cfg();
      // Olha bem para lá do carro: com a câmara mais baixa vê-se o horizonte e o céu
      const focoAlvo = new THREE.Vector3(this.pos.x, 0, this.pos.z - C.CAMARA_FOCO_FRENTE);
      const posAlvo = focoAlvo.clone().add(new THREE.Vector3(...C.CAMARA_DESLOCAMENTO));
      if (!this.foco) { this.foco = focoAlvo.clone(); cam.position.copy(posAlvo); }
      const k = SOR.utils.fatorSuavizacao(dt, 180);
      this.foco.lerp(focoAlvo, k);
      cam.position.lerp(posAlvo, k);
      // (o mesmo truque da Rua Maluca: a câmara olha para −z)
      cam.lookAt(cam.position.clone().multiplyScalar(2).sub(this.foco));
    },
  });

  SOR.mundo = { ZONAS };
})();
