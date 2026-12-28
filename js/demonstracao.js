/*
 * demonstracao.js — O jogo a jogar-se sozinho (index.html?demo).
 *
 * Porquê: ver alguém jogar explica mais do que qualquer texto. Serve para três coisas:
 *   - no ecrã inicial, se durante um minuto não aparecer ninguém, começa a passar uma demonstração, como nas máquinas de jogos
 *     dos cafés (aEspera, em baixo). Mexer no rato, carregar numa tecla ou levantar as mãos traz o jogo de volta;
 *   - para mostrar o projeto numa apresentação ou num lar, sem ninguém ter de jogar;
 *   - para filmar o vídeo do trabalho: ?demo=muro,voo,baliza&segundos=8 escolhe os jogos e o tempo de cada um.
 *
 * Quem joga é um jogador artificial. Vê o que está a acontecer no jogo e mexe um corpo inventado, com os pontos do MoveNet: a
 * partir daí é tudo a sério, com as regras e as falhas de sempre. Nesta página não se guarda nada (nem recordes, nem moedas,
 * nem minutos de exercício) e a câmara não se liga. Com ?demo&manequim, o corpo inventado é desenhado em frente de uma câmara a
 * fingir e é o MoveNet que tem de o ver (manequim.js).
 */
SOR.demo = (function () {
  const params = new URLSearchParams(location.search), ativa = params.has('demo');
  const { min, max, abs, sign, hypot, atan2, sqrt, exp, floor, PI } = Math;
  // Nada do que aqui se faz pode ficar guardado: seriam recordes e exercício de ninguém
  if (ativa) Storage.prototype.setItem = () => {};

  /* ======================= O jogador artificial ======================= */
  const componente = (id) => document.getElementById(`jogo-${id}`).components[`jogo-${id}`];
  const tempoDeJogo = (j) => (j.t0 === null ? 0 : (j.pausaInicio !== null ? j.pausaInicio : performance.now()) - j.t0 - j.pausadoMs);
  const graus = (x, y) => atan2(y, x) * 180 / PI;
  const BAIXO = -85, LADO = 0, CIMA = 85, ZONA = { baixo: BAIXO, lado: LADO, cima: CIMA };
  // Os braços (esquerdo, direito) de cada pose do Muro e do Segue o Ritmo; só as que se fazem sentado
  const POSES = { bracosNoAr: [CIMA, CIMA], bracosAbertos: [LADO, LADO], bracoEsqCima: [CIMA, BAIXO], bracoDirCima: [BAIXO, CIMA], bracoEsqLado: [LADO, BAIXO], bracoDirLado: [BAIXO, LADO],
    '2maosnoar': [CIMA, CIMA], posicaoT: [LADO, LADO], maoEsquerda: [LADO, BAIXO], maoDireita: [BAIXO, LADO], MaoEsquerdaLevantada: [CIMA, BAIXO], MaoDireitaLevantada: [BAIXO, CIMA] };
  /* corpo: esq e dir = ângulo de cada braço (graus: −90 em baixo, 0 para o lado, 90 em cima); braco = quanto está esticado (1 = todo).
   * por(...) põe os dois; cada função recebe também o jogo e a hora, e é chamada umas 60 vezes por segundo. */
  const ROBOS = {
    muro(j, por) { const p = j.alvo && POSES[(j.alvo() || {}).pose]; if (p) por(...p); },
    ritmo(j, por) { const p = j.relogio > 350 && POSES[j.sequencia[j.passo]]; if (j.estado === 'repetir' && p) por(...p); },
    chuva(j, por, c) { // cada mão vai ter com a próxima coisa do seu lado; das bombas, foge
      for (const [braco, lado] of [['esq', -1], ['dir', 1]]) {
        const cai = j.coisas.filter((o) => !o.presa && !o.noChao && sign(o.x || 1) === lado).map((o) => ({ o, y: 2.5 - j.dif.velocidade * (tempoDeJogo(j) - o.saida) / 1000 })).filter((o) => o.y > 0.95).sort((a, b) => a.y - b.y)[0];
        if (!cai || cai.o.tipo === 'bomba') continue;
        const dx = abs(cai.o.x) - 0.24;
        c[braco] = max(-25, min(88, graus(dx, sqrt(max(0, 0.25 - dx * dx)))));
      }
    },
    voo(j, por) { // aponta o avião à argola seguinte
      const a = j.argolas[j.proxima];
      por(0, 0);
      if (!a) return;
      const falta = max(0.35, (j.z - a.z) / j.dif.velocidade), limite = (v) => max(-1, min(1, v * 1.4));
      const vira = limite((j.xDe(a) - j.x) / falta / 5.2), sobe = limite((a.y - j.y) / falta / 4.2), fora = (v, de, ate) => (abs(v) < 0.04 ? 0 : sign(v) * (de + (ate - de) * abs(v)) * 90);
      por(fora(sobe, 0.17, 0.75) + fora(vira, 0.1, 0.62), fora(sobe, 0.17, 0.75) - fora(vira, 0.1, 0.62));
    },
    baliza(j, por, c) { // estica o braço do lado da bola, até a luva lá chegar
      const r = j.remates[j.atual];
      if (!r || r.feito || abs(r.x) < 0.3 || tempoDeJogo(j) < j.tempos(r).chuta - 200) { c.mira = null; return; }
      const lado = r.x < 0 ? 0 : 1, s = lado ? 1 : -1, luva = j.defesasPossiveis().luvas[lado], bola = graus(abs(r.x) - 0.3, r.y - 1.4);
      c.mira = c.mira === null || c.mira === undefined ? bola : max(-85, min(100, c.mira + (bola - graus(s * luva.x - 0.3, luva.y - 1.4)) * 0.03));
      c[lado ? 'dir' : 'esq'] = c.mira;
    },
    maestro(j, por, c) { // 0 a 3 = cada músico (dois de cada lado); 2 = os dois braços ao do meio
      const e = j.entradas.slice(j.primeira).find((q) => q.quem.some((i) => !(q.feito || {})[i]));
      if (!e || tempoDeJogo(j) < e.batida * j.msBatida - 110) return;
      for (const i of e.quem) if (i === 2) por(75, 75); else c[i < 2 ? 'esq' : 'dir'] = i % 4 ? 75 : 0;
    },
    salada(j, por, c, t) { // golpes seguidos do lado onde há fruta, menos se vier lá lixo
      for (const [braco, lado] of [['esq', -1], ['dir', 1]]) {
        const perto = j.noAr.filter((f) => !f.corte && !f.fim && (sign(f.x || lado) === lado || f.s.gigante) && f.y > 1);
        if (perto.length && !perto.some((f) => f.o.lixo)) c[braco] = floor(t / 210) % 2 ? 88 : -35;
      }
    },
    museu(j, por, c, t) { // corre com os braços e faz de estátua quando o guarda se vira
      const r = j.rondas[j.ronda], b = tempoDeJogo(j) / j.msBatida;
      if (j.livre || !r || b < r.olha - 0.4) { const f = floor(t / 180) % 2; por(f ? 40 : -70, f ? -70 : 40); } else if (r.estatua) por(ZONA[r.estatua[0]], ZONA[r.estatua[1]]);
    },
    lua(j, por) { // braços ao ar em cada trampolim e, no voo, a pose do amigo da bolha
      const b = tempoDeJogo(j) / j.msBatida, pose = j.pose && j.pose.bracos;
      if (j.saltos.some((q) => abs(b - q.b - 0.02) < 0.3)) por(CIMA, CIMA);
      else if (Array.isArray(pose) && !j.saltos.some((q) => q.b > b && q.b - b < 0.9)) por(ZONA[pose[0]], ZONA[pose[1]]);
    },
    canoa(j, por) { // uma pá em cada batida; nas cascatas, remo no ar
      const eu = j.canoas[0], f = floor(tempoDeJogo(j) / j.msBatida) % 2;
      if (j.cascatas.some((q) => !q.feita && eu.s > q.s - 6 && eu.s < q.s + 7)) por(80, 80); else por(f ? 35 : -80, f ? -80 : 35);
    },
    vidros(j, por, c) { // cada esponja passa pela sua metade do vidro, em faixas, para cima e para baixo
      if (j.fase !== 'limpa') return;
      const FAIXA = 0.36, andou = ((tempoDeJogo(j) - j.faseEm) / 1000) * 1.7, n = floor(andou / (1.6 + FAIXA)), resto = min(1.6, andou - n * (1.6 + FAIXA));
      const x = (0.1 + ((n * FAIXA) % 1.44) - 0.2) / 1.3, y = ((n % 2 ? 1 : -1) * (0.8 - resto) - 0.06) / 0.85;
      c.braco = max(0.08, min(1.05, hypot(x, y)));
      por(graus(x, y), graus(x, y));
    },
    mansao(j, por, c) { // as duas lanternas para o fantasma que está à vista há mais tempo
      const f = j.vivos.filter((q) => q.estado === 'espreita').sort((a, b) => a.desde - b.desde)[0];
      if (!f) return;
      const { x, y } = f.f.g.position, dos2 = ['gordo', 'rei'].includes(f.tipo);
      for (const [braco, s] of [['esq', -1], ['dir', 1]]) {
        if ((s < 0) !== (x < 0) && !dos2 && abs(x) > 1.2) continue;
        const dx = (s * x * 0.97 - 0.7) / 3.7, dy = (y - 2.2) / 1.9;
        c[braco] = graus(dx, dy);
        c.braco = max(0.05, min(1.1, hypot(dx, dy)));
      }
    },
    passeio(j, por, c, t) { // sobe os braços a inspirar e baixa-os a expirar, com a argola
      if (j.comecou === null) return;
      const u = (tempoDeJogo(j) - j.comecou) / SOR.config.PASSEIO.CICLO_MS, k = u - floor(u), a = u < 0 ? 0 : k < 0.5 ? k * 2 : 2 - k * 2;
      por(BAIXO + 170 * min(1, a * 1.15), BAIXO + 170 * min(1, a * 1.15));
    },
  };

  /** O corpo inventado, a partir dos dois ângulos (com um tremor pequeno, como o da câmara). */
  const corpo = { esq: BAIXO, dir: BAIXO, braco: 1 }, atual = { esq: BAIXO, dir: BAIXO };
  function pose() {
    const p = { keypoints: [] }, treme = () => (Math.random() - 0.5) * 2;
    const pontos = Object.fromEntries(Object.entries(SOR.CORPO_BASE).map(([k, xy]) => [k, [...xy]]));
    for (const [lado, s, a] of [['left', 1, atual.esq], ['right', -1, atual.dir]]) {
      const [x, y] = pontos[`${lado}_shoulder`], r = a * PI / 180;
      for (const [parte, longe] of [['elbow', 70], ['wrist', 140 * corpo.braco]]) pontos[`${lado}_${parte}`] = [x + s * Math.cos(r) * longe, y - Math.sin(r) * longe];
    }
    for (const [name, [x, y]] of Object.entries(pontos)) { p[name] = { x: x + treme(), y: y + treme(), confidence: 0.9 }; p.keypoints.push({ name, ...p[name] }); }
    return p;
  }
  let aJogar = null, ultimo = 0;
  function passo() {
    const t = performance.now(), dt = min(100, t - ultimo);
    ultimo = t;
    Object.assign(corpo, { esq: BAIXO, dir: BAIXO, braco: 1 });
    const j = aJogar && componente(aJogar);
    if (j && (j.estado === 'jogar' || (aJogar === 'ritmo' && j.estado === 'repetir') || (aJogar === 'lua' && j.estado === 'contagem' && j.saltos))) {
      try { ROBOS[aJogar](j, (esq, dir) => { corpo.esq = esq; corpo.dir = dir; }, corpo, t); } catch (e) { /* o jogo está a mudar de fase */ }
    }
    const k = 1 - exp(-dt / 55); // (um braço demora a chegar)
    atual.esq += (corpo.esq - atual.esq) * k; atual.dir += (corpo.dir - atual.dir) * k;
    if (SOR.manequim.ativo) Object.assign(SOR.manequim.corpo, { esq: atual.esq, dir: atual.dir, braco: corpo.braco }); // (é o modelo que tem de o ver)
    else SOR.detetorPose.publicar(pose(), t);
  }

  /* ======================= O desfile dos jogos ======================= */
  const ORDEM = ['muro', 'baliza', 'voo', 'chuva', 'canoa', 'maestro', 'mansao', 'salada', 'lua', 'passeio', 'museu', 'vidros', 'ritmo'];
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  let faixa = null;
  /** O nome do jogo, por cima de tudo: tapa também a contagem do princípio. */
  function anunciar(id) {
    const { nome, cor, lado } = SOR.aula.ficha(id);
    faixa.style.setProperty('--cor', cor);
    faixa.style.setProperty('--lado', lado || cor);
    faixa.querySelector('img').src = id === 'passeio' ? 'assets/icone.svg' : SOR.lista.desenho(id);
    faixa.querySelector('b').textContent = nome;
    faixa.classList.add('aberta');
  }
  async function correr() {
    const pedidos = (params.get('demo') || '').split(',').filter((id) => ROBOS[id]), lista = pedidos.length ? pedidos : ORDEM;
    const segundos = max(4, +params.get('segundos') || 12);
    faixa = document.getElementById('demo-faixa');
    document.body.classList.add('em-demo');
    document.body.classList.toggle('com-manequim', SOR.manequim.ativo);
    document.body.classList.toggle('na-moldura', window !== window.top);
    ultimo = performance.now();
    setInterval(passo, 16);
    if (SOR.voz && SOR.voz.ligada) SOR.voz.alternar(); // (ninguém está a jogar: a voz não tem a quem explicar)
    for (let i = 0; ; i = (i + 1) % lista.length) {
      const id = lista[i];
      anunciar(id);
      await esperar(700); // (o jogo anterior fecha-se por trás da faixa)
      SOR.menu.mostrar('ecra-mais');
      if (id === 'ritmo') SOR.movimentos.simples();
      aJogar = id;
      if (id === 'ritmo') document.querySelector('[data-acao="jogar-ritmo"]').click();
      else document.querySelector(id === 'passeio' ? '#ecra-mais [data-acao="passeio"]' : `#grelha-jogos [data-valor="${id}"]`).click();
      await esperar(300);
      if (SOR.calibracao.ativa) SOR.calibracao.forcar();
      for (let n = 0; n < 120 && ['preparar', 'contagem'].includes(componente(id).estado); n++) await esperar(100);
      await esperar(id === 'ritmo' ? 0 : 900);
      faixa.classList.remove('aberta');
      for (let n = 0; n < segundos * 10 && SOR.menu.atual === null; n++) await esperar(100);
      aJogar = null;
    }
  }

  /* ======================= À espera de alguém ======================= */
  /** No ecrã inicial, ao fim de um minuto sem ninguém, a demonstração passa numa moldura por cima desta página. */
  function aEspera() {
    let moldura = null, desde = performance.now();
    const fechar = () => { desde = performance.now(); if (!moldura) return; moldura.remove(); moldura = null; document.querySelector('a-scene').play(); };
    for (const evento of ['pointermove', 'pointerdown', 'keydown', 'touchstart', 'sor-ecra', 'sor-comando-ligado']) document.addEventListener(evento, fechar, true);
    document.addEventListener('sor-pose', ({ detail: { analise } }) => { if (analise && (analise.esqNoAr || analise.dirNoAr)) fechar(); }); // (levantar uma mão chega)
    setInterval(() => {
      if (moldura || document.hidden || SOR.menu.atual !== 'ecra-inicio' || performance.now() - desde < SOR.config.DEMO.ESPERA_MS) return;
      moldura = Object.assign(document.createElement('iframe'), { id: 'demo-moldura', src: 'index.html?demo&janela', title: 'Demonstração dos jogos' });
      moldura.addEventListener('load', () => { // o rato em cima da moldura também conta
        const d = moldura && moldura.contentWindow;
        if (d) for (const evento of ['pointermove', 'pointerdown', 'keydown']) d.addEventListener(evento, fechar);
      });
      document.body.appendChild(moldura);
      document.querySelector('a-scene').pause(); // (duas cenas ao mesmo tempo era demais para um portátil)
    }, 1000);
  }

  return { ativa, correr, aEspera, JOGOS: Object.keys(ROBOS) };
})();
