/*
 * detetor-trabalhador.js — Web Worker: corre o ml5 (MoveNet) FORA da página do jogo.
 *
 * Analisar uma imagem demora uns milissegundos em que nada mais corre na mesma linha de
 * execução. Aqui essa espera não trava a cena 3D: a página envia uma imagem pequena da
 * câmara e recebe de volta os pontos do corpo.
 *
 *   recebe { tipo: 'iniciar', ml5: url, modelo: url }         → responde { tipo: 'pronto' }
 *   recebe { tipo: 'analisar', imagem: ImageBitmap, t: ms, vez }   → responde { tipo: 'poses', poses, vez }
 *   se algo falhar                                            → responde { tipo: 'erro', mensagem }
 */
// O ml5 foi feito para páginas: num worker não há window nem document. Só precisa deles
// para criar um canvas, por isso damos-lhe um OffscreenCanvas.
self.window = self;
const elemento = () => ({
  style: {}, children: [], childNodes: [], sheet: { cssRules: [], insertRule() {}, deleteRule() {} },
  setAttribute() {}, getAttribute: () => null, appendChild() {}, removeChild() {}, addEventListener() {},
  getElementsByTagName: () => [], querySelector: () => null,
});
self.document = {
  ...elemento(),
  createElement: (nome) => (nome === 'canvas' ? new OffscreenCanvas(1, 1) : elemento()),
  createElementNS: () => elemento(),
  createTextNode: () => elemento(),
  getElementById: () => null,
  styleSheets: [],
  documentElement: elemento(),
  body: elemento(),
  head: elemento(),
  readyState: 'complete',
};
for (const classe of ['HTMLVideoElement', 'HTMLImageElement', 'HTMLCanvasElement', 'HTMLElement', 'Image']) {
  if (!self[classe]) self[classe] = class {};
}

let detetor = null;

self.onmessage = async ({ data }) => {
  try {
    if (data.tipo === 'iniciar') {
      importScripts(data.ml5);
      URL.revokeObjectURL(data.ml5);
      // O modelo vem da cópia do projeto (metade do tamanho e sem depender de outro site); se falhar, do sítio de origem
      const corpo = await self.ml5.bodyPose('MoveNet', { modelUrl: data.modelo }).catch(() => self.ml5.bodyPose('MoveNet'));
      detetor = corpo.model;
      // Primeiras análises em branco (imagem toda e recorte quadrado): compila tudo já, antes de o jogador começar
      for (const altura of [192, 256]) {
        const vazia = await createImageBitmap(new ImageData(256, altura));
        await detetor.estimatePoses(vazia, {}, 0);
        vazia.close();
      }
      self.postMessage({ tipo: 'pronto' });
    } else if (data.tipo === 'analisar') {
      const poses = await detetor.estimatePoses(data.imagem, {}, data.t);
      data.imagem.close();
      self.postMessage({ tipo: 'poses', poses, vez: data.vez });
    }
  } catch (erro) {
    self.postMessage({ tipo: 'erro', mensagem: String((erro && erro.message) || erro) });
  }
};
