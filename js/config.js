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
  },

  // --- Mundo do menu: mapa com o carro (mundo.js) ---
  MUNDO: {
    VEL_MAX: 7,              // m/s com o joystick todo empurrado
    VEL_GESTOS: 4.5,         // m/s com um braço esticado para o lado
    ACELERACAO: 10,          // m/s² (a arrancar e a travar)
    VIRAGEM: 7,              // rad/s: rapidez com que o carro roda para a direção pedida
    RAIO_ZONA: 1.9,          // m: distância ao centro da paragem para "estar" na zona
    TEMPO_PARADO_MS: 2500,   // gestos: ficar parado na zona este tempo = entrar
    LIMITES: { x: [-31, 36], z: [-9.5, 9.5] }, // onde o carro pode andar
    CAMARA_DESLOCAMENTO: [0, 17, 14],  // câmara alta e atrás: vê-se o carro e as paragens à volta
    CAMARA_FOV: 50,
    NEVOEIRO: { perto: 30, longe: 75 },
  },

  // --- Mini jogo 1: Rua Maluca (estrada) ---
  ESTRADA: {
    TAM_FAIXA: 1.4,            // profundidade de cada faixa (m)
    LARGURA_COLUNA: 1.3,       // distância entre as 3 colunas (m)
    LARGURA_MUNDO: 120,        // largura visível das faixas (m): cobre ecrãs largos
    LARGURA_CARROS: 64,        // zona onde os carros andam (m); fora dela o nevoeiro esconde a entrada/saída
    ZONA_ARVORES: [4.5, 30],   // distância ao centro onde se põem árvores (m)
    ARVORES_POR_FAIXA: 5,
    ALCANCE_DETALHES: 32,      // até onde (± m) se põem postes e travessas: mais longe, o nevoeiro esconde
    DISTANCIA_POSTES: 6,       // distância entre postes de luz (m)
    FAIXAS_FRENTE: 16,         // faixas geradas à frente do jogador
    FAIXAS_ATRAS: 4,           // faixas mantidas atrás (as outras são apagadas)
    VIDAS: 3,
    INVULNERAVEL_MS: 1500,     // depois de um choque, não volta a ser atingido logo
    DURACAO_PASSO_MS: 160,     // animação de avançar uma faixa
    CONTAGEM_MS: 3000,         // 3, 2, 1 antes de começar
    // Câmara alta e na diagonal (vista de cima, típica do género "atravessar a estrada")
    CAMARA_DESLOCAMENTO: [3.0, 12.5, 8.0], // posição em relação ao ponto que a câmara segue (m)
    CAMARA_FOCO_FRENTE: 3.2,   // a câmara olha um pouco à frente do boneco (m)
    CAMARA_FOV: 45,            // campo de visão vertical (graus) só neste jogo
    NEVOEIRO: { perto: 26, longe: 58 }, // a câmara está mais longe: nevoeiro mais afastado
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
    DIFICULDADES: {
      facil:   { velMin: 1.2, velMax: 4.0, intervaloMin: 2.8, intervaloMax: 4.4, maxEstradasSeguidas: 2 },
      media:   { velMin: 1.6, velMax: 6.0, intervaloMin: 2.1, intervaloMax: 3.5, maxEstradasSeguidas: 3 },
      dificil: { velMin: 2.2, velMax: 8.0, intervaloMin: 1.6, intervaloMax: 2.7, maxEstradasSeguidas: 4 },
    },
  },
};
