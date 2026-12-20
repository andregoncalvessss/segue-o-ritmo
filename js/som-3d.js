/*
 * som-3d.js — Som posicional (3D), com o componente `sound` do A-Frame.
 *
 * O som vem de um ponto da cena: ouve-se mais alto perto e mais baixo longe, e
 * do lado esquerdo ou direito conforme a posição em relação à câmara (onde o
 * A-Frame põe o "ouvinte", THREE.AudioListener). Usos no jogo:
 *   - Rua Maluca: o comboio ouve-se a chegar de um lado, passar e afastar-se.
 *   - Mapa: cada paragem tem o seu som (trânsito, batida, chuva, motor da garagem);
 *     ao conduzir, ouve-se a paragem de que o carro se aproxima.
 *   - Chuva de Coisas: cada coisa faz "plim" (ou a bomba chia) do lado onde cai,
 *     uma pista de som para quem vê mal.
 *
 * Os sons (assets/sons/3d/*.wav) foram sintetizados por nós com o script
 * ferramentas/gerar_sons.py (Python + numpy), por isso não têm licenças de terceiros.
 * WAV e não MP3, porque o MP3 acrescenta silêncio no início e no fim e os sons em
 * ciclo teriam um corte.
 *
 * O botão SOM (e a tecla M) também desliga o som 3D, e o browser só o deixa
 * tocar depois de um clique ou tecla (como o resto do som, ver audio.js).
 *
 * Uso:
 *   const el = SOR.som3d.criar('comboio', { pai: this.el, posicao: [0, 1, 0] });
 *   SOR.som3d.tocar(el);  SOR.som3d.parar(el);  SOR.som3d.tocarEm(el, x, y, z);
 */
SOR.som3d = (function () {
  const cfg = () => SOR.config.SOM.POSICIONAL;
  const cena = () => document.querySelector('a-scene');

  /** O AudioContext do three.js (é ele que o componente sound usa). */
  function contexto() {
    const C = window.AFRAME && AFRAME.THREE && AFRAME.THREE.AudioContext;
    return C ? C.getContext() : null;
  }

  /** Volume geral do som 3D: segue o botão SOM. */
  function aplicarVolume() {
    const ouvinte = cena() && cena().audioListener;
    if (!ouvinte) return;
    const ligado = !SOR.audio || SOR.audio.ligado;
    ouvinte.setMasterVolume(ligado ? cfg().VOLUME : 0);
  }
  document.addEventListener('sor-som-mudou', aplicarVolume);

  /* O contexto do three.js nasce "suspenso" se for criado antes de um clique.
     Só o criamos (ao criar o primeiro emissor) depois do primeiro clique ou tecla,
     e retomamo-lo em cada clique, por precaução. */
  let desbloqueado = false;
  function desbloquear() {
    desbloqueado = true;
    const ctx = contexto();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
    document.addEventListener(ev, desbloquear, { capture: true, passive: true }));

  /**
   * Cria uma entidade com som posicional do tipo `nome` (SOM.POSICIONAL.TIPOS).
   * op.pai: entidade A-Frame onde a pôr (por omissão a cena); op.posicao: [x, y, z].
   */
  function criar(nome, op = {}) {
    const t = cfg().TIPOS[nome];
    if (!t) throw new Error('Som 3D desconhecido: ' + nome);
    const el = document.createElement('a-entity');
    el.setAttribute('sound', {
      src: `url(${t.src})`,
      positional: true,
      loop: !!t.loop,
      volume: t.volume ?? 1,
      distanceModel: t.distanceModel || 'inverse',
      refDistance: t.refDistance ?? 3,
      rolloffFactor: t.rolloffFactor ?? 1,
      maxDistance: t.maxDistance ?? 10000,
      poolSize: t.poolSize || 1,
    });
    if (op.posicao) el.setAttribute('position', op.posicao.join(' '));
    el.dataset.som3d = nome;
    (op.pai || cena()).appendChild(el);
    el.addEventListener('sound-loaded', aplicarVolume);
    return el;
  }

  function componente(el) { return el && el.components ? el.components.sound : null; }

  function tocar(el) {
    if (!el) return;
    el.querTocar = true;
    const s = componente(el);
    if (!s || !s.pool) {
      // Entidade acabada de criar: o componente só fica pronto quando ela carrega
      el.addEventListener('loaded', () => { if (el.querTocar) tocar(el); }, { once: true });
      return;
    }
    if (!desbloqueado) return;
    aplicarVolume();
    // Um som em ciclo não se sobrepõe a si próprio. (Não serve s.isPlaying: no A-Frame esse
    // nome também diz se o componente está ativo; olha-se para os sons do pool.)
    if (s.data.loop && s.pool.children.some((som) => som.isPlaying)) return;
    s.playSound(); // (se o ficheiro ainda estiver a carregar, o A-Frame toca-o quando acabar)
  }

  function parar(el) {
    if (!el) return;
    el.querTocar = false;
    const s = componente(el);
    if (!s || !s.pool) return;
    s.mustPlay = false; // cancela um "toca quando carregar" pendente
    s.stopSound();
  }

  /** Sons curtos: muda a entidade de sítio e toca (os sons já a tocar mudam com ela; são curtos). */
  function tocarEm(el, x, y, z) {
    if (!el) return;
    el.object3D.position.set(x, y, z);
    tocar(el);
  }

  return { criar, tocar, parar, tocarEm, get desbloqueado() { return desbloqueado; } };
})();
