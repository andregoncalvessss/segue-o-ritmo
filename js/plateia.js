/*
 * plateia.js — PLATEIA EM CASA: a família vê quem está a jogar, em 3D e ao vivo, e manda-lhe palmas.
 *
 * Porquê: exercitar-se sozinho custa mais do que com alguém a torcer. Um neto noutra cidade abre a ligação no telemóvel
 * (ou nuns óculos de realidade virtual), senta-se num teatro virtual (plateia.html) e vê o boneco no palco a fazer
 * tudo o que a avó está a fazer. As palmas e os corações que mandar aparecem no jogo dela.
 *
 * O que sai deste computador: os pontos do corpo (13 pares de números, DE_QUANTO_MS em DE_QUANTO_MS), a personagem, o
 * nome de quem joga (se o disse: pessoas.js), o jogo e os pontos. NUNCA sai a imagem da câmara nem o som. A plateia só existe depois de alguém a abrir,
 * vê-se sempre no canto que há gente a ver, e FECHAR PLATEIA manda toda a gente embora.
 *
 *   SOR.plateia.abrir()     ao entrar no ecrã 'ecra-plateia': arranja o código e o QR (se ainda não houver)
 *   SOR.plateia.fechar()
 *   SOR.plateia.aberta, .gente
 *
 * Cabe uma turma inteira (LUGARES). Com muita gente a mandar sinais ao mesmo tempo, no jogo aparece um de cada vez e os
 * outros contam para o PALMÓMETRO, que é de todos: quando enche, a plateia fica AO RUBRO.
 *
 * Mensagens para quem vê:   pose { p, q? } · palco { … } · lance { texto } · gente { lista } · reacao { id, que } ·
 *                           palmometro { v, rubro? }
 * Mensagens de quem vê:     reacao { que }
 */
SOR.plateia = (function () {
  const $ = (id) => document.getElementById(id), cfg = SOR.config.PLATEIA;
  const emitir = (nome, detail) => document.dispatchEvent(new CustomEvent(nome, { detail }));
  const PONTOS = SOR.PONTOS_PLATEIA;
  const REACOES = SOR.REACOES_PLATEIA;
  let sala = null, codigo = '';
  const gente = new Map();   // id → { nome, personagem, lugar, ultima }
  const lugares = new Map(); // id → lugar, também de quem já saiu

  /* ---------------- Abrir e fechar ---------------- */
  const endereco = () => {
    const local = ['localhost', '127.0.0.1', ''].includes(location.hostname);
    return `${local ? SOR.config.COMANDO.URL_PUBLICO.replace('comando.html', 'plateia.html') : new URL('plateia.html', location.href).href}?codigo=${codigo}`;
  };
  function abrir() {
    if (sala) { mostrar(); return; }
    if (typeof Peer === 'undefined') { $('plateia-estado').textContent = 'Sem internet não há plateia.'; return; }
    $('plateia-estado').textContent = 'A arranjar um código…';
    sala = SOR.ligacao.criarPlateia({
      aoCodigo(c) {
        codigo = c;
        const qr = qrcode(0, 'M');
        qr.addData(endereco());
        qr.make();
        $('plateia-qr').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2 });
        mostrar();
      },
      aoEntrar(id, dados) {
        // Quem perdeu a ligação e volta fica no mesmo lugar, se ninguém o tiver ocupado
        const ocupados = new Set([...gente.values()].map((g) => g.lugar)), volta = lugares.has(id);
        let lugar = volta && !ocupados.has(lugares.get(id)) ? lugares.get(id) : 0;
        while (ocupados.has(lugar)) lugar++;
        lugares.set(id, lugar);
        gente.set(id, {
          nome: SOR.ranking.arrumar(dados.nome) || 'AMIGO', lugar, ultima: -Infinity,
          personagem: SOR.personagens.LISTA.some((p) => p.id === dados.personagem) ? dados.personagem : 'bia',
        });
        const { nome } = gente.get(id);
        ultimoPalco = '';
        contar();
        if (!volta) dizer(`${SOR.utils.capitalizar(nome)} chegou à plateia!`, 'chegou');
        emitir('sor-plateia', { fase: 'entrou', quantos: gente.size });
      },
      aoMensagem(id, msg) { if (msg && msg.tipo === 'reacao') reagir(id, msg.que); },
      aoSair(id) { gente.delete(id); contar(); emitir('sor-plateia', { fase: 'saiu', quantos: gente.size }); },
      aoErro(texto) { $('plateia-estado').textContent = texto; },
    }, cfg.LUGARES);
    relogio = setInterval(() => { vez4++; if (vez4 % 2) enviarPalco(); arrefecer(); }, 250);
  }
  function fechar() {
    if (!sala) return;
    sala.fechar();
    sala = null;
    codigo = '';
    clearInterval(relogio);
    calor = 0;
    mostrarCalor();
    gente.clear();
    lugares.clear();
    contar();
    emitir('sor-plateia', { fase: 'fechou', quantos: 0 });
  }
  let relogio = null, vez4 = 0;

  /* ---------------- O que se manda ---------------- */
  /** Os 13 pontos do corpo que o boneco usa, em números inteiros; −1 = não se vê. */
  const encolher = (pose) => pose && PONTOS.flatMap((nome) => {
    const k = pose[nome];
    return k && k.confidence >= SOR.config.CONFIANCA_MIN ? [Math.round(k.x), Math.round(k.y)] : [-1, -1];
  });
  let proxima = 0;
  function enviarPose(p, q, t) {
    if (!gente.size || t < proxima) return;
    proxima = t + cfg.DE_QUANTO_MS;
    sala.enviar({ tipo: 'pose', p: encolher(p), ...(q !== undefined && { q: encolher(q) }) });
  }
  document.addEventListener('sor-pose', (e) => { if (!SOR.detetorPose.aDois) enviarPose(e.detail.pose, undefined, e.detail.t); });
  document.addEventListener('sor-dupla', (e) => enviarPose(e.detail.pessoas[0], e.detail.pessoas[1], e.detail.t));

  let ultimoPalco = '', jogo = null, estado = 'inativo', final = null, pontosRua = 0;
  document.addEventListener('sor-hud', (e) => {
    const h = e.detail, id = h.jogo === 'estrada' ? 'rua' : h.jogo;
    if (['inativo', 'montra'].includes(h.estado)) { if (jogo === id) jogo = null; return; }
    jogo = id;
    estado = h.estado;
    if (id === 'rua') pontosRua = h.pontos;
    final = h.estado === 'fim' ? { pontos: h.resultado ? h.resultado.pontos : h.pontos, estrelas: h.resultado ? h.resultado.estrelas : null } : null;
  });
  const pontosAgora = () => {
    if (jogo === 'rua') return pontosRua;
    const el = $(`jogo-${jogo}`), c = el && el.components[el.id];
    return c && Number.isFinite(c.pontos) ? c.pontos : null;
  };
  /** O que está a acontecer no palco. Só se manda quando muda alguma coisa. */
  function enviarPalco() {
    if (!gente.size) return;
    const aJogar = !!jogo && SOR.menu.atual !== 'ecra-mapa', ficha = aJogar ? SOR.aula.ficha(jogo) : null;
    const palco = {
      tipo: 'palco', nome: SOR.pessoas.atual || SOR.personagens.atual.nome.toUpperCase(), personagem: SOR.personagens.atual.id, usa: SOR.acessorios.usados,
      jogo: ficha && { nome: ficha.nome, cor: ficha.cor }, fase: !aJogar ? 'menu' : estado === 'fim' ? 'fim' : estado.startsWith('pausa') ? 'pausa' : 'jogar',
      pontos: !aJogar ? null : final ? final.pontos : pontosAgora(), estrelas: final && final.estrelas, dois: SOR.detetorPose.aDois,
    };
    const texto = JSON.stringify(palco);
    if (texto === ultimoPalco) return;
    ultimoPalco = texto;
    sala.enviar(palco);
  }
  document.addEventListener('sor-flash', (e) => { if (gente.size && e.detail.texto && e.detail.tipo !== 'aviso') sala.enviar({ tipo: 'lance', texto: String(e.detail.texto).slice(0, 24) }); });

  /* ---------------- O que chega: palmas, corações… ---------------- */
  let falarDepois = 0;
  function dizer(texto, chave) {
    const t = performance.now();
    if (t < falarDepois) return; // (a voz não pode estar sempre a interromper o jogo)
    falarDepois = t + cfg.VOZ_MS;
    emitir('sor-voz', { texto, chave: `plateia-${chave}`, repetirMs: 0 });
  }
  function reagir(id, que) {
    const g = gente.get(id), r = Object.hasOwn(REACOES, que) && REACOES[que], t = performance.now();
    if (!g || !r || t - g.ultima < cfg.ENTRE_MS) return;
    g.ultima = t;
    aquecer(t);
    if (t - ultimoSinal < cfg.SINAL_MS) return; // (já há sinais que cheguem no ecrã: este só conta para o palmómetro)
    ultimoSinal = t;
    sala.enviar({ tipo: 'reacao', id, que });
    if (t - ultimoSom >= cfg.SOM_MS) { ultimoSom = t; emitir('sor-som', { nome: r.som }); }
    dizer(`${SOR.utils.capitalizar(g.nome)} ${r.frase}!`, 'reacao');
    emitir('sor-plateia', { fase: 'reacao', que, quantos: gente.size });
    voar(r.sinal, g.nome);
  }
  let ultimoSinal = -Infinity, ultimoSom = -Infinity;

  /* ---------------- Palmómetro ---------------- */
  let calor = 0, mandado = 0, rubroEm = -Infinity;
  /** Cada sinal enche um bocado. Com mais gente a ver, é preciso mais sinais: enche-se em conjunto. */
  function aquecer(t) {
    const P = cfg.PALMOMETRO;
    if (t - rubroEm < P.DESCANSO_MS) return;
    calor = Math.min(1, calor + 1 / (P.CHEIO + P.POR_PESSOA * (gente.size - 1)));
    if (calor < 0.999) return;
    rubroEm = t;
    sala.enviar({ tipo: 'palmometro', v: 1, rubro: true });
    emitir('sor-som', { nome: 'aplausos' });
    emitir('sor-voz', { texto: gente.size > 1 ? 'A plateia está ao rubro! Estão todos a torcer por ti.' : 'A plateia está ao rubro!', chave: 'plateia-rubro', repetirMs: 0 });
    falarDepois = t + cfg.VOZ_MS;
    emitir('sor-plateia', { fase: 'rubro', quantos: gente.size });
    const caixa = $('plateia-calor');
    caixa.classList.add('rubro');
    Object.values(REACOES).concat(Object.values(REACOES)).forEach((r, i) => setTimeout(() => { if (sala) voar(r.sinal, ''); }, i * 170));
    setTimeout(() => caixa.classList.remove('rubro'), 4200);
  }
  /** Quatro vezes por segundo: esvazia, mostra-se no canto e diz-se a quem está a ver. */
  function arrefecer() {
    if (!calor) return;
    const P = cfg.PALMOMETRO, espera = performance.now() - rubroEm < 4000;
    if (!espera) calor = Math.max(0, calor - 250 / P.ESVAZIA_MS);
    mostrarCalor();
    if (Math.abs(calor - mandado) > 0.03 || (!calor && mandado)) { mandado = calor; sala.enviar({ tipo: 'palmometro', v: Math.round(calor * 100) / 100 }); }
  }
  function mostrarCalor() {
    $('plateia-calor').classList.toggle('escondido', calor < 0.02);
    $('plateia-calor').style.setProperty('--calor', calor.toFixed(3));
  }
  /** O sinal sobe pelo canto do ecrã, com o nome de quem o mandou. No ecrã calmo aparece e desaparece sem andar. */
  let vez = 0;
  function voar(sinal, nome) {
    const caixa = $('plateia-sinais');
    if (caixa.childElementCount >= 8) caixa.firstChild.remove();
    const d = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b');
    i.textContent = sinal;
    b.textContent = nome;
    d.append(i, ...(nome ? [b] : []));
    d.style.setProperty('--x', `${(vez++ % 3) * 62}px`);
    d.addEventListener('animationend', () => d.remove());
    caixa.appendChild(d);
  }

  /* ---------------- O que se vê aqui ---------------- */
  function contar() {
    const n = gente.size;
    if (n) sala.enviar({ tipo: 'gente', lista: [...gente].map(([id, { nome, personagem, lugar }]) => ({ id, nome, personagem, lugar })) });
    $('plateia-conta').textContent = n ? `${n} a ver` : '';
    if (SOR.menu.atual === 'ecra-plateia') mostrar();
  }
  function mostrar() {
    $('plateia-codigo').textContent = codigo || '····';
    $('plateia-estado').textContent = !codigo ? 'A arranjar um código…' : gente.size ? '' : 'À espera de quem venha ver…';
    const cabem = 6, resto = gente.size - cabem;
    $('plateia-lista').replaceChildren(...[...gente.values()].slice(-cabem).map(({ nome, personagem }) => {
      const li = document.createElement('li'), img = document.createElement('img'), b = document.createElement('b');
      img.src = SOR.retratos.personagem(SOR.personagens.LISTA.find((p) => p.id === personagem));
      img.alt = '';
      b.textContent = nome;
      li.append(img, b);
      return li;
    }), ...(resto > 0 ? [Object.assign(document.createElement('li'), { className: 'resto', textContent: `e mais ${resto}` })] : []));
    $('btn-plateia-fechar').hidden = !sala;
  }
  /** COPIAR LIGAÇÃO: para mandar numa mensagem a quem está longe (no telemóvel abre a lista para partilhar). */
  async function copiar() {
    if (!codigo) return;
    const b = $('btn-plateia-copiar');
    try { await navigator.clipboard.writeText(endereco()); b.textContent = 'COPIADA!'; } catch (e) { // (alguns browsers só deixam com um clique verdadeiro)
      b.textContent = 'USA O RATO';
      emitir('sor-voz', { texto: 'Para copiar a ligação, carrega no botão com o rato.', chave: 'plateia-copiar', repetirMs: 0, prioridade: 2 });
    }
    setTimeout(() => { b.textContent = 'COPIAR LIGAÇÃO'; }, 2500);
  }

  return { abrir, fechar, copiar, endereco, get aberta() { return !!sala; }, get codigo() { return codigo; }, get gente() { return [...gente.values()]; } };
})();
