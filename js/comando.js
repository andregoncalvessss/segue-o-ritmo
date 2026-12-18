/*
 * comando.js — Página do comando no telemóvel (comando.html).
 *
 * O telemóvel é o "telecomando" do carro do menu:
 *   - inclinar para os lados  → volante (−1 esquerda … 0 … 1 direita)
 *   - ACELERAR / TRAVAR       → manter carregado (travar parado = marcha-atrás)
 *   - ENTRAR                  → escolher a paragem onde o carro está
 *
 * Mensagens enviadas ao PC (objetos):
 *   { tipo: 'comando', volante, acelerar, travar }   20× por segundo
 *   { tipo: 'entrar' }                               ao tocar em ENTRAR
 *   { tipo: 'pong', t }                              resposta ao 'ping' (mede o atraso)
 * Mensagens recebidas do PC:
 *   { tipo: 'ping', t } | { tipo: 'vibrar', ms } | { tipo: 'placa', texto }
 *
 * Inclinação: evento 'deviceorientation', valor gamma (inclinação esquerda/direita
 * com o telemóvel na vertical), que é igual em Android e iPhone.
 * No iPhone é preciso pedir autorização (DeviceOrientationEvent.requestPermission)
 * dentro de um toque: por isso é pedida no botão LIGAR.
 * Ambos só funcionam em HTTPS (GitHub Pages).
 *
 * No computador (para testar): setas ← → viram, ↑ acelera, ↓ trava, Enter = entrar.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const C = SOR.config.COMANDO;
  const params = new URLSearchParams(location.search);

  const estado = { volante: 0, acelerar: false, travar: false };
  let ligacao = null;
  let centroGamma = 0;       // inclinação considerada "direita" (botão CENTRAR)
  let ultimoGamma = null;    // último valor lido do giroscópio
  let usarDedo = false;      // sem giroscópio → barra para o dedo

  /* ---------------- 1) Ligar ---------------- */
  const campo = $('codigo');
  if (params.get('codigo')) campo.value = params.get('codigo').replace(/\D/g, '').slice(0, 4);

  $('btn-ligar').addEventListener('click', async () => {
    const codigo = campo.value.replace(/\D/g, '');
    if (codigo.length !== 4) { $('estado-ligar').textContent = 'O código tem 4 números.'; return; }
    await pedirGiroscopio();
    ligar(codigo);
  });

  function ligar(codigo) {
    $('ecra-ligar').classList.add('escondido');
    $('ecra-comando').classList.remove('escondido');
    $('estado-comando').textContent = `A ligar ao jogo ${codigo}…`;
    manterEcraLigado();

    ligacao = SOR.ligacao.ligarAoJogo(codigo, {
      aoLigar() {
        $('estado-comando').textContent = `Ligado ao jogo ${codigo} ✔`;
        $('estado-comando').classList.add('ok');
        vibrar(80);
      },
      aoMensagem(msg) {
        if (msg.tipo === 'ping') ligacao.enviar({ tipo: 'pong', t: msg.t });
        if (msg.tipo === 'vibrar') vibrar(msg.ms || 60);
        if (msg.tipo === 'placa') $('placa').textContent = msg.texto || '';
      },
      aoDesligar() { voltarAoInicio('O jogo desligou-se. Liga outra vez.'); },
      aoErro(texto) { voltarAoInicio(texto); },
    });
  }

  function voltarAoInicio(texto) {
    if (ligacao) ligacao.fechar();
    ligacao = null;
    $('estado-comando').classList.remove('ok');
    $('ecra-comando').classList.add('escondido');
    $('ecra-ligar').classList.remove('escondido');
    $('estado-ligar').textContent = texto;
  }

  /* ---------------- 2) Volante (giroscópio) ---------------- */
  let giroscopioPedido = false;
  async function pedirGiroscopio() {
    if (giroscopioPedido) return;
    giroscopioPedido = true;
    // iPhone (iOS 13+): tem de ser pedido dentro de um toque do utilizador
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const resposta = await DeviceOrientationEvent.requestPermission();
        if (resposta !== 'granted') ativarDedo();
      } catch (e) { ativarDedo(); }
    }
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma === null) return;
      if (ultimoGamma === null) centroGamma = e.gamma; // a primeira posição é o "direito"
      ultimoGamma = e.gamma;
    });
    // Se ao fim de 1 s não chegou nenhum valor, não há giroscópio (ex.: computador)
    setTimeout(() => { if (ultimoGamma === null) ativarDedo(); }, 1000);
  }

  function ativarDedo() {
    usarDedo = true;
    $('volante-dedo').classList.remove('escondido');
    $('dica-volante').textContent = 'Sem giroscópio: arrasta a barra para virar (no PC: setas)';
  }

  $('btn-centrar').addEventListener('click', () => {
    if (ultimoGamma !== null) centroGamma = ultimoGamma;
    $('volante-dedo').value = 0;
    vibrar(30);
  });

  function lerVolante() {
    let v;
    if (usarDedo) v = parseFloat($('volante-dedo').value);
    else if (ultimoGamma !== null) v = (ultimoGamma - centroGamma) / C.INCLINACAO_MAX;
    else v = 0;
    v = SOR.utils.limitar(v, -1, 1);
    return Math.abs(v) < C.ZONA_MORTA ? 0 : v;
  }

  /* ---------------- 3) Botões (manter carregado) ---------------- */
  function botaoManter(id, chave) {
    const b = $(id);
    const ligarB = (e) => { e.preventDefault(); estado[chave] = true; b.classList.add('ativo'); vibrar(15); };
    const desligarB = () => { estado[chave] = false; b.classList.remove('ativo'); };
    b.addEventListener('pointerdown', ligarB);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, desligarB));
  }
  botaoManter('btn-acelerar', 'acelerar');
  botaoManter('btn-travar', 'travar');

  $('btn-entrar').addEventListener('click', () => {
    if (ligacao) ligacao.enviar({ tipo: 'entrar' });
    vibrar(40);
  });

  /* ---------------- Teclado (para testar no computador) ---------------- */
  const teclas = {};
  document.addEventListener('keydown', (e) => {
    if (e.target === campo) return;
    teclas[e.key] = true;
    if (e.key === 'Enter' && ligacao) ligacao.enviar({ tipo: 'entrar' });
  });
  document.addEventListener('keyup', (e) => { teclas[e.key] = false; });

  /* ---------------- Envio periódico do estado ---------------- */
  setInterval(() => {
    estado.volante = lerVolante();
    if (teclas.ArrowLeft) estado.volante = -1;
    if (teclas.ArrowRight) estado.volante = 1;
    const acelerar = estado.acelerar || !!teclas.ArrowUp;
    const travar = estado.travar || !!teclas.ArrowDown;

    // Mostra o volante a rodar (feedback no próprio telemóvel)
    $('volante').style.transform = `rotate(${estado.volante * 90}deg)`;
    if (ligacao) ligacao.enviar({ tipo: 'comando', volante: estado.volante, acelerar, travar });
  }, 1000 / C.ENVIOS_POR_SEG);

  /* ---------------- Utilitários ---------------- */
  function vibrar(ms) { if (navigator.vibrate) navigator.vibrate(ms); } // (o iPhone ignora)

  async function manterEcraLigado() {
    // Evita que o ecrã do telemóvel se desligue enquanto se joga
    try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch (e) { /* sem problema */ }
  }
})();
