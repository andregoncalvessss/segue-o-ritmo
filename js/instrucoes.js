/*
 * instrucoes.js — O ecrã COMO JOGAR: uma aba por assunto, com poucas linhas e curtas.
 *
 * As linhas acendem-se uma de cada vez: a voz lê a que está acesa e o boneco faz o gesto em cima do
 * palco. Quem não quer ler (ou não chega a ver as letras a 2 m) fica só a ver e a ouvir. O texto é o
 * da maneira como se está a jogar: com o corpo, de pé ou sentado, ou com o telemóvel.
 *
 *   SOR.instrucoes.abrir({ comando: true, sentado: false })   ao entrar no ecrã
 *   SOR.instrucoes.fechar()                                   ao sair dele
 *   SOR.instrucoes.aba('rua')                                 mostra outro assunto
 */
SOR.instrucoes = (function () {
  const $ = (id) => document.getElementById(id);
  const palco = () => $('palco').components['palco-escolha'];
  const boneco = () => $('avatar').components['avatar-pose'];
  const jogo = (id) => SOR.ranking.JOGOS.find((j) => j.id === id);

  /* ---------------- Os textos ----------------
   * linhas(c, s): c = joga com o telemóvel, s = sentado. Cada linha é { icone, texto, faz }:
   * faz = gesto que o boneco repete (GESTOS, em avatar-animacoes.js) ou ação que faz uma vez */
  const linha = (icone, texto, faz = '') => ({ icone, texto, faz });
  const POLEGARES = linha('telemovel', 'Cada polegar é um braço: arrasta para cima ou para o lado', 'apontar');
  const TEMAS = [
    { id: 'mapa', curto: 'MAPA', nome: 'O MAPA', cor: '#4cc9f0', lado: '#1f8fb8', linhas: (c) => [
      c ? linha('telemovel', 'Conduz com o joystick ou, no botão INCLINAR, virando o telemóvel', 'apontar')
        : linha('apontar', 'Estica um braço para o lado para conduzir. Se o mantiveres, liga o turbo!', 'apontar'),
      linha('paragem', c ? 'Em cima de uma paragem, carrega em ENTRAR' : 'Para entrar numa paragem, fica parado em cima dela'),
      linha('carro', 'Na Garagem mudas de personagem, de carro e de dificuldade', 'mostrar'),
      linha('lista', c ? 'O botão ☰ mostra todos os jogos' : 'Com as duas mãos no ar, vês todos os jogos e escolhes um', 'festejar'),
    ] },
    { ...jogo('rua'), linhas: (c, s) => [
      ...(c ? [linha('telemovel', 'Carrega em ▲ para avançar e em ◀ ▶ para mudar de coluna', 'joelhos')]
        : s ? [linha('braco', 'Levanta um braço para avançar', 'braco'), linha('inclinar', 'Inclina o corpo para mudar de coluna', 'inclinar')]
          : [linha('joelho', 'Levanta um joelho para avançar', 'joelhos'), linha('passo', 'Dá um passo para o lado para mudar de coluna', 'passo')]),
      linha('moeda', 'Segue as moedas: mostram um bom caminho', 'toque'),
      linha('iman', 'Cada nível tem uma surpresa que te dá um poder', 'festejar'),
      linha('coracao', 'Tens 3 vidas. Foge dos carros, dos comboios e da água!', 'atropelar'),
    ] },
    { ...jogo('muro'), linhas: (c, s) => [
      linha('estrela', `Vem aí uma parede com um buraco: faz a mesma pose${s ? ' com os braços' : ''}!`, 'poses'),
      ...(c ? [POLEGARES] : []),
      linha('visto', 'O contorno fica amarelo quando acertas e verde quando já conta', 'vitoria'),
      linha('pato', 'Se falhares, a parede atira-te para a piscina', 'susto'),
    ] },
    { ...jogo('chuva'), linhas: (c) => [
      linha('maca', 'Apanha com as mãos tudo o que as garras largam', 'apanhar'),
      ...(c ? [POLEGARES] : []),
      linha('bomba', 'Não toques nas bombas: são as que têm o contorno vermelho', 'explodir'),
      linha('presente', 'Enquanto não tocares numa bomba, cada coisa vale mais do que a anterior', 'festejar'),
    ] },
    { ...jogo('ritmo'), linhas: (c) => [
      linha('decorar', 'Decora os movimentos que aparecem no ecrã gigante', 'mostrar'),
      linha('estrela', 'Repete-os pela mesma ordem, antes de o rastilho acabar', 'poses'),
      ...(c ? [{ ...POLEGARES, texto: 'Cada polegar é um braço. As pernas têm botões ao meio' }] : []),
      linha('bracosNoAr', 'Quanto mais depressa responderes, mais pontos', 'vitoria'),
    ] },
    { ...jogo('voo'), linhas: (c) => [
      linha('aviao', 'Os braços são as asas do avião: abre-os para os lados', 'asas'),
      ...(c ? [POLEGARES] : []),
      linha('inclinar', 'Inclina-os para virar. Os dois para cima: subir. Os dois para baixo: descer', 'asas'),
      linha('argola', 'Passa por dentro das argolas: seguidas, valem cada vez mais', 'festejar'),
      linha('trovoada', 'Foge das nuvens zangadas: dão choque!', 'explodir'),
    ] },
    { ...jogo('baliza'), linhas: (c) => [
      linha('luva', 'Estica um braço para o lado da bola: o guarda-redes atira-se para lá', 'defender'),
      ...(c ? [POLEGARES] : []),
      linha('bola', 'O círculo mostra para onde vai a bola. Se for ao meio, fica quieto', 'susto'),
      linha('bracosNoAr', 'Para os cantos de cima, levanta o braço: também salta', 'braco'),
      linha('bolaDeOuro', 'A bola de ouro vale o dobro', 'festejar'),
    ] },
    { ...jogo('maestro'), linhas: (c) => [
      linha('batuta', 'Quando o anel se fechar num músico, aponta o braço para ele', 'dirigir'),
      ...(c ? [POLEGARES] : []),
      linha('bracosNoAr', 'O músico do meio entra com os dois braços no ar', 'dirigir'),
      linha('notas', 'Quem entra na hora toca. Quem falha desafina e adormece!', 'dormir'),
      linha('tambor', 'Com os cinco a tocar, a orquestra fica completa e vale mais', 'festejar'),
    ] },
    { ...jogo('salada'), linhas: (c) => [
      linha('espada', 'Corta a fruta com golpes de braço rápidos. Parado não corta!', 'cortar'),
      ...(c ? [POLEGARES] : []),
      linha('melancia', 'Três frutas no mesmo golpe valem mais. Na batida também', 'cortar'),
      linha('bota', 'Botas, meias e espinhas não se cortam: perdes pontos', 'susto'),
      linha('copo', 'Enche o liquidificador para servir seis copos de sumo', 'festejar'),
    ] },
    { ...jogo('museu'), linhas: (c) => [
      linha('osso', c ? 'Mexe os polegares depressa para correr até ao dinossauro' : 'Corre no lugar para levar o osso ao dinossauro. Sentado, abana os braços', 'correr'),
      linha('guarda', 'Quando o guarda contar até três e se virar, faz de estátua', 'correr'),
      ...(c ? [POLEGARES] : []),
      linha('semaforo', 'O anel no chão avisa: vermelho quer dizer que te estás a mexer', 'susto'),
      linha('estatua', 'Fica na posição da estátua que aparece ao lado e ganhas mais', 'poses'),
    ] },
    { ...jogo('lua'), linhas: (c) => [
      linha('trampolim', c ? 'Atira os polegares para cima quando tocares no trampolim' : 'Salta quando tocares no trampolim. Sentado, atira os braços ao ar', 'saltar'),
      ...(c ? [POLEGARES] : []),
      linha('bolha', 'No ar, faz a pose do amigo da bolha: é um truque e sobes mais', 'poses'),
      linha('mola', 'Trampolim dourado: quatro saltos seguidos, um, dois, três, já!', 'saltar'),
      linha('lua', 'Chega à Lua antes de a música acabar', 'festejar'),
    ] },
    { ...jogo('canoa'), linhas: (c) => [
      linha('remo', c ? 'Polegares para cima, um de cada vez: cada um é uma pá do remo' : 'Sobe e desce as mãos, uma de cada vez, para remares no ritmo', 'remar'),
      linha('leme', c ? 'Segura um polegar para virar a canoa para esse lado' : 'Inclina os braços para um lado e segura, para virar', 'inclinar'),
      linha('banana', 'As bananas mostram o caminho livre. Foge das pedras e dos bichos', 'toque'),
      linha('cascata', c ? 'Nas cascatas, os dois polegares para cima' : 'Nas cascatas, os dois braços no ar', 'saltar'),
      linha('taca', 'Chega à meta antes dos outros três', 'festejar'),
    ] },
    { ...jogo('vidros'), linhas: (c) => [
      linha('esponja', c ? 'Cada polegar leva a esponja da sua metade do vidro' : 'As tuas mãos são esponjas: passa-as pela sujidade', 'limpar'),
      linha('janela', 'Vidro limpo, andar acima. Quanto mais depressa, mais pontos', 'festejar'),
      linha('pata', 'O gato encostou a pata ao vidro? Dá-lhe mais cinco!', 'toque'),
      linha('pombo', 'Enxota os pombos com a esponja antes que sujem tudo outra vez', 'cortar'),
      linha('predio', 'Chega ao terraço antes de a música acabar', 'saltar'),
    ] },
    { ...jogo('mansao'), linhas: (c) => [
      linha('lanterna', c ? 'Cada polegar é uma lanterna: aponta a luz para os fantasmas' : 'As tuas mãos são lanternas: a luz vai para onde apontas os braços', 'alumiar'),
      linha('fantasma', 'Ouve de que lado se riem e mantém a luz em cima até o anel fechar', 'alumiar'),
      linha('fantasmao', 'Os grandes cedem mais depressa às duas lanternas juntas', 'alumiar'),
      linha('morcego', 'Os morcegos dormem no teto: não lhes dês luz a mais', 'susto'),
      linha('coroa', 'Acende as cinco salas e descobre o que quer o Rei Fantasma', 'dancar'),
    ] },
    { id: 'moedas', curto: 'MOEDAS', nome: 'MOEDAS E RANKING', cor: '#ffd23f', lado: '#e0a800', linhas: () => [
      linha('moeda', 'Há moedas na Rua Maluca e, depois de cada jogo, na estrada do mapa', 'toque'),
      linha('medalha', 'Nos outros jogos, cada estrela vale 5. No jogo do dia, valem a dobrar!', 'festejar'),
      linha('joelho', 'Se cumprires o exercício do dia, ganhas mais 30', 'joelhos'),
      linha('cartola', 'Gastam-se na loja da Garagem: chapéus, óculos, asas…', 'rodar'),
      linha('taca', 'Os melhores pontos entram no ranking. Em DIFÍCIL valem o dobro!', 'vitoria'),
    ] },
    { id: 'mais', curto: 'E MAIS', nome: 'E AINDA HÁ MAIS', cor: '#ff7a5c', lado: '#c23b2e', linhas: (c) => (c
      ? [linha('coracao', 'Plateia: manda a ligação à família. Ela vê-te a jogar em 3D e bate-te palmas', 'festejar'),
        linha('telemovel', 'A sessão guiada, o jogo a dois e o espelho mágico são só com o corpo. No início, escolhe SEM COMANDO', 'acenar')]
      : [
        linha('relogio', 'Sessão guiada: aquecer, três jogos e alongar. São uns 10 minutos e a voz diz o que fazer', 'alongar'),
        linha('bracosNoAr', 'Jogar a dois: lado a lado, levantem os braços ao mesmo tempo para salvar os bichos', 'maos'),
        linha('coracao', 'Plateia: manda a ligação à família. Ela vê-te a jogar em 3D e bate-te palmas', 'festejar'),
        linha('cartola', 'Espelho mágico: vê-te com coroas e asas e tira uma fotografia', 'dirigir'),
        linha('oculos', 'Balão: respira fundo por cima de Viana do Castelo. E com óculos VR estás dentro dos jogos', 'alongar'),
      ]) },
    { id: 'pausa', curto: 'PAUSA', nome: 'PAUSA E AJUDA', cor: '#7ae582', lado: '#3aa64a', linhas: (c) => [
      ...(c ? [linha('telemovel', 'Para fazer uma pausa, carrega em ❚❚ no telemóvel', 'acenar')]
        : [linha('bracosNoAr', 'Na Rua Maluca, põe as duas mãos no ar durante 2 segundos', 'maos'),
          linha('apontar', 'Nos menus, deixa a mão em cima de um botão durante 2 segundos', 'braco')]),
      linha('visto', 'O ecrã PREPARA-TE diz-te onde te deves pôr e deixa-te experimentar o movimento', 'acenar'),
      ...(SOR.ouvir && SOR.ouvir.disponivel ? [linha('microfone', 'Com o microfone ligado (canto do ecrã), diz o que está escrito nos botões ou, a jogar, “pausa”', 'mostrar')] : []),
      linha('teclas', 'No teclado: P\u00a0pausa, M\u00a0som, V\u00a0voz, O\u00a0microfone e F\u00a0ecrã\u00a0inteiro'),
    ] },
  ];

  /* ---------------- Os ícones ----------------
   * Fotografias (retratos.js) de modelos feitos com o pincel; os gestos são feitos pela personagem do jogador. */
  const lado = (l, sim, nao) => (l > 0 ? sim : nao);
  const DESCANSO = { braco: [0.2, -1, 0], anteBraco: [0.12, -1, 0.05] };
  const FIGURAS = {
    apontar: (l) => lado(l, { braco: [1, 0, 0], anteBraco: [1, 0, 0] }, DESCANSO),
    braco: (l) => lado(l, { braco: [0.4, 1, 0], anteBraco: [0.05, 1, 0] }, DESCANSO),
    bracosNoAr: { braco: [0.6, 0.9, 0], anteBraco: [0.1, 1, 0] },
    esticar: (l) => lado(l, { braco: [0.5, 1, 0], anteBraco: [-0.45, 1, 0], perna: [0.25, -1, 0] }, { braco: [0.8, -0.7, 0], anteBraco: [-0.75, -0.5, 0.35], perna: [0.1, -1, 0] }),
    estrela: { braco: [0.7, 0.8, 0], anteBraco: [0.7, 0.8, 0], perna: [0.42, -1, 0] },
    joelho: (l) => lado(l, { braco: [0.35, -0.9, -0.5], anteBraco: [0.1, -0.5, 0.6], perna: [0.35, 0, 0.75] }, { braco: [0.35, -0.8, 0.6], anteBraco: [0.1, 0.2, 0.9] }),
    passo: (l) => lado(l, { ...DESCANSO, braco: [0.7, -0.8, 0], perna: [0.75, -1, 0] }, { ...DESCANSO, braco: [0.7, -0.8, 0] }),
    decorar: (l) => lado(l, { braco: [0.75, -0.5, 0.35], anteBraco: [-0.4, 1, 0.3] }, { braco: [0.8, -0.7, 0], anteBraco: [-0.75, -0.5, 0.35] }),
  };
  const DESENHOS = {
    aviao(p) { // de cartão, visto de cima
      p('caixa', '#dfab6a', [0, 0, 0], [0.13, 0.38, 0.12]); p('caixa', '#dfab6a', [0, 0.05, 0], [0.52, 0.12, 0.05]);
      for (const l of [-1, 1]) p('caixa', '#ff5a5f', [l * 0.23, 0.05, 0], [0.1, 0.125, 0.055]);
      p('cilindro', '#ff5a5f', [0, 0.215, 0], [0.055, 0.06, 0.055]); p('caixa', '#4cc9f0', [0, -0.17, 0.02], [0.24, 0.07, 0.05]);
      p('caixa', '#ffffff', [0, 0.26, 0], [0.24, 0.025, 0.03]); p('cilindro', '#7a5230', [0, 0.04, 0.06], [0.045, 0.02, 0.045], { rot: [Math.PI / 2, 0, 0] });
    },
    osso(p) {
      const r = { rot: [0, 0, -0.75] }; p('cilindro', '#fff3d6', [0, 0, 0], [0.055, 0.34, 0.055], r);
      for (const [x, y] of [[0.17, 0.11], [0.09, 0.18], [-0.17, -0.11], [-0.09, -0.18]]) p('esfera', '#fff3d6', [x, y, 0], 0.08);
    },
    guarda(p) { // quepe e lanterna
      p('cilindro', '#27326f', [-0.05, 0.05, 0], [0.17, 0.09, 0.14]); p('tronco', '#3f51b5', [-0.05, 0.13, 0], [0.23, 0.1, 0.18], { rot: [Math.PI, 0, 0] }); p('esfera', '#171c3d', [-0.05, 0.005, 0.1], [0.16, 0.025, 0.12]); p('esfera', '#ffcf4a', [-0.05, 0.12, 0.17], [0.045, 0.055, 0.02]);
      const r = { rot: [0, 0, 1.2] }; p('cilindro', '#59607a', [0.12, -0.17, 0.05], [0.035, 0.22, 0.035], r); p('tronco', '#ffcf4a', [-0.03, -0.115, 0.05], [0.075, 0.1, 0.075], { rot: [0, 0, 1.2 + Math.PI] }); p('cilindro', '#fffbe0', [-0.085, -0.095, 0.05], [0.066, 0.02, 0.066], { ...r, luz: true });
    },
    semaforo(p) {
      ['#ff3d43', '#ffd23f', '#6fdc7c'].forEach((c, i) => p('aro', c, [0, 0.13 - i * 0.13, 0], [0.2, 0.075, 0.3], { luz: true }));
    },
    estatua(p) {
      const c = '#dfe5ff', e = '#aebbe8'; p('caixa', e, [0, -0.23, 0], [0.32, 0.09, 0.2]); p('caixa', '#ffcf4a', [0, -0.175, 0], [0.36, 0.025, 0.22]);
      for (const s of [-1, 1]) { p('cilindro', c, [s * 0.045, -0.1, 0], [0.035, 0.14, 0.035]); p('cilindro', c, [s * 0.13, 0.085, 0], [0.028, 0.16, 0.028], { rot: [0, 0, s * (Math.PI / 2 - 0.2)] }); p('cilindro', c, [s * 0.2, 0.165, 0], [0.026, 0.15, 0.026]); }
      p('esfera', c, [0, 0.04, 0], [0.085, 0.11, 0.065]); p('esfera', c, [0, 0.2, 0], 0.075);
    },
    trampolim(p) { // com uma seta para cima
      p('disco', '#27326f', [0, -0.12, 0], [0.24, 0.02, 0.24], { rot: [0.4, 0, 0] }); p('aro', '#3a86ff', [0, -0.12, 0], [0.25, 0.25, 0.24], { rot: [Math.PI / 2 + 0.4, 0, 0] });
      for (const x of [-0.2, -0.07, 0.07, 0.2]) p('cilindro', '#8d99b3', [x, -0.24, 0.05], [0.014, 0.14, 0.014]);
      p('cilindro', '#6fdc7c', [0, 0.06, 0.06], [0.05, 0.16, 0.05]); p('cone', '#6fdc7c', [0, 0.21, 0.06], [0.12, 0.15, 0.12]);
    },
    bolha(p) { // um amigo a fazer de avião
      p('aro', '#9fe3ff', [0, 0, -0.03], [0.25, 0.25, 0.15], { luz: true }); p('esfera', '#e9f8ff', [0, 0, -0.08], [0.23, 0.23, 0.02], { luz: true });
      p('esfera', '#ffd7a8', [0, 0.1, 0.03], 0.065); p('esfera', '#ff5a5f', [0, -0.02, 0.03], [0.06, 0.08, 0.05]);
      for (const l of [-1, 1]) { p('cilindro', '#ffd7a8', [l * 0.11, 0.02, 0.03], [0.022, 0.14, 0.022], { rot: [0, 0, Math.PI / 2] }); p('cilindro', '#3a5bd9', [l * 0.03, -0.13, 0.03], [0.025, 0.11, 0.025]); }
    },
    mola(p) {
      for (let i = 0; i < 4; i++) p('aro', i % 2 ? '#e8ecfa' : '#aeb9dc', [0, -0.2 + i * 0.075, 0], [0.13, 0.13, 0.2], { rot: [Math.PI / 2 + 0.3, 0, 0] });
      p('disco', '#ffc21f', [0, 0.1, 0], [0.22, 0.05, 0.22], { rot: [0.35, 0, 0] }); p(SOR.subida.estrela(0.2), '#fff3a0', [0, 0.17, 0.06], 0.1, { luz: true });
    },
    lua(p) {
      p('esfera', '#fff3d0', [0, -0.03, 0], 0.2);
      for (const [x, y, r] of [[-0.08, 0.05, 0.05], [0.08, -0.05, 0.045], [-0.03, -0.12, 0.035]]) p('esfera', '#e2cf9a', [x, y, Math.sqrt(0.04 - x * x - (y + 0.03) ** 2) - 0.012], [r, r, 0.02]);
      p('cilindro', '#ffffff', [0.06, 0.22, 0], [0.012, 0.17, 0.012]); p('caixa', '#ff5a5f', [0.125, 0.265, 0], [0.12, 0.08, 0.015]);
    },
    remo(p) { // de duas pás, inclinado por cima da água
      p('cilindro', '#e3b97a', [0, 0.04, 0], [0.02, 0.5, 0.02], { rot: [0, 0, -1.05] });
      for (const l of [-1, 1]) p('esfera', '#ff5a5f', [l * 0.23, 0.04 + l * 0.13, 0.02], [0.1, 0.055, 0.02], { rot: [0, 0, 0.52] });
      for (let i = 0; i < 4; i++) p('aro', '#4cc9f0', [-0.21 + i * 0.14, -0.2, 0], [0.07, 0.06, 0.2]);
    },
    leme(p) { // canoa vista de cima, com uma seta para o lado
      p('esfera', '#ff5a5f', [-0.09, -0.02, 0], [0.09, 0.25, 0.05], { rot: [0, 0, -0.45] }); p('esfera', '#b67d3f', [-0.09, -0.02, 0.03], [0.055, 0.19, 0.04], { rot: [0, 0, -0.45] }); p('bolinha', '#ffd23f', [0.02, 0.2, 0.04], 0.045);
      p('cilindro', '#6fdc7c', [0.1, -0.06, 0.04], [0.035, 0.14, 0.035], { rot: [0, 0, Math.PI / 2] }); p('cone', '#6fdc7c', [0.21, -0.06, 0.04], [0.085, 0.12, 0.085], { rot: [0, 0, -Math.PI / 2] });
    },
    banana(p) {
      for (let i = 0; i < 9; i++) { const a = 3.5 + i * 0.27, r = 0.075 * (1 - (Math.abs(i - 4) / 6.5) ** 2); p('esfera', '#ffd23f', [Math.cos(a) * 0.22, 0.11 + Math.sin(a) * 0.22, 0], [r, r, r]); }
      p('esfera', '#7a5a24', [-0.215, 0.06, 0], 0.035); p('esfera', '#9fae3a', [0.2, 0.0, 0], 0.036);
    },
    cascata(p) {
      p('caixa', '#8b8f90', [0, 0.02, -0.06], [0.5, 0.42, 0.06]); p('esfera', '#7bbf57', [-0.17, 0.24, -0.04], [0.12, 0.06, 0.06]); p('esfera', '#7bbf57', [0.17, 0.24, -0.04], [0.12, 0.06, 0.06]);
      for (let i = 0; i < 5; i++) p('caixa', i % 2 ? '#ffffff' : '#4cc9f0', [-0.13 + i * 0.065, 0.02, 0], [0.066, 0.42, 0.05]);
      for (let i = 0; i < 5; i++) p('esfera', '#ffffff', [-0.2 + i * 0.1, -0.2, 0.05], [0.07, 0.055, 0.05]);
    },
    lista(p) { // quadrados às cores, como os da lista de jogos
      ['#6fdc7c', '#ff6b5e', '#ffd23f', '#5cc8ff', '#ff8fc8', '#b48cff'].forEach((c, i) => p('caixa', c, [-0.18 + (i % 3) * 0.18, 0.09 - Math.floor(i / 3) * 0.18, 0], [0.145, 0.145, 0.08]));
    },
    lanterna(p) { // acesa, a apontar para cima e para a direita
      const g = (x, y, tam, cor, forma = 'cilindro', vira = 0) => p(forma, cor, [x, y, 0], tam, { rot: [0, 0, -0.8 + vira] });
      g(0.17, 0.165, [0.26, 0.24, 0.02], '#fff0a8', 'tronco', Math.PI); g(-0.13, -0.13, [0.062, 0.34, 0.062], '#ff5a5f'); g(-0.1, -0.1, [0.07, 0.05, 0.07], '#ffd23f'); g(0.03, 0.03, [0.135, 0.13, 0.135], '#39415c', 'tronco', Math.PI); g(0.075, 0.073, [0.13, 0.02, 0.13], '#ffffff');
    },
    fantasma(p, cor = '#ffffff', y = 0) {
      p('meia', cor, [0, y + 0.03, 0], [0.19, 0.21, 0.12]); p('cilindro', cor, [0, y - 0.07, 0], [0.19, 0.21, 0.12]); for (const x of [-0.13, 0, 0.13]) p('esfera', cor, [x, y - 0.17, 0], [0.066, 0.066, 0.1]); for (const l of [-1, 1]) { p('esfera', cor, [l * 0.21, y - 0.02, 0.03], [0.06, 0.04, 0.05], { rot: [0, 0, l * 0.6] }); p('esfera', '#0d1430', [l * 0.065, y + 0.07, 0.11], [0.03, 0.045, 0.02]); p('esfera', '#ff9fc4', [l * 0.115, y + 0.005, 0.105], [0.028, 0.018, 0.012]); }
      p('fatia', '#0d1430', [0, y - 0.005, 0.125], [0.045, 0.055, 0.02]);
    },
    fantasmao(p) { this.fantasma(p, '#c79bff'); },
    morcego(p) { // de asas abertas
      p('esfera', '#7a62b8', [0, 0, 0], [0.11, 0.13, 0.09]);
      for (const l of [-1, 1]) { p('cone', '#7a62b8', [l * 0.065, 0.14, 0], [0.04, 0.11, 0.03], { rot: [0, 0, -l * 0.25] }); p('esfera', '#5a4596', [l * 0.19, 0.03, -0.02], [0.15, 0.1, 0.02], { rot: [0, 0, l * 0.3] }); for (const x of [0.13, 0.22]) p('cone', '#5a4596', [l * x, -0.06 + x * 0.2, -0.02], [0.05, 0.12, 0.012], { rot: [Math.PI, 0, 0] }); p('esfera', '#ffe14d', [l * 0.045, 0.035, 0.08], [0.032, 0.038, 0.015]); p('bolinha', '#0d1430', [l * 0.042, 0.035, 0.095], 0.013); p('cone', '#ffffff', [l * 0.022, -0.045, 0.085], [0.012, 0.04, 0.01], { rot: [Math.PI, 0, 0] }); }
    },
    coroa(p) {
      p('cilindro', '#ffc42e', [0, -0.1, 0], [0.2, 0.12, 0.12]); for (const [x, h] of [[-0.16, 0.2], [0, 0.28], [0.16, 0.2]]) { p('cone', '#ffc42e', [x, -0.05 + h / 2, 0], [0.075, h, 0.06]); p('esfera', '#ffc42e', [x, -0.04 + h, 0], 0.03); } for (const [x, c] of [[-0.11, '#ff5a5f'], [0, '#4cc9f0'], [0.11, '#ff5a5f']]) p('esfera', c, [x, -0.1, 0.11], [0.032, 0.032, 0.02]);
    },
    esponja(p) { // com espuma
      const r = { rot: [0, 0, 0.25] };
      p('caixa', '#ffd23f', [0.02, 0.03, 0], [0.42, 0.2, 0.12], r); p('caixa', '#3fae4c', [0.05, -0.08, 0], [0.42, 0.06, 0.12], r);
      for (const [x, y, t] of [[-0.12, 0.01, 0.03], [0.01, 0.07, 0.036], [0.13, 0.06, 0.024], [-0.03, -0.01, 0.022]]) p('disco', '#e0a21c', [x, y, 0.062], [t, 0.004, t], { rot: [Math.PI / 2, 0, 0] });
      for (const [x, y, t] of [[-0.2, -0.13, 0.08], [-0.09, -0.17, 0.065], [0.2, 0.19, 0.065], [0.26, 0.1, 0.045], [-0.25, -0.03, 0.05]]) p('esfera', '#ffffff', [x, y, 0.05], t);
    },
    janela(p) { // a brilhar
      p('caixa', '#ffffff', [0, -0.02, 0], [0.48, 0.46, 0.05]); p('caixa', '#7fd0ff', [0, -0.02, 0.012], [0.39, 0.37, 0.05]); p('caixa', '#ffffff', [0, -0.02, 0.03], [0.03, 0.4, 0.03]); p('caixa', '#ffffff', [0, -0.02, 0.03], [0.42, 0.03, 0.03]);
      for (const [x, y, t] of [[0.17, 0.17, 0.2], [-0.13, -0.12, 0.13]]) for (const a of [0, Math.PI / 2]) p('esfera', '#ffd23f', [x, y, 0.08], [t / 2, t / 9, 0.02], { rot: [0, 0, a] });
    },
    pata(p) { // do gato, vista de baixo
      p('cilindro', '#4a4f6b', [0, -0.18, -0.02], [0.095, 0.24, 0.07]); p('esfera', '#ffffff', [0, 0.04, 0], [0.2, 0.18, 0.08]); p('esfera', '#ff8fc8', [0, -0.01, 0.07], [0.09, 0.07, 0.025]);
      for (const [x, y] of [[-0.12, 0.08], [-0.043, 0.145], [0.043, 0.145], [0.12, 0.08]]) p('esfera', '#ff8fc8', [x, y, 0.062], [0.034, 0.038, 0.02]);
    },
    pombo(p) {
      const { PI } = Math;
      p('esfera', '#9aa6bd', [-0.03, -0.05, 0], [0.19, 0.14, 0.1]); p('cone', '#7f8ca6', [-0.24, -0.02, 0], [0.07, 0.16, 0.04], { rot: [0, 0, 1.35] }); p('esfera', '#7f8ca6', [-0.06, -0.03, 0.08], [0.13, 0.08, 0.04], { rot: [0, 0, 0.2] });
      p('esfera', '#5fae9a', [0.11, 0.05, 0], [0.075, 0.1, 0.07]); p('esfera', '#9aa6bd', [0.14, 0.14, 0], 0.08); p('cone', '#ffb03a', [0.25, 0.13, 0], [0.03, 0.08, 0.03], { rot: [0, 0, -PI / 2] });
      p('bolinha', '#ffffff', [0.165, 0.165, 0.065], 0.03); p('bolinha', '#1d2238', [0.172, 0.165, 0.09], 0.016); for (const x of [-0.06, 0.03]) p('cilindro', '#ff8a3d', [x, -0.22, 0], [0.012, 0.1, 0.012]);
    },
    predio(p) { // com uma bandeira no terraço
      p('caixa', '#ff9f7a', [0, -0.06, 0], [0.32, 0.42, 0.14]); p('caixa', '#ffffff', [0, 0.16, 0], [0.38, 0.045, 0.18]);
      for (const y of [-0.18, -0.05, 0.08]) for (const x of [-0.08, 0.08]) p('caixa', '#7fd0ff', [x, y, 0.07], [0.09, 0.08, 0.02]);
      p('cilindro', '#ffffff', [0, 0.25, 0], [0.011, 0.16, 0.011]); p('caixa', '#5b9bff', [0.065, 0.29, 0], [0.12, 0.075, 0.012]);
    },
    espada(p) {
      const r = { rot: [0, 0, -0.75] }; p('caixa', '#e9bd7b', [0.06, 0.06, 0], [0.1, 0.38, 0.04], r); p('caixa', '#fff3dc', [0.06, 0.06, 0.01], [0.03, 0.36, 0.04], r); p('cone', '#e9bd7b', [0.225, 0.236, 0], [0.05, 0.11, 0.02], r);
      p('caixa', '#4cc9f0', [-0.08, -0.07, 0], [0.24, 0.06, 0.07], r); p('cilindro', '#8a5a34', [-0.14, -0.13, 0], [0.035, 0.16, 0.035], r); p('esfera', '#4cc9f0', [-0.2, -0.19, 0], 0.045);
    },
    melancia(p) {
      p('meia', '#3fae4b', [0, 0.1, -0.02], [0.27, 0.27, 0.1], { rot: [Math.PI, 0, 0] }); p('meia', '#e9ffd9', [0, 0.1, 0], [0.245, 0.245, 0.1], { rot: [Math.PI, 0, 0] }); p('meia', '#ff4f62', [0, 0.1, 0.02], [0.22, 0.22, 0.1], { rot: [Math.PI, 0, 0] });
      for (const [x, y] of [[-0.1, 0.04], [0, 0.04], [0.1, 0.04], [-0.05, -0.05], [0.05, -0.05]]) p('esfera', '#20253f', [x, y, 0.12], [0.013, 0.022, 0.01]);
    },
    bota(p) {
      p('cilindro', '#8a5a34', [-0.05, 0.08, 0], [0.095, 0.26, 0.095]); p('esfera', '#8a5a34', [0.05, -0.08, 0], [0.17, 0.09, 0.1]); p('caixa', '#3a2416', [0.03, -0.165, 0], [0.34, 0.04, 0.19]); p('cilindro', '#6b4022', [-0.05, 0.2, 0], [0.105, 0.05, 0.105]);
      for (const [x, y] of [[0.1, 0.12], [0.18, 0.2], [0.2, 0.06]]) p('esfera', '#9ed14a', [x, y, 0], [0.03, 0.045, 0.02]);
    },
    copo(p) {
      p('tronco', '#ff9a1f', [0, -0.04, 0], [0.16, 0.3, 0.16], { rot: [Math.PI, 0, 0] }); p('cilindro', '#ffffff', [0, 0.115, 0], [0.17, 0.03, 0.17]); p('cilindro', '#ff5a5f', [0.05, 0.21, 0], [0.018, 0.24, 0.018], { rot: [0, 0, -0.25] });
      p('cilindro', '#ffe03a', [-0.14, 0.15, 0.04], [0.09, 0.025, 0.09], { rot: [Math.PI / 2, 0, 0] }); p('cilindro', '#fffbd6', [-0.14, 0.15, 0.055], [0.07, 0.02, 0.07], { rot: [Math.PI / 2, 0, 0] });
    },
    batuta(p) {
      p('cilindro', '#fffaf0', [0.03, 0.05, 0], [0.028, 0.46, 0.028], { rot: [0, 0, -0.7] }); p('esfera', '#a5673f', [-0.13, -0.13, 0], [0.06, 0.09, 0.06], { rot: [0, 0, -0.7] });
      p('esfera', '#ffd23f', [0.19, 0.24, 0], 0.05); for (const [x, y] of [[0.05, 0.24], [0.21, 0.08]]) p('esfera', '#4cc9f0', [x, y, 0], 0.03);
    },
    microfone(p) {
      p('esfera', '#9aa6c4', [0.09, 0.13, 0], [0.13, 0.13, 0.13]); p('cilindro', '#ffd23f', [0.035, 0.06, 0], [0.125, 0.035, 0.125], { rot: [0, 0, -0.65] });
      p('cilindro', '#ff5a5f', [-0.085, -0.1, 0], [0.07, 0.3, 0.07], { rot: [0, 0, -0.65] });
      for (const [x, y] of [[0.05, 0.17], [0.12, 0.09], [0.13, 0.19]]) p('esfera', '#e6ebf7', [x, y, 0.11], 0.024);
    },
    notas(p) {
      for (const [x, y] of [[-0.13, -0.15], [0.12, -0.1]]) p('esfera', '#ff8fc8', [x, y, 0], [0.085, 0.065, 0.05], { rot: [0, 0, 0.3] });
      for (const [x, y] of [[-0.06, 0.02], [0.19, 0.07]]) p('caixa', '#ff8fc8', [x, y, 0], [0.035, 0.34, 0.035]);
      p('caixa', '#ff8fc8', [0.065, 0.2, 0], [0.285, 0.075, 0.035], { rot: [0, 0, 0.2] });
    },
    tambor(p) {
      p('cilindro', '#e0353b', [0, -0.03, 0], [0.19, 0.2, 0.19]); for (const y of [-0.13, 0.07]) p('cilindro', '#ffd23f', [0, y, 0], [0.2, 0.035, 0.2]);
      p('cilindro', '#fffaf0', [0, 0.095, 0], [0.18, 0.015, 0.18]); for (const s of [-1, 1]) { p('cilindro', '#a5673f', [s * 0.09, 0.2, 0.05], [0.014, 0.28, 0.014], { rot: [0.3, 0, -s * 0.7] }); p('esfera', '#fffaf0', [s * -0.01, 0.12, 0.08], 0.03); }
    },
    luva(p) {
      p('esfera', '#c6ff4a', [0, 0, 0], [0.15, 0.15, 0.08]); p('cilindro', '#3a5bd9', [0, -0.16, 0], [0.1, 0.1, 0.08]); p('esfera', '#ffffff', [0, 0, 0.07], [0.08, 0.08, 0.02]);
      for (let i = 0; i < 4; i++) p('esfera', '#c6ff4a', [-0.105 + i * 0.07, 0.15 + (i % 3 ? 0.035 : 0), 0], [0.04, 0.1, 0.05]);
      p('esfera', '#c6ff4a', [-0.16, 0, 0], [0.085, 0.048, 0.05], { rot: [0, 0, -0.6] });
    },
    bola(p, cor, mancha) {
      p('esfera', cor || '#ffffff', [0, 0, 0], 0.2);
      for (const [x, y] of [[0, 0], [0, 0.15], [0.143, 0.046], [0.088, -0.12], [-0.088, -0.12], [-0.143, 0.046]]) p('esfera', mancha || '#20253f', [x, y, Math.sqrt(0.0405 - x * x - y * y)], [0.05, 0.05, 0.022]);
    },
    bolaDeOuro(p) { DESENHOS.bola(p, '#ffd23f', '#e08a00'); },
    argola(p) {
      p('aro', '#ffb31a', [0, 0, 0], 0.18);
      for (let i = 0; i < 6; i++) p('bolinha', '#ffffff', [Math.cos(i * 1.047) * 0.18, Math.sin(i * 1.047) * 0.18, 0.012], 0.033);
    },
    trovoada(p) {
      for (const [x, y, r] of [[-0.13, 0.05, 0.1], [0, 0.1, 0.13], [0.13, 0.05, 0.1], [0, 0.03, 0.1]]) p('esfera', '#5d6684', [x, y, 0], r);
      for (const l of [-1, 1]) { p('bolinha', '#ffffff', [l * 0.055, 0.075, 0.115], 0.032); p('caixa', '#1d2238', [l * 0.055, 0.115, 0.13], [0.07, 0.016, 0.02], { rot: [0, 0, l * 0.4] }); }
      p('caixa', '#ffd23f', [0.015, -0.1, 0.02], [0.055, 0.13, 0.04], { rot: [0, 0, -0.45] }); p('caixa', '#ffd23f', [-0.015, -0.19, 0.02], [0.045, 0.12, 0.04], { rot: [0, 0, -0.45] });
    },
    telemovel(p) { // deitado, com o joystick e um botão
      p('caixa', '#0d1430', [0, 0, 0], [1.9, 1, 0.14]);
      p('caixa', '#4cc9f0', [0, 0, 0.05], [1.62, 0.84, 0.1]);
      p('cilindro', '#ffffff', [-0.45, 0, 0.12], [0.3, 0.06, 0.3], { rot: [Math.PI / 2, 0, 0] });
      p('cilindro', '#ff6b5e', [-0.36, 0.09, 0.2], [0.17, 0.14, 0.17], { rot: [Math.PI / 2, 0, 0] });
      p('cilindro', '#ffd23f', [0.46, 0, 0.14], [0.26, 0.12, 0.26], { rot: [Math.PI / 2, 0, 0] });
    },
    oculos(p) { // óculos de realidade virtual, com a fita
      p('caixa', '#f4f6fb', [0, 0, 0], [1.7, 0.86, 0.6]); p('caixa', '#c9d2e6', [0, -0.36, 0.02], [1.66, 0.14, 0.6]); p('caixa', '#1d2a55', [0, 0.04, 0.29], [1.44, 0.56, 0.08]);
      for (const l of [-1, 1]) { p('esfera', '#4cc9f0', [l * 0.36, 0.05, 0.32], [0.2, 0.16, 0.04]); p('cilindro', '#59607a', [l * 0.88, 0, -0.08], [0.24, 0.1, 0.24], { rot: [0, 0, Math.PI / 2] }); }
      p('arco', '#59607a', [0, 0.1, -0.3], [0.86, 0.94, 0.3]);
    },
    coracao(p) {
      for (const l of [-1, 1]) p('esfera', '#ff3b5c', [l * 0.36, 0.2, 0], [0.5, 0.5, 0.34]);
      p('cone', '#ff3b5c', [0, -0.42, 0], [0.8, 1.05, 0.32], { rot: [0, 0, Math.PI] });
      p('esfera', '#ffd0d8', [-0.42, 0.42, 0.26], [0.14, 0.1, 0.06], { rot: [0, 0, 0.6] });
    },
    visto(p) { // autocolante verde com um certo
      p('cilindro', '#2fbf5f', [0, 0, 0], [0.9, 0.2, 0.9], { rot: [Math.PI / 2, 0, 0] });
      p('caixa', '#ffffff', [-0.3, -0.12, 0.14], [0.22, 0.52, 0.1], { rot: [0, 0, 0.8] });
      p('caixa', '#ffffff', [0.17, 0.04, 0.14], [0.22, 0.98, 0.1], { rot: [0, 0, -0.62] });
    },
    medalha(p) { // estrela de cinco pontas
      p('cilindro', '#ffd23f', [0, 0, 0], [0.45, 0.3, 0.45], { rot: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i / 5) * Math.PI * 2; p('cone', '#ffd23f', [Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0], [0.4, 0.8, 0.15], { rot: [0, 0, a - Math.PI / 2] }); }
    },
    taca(p) {
      p('caixa', '#7a4b2a', [0, -0.95, 0], [0.9, 0.3, 0.9]);
      p('tronco', '#ffc42e', [0, -0.6, 0], [0.3, 0.5, 0.3]);
      p('meia', '#ffc42e', [0, 0.5, 0], [0.62, 0.95, 0.62], { rot: [Math.PI, 0, 0] });
      p('cilindro', '#ffe27a', [0, 0.52, 0], [0.66, 0.12, 0.66]);
      for (const l of [-1, 1]) p('aro', '#ffc42e', [l * 0.62, 0.18, 0], [0.26, 0.3, 0.5]);
    },
    relogio(p) { // despertador, a marcar dez minutos
      const de = { rot: [Math.PI / 2, 0, 0] };
      for (const s of [-1, 1]) { p('esfera', '#ffd23f', [s * 0.17, 0.27, 0], [0.11, 0.09, 0.08], { rot: [0, 0, -s * 0.6] }); p('cilindro', '#59607a', [s * 0.15, -0.27, 0], [0.025, 0.16, 0.025], { rot: [0, 0, s * 0.5] }); }
      p('cilindro', '#ff5a5f', [0, 0, 0], [0.29, 0.14, 0.29], de); p('cilindro', '#ffffff', [0, 0, 0.066], [0.235, 0.02, 0.235], de);
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; p('bolinha', '#0d1430', [0.19 * Math.sin(a), 0.19 * Math.cos(a), 0.08], i % 3 ? 0.011 : 0.02); }
      p('caixa', '#0d1430', [0, 0.065, 0.085], [0.026, 0.14, 0.01]); p('caixa', '#3aa64a', [0.062, 0.036, 0.09], [0.026, 0.15, 0.01], { rot: [0, 0, -Math.PI / 3] }); p('bolinha', '#ff5a5f', [0, 0, 0.095], 0.026);
    },
    teclas(p) { // três teclas
      const tecla = (x, y, cor) => { p('caixa', '#c3cadb', [x, y, -0.08], [0.86, 0.86, 0.3]); p('caixa', cor, [x, y + 0.04, 0.1], [0.66, 0.66, 0.2]); };
      tecla(0, 0.48, '#ffffff'); tecla(-0.48, -0.48, '#ffd23f'); tecla(0.48, -0.48, '#ffffff');
    },
  };

  function foto(nome) {
    const { retratos, personagens, acessorios, carros, pincel } = SOR, eu = personagens.atual, usa = acessorios.usados;
    if (nome === 'moeda') return 'assets/moeda.svg';
    if (nome === 'carro') return retratos.carro(carros.atual, eu, usa);
    if (nome === 'iman') return retratos.objeto(nome, () => SOR.tesouros.modelo(nome));
    if (nome === 'cartola') return retratos.objeto(nome, () => acessorios.modelo(nome), [0.35, 0.3, 1]);
    if (['maca', 'bomba', 'presente', 'pato'].includes(nome)) return retratos.objeto(nome, () => SOR.premios.modelo(nome));
    if (DESENHOS[nome]) return retratos.objeto(`ajuda-${nome}`, () => { const g = new AFRAME.THREE.Group(); DESENHOS[nome](pincel(g)); return g; }, [0.4, 0.3, 1]);
    // O resto são gestos, feitos por quem está a jogar
    const quem = [eu.id, ...Object.values(acessorios.vestidos)].join('-');
    return retratos.objeto(`gesto-${nome}-${quem}`, () => {
      const g = new AFRAME.THREE.Group(), f = personagens.figura(eu, FIGURAS[nome] || DESCANSO, usa);
      if (nome === 'inclinar') f.rotation.z = -0.3;
      g.add(f);
      if (nome === 'paragem') pincel(g)('disco', '#ffd23f', [0, -0.05, 0], [0.8, 0.1, 0.8]);
      return g;
    }, nome === 'joelho' ? [0.75, 0.2, 1] : [0.2, 0.12, 1]);
  }

  /* ---------------- O ecrã ---------------- */
  let tema = TEMAS[0], modo = {}, linhas = [], acesa = -1, relogio = null, lidas = false, aberto = false;

  for (const t of TEMAS) {
    const b = document.createElement('button');
    b.className = 'aba';
    b.dataset.acao = 'ajuda-aba';
    b.dataset.valor = t.id;
    b.textContent = t.curto;
    b.style.setProperty('--cor', t.cor);
    b.style.setProperty('--lado', t.lado);
    $('ajuda-abas').appendChild(b);
  }

  function aba(id) {
    tema = TEMAS.find((t) => t.id === id) || TEMAS[0];
    linhas = tema.linhas(modo.comando, modo.sentado);
    $('ecra-instrucoes').style.setProperty('--cor', tema.cor);
    $('ajuda-titulo').textContent = tema.nome;
    for (const b of $('ajuda-abas').children) b.classList.toggle('selecionado', b.dataset.valor === tema.id);
    $('ajuda-lista').replaceChildren(...linhas.map((l, i) => {
      const li = document.createElement('li'), img = document.createElement('img'), p = document.createElement('p');
      li.style.setProperty('--i', i);
      img.src = foto(l.icone);
      img.alt = '';
      p.textContent = l.texto;
      li.append(img, p);
      li.addEventListener('click', () => acender(i));
      return li;
    }));
    palco().mudarCor(tema.cor);
    lidas = false;
    acender(0);
  }

  /** Mostra uma linha: acende-a, lê-a (só à primeira volta) e põe o boneco a fazer o gesto. */
  function acender(i) {
    clearTimeout(relogio);
    acesa = i;
    [...$('ajuda-lista').children].forEach((li, n) => li.classList.toggle('acesa', n === i));
    const { texto, faz } = linhas[i];
    if (SOR.animacoes.GESTOS.includes(faz)) boneco().acao('demonstrar', { gesto: faz, ciclo: true });
    else boneco().acao(faz || null);
    if (!lidas) {
      const fala = texto.replace('▲', 'seta para cima').replace('◀ ▶', 'setas dos lados').replace('❚❚', 'pausa').replace('☰', 'das três linhas');
      document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto: fala, chave: 'ajuda-linha', repetirMs: 0, prioridade: 2, semLegenda: true } }));
    }
    // Tempo para ler e para a voz acabar a frase (cerca de 15 letras por segundo)
    relogio = setTimeout(() => {
      if (i === linhas.length - 1) lidas = true;
      acender((i + 1) % linhas.length);
    }, 1700 + texto.length * 66);
  }

  return {
    abrir(novo) {
      modo = novo;
      aberto = true;
      aba(tema.id);
    },
    fechar() {
      if (!aberto) return;
      aberto = false;
      clearTimeout(relogio);
    },
    aba,
    foto,
    get linhaAcesa() { return acesa; },
  };
})();
