/*
 * oculos-paineis.js — O que é HTML no ecrã, desenhado em 3D para quem joga com óculos de realidade virtual.
 *
 * Dentro dos óculos não se vê o HTML da página. Aqui estão as quatro coisas que fazem falta, pintadas em telas (canvas)
 * e penduradas na "cabina" de quem joga (oculos.js), à distância e com o tamanho certos para se lerem sem esforço:
 *
 *   SOR.paineisVR.menu(grupo)       os botões do ecrã que estiver aberto: apontam-se com o comando, com a mão ou com o olhar
 *   SOR.paineisVR.placar(grupo)     pontos, combo, barra das estrelas e a dica do jogo (lê o painel HTML do próprio jogo)
 *   SOR.paineisVR.legenda(grupo)    o que a voz está a dizer
 *   SOR.paineisVR.autocolantes(pai) as mensagens grandes (PERFEITO!, 3-2-1…) no sítio do mundo onde acontecem
 *
 * Medidas (guia da Google para realidade virtual, em "dmm": 1 mm visto a 1 m): letras com 24 dmm ou mais, alvos com 64 dmm
 * ou mais e nada a menos de meio metro da cara. Aqui as letras mais pequenas têm uns 25 dmm e os botões mais de 100.
 */
SOR.paineisVR = (function () {
  const THREE = AFRAME.THREE, { min, max, floor, ceil, PI, sin, round } = Math;
  const LETRA = "'Arial Black', 'Arial Rounded MT Bold', 'Roboto', system-ui, sans-serif", AZUL = '#0d1430';
  const CORES = { verde: '#38b764', amarelo: '#ffb703', vermelho: '#ef4d56', azul: '#2f8fe0', cinzento: '#6b7690' };

  /** Uma tela com a sua malha. Fica por cima da cena (depthTest: false), sem nevoeiro nem luzes. */
  function quadro(largura, altura, metros, ordem = 2000) {
    const tela = document.createElement('canvas');
    tela.width = largura; tela.height = altura;
    const textura = new THREE.CanvasTexture(tela);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 4;
    const malha = new THREE.Mesh(new THREE.PlaneGeometry(metros, metros * altura / largura),
      new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    malha.renderOrder = ordem;
    malha.frustumCulled = false;
    return { malha, g: tela.getContext('2d'), L: largura, A: altura, mudou() { textura.needsUpdate = true; } };
  }

  function caixa(g, x, y, l, a, r, cor, borda, grosso = 6) {
    g.beginPath(); g.roundRect(x, y, l, a, r);
    if (cor) { g.fillStyle = cor; g.fill(); }
    if (borda) { g.lineWidth = grosso; g.strokeStyle = borda; g.stroke(); }
  }

  /** Escreve uma palavra com contorno, encolhida até caber em `cabe` píxeis. Devolve a largura. */
  function escrever(g, texto, x, y, tam, { cor = '#ffffff', cabe = 1e4, alinha = 'center', contorno = 0 } = {}) {
    g.textAlign = alinha; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = `${tam}px ${LETRA}`;
    const l = g.measureText(texto).width;
    if (l > cabe) g.font = `${floor(tam * cabe / l)}px ${LETRA}`;
    if (contorno) { g.lineWidth = tam * contorno; g.strokeStyle = AZUL; g.strokeText(texto, x, y); }
    g.fillStyle = cor;
    g.fillText(texto, x, y);
    return min(l, cabe);
  }

  /** Parte um texto em linhas que cabem em `cabe` píxeis. */
  function linhas(g, texto, tam, cabe) {
    g.font = `${tam}px ${LETRA}`;
    const feitas = [''];
    for (const palavra of String(texto).split(/\s+/)) {
      const junta = `${feitas[feitas.length - 1]} ${palavra}`.trim();
      if (g.measureText(junta).width > cabe && feitas[feitas.length - 1]) feitas.push(palavra); else feitas[feitas.length - 1] = junta;
    }
    return feitas;
  }

  /* ---------------- Imagens dos botões (os mesmos desenhos do ecrã) ---------------- */
  const imagens = new Map();
  function imagem(src, aoChegar) {
    let i = imagens.get(src);
    if (!i) { i = new Image(); i.src = src; imagens.set(src, i); }
    if (!i.complete) i.addEventListener('load', aoChegar, { once: true });
    return i.complete && i.naturalWidth ? i : null;
  }

  /* ======================= Menu ======================= */
  function menu(grupo) {
    const METROS = 2.5, q = quadro(1440, 960, METROS), { g, L, A } = q;
    q.malha.position.set(0, -0.08, -2.1);
    q.malha.visible = false;
    grupo.add(q.malha);
    // O anel que se enche enquanto se aponta para um botão
    const anel = new THREE.Mesh(new THREE.RingGeometry(0.032, 0.05, 40, 1), new THREE.MeshBasicMaterial({ color: '#ffd23f', depthTest: false, transparent: true, fog: false, toneMapped: false }));
    const ponto = new THREE.Mesh(new THREE.CircleGeometry(0.014, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, fog: false, toneMapped: false }));
    anel.renderOrder = 2003; ponto.renderOrder = 2002;
    anel.position.z = ponto.position.z = 0.01;
    q.malha.add(anel, ponto);

    let conteudo = null, sitios = [], aceso = -1, chave = '', cima = 0, baixo = A; // (o cartão tem a altura do que lá está dentro)

    /** Onde fica cada botão: os que têm desenho em quadrados, os outros em filas por baixo. */
    function arrumar({ opcoes, titulo, texto }) {
      sitios = [];
      const folga = 18, x0 = 56, larguraUtil = L - 2 * x0;
      let y = titulo ? 150 : 60;
      if (texto) y += linhas(g, texto, 38, larguraUtil).length * 48 + 16;
      const comFoto = opcoes.map((o, i) => [o, i]).filter(([o]) => o.img), sem = opcoes.map((o, i) => [o, i]).filter(([o]) => !o.img);
      const porFila = comFoto.length ? 5 : sem.length > 6 ? 4 : sem.length === 4 ? 2 : 3, filas = ceil(sem.length / porFila);
      const altoTexto = comFoto.length ? 112 : min(150, (A - y - 50 - (filas - 1) * folga) / max(1, filas));
      if (comFoto.length) {
        const cols = comFoto.length <= 4 ? comFoto.length : comFoto.length <= 8 ? 4 : 5, n = ceil(comFoto.length / cols);
        const alto = min(300, (A - y - 44 - (filas ? filas * (altoTexto + folga) : 0) - (n - 1) * folga) / n), largo = min(320, (larguraUtil - (cols - 1) * folga) / cols);
        comFoto.forEach(([, i], k) => {
          const fila = floor(k / cols), nesta = min(cols, comFoto.length - fila * cols), total = nesta * largo + (nesta - 1) * folga;
          sitios[i] = { x: (L - total) / 2 + (k % cols) * (largo + folga), y: y + fila * (alto + folga), l: largo, a: alto };
        });
        y += n * (alto + folga);
      }
      sem.forEach(([, i], k) => {
        const fila = floor(k / porFila), nesta = min(porFila, sem.length - fila * porFila), largo = min(560, (larguraUtil - (nesta - 1) * folga) / nesta), total = nesta * largo + (nesta - 1) * folga;
        sitios[i] = { x: (L - total) / 2 + (k % porFila) * (largo + folga), y: y + fila * (altoTexto + folga), l: largo, a: altoTexto };
      });
      const fim = max(...sitios.filter(Boolean).map((s) => s.y + s.a)) + 56;
      cima = max(0, (A - fim) / 2); baixo = fim;
      for (const s of sitios) if (s) s.y += cima;
    }

    function pintar() {
      if (!conteudo) return;
      const { titulo, texto, estrelas, opcoes } = conteudo;
      g.clearRect(0, 0, L, A);
      caixa(g, 8, cima + 8, L - 16, baixo - 16, 60, 'rgba(18, 26, 62, 0.94)', '#ffffff', 10);
      if (titulo) escrever(g, titulo, L / 2, cima + 84, 74, { cor: '#ffd23f', cabe: L - 340, contorno: 0.2 });
      if (estrelas !== undefined) [0, 1, 2].forEach((i) => escrever(g, '★', L - 220 + i * 64, cima + 84, 64, { cor: i < estrelas ? '#ffd23f' : '#4a5682', contorno: 0.16 }));
      if (texto) linhas(g, texto, 38, L - 112).forEach((t, i) => escrever(g, t, L / 2, cima + 172 + i * 48, 38, { cor: '#dfe7ff' }));
      opcoes.forEach((o, i) => {
        const s = sitios[i];
        if (!s) return;
        const cresce = i === aceso ? 7 : 0, x = s.x - cresce, y = s.y - cresce, l = s.l + 2 * cresce, a = s.a + 2 * cresce;
        const cor = o.fundo || CORES[o.cor] || CORES.azul;
        caixa(g, x, y + 8, l, a, 28, AZUL);
        caixa(g, x, y, l, a, 28, cor, i === aceso || o.escolhido ? '#ffffff' : 'rgba(255,255,255,0.45)', i === aceso ? 12 : o.escolhido ? 10 : 5);
        if (o.escolhido) { caixa(g, x + l - 50, y - 12, 62, 62, 31, '#38b764', '#ffffff', 6); escrever(g, '✓', x + l - 19, y + 20, 40); }
        if (o.img) {
          const foto = imagem(o.img, pintar), alto = a - 66;
          if (foto) { const k = min((l - 24) / foto.naturalWidth, alto / foto.naturalHeight); g.drawImage(foto, x + (l - foto.naturalWidth * k) / 2, y + 8 + (alto - foto.naturalHeight * k) / 2, foto.naturalWidth * k, foto.naturalHeight * k); }
          caixa(g, x + 8, y + a - 58, l - 16, 50, 20, 'rgba(13,20,48,0.86)');
          escrever(g, o.texto, x + l / 2, y + a - 31, 32, { cabe: l - 36 });
          if (o.nota) { const w = g.measureText(o.nota).width; caixa(g, x - 8, y - 12, w * 0.75 + 32, 42, 18, AZUL, '#ffffff', 4); escrever(g, o.nota, x + 8, y + 10, 25, { cor: '#ffd23f', alinha: 'left' }); }
        } else {
          let tam = 42, partes = linhas(g, o.texto, tam, l - 30);
          while (partes.length > 2 && tam > 26) { tam -= 2; partes = linhas(g, o.texto, tam, l - 30); }
          partes.forEach((t, k) => escrever(g, t, x + l / 2, y + a / 2 + (k - (partes.length - 1) / 2) * tam * 1.1, tam, { cabe: l - 30, contorno: 0.16 }));
        }
      });
      q.mudou();
    }

    const P = new THREE.Vector3(), N = new THREE.Vector3(), O = new THREE.Vector3(), Q = new THREE.Quaternion();
    return {
      get aberto() { return q.malha.visible; },
      get opcoes() { return conteudo ? conteudo.opcoes : []; },
      malha: q.malha,
      /** { titulo, texto?, estrelas?, opcoes: [{ texto, cor, img?, fundo?, escolhido?, nota?, fazer() }] } */
      abrir(novo) {
        const c = JSON.stringify(novo);
        conteudo = novo;
        q.malha.visible = true;
        if (c === chave) return;
        chave = c;
        aceso = -1;
        arrumar(novo);
        pintar();
      },
      fechar() { q.malha.visible = false; chave = ''; anel.visible = ponto.visible = false; },
      /** Onde um raio (origem e direção, no mundo) toca no painel: { i, x, y } em metros do painel, ou null. */
      tocar(origem, direcao) {
        if (!q.malha.visible) return null;
        q.malha.getWorldPosition(P); q.malha.getWorldQuaternion(Q);
        N.set(0, 0, 1).applyQuaternion(Q);
        const d = direcao.dot(N);
        if (d > -0.05) return null;
        const t = O.copy(P).sub(origem).dot(N) / d;
        O.copy(origem).addScaledVector(direcao, t);
        q.malha.worldToLocal(O);
        const alto = METROS * A / L;
        if (Math.abs(O.x) > METROS * 0.56 || Math.abs(O.y) > alto * 0.6) return null;
        const px = (O.x / METROS + 0.5) * L, py = (0.5 - O.y / alto) * A;
        return { i: sitios.findIndex((s) => s && px > s.x - 8 && px < s.x + s.l + 8 && py > s.y - 8 && py < s.y + s.a + 8), x: O.x, y: O.y, t };
      },
      /** Mostra para onde se está a apontar e quanto falta para escolher (0..1). */
      apontar(toque, progresso) {
        ponto.visible = !!toque;
        anel.visible = !!toque && progresso > 0;
        if (toque) { ponto.position.x = anel.position.x = toque.x; ponto.position.y = anel.position.y = toque.y; }
        anel.geometry.setDrawRange(0, floor(40 * progresso) * 6);
        const i = toque ? toque.i : -1;
        if (i !== aceso) { aceso = i; pintar(); }
      },
    };
  }

  /* ======================= Placar ======================= */
  function placar(grupo) {
    const q = quadro(1100, 300, 3), { g, L, A } = q;
    q.malha.position.set(0, 1.25, -4);
    q.malha.rotation.x = 0.28;
    grupo.add(q.malha);
    let chave = '';
    const texto = (el) => (el ? el.textContent.replace(/\u2060/g, '').trim() : '');

    /** Lê o painel HTML do jogo: são os mesmos números que se veem no ecrã. */
    function ler(jogo) {
      const mensagem = texto(document.getElementById('mensagem'));
      if (document.body.classList.contains('a-preparar')) {
        const p = document.getElementById('painel-preparar');
        return { titulo: 'PREPARA-TE!', dica: texto(p.querySelector('#preparar-mensagem')) || mensagem };
      }
      const el = document.getElementById(jogo === 'rua' ? 'painel-estrada' : `painel-${jogo}`);
      if (!el) return { dica: mensagem };
      if (el.classList.contains('painel-aula')) return !el.classList.contains('com-exercicio') ? { dica: mensagem } : { titulo: texto(el.querySelector('.aula-cartao b')), dica: texto(el.querySelector('.aula-cartao p')), conta: [texto(el.querySelector('.aula-conta b')), texto(el.querySelector('.aula-conta small'))].join(' ') };
      const medidor = el.querySelector('.medidor, #percurso'), combo = el.querySelector('.placar-combo'), dica = el.querySelector('.dica-jogo, #dica-estrada'), nivel = el.querySelector('.rua-nivel b');
      return {
        pontos: texto(el.querySelector('.placar-pontos b')), combo: combo && combo.classList.contains('visivel') ? texto(combo) : '', conta: texto(el.querySelector('.medidor-conta')),
        feito: medidor ? round(100 * (parseFloat(medidor.style.getPropertyValue('--feito')) || 0)) / 100 : null,
        estrelas: medidor ? [...medidor.querySelectorAll('.percurso-estrela')].map((e) => [parseFloat(e.style.getPropertyValue('--em')) || 0, e.classList.contains('acesa')]) : [],
        nivel: texto(nivel), vidas: jogo === 'rua' ? el.querySelectorAll('.coracao.cheio').length : null,
        dica: mensagem && !/^\d$/.test(mensagem) ? mensagem : dica && !dica.classList.contains('guardada') && getComputedStyle(dica).opacity > 0.4 ? texto(dica) : '',
      };
    }
    return {
      malha: q.malha,
      atualizar(jogo) {
        const d = ler(jogo), c = JSON.stringify(d);
        if (c === chave) return;
        chave = c;
        g.clearRect(0, 0, L, A);
        if (d.pontos || d.titulo || d.conta) caixa(g, 6, 6, L - 12, 176, 50, 'rgba(18, 26, 62, 0.88)', '#ffffff', 8);
        if (d.titulo) escrever(g, d.titulo, L / 2 - (d.conta ? 130 : 0), 96, 78, { cor: '#ffd23f', cabe: d.conta ? 720 : L - 80, contorno: 0.16 });
        if (d.titulo && d.conta) escrever(g, d.conta, L - 40, 96, 78, { alinha: 'right', cabe: 260 });
        if (d.pontos) {
          escrever(g, d.nivel ? `NÍVEL ${d.nivel}` : 'PONTOS', 44, 48, 30, { cor: '#b9c6f2', alinha: 'left' });
          escrever(g, d.pontos, 44, 114, 84, { alinha: 'left', cabe: 280, contorno: 0.12 });
          if (d.combo) escrever(g, d.combo, L - 40, 114, 84, { cor: '#ff9f3a', alinha: 'right', cabe: 200, contorno: 0.14 });
          else if (d.vidas !== null) escrever(g, '♥'.repeat(d.vidas), L - 40, 104, 70, { cor: '#ff5a6a', alinha: 'right', cabe: 260, contorno: 0.14 });
        }
        if (d.feito !== null && d.feito !== undefined) {
          const x = 350, l = 480, y = 74, a = 40;
          caixa(g, x, y, l, a, 20, '#0a1030', '#ffffff', 5);
          if (d.feito > 0) caixa(g, x + 5, y + 5, max(30, (l - 10) * min(1, d.feito)), a - 10, 15, '#6fdc7c');
          for (const [em, acesa] of d.estrelas) escrever(g, '★', x + l * em, y + a / 2, 62, { cor: acesa ? '#ffd23f' : '#7d89b5', contorno: 0.18 });
          if (d.conta) escrever(g, d.conta, x + l / 2, y + 78, 34, { cor: '#dfe7ff', cabe: l });
        }
        if (d.dica) {
          const l = linhas(g, d.dica, 40, L - 100).slice(0, 2);
          caixa(g, 40, 194, L - 80, 100, 36, 'rgba(255,255,255,0.94)', AZUL, 6);
          l.forEach((t, i) => escrever(g, t, L / 2, 245 + (i - (l.length - 1) / 2) * 42, l.length > 1 ? 36 : 42, { cor: AZUL, cabe: L - 120 }));
        }
        q.mudou();
      },
    };
  }

  /* ======================= Legenda da voz ======================= */
  function legenda(grupo) {
    const q = quadro(1200, 170, 2.1), { g, L, A } = q, el = document.getElementById('legenda');
    q.malha.position.set(0, -1.36, -2.7);
    q.malha.rotation.x = -0.42;
    q.malha.visible = false;
    grupo.add(q.malha);
    let escrito = '';
    return {
      atualizar(mostrar) {
        const t = mostrar && el && el.classList.contains('visivel') ? el.textContent.replace(/\u2060/g, '') : '';
        q.malha.visible = !!t;
        if (!t || t === escrito) return;
        escrito = t;
        g.clearRect(0, 0, L, A);
        let tam = 42, l = linhas(g, t, tam, L - 90);
        while (l.length > 3 || l.length * tam * 1.18 > A - 24) { tam -= 3; l = linhas(g, t, tam, L - 90); }
        const alto = l.length * tam * 1.18 + 26;
        caixa(g, 6, (A - alto) / 2, L - 12, alto, 34, 'rgba(13,20,48,0.86)');
        l.forEach((s, i) => escrever(g, s, L / 2, A / 2 + (i - (l.length - 1) / 2) * tam * 1.18, tam));
        q.mudou();
      },
    };
  }

  /* ======================= Mensagens grandes ======================= */
  function autocolantes(cabina, mundo) {
    const vivos = new Set(), V = new THREE.Vector3();
    /** O autocolante do ecrã é SVG: pinta-se numa tela tal e qual (mensagens.js). */
    function mostrar(detalhe) {
      const { svg, l, a, ms } = SOR.mensagens.desenho(detalhe);
      const img = new Image();
      img.onload = () => {
        const k = min(2, 900 / max(l, a)), tela = document.createElement('canvas');
        tela.width = ceil(l * k); tela.height = ceil(a * k);
        tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
        const mapa = new THREE.CanvasTexture(tela);
        mapa.colorSpace = THREE.SRGBColorSpace;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mapa, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
        s.renderOrder = 2004;
        const v = { s, t: 0, ms, l: l / 100, a: a / 100, pos: detalhe.pos && new THREE.Vector3(detalhe.pos.x, detalhe.pos.y + 0.5, detalhe.pos.z) };
        for (const outro of vivos) if (!outro.pos === !v.pos) acabar(outro); // (uma de cada vez em cada sítio, como no ecrã)
        (v.pos ? mundo : cabina).add(s);
        vivos.add(v);
      };
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }
    function acabar(v) { v.s.removeFromParent(); v.s.material.map.dispose(); v.s.material.dispose(); vivos.delete(v); }
    return {
      mostrar,
      limpar() { for (const v of [...vivos]) acabar(v); },
      animar(dt, olhos) {
        for (const v of [...vivos]) {
          v.t += dt;
          if (v.t > v.ms) { acabar(v); continue; }
          if (v.pos) v.s.position.copy(v.pos); else v.s.position.set(0, 0.34, -3);
          // Longe ou perto, ocupa sempre o mesmo ângulo de visão (e nunca enche a vista toda)
          const longe = v.pos ? max(1.2, V.copy(v.pos).distanceTo(olhos)) : 3, k = min(1, v.t / 140), salta = SOR.calmo.ativo ? 1 : 1 + 0.35 * sin(k * PI);
          const tam = longe * min(0.13, 0.62 / v.l) * k * salta * min(1, (v.ms - v.t) / 160);
          v.s.scale.set(max(1e-3, v.l * tam), max(1e-3, v.a * tam), 1);
        }
      },
    };
  }

  return { menu, placar, legenda, autocolantes, quadro, escrever, caixa };
})();
