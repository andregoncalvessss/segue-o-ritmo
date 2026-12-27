/*
 * bombeiros.js — "BOMBEIROS MALUCOS": o jogo A DOIS. Duas pessoas à frente da mesma câmara seguram uma rede e
 * salvam os bichos que saltam de um prédio (queimou-se uma torrada).
 *
 * Porquê: a solidão é um dos maiores problemas de quem envelhece, e quase tudo neste jogo se joga sozinho. Aqui só se
 * ganha em conjunto: avó e neto, dois amigos num centro de dia. Ninguém joga CONTRA ninguém e quem tem menos força
 * não estraga o jogo ao outro.
 *
 * Regras:
 *  - O bicho cai na rede na batida em que o anel se fecha. Se os DOIS levantarem os braços nessa altura, sobe bem alto;
 *    com alguns saltos bons (dois ou três) vai parar ao carro dos bombeiros e está salvo.
 *  - Levantar mesmo ao mesmo tempo (JUNTOS!) vale por dois saltos. No fim diz-se a SINTONIA dos dois.
 *  - Se só um levantar, ou nenhum, o bicho dá um saltinho e tenta-se outra vez. Nunca cai nem se perde.
 *  - Cada um levanta até onde consegue: conta o movimento, não a altura. O jogo aprende, durante a partida, até onde
 *    vai a mão de cada pessoa (basta uma mão). Joga-se de pé ou sentado, ou um de cada maneira.
 *
 * A câmara segue as duas pessoas (detetor-pose.js, jogarADois) e quem está à esquerda no ecrã é o bombeiro da esquerda.
 * Só com o corpo. O cenário está em quartel.js e a contagem e as pausas em jogo-corpo.js.
 * Uso:  <a-entity jogo-bombeiros="ativo: true; dificuldade: media"></a-entity>
 */
SOR.bombeiros = { FICHA: { id: 'bombeiros', nome: 'BOMBEIROS MALUCOS', curto: 'A DOIS', cor: '#ff7a5c', lado: '#c23b2e' } };

(function () {
  const THREE = AFRAME.THREE;
  const { abs, atan, tan, exp, floor, max, min, random, round, sin, PI } = Math;
  const $ = (id) => document.getElementById(id);
  const cfg = () => SOR.config.BOMBEIROS;
  const { limitar, lerp } = SOR.utils;
  const som = (nome, n) => { if (SOR.audio) SOR.audio.tocar(nome, n); };
  const flash = (tipo, texto, lado, pos) => document.dispatchEvent(new CustomEvent('sor-flash', { detail: { tipo, texto, lado, pos } }));
  const BICHOS = ['gato', 'panda', 'sapo', 'pinguim'], TAMANHO = 0.5;
  // Em quem se veste o segundo bombeiro: um par de idades diferentes, como avó e neto
  const PAR = { leo: 'avorosa', bia: 'avoze', avorosa: 'leo', avoze: 'bia' };

  /** Capacete de bombeiro, à medida da cabeça do boneco. */
  function capacete() {
    const g = new THREE.Group(), p = SOR.pincel(g);
    p('meia', '#ff4a4a', [0, 0.05, -0.01], [0.325, 0.33, 0.335]); p('disco', '#ff4a4a', [0, 0.055, -0.03], [0.4, 0.03, 0.43]);
    p('caixa', '#ffd23f', [0, 0.2, 0.29], [0.15, 0.17, 0.05], { rot: [-0.35, 0, 0] }); p('caixa', '#ffd23f', [0, 0.36, -0.03], [0.05, 0.07, 0.5]);
    return SOR.fundir(g);
  }

  AFRAME.registerComponent('jogo-bombeiros', {
    ...SOR.jogoDeCorpo({ id: 'bombeiros', estilo: 'estadio', cfg, dois: true }),

    init() {
      this.avatarEl = $('avatar');
      this.camaraEl = $('camara');
      this.grupo = new THREE.Group();
      this.el.object3D.add(this.grupo);
      this.els = { painel: $('painel-bombeiros'), conta: $('bombeiros-conta'), pontos: $('bombeiros-pontos'), combo: $('bombeiros-combo'), medidor: $('bombeiros-medidor'), dica: $('bombeiros-dica') };
      this.estado = 'inativo';
      this.aoReceberPose = (e) => this.receberDois(e.detail);
      document.addEventListener('sor-dupla', this.aoReceberPose);
    },
    remove() { document.removeEventListener('sor-dupla', this.aoReceberPose); },

    /** Nos menus (pausa e fim) volta a haver um só jogador: é ele que aponta para os botões. */
    mudarEstado(estado, mensagem, submensagem = '', resultado) {
      this.estado = estado;
      this.mensagem = mensagem;
      SOR.detetorPose.jogarADois(['preparar', 'contagem', 'jogar', 'pausa-auto', 'retomar'].includes(estado));
      document.dispatchEvent(new CustomEvent('sor-hud', { detail: { jogo: 'bombeiros', estado, mensagem, submensagem, resultado, ritmo: estado === 'contagem' } }));
    },

    /* ---------------- Ciclo ---------------- */
    comecar() {
      const C = cfg();
      this.dif = C.DIFICULDADES[this.data.dificuldade] || C.DIFICULDADES.media;
      this.gente = [0, 1].map(() => ({ h: null, baixo: null, alto: null, H: 0, armado: false, subiu: -9999, visto: 0, y: 0 }));
      Object.assign(this, { pontos: 0, combo: 0, melhorCombo: 0, bons: 0, juntos: 0, salvos: 0, sintonia: [], vez: 0, bichos: [], salvas: [], cova: null, ultimoTipo: 0 });
      this.montar();
      this.els.painel.classList.remove('escondido');
      this.els.dica.classList.remove('guardada');
      this.painel();
      this.comecarBase();
      this.primeira = C.BATIDAS_CONTAGEM + this.dif.passo + 1;
    },

    montar() {
      const C = cfg(), av = this.avatarEl.components['avatar-pose'];
      this.quartel = SOR.quartel.criar();
      this.efeitos = SOR.premios.efeitos();
      this.aneis = [0, 1].map(() => SOR.anelDeRitmo());
      this.grupo.add(this.quartel.g, this.efeitos.g, ...this.aneis.map((a) => a.g));
      this.outroEl = document.createElement('a-entity');
      this.outroEl.setAttribute('avatar-pose', { personagem: PAR[SOR.personagens.atual.id] || 'bia', pessoa: 2 });
      this.el.appendChild(this.outroEl);
      this.avatarEl.object3D.visible = true;
      this.avatarEl.object3D.position.set(-C.LADO, 0, 0);
      this.outroEl.object3D.position.set(C.LADO, 0, 0);
      av.acao(null);
      this.capacetes = [capacete(), capacete()];
      const lista = (id) => SOR.personagens.LISTA.find((p) => p.id === id);
      this.modelos = BICHOS.map((id) => SOR.personagens.figura(lista(id), { braco: [0.8, 0.7, 0], anteBraco: [0.5, 1, 0], perna: [0.45, -1, 0.1] }));
      this.pontas = [new THREE.Vector3(-0.9, 1, 0), new THREE.Vector3(0.9, 1, 0)];
      this.devolver = SOR.vista.tomar({ fov: C.CAMARA_FOV, near: 0.3, far: 120, ceu: false, chao: '#dfe6f8', nevoeiro: { type: 'linear', color: this.quartel.HORIZONTE, near: 14, far: 60 } });
    },

    parar() {
      this.pararBase();
      SOR.detetorPose.jogarADois(false);
      this.els.painel.classList.add('escondido');
      if (!this.quartel) return;
      const av = this.avatarEl.components['avatar-pose'];
      for (const c of this.capacetes) { c.removeFromParent(); SOR.libertar(c); }
      this.outroEl.remove();
      for (const a of this.aneis) SOR.libertar(a.g);
      for (const m of this.modelos) SOR.libertar(m);
      this.quartel.libertar();
      this.efeitos.libertar();
      this.grupo.clear();
      this.quartel = this.efeitos = this.outroEl = null;
      this.bichos = []; this.salvas = [];
      this.devolver();
      this.avatarEl.object3D.position.set(0, 0, 0);
      av.acao(null);
    },

    /* ---------------- As duas pessoas ---------------- */
    receberDois({ pessoas, t }) {
      if (this.estado === 'inativo' || !this.gente) return;
      if (pessoas[0] && pessoas[1]) this.ultimaPoseT = t; // (sem uma delas o jogo espera: jogo-corpo.js)
      pessoas.forEach((pose, i) => { if (pose) this.lerMaos(this.gente[i], pose, t); });
    },

    /**
     * H = 0 (mãos em baixo) … 1 (no ponto mais alto desta pessoa). Os limites aprendem-se: o de baixo segue a mão quando
     * ela desce e o de cima sobe com ela; se ficarem altos demais, vão-se chegando ao que a pessoa faz agora.
     */
    lerMaos(p, pose, t) {
      const M = SOR.medidas, C = cfg(), tam = M.tamanho(pose);
      if (!tam) return;
      const alturas = ['left', 'right'].map((lado) => { const m = M.mao(pose, lado), o = pose[`${lado}_shoulder`]; return m ? (o.y - m.y) / tam : null; }).filter((v) => v !== null);
      if (!alturas.length) return;
      const h = max(...alturas), dt = min(200, t - p.visto);
      p.visto = t;
      if (p.baixo === null) { p.baixo = min(h, -0.3); p.alto = p.baixo + C.CURSO[0]; }
      p.baixo += (h - p.baixo) * (h < p.baixo ? 0.3 : dt / 9000);
      p.alto = max(p.alto - dt / 14000, h);
      p.alto = limitar(p.alto, p.baixo + C.CURSO[0], p.baixo + C.CURSO[1]);
      p.h = h;
      p.H = limitar((h - p.baixo) / (p.alto - p.baixo), 0, 1);
      if (p.H < C.ARMAR) p.armado = true;
      else if (p.H > C.SUBIR && p.armado) { p.armado = false; p.subiu = t - C.ATRASO_MS - SOR.detetorPose.atrasoAMais; }
    },

    /** Os bonecos seguram a rede: os braços vão para o lado dela, à altura das mãos de cada pessoa. */
    segurarRede(dt) {
      const avs = [this.avatarEl, this.outroEl].map((el) => el && el.components['avatar-pose']);
      avs.forEach((av, i) => {
        if (!av || !av.raiz) return;
        const p = this.gente[i], dentro = i ? -1 : 1; // para que lado do ecrã está a rede
        p.y = lerp(p.y, this.estado === 'jogar' || this.estado === 'contagem' ? p.H : 0, 1 - exp(-dt / 55));
        if (this.capacetes[i].parent !== av.cabeca) { av.cabeca.add(this.capacetes[i]); }
        if (this.estado !== 'fim' && av.emAcao() !== 'ensinar') {
          av.acao('ensinar', { ciclo: true, mover: (q, por) => {
            const y = p.y, a = -0.85 + 1.75 * y, agacha = max(0, 0.3 - y) * 0.9;
            q.y = 0.1 * y - 0.16 * agacha; q.rz = -dentro * 0.06 * (1 - y);
            por((l) => ({ bracoSup: l === dentro ? [0.75, a, 0.45] : [-0.35, a * 0.8, 0.95], anteBraco: l === dentro ? [0.95, a, 0.25] : [-1, a, 0.6], coxa: [0.22, -1, 0.6 * agacha], canela: [0.1, -1, -0.6 * agacha] }));
          } });
        }
        const mao = av.juntas[dentro > 0 ? 'maoDir' : 'maoEsq'], ponta = this.pontas[i];
        mao.getWorldPosition(ponta);
        ponta.x += dentro * 0.05; ponta.z = 0.12;
      });
    },

    /* ---------------- Os bichos ----------------
     * Cada queda na rede tem a sua batida, a contar do princípio (vez). Com duas filas, vão caindo à vez. */
    batidaDaVez(n) { return this.primeira + n * this.dif.passo; },

    /** O próximo bicho aparece à janela e salta a tempo de cair na vez n. */
    chamar(n) {
      const modelo = this.modelos[floor(random() * this.modelos.length)], m = modelo.clone();
      m.scale.setScalar(TAMANHO);
      this.grupo.add(m);
      this.bichos.push({ m, n, x: (random() - 0.5) * 0.7, saltos: 0, estado: 'janela', roda: random() < 0.5 ? -1 : 1, falhas: 0 });
    },

    jogarVezes(tj, agora) {
      const D = this.dif, ms = this.msBatida;
      for (let f = 0; f < D.filas; f++) { // uma fila sem bicho chama outro
        const n = this.vez + ((f - this.vez) % D.filas + D.filas) % D.filas;
        if (n < D.quedas && !this.bichos.some((b) => b.n % D.filas === f)) this.chamar(tj > (this.batidaDaVez(n) - 1.6) * ms ? n + D.filas : n);
      }
      if (this.vez >= D.quedas) { if (tj > (this.batidaDaVez(this.vez - 1) + 3.2) * ms) this.terminar(); return; }
      const T = this.batidaDaVez(this.vez) * ms, b = this.bichos.find((q) => q.n === this.vez);
      if (!b) { if (tj > T) this.vez++; return; }
      if (tj < T) return;
      if (b.estado !== 'rede') { b.estado = 'rede'; b.em = tj; this.quartel.rede.tremer(0.5); som('ploc'); }
      // Quem levantou os braços nesta queda? (subiu está em performance.now; T em tempo de jogo)
      const agoraT = agora - (tj - T), dentro = this.gente.map((p) => p.subiu > agoraT - D.janela[0] && p.subiu < agoraT + D.janela[1]);
      if (!(dentro[0] && dentro[1]) && tj < T + D.janela[1]) return;
      this.saltar(b, dentro, tj);
      this.vez++;
    },

    saltar(b, dentro, tj) {
      const C = cfg(), P = C.PONTOS, D = this.dif, ambos = dentro[0] && dentro[1], [E, R] = this.gente, dif = abs(E.subiu - R.subiu), juntos = ambos && dif < D.juntos;
      const onde = { x: b.x, y: this.quartel.rede.altura(b.x) + 0.7, z: 0.5 };
      if (dentro[0] || dentro[1]) document.dispatchEvent(new CustomEvent('sor-movimento', { detail: { jogo: 'bombeiros' } }));
      this.quartel.rede.tremer(ambos ? 1.4 : 0.6);
      b.de = { x: b.x, y: this.quartel.rede.altura(b.x) };
      b.em = tj;
      if (!ambos) {
        this.combo = 0;
        b.falhas++;
        som('mola', 0);
        // (quem ficou com os braços no ar não pode voltar a levantá-los: primeiro tem de os baixar)
        dentro.forEach((d, i) => { if (!d) this.efeitos.numero(this.gente[i].H > 0.6 ? 'BAIXA!' : 'LEVANTA!', { x: (i ? 1 : -1) * (C.LADO + 0.1), y: 2.35, z: 0.3 }, '#ffffff', 1.9); });
        if (b.falhas % 3 === 2 && !dentro[0] && !dentro[1]) document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto: 'Levantem os braços os dois quando o anel se fechar. Depois baixem-nos.', chave: 'bombeiros-ajuda', repetirMs: 12000 } }));
        this.voar(b, dentro[0] || dentro[1] ? 0.9 : 0.55, tj);
        this.painel();
        return;
      }
      this.bons++;
      this.combo++;
      this.melhorCombo = max(this.melhorCombo, this.combo);
      this.sintonia.push(max(0, 1 - dif / C.SINTONIA_MS));
      b.saltos += juntos ? 2 : 1;
      let base = P.salto + min(P.comboMax, this.combo - 1) * P.combo;
      if (juntos) { this.juntos++; base += P.juntos; }
      som('mola', juntos ? 2 : 1);
      this.efeitos.estalar(onde, juntos ? ['#ffd23f', '#ffffff', '#ff8fc8'] : ['#4cc9f0', '#ffffff'], juntos ? 18 : 9, juntos ? 1.5 : 1);
      if (b.saltos >= D.precisa) {
        b.estado = 'salvo';
        b.para = this.quartel.lugar(this.salvos);
        this.salvos++;
        base += P.salvo;
        som('truque', this.salvos % 5);
        flash('perfeito', 'SALVO!', 1, { x: 2.5, y: 4.1, z: 0 });
        if (this.salvos === 3) this.els.dica.classList.add('guardada');
      } else {
        if (juntos) flash('boa', 'JUNTOS!', 1, { x: 2.3, y: 4.1, z: 0 });
        this.voar(b, juntos ? 2.9 : 2.2, tj);
      }
      const ganho = SOR.valer(base, this.data.dificuldade);
      this.pontos += ganho;
      this.efeitos.numero(`+${ganho}`, onde, juntos ? '#ffd23f' : '#ffffff', 1.7);
      this.painel(true);
    },

    /** Lança um bicho para cair na sua próxima vez. */
    voar(b, alto, tj) {
      b.n += this.dif.filas;
      b.estado = b.n < this.dif.quedas ? 'ar' : 'adeus'; // (acabou o tempo: ainda vai para o carro)
      b.alto = alto;
      b.voltas = alto > 2 ? b.roda * (alto > 2.6 ? 2 : 1) : 0;
      b.alvoX = (random() - 0.5) * 0.7;
      if (b.estado === 'adeus') { b.estado = 'salvo'; b.para = { x: 2.3 + random() * 0.5, y: 0, z: 0.4 }; b.apé = true; }
    },

    moverBichos(tj, t) {
      const ms = this.msBatida, J = this.quartel.JANELA, C = cfg();
      let cova = null;
      for (const b of this.bichos) {
        const o = b.m.position, r = b.m.rotation, T = this.batidaDaVez(b.n) * ms;
        b.m.scale.setScalar(TAMANHO);
        if (b.estado === 'janela') { // espreita, acena e salta
          const parte = T - C.QUEDA_MS, k = limitar((tj - parte) / C.QUEDA_MS, 0, 1);
          if (!b.desde) b.desde = tj;
          if (k <= 0) { o.set(J.x + 0.05 * sin(t * 5), J.y - 0.75 + 0.45 * limitar((tj - b.desde) / 350, 0, 1) + 0.04 * abs(sin(t * 7)), J.z - 0.08); r.set(0, 0.25 * sin(t * 4), 0); continue; }
          if (!b.saltou) { b.saltou = true; som('bolha'); }
          o.set(lerp(J.x, b.x, k), lerp(J.y - 0.3, this.quartel.rede.altura(b.x), k) + 4 * 1.0 * k * (1 - k), lerp(J.z, 0, min(1, k * 1.6)));
          r.set(0, 0, b.roda * PI * 2 * k);
        } else if (b.estado === 'ar') {
          const k = limitar((tj - b.em) / (T - b.em), 0, 1), x = lerp(b.de.x, b.alvoX, k);
          o.set(x, lerp(b.de.y, this.quartel.rede.altura(b.alvoX), k) + 4 * b.alto * k * (1 - k), 0);
          r.set(0, 0, b.voltas * PI * 2 * limitar(k * 1.1, 0, 1));
          if (k >= 1) b.x = b.alvoX;
        } else if (b.estado === 'rede') { // afunda-se na rede, à espera de que os dois a levantem
          const k = limitar((tj - b.em) / this.dif.janela[1], 0, 1), fundo = 0.34 * sin(min(1, k * 1.6) * PI / 2);
          if (b.alvoX !== undefined) b.x = b.alvoX;
          o.set(b.x, this.quartel.rede.altura(b.x) - fundo, 0); r.set(0, 0, 0);
          b.m.scale.set(TAMANHO * (1 + 0.25 * fundo), TAMANHO * (1 - 0.5 * fundo), TAMANHO * (1 + 0.25 * fundo));
          cova = { x: b.x, z: 0, y: fundo };
        } else { // salvo: vai pelo ar até ao carro
          const k = limitar((tj - b.em) / (b.apé ? 900 : C.SALVAR_MS), 0, 1), p = b.para;
          o.set(lerp(b.de.x, p.x, k), lerp(b.de.y, p.y, k) + 4 * (b.apé ? 0.5 : 1.7) * k * (1 - k), lerp(0, p.z, k));
          r.set(0, 0, b.apé ? 0 : -PI * 4 * k);
          if (k >= 1) { b.pronto = true; this.efeitos.puf({ x: p.x, y: p.y, z: p.z + 0.2 }); if (!b.apé) som('apanhar'); this.salvas.push(b); }
        }
      }
      if (this.bichos.some((b) => b.pronto)) this.bichos = this.bichos.filter((b) => !b.pronto);
      return cova;
    },

    /** Os que já estão no carro dão saltinhos ao ritmo da música. */
    festejarSalvos(batida) {
      const k = ((batida % 1) + 1) % 1;
      this.salvas.forEach((b, i) => {
        const { x, y, z } = b.para, alto = (this.estado === 'fim' ? 0.22 : 0.07) * abs(sin(PI * k)) * (i % 2 === floor(batida) % 2 || this.estado === 'fim' ? 1 : 0.2);
        b.m.position.set(x, y + alto, z);
        b.m.rotation.set(0, 0.2 * sin(batida * PI / 2 + i), 0);
      });
    },

    /* ---------------- Cada frame ---------------- */
    tick(tempo, dt) {
      if (!dt || this.estado === 'inativo' || !this.quartel) return;
      dt = min(dt, 100);
      const agora = performance.now(), tj = this.avancar(agora), t = tempo / 1000, batida = this.t0 === null ? tempo / this.msBatida : tj / this.msBatida;
      this.enquadrar();
      if (this.estado === 'pausa') return;
      if (this.estado === 'jogar') this.jogarVezes(tj, agora);
      if (this.estado === 'inativo') return;
      this.segurarRede(dt);
      const cova = this.moverBichos(tj, t);
      this.quartel.rede.por(this.pontas[0], this.pontas[1], cova, dt);
      this.verAneis(tj);
      this.festejarSalvos(batida);
      this.quartel.animar(t, dt, batida);
      this.efeitos.animar(dt);
    },

    /** O anel fecha-se sobre a rede na batida em que o bicho cai. */
    verAneis(tj) {
      const aviso = cfg().ANEL_BATIDAS * this.msBatida;
      this.aneis.forEach((anel, i) => {
        const n = this.vez + i, b = this.estado === 'jogar' && this.bichos.find((q) => q.n === n), falta = b ? (this.batidaDaVez(n) * this.msBatida - tj) / aviso : 2;
        if (falta > 1 || falta < -0.12) { anel.esconder(); return; }
        const x = b.alvoX === undefined ? b.x : b.alvoX;
        anel.mostrar(x, this.quartel.rede.altura(x) + 0.42, 0.45, 0.5 + 1.1 * max(0, falta), min(1, (1 - falta) * 4), falta < 0.12 ? '#ffffff' : '#ffd23f', 0.5);
      });
    },

    /** Cabe sempre a rede, os dois bombeiros, a janela e o carro; em janelas estreitas a câmara abre. */
    enquadrar() {
      const { CAMARA: [x, y, z], CAMARA_ALVO: [ax, ay, az], CAMARA_FOV, MEIA_LARGURA } = cfg(), cam = this.camaraEl.object3D, lente = this.camaraEl.getObject3D('camera');
      const fov = max(CAMARA_FOV, (2 * atan(MEIA_LARGURA / z / lente.aspect) * 180) / PI);
      if (abs(lente.fov - fov) > 0.05) { lente.fov = fov; lente.updateProjectionMatrix(); }
      cam.position.set(x, y + (tan((fov * PI) / 360) - tan((CAMARA_FOV * PI) / 360)) * z * 0.5, z);
      cam.lookAt(2 * cam.position.x - ax, 2 * cam.position.y - ay - (cam.position.y - y), 2 * z - az); // (as câmaras olham para −z: aponta-se o lado contrário)
    },

    /* ---------------- Fim e painel ---------------- */
    terminar() {
      const C = cfg(), taxa = this.bons / this.dif.quedas, estrelas = C.ESTRELAS.filter((e) => taxa >= e).length;
      if (SOR.audio) SOR.audio.pararRitmo();
      this.aneis.forEach((a) => a.esconder());
      const recorde = SOR.recordes.registar('bombeiros', this.data.dificuldade, this.pontos);
      const sintonia = this.sintonia.length ? round((this.sintonia.reduce((a, b) => a + b, 0) / this.sintonia.length) * 100) : null;
      if (estrelas) { som('ovacao'); for (const el of [this.avatarEl, this.outroEl]) el.components['avatar-pose'].acao('festejar', { ciclo: true }); }
      this.mudarEstado('fim', `Salvaram ${this.salvos} ${this.salvos === 1 ? 'bicho' : 'bichos'}!${sintonia === null ? '' : ` A vossa sintonia: ${sintonia} por cento.`}`, `${this.pontos} pontos`,
        { estrelas, pontos: this.pontos, recorde, titulo: ['BOA TENTATIVA!', 'BOA EQUIPA!', 'GRANDE EQUIPA!', 'EQUIPA DE SONHO!'][estrelas], dados: [['Bichos salvos', this.salvos], ['Sintonia', sintonia === null ? '—' : `${sintonia}%`], ['Juntos!', this.juntos], ['Melhor combo', `×${this.melhorCombo}`]] });
    },

    painel(cresceu = false) {
      this.pintarPainel(this.els, { feito: this.bons / this.dif.quedas, conta: `${this.salvos} ${this.salvos === 1 ? 'salvo' : 'salvos'}`, combo: this.combo, cresceu });
    },
  });
})();
