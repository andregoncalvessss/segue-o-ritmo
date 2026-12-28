/*
 * config.js — Constantes do jogo, num só sítio, para afinar sem mexer na lógica.
 * Todos os tempos estão em MILISSEGUNDOS (a v1 contava frames, o que dependia
 * da velocidade do computador).
 */
window.SOR = window.SOR || {}; // "SOR" = Segue O Ritmo: espaço de nomes global do jogo

SOR.config = {
  // --- Câmara ---
  CAMARA: {
    largura: 640, altura: 480,
    ML5: 'https://unpkg.com/ml5@1.5.1/dist/ml5.min.js', // a biblioteca que corre o modelo que vê o corpo
    MODELO: 'assets/modelo/corpo.json', // o modelo (MoveNet, da Google), numa cópia nossa; se falhar, vem do sítio de origem
    DETECAO_NORMAL_MS: 30,     // o que os ATRASO_MS dos jogos já contam para a deteção; a diferença mede-se em cada computador
    ATRASO_MAX_MS: 150,        // …e o máximo que se desconta a mais
    FOLGA_MAX_MS: 240,         // num computador lento, os jogos esperam até este tempo a mais antes de dizerem que se falhou
    RESPOSTA_MS: 5000,         // a deteção (detetor-trabalhador.js) não respondeu durante isto: conta como falha
  },

  // --- Deteção de poses (valores herdados da v1) ---
  CONFIANCA_MIN: 0.1,          // confiança mínima de um keypoint para ser usado
  MARGEM_BRACO: 0.35,          // fração do tronco: pulso acima/abaixo do ombro
  MARGEM_JOELHO: 0.18,         // fração do tronco: uma perna mais alta que a outra (joelho + metade do pé)
  FATOR_PERNAS_AFASTADAS: 1.3, // joelhos mais afastados que as ancas × fator
  AFASTAMENTO_BRACO_LADO: 0.6, // fração do tronco: pulso afastado do ombro = "braço para o lado"
  TEMPO_ESCOLHA_GESTO_MS: 1500, // manter o braço esquerdo de lado para escolher "sem comando"
  JOGADOR: {                   // com mais gente na imagem (detetor-pose.js)
    PERDIDO_MS: 1000,          // sem ver o jogador durante este tempo, pode passar a ser outra pessoa
    TAMANHO: [0.8, 1.25],      // entre duas imagens, o tamanho da mesma pessoa não muda mais do que isto
    VIGIA_MS: 1000,            // nos menus: de quanto em quanto tempo se vê se alguém se pôs à frente
    A_FRENTE: 1.35,            // …e quantas vezes maior (e mais ao centro) tem de estar para passar a jogar
    ESPERAR_MS: 4000,          // a meio de um jogo, até aqui só serve alguém à mesma distância da câmara
  },
  TOLERANCIA_FALHA_MS: 70,     // uma ou duas imagens falhadas a meio de um gesto não o cancelam
  RECORTAR: true,              // analisar só a zona da imagem onde está o jogador (vê-se melhor de longe)
  SEGUNDO_OLHAR: {             // analisar também a imagem toda quando algo se vê mal no recorte
    BRACOS_MIN: 0.15,          // confiança mínima de um cotovelo e de um pulso…
    PERNAS_MIN: 0.2,           // …e dos joelhos e dos pés
    DURACAO_MAX_MS: 20,        // se uma análise demorar mais do que isto (computador lento), não se faz
  },

  // --- Gestos (máquina de estados em gestos.js) ---
  TEMPO_CONFIRMAR_POSE_MS: 120, // quanto tempo a pose tem de se manter para contar
  TEMPO_NEUTRO_MS: 100,         // quanto tempo em posição neutra para "rearmar"

  // --- Menus controlados pelas mãos (menu.js) ---
  MENU: {
    TEMPO_HOVER_MS: 2000,       // mão em cima de um botão durante este tempo = clique
    CONFIANCA_PULSO: 0.3,       // abaixo disto o cursor da mão desaparece
    SUAVIZACAO_CURSOR_MS: 80,   // filtro do cursor (menor = mais reativo, mais tremido)
    FOLGA: 26,                  // px: um botão só larga o cursor quando ele se afasta isto da borda (mãos que tremem)
    FALHA_MS: 450,              // a câmara deixou de ver o pulso: durante isto, o cursor espera por ele
    // Os cursores medem-se pelo corpo e não pela imagem: funcionam igual perto ou longe da câmara
    // e com o jogador fora do centro. Distâncias ao meio dos ombros, em "troncos" (ombros → ancas):
    // com os braços caídos (1 tronco abaixo) os cursores ficam no fundo do ecrã, longe dos botões.
    ALCANCE: { lados: 1.35, cima: 0.95, baixo: 0.9 },
  },

  // --- Comando no telemóvel (comando.html + comando-ligacao.js) ---
  COMANDO: {
    // Endereço público do comando. O telemóvel não chega ao "localhost" do PC, e o
    // giroscópio só funciona em HTTPS: por isso o QR aponta sempre para o GitHub Pages.
    // (Ligação feita pelo PeerJS: o PC pode estar em localhost na mesma.)
    URL_PUBLICO: 'https://andregoncalvessss.github.io/segue-o-ritmo/comando.html',
    ENVIOS_POR_SEG: 20,         // estado do joystick/botões enviado 20× por segundo
    ZONA_MORTA: 0.12,           // abaixo disto (0..1) o joystick conta como parado
    ESPERAR_MS: 120000,         // se o telemóvel se desligar a meio, o jogo espera por ele até X ms, em pausa
    // Modo INCLINAR: conduzir inclinando o telemóvel (inclinacao.js, sensores de movimento)
    INCLINACAO: {
      ANGULO_MAX: 25,           // graus de inclinação para "joystick todo empurrado"
      ZONA_MORTA: 0.18,         // inclinações pequenas (mão a tremer) não contam
      SUAVIZACAO: 0.25,         // filtro do sensor (0..1; menor = mais suave, mais lento)
      LIMIAR_COLUNA: 0.55,      // Rua Maluca: inclinar mais do que isto muda de coluna…
      REARMAR: 0.25,            // …e é preciso voltar abaixo disto antes de mudar outra vez
    },
  },

  // --- Mundo do menu: mapa com o carro (mundo.js) ---
  MUNDO: {
    VEL_MAX: 7,              // m/s com o joystick todo empurrado
    VEL_GESTOS: 4.5,         // m/s com um braço esticado para o lado
    ACELERACAO: 10,          // m/s² (a arrancar e a travar)
    // Turbo: liga-se sozinho ao fim de ESPERA_MS sempre a fundo para o mesmo lado (menos tempo de braço esticado)
    TURBO: { ESPERA_MS: 1200, GESTOS: 2.2, COMANDO: 1.5, TRAVAO: 26 }, // vezes a velocidade normal; m/s² a travar
    VIRAGEM: 7,              // rad/s: rapidez com que o carro roda para a direção pedida
    RAIO_ZONA: 1.9,          // m: distância ao centro da paragem para "estar" na zona
    TEMPO_PARADO_MS: 2500,   // gestos: ficar parado na zona este tempo = entrar
    LIMITES: { x: [-36, 141], z: [-16, 16] }, // onde o carro pode andar
    PLANTAS: 120,            // árvores e arbustos (com colisão) na área de jogo
    MOEDAS: 5,               // moedas que aparecem na estrada depois de cada jogo
    // Câmara mais baixa e atrás, a olhar para a frente: vê-se o carro, as paragens, o horizonte e o céu
    CAMARA_DESLOCAMENTO: [0, 4.8, 13.5], // mais horizontal: vê-se o céu por cima do horizonte
    CAMARA_FOCO_FRENTE: 2,   // m: a câmara olha este tanto para lá do carro
    CAMARA_FOV: 64,
    NEVOEIRO: { perto: 45, longe: 190, cor: '#cfe3f2' }, // longe: deixa ver as montanhas
  },

  // --- Mini jogo 1: Rua Maluca (estrada) ---
  ESTRADA: {
    TAM_FAIXA: 1.4,            // profundidade de cada faixa (m)
    LARGURA_COLUNA: 1.3,       // distância entre as 3 colunas (m)
    LARGURA_MUNDO: 120,        // largura visível das faixas (m): cobre ecrãs largos
    LARGURA_CARROS: 64,        // zona onde os carros andam (m); fora dela o nevoeiro esconde a entrada/saída
    ZONA_ARVORES: [4.2, 24],   // distância ao centro onde se põem árvores (m); mais juntas perto das colunas
    ARVORES_POR_FAIXA: 7,
    // Altura do chão de cada tipo de faixa (m): a relva fica acima da estrada e da água
    ALTURAS: { relva: 0, estrada: -0.14, comboio: -0.1, rio: -0.2 },
    SOMBRAS_REAIS: true,       // sombras projetadas pelo sol (no telemóvel ficam as falsas, mais leves)
    ALCANCE_DETALHES: 32,      // até onde (± m) se põem postes e travessas: mais longe, o nevoeiro esconde
    DISTANCIA_POSTES: 6,       // distância entre postes de luz (m)
    FAIXAS_FRENTE: 16,         // faixas geradas à frente do jogador
    FAIXAS_ATRAS: 5,           // faixas mantidas atrás (as outras são apagadas)
    VIDAS: 3,
    PONTOS: { faixa: 10, moeda: 20, nivel: 50 }, // por faixa avançada, moeda apanhada e nível passado
    // Moedas e surpresas (tesouros.js)
    TESOUROS: {
      COMECO: 3,                 // primeira faixa com moedas
      RASTO: [3, 6],             // faixas seguidas com moedas [mín, máx]…
      PAUSA: [2, 4],             // …e faixas sem nada até ao rasto seguinte
      MUDAR: 0.3,                // probabilidade de o rasto passar para a coluna do lado
      BONUS_RASTO: 3,            // moedas a mais por apanhar um rasto inteiro
      SURPRESA_EM: [4, 10],      // em que faixa do nível aparece a surpresa do tema
      OUTRA: 0.5,                // do nível 2 em diante: probabilidade de haver outra…
      OUTRA_DAI_A: [6, 9],       // …este n.º de faixas depois
      MS: { iman: 14000, gelo: 8000, dobrar: 18000 }, // quanto duram (o escudo dura até ser preciso)
      ALCANCE_IMAN: 4,           // o íman puxa as moedas até este n.º de faixas à frente
      ABOBORA: 8,                // moedas dentro da abóbora
      META: 5,                   // moedas por passar de nível…
      VITORIA: 20,               // …e por chegar ao fim
    },
    INVULNERAVEL_MS: 1500,     // depois de um choque, não volta a ser atingido logo
    DURACAO_PASSO_MS: 160,     // animação de avançar uma faixa
    CONTAGEM_MS: 3000,         // 3, 2, 1 antes de começar
    // Câmara alta e na diagonal (vista de cima, típica do género "atravessar a estrada")
    CAMARA_DESLOCAMENTO: [2.5, 10.4, 6.65], // posição em relação ao ponto que a câmara segue (m)
    CAMARA_FOCO_FRENTE: 2.9,   // a câmara olha um pouco à frente do boneco (m)
    CAMARA_FOV: 45,            // campo de visão vertical (graus) só neste jogo
    NEVOEIRO: { perto: 23, longe: 52 },
    MONTRA_VELOCIDADE: 0.9, // m/s: velocidade da câmara no menu inicial
    SEM_JOGADOR_MS: 800,       // sem ninguém na câmara durante isto → pausa automática
    RAIO_JOGADOR: 0.3,         // para colisões (m)
    // Quanto o corpo tem de se afastar do centro (fração da largura da imagem)
    LIMIAR_COLUNA: { pe: 0.12, sentado: 0.07 },
    HISTERESE_COLUNA: 0.03,    // evita "tremer" entre duas colunas
    AUMENTO_VEL_POR_FAIXA: 0.01, // +1% de velocidade por faixa avançada…
    AUMENTO_VEL_MAX: 1.6,        // …até 60% mais rápido
    // Depois de 1–2 faixas de relva vem um "segmento" de um destes tipos (peso = probabilidade relativa)
    SEGMENTOS: {
      estrada: { peso: 3 },      // nº de estradas seguidas: maxEstradasSeguidas da dificuldade
      comboio: { peso: 1 },      // sempre 1 linha de comboio
      rio:     { peso: 1.2, max: 2 },
    },
    COMBOIO: {
      VELOCIDADE: 30,            // m/s — passa "num instante"
      AVISO_MS: 1600,            // o sinal pisca este tempo antes de o comboio entrar
      INTERVALO_MIN_MS: 4500,    // tempo entre comboios na mesma linha
      INTERVALO_MAX_MS: 9000,
      LIMITE: 45,                // onde nasce/desaparece (± m), fora da vista
    },
    RIO: {
      NENUFARES_MIN: 1,          // nenúfares por faixa de rio, nas 3 colunas
      NENUFARES_MAX: 2,
    },
    // Tipos de veículo nas estradas normais: peso = probabilidade relativa de uma
    // estrada ter esse tipo; fatorVel multiplica a velocidade de cada veículo
    VEICULOS: {
      carro:  { peso: 4, fatorVel: 1.0 },
      camiao: { peso: 2, fatorVel: 0.7 },
      mota:   { peso: 2, fatorVel: 1.5 },
    },
    // Ciclovias: as únicas faixas com bicicletas
    CICLOVIA: {
      PROBABILIDADE: 0.17,       // ~1 em cada 6 faixas de estrada
      FATOR_VEL: [0.7, 1.0],     // bicicletas: 70–100% da velocidade sorteada
      FATOR_INTERVALO: 1.6,      // mais espaçadas do que os carros (aparecem menos)
      DISTANCIA_SIMBOLOS: 6,     // símbolo de bicicleta pintado a cada 6 m
    },
    // Trânsito: cada veículo tem a sua velocidade; os rápidos travam atrás dos lentos
    TRANSITO: {
      DISTANCIA_SEGURANCA: 1.2,  // espaço mínimo entre veículos (m)
      ACELERACAO: 4,             // m/s²
      TRAVAGEM: 14,              // m/s²
    },
    VEL_MAX_ABSOLUTA: 14,        // m/s: nenhum veículo de estrada passa disto
    // Níveis: uma meta com bandeiras a cada FAIXAS_POR_NIVEL faixas; passar a meta sobe de nível
    NIVEIS: {
      FAIXAS_POR_NIVEL: 20,
      MAX: 5,                    // completar o último nível = ganhar o jogo
      AUMENTO_VEL: 0.15,         // +15% de velocidade dos veículos por nível
      // O que muda em cada nível (1.º elemento = nível 1, …). As faixas a seguir a cada
      // meta já são geradas com os valores do nível seguinte.
      //   nenufares:    [mín, máx] nenúfares por faixa de rio (nas 3 colunas)
      //   afundam:      probabilidade de um nenúfar afundar de vez em quando (o do caminho garantido nunca afunda)
      //   maxRio:       faixas de rio seguidas, no máximo
      //   extraEstradas: estradas seguidas a mais (somam ao máximo da dificuldade)
      //   intervalo:    fator do tempo entre veículos (menor = mais trânsito)
      //   comboio:      fator da frequência dos comboios (peso do segmento e rapidez entre comboios)
      //   avisoComboio: ms de aviso antes de o comboio passar
      //   relvas:       [mín, máx] faixas de relva para "descansar" entre obstáculos
      PROGRESSAO: [
        { nenufares: [2, 2], afundam: 0,    maxRio: 2, extraEstradas: 0, intervalo: 0.9,  comboio: 1.2, avisoComboio: 1500, relvas: [1, 2] },
        { nenufares: [1, 2], afundam: 0.3,  maxRio: 3, extraEstradas: 1, intervalo: 0.8,  comboio: 1.4, avisoComboio: 1350, relvas: [1, 2] },
        { nenufares: [1, 2], afundam: 0.5,  maxRio: 3, extraEstradas: 1, intervalo: 0.72, comboio: 1.6, avisoComboio: 1200, relvas: [1, 1] },
        { nenufares: [1, 2], afundam: 0.7,  maxRio: 3, extraEstradas: 2, intervalo: 0.64, comboio: 1.8, avisoComboio: 1050, relvas: [1, 1] },
        { nenufares: [1, 2], afundam: 0.9,  maxRio: 4, extraEstradas: 2, intervalo: 0.56, comboio: 2.0, avisoComboio: 900,  relvas: [1, 1] },
      ],
      AFUNDAR: { CICLO_MS: [4200, 5400], AVISO_MS: 700, DEBAIXO_MS: 1100 }, // nenúfares que afundam
    },
    DIFICULDADES: {
      facil:   { velMin: 1.2, velMax: 4.0, intervaloMin: 2.8, intervaloMax: 4.4, maxEstradasSeguidas: 2 },
      media:   { velMin: 1.6, velMax: 6.0, intervaloMin: 2.1, intervaloMax: 3.5, maxEstradasSeguidas: 3 },
      dificil: { velMin: 2.2, velMax: 8.0, intervaloMin: 1.6, intervaloMax: 2.7, maxEstradasSeguidas: 4 },
    },
  },
  // --- Interface (escala.js): acima deste tamanho de janela (px), os menus e o HUD crescem com o ecrã ---
  INTERFACE: { LARGURA: 1440, ALTURA: 800 },
  // --- Som (audio.js) ---
  SOM: {
    VOLUME_GERAL: 0.9,
    VOLUME_EFEITOS: 0.8,
    VOLUME_MUSICA_MENU: 0.32,  // a música do mapa fica por baixo dos efeitos
    VOLUME_RITMO: 0.75,        // batida do Muro Maluco (é ela que marca o tempo)
    MUSICA_MENU: { bpm: 108, primeira: 0.05 }, // andamento da música da v1 e segundo da primeira batida
    // Ficheiros reaproveitados da v1 (pasta sounds/)
    FICHEIROS: {
      clique: 'assets/sons/clicksound.mp3',
      acerto: 'assets/sons/concluido.mp3',
      erro: 'assets/sons/erro.mp3',
      resultado: 'assets/sons/pontuacao.mp3',
      musicaMenu: 'assets/sons/somdefundo.mp3',
    },
    // Som posicional (3D), com o componente sound do A-Frame (som-3d.js): ouve-se de que lado
    // e a que distância vem cada som. Ficheiros criados com ferramentas/gerar_sons.py.
    // distanceModel/refDistance/rolloffFactor: como o volume cai com a distância à câmara
    // (Web Audio: 'inverse' cai devagar; 'exponential' com rolloff alto cai depressa).
    POSICIONAL: {
      VOLUME: 1,
      TIPOS: {
        // Rua Maluca: a câmara está a ~17 m do boneco; o comboio passa de −45 a +45 m
        comboio:  { src: 'assets/sons/3d/comboio.wav', loop: true, volume: 1.15, distanceModel: 'inverse', refDistance: 15, rolloffFactor: 1 },
        // Mapa: a câmara vai ~24 m acima e atrás do carro; só a paragem mais perto se ouve bem
        transito: { src: 'assets/sons/3d/transito.wav', loop: true, volume: 0.55, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        batida:   { src: 'assets/sons/3d/batida.wav', loop: true, volume: 0.55, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        chuva:    { src: 'assets/sons/3d/chuva.wav', loop: true, volume: 0.6, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        arcada:   { src: 'assets/sons/3d/arcada.wav', loop: true, volume: 0.4, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        motor:    { src: 'assets/sons/3d/motor.wav', loop: true, volume: 0.45, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        helice:   { src: 'assets/sons/3d/helice.wav', loop: true, volume: 0.35, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        claque:   { src: 'assets/sons/3d/claque.wav', loop: true, volume: 0.6, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        assombro: { src: 'assets/sons/3d/assombro.wav', loop: true, volume: 0.45, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        esfregao: { src: 'assets/sons/3d/esfregao.wav', loop: true, volume: 0.45, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        riacho: { src: 'assets/sons/3d/riacho.wav', loop: true, volume: 0.5, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        molas: { src: 'assets/sons/3d/molas.wav', loop: true, volume: 0.5, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        pizzicato: { src: 'assets/sons/3d/pizzicato.wav', loop: true, volume: 0.5, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        ondas: { src: 'assets/sons/3d/ondas.wav', loop: true, volume: 0.6, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        orquestra: { src: 'assets/sons/3d/orquestra.wav', loop: true, volume: 0.5, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        // Chuva de Coisas: a câmara está a ~3.5 m; o som sai do lado onde a coisa cai
        plim:     { src: 'assets/sons/3d/plim.wav', volume: 0.5, refDistance: 4, rolloffFactor: 1, poolSize: 3 },
        bomba:    { src: 'assets/sons/3d/bomba.wav', volume: 0.6, refDistance: 4, rolloffFactor: 1, poolSize: 2 },
      },
      MAPA: { rua: 'transito', muro: 'batida', chuva: 'chuva', ritmo: 'arcada', voo: 'helice', baliza: 'claque', maestro: 'orquestra', salada: 'ondas', museu: 'pizzicato', lua: 'molas', canoa: 'riacho', vidros: 'esfregao', mansao: 'assombro', garagem: 'motor' }, // som de cada paragem
      CHUVA_ALARGAR_X: 3,        // as coisas caem perto do boneco: afasta o som para os lados (mais fácil de ouvir)
      COMBOIOS_COM_SOM: 2,       // no máximo 2 comboios com som ao mesmo tempo (os mais perto do boneco)
    },
  },

  // --- Voz: instruções faladas com legenda (voz.js; as frases estão em narrador.js) ---
  VOZ: {
    VELOCIDADE: 0.92,          // 1 = normal; um pouco mais devagar, para se perceber bem
    TOM: 1,
    REPETIR_MS: 6000,          // a mesma frase não se repete antes disto (cada fala pode pedir outro valor)
    LEGENDA_MIN_MS: 2500,      // tempo mínimo da legenda no ecrã
  },

  // --- Comandos de voz (ouvir.js) ---
  OUVIR: {
    PALAVRAS_MAX: 6,           // frases mais compridas são conversa, não são um comando
    ENTRE_MS: 700,             // tempo mínimo entre dois comandos
    CONFIRMA_MS: 350,          // nos menus: o que se ouviu tem de ficar igual durante isto (a jogar, "pausa" é logo)
    LETRAS_MIN: 5,             // a partir deste tamanho, uma palavra com uma letra trocada também serve
    ECO_MS: 2500,              // o reconhecimento atrasa-se: depois de a voz do jogo se calar, as frases dela ainda não contam durante isto
  },

  // --- Plateia em casa: a família a ver e a mandar palmas (plateia.js, plateia.html) ---
  PLATEIA: {
    LUGARES: 30,               // pessoas a ver ao mesmo tempo (cabe uma turma)
    VIZINHOS: 7,               // quantas das outras se veem sentadas, as mais perto (cada boneco pesa ao telemóvel)
    DE_QUANTO_MS: 80,          // o corpo manda-se umas 12 vezes por segundo (o boneco suaviza o resto)
    ENTRE_MS: 700,             // tempo mínimo entre dois sinais da mesma pessoa
    VOZ_MS: 15000,             // a voz só fala da plateia de vez em quando, para não atrapalhar o jogo
    SINAL_MS: 280,             // com muita gente, no jogo só aparece um sinal de cada vez (os outros contam na mesma)…
    SOM_MS: 650,               // …e só se ouve um som
    // Palmómetro: enche com os sinais de todos e esvazia sozinho; cheio, a plateia fica ao rubro
    PALMOMETRO: { CHEIO: 6, POR_PESSOA: 2, ESVAZIA_MS: 9000, DESCANSO_MS: 20000 },
    // Realidade aumentada (plateia-ar.js): altura do boneco em metros, em cima da mesa e em tamanho real
    SALA: { MESA_M: 0.32, REAL_M: 1.55, BONECO: 3.3, LONGE_M: 1.8, ESPERA_MS: 9000,
      CHAO_M: 0.85 },            // BONECO = altura dele no teatro; CHAO_M = uma superfície tão abaixo do telemóvel já é o chão
  },

  // --- O jogo a jogar-se sozinho (demonstracao.js) ---
  DEMO: { ESPERA_MS: 60000 },  // no ecrã inicial, sem ninguém durante isto, passa uma demonstração

  // --- Passeio de balão: respirar fundo num vídeo 360º (jogos/passeio.js) ---
  PASSEIO: {
    CAMARA: [0, 2.55, 2.75],   // por cima do ombro de quem vai no cesto, com a paisagem à frente
    CAMARA_ALVO: [0, 2.3, -1.6],
    CAMARA_FOV: 58,
    GUIA: [-2.3, 1.95, -2.2],  // onde está a argola no ecrã…
    GUIA_OCULOS: [0, 2.05, -3.2], // …e com óculos de realidade virtual
    CICLO_MS: 8000,            // uma respiração: metade a inspirar, metade a expirar (uns 7 a 8 por minuto, devagar)
    BOAS_VINDAS_MS: 6500,      // depois da contagem: a voz explica
    FOLGA: 1.5,                // ao fim deste tempo a mais, a viagem acaba mesmo que faltem respirações
    RESPIRACOES: { facil: 6, media: 8, dificil: 10 },
    PONTOS: { certa: 100, outra: 60 },
    ESTRELAS: [0.3, 0.6, 0.9],
    DIFICULDADES: { facil: { bpm: 60 }, media: { bpm: 60 }, dificil: { bpm: 60 } },
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 3000,
    PAUSA_LONGA_MS: 12000,
    CONTAGEM_RETOMAR_MS: 3000,
  },

  // --- Óculos de realidade virtual (oculos.js) ---
  OCULOS: {
    FIXAR_MAO_MS: 2000,        // apontar para um botão durante isto escolhe-o (ou carrega-se no gatilho, ou juntam-se os dedos)
    FIXAR_OLHAR_MS: 1500,      // o mesmo, com o olhar
    ENDIREITAR_MS: 2600,       // depois de ENDIREITAR, o tempo para olhar em frente
    INCLINAR: 1.5,             // quanto conta inclinar o tronco (com os óculos mexe-se menos do que à frente da câmara)
    SUAVE_MS: 110,             // o lugar segue o boneco com este atraso, para a imagem não dar saltos
    BORDA_DESDE: 1.2,          // m/s a partir dos quais as bordas da imagem se fecham…
    DE_QUANTO_MS: 33,          // óculos de cartão: o computador manda o corpo umas 30 vezes por segundo
    BORDA_ATE: 12,             // …e quantos mais até ficarem no máximo
  },

  // --- Progresso: exercício de hoje e da semana, no mapa (progresso.js) ---
  PROGRESSO: {
    // Minutos de jogo com o corpo por dia. (A OMS recomenda aos maiores de 65 anos 150 a 300 min
    // de atividade moderada por semana: 10 min por dia de jogo é uma parte disso, não o total.)
    OBJETIVO_MIN: 10,
    DIAS_GUARDADOS: 400,       // para se ver a evolução de um ano (evolucao.js)
    BRACO_CONFIANCA: 0.35,     // até onde chega cada braço: só com a mão bem vista…
    BRACO_IMAGENS: 8,          // …e se lá ficar durante estas imagens seguidas (uns 0,3 s)
  },

  // --- Pontos e ranking (ranking.js) ---
  PONTOS_DIFICULDADE: { facil: 1, media: 1.5, dificil: 2 }, // quanto valem os pontos de cada jogo
  // Por cada estrela, por cumprir o exercício do dia, por acabar um circuito; DIA = quantas vezes valem no jogo do dia
  MOEDAS: { ESTRELA: 5, OBJETIVO: 30, CIRCUITO: 15, DIA: 2 },
  RANKING: {
    LUGARES: 10,               // linhas de cada tabela
    NOME_MAX: 10,              // letras do nome
    // As tabelas começam vazias. Para haver logo alguém para bater, as personagens do jogo podem já lá
    // estar, com a etiqueta RIVAL. Exemplo: { gato: { rua: 1300, muro: 1100, chuva: 1900, ritmo: 1400 } }
    RIVAIS: {},
  },

  // --- Modo simples, para quem joga pela primeira vez (simples.js) ---
  SIMPLES: {
    // Os quatro jogos do ecrã. São os que se jogam só com os braços, sem pressa e com regras de uma frase
    JOGOS: { chuva: 'Apanha com as mãos', vidros: 'Limpa as janelas', muro: 'Imita as poses', ritmo: 'Decora e repete' },
    VIDROS_SEGUNDOS: 130,      // no Limpa-Vidros: tempo para toda a gente chegar ao terraço, mesmo devagar (com o balde de água)
    NIVEIS_RITMO: 3,           // no Segue o Ritmo: até 4 movimentos seguidos, em vez de 6
    VOZ_VELOCIDADE: 0.84,      // a voz fala mais devagar
    DESCANSO: { JOGOS: 3, MINUTOS: 10 }, // sugere uma pausa ao fim destes jogos ou destes minutos a mexer-se
  },

  // --- Adaptar aos braços de cada um (amplitude.js). Ângulos em graus: −90 = braço caído, 0 = para o lado, 90 = para cima ---
  AMPLITUDE: {
    CHEGA: 60,                 // quem levanta o braço até aqui não precisa de ajuda
    CHEIO: 80,                 // o máximo de quem precisa passa a contar como isto
    MINIMO: -25,               // o movimento nunca é esticado mais do que para quem só chega aqui (senão tremia muito)
    LEVANTOU: -45,             // abaixo disto o braço ainda nem se mexeu: não se mede
    PARADO_MS: 1800,           // sem subir mais durante este tempo, está medido
    CONFIANCA: 0.3,            // do pulso, ao medir
  },

  // --- Luz: avisa quando a câmara vê mal (luz.js). Brilho de 0 (preto) a 255 (branco) ---
  LUZ: {
    ESCURO: 42,                // brilho médio abaixo do qual a imagem está escura de mais
    PESSOA_ESCURA: 75,         // contraluz: a pessoa tem de estar mais escura do que isto…
    CONTRALUZ: 2.1,            // …e o que está à volta tem de ter este número de vezes mais brilho
    CONFIANCA: 0.15,
    DE_QUANTO_MS: 500,
  },

  // --- Preparação antes de cada jogo com o corpo (calibracao.js) ---
  CALIBRACAO: {
    SEGURANCA_MS: 6500,        // a primeira preparação dura pelo menos isto, para se ouvir o conselho de segurança
    CONFIANCA: 0.3,            // confiança mínima de um ponto do corpo nesta verificação (mais exigente que CONFIANCA_MIN)
    PRONTO_MS: 1500,           // tudo certo durante este tempo → o jogo começa sozinho
    CENTRO_MAX: 0.17,          // desvio máximo do meio dos ombros ao centro da imagem (fração da largura)
    OMBROS_MAX: 0.42,          // ombros mais largos do que isto (fração da imagem) = demasiado perto
    OMBROS_MIN: 0.055,         // mais estreitos do que isto = demasiado longe (uns 5 m; deteção pouco fiável)
    ESPACO_BRACOS: 0.85,       // espaço acima dos ombros para os braços no ar, em "troncos" (ombros → ancas)
    FALAR_DEPOIS_MS: 1200,     // um problema só é dito em voz alta depois de durar isto
    REPETIR_MS: 8000,          // se o problema continuar, a frase repete-se
    DESISTIR_MS: 22000,        // vê a pessoa, mas não consegue tudo o que o jogo pede: depois disto joga-se assim mesmo
    PEDIR_ESPACO_MS: 6000,     // pedir espaço a quem está colado ao jogador; depois disto começa na mesma
    LADO_A_LADO: 1.35,         // jogo a dois: distância mínima entre os dois, em tamanhos do corpo
  },

  // --- EXPERIMENTA: na primeira vez, faz-se o movimento do jogo antes de ele começar (treino.js) ---
  TREINO: {
    LIGADO: true,
    ESPERAR_MS: 10000,         // se a pessoa não conseguir fazer o movimento, começa-se na mesma ao fim disto
  },

  // --- Mini jogo 2: Muro Maluco (paredes de poses, muro.js) ---
  // As paredes chegam ao boneco NA BATIDA da música: o tempo conta-se em batidas.
  MURO: {
    DISTANCIA: 26,             // m: onde as paredes aparecem
    CONFIRMAR_MS: 300,         // manter a pose este tempo para a parede contar
    TOLERANCIA_MS: 200,        // a pose ainda conta se for confirmada até X ms depois da chegada
    PERFEITO_MS: 280,          // estar na pose a menos de X ms da chegada = PERFEITO
    PONTOS: { perfeito: 100, boa: 60, combo: 10 }, // combo: bónus por cada parede seguida
    ESTRELAS: [0.3, 0.6, 0.9], // parte das paredes que é preciso passar para 1, 2 e 3 estrelas
    PAREDE: { largura: 4.4, altura: 2.8, espessura: 0.34 },
    MARGEM_SILHUETA: 0.13,     // m de folga à volta do boneco no buraco (mais = mais fácil)
    ABERTURA_MAX: 2,           // "Braços no ar": joelhos até X vezes mais afastados do que as ancas
    BATIDAS_CONTAGEM: 4,       // 1.º compasso da música = contagem 3, 2, 1, VAI
    CAMARA: { posicao: [0, 3.1, 6.6], alvo: [0, 1.1, -7] },          // atrás e acima do boneco
    CAMARA_PISCINA: { posicao: [0, 3.9, 8.4], alvo: [0, 0.1, -5] },  // recua quando ele cai à água
    CAMARA_FOV: 52,
    SEM_JOGADOR_MS: 900,       // sem ninguém na câmara durante isto → pausa automática
    PAUSA_LONGA_MS: 8000,      // pausa automática há mais do que isto → abre o menu de pausa
    CONTAGEM_RETOMAR_MS: 3000, // contagem depois de uma pausa
    // bpm = andamento da música; batidasEntre = distância entre paredes;
    // batidasViagem = tempo que cada parede demora a chegar (mais = mais tempo para ler a pose)
    DIFICULDADES: {
      facil:   { bpm: 84,  batidasEntre: 8, batidasViagem: 8, paredes: 10 },
      media:   { bpm: 100, batidasEntre: 6, batidasViagem: 6, paredes: 12 },
      dificil: { bpm: 116, batidasEntre: 4, batidasViagem: 6, paredes: 16 },
    },
    // Poses de cada dificuldade (ids de POSES_MURO em muro.js). Sentado: só braços.
    POSES: {
      pe: {
        facil:   ['bracosNoAr', 'bracosAbertos', 'bracoEsqCima', 'bracoDirCima'],
        media:   ['bracosNoAr', 'bracosAbertos', 'bracoEsqCima', 'bracoDirCima', 'bracoEsqLado', 'bracoDirLado', 'joelhoEsq', 'joelhoDir'],
        dificil: ['bracosNoAr', 'bracosAbertos', 'bracoEsqCima', 'bracoDirCima', 'bracoEsqLado', 'bracoDirLado', 'joelhoEsq', 'joelhoDir', 'estrela', 'tJoelhoEsq', 'tJoelhoDir'],
      },
      sentado: {
        facil:   ['bracosNoAr', 'bracosAbertos', 'bracoEsqCima', 'bracoDirCima'],
        media:   ['bracosNoAr', 'bracosAbertos', 'bracoEsqCima', 'bracoDirCima', 'bracoEsqLado', 'bracoDirLado'],
        dificil: ['bracosNoAr', 'bracosAbertos', 'bracoEsqCima', 'bracoDirCima', 'bracoEsqLado', 'bracoDirLado'],
      },
    },
  },
  // --- Mini jogo 3: Chuva de Coisas (apanhar com as mãos, chuva.js) ---
  CHUVA: {
    ALTURA_SAIDA: 2.5,         // m: de onde as garras largam as coisas
    GARRAS_Z: [0.64, 0.5],     // m: calha de cada garra, à frente da cabeça do boneco (0.31)
    ALCANCE_X: 0.85,           // m: até onde chegam os braços do boneco para os lados
    ALTURA_MIN: 0.98,          // m: só se apanha acima disto
    ALTURA_MIN_MAO: 1.1,       // m: a mão tem de estar levantada (em repouso fica abaixo de 1 m)
    RAIO_APANHAR: 0.26,        // m: distância mão–coisa para apanhar (mais = mais fácil)
    PONTOS: { coisa: 25, combo: 5, bomba: 40 }, // bomba: pontos perdidos
    ESTRELAS: [0.25, 0.55, 0.85], // parte das coisas boas que é preciso apanhar para 1, 2 e 3 estrelas
    FIM_ESPERA_MS: 900,        // depois da última coisa, antes de mostrar o resultado
    BATIDAS_CONTAGEM: 4,
    CAMARA_POSICAO: [0, 1.6, 3.5], // de frente para o boneco (espelho)
    CAMARA_ALVO: [0, 1.55, 0],
    CAMARA_FOV: 58,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // batidasEntre = uma coisa a cada N batidas; velocidade = m/s a cair; bombas = proporção
    DIFICULDADES: {
      facil:   { bpm: 84,  batidasEntre: 2, velocidade: 0.8,  coisas: 20, bombas: 0.1 },
      media:   { bpm: 100, batidasEntre: 2, velocidade: 1.05, coisas: 28, bombas: 0.2 },
      dificil: { bpm: 112, batidasEntre: 1, velocidade: 1.35, coisas: 40, bombas: 0.28 },
    },
  },

  // --- Mini jogo 5: Voo das Argolas (voo.js, ilhas.js, aviao.js) ---
  VOO: {
    ALCANCE_X: 5.2,            // m: até onde o avião vai para os lados
    ALTURA: [1.3, 7.2],        // m acima do mar, medidos no meio do corpo do boneco
    ALTURA_PARTIDA: 1.79,      // m: pista de descolagem
    // Inclinação dos braços, de 0 (abertos na horizontal) a 1 (na vertical): [folga sem efeito, efeito máximo]
    VIRAR: [0.1, 0.62],
    SUBIR: [0.17, 0.75],       // folga maior: os braços abertos ficam sempre um pouco caídos
    RAPIDEZ: { lado: 5.2, cima: 4.2 }, // m/s com a inclinação máxima
    SUAVIZAR_MS: 130,          // quanto o avião demora a responder
    EM_CHEIO: 0.42,            // m do centro da argola
    RAIO_TROVOADA: 1.35,       // m: a partir daqui a nuvem dá choque
    PONTOS: { argola: 40, combo: 6, comboMax: 10, emCheio: 20, estrela: 5, trovoada: 40 }, // combo: mais 6 por cada argola seguida, até 10; trovoada: pontos perdidos
    ESTRELAS: [0.25, 0.55, 0.85], // parte das argolas para 1, 2 e 3 estrelas
    FIM_ESPERA_MS: 1100,       // depois de passar a meta
    CAMARA: [4.9, 1.75],       // m: atrás e acima do avião
    CAMARA_FOV: 60,
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // batidasEntre = uma argola a cada N batidas; desvio = m entre uma argola e a seguinte (lados, altura);
    // ajuda = m/s a puxar para a argola quem já vai perto dela; trovoadas e mexem = proporção
    DIFICULDADES: {
      facil:   { bpm: 100, batidasEntre: 4, velocidade: 7.5, argolas: 16, raio: 1.5, desvio: [2.4, 1.3], ajuda: 1.2, trovoadas: 0,    mexem: 0 },
      media:   { bpm: 126, batidasEntre: 4, velocidade: 9.5, argolas: 24, raio: 1.3, desvio: [3.4, 2],   ajuda: 0.6, trovoadas: 0.3,  mexem: 0.2 },
      dificil: { bpm: 144, batidasEntre: 4, velocidade: 12,  argolas: 34, raio: 1.1, desvio: [4.2, 2.8], ajuda: 0,   trovoadas: 0.45, mexem: 0.35 },
    },
  },

  // --- Mini jogo 6: Baliza Maluca (baliza.js, estadio.js) ---
  BALIZA: {
    CAMARA: [1.78, 3.7],       // m: altura e distância atrás da linha de golo
    CAMARA_FOV: 58,
    // O boneco exagera o gesto: com um braço todo esticado para o lado, o corpo vai atrás dele
    ATIRAR: 0.45,              // m para o lado
    TOMBAR: 0.35,              // rad de inclinação
    SALTO: 0.35,               // m para cima, com o braço no ar
    SUAVIZAR_MS: 85,           // quanto demora a responder
    PEITO: 0.34,               // m para cada lado: o corpo também defende
    CANTO: 1.05,               // m do centro: a partir daqui é uma defesa de canto
    JANELA_MS: [130, 70],      // antes e depois de a bola chegar, em que a luva ainda a apanha
    PONTOS: { defesa: 50, combo: 6, comboMax: 10, canto: 25 }, // a bola de ouro vale o dobro
    ESTRELAS: [0.3, 0.6, 0.85], // parte dos remates defendidos para 1, 2 e 3 estrelas
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // Em batidas: batidas = entre dois remates; corre = corrida para a bola; voo = até chegar à baliza; aviso =
    // o alvo aparece este tempo antes do pontapé. raio = m entre a luva e a bola; angulos = graus do braço
    DIFICULDADES: {
      facil:   { bpm: 92,  batidas: 6, corre: 2, voo: 2, aviso: 1,   remates: 14, raio: 0.46, angulos: [0, 75],   meio: 0,    curvas: 0 },
      media:   { bpm: 112, batidas: 6, corre: 2, voo: 2, aviso: 0.5, remates: 18, raio: 0.4,  angulos: [-12, 88], meio: 0.12, curvas: 0.3 },
      dificil: { bpm: 144, batidas: 4, corre: 1, voo: 2, aviso: 0.3, remates: 28, raio: 0.34, angulos: [-20, 90], meio: 0.15, curvas: 0.5 },
    },
  },

  // --- Mini jogo 7: Maestro Maluco (maestro.js, coreto.js) ---
  MAESTRO: {
    CAMARA: [2, 4.1],          // m: altura e distância atrás do maestro
    CAMARA_FOV: 56,
    ANGULOS: [-30, 32, 125],   // graus do braço: de −30 a 32 aponta para o lado; de 32 a 125, para cima
    JANELA_MS: [260, 200],     // antes e depois da batida, em que o braço conta
    ATRASO_MS: 110,            // atraso normal da câmara, descontado no "NO TEMPO!"
    NO_TEMPO_MS: 200,
    PONTOS: { entrada: 15, musico: 3, combo: 2, comboMax: 10, noTempo: 10, cheia: 40 }, // musico = por cada um a tocar
    ESTRELAS: [0.4, 0.68, 0.9], // parte das entradas certas para 1, 2 e 3 estrelas
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // padroes = em que batidas do compasso há entradas; pares = parte com dois músicos; aviso = batidas que o
    // anel demora a fechar; dura = compassos que um músico toca até voltar a adormecer
    DIFICULDADES: {
      facil:   { bpm: 88,  compassos: 18, padroes: [[0, 2], [0], [0, 2]], pares: 0, aviso: 2.5, dura: 6 },
      media:   { bpm: 108, compassos: 24, padroes: [[0, 2], [0, 2], [0, 1, 2]], pares: 0.12, aviso: 2.4, dura: 4 },
      dificil: { bpm: 126, compassos: 30, padroes: [[0, 2], [0, 1, 2], [0, 2], [0, 2, 3]], pares: 0.2, aviso: 2.3, dura: 3 },
    },
  },

  // --- Mini jogo 8: Salada Maluca (salada.js, frutas.js, praia.js) ---
  SALADA: {
    CAMARA_POSICAO: [0, 1.62, 4], // de frente para o boneco (espelho)
    CAMARA_ALVO: [0, 1.5, 0],
    CAMARA_FOV: 46,
    VELOCIDADE_MIN: 1.6,       // m/s: a ponta da espada só corta se for mais depressa do que isto
    FOLGA: 0.09,               // m: margem à volta da fruta (mais = mais fácil)
    ATRASO_MS: 110,            // atraso normal da câmara, descontado no "na batida"
    NO_TEMPO_MS: 190,
    GIGANTE_BATIDAS: 6,        // quanto tempo a melancia gigante fica no ar
    PONTOS: { fruta: 20, combo: 2, comboMax: 10, noTempo: 10, golpe: 20, dourado: 40, gigante: 60, copo: 30, lixo: 40 }, // golpe: por cada fruta a mais do que duas no mesmo golpe; lixo: pontos perdidos
    ESTRELAS: [0.4, 0.68, 0.9], // parte da fruta cortada para 1, 2 e 3 estrelas
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // sobe = batidas que a fruta demora a chegar lá acima; lixo = parte dos compassos com uma coisa que não se
    // pode cortar; golpes = para abrir a melancia gigante; padroes: os nomes estão em salada.js
    DIFICULDADES: {
      facil:   { bpm: 92,  compassos: 16, sobe: 1.7, lixo: 0, golpes: 4, padroes: ['um', 'um', 'dois', 'fila'] },
      media:   { bpm: 108, compassos: 22, sobe: 1.8, lixo: 0.35, golpes: 5, padroes: ['um', 'dois', 'fila', 'fila', 'arco', 'dois'] },
      dificil: { bpm: 126, compassos: 28, sobe: 1.9, lixo: 0.55, golpes: 7, padroes: ['dois', 'fila', 'fila', 'arco', 'quatro', 'seguidas'] },
    },
  },

  // --- Mini jogo 9: Museu Maluco (museu.js, galeria.js) ---
  MUSEU: {
    CAMARA: [3.35, 5],         // [altura, distância atrás do boneco], em metros: vê-se o guarda por cima da cabeça
    CAMARA_ALVO: [1.05, -3.2],
    CAMARA_FOV: 50,
    GUARDA_Z: -6.2,            // o guarda anda sempre a esta distância do jogador
    VELOCIDADE: 5,             // m/s a correr com toda a força
    MEXER: [0.4, 2.4],         // tamanhos do corpo por segundo: abaixo do 1.º não anda, no 2.º vai à velocidade máxima
    RECUO: 4,                  // metros que se perdem quando o guarda nos apanha
    SPRINT: 12,                // nos últimos metros o guarda adormece: já não é preciso parar
    CORRER_MIN: 2,             // metros que é preciso correr numa ronda para a estátua dela valer pontos
    IMITAR_MS: 500,            // tempo na posição da estátua para valer o bónus
    PONTOS: { metro: 5, estatua: 60, combo: 10, comboMax: 8, imitar: 50, apanhado: 30, chegada: 200, ronda: 40 }, // ronda: por cada uma que sobrou
    ESTRELAS: [0.45, 0.75, 0.96], // parte do caminho feito para 1, 2 e 3 estrelas
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // anda, olha = quantas batidas dura cada parte (entre o 1.º e o 2.º valor; as 3 últimas de "anda" são a contagem);
    // reacao = ms para parar depois de o guarda se virar; tolera = quanto se pode mexer (1 = normal);
    // imita = parte das rondas com uma estátua para imitar
    DIFICULDADES: {
      facil:   { bpm: 96,  metros: 220, rondas: 11, anda: [11, 14], olha: [4, 5], reacao: 1000, tolera: 1.5, imita: 0.5 },
      media:   { bpm: 112, metros: 260, rondas: 12, anda: [9, 14],  olha: [4, 6], reacao: 750, tolera: 1.1, imita: 0.75 },
      dificil: { bpm: 126, metros: 280, rondas: 15, anda: [6, 13],  olha: [4, 8], reacao: 620, tolera: 0.95, imita: 0.9, dificeis: true },
    },
  },

  // --- Mini jogo 10: Salto à Lua (lua.js, subida.js) ---
  LUA: {
    CAMARA_FOV: 50,
    CAMARA_Z: 7,               // distância da câmara ao boneco (m)
    CAMARA_ALTO: 1.55,         // e quanto fica acima do trampolim
    // O que conta como salto: [velocidade (tamanhos do corpo por segundo), quanto tem de subir (tamanhos do corpo)]
    SALTAR: { maos: [1.9, 0.5], umaMao: [3, 0.85], corpo: [0.9, 0.13] },
    ATRASO_MS: 130,            // atraso normal da câmara e do próprio gesto
    JANELA: { perfeito: 0.28, cedo: 0.55, tarde: 0.75 }, // em batidas, antes e depois de tocar na rede
    ALTURAS: { bom: 3, perfeito: 4, truque: 1, super: 4, carga: 3 }, // metros que se sobem; o salto gigante = super + carga por cada lâmpada acesa
    TRUQUE_MS: 160,            // tempo na pose do amigo para o truque valer
    PONTOS: { bom: 13, perfeito: 24, combo: 3, comboMax: 8, estrela: 3, truque: 28, carga: 10, super: 32, chegada: 250, sobra: 18 }, // sobra: por cada salto que não foi preciso
    ESTRELAS: [0.42, 0.72, 0.97], // parte do caminho até à Lua para 1, 2 e 3 estrelas
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // saltos = quantos por grupo (entre dois grupos há um trampolim dourado); truques = parte dos saltos com pose; topo = metros até à Lua
    DIFICULDADES: {
      facil:   { bpm: 88,  grupos: 4, saltos: 7,  truques: 0.45, topo: 115 },
      media:   { bpm: 102, grupos: 4, saltos: 8,  truques: 0.7,  topo: 160 },
      dificil: { bpm: 118, grupos: 4, saltos: 10, truques: 0.9,  topo: 200, dificeis: true },
    },
  },

  // --- Mini jogo 11: Canoa Maluca (canoa.js, rio.js) ---
  CANOA: {
    CAMARA: [5.4, 3, 6.5],     // metros atrás da canoa, acima da água e até onde olha para a frente
    CAMARA_FOV: 62,
    INCLINAR: 0.7,             // diferença de altura entre as mãos (tamanhos do corpo) com o remo todo inclinado
    BALANCO: 0.6,              // quanto o remo tem de rodar para o outro lado para contar como remada (de 0 a 2)
    NO_AR: 0.15,               // quanto as duas mãos têm de estar acima dos ombros nas cascatas
    LEME: [0.28, 0.75],        // inclinação média com que a canoa começa a virar e com que vira tudo...
    LEME_MS: 480,              // ...e o tempo dessa média (a remar para os dois lados, dá zero)
    LADO: 4.2,                 // velocidade para o lado (m/s)
    CORRENTE: 3.2,             // velocidade de quem não rema (m/s)
    TRAVAO: 0.5,               // quanto a água trava (por segundo)
    REMADA: [1.1, 1.75],       // empurrão de cada remada: fora do ritmo e no ritmo (m/s)
    TURBO: 4.5,                // e o das correntes rápidas e das cascatas com os braços no ar
    LIMITE_S: 85,              // passado este tempo a corrente aperta, para a corrida acabar sempre
    PONTOS: { remada: 6, combo: 1, comboMax: 8, banana: 5, corrente: 15, cascata: 60, lugar: [500, 300, 150, 50] },
    FIM_ESPERA_MS: 4200,       // festa depois da meta
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // entre = metros entre obstáculos; desvio = quanto o caminho livre foge para os lados; janela = ms de erro no ritmo;
    // andamento = velocidade dos adversários (m/s) e a parte dela que cada um faz; coisas = quantas vezes sai cada uma no sorteio
    DIFICULDADES: {
      facil:   { bpm: 92,  metros: 580, cascatas: 2, entre: 27, desvio: 1.9, janela: 190, pedras: 1, andamento: 8.3, rivais: [0.95, 0.87, 0.78], coisas: { pedra: 4, tronco: 1, corrente: 2, remoinho: 1 } },
      media:   { bpm: 104, metros: 640, cascatas: 3, entre: 22, desvio: 2.4, janela: 150, pedras: 2, andamento: 9.5, rivais: [0.97, 0.9, 0.82], coisas: { pedra: 4, tronco: 2, jacare: 2, hipopotamo: 1, corrente: 2, remoinho: 1 } },
      dificil: { bpm: 116, metros: 780, cascatas: 3, entre: 18, desvio: 2.9, janela: 120, pedras: 3, andamento: 9.7, rivais: [1, 0.95, 0.88], coisas: { pedra: 3, tronco: 2, jacare: 3, hipopotamo: 2, corrente: 2, remoinho: 2 } },
    },
  },

  // --- Mini jogo 12: Limpa-Vidros Maluco (vidros.js, predio.js) ---
  VIDROS: {
    CAMARA_Z: 3.4,             // a câmara está dentro de casa, a estes metros do boneco...
    CAMARA_ALTO: 1.45,         // ...e a esta altura dos pés dele
    CAMARA_FOV: 46,
    ALCANCE: [1.3, 0.85],      // metros de vidro por cada "tamanho do corpo" que a mão se afasta do ombro (lado, altura)
    ESPONJA: 0.27,             // raio da esponja (m)
    FORCA: [0.9, 2.2],         // sujidade que sai por segundo: com a mão quase parada e por cada m/s a mais
    LIMPA: 0.9,                // parte limpa com que a janela fica pronta (o resto sai sozinho)
    BRILHO_MS: 620,            // o risco de luz a passar no vidro limpo...
    SOBE_MS: 950,              // ...e a subida para o andar seguinte
    FESTA_MS: 4200,            // festa no terraço
    GATO: { chance: 0.75, fica_ms: 2600 }, // em quantas janelas dá a pata, e por quanto tempo
    POMBO_BATIDAS: 4,          // batidas para enxotar o pombo antes que ele suje o vidro
    PONTOS: { parte: 8, janela: 60, rapidez: 80, combo: 8, terraco: 250, sobra: 10, gato: 20, pombo: 15 }, // parte: por cada décimo da janela; sobra: por cada segundo que sobrar
    ESTRELAS: [0.4, 0.7, 1],   // parte das janelas para 1, 2 e 3 estrelas
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // par = segundos por janela para ganhar o bónus de rapidez; ajuda = ao fim de quantos vem o balde de água;
    // pombos = andar a partir do qual aparecem; esponja = raio, se for diferente do normal
    DIFICULDADES: {
      facil:   { bpm: 96,  segundos: 80, janelas: 8,  par: 9,   ajuda: 13, pombos: 99, esponja: 0.3 },
      media:   { bpm: 108, segundos: 80, janelas: 10, par: 7.5, ajuda: 12, pombos: 2 },
      dificil: { bpm: 120, segundos: 82, janelas: 11, par: 6.5, ajuda: 12, pombos: 1, esponja: 0.25 },
    },
  },

  // --- Mini jogo 13: Mansão Maluca (mansao.js, casarao.js) ---
  MANSAO: {
    CAMARA: [0, 2.3, 4.6],     // posição dentro de cada sala, inclinação (rad) e abertura
    INCLINA: -0.105,
    FOV: 48,
    ALCANCE: [3.7, 1.9],       // metros que a luz anda ao fundo da sala por cada "tamanho do corpo" que a mão se afasta do ombro (lado, altura)
    SALAS: 5,
    PORTA_MS: 950,             // acender o candeeiro e abrir a porta...
    PASSA_MS: 1500,            // ...e correr até à sala seguinte
    MORCEGO_MS: 900,           // luz que um morcego aguenta sem acordar
    REI: { vidas: 3, ms: 16000, luz_ms: 1000 }, // ms: rende-se de qualquer maneira ao fim deste tempo
    FESTA_MS: 5200,
    PONTOS: { fantasma: 30, rapidez: 30, combo: 5, veloz: 15, gordo: 30, rei: 50, festa: 120 },
    ESTRELAS: [0.4, 0.7, 0.9], // parte dos fantasmas para 1, 2 e 3 estrelas
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
    // fantasmas = por sala; fica = batidas que cada um espera; intervalo = batidas entre eles; juntos = quantos ao mesmo tempo;
    // luz_ms = luz que é preciso para o apanhar; feixe = abertura da lanterna (rad); morcegos = sala a partir da qual há um
    DIFICULDADES: {
      facil:   { bpm: 92,  fantasmas: 5, fica: 6.5, intervalo: 4.5, juntos: 1, luz_ms: 520, feixe: 0.19,  morcegos: 9 },
      media:   { bpm: 104, fantasmas: 6, fica: 5,   intervalo: 3.3, juntos: 2, luz_ms: 700, feixe: 0.16,  morcegos: 2 },
      dificil: { bpm: 118, fantasmas: 7, fica: 4.4, intervalo: 2.6, juntos: 2, luz_ms: 760, feixe: 0.14,  morcegos: 1 },
    },
  },

  // --- Espelho mágico: realidade aumentada (componentes/espelho.js) ---
  ESPELHO: {
    CONFIANCA: 0.3,            // confiança mínima da cara e das mãos
    SUAVIZAR_MS: 55,           // mais = treme menos, mas segue a cabeça com atraso
    CORTAR_EM_BAIXO: 0.75,     // 0 = corta por igual em cima e em baixo; 1 = só em baixo
    RASTO: 60,                 // quantos símbolos das mãos ao mesmo tempo
    RASTO_POR_OMBROS: 5,       // quantos por cada largura de ombros que a mão anda
    RASTO_MS: 1100,
  },

  // --- Jogo a dois: Bombeiros Malucos (bombeiros.js, quartel.js) ---
  BOMBEIROS: {
    CAMARA: [0, 3.05, 8.3],
    CAMARA_ALVO: [0, 2.12, 0],
    CAMARA_FOV: 40,
    MEIA_LARGURA: 5.1,         // metros que se têm de ver para cada lado do meio
    LADO: 1.42,                // de cada bombeiro ao meio (m)
    // Mãos: altura acima do ombro em "tamanhos do corpo". CURSO = quanto a mão tem de andar, no mínimo e no máximo
    CURSO: [0.45, 1.3],
    SUBIR: 0.62,               // parte do curso a partir da qual os braços estão levantados…
    ARMAR: 0.36,               // …e abaixo da qual já baixaram: só então contam outra vez
    ATRASO_MS: 110,            // atraso normal da câmara
    SINTONIA_MS: 700,          // diferença entre os dois que vale 0% de sintonia (0 ms = 100%)
    QUEDA_MS: 1050,            // da janela até à rede
    SALVAR_MS: 1150,           // da rede até ao carro
    ANEL_BATIDAS: 2,
    PONTOS: { salto: 20, juntos: 20, combo: 3, comboMax: 10, salvo: 50 },
    ESTRELAS: [0.35, 0.62, 0.85], // parte das quedas em que os dois levantaram a rede
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 1500,
    PAUSA_LONGA_MS: 12000,
    CONTAGEM_RETOMAR_MS: 3000,
    // passo = batidas entre duas quedas; filas = bichos ao mesmo tempo; precisa = saltos bons para salvar cada um;
    // janela = ms antes e depois da queda em que os braços contam; juntos = ms de diferença para o JUNTOS!
    DIFICULDADES: {
      facil:   { bpm: 88,  passo: 4, quedas: 26, filas: 1, precisa: 3, janela: [620, 480], juntos: 300 },
      media:   { bpm: 104, passo: 4, quedas: 32, filas: 1, precisa: 3, janela: [480, 380], juntos: 230 },
      dificil: { bpm: 126, passo: 3, quedas: 50, filas: 2, precisa: 4, janela: [380, 300], juntos: 180 },
    },
  },

  // --- Sessão guiada: aquecimento, jogos e alongamentos (circuito.js, aula.js, jardim.js) ---
  SESSAO: {
    // De onde saem os jogos (no modo simples, os quatro dele). A Rua Maluca fica de fora: pode durar muito mais do que os outros
    ESCOLHA: ['muro', 'chuva', 'voo', 'baliza', 'maestro', 'salada', 'museu', 'lua', 'canoa', 'vidros', 'mansao'],
    // No fim pergunta-se COMO TE SENTES? (1 bem, 2 cansado, 3 muito cansado) e a sessão seguinte adapta-se à resposta:
    // jogos entre o aquecimento e os alongamentos, repetições de cada exercício e descanso entre duas partes
    ESFORCO: {
      1: { jogos: 3, vezes: 1.2, descanso_ms: 12000 },
      2: { jogos: 3, vezes: 1, descanso_ms: 15000 },
      3: { jogos: 2, vezes: 0.7, descanso_ms: 25000 },
    },
    ESFORCO_DIAS: 21,          // uma resposta mais antiga do que isto já não conta
    PERGUNTA_MS: 25000,        // sem resposta, segue para o resultado
  },
  AULA: {
    CAMARA: [0, 1.62, 5.05],   // de frente, como num espelho: quem ensina à esquerda, o jogador à direita
    CAMARA_ALVO: [0, 1.3, 0],
    CAMARA_FOV: 40,
    LADO: 1.02,                // metros de cada um ao meio
    BOAS_VINDAS_MS: 2800,      // depois da contagem: a voz diz ao que se vem
    EXPLICAR_MS: 3400,         // o nome do exercício e a voz, antes de se pedir para acompanhar
    FEITO_MS: 2000,            // entre dois exercícios
    FOLGA: 1.8,                // tempo que há para cada exercício, em vezes o que ele demora ao ritmo da música
    AJUDA_MS: 9000,            // sem fazer nenhum: a voz explica outra vez
    SEGURAR_MS: 9000,          // tempo em cada alongamento
    INCLINAR: 7,               // graus: inclinação dos ombros que conta como inclinar o tronco
    PONTOS: { vez: 10, segundo: 10 },
    ESTRELAS: [0.25, 0.55, 0.85], // parte dos movimentos feitos
    BATIDAS_CONTAGEM: 4,
    SEM_JOGADOR_MS: 2500,      // aqui não há pressa: baixar-se ou virar-se um bocadinho não pára a aula
    PAUSA_LONGA_MS: 12000,
    CONTAGEM_RETOMAR_MS: 3000,
    BPM: { aquecer: 88, alongar: 60 },
    // Pela ordem em que se fazem (os movimentos estão em aula.js). vezes = quantas; batidas = de música, por cada uma
    EXERCICIOS: {
      aquecer: {
        pe: [['marchar', 24, 1.5], ['abrir', 8, 4], ['alternar', 10, 3], ['inclinar', 8, 4], ['subir', 6, 4]],
        sentado: [['abrir', 8, 4], ['alternar', 12, 3], ['inclinar', 8, 4], ['subir', 8, 4]],
      },
      alongar: {
        pe: [['esticarEsq'], ['esticarDir'], ['peito'], ['abraco'], ['respirar', 3, 8]],
        sentado: [['esticarEsq'], ['esticarDir'], ['peito'], ['abraco'], ['respirar', 3, 8]],
      },
    },
  },

  // --- Mini jogo 4: Segue o Ritmo (o jogo da v1, agora em 3D; ritmo.js) ---
  // Regras e tempos iguais aos da v1: memorizar a sequência e repeti-la pela mesma ordem.
  RITMO: {
    NIVEIS: 5,                 // o nível n tem n + 1 movimentos
    MIN_MOVIMENTOS: 3,         // quantos é preciso escolher para poder jogar
    MEMORIZAR: 0.8,            // tempo para memorizar = n.º de movimentos × tempo da dificuldade × isto
    SEGURAR_MS: 333,           // manter a pose este tempo para contar (v1: 20 frames a 60 por segundo)
    INTERVALO_MS: 2000,        // entre dois níveis
    AJUDA_MS: 12000,           // sem limite (na fácil): ao fim deste tempo no mesmo movimento, a carta volta a mostrar-se…
    PASSAR_MS: 30000,          // …e ao fim deste passa-se ao seguinte, para ninguém ficar preso
    PONTOS: { max: 100, min: 10, porSegundo: 5 }, // cada movimento: 100, menos 5 por segundo, nunca menos de 10
    ESTRELAS: [0.3, 0.55, 0.78], // parte dos pontos possíveis para 1, 2 e 3 estrelas
    // tempo = ms por movimento ao memorizar; limite = ms para fazer cada um (0 = sem limite)
    DIFICULDADES: {
      facil:   { nome: 'FÁCIL',   tempo: 4000, limite: 0 },
      media:   { nome: 'MÉDIA',   tempo: 2500, limite: 20000 },
      dificil: { nome: 'DIFÍCIL', tempo: 1500, limite: 10000 },
    },
    // Pela ordem do ecrã de escolha. id = regra em poses.js; pernas = o que elas fazem (é o botão do telemóvel)
    MOVIMENTOS: [
      { id: '2maosnoar',            nome: 'Mãos no ar',      img: 'assets/poses/2maosnoar.png', cor: '#ffd23f' },
      { id: 'maoDireita',           nome: 'Braço direito',   img: 'assets/poses/maoDireita.png', cor: '#4cc9f0' },
      { id: 'maoEsquerda',          nome: 'Braço esquerdo',  img: 'assets/poses/maoEsquerda.png', cor: '#ff8fc8' },
      { id: 'pernaEsquerda',        nome: 'Perna esquerda',  img: 'assets/poses/pernaEsquerda.png', cor: '#ff9f45', pernas: 'joelho' },
      { id: 'posicaoT',             nome: 'Avião',           img: 'assets/poses/posicaoT.png', cor: '#7ae582' },
      { id: 'MaoEsquerdaLevantada', nome: 'Esquerda no ar',  img: 'assets/poses/MaoEsquerdaLevantada.png', cor: '#ff8a8e' },
      { id: 'MaoDireitaLevantada',  nome: 'Direita no ar',   img: 'assets/poses/MaoDireitaLevantada.png', cor: '#b48cff' },
      { id: 'Estrela',              nome: 'Estrela',         img: 'assets/poses/estrela.png', cor: '#5fe0d0', pernas: 'afastadas' },
    ],
    SENTADO: ['2maosnoar', 'maoDireita', 'maoEsquerda', 'MaoEsquerdaLevantada', 'MaoDireitaLevantada'], // botão da cadeira de rodas
    // A câmara abre o que for preciso para caber tudo: topo do letreiro, lados do ecrã gigante e chão em z = 0
    CAMARA: { posicao: [0, 2.25, 5], topo: { y: 5.12, z: -3.2 }, lado: { x: 5.35, z: -3.4 }, chao: -0.02 },
    SEM_JOGADOR_MS: 900,
    PAUSA_LONGA_MS: 8000,
    CONTAGEM_RETOMAR_MS: 3000,
  },

  // --- Modelos 3D glTF (modelos.js). Kenney, licença MIT: assets/modelos/LICENCA.txt ---
  MODELOS: {
    floresta: 'assets/modelos/corrida/decoration-forest.glb',
    tendas: 'assets/modelos/corrida/decoration-tents.glb',
    tijolo: 'assets/modelos/plataformas/brick-particle.glb',
    moeda: 'assets/modelos/plataformas/coin.glb',
    bandeira: 'assets/modelos/plataformas/flag.glb',
  },
};
