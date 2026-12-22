/*
 * duelo.js — Componente A-Frame: o cenário do ecrã "COMO QUERES JOGAR?".
 *
 * Corpo contra telemóvel, como o ecrã de um combate: à esquerda, a azul, o boneco imita o
 * jogador; à direita, a rosa, outra personagem mostra o telemóvel. No meio, um relâmpago.
 * O lado que está a ser escolhido empurra o relâmpago e ganha terreno: o do corpo avança com o
 * braço esquerdo esticado (SOR.escolha.progresso), e qualquer um com o rato em cima do cartão.
 *
 *   const duelo = document.getElementById('duelo').components['duelo-escolha'];
 *   duelo.abrir();   duelo.fechar();
 */
(function () {
  const THREE = AFRAME.THREE;
  const { sin, PI, abs, exp, max, min } = Math;
  const FOV = 34, CAMARA_Y = 1.28, CAMARA_Z = 7;
  const MEIA = Math.tan((FOV * PI) / 360) * CAMARA_Z; // meia altura do que se vê em z = 0
  const MARGEM_MIN = 95;                               // px: com menos, as personagens não cabem

  /* ======================= Fundo ======================= */
  const PINTURA = `
    uniform float tempo, aspeto, meio;
    uniform sampler2D corpo, comando;

    float serra(float v) { return abs(fract(v) - 0.5) * 2.0 - 0.5; } // ziguezague de −0,5 a 0,5

    vec3 pintar(vec2 p, vec2 centro, vec3 cor, vec3 clara, vec3 escura, float roda) {
      vec2 q = p - centro;
      float r = length(q), a = atan(q.y, q.x);
      vec3 c = mix(clara, cor, smoothstep(0.3, 1.0, r));
      c = mix(c, escura, smoothstep(0.75, 1.9, r));
      float raio = sin(a * 12.0 + roda * (r * 0.5 - tempo * 0.4));
      raio = smoothstep(-0.5, 0.5, raio / max(fwidth(raio), 0.0001));
      return mix(c, clara, raio * 0.3 * smoothstep(0.1, 0.6, r));
    }

    void main() {
      vec2 p = vPos * vec2(aspeto, 1.0);
      float px = fwidth(p.y);
      float x = meio + p.y * 0.2 + 0.2 * serra(p.y * 1.3 + 0.25) + 0.07 * serra(p.y * 3.7 - tempo * 0.9);
      float d = p.x - x;

      vec3 azul = pintar(p, vec2(-0.37 * aspeto, 0.05), vec3(0.13, 0.64, 0.97), vec3(0.55, 0.88, 1.0), vec3(0.04, 0.24, 0.74), 1.0);
      vec3 rosa = pintar(p, vec2(0.37 * aspeto, 0.05), vec3(0.98, 0.33, 0.64), vec3(1.0, 0.72, 0.85), vec3(0.60, 0.08, 0.50), -1.0);
      mat2 roda = mat2(0.966, 0.259, -0.259, 0.966);
      azul = mix(azul, vec3(1.0), 0.24 * texture2D(corpo, roda * p * 0.7 + vec2(-0.014, -0.032) * tempo).a);
      rosa = mix(rosa, vec3(1.0), 0.24 * texture2D(comando, roda * p * 0.7 + vec2(0.014, -0.032) * tempo).a);
      vec3 c = mix(azul, rosa, smoothstep(-px, px, d));

      // Pontos de banda desenhada: crescem ao pé do relâmpago
      vec2 g = mat2(0.707, 0.707, -0.707, 0.707) * p * 15.0;
      float ponto = length(fract(g) - 0.5), tam = 0.66 * smoothstep(0.75, 0.1, abs(d));
      c = mix(c, mix(vec3(0.02, 0.20, 0.66), vec3(0.62, 0.05, 0.45), step(0.0, d)), 0.38 * smoothstep(15.0 * px, -15.0 * px, ponto - tam));

      // Relâmpago: branco, com contorno azul-escuro e a grossura a tremer
      float largo = 0.026 + 0.014 * sin(p.y * 9.0 + tempo * 5.0);
      c = mix(c, vec3(0.05, 0.08, 0.19), smoothstep(px, -px, abs(d) - largo - 0.024));
      c = mix(c, vec3(1.0, 0.98, 0.84), smoothstep(px, -px, abs(d) - largo));
      gl_FragColor = vec4(c, 1.0);
    }`;

  /* Símbolos do fundo: poses de um lado, comandos do outro */
  const linha = (g, larg, ...pontos) => { g.lineWidth = larg; g.beginPath(); pontos.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); };
  const bola = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
  const figura = (braco, perna) => (g) => { // braço e perna = [x, y] da mão e do pé
    bola(g, 0, -0.68, 0.26);
    linha(g, 0.36, [0, -0.2], [0, 0.18]);
    for (const l of [-1, 1]) {
      linha(g, 0.2, [l * 0.1, -0.28], [l * braco[0], braco[1]]);
      linha(g, 0.22, [l * 0.08, 0.24], [l * perna[0], perna[1]]);
    }
  };
  const CORPO = [figura([0.72, -0.86], [0.24, 0.92]), figura([0.9, -0.28], [0.2, 0.92]), figura([0.8, -0.72], [0.62, 0.9])];
  const COMANDO = [
    (g) => { // telemóvel deitado
      g.lineWidth = 0.17; g.beginPath(); g.roundRect(-0.98, -0.54, 1.96, 1.08, 0.24); g.stroke();
      linha(g, 0.16, [-0.72, 0], [-0.28, 0]); linha(g, 0.16, [-0.5, -0.22], [-0.5, 0.22]);
      bola(g, 0.35, 0.14, 0.14); bola(g, 0.66, -0.14, 0.14);
    },
    (g) => { linha(g, 0.56, [-0.62, 0], [0.62, 0]); linha(g, 0.56, [0, -0.62], [0, 0.62]); }, // cruz
    (g) => { for (const [x, y] of [[0, -0.6], [0.6, 0], [0, 0.6], [-0.6, 0]]) bola(g, x, y, 0.3); },   // quatro botões
  ];

  /* ======================= Telemóvel na mão ======================= */
  function telemovel() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('caixa', '#0d1430', [0, 0, 0], [0.4, 0.24, 0.03]);
    p('caixa', '#ffffff', [0, 0, 0.012], [0.365, 0.205, 0.02], { luz: true });
    p('caixa', '#ff8fc8', [0, 0, 0.016], [0.335, 0.175, 0.02], { luz: true });
    p('caixa', '#ffffff', [-0.09, 0, 0.026], [0.1, 0.034, 0.02], { luz: true });
    p('caixa', '#ffffff', [-0.09, 0, 0.026], [0.034, 0.1, 0.02], { luz: true });
    p('cilindro', '#ffd23f', [0.06, -0.022, 0.026], [0.026, 0.02, 0.026], { luz: true, rot: [PI / 2, 0, 0] });
    p('cilindro', '#6fdc7c', [0.118, 0.022, 0.026], [0.026, 0.02, 0.026], { luz: true, rot: [PI / 2, 0, 0] });
    SOR.fundir(g, { volume: false });
    // Ondas da ligação: abrem-se por cima, uma atrás da outra
    const ondas = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 24, PI * 0.6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
      m.geometry.userData.propria = m.material.userData.proprio = true;
      m.rotation.z = PI * 0.2;
      m.position.y = 0.04;
      g.add(m);
      return m;
    });
    return { g, ondas };
  }

  function base(cor) {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('disco', '#ffffff', [0, -0.05, 0], [0.74, 0.06, 0.74]);
    p('disco', '#0d1430', [0, -0.042, 0], [0.69, 0.06, 0.69]);
    p('disco', cor, [0, -0.035, 0], [0.62, 0.06, 0.62], { luz: true });
    return SOR.fundir(g, { volume: false });
  }

  // [forma, cor, lado, parte da margem, y, tamanho]
  const NO_AR = [['estrela', '#ffd23f', -1, 0.3, 2.95, 0.15], ['nota', '#ffffff', -1, 0.72, 2.6, 0.14], ['estrela', '#ffffff', -1, 0.24, 0.1, 0.1],
    ['raio', '#ffd23f', 1, 0.32, 2.75, 0.18], ['estrela', '#ffffff', 1, 0.74, 2.95, 0.12], ['raio', '#ffffff', 1, 0.24, 0.12, 0.1]];
  const mola = (t) => (t <= 0 ? 0 : 1 - exp(-6.5 * t) * Math.cos(13 * t));

  AFRAME.registerComponent('duelo-escolha', {
    init() { this.aberto = false; },

    abrir() {
      if (this.aberto) return;
      this.aberto = true;
      this.inicio = performance.now();
      this.meio = 0;
      this.devolver = SOR.vista.tomar({ fov: FOV, near: 0.5, far: 40, ceu: false, chao: '#ffffff' });
      this.camara = document.getElementById('camara').getObject3D('camera');
      const cam = document.getElementById('camara').object3D;
      cam.position.set(0, CAMARA_Y, CAMARA_Z);
      cam.rotation.set(0, 0, 0);
      this.cartoes = { gestos: document.getElementById('opcao-gestos'), comando: document.getElementById('opcao-comando') };

      const g = (this.grupo = new THREE.Group());
      this.el.setObject3D('duelo', g);
      this.fundo = SOR.fundoDeEcra(PINTURA, {
        tempo: { value: 0 }, aspeto: { value: 1 }, meio: { value: 0 },
        corpo: { value: SOR.azulejo(CORPO) }, comando: { value: SOR.azulejo(COMANDO) },
      });
      this.ar = NO_AR.map(([forma, cor, lado, f, y, tam], i) => ({ obj: SOR.flutuante(forma, cor), lado, f, y, tam, fase: i * 1.9 }));
      this.tele = telemovel();

      // À esquerda, o boneco do jogador; à direita, outra personagem
      const lista = SOR.personagens.LISTA, eu = lista.indexOf(SOR.personagens.atual);
      const avatar = document.getElementById('avatar');
      this.antes = { pos: avatar.object3D.position.clone(), rot: avatar.object3D.rotation.clone() };
      avatar.components['avatar-pose'].acao('balancar', { ciclo: true });
      const rival = document.createElement('a-entity');
      rival.setAttribute('avatar-pose', { personagem: lista[(eu + 3) % lista.length].id });
      rival.addEventListener('loaded', () => {
        const av = rival.components['avatar-pose'];
        av.acao('mostrar', { ciclo: true });
        av.raiz.add(this.tele.g);
      });
      this.el.appendChild(rival);
      this.lados = [
        { el: avatar, base: base('#4cc9f0'), lado: -1 },
        { el: rival, base: base('#ff8fc8'), lado: 1 },
      ];
      g.add(this.fundo, ...this.ar.map((a) => a.obj), ...this.lados.map((l) => l.base));
      this.enquadrar();
    },

    fechar() {
      if (!this.aberto) return;
      this.aberto = false;
      const [eu, rival] = this.lados;
      eu.el.object3D.position.copy(this.antes.pos);
      eu.el.object3D.rotation.copy(this.antes.rot);
      eu.el.object3D.scale.setScalar(1); // (em janelas pequenas encolhe para caber)
      eu.el.components['avatar-pose'].acao(null);
      SOR.libertar(this.tele.g);
      rival.el.remove();
      for (const nome of ['corpo', 'comando']) this.fundo.material.uniforms[nome].value.dispose();
      SOR.libertar(this.grupo);
      this.el.removeObject3D('duelo');
      this.devolver();
    },

    /** As personagens ficam no meio das margens, entre os cartões e as pontas do ecrã. */
    enquadrar() {
      this.largura = innerWidth;
      this.altura = innerHeight;
      this.aspeto = this.camara.aspect;
      const margem = this.cartoes.gestos.offsetLeft, cabe = margem >= MARGEM_MIN;
      const emMetros = (px) => (px / SOR.escala.altura) * 2 * MEIA, ponta = MEIA * this.aspeto;
      for (const { el, base: disco, lado } of this.lados) {
        const x = lado * (ponta - emMetros(margem * (lado < 0 ? 0.6 : 0.69))), tam = min(1, emMetros(margem) / 1.05);
        el.object3D.visible = disco.visible = cabe;
        for (const o of [el.object3D, disco]) { o.position.set(x, 0, 0); o.scale.setScalar(tam); }
        el.object3D.rotation.set(0, -Math.atan2(x, CAMARA_Z) * 0.8, 0);
      }
      for (const a of this.ar) { a.x = a.lado * (ponta - emMetros(margem * a.f)); a.obj.visible = cabe; }
    },

    tick(tempo, dt) {
      if (!this.aberto || !dt) return;
      if (this.camara.aspect !== this.aspeto || this.largura !== innerWidth || this.altura !== innerHeight) this.enquadrar();
      const t = tempo / 1000, s = min(dt, 100) / 1000, aberto = (performance.now() - this.inicio) / 1000;

      // Quem está a ganhar? O gesto leva o azul até ao fim do ecrã
      const p = SOR.escolha.progresso;
      let alvo = p > 0 ? p * p * (this.aspeto + 0.5) : 0;
      if (!p && this.cartoes.gestos.matches(':hover')) alvo = 0.16;
      if (!p && this.cartoes.comando.matches(':hover')) alvo = -0.16;
      this.meio += (alvo - this.meio) * (1 - exp(-s * 9));
      const u = this.fundo.material.uniforms;
      u.tempo.value = t; u.aspeto.value = this.aspeto;
      u.meio.value = this.meio + (1 - mola(aberto * 0.9)) * -this.aspeto; // ao abrir, o azul entra a deslizar

      const av = this.lados[1].el.components && this.lados[1].el.components['avatar-pose'];
      if (av && av.juntas) { // o telemóvel segue a mão
        const { g, ondas } = this.tele;
        g.position.copy(av.juntas.maoDir.position).add({ x: -0.01, y: 0.12, z: 0.06 });
        g.rotation.set(-0.08, -0.12, 0.22 * sin(t * 2.6));
        ondas.forEach((o, i) => {
          const k = (t * 0.8 + i / 3) % 1;
          o.scale.setScalar(0.55 + k * 1.1);
          o.position.y = 0.05 + k * 0.1;
          o.material.opacity = sin(PI * k);
        });
      }
      this.ar.forEach((a, i) => {
        a.obj.position.set(a.x + sin(t * 0.8 + a.fase) * 0.05, a.y + sin(t * 1.4 + a.fase) * 0.09, -0.4);
        a.obj.rotation.set(0, sin(t * 0.9 + a.fase) * 0.6, sin(t * 0.6 + a.fase) * 0.3);
        a.obj.scale.setScalar(a.tam * max(0.001, mola(aberto - 0.3 - i * 0.08)) * (1 + 0.08 * abs(sin(t * 3))));
      });
    },
  });
})();
