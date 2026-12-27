/*
 * plateia-comum.js — O que o jogo (plateia.js) e quem está a ver (plateia-vr.js) têm de saber os dois.
 */
window.SOR = window.SOR || {};

/** Os pontos do corpo que se mandam, por esta ordem (são os que o boneco usa: avatar-pose.js). */
SOR.PONTOS_PLATEIA = ['nose', ...['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'].flatMap((p) => [`left_${p}`, `right_${p}`])];

/** O que se pode mandar a quem joga: o sinal, o que a voz diz, o som no jogo e o que o boneco de quem o manda faz no lugar. */
SOR.REACOES_PLATEIA = {
  palmas: { sinal: '👏', nome: 'PALMAS', frase: 'está a bater palmas', som: 'aplausos', acao: 'festejar' },
  coracao: { sinal: '❤️', nome: 'CORAÇÃO', frase: 'manda um coração', som: 'coracao', acao: 'saltitar' },
  forca: { sinal: '💪', nome: 'FORÇA', frase: 'diz: força', som: 'poder', acao: 'musculo' },
  ola: { sinal: '👋', nome: 'OLÁ', frase: 'está a acenar', som: 'argola', acao: 'acenar' },
};
