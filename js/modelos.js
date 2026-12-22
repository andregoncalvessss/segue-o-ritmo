/*
 * modelos.js — Carrega modelos 3D glTF (.glb) e devolve cópias prontas a usar.
 *
 * Usa o GLTFLoader do three.js que vem com o A-Frame (AFRAME.THREE.GLTFLoader).
 * Cada ficheiro é carregado UMA vez; depois fazem-se cópias (clone) para pôr o
 * mesmo modelo em vários sítios (árvores ao longo da pista, tijolos, bandeiras…).
 * Se um modelo não carregar, o jogo continua com o cenário de formas simples.
 *
 * Uso:  SOR.modelos.copia('bandeira').then((obj) => grupo.add(obj));
 *       (os nomes e ficheiros estão em SOR.config.MODELOS)
 */
SOR.modelos = (function () {
  const THREE = AFRAME.THREE;
  const cache = {};
  let carregador = null;

  /*
   * Correção de um erro do three.js r184 (o que vem com o A-Frame 1.8), no
   * ImageBitmapLoader: quando a MESMA imagem é pedida várias vezes ao mesmo tempo,
   * só o primeiro pedido recebe a imagem; os outros recebem "undefined", porque a
   * promessa guardada em cache não devolve nada. Os modelos da Kenney partilham
   * a textura colormap.png, por isso as cópias ficavam sem textura (e o three.js
   * avisava "Texture marked for update but no image data found" em cada frame).
   * A correção: se o pedido encontrar uma promessa em cache, espera que ela acabe
   * e só então pede a imagem, que nessa altura já está em cache.
   */
  if (THREE.ImageBitmapLoader && !THREE.ImageBitmapLoader.prototype._corrigidoSOR) {
    const proto = THREE.ImageBitmapLoader.prototype;
    const carregarOriginal = proto.load;
    proto.load = function (url, onLoad, onProgress, onError) {
      let chave = url === undefined ? '' : url;
      if (this.path !== undefined) chave = this.path + chave;
      chave = this.manager.resolveURL(chave);
      const emCache = THREE.Cache.get(`image-bitmap:${chave}`);
      if (emCache && typeof emCache.then === 'function') {
        const terminar = () => carregarOriginal.call(this, url, onLoad, onProgress, onError);
        emCache.then(terminar, terminar);
        return undefined;
      }
      return carregarOriginal.call(this, url, onLoad, onProgress, onError);
    };
    proto._corrigidoSOR = true;
  }

  /** Promessa com o modelo original (não o pôr na cena: usar copia()). */
  function carregar(nome) {
    const url = SOR.config.MODELOS[nome] || nome;
    if (!cache[url]) {
      carregador = carregador || new THREE.GLTFLoader();
      cache[url] = new Promise((ok, falha) => {
        carregador.load(url, (gltf) => ok(gltf.scene), undefined, (erro) => {
          console.warn('Modelo não carregado:', url, erro);
          falha(erro);
        });
      });
    }
    return cache[url];
  }

  /** Promessa com uma cópia nova do modelo (partilha geometria e materiais com o original). */
  function copia(nome) {
    return carregar(nome).then((original) => original.clone(true));
  }

  /** Pede já os ficheiros, para estarem prontos quando forem precisos. */
  function precarregar(nomes) {
    for (const n of nomes) carregar(n).catch(() => {});
  }

  return { carregar, copia, precarregar };
})();
