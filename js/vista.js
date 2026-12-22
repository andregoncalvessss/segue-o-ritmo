/*
 * vista.js — Empresta a câmara, o céu, o nevoeiro e a luz da cena a um ecrã ou mini jogo.
 *
 * Cada cenário (ecrã inicial, "Como queres jogar?", feira, sala de jogos) tem a sua câmara e o seu
 * céu. Pede-os ao abrir e, ao fechar, fica tudo como estava:
 *
 *   const devolver = SOR.vista.tomar({ fov: 34, near: 0.5, far: 200, ceu: false, chao: '#ffffff' });
 *   …
 *   devolver();
 *
 *   ceu: false       esconde a fotografia 360º (o cenário traz o seu fundo)
 *   nevoeiro: {…}    { near, far, color }
 *   chao             cor da luz que vem do chão (luz hemisférica)
 *   luz, sol         { cor, forca } da luz ambiente e da direta (só nos cenários de noite)
 */
SOR.vista = {
  tomar({ fov, near, far, ceu = true, nevoeiro, chao, luz: ambiente, sol: direta } = {}) {
    const cena = document.querySelector('a-scene');
    const el = document.getElementById('camara'), obj = el.object3D;
    const foto = cena.querySelector('a-sky').object3D;
    const luz = document.getElementById('luz-ambiente').getObject3D('light');
    const sol = document.getElementById('sol').getObject3D('light');
    const lente = el.getAttribute('camera');
    const antes = {
      posicao: obj.position.clone(), rotacao: obj.quaternion.clone(),
      lente: { fov: lente.fov, near: lente.near, far: lente.far },
      nevoeiro: { ...cena.getAttribute('fog') }, foto: foto.visible, chao: luz.groundColor.clone(),
      luzes: [luz, sol].map((l) => [l, l.color.clone(), l.intensity]),
    };
    el.setAttribute('camera', { fov: fov || lente.fov, near: near || lente.near, far: far || lente.far });
    foto.visible = ceu;
    if (nevoeiro) cena.setAttribute('fog', nevoeiro);
    if (chao) luz.groundColor.set(chao);
    for (const [l, pedido] of [[luz, ambiente], [sol, direta]]) if (pedido) { l.color.set(pedido.cor); l.intensity = pedido.forca; }

    return () => {
      obj.position.copy(antes.posicao);
      obj.quaternion.copy(antes.rotacao);
      el.setAttribute('camera', antes.lente);
      foto.visible = antes.foto;
      if (nevoeiro) cena.setAttribute('fog', antes.nevoeiro);
      luz.groundColor.copy(antes.chao);
      for (const [l, cor, forca] of antes.luzes) { l.color.copy(cor); l.intensity = forca; }
    };
  },
};
