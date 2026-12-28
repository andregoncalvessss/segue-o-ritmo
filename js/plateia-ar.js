/*
 * plateia-ar.js — NA MINHA SALA: quem está a jogar aparece, ao vivo, em cima da mesa ou no chão de quem está a ver.
 *
 * Realidade aumentada com WebXR ('immersive-ar', no Chrome de Android e nos óculos que deixam ver a sala):
 *   1. aponta-se o telemóvel para o chão ou para uma mesa: uma argola mostra onde o aparelho encontrou uma superfície;
 *   2. um toque no ecrã põe lá um palco pequeno, com o boneco virado para nós;
 *   3. anda-se à volta dele, muda-se de tamanho (pequeno numa mesa, em tamanho real no chão) e mandam-se palmas como no teatro.
 *
 * O boneco, o placar e as palmas são os do teatro (plateia-vr.js): aqui só mudam de sítio. A imagem da câmara do telemóvel
 * fica no telemóvel: a página nem lhe tem acesso (o WebXR só diz onde estão as superfícies).
 * Heurísticas da NN/g para RA: diz-se sempre o que fazer a seguir, só se põe em superfícies deitadas, há sombra para se
 * perceber onde o boneco assenta, e dá sempre para mudar de sítio ou sair.
 */
(function () {
  const THREE = AFRAME.THREE, { min, max, sin, atan2, PI } = Math;
  const $ = (id) => document.getElementById(id), cfg = SOR.config.PLATEIA.SALA;
  const cena = document.querySelector('a-scene');
  const CHAO_PALCO = 1; // no teatro, o boneco está a 1 m do chão: é a altura do palco (plateia.html)
  let sala = null;      // tudo o que só existe em realidade aumentada

  /* ---------------- O palco pequeno ---------------- */
  /** Sombra redonda e esbatida: é o que faz o palco parecer assente. */
  function sombra(raio) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 20, 64, 64, 64);
    d.addColorStop(0, 'rgba(0,0,0,0.55)'); d.addColorStop(0.55, 'rgba(0,0,0,0.3)'); d.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = d; g.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(raio * 2, raio * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -PI / 2;
    return m;
  }
  function construir() {
    const grupo = new THREE.Group(), dentro = new THREE.Group(), obra = new THREE.Group(), p = SOR.pincel(obra);
    // (as mesmas medidas do teatro, para o boneco e o placar não mudarem de contas: 'dentro' desce tudo até ao chão)
    dentro.position.y = 0.22 - CHAO_PALCO;
    p('disco', '#ffd23f', [0, 0.84, 0], [1.72, 0.12, 1.5]); p('disco', '#e9a95c', [0, 0.93, 0], [1.66, 0.1, 1.44]);
    p('disco', '#f6c27d', [0, 0.9875, 0], [1.1, 0.04, 0.95]);
    for (const s of [-1, 1]) { p('cilindro', '#ffd23f', [s * 1.3, 3.7, -0.85], [0.06, 5.5, 0.06]); p('esfera', '#ffe58a', [s * 1.3, 6.55, -0.85], 0.14); }
    const madeira = SOR.fundir(obra, { volume: false });
    dentro.add(madeira);
    const chao = sombra(2.5);
    chao.position.y = 0.782;
    dentro.add(chao);
    grupo.add(dentro);
    grupo.visible = false;

    const argola = new THREE.Group(), cor = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide });
    for (const [a, b] of [[0.105, 0.13], [0, 0.018]]) { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), cor); m.rotation.x = -PI / 2; m.renderOrder = 1800; argola.add(m); }
    argola.visible = false;
    cena.object3D.add(grupo, argola);
    return { grupo, dentro, madeira, chao, argola, aPor: true, tamanho: 'mesa', escala: 0, salto: 1, desde: performance.now(), viu: 0, fonte: null };
  }
  const altura = () => (sala.tamanho === 'mesa' ? cfg.MESA_M : cfg.REAL_M) / cfg.BONECO;

  /* ---------------- Entrar e sair ---------------- */
  const teatro = () => $('teatro').components['teatro-plateia'];
  const mudados = []; // o que foi tirado do teatro: [objeto, pai, como estava (só se mudou de sítio dentro do pai)]
  function levar(o, para, y) {
    mudados.push([o, o.parent, y ? [o.position.clone(), o.rotation.clone(), o.scale.clone()] : null]);
    para.add(o);
    if (y) { o.position.set(0, y, -0.72); o.rotation.set(0, 0, 0); o.scale.setScalar(0.47); }
  }
  async function entrar() {
    dizer('');
    try { await cena.enterAR(); } catch (e) {
      const recusou = e && e.cause && e.cause.name === 'NotAllowedError';
      dizer(recusou ? 'Para ver o boneco na tua sala, deixa a página usar a câmara.' : 'Este telemóvel não conseguiu abrir a realidade aumentada.');
      setTimeout(() => { if (!sala) dizer(''); }, 6000);
    }
  }
  function montar() {
    sala = construir();
    const s = cena.xrSession, rig = $('lugar').object3D;
    $('teatro').object3D.visible = false;
    levar(teatro().ecra, sala.dentro, 5.85);
    levar($('ator').object3D, sala.dentro);
    levar($('ator-2').object3D, sala.dentro);
    sala.rig = [rig.position.clone(), rig.rotation.y];
    sala.fundo = cena.object3D.background;
    cena.object3D.background = null;
    rig.position.set(0, 0, 0);
    rig.rotation.y = 0;
    teatro().naSala = { grupo: sala.dentro, de: nascer };
    // Num telemóvel os botões ficam por cima da imagem; nuns óculos não há ecrã, e usam-se os discos do teatro
    sala.semEcra = !s.domOverlayState;
    $('na-plateia').classList.add('na-sala');
    s.addEventListener('select', tocar);
    s.addEventListener('squeeze', mudarSitio);
    if (s.requestHitTestSource) s.requestReferenceSpace('viewer').then((space) => s.requestHitTestSource({ space })).then((f) => { if (sala) sala.fonte = f; }).catch(() => { /* sem superfícies: põe-se à frente de quem vê */ });
    procurar();
  }
  function desmontar() {
    if (!sala) return;
    for (const [o, pai, antes] of mudados.splice(0)) { pai.add(o); if (antes) { o.position.copy(antes[0]); o.rotation.copy(antes[1]); o.scale.copy(antes[2]); } }
    $('teatro').object3D.visible = true;
    teatro().naSala = null;
    sala.grupo.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    sala.grupo.removeFromParent();
    sala.argola.removeFromParent();
    cena.object3D.background = sala.fundo;
    $('lugar').object3D.position.copy(sala.rig[0]);
    $('lugar').object3D.rotation.y = sala.rig[1];
    $('na-plateia').classList.remove('na-sala', 'posto');
    sala = null;
    dizer('');
    SOR.plateiaVR.aoSairDaSala();
  }
  cena.addEventListener('enter-vr', () => { if (cena.is('ar-mode')) montar(); });
  cena.addEventListener('exit-vr', desmontar);

  /* ---------------- Escolher o sítio ---------------- */
  const dizer = (t) => { if ($('ar-ajuda').textContent !== t) $('ar-ajuda').textContent = t; };
  function procurar() {
    sala.aPor = true;
    sala.desde = performance.now();
    sala.viu = 0;
    $('na-plateia').classList.remove('posto');
  }
  function mudarSitio() { if (sala && !sala.aPor) procurar(); }
  const cam = new THREE.Vector3(), frente = new THREE.Vector3(), eixo = new THREE.Vector3();
  /** Um toque no ecrã (ou o gatilho): põe o palco na argola. Sem superfície à vista ao fim de um bocado, põe-no à frente. */
  function tocar() {
    if (!sala || !sala.aPor || (!sala.argola.visible && performance.now() - sala.desde < cfg.ESPERA_MS)) return;
    cena.camera.getWorldPosition(cam);
    if (sala.argola.visible) sala.grupo.position.copy(sala.argola.position);
    else {
      cena.camera.getWorldDirection(frente).setY(0).normalize();
      sala.grupo.position.copy(cam).addScaledVector(frente, cfg.LONGE_M).setY(0);
    }
    const { x, y, z } = sala.grupo.position;
    // Numa mesa fica pequeno; no chão fica do tamanho de uma pessoa (a não ser que já se tenha escolhido no botão)
    if (!sala.escolhido) { sala.tamanho = cam.y - y > cfg.CHAO_M ? 'real' : 'mesa'; letreiro(); }
    sala.grupo.rotation.y = atan2(cam.x - x, cam.z - z); // de frente para quem vê
    sala.grupo.visible = true;
    sala.aPor = false;
    sala.escala = 0;
    sala.salto = 0;
    sala.argola.visible = false;
    $('na-plateia').classList.add('posto');
    dizer('');
    if (navigator.vibrate) navigator.vibrate(30);
  }
  function mudarTamanho() {
    if (!sala) return;
    sala.escolhido = true;
    sala.tamanho = sala.tamanho === 'mesa' ? 'real' : 'mesa';
    sala.salto = 0;
    letreiro();
  }
  const letreiro = () => { $('btn-ar-tamanho').textContent = sala && sala.tamanho === 'real' ? 'PEQUENO' : 'TAMANHO REAL'; };
  /** De onde saem as palmas: as minhas, do telemóvel; as dos outros, dos lados do palco. */
  function nascer(deOutro) {
    if (deOutro) return new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * 3, 1.4, 1.6);
    cena.camera.getWorldPosition(cam);
    cena.camera.getWorldDirection(frente);
    return sala.dentro.worldToLocal(cam.addScaledVector(frente, 0.35).clone()).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, -0.4, 0));
  }

  AFRAME.registerSystem('sala-da-plateia', {
    tick(tempo, dt) {
      if (!sala) return;
      const quadro = cena.frame, ref = cena.renderer.xr.getReferenceSpace(), t = performance.now();
      if (sala.aPor) {
        let achou = null;
        if (sala.fonte && quadro && ref) {
          for (const r of quadro.getHitTestResults(sala.fonte)) {
            const p = r.getPose(ref);
            if (!p) continue;
            const m = p.transform.matrix;
            if (eixo.set(m[4], m[5], m[6]).normalize().y > 0.85) { achou = p.transform.position; break; } // (só superfícies deitadas)
          }
        }
        if (achou) { const v = sala.argola.position; if (sala.argola.visible) v.lerp(eixo.set(achou.x, achou.y, achou.z), min(1, dt / 90)); else v.set(achou.x, achou.y, achou.z); sala.viu = t; }
        sala.argola.visible = t - sala.viu < 350;
        cena.camera.getWorldPosition(cam);
        sala.argola.scale.setScalar(max(0.6, cam.distanceTo(sala.argola.position) * 0.8) * (1 + 0.06 * sin(t / 160)));
        dizer(sala.argola.visible ? 'Toca no ecrã para pôr o palco na argola.' : t - sala.desde > cfg.ESPERA_MS ? 'Não encontro o chão. Toca no ecrã e o palco fica à tua frente.' : 'Aponta para o chão ou para uma mesa e mexe o telemóvel devagar.');
      }
      if (sala.grupo.visible) {
        sala.madeira.scale.x = sala.chao.scale.x = $('ator-2').object3D.visible ? 1.9 : 1; // (no jogo a dois, o palco é mais largo)
        sala.salto = min(1, sala.salto + dt / 520);
        const k = sala.salto, para = altura() * (sala.aPor ? 0.999 : 1);
        sala.escala += (para - sala.escala) * (k < 1 ? 1 - Math.exp(-dt / 90) : 1);
        sala.grupo.scale.setScalar(max(0.001, sala.escala * (1 + 0.12 * sin(k * PI) * (1 - k))));
      }
    },
  });

  /* ---------------- Botões ---------------- */
  // (um toque num botão não pode contar também como um toque na sala)
  $('na-plateia').addEventListener('beforexrselect', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  $('btn-ar').addEventListener('click', entrar);
  $('btn-ar-sitio').addEventListener('click', mudarSitio);
  $('btn-ar-tamanho').addEventListener('click', mudarTamanho);
  $('btn-ar-sair').addEventListener('click', () => cena.exitVR());
  if (navigator.xr) navigator.xr.isSessionSupported('immersive-ar').then((sim) => { $('btn-ar').hidden = !sim; }).catch(() => {});

  SOR.plateiaAR = { entrar, tocar, mudarSitio, mudarTamanho, get sala() { return sala; } };
})();
