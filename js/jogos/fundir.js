/*
 * fundir.js — Junta muitas malhas simples numa só.
 *
 * Uma árvore são 5 ou 6 formas e uma faixa tem dezenas de formas. Se cada uma for
 * desenhada à parte, a placa gráfica recebe centenas de pedidos por frame (e o dobro
 * com sombras). Aqui as formas paradas de um grupo passam a uma única geometria, com
 * a cor guardada em cada vértice: 1 pedido por faixa.
 *
 * Ao juntar, a cor é ligeiramente escurecida nos lados e na base de cada forma
 * (oclusão "pintada"): dá volume sem mexer nas luzes da cena.
 *
 *   SOR.fundir(grupo, { volume, brilho })
 *                       → troca os filhos do grupo pela versão fundida
 *                         volume: false = cores exatas, sem o escurecido;
 *                         brilho = outro material para as formas sem luz
 *   SOR.libertar(grupo) → apaga da placa gráfica o que só esse grupo usava
 */
(function () {
  const THREE = AFRAME.THREE;

  // Materiais únicos para tudo o que é fundido (a cor vem dos vértices)
  const matToon = new THREE.MeshToonMaterial({ vertexColors: true });
  const matBrilho = new THREE.MeshBasicMaterial({ vertexColors: true }); // luzes, lava…

  const v = new THREE.Vector3(), n = new THREE.Vector3(), mNormal = new THREE.Matrix3();

  /** Junta uma lista de { geo, cor, matriz } numa geometria com posição, normal e cor. */
  function juntar(partes, comVolume) {
    let nv = 0, ni = 0;
    for (const p of partes) {
      nv += p.geo.attributes.position.count;
      ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), cor = new Float32Array(nv * 3);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let iv = 0, ii = 0;
    for (const { geo, cor: c, matriz } of partes) {
      const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color;
      mNormal.getNormalMatrix(matriz);
      const inicio = iv;
      let yMin = Infinity, yMax = -Infinity;
      for (let k = 0; k < P.count; k++, iv++) {
        v.fromBufferAttribute(P, k).applyMatrix4(matriz).toArray(pos, iv * 3);
        n.fromBufferAttribute(N, k).applyMatrix3(mNormal).normalize().toArray(nor, iv * 3);
        yMin = Math.min(yMin, v.y); yMax = Math.max(yMax, v.y);
      }
      const altura = yMax - yMin;
      for (let j = inicio; j < iv; j++) {
        let f = 1;
        if (comVolume && altura > 0.03) {
          f = 0.9 + 0.1 * Math.max(0, nor[j * 3 + 1]);                                  // lados mais escuros
          if (altura > 0.3) f *= 0.8 + 0.24 * ((pos[j * 3 + 1] - yMin) / altura);      // base mais escura
        }
        const k = j - inicio; // formas já fundidas trazem a cor nos vértices
        cor[j * 3] = c.r * f * (C ? C.getX(k) : 1);
        cor[j * 3 + 1] = c.g * f * (C ? C.getY(k) : 1);
        cor[j * 3 + 2] = c.b * f * (C ? C.getZ(k) : 1);
      }
      if (geo.index) for (let k = 0; k < geo.index.count; k++) idx[ii++] = inicio + geo.index.getX(k);
      else for (let k = 0; k < P.count; k++) idx[ii++] = inicio + k;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g;
  }

  /**
   * Funde os filhos do grupo. O que é transparente ou tem textura fica como estava.
   * As sombras falsas (material.userData.sombraFalsa) saem quando há sombras reais.
   */
  SOR.fundir = function (grupo, { volume = true, brilho: materialBrilho = matBrilho } = {}) {
    const toon = [], brilho = [], resto = [], sombras = new Map();
    const visitar = (obj, pai) => {
      obj.updateMatrix();
      const matriz = new THREE.Matrix4().multiplyMatrices(pai, obj.matrix);
      if (obj.isMesh) {
        const m = obj.material;
        if (m.userData.sombraFalsa) { // as sombras falsas com o mesmo material também se juntam
          if (SOR.sombrasReais) return;
          if (!sombras.has(m)) sombras.set(m, []);
          sombras.get(m).push({ geo: obj.geometry, cor: m.color, matriz });
        } else if (obj.isInstancedMesh || m.map || m.transparent) resto.push({ obj, matriz });
        else (m.isMeshBasicMaterial ? brilho : toon).push({ geo: obj.geometry, cor: m.color, matriz });
      }
      for (const f of obj.children) visitar(f, matriz);
    };
    for (const f of grupo.children) visitar(f, new THREE.Matrix4());
    grupo.clear();
    for (const { obj, matriz } of resto) {
      obj.clear();
      matriz.decompose(obj.position, obj.quaternion, obj.scale);
      grupo.add(obj);
    }
    const criar = (partes, material) => {
      if (!partes.length) return;
      const m = new THREE.Mesh(juntar(partes, volume && material === matToon), material);
      m.geometry.userData.propria = true;
      m.castShadow = m.receiveShadow = material === matToon;
      grupo.add(m);
    };
    criar(toon, matToon);
    criar(brilho, materialBrilho);
    for (const [material, partes] of sombras) criar(partes, material);
    return grupo;
  };

  /**
   * Ordem de desenho de um objeto (maior = mais tarde). O céu e os chãos grandes são
   * desenhados no fim: a placa gráfica só pinta os píxeis que nada tapou.
   * Uso: <a-sky ordem-desenho="1000">
   */
  AFRAME.registerComponent('ordem-desenho', {
    schema: { type: 'number', default: 0 },
    init() {
      this.aplicar = () => this.el.object3D.traverse((o) => { o.renderOrder = this.data; });
      this.el.addEventListener('object3dset', this.aplicar);
    },
    update() { this.aplicar(); },
  });

  /** Liberta a memória gráfica do que está marcado como só deste grupo (userData.propria/proprio). */
  SOR.libertar = function (grupo) {
    grupo.traverse((o) => {
      if (!o.isMesh) return;
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry.userData.propria) o.geometry.dispose();
      for (const m of [o.material].flat()) {
        if (!m.userData.proprio) continue;
        if (m.map) m.map.dispose();
        m.dispose();
      }
    });
  };

  /**
   * Sombras reais, só enquanto a Rua Maluca está aberta. Usa o sol que já existe na
   * cena (mesma cor, força e direção): apenas passa a projetar sombra e a sua "câmara
   * de sombras" acompanha o jogador. No telemóvel ficam as sombras falsas (mais leves).
   */
  const DIRECAO = new THREE.Vector3(2, 4, 3).normalize();
  let sol = null, alvoOriginal = null, posOriginal = null;
  SOR.sombrasReais = false;
  SOR.sombras = {
    ligar(cena) {
      if (SOR.sombrasReais || !SOR.config.ESTRADA.SOMBRAS_REAIS || AFRAME.utils.device.isMobile()) return;
      const el = document.getElementById('sol');
      sol = el && el.getObject3D('light');
      if (!sol) return;
      posOriginal = el.object3D.position.clone();
      alvoOriginal = sol.target;
      sol.target = new THREE.Object3D();
      cena.object3D.add(sol.target);
      cena.renderer.shadowMap.enabled = true;
      cena.renderer.shadowMap.type = THREE.PCFShadowMap;
      const s = sol.shadow, c = s.camera;
      s.mapSize.set(2048, 2048);
      c.left = c.bottom = -24; c.right = c.top = 24;
      c.near = 1; c.far = 80;
      c.updateProjectionMatrix();
      s.bias = -0.0006; s.normalBias = 0.04; s.radius = 2.5;
      s.intensity = 0.72; // sombra suave: nunca fica preta
      sol.castShadow = true;
      SOR.sombrasReais = true;
    },
    seguir(x, z) {
      if (!SOR.sombrasReais) return;
      sol.target.position.set(x, 0, z);
      sol.parent.position.copy(DIRECAO).multiplyScalar(40).add(sol.target.position);
    },
    desligar() {
      if (!SOR.sombrasReais) return;
      sol.castShadow = false;
      sol.target.removeFromParent();
      sol.target = alvoOriginal;
      sol.parent.position.copy(posOriginal);
      if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
      SOR.sombrasReais = false;
    },
  };
})();
