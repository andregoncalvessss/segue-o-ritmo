/*
 * inclinacao.js — Modo INCLINAR do comando: conduzir inclinando o telemóvel.
 *
 * Usa o acelerómetro (evento 'devicemotion', accelerationIncludingGravity): com o
 * telemóvel parado, o vetor medido aponta para CIMA. Quando se inclina o telemóvel,
 * esse vetor muda de direção em relação ao ecrã, e daí tiramos dois ângulos:
 *   x  inclinar para a direita (lado direito do ecrã a descer)  → +1
 *   y  inclinar para a frente  (lado de cima do ecrã a afastar-se) → +1
 * Cada um vai de −1 a 1 (ANGULO_MAX graus = 1) e funciona como o joystick.
 *
 * "Zero": a posição em que o jogador segura o telemóvel quando liga o modo (ou
 * quando toca no nível de bolha) conta como parado. Assim funciona deitado em cima
 * da mesa, na mão em pé ou inclinado no colo, sem ter de o segurar "certo".
 *
 * Notas:
 *  - Os sensores só funcionam em páginas HTTPS (o GitHub Pages é HTTPS).
 *  - Android: funciona sem pedir nada. iPhone (iOS 13+): o browser pede autorização,
 *    e só a pode pedir a partir de um toque (por isso ligar() é chamado num clique).
 *  - O iPhone (Safari) mede o vetor com o sinal trocado: invertemos.
 *  - Com o telemóvel deitado o ecrã roda (screen.orientation.angle): os eixos do
 *    aparelho são rodados para os eixos do ecrã, para "direita" ser a direita que
 *    o jogador vê.
 */
SOR.inclinacao = (function () {
  const cfg = () => SOR.config.COMANDO.INCLINACAO;
  const temPermissao = typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
  // (O Chrome mais recente também tem requestPermission: não serve para reconhecer o iPhone.
  //  O iPad apresenta-se como "Macintosh" com ecrã tátil.)
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  let ativo = false;
  let zero = null;        // ângulos (rad) da posição "parado"
  let filtrado = null;    // ângulos suavizados
  let ultimoEvento = 0;
  let x = 0, y = 0;
  let aoMudar = null;

  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

  function anguloEcra() {
    if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
    return typeof window.orientation === 'number' ? window.orientation : 0;
  }

  function aoMovimento(e) {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x === null || g.x === undefined) return;
    let gx = g.x, gy = g.y, gz = g.z;
    if (iOS) { gx = -gx; gy = -gy; gz = -gz; }
    const n = Math.hypot(gx, gy, gz);
    if (n < 2) return; // em queda livre ou sem dados: ignora
    ultimoEvento = performance.now();

    // Eixos do aparelho → eixos do ecrã (rodar o vetor pelo ângulo do ecrã)
    const ang = anguloEcra() * Math.PI / 180;
    const ux = gx / n, uy = gy / n;
    const sx = ux * Math.cos(ang) - uy * Math.sin(ang);
    const sy = ux * Math.sin(ang) + uy * Math.cos(ang);
    const atual = { x: Math.asin(limitar(sx, -1, 1)), y: Math.asin(limitar(sy, -1, 1)) };

    if (!filtrado) filtrado = { ...atual };
    const k = cfg().SUAVIZACAO;
    filtrado.x += (atual.x - filtrado.x) * k;
    filtrado.y += (atual.y - filtrado.y) * k;
    if (!zero) zero = { ...filtrado };

    // Lado direito a descer → o vetor "para cima" ganha componente para a esquerda (sx < 0)
    const max = cfg().ANGULO_MAX * Math.PI / 180;
    let nx = -(filtrado.x - zero.x) / max;
    let ny = -(filtrado.y - zero.y) / max;
    const forca = Math.hypot(nx, ny);
    if (forca > 1) { nx /= forca; ny /= forca; }
    if (forca < cfg().ZONA_MORTA) { nx = 0; ny = 0; }
    x = nx; y = ny;
    if (aoMudar) aoMudar(x, y);
  }

  /**
   * Liga os sensores. Tem de ser chamado a partir de um toque (iPhone).
   * Devolve { ok: true } ou { ok: false, erro: 'texto para mostrar' }.
   */
  async function ligar() {
    if (ativo) return { ok: true };
    if (!window.isSecureContext) return { ok: false, erro: 'A inclinação só funciona no endereço https (GitHub Pages).' };
    if (typeof DeviceMotionEvent === 'undefined') return { ok: false, erro: 'Este telemóvel não tem sensores de movimento.' };
    if (temPermissao) {
      try {
        const r = await DeviceMotionEvent.requestPermission();
        if (r !== 'granted') return { ok: false, erro: 'Sem autorização para usar os sensores de movimento.' };
      } catch (erro) {
        return { ok: false, erro: 'Não foi possível pedir os sensores de movimento.' };
      }
    }
    zero = null; filtrado = null; ultimoEvento = 0; x = y = 0;
    window.addEventListener('devicemotion', aoMovimento);
    ativo = true;
    // Alguns aparelhos (e os computadores) dizem ter o evento mas nunca o enviam
    await new Promise((ok) => setTimeout(ok, 1200));
    if (!ultimoEvento) {
      desligar();
      return { ok: false, erro: 'O sensor de movimento não está a responder.' };
    }
    return { ok: true };
  }

  function desligar() {
    window.removeEventListener('devicemotion', aoMovimento);
    ativo = false;
    x = y = 0;
  }

  return {
    ligar,
    desligar,
    /** A posição atual passa a ser o "parado". */
    porAZero() { zero = filtrado ? { ...filtrado } : null; x = y = 0; if (aoMudar) aoMudar(0, 0); },
    set aoMudar(f) { aoMudar = f; },
    get ativo() { return ativo; },
    get x() { return x; },
    get y() { return y; },
  };
})();
