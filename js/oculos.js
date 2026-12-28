/*
 * oculos.js — JOGAR COM ÓCULOS de realidade virtual (WebXR).
 *
 * Os mesmos jogos, agora por dentro: na Baliza está-se entre os postes, no Muro as paredes vêm contra nós e no Maestro
 * tem-se a orquestra à frente. Não há uma segunda versão de nada. Este ficheiro só faz três trocas:
 *
 *   1. O CORPO. Em vez da câmara, quem diz onde estão os braços são os comandos ou as mãos (hand tracking) dos óculos. Com
 *      eles e com a cabeça constrói-se uma pose igual às do MoveNet, publicada como se viesse da câmara (o telemóvel já fazia
 *      o mesmo: corpo-comando.js). Os jogos e o boneco não dão pela diferença.
 *      Com óculos de cartão (o telemóvel lá dentro, sem comandos) o corpo vem da câmara do computador, pela mesma ligação
 *      da plateia: o computador vê a pessoa e manda os 13 pontos do corpo ao telemóvel (oculos-ponte.js).
 *   2. A VISTA. Cada jogo continua a pôr a sua câmara onde quer; ao desenhar, essa câmara passa a ser um LUGAR (VISTAS) e é a
 *      cabeça de quem joga que olha à volta. Nos jogos em que o boneco está de costas vê-se pelos olhos dele.
 *   3. OS ECRÃS. O HTML não se vê nos óculos: oculos-paineis.js desenha os botões, os pontos, a voz e as mensagens em 3D.
 *      Carregar num botão do painel é carregar no botão verdadeiro da página, por isso o fluxo do jogo é o de sempre.
 *
 * Conforto e segurança (guias da Meta e da Google para VR e heurísticas da NN/g):
 *   - joga-se sentado e só com os braços: quem tem os óculos postos não vê a sala, e marchar às cegas é perigoso;
 *   - o horizonte nunca se inclina e a câmara nunca treme nem roda sozinha;
 *   - quando o jogo anda depressa, a imagem fecha-se nas bordas (é onde o enjoo começa);
 *   - ao mudar de sítio a imagem apaga-se um instante, e fica-se sempre virado para a frente;
 *   - na lista, os jogos parados vêm primeiro e os que se mexem estão assinalados;
 *   - escolhe-se com o gatilho, juntando os dedos ou só apontando durante um bocado, para quem não consegue carregar.
 *
 *   SOR.oculos.ativo                 está alguém com os óculos postos?
 *   SOR.oculos.podem()               promessa: este aparelho tem óculos?
 *   SOR.oculos.entrar() / .sair()    (entrar tem de vir de um clique)
 * Emite 'sor-oculos' { fase: 'entrou' | 'saiu', fonte } e recebe o corpo de fora em SOR.oculos.corpoDeFora(pose).
 */
SOR.oculos = (function () {
  const THREE = AFRAME.THREE, { sin, cos, atan2, abs, max, min, hypot, exp, PI } = Math;
  const cfg = () => SOR.config.OCULOS, $ = (id) => document.getElementById(id);
  const cena = document.querySelector('a-scene');
  let ativo = false, jogo = null, estado = 'inativo';

  /* ======================= Onde fica quem joga em cada jogo =======================
   * olhos: vê-se pelos olhos do boneco. fixa: [x, y, z] no mundo; segue: acompanha o boneco (com rumo, também vira com ele).
   * perto: fica no lugar da câmara do jogo, mas a esta fração da distância. atras: [altura, distância] atrás do boneco.
   * mexe: a imagem anda (assinala-se na lista e as bordas fecham-se com a velocidade). placar: [altura, distância]. */
  const OLHOS = 1.6;
  const VISTAS = {
    muro: { olhos: true, fixa: [0, OLHOS, 0.1], placar: [2, 4.8] },
    baliza: { olhos: true, fixa: [0, OLHOS, 0.1], placar: [1.6, 5] },
    maestro: { olhos: true, segue: [0, OLHOS, 0.1], placar: [1.7, 5] },
    museu: { olhos: true, fixa: [0, OLHOS, 0.1] },
    mansao: { olhos: true, segue: [0, OLHOS, 0.1], mexe: true },
    voo: { olhos: true, segue: [0, 1.78, 0.3], mexe: true }, // (um pouco mais acima, para ver por cima do nariz do avião)
    canoa: { olhos: true, segue: [0, 1.35, 0.1], rumo: true, mexe: true },
    chuva: { perto: 0.8 }, salada: { perto: 0.75 }, ritmo: { perto: 0.8, placar: [2.7, 5] }, aula: { perto: 0.7 },
    vidros: { perto: 0.9, mexe: true, placar: [2, 4.5] }, lua: { perto: 0.72, mexe: true },
    rua: { atras: [3.1, 4.4], mexe: true },
    passeio: { olhos: true, fixa: [0, OLHOS + 0.06, 0.25], placar: [2.35, 5] },
  };
  const SALA = { fixa: [0, OLHOS, 3.6] }; // nos menus: no jardim, com o boneco ao lado do painel
  const vista = () => (sala ? SALA : (jogo && VISTAS[jogo]) || {});

  /* ======================= A cabina ======================= */
  // cabina: o lugar de quem joga (a câmara da cena está lá dentro) · cabeca: acompanha os óculos
  const cabina = $('cabina').object3D, cabeca = new THREE.Group(), frente = new THREE.Group();
  cabina.add(cabeca, frente);
  cabeca.visible = frente.visible = false;
  const olho = { p: new THREE.Vector3(0, 1.6, 0), q: new THREE.Quaternion() }; // os óculos, na sala de quem joga
  const neutro = { p: new THREE.Vector3(0, 1.6, 0), giro: 0 };                 // sentado, virado para a frente
  const rumoDe = (q) => { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); return atan2(-f.x, -f.z); };
  let recentrarEm = null;
  /** O jogo fica à frente de quem está sentado. soSitio = só o sítio da cabeça, sem mudar para onde é a frente. */
  function recentrar(soSitio) { neutro.p.copy(olho.p); if (!soSitio) neutro.giro = rumoDe(olho.q); lugar.novo = true; }

  /** Bordas escuras quando a imagem anda depressa, e o escuro das mudanças de sítio. */
  const veu = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({
    uniforms: { borda: { value: 0 }, escuro: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float borda, escuro;
      void main() {
        float r = length(vP), dentro = mix(1.7, 0.82, borda);
        gl_FragColor = vec4(0.02, 0.03, 0.09, max(escuro, step(0.01, borda) * smoothstep(dentro, dentro + 0.42, r)));
      }`,
    transparent: true, depthTest: false, depthWrite: false, fog: false,
  }));
  veu.position.z = -1; veu.renderOrder = 3000; veu.frustumCulled = false;
  cabeca.add(veu);
  let clareia = 0; // ms que faltam para a imagem voltar

  /** Uma mira, para quem escolhe com o olhar. */
  const mira = new THREE.Mesh(new THREE.RingGeometry(0.008, 0.013, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthTest: false, fog: false, toneMapped: false }));
  mira.position.z = -1.6; mira.renderOrder = 2005;
  cabeca.add(mira);

  /** Luvas nos sítios das mãos e um raio para apontar aos botões. */
  function luva(lado) {
    const g = new THREE.Group(), obra = new THREE.Group(), p = SOR.pincel(obra), s = lado === 'left' ? 1 : -1;
    p('esfera', '#ffffff', [0, 0, 0], [0.045, 0.028, 0.055]); p('esfera', '#ffffff', [s * 0.045, 0.004, -0.008], [0.022, 0.016, 0.03], { rot: [0, s * -0.6, 0] });
    for (let i = 0; i < 3; i++) p('esfera', '#ffffff', [(i - 1) * 0.028, 0, -0.058], [0.017, 0.017, 0.034]);
    p('cilindro', lado === 'left' ? '#ff8a3c' : '#2f8fe0', [0, 0, 0.06], [0.038, 0.045, 0.038], { rot: [PI / 2, 0, 0] });
    g.add(SOR.fundir(obra, { volume: false }));
    const raio = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 6).rotateX(PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthTest: false, fog: false }));
    raio.renderOrder = 2001;
    cabina.add(g, raio);
    g.visible = raio.visible = false;
    return { g, raio, ligada: false, p: new THREE.Vector3(), q: new THREE.Quaternion(), de: new THREE.Vector3(), para: new THREE.Vector3(0, 0, -1), carregou: false, eixo: 0 };
  }
  let maos = null, menu = null, placar = null, legenda = null, mensagens = null, botaoPausa = null, sala = null;
  function montar() {
    if (maos) return;
    maos = { left: luva('left'), right: luva('right') };
    menu = SOR.paineisVR.menu(frente);
    placar = SOR.paineisVR.placar(frente);
    legenda = SOR.paineisVR.legenda(frente);
    mensagens = SOR.paineisVR.autocolantes(frente, cena.object3D);
    // PAUSA: um disco em baixo, à frente dos joelhos (longe do que se passa no jogo). Olha-se para ele, ou aponta-se e carrega-se
    botaoPausa = SOR.paineisVR.quadro(256, 256, 0.3);
    const { g } = botaoPausa;
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 124, 0, PI * 2); g.fill();
    g.fillStyle = '#2f8fe0'; g.beginPath(); g.arc(128, 128, 110, 0, PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(84, 74, 32, 108); g.fillRect(140, 74, 32, 108);
    botaoPausa.mudou();
    botaoPausa.malha.position.set(0, -1.05, -1.15);
    botaoPausa.malha.rotation.x = -0.75;
    frente.add(botaoPausa.malha);
  }

  /* ---------------- O lugar, a cada imagem ---------------- */
  const lugar = { p: new THREE.Vector3(), giro: 0, novo: true, velocidade: 0 };
  const V = new THREE.Vector3(), W = new THREE.Vector3(), QA = new THREE.Quaternion(), CIMA = new THREE.Vector3(0, 1, 0);
  const daCamara = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  const rodar = (v, giro) => v.applyAxisAngle(CIMA, giro);

  /** Onde deve estar a cabeça e para onde é "a frente". camara = a que o jogo escolheu para esta imagem. */
  function lugarAgora(camara) {
    const v = vista(), boneco = $('avatar').object3D;
    let giro = 0;
    if (v.fixa) V.set(...v.fixa);
    else if (v.segue) {
      if (v.rumo) giro = rumoDe(boneco.quaternion);
      V.copy(boneco.position).add(rodar(W.set(...v.segue), giro));
    } else if (v.atras) V.set(boneco.position.x * 0.6, boneco.position.y * 0.3 + v.atras[0], boneco.position.z + v.atras[1]);
    else {
      giro = rumoDe(camara.quaternion);
      V.copy(camara.position);
      if (v.perto) V.sub(rodar(W.set(0, 0, V.z * (1 - v.perto)), giro)); // (os cenários em espelho têm o boneco na origem)
    }
    return giro;
  }
  let antesT = 0;
  function sentar(camara) {
    const agora = performance.now(), dt = min(100, max(1, agora - antesT));
    antesT = agora;
    const giro = lugarAgora(camara);
    if (lugar.novo || V.distanceTo(lugar.p) > 6) { lugar.p.copy(V); lugar.giro = giro; lugar.novo = false; lugar.velocidade = 0; } else {
      const k = 1 - exp(-dt / cfg().SUAVE_MS), antes = W.copy(lugar.p);
      lugar.p.lerp(V, k);
      const vira = atan2(sin(giro - lugar.giro), cos(giro - lugar.giro)) * k;
      lugar.giro += vira;
      const agoraV = (antes.distanceTo(lugar.p) + abs(vira) * 4) / (dt / 1000); // m/s (virar conta como andar depressa)
      lugar.velocidade += (agoraV - lugar.velocidade) * (1 - exp(-dt / 180));
    }
    // A cabina põe-se de maneira que a cabeça sentada (neutro) fique no lugar
    cabina.quaternion.setFromAxisAngle(CIMA, lugar.giro - neutro.giro);
    cabina.position.copy(lugar.p).sub(V.copy(neutro.p).applyQuaternion(cabina.quaternion));
    frente.position.copy(neutro.p);
    frente.quaternion.setFromAxisAngle(CIMA, neutro.giro);
    const u = veu.material.uniforms, borda = vista().mexe ? min(1, max(0, lugar.velocidade - cfg().BORDA_DESDE) / cfg().BORDA_ATE) : 0;
    u.borda.value += (borda - u.borda.value) * (1 - exp(-dt / 250));
    clareia = max(0, clareia - dt);
    u.escuro.value = min(1, clareia / 250);
    veu.visible = u.escuro.value > 0.01 || u.borda.value > 0.01;
    cabina.updateMatrixWorld(true);
  }
  const apagar = (ms = 450) => { clareia = max(clareia, ms); };

  /* O desenho: entre o que o jogo preparou e a imagem, a câmara passa a ser a cabeça de quem joga */
  let desenharAntes = null;
  function trocarDesenho(renderer) {
    desenharAntes = renderer.render;
    const el = $('camara').object3D;
    renderer.render = function (oque, camara) {
      if (!renderer.xr.isPresenting || camara !== cena.camera) { // (fotografias dos modelos, por exemplo: não são para os óculos)
        const xr = renderer.xr.enabled;
        renderer.xr.enabled = false;
        desenharAntes.call(renderer, oque, camara);
        renderer.xr.enabled = xr;
        return;
      }
      daCamara.p.copy(el.position); daCamara.q.copy(el.quaternion);
      sentar(el);
      const { near } = camara;
      camara.near = 0.06;
      desenharAntes.call(renderer, oque, camara);
      camara.near = near;
      el.position.copy(daCamara.p); el.quaternion.copy(daCamara.q); el.scale.set(1, 1, 1); // (para o jogo continuar de onde estava)
    };
  }

  /* ======================= O corpo ======================= */
  const BASE = SOR.CORPO_BASE;
  const BRACO_PX = 140, OMBRO = [0.2, -0.27, 0.06]; // (do meio dos olhos ao ombro, em metros)
  let braco = 0.6;                                   // comprimento do braço de quem joga: aprende-se com o mais longe que chegou
  const ponto = (x, y, confidence = 0.95) => ({ x, y, confidence });

  /** Da cabeça e das mãos (em metros, na sala) para os pontos do corpo (em píxeis, como na imagem da câmara). */
  function corpoDasMaos() {
    const k = BRACO_PX / braco, kp = {};
    const cab = rodar(V.copy(olho.p).sub(neutro.p), -neutro.giro), dx = cab.x, dy = cab.y;
    const inclina = SOR.utils.limitar(-(dx * cfg().INCLINAR + (maos.left.eixo + maos.right.eixo) * 0.3) * k, -110, 110), baixa = SOR.utils.limitar(-dy * k, -30, 90);
    const tomba = Math.asin(SOR.utils.limitar(inclina / 140, -0.8, 0.8)), [meio, anca] = [320, 300]; // o tronco roda à volta das ancas
    for (const [nome, [x, y]] of Object.entries(BASE)) {
      const emCima = !/hip|knee|ankle/.test(nome), px = x - meio, py = y - anca;
      kp[nome] = emCima ? ponto(meio + px * cos(tomba) - py * sin(tomba), anca + px * sin(tomba) + py * cos(tomba) + baixa) : ponto(x, y);
    }
    for (const [lado, s] of [['left', -1], ['right', 1]]) {
      const m = maos[lado], o = kp[`${lado}_shoulder`];
      let x = 0, y = BRACO_PX; // sem mão à vista: o braço está em baixo
      if (m.ligada) {
        const p = rodar(W.copy(m.p).sub(neutro.p), -neutro.giro);
        const bx = p.x - (dx + s * OMBRO[0]), by = p.y - (dy + OMBRO[1]), bz = p.z - (cab.z + OMBRO[2]), longe = hypot(bx, by, bz);
        if (longe > braco && longe < 0.85) braco += (longe - braco) * 0.05;
        x = -bx * k; y = -by * k; // (a imagem da câmara não está em espelho: o que está à nossa esquerda aparece à direita)
        const l = hypot(x, y);
        if (l > BRACO_PX) { x *= BRACO_PX / l; y *= BRACO_PX / l; }
      }
      kp[`${lado}_wrist`] = ponto(o.x + x, o.y + y);
      kp[`${lado}_elbow`] = ponto(o.x + x * 0.5 - s * 6, o.y + y * 0.5 + max(0, BRACO_PX - hypot(x, y)) * 0.28);
    }
    return Object.assign({ keypoints: Object.entries(kp).map(([name, p]) => ({ name, ...p })) }, kp);
  }
  let corpoFora = null, corpoForaT = -Infinity; // o que chega da câmara do computador (óculos de cartão)
  const temCorpoFora = () => performance.now() - corpoForaT < 1500;
  const fonteDoCorpo = () => (maos && (maos.left.ligada || maos.right.ligada) ? 'maos' : temCorpoFora() ? 'camara' : 'nenhuma');
  let proximaPose = 0;
  function publicar(t) {
    if (t < proximaPose) return;
    proximaPose = t + 15;
    if (maos.left.ligada || maos.right.ligada) SOR.detetorPose.publicar(corpoDasMaos(), t, 'oculos');
  }

  /* ======================= Comandos, mãos e olhar ======================= */
  const QM = new THREE.Quaternion(), PM = new THREE.Vector3();
  function lerAparelho(frame, espaco) {
    const vejo = frame.getViewerPose(espaco);
    if (vejo) {
      const { position: p, orientation: o } = vejo.transform;
      olho.p.set(p.x, p.y, p.z); olho.q.set(o.x, o.y, o.z, o.w);
      cabeca.position.copy(olho.p); cabeca.quaternion.copy(olho.q);
    }
    for (const m of [maos.left, maos.right]) { m.ligada = false; m.eixo = 0; }
    for (const fonte of frame.session.inputSources) {
      const m = maos[fonte.handedness];
      if (!m || fonte.targetRayMode !== 'tracked-pointer') continue;
      const pulso = fonte.hand ? frame.getJointPose(fonte.hand.get('wrist'), espaco) : fonte.gripSpace && frame.getPose(fonte.gripSpace, espaco);
      const raio = frame.getPose(fonte.targetRaySpace, espaco);
      if (!pulso) continue;
      m.ligada = true;
      const { position: p, orientation: o } = pulso.transform;
      m.p.set(p.x, p.y, p.z); m.q.set(o.x, o.y, o.z, o.w);
      if (raio) {
        const r = raio.transform;
        m.de.set(r.position.x, r.position.y, r.position.z);
        m.para.set(0, 0, -1).applyQuaternion(QM.set(r.orientation.x, r.orientation.y, r.orientation.z, r.orientation.w));
      }
      const g = fonte.gamepad;
      if (g && g.axes.length > 3 && abs(g.axes[2]) > 0.3) m.eixo = g.axes[2];
      if (g && g.buttons.length > 5) { // B ou Y: pausa
        const sim = g.buttons[5].pressed;
        if (sim && !m.pausa) pedirPausa();
        m.pausa = sim;
      }
    }
  }
  const pedirPausa = () => { if (SOR.menu.atual === null) document.dispatchEvent(new CustomEvent('sor-pedir-pausa')); };

  /** Escolher um botão do painel: gatilho ou dedos juntos, ou ficar a apontar para ele. */
  let tocou = false, fixo = -1, desde = 0, preso = -1, abriuEm = 0, preferida = 'right';
  const DE = new THREE.Vector3(), PARA = new THREE.Vector3();
  function noMundo(de, para) { DE.copy(de).applyMatrix4(cabina.matrixWorld); PARA.copy(para).applyQuaternion(cabina.quaternion); }
  function escolher(t) {
    const comMaos = ['left', 'right'].filter((l) => maos[l].ligada);
    let toque = null, qual = null;
    for (const l of comMaos.sort((a) => (a === preferida ? -1 : 1))) {
      noMundo(maos[l].de, maos[l].para);
      const q = menu.tocar(DE, PARA);
      if (q && (!toque || maos[l].carregou)) { toque = q; qual = l; }
    }
    if (!comMaos.length) { noMundo(olho.p, PM.set(0, 0, -1).applyQuaternion(olho.q)); toque = menu.tocar(DE, PARA); }
    const i = toque ? toque.i : -1, espera = comMaos.length ? cfg().FIXAR_MAO_MS : cfg().FIXAR_OLHAR_MS;
    if (i !== fixo) {
      fixo = i; desde = t;
      if (t - abriuEm < 1600) preso = i; else if (i !== preso) preso = -1;
    }
    // O botão que já estava à frente quando o painel abriu, ou que se acabou de escolher, só conta depois de se apontar para outro
    // lado: quem está a pôr os óculos não escolhe nada sem querer. (O gatilho funciona sempre.)
    const k = i < 0 || i === preso ? 0 : min(1, (t - desde) / espera);
    if (i >= 0 && i === preso && t - desde > 4000) {
      desde = t;
      document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto: comMaos.length ? 'Carrega no gatilho, ou aponta para outro lado e volta.' : 'Olha para outro lado e volta a olhar para o botão.', chave: 'oculos-preso', repetirMs: 9000 } }));
    }
    menu.apontar(toque, k);
    const clicou = qual ? maos[qual].carregou : tocou;
    for (const l of ['left', 'right']) {
      const { raio, de, para, ligada } = maos[l];
      raio.visible = ligada && (!qual || l === qual);
      if (raio.visible) { raio.position.copy(de); raio.quaternion.setFromUnitVectors(PM.set(0, 0, -1), para); raio.scale.z = l === qual ? toque.t : 1.2; }
    }
    if (i >= 0 && (clicou || k >= 1)) {
      preso = i; desde = t; // (o mesmo botão só volta a contar depois de se olhar para outro lado)
      if (qual) preferida = qual;
      document.dispatchEvent(new CustomEvent('sor-som', { detail: { nome: 'clique' } }));
      menu.opcoes[i].fazer();
    }
  }

  /** Durante o jogo: olhar para o disco da pausa (ou apontar-lhe e carregar). */
  let pausaDesde = null;
  function verPausa(t) {
    const m = botaoPausa.malha, { p, q } = olho;
    m.getWorldPosition(W);
    const para = (de, dir) => { noMundo(de, dir); return V.copy(W).sub(DE).angleTo(PARA) < 0.13; };
    if (['left', 'right'].some((l) => maos[l].ligada && maos[l].carregou && para(maos[l].de, maos[l].para))) { pedirPausa(); return; }
    const olha = para(p, PM.set(0, 0, -1).applyQuaternion(q));
    if (!olha) pausaDesde = null; else if (pausaDesde === null) pausaDesde = t;
    const k = olha ? min(1, (t - pausaDesde) / cfg().FIXAR_OLHAR_MS) : 0;
    m.scale.setScalar(1 + 0.35 * k);
    if (k >= 1) { pausaDesde = null; pedirPausa(); }
  }

  /* ======================= O que o painel mostra ======================= */
  const texto = (sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; return e ? e.textContent.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim() : ''; };
  // (quem carregou no botão com o olhar está a olhar para ele: dá-se tempo para olhar em frente)
  const RECENTRAR = { texto: 'ENDIREITAR', cor: 'cinzento', fazer: () => {
    recentrarEm = performance.now() + cfg().ENDIREITAR_MS;
    document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto: 'Olha em frente, para onde queres ficar virado.', chave: 'endireitar', repetirMs: 0, prioridade: 2 } }));
  } };
  const daPagina = (b) => ({ texto: b.dataset.acao === 'sair' && texto(b) === 'MAPA' ? 'OUTROS JOGOS' : b.dataset.texto || texto(b), cor: SOR.corDoBotao(b), fazer: () => b.click() });

  function listaDeJogos() {
    const dif = SOR.oculos.dificuldade();
    const jogos = SOR.ranking.JOGOS.filter((j) => VISTAS[j.id]).sort((a, b) => !!VISTAS[a.id].mexe - !!VISTAS[b.id].mexe);
    return {
      titulo: 'ESCOLHE UM JOGO',
      ...(fonteDoCorpo() === 'nenhuma' && { texto: 'Não vejo os teus braços: pega nos comandos, põe as mãos à frente ou liga-te ao computador' }),
      opcoes: [
        ...jogos.map((j) => {
          const { melhor, estrelas } = SOR.recordes.resumo(j.id);
          return { texto: j.curto, img: SOR.lista.desenho(j.id), fundo: j.cor, nota: VISTAS[j.id].mexe ? 'MEXE-SE' : melhor ? '★'.repeat(estrelas) || '☆' : 'NOVO!', fazer: () => document.querySelector(`#grelha-jogos [data-valor="${j.id}"]`).click() };
        }),
        { texto: `NÍVEL: ${dif.nome}`, cor: 'amarelo', fazer: dif.mudar },
        { texto: 'PASSEIO BALÃO', cor: 'azul', fazer: () => document.querySelector('#ecra-mais [data-acao="passeio"]').click() },
        { texto: 'SESSÃO GUIADA', cor: 'verde', fazer: () => document.querySelector('#grelha-jogos [data-valor="sessao"]').click() },
        RECENTRAR,
        { texto: 'TIRAR ÓCULOS', cor: 'vermelho', fazer: sair },
      ],
    };
  }

  function conteudo(id) {
    if (id === 'ecra-jogos') return listaDeJogos();
    const sec = $(id);
    if (!sec) return null;
    const botoes = [...sec.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null && !['ver-ranking', 'outro-nome'].includes(b.dataset.acao)).map(daPagina);
    if (id === 'ecra-fim') {
      const cartao = sec.querySelector('.cartao-fim.aberto'), rua = cartao && cartao.id === 'fim-rua', dados = cartao ? [...cartao.querySelectorAll('.fe-dados > div')].map((d) => `${texto(d.querySelector('span'))}: ${texto(d.querySelector('b'))}`) : [];
      return { titulo: cartao ? texto(cartao.querySelector('.fim-faixa span')) : 'FIM', texto: cartao ? [`${texto(cartao.querySelector('.fim-resultado b'))} pontos`, ...dados].join(' · ') : '', ...(cartao && !rua && { estrelas: cartao.querySelectorAll('.fe-estrelas i.acesa').length }), opcoes: botoes };
    }
    const titulo = sec.querySelector('h1, h2');
    return { titulo: titulo ? (titulo.getAttribute('aria-label') || texto(titulo)).toUpperCase() : '', opcoes: id === 'ecra-pausa' ? [...botoes, RECENTRAR] : botoes };
  }

  /* ======================= A cada imagem ======================= */
  let proximoPainel = 0, ecraAntes;
  AFRAME.registerSystem('oculos-de-jogar', {
    tick(tempo, dt) {
      if (!ativo) return;
      const { renderer, frame } = cena, espaco = renderer.xr.getReferenceSpace(), t = performance.now();
      if (!frame || !espaco || !dt) return;
      cumprirPedidos(t);
      lerAparelho(frame, espaco);
      if (recentrarEm !== null && t >= recentrarEm) { recentrarEm = null; apagar(300); recentrar(); }
      publicar(t);

      const ecra = SOR.menu.atual, aJogar = ecra === null;
      if (ecra !== ecraAntes) { ecraAntes = ecra; proximoPainel = 0; fixo = -1; abriuEm = t; }
      if (t > proximoPainel) { // (o painel e o placar só se pintam quando muda alguma coisa)
        proximoPainel = t + (aJogar ? 100 : 200);
        const c = aJogar ? null : conteudo(ecra);
        if (c && c.opcoes.length) menu.abrir(c); else menu.fechar();
        placar.malha.visible = aJogar;
        if (aJogar && jogo) placar.atualizar(jogo);
        legenda.atualizar(true);
      }
      const v = vista(), [alto, longe] = v.placar || [1.25, 4];
      placar.malha.position.set(0, alto, -longe); placar.malha.scale.setScalar(longe / 4); placar.malha.rotation.x = Math.atan2(alto, longe) * 0.8;
      botaoPausa.malha.visible = aJogar;
      const semMaos = !maos.left.ligada && !maos.right.ligada;
      mira.visible = semMaos;
      if (menu.aberto) escolher(t); else { menu.apontar(null, 0); for (const l of ['left', 'right']) maos[l].raio.visible = false; }
      if (aJogar) verPausa(t);
      for (const l of ['left', 'right']) {
        const m = maos[l];
        m.g.visible = m.ligada && !(aJogar && v.olhos); // (pelos olhos do boneco, veem-se os braços dele)
        m.g.position.copy(m.p); m.g.quaternion.copy(m.q);
        m.carregou = false;
      }
      tocou = false;
      semCabeca(aJogar && !!v.olhos);
      mensagens.animar(dt, V.copy(olho.p).applyMatrix4(cabina.matrixWorld));
      if (sala) sala.animar(tempo / 1000, 0);
    },
  });

  /** Pelos olhos do boneco, a cabeça (e o chapéu) dele não se pode ver por dentro. */
  function semCabeca(sim) {
    const a = $('avatar').components['avatar-pose'];
    if (a && a.cabeca.visible === sim) a.cabeca.visible = !sim;
  }

  /* ---------------- Sala dos menus: o jardim da sessão guiada ---------------- */
  let devolver = null;
  function abrirSala() {
    if (sala) return;
    sala = SOR.jardim.criar({ lado: 1.02 });
    cena.object3D.add(sala.g);
    devolver = SOR.vista.tomar({ fov: 50, near: 0.3, far: 120, ceu: false, chao: '#c9f2b0', nevoeiro: { type: 'linear', near: 30, far: 90, color: sala.HORIZONTE } });
    $('avatar').object3D.position.set(2.35, 0, 0.9);
    $('avatar').object3D.rotation.y = -0.6;
  }
  function fecharSala() {
    if (!sala) return;
    sala.g.removeFromParent();
    sala.libertar();
    sala = null;
    devolver();
    $('avatar').object3D.position.set(0, 0, 0);
    $('avatar').object3D.rotation.y = 0;
  }

  /* Nos óculos a página está escondida e o browser pode deixar de chamar requestAnimationFrame. O que se anima fora da cena (os
   * pontos a contar no fim do jogo: fim.js) pede a imagem seguinte aqui. */
  let pedidos = [];
  function cumprirPedidos(t) {
    if (!pedidos.length) return;
    const agora = pedidos;
    pedidos = [];
    for (const f of agora) f(t);
  }

  /* ======================= Entrar e sair ======================= */
  async function podem() {
    try { return !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch (e) { return false; }
  }
  async function entrar() {
    if (ativo) return true;
    montar();
    SOR.lista.abrir(); // (os desenhos dos jogos fazem-se antes: dentro dos óculos cada um custava uma imagem)
    for (const j of SOR.ranking.JOGOS) if (VISTAS[j.id]) SOR.lista.desenho(j.id);
    try { await cena.enterVR(); return true; } catch (e) { console.warn('Óculos:', e.message); return false; }
  }
  function sair() { if (cena.is('vr-mode')) cena.exitVR(); }

  cena.addEventListener('enter-vr', () => {
    if (!SOR.config.OCULOS || !cena.renderer.xr.isPresenting) return;
    montar();
    ativo = true;
    const sessao = cena.renderer.xr.getSession();
    sessao.addEventListener('selectstart', ({ inputSource: { handedness } }) => { // gatilho, dedos juntos ou o botão dos óculos de cartão
      if (maos[handedness]) { maos[handedness].carregou = true; preferida = handedness; } else tocou = true;
    });
    sessao.addEventListener('visibilitychange', () => { if (sessao.visibilityState !== 'visible') pedirPausa(); }); // (abriu o menu dos óculos ou tirou-os)
    trocarDesenho(cena.renderer);
    SOR.emVR.sorVR.value = 1;
    cabeca.visible = frente.visible = true;
    apagar(900);
    recentrarEm = performance.now() + 600; // (dá tempo a pôr os óculos direitos)
    ecraAntes = undefined;
    document.body.classList.add('com-oculos');
    document.dispatchEvent(new CustomEvent('sor-oculos', { detail: { fase: 'entrou', fonte: temCorpoFora() ? 'camara' : 'maos' } }));
  });
  cena.addEventListener('exit-vr', () => {
    if (!ativo) return;
    ativo = false;
    cena.renderer.render = desenharAntes;
    for (const f of pedidos.splice(0)) requestAnimationFrame(f);
    SOR.emVR.sorVR.value = 0;
    cabeca.visible = frente.visible = false;
    for (const l of ['left', 'right']) maos[l].g.visible = maos[l].raio.visible = false;
    cabina.position.set(0, 0, 0); cabina.quaternion.identity();
    mensagens.limpar();
    semCabeca(false);
    fecharSala();
    document.body.classList.remove('com-oculos');
    document.dispatchEvent(new CustomEvent('sor-oculos', { detail: { fase: 'saiu' } }));
  });

  document.addEventListener('sor-hud', (e) => {
    const h = e.detail, id = h.jogo === 'estrada' ? 'rua' : h.jogo;
    if (h.estado === 'inativo' || h.estado === 'montra') { if (jogo === id) jogo = null; return; }
    if (jogo !== id) { lugar.novo = true; apagar(600); if (ativo) recentrar(true); } // (a frente não muda: quem escolheu com o olhar estava virado para o botão)
    jogo = id;
    estado = h.estado;
  });
  document.addEventListener('sor-flash', (e) => { if (ativo) mensagens.mostrar(e.detail); });

  return {
    get ativo() { return ativo; },
    get estado() { return { jogo, estado, fonte: fonteDoCorpo(), lugar, neutro, menu, maos }; },
    VISTAS, podem, entrar, sair, recentrar,
    /** O requestAnimationFrame de quem está de óculos. */
    proximaImagem(f) { if (ativo) pedidos.push(f); else requestAnimationFrame(f); },
    /** O corpo que daria uma pessoa com a cabeça e as mãos nestes sítios, [x, y, z] em metros (para os testes: ferramentas/testes.html). */
    corpoDe(cabecaEm, esquerda, direita) {
      montar();
      const antes = [olho.p.clone(), neutro.p.clone(), neutro.giro];
      neutro.p.set(0, 1.2, 0); neutro.giro = 0; olho.p.set(...cabecaEm);
      for (const [m, onde] of [[maos.left, esquerda], [maos.right, direita]]) { m.ligada = !!onde; m.eixo = 0; if (onde) m.p.set(...onde); }
      const corpo = corpoDasMaos();
      maos.left.ligada = maos.right.ligada = false;
      olho.p.copy(antes[0]); neutro.p.copy(antes[1]); neutro.giro = antes[2];
      return corpo;
    },
    /** Cenário de cada ecrã (main.js): os menus passam-se no jardim. */
    ecra(id) { apagar(350); lugar.novo = true; if (id === null) fecharSala(); else { fecharSala(); abrirSala(); } },
    corpoDeFora(pose) { corpoFora = pose; corpoForaT = performance.now(); if (ativo && maos && !maos.left.ligada && !maos.right.ligada) SOR.detetorPose.publicar(corpoFora, corpoForaT, 'oculos'); },
    dificuldade: null, // { nome, mudar() }: diz-lhe o main.js
  };
})();
