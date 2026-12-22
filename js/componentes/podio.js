/*
 * podio.js — Componente A-Frame: a cerimónia do ranking (é o js/classificacao.js que o comanda).
 *
 * Os três primeiros dançam num pódio com passadeira vermelha, holofotes, público e confetes; o
 * primeiro leva uma coroa. Ao mudar de jogo, os degraus voltam a subir (3.º, 2.º, 1.º) e o fundo
 * fica com a cor desse jogo.
 *
 *   const podio = document.getElementById('podio').components['podio-ranking'];
 *   podio.abrir(placas);                        placas = 3 elementos HTML que seguem as cabeças
 *   podio.porCampeoes(linhas, cor, destaque);   linhas do ranking (até 3); destaque = índice do jogador ou −1
 *   podio.fechar();
 */
(function () {
  const THREE = AFRAME.THREE;
  const { sin, cos, PI, exp, max, abs, floor, random } = Math;
  const BPM = 112;
  /* A câmara está em frente ao pódio e a imagem é deslocada para a direita (DESVIO, em parte da
   * largura), como no palco das personagens: a lista fica à esquerda. */
  const FOV = 33, ALTURA_CAMARA = 3.1, ALVO = 2.12, DESVIO = 0.245;
  const MEIA_ALTURA = 2.95, LARGURA_MIN = 5.05; // m que se veem para cima e para o lado do meio do pódio
  // Por lugar: posição, altura, cores do degrau e do número
  const DEGRAUS = [
    { x: 0, alto: 1.35, cor: '#ffc42e', painel: '#f59a1b', numero: { cor: ['#ffffff', '#fff0b3'], lado: '#d98a00' }, ordem: 2 },
    { x: -1.36, alto: 0.92, cor: '#d5deef', painel: '#93a4c6', numero: { cor: ['#ffffff', '#e6eefc'], lado: '#7486ab' }, ordem: 1 },
    { x: 1.36, alto: 0.62, cor: '#f0a26a', painel: '#cf7238', numero: { cor: ['#ffffff', '#ffe3cc'], lado: '#a9531f' }, ordem: 0 },
  ];
  const mola = (t) => (t <= 0 ? 0 : 1 - exp(-6.5 * t) * cos(12 * t));
  const meu = (m) => { m.geometry.userData.propria = true; m.material.userData.proprio = true; return m; };

  const PINTURA = `
    uniform float tempo, aspeto, batida;
    uniform vec2 centro;
    uniform vec3 cor;
    void main() {
      vec2 ecra = vPos * vec2(aspeto, 1.0), p = ecra - centro * vec2(aspeto, 1.0);
      float r = length(p), a = atan(p.y, p.x);
      vec3 noite = mix(vec3(0.15, 0.07, 0.42), cor * 0.5, 0.16);
      vec3 c = mix(mix(cor, vec3(1.0), 0.25), noite, smoothstep(0.0, 1.7, r));
      float raio = sin(a * 12.0 - tempo * 0.3);
      raio = smoothstep(-0.5, 0.5, raio / max(fwidth(raio), 0.0001));
      c = mix(c, mix(cor, vec3(1.0, 0.86, 0.42), 0.65), raio * (0.34 + 0.1 * batida) * smoothstep(2.3, 0.1, r));
      c = mix(c, vec3(1.0, 0.96, 0.76), 0.8 * smoothstep(0.85, 0.0, r));
      vec2 g = ecra * 6.0, casa = floor(g), f = fract(g) - 0.5; // brilhos a piscar
      float h = fract(sin(dot(casa, vec2(12.9898, 78.233))) * 43758.5453);
      float brilho = smoothstep(0.09 * h, 0.0, length(f - (h - 0.5) * 0.6)) * step(0.66, h) * (0.5 + 0.5 * sin(tempo * (1.0 + 2.5 * h) + h * 40.0));
      c += vec3(1.0, 0.93, 0.7) * brilho * smoothstep(0.4, 1.2, r);
      c = mix(c, noite * 0.55, 0.7 * smoothstep(-0.2, -1.0, vPos.y));
      gl_FragColor = vec4(c, 1.0);
    }`;

  /** Caixa de cantos redondos, com a base em y = 0. */
  function bloco(l, h, f, r, cor) {
    const s = new THREE.Shape(), x = l / 2 - r, B = 0.05;
    s.moveTo(-x, 0).lineTo(x, 0).quadraticCurveTo(l / 2, 0, l / 2, r).lineTo(l / 2, h - r).quadraticCurveTo(l / 2, h, x, h)
      .lineTo(-x, h).quadraticCurveTo(-l / 2, h, -l / 2, h - r).lineTo(-l / 2, r).quadraticCurveTo(-l / 2, 0, -x, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: f - 2 * B, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelOffset: -B, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -f / 2 + B);
    return meu(new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: cor })));
  }

  function criarDegrau({ x, alto, cor, painel, numero }, i) {
    const g = new THREE.Group(), L = 1.34, base = new THREE.Group();
    const topo = bloco(L + 0.08, 0.14, 1.42, 0.05, '#fff6de'), frente = bloco(L - 0.26, alto - 0.3, 0.1, 0.1, painel);
    topo.position.y = alto - 0.14;
    frente.position.set(0, 0.08, 0.66);
    base.add(bloco(L, alto - 0.1, 1.34, 0.08, cor), topo, frente);
    const tamanho = [0.78, 0.5, 0.29][i], n = SOR.letras.palavra(String(i + 1), { ...numero, fundura: 0.14, rebordo: 0.13, empurra: 0 }).letras[0];
    n.position.set(0, 0.08 + (alto - 0.3) / 2, 0.75 + tamanho * 0.2);
    n.scale.setScalar(tamanho);
    g.add(SOR.fundir(base, { volume: false }), n);
    g.position.x = x;
    return { g, numero: n };
  }

  function coroa() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('cilindro', '#ffc42e', [0, 0, 0], [0.17, 0.1, 0.17]);
    p('meia', '#e5384f', [0, 0.03, 0], [0.145, 0.13, 0.145]);
    for (let i = 0; i < 6; i++) {
      const s = sin((i / 6) * PI * 2), c = cos((i / 6) * PI * 2);
      p('cone', '#ffc42e', [s * 0.148, 0.12, c * 0.148], [0.06, 0.17, 0.06]);
      p('bolinha', i % 2 ? '#ff5a5f' : '#4cc9f0', [s * 0.15, 0.22, c * 0.15], 0.032);
      p('bolinha', '#ffffff', [s * 0.17, 0, c * 0.17], 0.024);
    }
    return SOR.fundir(g, { volume: false });
  }

  /** Estrado redondo com degraus, lâmpadas à volta e passadeira vermelha. */
  function estrado() {
    const g = new THREE.Group(), p = SOR.pincel(g), R = 2.9;
    p('disco', '#7a4fe0', [0, -0.09, 0], [R, 0.18, R]);
    p('disco', '#ffd23f', [0, -0.05, 0], [R + 0.05, 0.05, R + 0.05]);
    p('disco', '#5a34b8', [0, -0.38, 0], [R + 0.3, 0.36, R + 0.3]);
    p('disco', '#ffd23f', [0, -0.21, 0], [R + 0.36, 0.05, R + 0.36]);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * PI * 2;
      p('bolinha', '#fffbe0', [sin(a) * (R + 0.32), -0.33, cos(a) * (R + 0.32)], 0.05, { luz: true });
    }
    p('caixa', '#e5384f', [0, 0.012, 1.85], [1.02, 0.03, 2.2]);
    for (const l of [-1, 1]) p('caixa', '#ffd23f', [l * 0.47, 0.02, 1.85], [0.06, 0.03, 2.2]);
    for (const l of [-1, 1]) for (const z of [1.15, 1.95, 2.7]) { // postes com corda dourada
      p('cilindro', '#ffc42e', [l * 0.72, 0.24, z], [0.03, 0.48, 0.03]);
      p('esfera', '#ffc42e', [l * 0.72, 0.51, z], 0.06);
      if (z < 2.6) p('cilindro', '#e5384f', [l * 0.72, 0.38, z + 0.39], [0.026, 0.76, 0.026], { rot: [PI / 2, 0, 0] });
    }
    return SOR.fundir(g, { volume: false });
  }

  const PUBLICO = 34, CONFETES = 80, CORES = ['#ffd23f', '#ffffff', '#ffb31a', '#ff8fc8', '#4cc9f0'];

  AFRAME.registerComponent('podio-ranking', {
    init() { this.aberto = false; },

    abrir(placas) {
      if (this.aberto) return;
      this.aberto = true;
      this.placas = placas;
      this.devolver = SOR.vista.tomar({ fov: FOV, near: 0.5, far: 60, ceu: false, chao: '#c9a8ff' });
      this.camara = document.getElementById('camara').getObject3D('camera');
      this.camara.view = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: -DESVIO, offsetY: 0, width: 1, height: 1 };
      this.abriuEm = this.mudouEm = performance.now();
      this.festa = { tempo: 0, maos: false };
      this.cor = new THREE.Color('#ffd23f');
      this.corAlvo = this.cor.clone();

      const g = (this.grupo = new THREE.Group());
      this.el.setObject3D('podio', g);
      this.fundo = SOR.fundoDeEcra(PINTURA, {
        tempo: { value: 0 }, aspeto: { value: 1 }, batida: { value: 0 },
        centro: { value: new THREE.Vector2(DESVIO * 2, 0.12) }, cor: { value: new THREE.Vector3() },
      });
      this.degraus = DEGRAUS.map((d, i) => ({ ...criarDegrau(d, i), alto: d.alto, x: d.x, ordem: d.ordem }));
      this.feixes = [['#ffe08a', -3.3], ['#ff9adf', -1.9], ['#9ad8ff', 1.9], ['#ffe08a', 3.3]].map(([cor, x], i) => {
        const f = SOR.feixe(cor, 1.05, 9, { forca: 0.62 });
        f.position.set(x, -0.2, -2.6);
        f.userData.fase = i * 1.7;
        return f;
      });
      this.foco = SOR.feixe('#fff2c0', 1.5, 9, { forca: 0.7, atras: true }); // luz de cima, em quem está em destaque
      this.foco.rotation.z = PI;
      this.foco.position.set(0, 7.5, 0);
      this.coroa = coroa();
      this.criarPublico();
      this.criarConfetes();
      g.add(this.fundo, estrado(), ...this.degraus.map((d) => d.g), ...this.feixes, this.foco, this.publico, this.confetes);
      this.criarCampeoes();
      this.enquadrar();
    },

    fechar() {
      if (!this.aberto) return;
      this.aberto = false;
      for (const c of this.campeoes) c.el.remove();
      SOR.libertar(this.coroa);
      SOR.libertar(this.grupo);
      this.el.removeObject3D('podio');
      this.camara.view = null;
      this.devolver();
      this.camara.updateProjectionMatrix();
      this.grupo = this.campeoes = this.degraus = null;
    },

    criarCampeoes() {
      this.campeoes = DEGRAUS.map((d, i) => {
        const el = document.createElement('a-entity'), c = { el, id: null, pronto: false };
        el.setAttribute('avatar-pose', { personagem: SOR.personagens.LISTA[0].id });
        el.addEventListener('loaded', () => {
          c.pronto = true;
          const av = el.components['avatar-pose'];
          av.acao('coreografia', { ciclo: true, festa: this.festa, lado: i === 1 ? -1 : 1, atraso: i * 0.08 });
          this.vestir(c, i);
        });
        el.object3D.visible = false;
        this.el.appendChild(el);
        return c;
      });
    },

    vestir(c, i) {
      if (!c.pronto || !c.id) return;
      const av = c.el.components['avatar-pose'];
      const usa = i === 0 && c.usa ? { ...c.usa, chapeu: null } : c.usa; // (o primeiro lugar leva a coroa)
      const aspeto = JSON.stringify([c.id, usa]);
      if (c.aspeto !== aspeto) av.vestir(SOR.personagens.LISTA.find((p) => p.id === c.id) || SOR.personagens.LISTA[0], usa);
      c.aspeto = aspeto;
      if (i === 0) { // a coroa anda com a cabeça
        this.coroa.position.set(0.03, 0.31, -0.01);
        this.coroa.rotation.set(-0.06, 0, -0.12);
        this.coroa.scale.setScalar(1);
        av.cabeca.add(this.coroa);
      }
    },

    porCampeoes(linhas, cor, destaque) {
      this.corAlvo.set(cor);
      this.mudouEm = performance.now();
      this.destaque = destaque >= 0 && destaque < 3 ? destaque : 0;
      this.campeoes.forEach((c, i) => {
        c.id = linhas[i] ? linhas[i].personagem : null;
        c.usa = linhas[i] && linhas[i].usa;
        this.vestir(c, i);
      });
      if (!linhas.length) { this.grupo.add(this.coroa); this.coroa.scale.setScalar(2.2); } // sem campeão: a coroa espera no ar
      if (destaque >= 0 && SOR.audio) { SOR.audio.tocar('perfeito'); SOR.audio.tocar('ovacao'); }
    },

    /** Público de costas, às escuras: cabeças e braços no ar. */
    criarPublico() {
      const mat = new THREE.MeshBasicMaterial({ color: '#160b3f', fog: false });
      mat.userData.proprio = true;
      const cabeca = new THREE.SphereGeometry(0.2, 14, 10), corpo = new THREE.CapsuleGeometry(0.24, 0.5, 4, 12), braco = new THREE.CapsuleGeometry(0.055, 0.42, 3, 8);
      for (const g of [cabeca, corpo, braco]) g.userData.propria = true;
      this.pessoas = Array.from({ length: PUBLICO }, (_, i) => {
        const fila = i % 2;
        return { x: (i / PUBLICO - 0.5) * 13 + random() * 0.2, z: fila * 0.6, y: -fila * 0.3 + random() * 0.14, fase: random(), bracos: random() < 0.55 };
      });
      this.publico = new THREE.Group();
      this.partes = [cabeca, corpo, braco, braco].map((geo) => {
        const m = new THREE.InstancedMesh(geo, mat, PUBLICO);
        m.frustumCulled = false;
        this.publico.add(m);
        return m;
      });
    },

    criarConfetes() {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), CONFETES);
      m.frustumCulled = false;
      this.papeis = Array.from({ length: CONFETES }, (_, i) => {
        m.setColorAt(i, new THREE.Color(CORES[i % CORES.length]));
        return { x: random() * 2 - 1, y: random() * 7 - 1, z: -2.4 + random() * 5, vel: 0.4 + random() * 0.45, fase: random() * 6 };
      });
      this.confetes = meu(m);
    },

    enquadrar() {
      this.aspeto = this.camara.aspect;
      const meia = Math.tan((FOV * PI) / 360), d = max(MEIA_ALTURA, LARGURA_MIN / this.aspeto) / meia, cam = document.getElementById('camara').object3D;
      const desce = (ALTURA_CAMARA - ALVO) / d;
      cam.position.set(0, ALTURA_CAMARA, d);
      cam.rotation.set(-Math.atan(desce), 0, 0);
      // As cabeças do público ficam sempre no fundo do ecrã, a 6,5 m da câmara
      this.publico.position.set(0, ALTURA_CAMARA - 6.5 * (desce + meia) - 0.6, d - 6.5);
      this.camara.updateProjectionMatrix();
      this.fundo.material.uniforms.aspeto.value = this.aspeto;
    },

    tick(tempo, dt) {
      if (!this.aberto || !dt) return;
      if (this.camara.aspect !== this.aspeto) this.enquadrar();
      const t = tempo / 1000, s = Math.min(dt, 100) / 1000, agora = performance.now();
      this.festa.tempo += (s * BPM) / 60;
      const b = this.festa.tempo, bate = exp(-4 * (b % 1)), mudou = (agora - this.mudouEm) / 1000;
      const u = this.fundo.material.uniforms;
      u.tempo.value = t; u.batida.value = bate;
      this.cor.lerp(this.corAlvo, 0.1);
      const { r, g, b: azul } = this.cor.clone().convertLinearToSRGB(); // o shader pinta já em sRGB
      u.cor.value.set(r, g, azul);

      // Os degraus sobem um a um, com quem lá está em cima
      this.degraus.forEach((d, i) => {
        const k = max(0.02, mola(mudou - 0.12 - d.ordem * 0.2)), c = this.campeoes[i];
        d.g.scale.set(1, k, 1);
        d.numero.rotation.y = 0.12 * sin(t * 1.6 + i);
        c.el.object3D.visible = !!c.id && mudou > 0.12 + d.ordem * 0.2;
        c.el.object3D.position.set(d.x, d.alto * k, 0.05);
        this.porPlaca(i, d, k, c, t);
        if (!i && !c.id) { this.coroa.position.set(d.x, d.alto * k + 1.35 + 0.07 * sin(t * 2.2), 0.05); this.coroa.rotation.set(0.12, t * 0.9, 0); }
      });
      this.feixes.forEach((f) => { f.rotation.set(-0.12, 0, sin(t * 0.7 + f.userData.fase) * 0.42 - f.position.x * 0.03); });
      this.foco.position.x += (this.degraus[this.destaque || 0].x - this.foco.position.x) * 0.12;
      this.animarPublico(b);
      this.animarConfetes(t, s);
    },

    /** A placa HTML com o nome e os pontos fica por cima da cabeça (ou do degrau, se o lugar está livre). */
    porPlaca(i, d, k, c, t) {
      const v = (this.ponto = this.ponto || new THREE.Vector3());
      v.set(d.x, d.alto * k + (!c.id ? 0.62 + 0.04 * sin(t * 2.2 + i) : i ? 2.28 : 2.52), 0.05).project(this.camara);
      const el = this.placas[i];
      const { largura, altura } = SOR.escala;
      el.style.transform = `translate(${((v.x + 1) / 2) * largura}px, ${((1 - v.y) / 2) * altura}px) translate(-50%, -100%)`;
      el.style.opacity = k > 0.7 ? 1 : 0;
    },

    animarPublico(b) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), um = new THREE.Vector3(1, 1, 1);
      this.pessoas.forEach((z, i) => {
        const y = z.y + abs(sin(PI * (b + z.fase * 0.25))) * 0.12, abana = sin(PI * b + z.fase * 3) * 0.28;
        const por = (parte, x, dy, giro) => this.partes[parte].setMatrixAt(i, m.compose(p.set(z.x + x, y + dy, z.z), q.setFromEuler(e.set(0, 0, giro)), um));
        por(0, 0, 0.52, 0); por(1, 0, 0, 0);
        const fora = z.bracos ? 0 : -9; // quem não tem os braços no ar esconde-os por baixo do chão
        por(2, -0.24 + abana * -0.25, 0.62 + fora, abana + 0.1); por(3, 0.24 + abana * -0.25, 0.62 + fora, abana - 0.1);
      });
      for (const x of this.partes) x.instanceMatrix.needsUpdate = true;
    },

    animarConfetes(t, s) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), tam = new THREE.Vector3(1, 1, 1);
      const largura = LARGURA_MIN * 1.7;
      this.papeis.forEach((p, i) => {
        p.y -= p.vel * s;
        if (p.y < -1) p.y = 6;
        pos.set(p.x * largura - 1 + sin(t * 1.4 + p.fase) * 0.2, p.y, p.z);
        this.confetes.setMatrixAt(i, m.compose(pos, q.setFromEuler(e.set(t * 2.2 + p.fase, t * 1.7 + p.fase * 2, 0)), tam));
      });
      this.confetes.instanceMatrix.needsUpdate = true;
    },
  });
})();
