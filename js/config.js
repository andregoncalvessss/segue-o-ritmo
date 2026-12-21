/*
 * config.js — Constantes do jogo, num só sítio, para afinar sem mexer na lógica.
 * Todos os tempos estão em MILISSEGUNDOS (a v1 contava frames, o que dependia
 * da velocidade do computador).
 */
window.SOR = window.SOR || {}; // "SOR" = Segue O Ritmo: espaço de nomes global do jogo

SOR.config = {
  // --- Câmara ---
  CAMARA: { largura: 640, altura: 480 },

  // --- Deteção de poses (valores herdados da v1) ---
  CONFIANCA_MIN: 0.1,          // confiança mínima de um keypoint para ser usado
  MARGEM_BRACO: 0.35,          // fração do tronco: pulso acima/abaixo do ombro
  MARGEM_JOELHO: 0.15,         // fração do tronco: um joelho mais alto que o outro
  FATOR_PERNAS_AFASTADAS: 1.3, // joelhos mais afastados que as ancas × fator
  AFASTAMENTO_BRACO_LADO: 0.6, // fração do tronco: pulso afastado do ombro = "braço para o lado"
  TEMPO_ESCOLHA_GESTO_MS: 1500, // manter o braço esquerdo de lado para escolher "sem comando"
  DISTANCIA_PERDA_RASTREIO: 200, // px: acima disto assume-se outra pessoa (v1)

  // --- Gestos (máquina de estados em gestos.js) ---
  TEMPO_CONFIRMAR_POSE_MS: 120, // quanto tempo a pose tem de se manter para contar
  TEMPO_NEUTRO_MS: 100,         // quanto tempo em posição neutra para "rearmar"

  // --- Boneco 3D ---
  SUAVIZACAO_AVATAR_MS: 70,     // constante de tempo do filtro (menor = mais reativo)

  // --- Menus controlados pelas mãos (menu.js) ---
  MENU: {
    TEMPO_HOVER_MS: 2000,       // mão em cima de um botão durante este tempo = clique
    CONFIANCA_PULSO: 0.3,       // abaixo disto o cursor da mão desaparece
    SUAVIZACAO_CURSOR_MS: 80,   // filtro do cursor (menor = mais reativo, mais tremido)
    // A zona da imagem da câmara onde as mãos costumam estar é "esticada" para o ecrã
    // inteiro, para não ser preciso esticar muito os braços para chegar aos cantos.
    // O centro está acima do meio: com os braços em baixo (em repouso) os cursores
    // ficam no fundo do ecrã, longe dos botões; é preciso levantar a mão para escolher.
    ZOOM: 1.7,
    CENTRO: { x: 0.5, y: 0.36 }, // centro dessa zona (frações da imagem)
  },

  // --- Comando no telemóvel (comando.html + comando-ligacao.js) ---
  COMANDO: {
    // Endereço público do comando. O telemóvel não chega ao "localhost" do PC, e o
    // giroscópio só funciona em HTTPS: por isso o QR aponta sempre para o GitHub Pages.
    // (Ligação feita pelo PeerJS: o PC pode estar em localhost na mesma.)
    URL_PUBLICO: 'https://andregoncalvessss.github.io/segue-o-ritmo/comando.html',
    ENVIOS_POR_SEG: 20,         // estado do joystick/botões enviado 20× por segundo
    ZONA_MORTA: 0.12,           // abaixo disto (0..1) o joystick conta como parado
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
    VIRAGEM: 7,              // rad/s: rapidez com que o carro roda para a direção pedida
    RAIO_ZONA: 1.9,          // m: distância ao centro da paragem para "estar" na zona
    TEMPO_PARADO_MS: 2500,   // gestos: ficar parado na zona este tempo = entrar
    LIMITES: { x: [-36, 41], z: [-16, 16] }, // onde o carro pode andar
    PLANTAS: 120,            // árvores e arbustos (com colisão) na área de jogo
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
      VIDA_EXTRA: true,          // ao subir de nível recupera uma vida (se tiver perdido alguma)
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
  // --- Som (audio.js) ---
  SOM: {
    VOLUME_GERAL: 0.9,
    VOLUME_EFEITOS: 0.8,
    VOLUME_MUSICA_MENU: 0.32,  // a música do mapa fica por baixo dos efeitos
    VOLUME_RITMO: 0.75,        // batida do Muro Maluco (é ela que marca o tempo)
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
        comboio:  { src: 'assets/sons/3d/comboio.wav', loop: true, volume: 1.5, distanceModel: 'inverse', refDistance: 15, rolloffFactor: 1 },
        // Mapa: a câmara vai ~24 m acima e atrás do carro; só a paragem mais perto se ouve bem
        transito: { src: 'assets/sons/3d/transito.wav', loop: true, volume: 0.55, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        batida:   { src: 'assets/sons/3d/batida.wav', loop: true, volume: 0.55, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        chuva:    { src: 'assets/sons/3d/chuva.wav', loop: true, volume: 0.6, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        motor:    { src: 'assets/sons/3d/motor.wav', loop: true, volume: 0.45, distanceModel: 'exponential', refDistance: 24, rolloffFactor: 6 },
        // Chuva de Coisas: a câmara está a ~3.5 m; o som sai do lado onde a coisa cai
        plim:     { src: 'assets/sons/3d/plim.wav', volume: 0.7, refDistance: 4, rolloffFactor: 1, poolSize: 3 },
        bomba:    { src: 'assets/sons/3d/bomba.wav', volume: 0.9, refDistance: 4, rolloffFactor: 1, poolSize: 2 },
      },
      MAPA: { rua: 'transito', muro: 'batida', chuva: 'chuva', garagem: 'motor' }, // som de cada paragem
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

  // --- Progresso: exercício de hoje e da semana, no mapa (progresso.js) ---
  PROGRESSO: {
    // Minutos de jogo com o corpo por dia. (A OMS recomenda aos maiores de 65 anos 150 a 300 min
    // de atividade moderada por semana: 10 min por dia de jogo é uma parte disso, não o total.)
    OBJETIVO_MIN: 10,
  },

  // --- Preparação antes de cada jogo com o corpo (calibracao.js) ---
  CALIBRACAO: {
    CONFIANCA: 0.3,            // confiança mínima de um ponto do corpo nesta verificação (mais exigente que CONFIANCA_MIN)
    PRONTO_MS: 1500,           // tudo certo durante este tempo → o jogo começa sozinho
    CENTRO_MAX: 0.17,          // desvio máximo do meio dos ombros ao centro da imagem (fração da largura)
    OMBROS_MAX: 0.42,          // ombros mais largos do que isto (fração da imagem) = demasiado perto
    OMBROS_MIN: 0.07,          // mais estreitos do que isto = demasiado longe (deteção pouco fiável)
    ESPACO_BRACOS: 0.85,       // espaço acima dos ombros para os braços no ar, em "troncos" (ombros → ancas)
    FALAR_DEPOIS_MS: 1200,     // um problema só é dito em voz alta depois de durar isto
    REPETIR_MS: 8000,          // se o problema continuar, a frase repete-se
  },

  // --- Mini jogo 2: Muro Maluco (paredes de poses, muro.js) ---
  // As paredes chegam ao boneco NA BATIDA da música: o tempo conta-se em batidas.
  MURO: {
    DISTANCIA: 30,             // m: onde as paredes aparecem
    CONFIRMAR_MS: 300,         // manter a pose este tempo para a parede contar
    TOLERANCIA_MS: 200,        // a pose ainda conta se for confirmada até X ms depois da chegada
    PERFEITO_MS: 280,          // estar na pose a menos de X ms da chegada = PERFEITO
    PONTOS: { perfeito: 100, boa: 60, combo: 10 }, // combo: bónus por cada parede seguida
    PAREDE: { largura: 4.4, altura: 2.8, espessura: 0.22 },
    MARGEM_SILHUETA: 0.13,     // m de folga à volta do boneco no buraco (mais = mais fácil)
    BATIDAS_CONTAGEM: 4,       // 1.º compasso da música = contagem 3, 2, 1, VAI
    CAMARA_POSICAO: [0, 2.6, 4.6], // atrás e acima do boneco
    CAMARA_ALVO: [0, 1.2, -8],
    CAMARA_FOV: 55,
    NEVOEIRO: { perto: 20, longe: 50 },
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
    ALTURA_NUVEM: 3.4,         // m: de onde caem as coisas
    PLANO_Z: 0.15,             // as coisas caem neste plano, à frente do boneco
    ALCANCE_X: 0.85,           // m: até onde chegam os braços do boneco para os lados
    ALTURA_MIN: 0.98,          // m: só se apanha acima disto
    ALTURA_MIN_MAO: 1.1,       // m: a mão tem de estar levantada (em repouso fica abaixo de 1 m)
    RAIO_APANHAR: 0.26,        // m: distância mão–coisa para apanhar (mais = mais fácil)
    PONTOS: { coisa: 10, combo: 2, bomba: 15 }, // bomba: pontos perdidos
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

  // --- Modelos 3D glTF (modelos.js). Kenney, licença MIT: assets/modelos/LICENCA.txt ---
  MODELOS: {
    floresta: 'assets/modelos/corrida/decoration-forest.glb',
    tendas: 'assets/modelos/corrida/decoration-tents.glb',
    nuvem: 'assets/modelos/plataformas/cloud.glb',
    tijolo: 'assets/modelos/plataformas/brick-particle.glb',
    moeda: 'assets/modelos/plataformas/coin.glb',
    bandeira: 'assets/modelos/plataformas/flag.glb',
  },
};
