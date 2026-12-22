/*
 * retratos.js — Imagens das personagens e dos carros para os menus e o painel do jogo.
 *
 * Em vez de desenhar cada ícone à mão, "fotografa" o modelo 3D verdadeiro (uma vez, fora do
 * ecrã) e põe-lhe o contorno dos menus: quase preto por dentro e branco por fora, como um
 * autocolante. Uma personagem nova aparece logo em todo o lado sem desenhar mais nada.
 *
 *   SOR.retratos.personagem(p, usa)   → imagem (data URL); usa = acessórios que leva (acessorios.js)
 *   SOR.retratos.carro(c, p, usa)     → o carro c com a personagem p ao volante
 *   SOR.retratos.objeto('x', () => grupo)  → outra coisa qualquer (o nome serve para só a fotografar uma vez)
 *   <img class="retrato-jogador"> → mostra sempre a personagem escolhida, com os acessórios dela
 */
SOR.retratos = (function () {
  const THREE = AFRAME.THREE;
  const TAM = 256, AZUL = '#0d1430';
  const feitos = {};
  let estudio = null;

  function montarEstudio() {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(TAM, TAM, false);
    const cena = new THREE.Scene();
    cena.add(new THREE.HemisphereLight('#ffffff', '#c9d8e8', 2.2));
    const sol = new THREE.DirectionalLight('#fff6e0', 2.2);
    sol.position.set(1.5, 3, 4);
    cena.add(sol);
    return { renderer, cena, camara: new THREE.PerspectiveCamera(24, 1, 0.1, 50) };
  }

  /** Contorno de autocolante: carimba a silhueta à volta (branco, depois azul) e o desenho por cima. */
  function autocolante(origem) {
    const silhueta = (cor) => {
      const c = document.createElement('canvas');
      c.width = c.height = TAM;
      const g = c.getContext('2d');
      g.drawImage(origem, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = cor; g.fillRect(0, 0, TAM, TAM);
      return c;
    };
    const final = document.createElement('canvas');
    final.width = final.height = TAM;
    const g = final.getContext('2d');
    for (const [cor, raio] of [['#ffffff', 17], [AZUL, 9]]) {
      const s = silhueta(cor);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        g.drawImage(s, Math.cos(a) * raio, Math.sin(a) * raio);
      }
    }
    g.drawImage(origem, 0, 0);
    return final.toDataURL('image/webp', 0.9); // (WebP: 5× mais leve do que PNG, para enviar ao telemóvel)
  }

  /** Aproxima ou afasta a câmara para o objeto encher a fotografia, com lugar para o contorno. */
  function encher(objeto, camara, centro) {
    const v = new THREE.Vector3(), min = new THREE.Vector2(9, 9), max = new THREE.Vector2(-9, -9);
    objeto.updateMatrixWorld(true);
    camara.updateMatrixWorld();
    objeto.traverse((o) => {
      const pontos = o.isMesh && o.geometry.attributes.position;
      for (let i = 0; pontos && i < pontos.count; i++) {
        v.fromBufferAttribute(pontos, i).applyMatrix4(o.matrixWorld).project(camara);
        min.min(v); max.max(v);
      }
    });
    const meia = Math.tan((camara.fov * Math.PI) / 360) * camara.position.distanceTo(centro);
    const recuo = camara.position.clone().sub(centro).multiplyScalar(Math.max(max.x - min.x, max.y - min.y) / 2 / 0.8);
    centro.addScaledVector(v.setFromMatrixColumn(camara.matrixWorld, 0), ((min.x + max.x) / 2) * meia);
    centro.addScaledVector(v.setFromMatrixColumn(camara.matrixWorld, 1), ((min.y + max.y) / 2) * meia);
    camara.position.copy(centro).add(recuo);
    camara.lookAt(centro);
  }

  function fotografar(objeto, camaraPos, encherFoto) {
    estudio = estudio || montarEstudio();
    const { renderer, cena, camara } = estudio;
    cena.add(objeto);
    // Enquadra o objeto: centro ao meio e distância conforme o tamanho
    const caixa = new THREE.Box3().setFromObject(objeto);
    const centro = caixa.getCenter(new THREE.Vector3());
    const raio = caixa.getBoundingSphere(new THREE.Sphere()).radius;
    camara.position.set(...camaraPos).normalize().multiplyScalar(raio * 4.1).add(centro);
    camara.lookAt(centro);
    if (encherFoto) encher(objeto, camara, centro);
    renderer.render(cena, camara);
    const url = autocolante(renderer.domElement);
    cena.remove(objeto);
    SOR.libertar(objeto);
    return url;
  }

  function personagem(p, usa) {
    const id = ['p', p.id, usa && usa.chapeu, usa && usa.oculos].join('-');
    return (feitos[id] = feitos[id] || fotografar(SOR.personagens.cabeca(p, 1, usa), [0.28, 0.14, 1]));
  }
  function carro(c, p, usa) {
    const id = `c-${SOR.carros.chave(c, p, usa)}`;
    return (feitos[id] = feitos[id] || fotografar(SOR.carros.criar(c, p, usa), [0.75, 0.5, 1]));
  }

  function objeto(nome, criar, vista = [0.12, 0.2, 1]) {
    const id = `o-${nome}`;
    return (feitos[id] = feitos[id] || fotografar(criar(), vista, true));
  }

  /** Os ícones do jogador (painel da Rua Maluca…) seguem a personagem escolhida. */
  function atualizarJogador() {
    const url = personagem(SOR.personagens.atual, SOR.acessorios.vestidos);
    document.querySelectorAll('img.retrato-jogador').forEach((i) => { i.src = url; });
  }
  document.addEventListener('sor-personagem', atualizarJogador);
  document.addEventListener('sor-acessorios', atualizarJogador);
  document.addEventListener('DOMContentLoaded', atualizarJogador);

  return { personagem, carro, objeto };
})();
