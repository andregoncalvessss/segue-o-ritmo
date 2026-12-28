# Segue o Ritmo 2

Trabalho de Interação e Experiência do Utilizador (Mestrado em Engenharia Informática).
É uma aplicação **A-Frame** controlada pelo corpo através da webcam: o **MoveNet** do **ml5.js** deteta a pose, sem p5.js.
É a v2 de [segueoritmo](https://github.com/andregoncalvessss/segueoritmo), feito em p5.js.

**Jogar: https://andregoncalvessss.github.io/segue-o-ritmo/** (no Chrome, com câmara; também se joga com o telemóvel a servir de comando)

![Doze ecrãs do jogo: a sessão guiada, o jogo a dois, oito dos mini jogos, o mapa e a lista de jogos](assets/capa.jpg)

Foi pensado para **pessoas mais velhas fazerem exercício a brincar**: 13 mini jogos que se jogam de pé ou sentado, só com movimentos do corpo, com instruções faladas e letras grandes, e que se adaptam a até onde cada pessoa levanta os braços.

| Para experimentar | Onde |
|---|---|
| Os 13 mini jogos, num mapa por onde se anda de carro | COMEÇAR |
| Só o essencial, com quatro jogos e letras maiores | MODO SIMPLES |
| **Sessão guiada** de cerca de 10 minutos: aquecer, três jogos e alongar | Todos os jogos → SESSÃO |
| **Com óculos VR**: os jogos por dentro, com comandos, com as mãos ou com óculos de cartão e a câmara do computador | Todos os jogos → MAIS PARA FAZER → ÓCULOS VR, ou [?oculos](https://andregoncalvessss.github.io/segue-o-ritmo/?oculos) no browser dos óculos |
| **Passeio de balão**: respirar fundo num **vídeo 360º** de Viana do Castelo em desenho | Todos os jogos → MAIS PARA FAZER → BALÃO |
| **Jogo a dois**, na mesma câmara: Bombeiros Malucos | Todos os jogos → MAIS PARA FAZER → A DOIS |
| **Plateia** (à distância, até 30 pessoas): a família vê o boneco em 3D no telemóvel, **em cima da mesa da sala** (realidade aumentada) ou com óculos VR, e manda palmas | Todos os jogos → MAIS PARA FAZER → PLATEIA |
| A plateia **sem ninguém a jogar**, para experimentar a realidade aumentada (Android) | [plateia.html?ensaio](https://andregoncalvessss.github.io/segue-o-ritmo/plateia.html?ensaio) |
| **Espelho mágico** (realidade aumentada): coroas, capas e asas em 3D por cima da imagem da câmara | Todos os jogos → MAIS PARA FAZER → ESPELHO |
| Folha de evolução, com dados inventados para exemplo | [evolucao.html?exemplo](https://andregoncalvessss.github.io/segue-o-ritmo/evolucao.html?exemplo) |
| Verificar se o computador está pronto (câmara, luz, velocidade, voz, internet) | [verificar.html](https://andregoncalvessss.github.io/segue-o-ritmo/verificar.html) |
| **Demonstração**: o jogo a jogar-se sozinho | [?demo](https://andregoncalvessss.github.io/segue-o-ritmo/?demo) |
| Sem câmara, com o teclado | [?simular](https://andregoncalvessss.github.io/segue-o-ritmo/?simular) |

**Prazo de entrega: 12 de janeiro de 2027.**

---

## Como correr

```bash
cd segue-o-ritmo && python3 servidor.py
```

Abrir no **Chrome** um destes endereços. A câmara só funciona em `localhost` ou em HTTPS; abrir com duplo clique não funciona.

| Endereço | O que abre |
|---|---|
| `http://localhost:8000` | Menu principal, com a câmara (os botões usam-se com a mão ou o rato) |
| `?simular` | **Sem câmara**: as teclas 0–9 escolhem a pose (3 = mãos no ar, 4 = avião, 5 = estrela, 8 e 9 = braço esquerdo ou direito para o lado), Q = avião com o joelho esquerdo levantado, A marcha, ← → mudam de coluna |
| `?dificuldade=facil` / `dificil` | Valor inicial da dificuldade (também se escolhe no menu) |
| `?sentado` | Começa no modo sentado (também se escolhe no menu) |
| `?demo` | **Demonstração**: um jogador artificial passa pelos jogos, sem câmara e sem guardar nada. `?demo=muro,voo&segundos=8` escolhe os jogos e o tempo de cada um |
| `?demo&manequim` | A demonstração, mas com o **modelo verdadeiro**: o corpo é desenhado em frente de uma câmara a fingir e é o MoveNet que tem de o ver |
| `?oculos` | A página que se abre **dentro dos óculos** de realidade virtual (sem câmara nem menus à volta) |
| `?simples` | O Enter e as duas mãos no ar começam logo no **modo simples** (quatro jogos e letras maiores) |
| `?janela` | O botão COMEÇAR não põe a página em ecrã inteiro (útil a desenvolver) |

Teclas de desenvolvimento:
- **D** — painel de debug
- **S** — alternar entre de pé e sentado
- **R** — recomeçar depois do fim do jogo
- **P** ou **Esc** — pausar / continuar (útil para quem acompanha o jogador)
- **M** — ligar / desligar o som
- **V** — ligar / desligar a voz (instruções faladas)
- **O** — ligar / desligar os comandos de voz (microfone)
- **L** — no mapa, abre a lista de todos os jogos
- **C** — passar para outra câmara, se houver mais do que uma ligada
- **F** — ecrã inteiro (também há um botão no canto superior direito)
- **Enter** — no ecrã inicial, começa; no ecrã PREPARA-TE, salta a preparação
- **Shift+Backspace**, duas vezes seguidas — no ecrã do ranking, apaga os nomes; na loja, apaga as moedas e as compras (para recomeçar do zero entre sessões de teste)
- **Shift+L** — descarrega o registo da sessão (CSV)

O `servidor.py` é o `http.server` do Python, mas sem cache: cada alteração aparece logo ao recarregar.

---

## O que está feito

### Passo 1: base (câmara, poses, boneco)
- Câmara ligada com `getUserMedia` e MoveNet através do ml5 1.5.1, **sem p5**.
  - Atenção: é obrigatório definir `video.width`/`height`, senão os keypoints saem todos a 0.
- `poses.js`: as regras de `verificarPose` da v1, mais as poses novas (joelhos e braços).
- **Ver bem de longe** (`js/detetor-pose.js`). O MoveNet reduz a imagem a 256 px: a 3 m da câmara os joelhos quase se perdiam e os lados do corpo apareciam trocados. Três ajudas:
  - o modelo só recebe o quadrado da imagem onde está o jogador, que assim fica maior;
  - se um braço ou uma perna se vir mal, há um **segundo olhar**, à imagem toda, e fica o melhor de cada um (num computador lento não se faz);
  - o jogador está sempre de frente: se o modelo achar que o vê de costas, os lados voltam ao sítio.
- **Mais gente na imagem:** joga quem está à frente e ao centro, e o jogo segue sempre essa pessoa, sem passar a imitar quem está atrás a ver. Se ela sair a meio, o jogo fica em pausa à espera dela. Nos menus, basta outra pessoa pôr-se à frente para passar a jogar. Afina-se em `JOGADOR` (`config.js`).
- **Joelho levantado:** conta a diferença de altura entre os joelhos mais metade da diferença entre os pés, porque um joelho virado para a câmara vê-se mal. A perna só volta a contar como pousada quando desce bem e os joelhos e os pés se veem outra vez como no chão (`verPernas()` em `poses.js`): assim, segurar o joelho em cima não conta dois passos e a marcha rápida não os perde.
- **Se a câmara falhar**, o jogo diz o que se passa (bloqueada, ocupada por outra aplicação, desligada) e volta a tentar sozinho, sem recarregar a página. A meio de um jogo, faz pausa e retoma quando ela voltar.
- `gestos.js`: um gesto só conta se a pose se mantiver **120 ms**. Depois disso, o jogador tem de voltar à posição neutra durante 100 ms antes de o gesto voltar a contar. Tudo medido em milissegundos. Uma ou duas imagens falhadas a meio não cancelam o gesto.
- `avatar-pose.js`: boneco 3D estilo brinquedo que imita o jogador. Os ossos têm comprimento fixo e a profundidade é estimada pelo encurtamento na imagem, em relação ao tamanho dos braços e das pernas de quem joga (que se vai aprendendo). O pé mais baixo fica sempre no chão: quem dobra as pernas desce.
- Simulador de poses (`?simular`) para trabalhar sem câmara.

### Passo 2: mini jogo "Rua Maluca" (atravessar a estrada)
- **Controlos:**
  - Levantar um joelho avança uma faixa. No modo sentado, levantar um braço.
  - Passo para o lado (ou inclinar o tronco) escolhe uma de 3 colunas. Tem calibração do centro e histerese.
- **Faixas:**
  - **Estradas** com carros, camiões e motas. Cada veículo tem a sua velocidade e trava atrás do da frente. Há 28 modelos (`js/jogos/veiculos.js`), muitos só de um tema: carrinhas de flores e autocarros escolares na Primavera, tratores com abóboras no Outono, limpa-neves e motas de neve no Inverno, *buggies* e carrinhas de gelados no Verão, queques e bolos com rodas na Terra dos Doces. Mudar de modelo não muda as regras: o tamanho e a velocidade são os do tipo.
  - **Ciclovias**, com símbolo de bicicleta no chão, onde só andam bicicletas.
  - **Linhas de comboio**: o sinal pisca 1,6 s antes e o comboio passa a 30 m/s.
  - **Rios**: só se pisa nos nenúfares, e há sempre um caminho possível.
- **Regras:**
  - 3 vidas, sem limite de tempo.
  - Cair à água devolve o boneco à última margem segura.
  - Se o jogador sair da câmara, o jogo pausa sozinho.
  - Antes de começar há uma contagem 3-2-1.
  - **Pontos:** 10 por faixa, 20 por moeda e 50 por nível passado, multiplicados pela dificuldade.
- **Visual:**
  - Câmara alta e na diagonal.
  - Céu 360º (Poly Haven, CC0).
  - Luzes nos veículos, postes de luz e árvores.
  - **Relevo:** a relva fica acima da estrada, dos carris e da água (`ALTURAS` em `config.js`), com lancil ou margem na fronteira; o boneco desce e sobe com o chão.
  - **Sombras projetadas** pelo sol da cena, só neste jogo e sem mudar as luzes (`SOMBRAS_REAIS`). No telemóvel ficam as sombras simples, mais leves.
  - **Desempenho** (`js/jogos/fundir.js`): tudo o que está parado numa faixa é fundido numa só malha, com a cor nos vértices, e cada faixa apagada liberta a sua memória gráfica. Os shaders são preparados antes da partida, para o jogo não parar quando aparece o primeiro rio ou comboio. O mapa usa a mesma fusão, em blocos de 14 m.
  - A deteção do corpo corre num Web Worker (`js/detetor-trabalhador.js`), fora da página, e só analisa imagens novas da câmara: o jogo não pára enquanto o modelo trabalha. Se o browser não suportar, corre na página.
  - Se a página ficar presa um instante (computador lento), esse tempo não conta como "não te vejo": antes, o jogo fazia uma pausa sem razão. Um erro num componente também já não pára a cena toda (`js/utils.js`).
  - `js/desempenho.js` mantém 60 desenhos por segundo certos em ecrãs de 120 Hz (sobra placa gráfica para a deteção) e baixa um degrau a resolução da cena 3D se o computador não acompanhar. Também desce nos ecrãs normais (até 0,7), que são os dos portáteis mais antigos.
- **Níveis cada vez mais difíceis** (tabela `ESTRADA.NIVEIS.PROGRESSAO` no `config.js`): a cada nível há menos nenúfares (de 2 até 1–2), nenúfares que **afundam** de vez em quando (com um anel vermelho a avisar e a tremer antes), mais faixas de rio (até 4) e de estrada seguidas, mais trânsito, comboios mais frequentes e com menos aviso, e menos relva para descansar. O nenúfar do caminho garantido nunca afunda. As faixas depois de cada meta já vêm com a dificuldade do nível seguinte.
- **Visual**: água dos rios a correr (riscas que andam com a corrente) e espuma nas margens, árvores e arbustos variados (os mesmos do mapa), tufos de relva e flores, e partículas: poeira a cada salto, salpicos ao cair à água, estrelas num choque e confettis ao subir de nível.
- **Um tema por nível** (`js/jogos/estrada-temas.js`), que muda na meta: 🌸 Primavera → 🍂 Outono → ❄️ Inverno (neve, rio gelado com blocos de gelo, pinheiros com neve e bonecos de neve) → 🔥 Verão escaldante (areia, rio de **lava** com pedras, catos e palmeiras) → 🍭 Terra dos Doces (rio de chocolate com bolachas, chupa-chupas e algodão-doce). Cada tema tem as suas partículas no ar (pétalas, folhas, neve, brasas, granulado), a sua cor de nevoeiro, a sua estrada (alcatrão gelado, escaldante, de chocolate) e as suas bermas (montes de neve, folhas, pedrinhas, rebuçados). No Inverno os carros têm neve no tejadilho; na lava rebentam bolhas. Cada tema tem também adereços próprios (canteiros e bancos; abóboras e fardos; iglus e cristais; vulcões e guarda-sóis; donuts e queques). Em cada meta, uma placa ao lado da passagem anuncia o tema seguinte ("A SEGUIR: Inverno ❄️"). As regras não mudam: lava, gelo e chocolate são "rio".
- **Painel do jogo** (estilo do logótipo, com rebordo branco para se destacar do fundo): em cima à esquerda, o nível com a cor do tema e as vidas; ao centro, uma mini estrada em que o boneco avança até ao medalhão do próximo nível, com três estrelas que acendem pelo caminho. A dica do gesto esconde-se depois das primeiras faixas e volta se o jogador ficar parado.
- **Fim do jogo**: cartão próprio da Rua Maluca com a contagem das faixas, a viagem pelos 5 níveis (o boneco anda até onde o jogador chegou) e o recorde; num recorde novo ou na vitória há confetes.
- **Vidas**: corações desenhados (SVG) que batem; ao perder uma vida o coração parte-se e o ecrã pisca a vermelho; a última vida bate mais depressa; ao recomeçar o jogo, os corações voltam com um salto. As 3 vidas são para o jogo todo: passar de nível não recupera nenhuma.
- Todos os valores do jogo estão em `js/config.js`.

### Passo 3 (parte 1): menus controlados pelas mãos
- **Fluxo:** Início → Escolha (gestos ou comando) → Personagem → Carro → Mapa → paragem (Garagem: loja, personagem e carro, ou dificuldade → modo; Instruções; Ranking; Segue o Ritmo → escolher os movimentos → jogo → fim; os outros jogos → jogo → fim). Do fim de um jogo passa-se ao ranking, a outra partida ou ao mapa.
- **Mãos como cursor:** cada pulso controla um cursor no ecrã, em espelho. Manter a mão num botão durante **2 s** ativa-o; o anel do cursor e uma barra no botão mostram o progresso. Depois de ativar, essa mão só volta a contar quando sair do botão. O rato também funciona.
- **Os cursores medem-se pelo corpo**, e não pela imagem da câmara: a distância da mão aos ombros conta em "troncos" (`MENU.ALCANCE`). Funcionam igual perto ou longe da câmara e com o jogador fora do centro.
- **Mãos que tremem:** o botão "agarra" o cursor (só o larga a 26 px da borda) e, se a câmara perder o pulso por instantes (até 0,45 s), a contagem espera em vez de recomeçar. No simulador, com um tremor de 5 Hz e 6 cm e falhas curtas da câmara, antes só 15 em 60 escolhas se faziam em menos de 20 s; agora fazem-se as 60, em 2,5 s (mediana) e sem botões errados. Falta confirmar com pessoas.
- Com os braços em baixo, os cursores ficam no fundo do ecrã, longe dos botões: é preciso levantar a mão para escolher.
- A câmara liga logo ao abrir a página, para os menus já funcionarem com as mãos.
- **Estilo:** todos os menus seguem o logótipo e o painel da Rua Maluca: cores vivas, relevo, contorno escuro e rebordo branco, como autocolantes. O boneco fica ao lado a imitar o jogador.

### Modo simples, para quem joga pela primeira vez (`js/simples.js`)
- O jogo completo tem 13 mini jogos, um mapa, uma loja e um ranking: para muitos seniores são ecrãs a mais até ao primeiro jogo. No ecrã inicial há um segundo botão, **MODO SIMPLES** (ou `?simples` no endereço).
- **Menos passos:** início → corpo ou telemóvel → **quatro jogos** em cartões grandes → jogo → JOGAR OUTRA VEZ ou OUTRO JOGO. Sem mapa, personagens, loja, moedas nem nomes para escrever.
- **Os quatro jogos** (`SIMPLES.JOGOS` em `config.js`) jogam-se só com os braços e explicam-se numa frase: Chuva de Coisas, Limpa-Vidros, Muro Maluco e Segue o Ritmo. São sempre na dificuldade fácil, e o Segue o Ritmo só com movimentos de braços e 3 níveis em vez de 5. No Limpa-Vidros há mais tempo (130 s), para também quem é lento chegar ao terraço.
- **De pé ou sentado** escolhe-se no mesmo ecrã, e também se pode adaptar o jogo aos braços de cada um (ver a seguir).
- **Maior e mais devagar:** legendas, dicas e cursores das mãos maiores (`css/simples.css`); a voz fala mais devagar e diz o nome do jogo para onde a mão aponta.
- **Descansar:** ao fim de 3 jogos ou de 10 minutos a mexer-se, sugere uma pausa para beber água. Não obriga a nada.
- O botão MAIS JOGOS sai do modo simples e abre o jogo completo.

### Sessão guiada: aquecer, jogar e alongar (`js/circuito.js`, `js/jogos/aula.js`)
- Uma sessão completa de **uns 10 minutos**, sem ter de escolher nada: **aquecimento**, três jogos à sorte e **alongamentos**. É a estrutura de uma aula de ginástica para seniores e chega para o objetivo de exercício do dia. Começa no modo simples (com os quatro jogos dele) ou na lista de todos os jogos.
- **A aula** passa-se num jardim. A Avó Rosa faz cada exercício ao ritmo da música e o boneco do jogador, ao lado, imita-o como num espelho. A voz explica e um círculo conta as vezes (ou os segundos de cada alongamento).
  - *Aquecimento:* marchar (só de pé), abrir os braços, um braço de cada vez, inclinar o tronco e braços ao alto.
  - *Alongamentos:* esticar para cada lado, abrir o peito, dar um abraço e respirar fundo, com o sol mais baixo e uma música calma.
- **Sem castigos:** conta quando a câmara vê o movimento, ao ritmo de cada um. Ao fim de 9 s sem nada, a voz explica outra vez; ao fim de 18 s passa ao seguinte, para quem tem uma dor ou para o que a câmara não consegue ver.
- **Entre duas partes descansa-se:** a seguinte começa sozinha ao fim de 15 s (o botão vai-se enchendo) e **ESPERA** interrompe a contagem, para quem precisar de mais tempo.
- **COMO TE SENTES?** No fim, três caras: BEM, CANSADO ou MUITO CANSADO. A resposta **adapta a sessão seguinte** (`SESSAO.ESFORCO`): quem ficou muito cansado tem menos um jogo, 30% menos repetições e pausas de 25 s; quem ficou bem faz um pouco mais. Vai também para a folha de evolução e para o registo dos testes. É uma versão muito simples da escala de esforço percebido (Borg).
- Só com o corpo: com o telemóvel não aparece. Não conta para o ranking. Exercícios, repetições e tempos em `SESSAO` e `AULA` (`config.js`).

### Adaptar aos braços de cada um (`js/amplitude.js`)
- Muitos seniores não chegam com a mão acima da cabeça (ombros presos, uma operação, dores). As poses com os braços no ar nunca lhes contavam, e elas aparecem em quase todos os jogos.
- **MEUS BRAÇOS** (no modo simples) ou **ADAPTAR AOS MEUS BRAÇOS** (na Garagem, depois da dificuldade): a pessoa levanta os dois braços até onde consegue, **sem forçar**. Ao fim de 1,8 s sem subir mais, o jogo fica com o ponto mais alto de cada braço.
- A partir daí, o ângulo de cada braço é **esticado em proporção**: o máximo da pessoa passa a contar como braço no ar, e o caminho até lá cresce por igual. Cada braço tem a sua medida. Quem já chega aos 60° não precisa e fica tudo como estava.
- Faz-se num só sítio, antes de os jogos receberem a pose (`publicar()` em `detetor-pose.js`): funciona em **todos os jogos e nos menus** sem que nenhum tenha de saber. O boneco mostra o braço já esticado; a miniatura da câmara mostra o verdadeiro.
- **Medido no simulador**, no Muro Maluco fácil, com uma pessoa que só levanta o braço esquerdo até aos 12° e o direito até aos 35°: passa **10 de 10** paredes com a adaptação e **5 de 10** sem ela. Falta confirmar com pessoas.
- Dura até se fechar a página ou carregar em SEM AJUDA, porque o jogador seguinte pode ser outro. Se a pessoa disser quem é (`js/pessoas.js`), fica guardado para a próxima vez. Valores em `AMPLITUDE` (`config.js`).

### Ecrã calmo (`js/calmo.js`)
- A câmara a tremer e os clarões dão graça, mas podem dar tonturas a quem é mais sensível. Na **PAUSA**, o botão **ECRÃ** muda entre ANIMADO e CALMO: a câmara deixa de tremer, os clarões e as luzes da batida baixam para 30 % e os enfeites que estão sempre a mexer param. As regras, os pontos e o ritmo ficam iguais.
- Fica guardado. Enquanto ninguém escolher, está **ligado no modo simples** e quando o computador tem o "reduzir movimento" ligado.

### Escolha inicial: gestos ou comando
- Depois do ecrã inicial (COMEÇAR), o jogo pergunta **"COMO QUERES JOGAR?"**:
  - **Esquerda, SEM COMANDO:** mostra a câmara com o esqueleto. Esticar o **braço esquerdo para o lado** durante 1,5 s escolhe jogar com gestos (no simulador, tecla 8). Clicar no cartão também escolhe.
  - **Direita, COM COMANDO:** um **QR** e um **código de 4 números**. Quando o telemóvel se liga, o jogo passa sozinho para o modo comando. O código é sempre o mesmo enquanto a página estiver aberta.
- **Cenário** (`js/componentes/duelo.js`): corpo contra telemóvel, como o ecrã de um combate. À esquerda, o boneco imita o jogador; à direita, outra personagem mostra o telemóvel. O lado que está a ser escolhido empurra o relâmpago do meio e ganha terreno.
- Os dois modos levam ao **mapa**.

### Escolher a personagem e o carro (`js/selecao.js`)
- Aparece uma vez por sessão, depois de se escolher gestos ou comando; muda-se depois na Garagem. Usa-se com as mãos (2 s em cima do cartão), o rato ou o telemóvel, que mostra os mesmos quadrados com os retratos. A escolha fica guardada no browser.
- **8 personagens** (`js/personagens.js`): Leo, Bia, Avô Zé, Avó Rosa, Mia (gata), Bambu (panda), Girino (sapo) e Pipo (pinguim). Mudam o aspeto e a pose de apresentação; jogam-se todas da mesma maneira.
- **6 carros** (`js/jogos/carros.js`): Descapotável, Relâmpago, Trepa-Tudo, Carrinha dos Gelados, Kart e Trator. Cada um tem a sua velocidade, arranque, curvas e comportamento na relva, mostrados em barras. A personagem vai ao volante.
- Os retratos dos cartões são fotografias dos próprios modelos 3D (`js/retratos.js`), usadas também na barra da Rua Maluca e no fim do jogo.
- **Palco 3D** (`js/componentes/palco-escolha.js`): estes dois ecrãs têm um cenário próprio. O fundo (raios a rodar, pontos de banda desenhada e símbolos a passar) é pintado por um *shader*; ao mudar de escolha, a cor da nova opção abre em estrela a partir do palco. As personagens ficam num pódio com lâmpadas a piscar e os carros numa plataforma giratória com asfalto e bandeiras de xadrez.

### Animações do boneco (`js/componentes/avatar-animacoes.js`)
- **Quedas na Rua Maluca**, conforme o que aconteceu: atropelado (voa e fica com olhos em X e estrelas), a afogar-se, congelado num bloco de gelo, queimado na lava ou preso no chocolate. Depois volta à última faixa segura; na última vida, o cartão de fim só aparece quando a queda acaba.
- **Reações:** rodopio ao subir de nível, festa na vitória, esmagado pela parede no Muro Maluco, chamuscado pela bomba na Chuva de Coisas e no Segue o Ritmo.
- **Nos menus:** a coreografia do ecrã inicial, a pose de apresentação de cada personagem e a demonstração de cada movimento do Segue o Ritmo.
- Fora das animações, o boneco continua a imitar o jogador. A pausa congela as quedas da Rua Maluca.

### Mensagens dos jogos (`js/mensagens.js`)
- As mensagens grandes são **autocolantes de banda desenhada**, desenhados em SVG à medida da palavra e com as pontas ao acaso: nunca saem duas vezes iguais.
- **Rua Maluca:** a palavra depende do que aconteceu. Cada veículo tem as suas (POW! do carro, CATRAPUM! do camião, ZÁS! da mota, TRRIM! da bicicleta…) e cada queda também, com o desenho a condizer: SPLASH! num salpico de água, BRRR! em gelo com pingentes, QUENTE! em chamas e GLUP! em chocolate a escorrer.
- **Não tapam o que importa:** no choque, a mensagem sai para o lado contrário ao da queda; na água, no gelo, na lava e no chocolate, fica por cima do boneco; na Chuva de Coisas, fica fora da zona onde as coisas caem.
- **Nível novo:** uma faixa com o número e o nome do tema, na cor desse nível.
- O mapa e os outros jogos usam o mesmo sistema (contagem 3-2-1, VAI!, PERFEITO!, COMBO, BIP BIP!…). O som e a vibração do telemóvel dependem do tipo da mensagem.
- Com "reduzir movimento" ligado no sistema, as mensagens aparecem sem saltar e sem partículas.

### Mapa: o mundo 3D com o carro (`js/jogos/mundo.js`)
- Uma estrada com dezasseis paragens, cada uma com a sua placa e o seu cenário: **Instruções**, **Garagem** (loja, personagem, carro, dificuldade e modo de pé ou sentado), **Ranking**, **Rua Maluca**, **Muro Maluco**, **Chuva de Coisas**, **Segue o Ritmo**, **Voo das Argolas**, **Baliza Maluca**, **Maestro Maluco**, **Salada Maluca**, **Museu Maluco**, **Salto à Lua**, **Canoa Maluca**, **Limpa-Vidros Maluco** e **Mansão Maluca**. O carro começa entre o Ranking e a Rua Maluca.
- **Turbo** (`MUNDO.TURBO` em `config.js`): ao fim de 1,2 s com o braço esticado para o mesmo lado (ou com o joystick a fundo na estrada), o carro acelera, para não cansar o braço a atravessar o mapa. Nos gestos, ao baixar o braço o carro **estaciona sozinho** na paragem mais próxima, mesmo que já tenha passado um pouco por ela.
- **Todos os jogos** (`js/lista.js`): um atalho para não atravessar a estrada toda. Abre-se com as duas mãos no ar, com o botão **☰** (no mini-mapa ou no telemóvel) ou com a tecla **L**. Cada quadrado mostra as **estrelas** já ganhas neste computador (em cima está a soma, de 39), ou **NOVO!** se o jogo ainda não foi experimentado; ao apontar para um, vê-se o recorde. Na Rua Maluca, as estrelas são os níveis: 2.º, 4.º e chegar ao fim. Ao sair do jogo, o carro está na paragem dele.
- **Circuito** (`js/circuito.js`): três jogos seguidos, a partir da lista. O primeiro é o jogo do dia e os outros saem à sorte, com mais hipóteses para os que ainda têm estrelas por ganhar. No fim aparece o resultado dos três, com moedas de bónus. O nome para o ranking só se escreve uma vez.
- **Jogo do dia** (`js/carteira.js`): cada dia, um dos jogos dá **moedas a dobrar**. Vai passando por todos, pela ordem da lista. Vê-se na lista (moeda com ×2), no mini-mapa e no mapa, com duas moedas a rodar por cima da placa.
- O carro é o escolhido pelo jogador, com a personagem ao volante; inclina-se nas curvas e as rodas rodam.
- **Com comando:** o joystick aponta para onde o carro vai. **ENTRAR** entra na paragem e **BUZINA** buzina (o telemóvel vibra).
- **Com gestos:** o braço **direito** esticado para o lado faz o carro andar para a direita e o **esquerdo** para a esquerda (pela estrada). **Ficar parado** numa paragem 2,5 s entra nela, com uma barra de progresso na placa. Para entrar outra vez na mesma paragem é preciso sair dela primeiro.
- Ao chegar a uma paragem aparece uma placa com o nome, a descrição e o que fazer.

### Cenário do mapa (`js/jogos/mundo-cenario.js`)
- **Terreno até ao horizonte**: relva com cores a variar suavemente (cores por vértice) e milhares de tufos de relva (`InstancedMesh`), colinas, montanhas ao longe, um lago e uma floresta distante desenhada com `InstancedMesh` (centenas de árvores em 3 desenhos). A câmara vai mais baixa, atrás do carro, e vê-se o horizonte e o céu.
- **Céu do mapa** (skybox): cúpula com degradê azul (o horizonte tem a cor do nevoeiro), nuvens de desenho animado a passar devagar e um sol desenhado. É só imagem: **não muda a iluminação**. Tapa o céu-foto da cena enquanto o mapa está aberto. A câmara do mapa está mais horizontal para o céu se ver.
- **Lago**: água "low-poly" com ondas animadas e brilho (faces planas), fundo em degraus de azul (mais escuro no meio), espuma na margem, areia, seixos, juncos, nenúfares a boiar e brilhos na água.
- **Árvores e arbustos variados** (copas em dois tons e cada árvore com a cor ligeiramente diferente): pinheiro, árvore redonda, cipreste, bétula, árvore de outono, arbusto, arbusto com flores, rocha com musgo e cogumelo. A sul da estrada só há plantas baixas, para não taparem o carro.
- **Colisões**: o carro choca com as árvores, os arbustos e os adereços das paragens. Desliza de raspão e ressalta de frente.
- **Fumo do escape** e **marcas dos pneus na estrada**, que se vão apagando devagar e ficam mais fortes nas curvas, ao arrancar e ao travar.
- **Mini-mapa** no canto: anda com o carro (seta) e mostra a estrada, o lago, as árvores e as paragens à volta, com ícone e com o nome da atual. A barra de baixo é a estrada inteira, com um ponto por paragem.
- Afinar em `MUNDO` no `config.js`: `PLANTAS`, `LIMITES`, `CAMARA_DESLOCAMENTO`, `CAMARA_FOCO_FRENTE`, `CAMARA_FOV` e `NEVOEIRO`.

### O mapa mexe-se (`js/jogos/mundo-vida.js`)
- **Movimento por todo o lado:** um comboio que passa entre as paragens e o lago, um moinho, a roda gigante da feira, balões de ar quente, um barco e patos no lago, pássaros e borboletas.
- **Reage ao jogador:** as ovelhas fogem do carro e da buzina, e em cada paragem há uma personagem que acena quando o carro se aproxima.
- **Moedas na estrada:** depois de cada jogo aparecem 5, à frente do carro.
- Cada peça é uma só malha (`fundir.js`), por isso o mapa continua leve. Ao longe há um pinhal e tendas em glTF.

### Jogos de corpo só com o telemóvel (`js/corpo-comando.js`)
- Com **comando**, todos os jogos menos a Rua Maluca (que tem botões próprios) jogam-se **só com o telemóvel**, sem câmara. Está pensado para jogar **sem olhar** para o telemóvel, por exemplo com o jogo num cardboard.
- **Cada polegar é um braço** do boneco (ecrã "braços" no telemóvel): metade esquerda = braço esquerdo, metade direita = braço direito. O joystick aparece onde o polegar toca. Arrastar para cima = braço no ar; para fora = braço de lado; largar = braço em baixo.
- **Pernas** (só no Segue o Ritmo, e só se se escolheram movimentos com elas): dois botões ao meio, JOELHO ESQUERDO e PERNAS AFASTADAS. Um toque levanta e outro baixa; depois de cada movimento, o jogo baixa-as sozinho.
- O telemóvel **vibra** quando o braço muda de zona (baixo · lado · cima), quando a pose fica certa (Muro), quando se apanha uma coisa (Chuva), num PERFEITO/COMBO e quando se falha.
- O telemóvel gera um "corpo" no mesmo formato da câmara (keypoints do MoveNet), por isso o boneco e as regras dos jogos são os mesmos. Enquanto isso, as poses da câmara são ignoradas. No Muro Maluco e na Chuva de Coisas usam-se as regras do modo sentado (só braços).
- Ao telemóvel com teclado (para testar no PC): Q/W/E = braço esquerdo em baixo/lado/cima; I/O/P = braço direito; A = joelho, L = pernas afastadas.

### Tudo funciona nos dois modos
- **Ecrãs de botões** (garagem, instruções, fim, pausa): com gestos usam-se com a mão (hover de 2 s). Com comando, o telemóvel mostra os **mesmos botões como lista** e carregar num deles carrega no botão do ecrã.
- **Rua Maluca com comando:** ▲ avança e ◀ ▶ mudam de coluna. Começa logo com a contagem, sem esperar pela posição do corpo.
- **Pausa:** botão ❚❚ no telemóvel, ou as **duas mãos no ar durante 2 s** com gestos. Tem CONTINUAR (com uma contagem 3-2-1) e SAIR (volta ao mapa).
- **Fim do jogo:** JOGAR OUTRA VEZ, RANKING ou MAPA. Quem não ganhou nenhuma estrela tem também **MAIS FÁCIL**, e quem as ganhou todas tem **MAIS DIFÍCIL**: muda a dificuldade e recomeça logo, sem ir à Garagem. Quem entra no ranking escreve primeiro o nome.
- **Se o telemóvel se desligar a meio** (ecrã bloqueado, uma chamada, a rede), o jogo fica em pausa com um aviso e o telemóvel volta a ligar-se sozinho, durante um minuto: continua tudo onde estava. O aviso tem um botão para jogar de outra forma e, ao fim de 2 minutos (`COMANDO.ESPERAR_MS`), o jogo volta à escolha inicial.

### Comando no telemóvel
- `comando.html`: abre-se no **browser do telemóvel**, sem instalar nada. Estilo consola: telemóvel **deitado**, fundo escuro, botões redondos grandes. Se o telemóvel estiver na vertical, aparece "Roda o telemóvel".
- O **jogo decide o ecrã do comando** com mensagens `layout`:
  - `conduzir`: joystick à esquerda (aparece onde o dedo toca), ENTRAR e BUZINA à direita;
  - `rua`: ◀ ▶ para mudar de coluna e ▲ para avançar;
  - `bracos`: cada metade do ecrã é um braço (em todos os jogos de corpo; o Segue o Ritmo tem também os botões das pernas ao meio);
  - `lista`: os botões do menu que está no ecrã do PC. As personagens e os carros são **quadrados com o retrato**, com o escolhido em grande ao lado e o fundo da cor dele. Os movimentos do Segue o Ritmo também são quadrados, mas escolhem-se vários, com a contagem ao lado. Na loja, os quadrados têm o desenho e o preço de cada acessório. Quando o jogo pede o nome, a lista passa a ter um campo para o escrever com o teclado do telemóvel. Os outros menus são botões com texto.
- **Sem zoom:** a página não amplia com dois dedos nem com dois toques. Quase tudo se resolve com `touch-action` no CSS; o resto está em `comando.js`, porque o iPhone ignora o `user-scalable=no`.
- Há sempre um botão de pausa no canto. No computador testa-se com as setas, o Enter e o Espaço.
- `teste-ligacao.html`: página de teste no PC com o QR, o código, o joystick e os botões recebidos, o atraso de ida e volta, e botões para mudar o ecrã do comando.
- Ligação direta (WebRTC) com **PeerJS 1.5.5**. O servidor gratuito do PeerJS só serve para os aparelhos se encontrarem. Todo o código da ligação está em `js/comando-ligacao.js`, para ser fácil trocar por outra (Firebase, MQTT…).
- Só há um telemóvel de cada vez: se outro usar o mesmo código, fica esse e o primeiro é avisado.
- O QR aponta sempre para o comando no GitHub Pages, porque o telemóvel não chega ao `localhost` do PC. O PC pode estar em `localhost` na mesma.
- Para experimentar no telemóvel uma versão ainda não publicada, abre-se o jogo no PC pelo endereço da rede (`http://<IP do PC>:8000`), com os dois no mesmo Wi-Fi: o QR passa a apontar para lá. Sem HTTPS, a câmara e o INCLINAR não funcionam.
- Um "sinal de vida" a cada segundo deteta quando o outro lado se desliga (em cerca de 4 s).

### Modo comando: câmara desligada
- Quando o telemóvel se liga, a **câmara desliga-se de verdade** (a luz apaga-se e o portátil deixa de correr o MoveNet). O boneco fica em descanso e mexe-se pelo comando (salta com ▲, muda de coluna com ◀ ▶).
- Ao voltar aos gestos, a câmara liga-se outra vez (sem pedir de novo a permissão) e o telemóvel que estava ligado deixa de voltar sozinho: para o usar, carrega-se em LIGAR.
- Também nos jogos de corpo a câmara fica desligada: os braços (e as pernas) do boneco mexem-se com o telemóvel.

### Ecrã inteiro
- O botão de ecrã inteiro do A-Frame punha em ecrã inteiro só o `<canvas>`, e o HTML por cima (vidas, menus, QR) desaparecia. Na 1.8 o componente chama-se `xr-mode-ui` (o `vr-mode-ui` era ignorado): agora está desligado.
- Há um botão próprio (canto superior direito) e a tecla **F**, que põem em ecrã inteiro a **página toda**.
- **A interface cresce com o ecrã** (`js/escala.js`): joga-se a dois ou três metros, por isso num monitor grande ou num projetor as letras e os botões têm de ser maiores. Acima de 1440×800, o bloco `#interface` cresce inteiro, com as mesmas proporções (1,33× a 1920×1080); abaixo disso nada muda e são as regras `@media` que arrumam tudo. No CSS, `calc(var(--vw) * 36)` em vez de `36vw`.

### Se a internet falhar (`sw.js`, `js/sem-rede.js`)
- As bibliotecas (A-Frame, ml5) vêm da internet. Para uma rede fraca não estragar uma apresentação ou uma sessão num lar, um **service worker** guarda uma cópia de tudo o que o jogo usa.
- O ml5 (5 MB) só o usa o worker que vê o corpo: a página descarrega-o e entrega-lho, sem o carregar num `<script>`. Assim abre mais depressa e gasta menos memória; `?demo` e `?oculos` nem o descarregam.
- **O modelo que vê o corpo está no projeto** (`assets/modelo/`), e não só no sítio de onde o ml5 o ia buscar: se esse sítio falhasse ou estivesse bloqueado na rede da escola, não havia jogo. A nossa cópia tem metade do tamanho (5 MB em vez de 9,7): os pesos das camadas grandes passaram de 16 para 8 bits. Comparada com o original em 30 imagens, a diferença média é de meio ponto de imagem em 640. Se a cópia falhar, usa-se o original.
- **A rede vem sempre primeiro:** nunca se fica com uma versão antiga. A cópia só serve se a rede falhar ou demorar mais de 6 s.
- **Preparar um computador:** abrir o jogo com internet, deixar a câmara arrancar e recarregar a página uma vez. A partir daí abre e joga-se sem internet. Funciona no GitHub Pages; em `localhost` só se liga com `?guardar` no endereço, para não confundir quem está a desenvolver. Só não há telemóvel como comando nem comandos de voz, que precisam dela.

### Som (`js/audio.js`)
- Web Audio API, sem bibliotecas. Efeitos da v1 (clique, acerto, erro, pontuação) e efeitos gerados na hora (passo, buzina, sino do comboio, splash, contagem, parede…).
- Música da v1 (`somdefundo.mp3`) no mapa, nos menus, na Rua Maluca e no Segue o Ritmo; baixa durante a pausa.
- No Muro Maluco a música é **gerada em tempo real** (bateria, baixo e acordes) com um andamento (BPM) conhecido: as paredes chegam **na batida**. A Chuva de Coisas usa o mesmo sistema com um **órgão de feira**, e as garras largam as coisas na batida. O Voo das Argolas e a Baliza Maluca têm cada um a sua música, também gerada: as argolas e os remates chegam na batida. No Maestro Maluco é o jogador que a vai montando, camada a camada, na Salada Maluca a fruta salta ao ritmo de um calipso, no Museu Maluco a música **pára** quando o guarda se vira (ouve-se só o coração a bater) e no Salto à Lua **muda com a altura**: uquelele no jardim, harpa nas nuvens, cordas ao pôr do sol e sintetizador no espaço. Na Canoa Maluca há um tambor para cada lado do remo; a flauta entra com o combo e os metais quando se vai em primeiro. No Limpa-Vidros Maluco a banda vai-se juntando à medida que se sobe o prédio.
- O browser só deixa tocar som depois de um clique ou tecla na página: o botão do som pisca até isso acontecer. Ligar/desligar: botão do canto, botão **SOM** na pausa (também com a mão ou no telemóvel) ou tecla **M**.
- **Volumes medidos** (LUFS, com um contexto de áudio que calcula sem tocar): o que diz se acertaste ou falhaste ouve-se por cima da música (−27 LUFS), os sons do dia a dia (passos, botões) ficam por baixo e nada passa muito à frente do resto. Quando muitos sons se juntam, um limitador arredonda os picos em vez de os deixar estalar.
- Outros módulos pedem sons com o evento `sor-som` (`{ nome }`), sem dependerem do `audio.js`.

### Mini jogo 2: "Muro Maluco" (`js/jogos/muro.js`)
- É um **concurso de televisão** (`js/jogos/estudio.js`): uma plataforma no meio de uma piscina, bancadas cheias, holofotes, câmaras, um apresentador e um júri que levanta as notas. As outras personagens do jogo fazem de júri e de apresentador.
- Paredes com um **buraco em forma de boneco** avançam para o jogador ao ritmo da música. É preciso imitar a pose antes de a parede chegar; o boneco (de costas) mostra se o jogador cabe no buraco.
- O buraco é desenhado com as **mesmas proporções do boneco 3D** (canvas → textura), com uma folga configurável.
- Dois **ecrãs gigantes** mostram a pose seguinte, com os braços e as pernas a mexer pintados de amarelo e o nome por baixo.
- **Feedback contínuo:** o contorno do buraco e os ecrãs gigantes ficam **amarelos** quando a pose está certa e **verdes** quando conta (pose mantida 300 ms).
- Na pose quando a parede chega = **PERFEITO** (100); confirmada antes = **BOA** (60); paredes seguidas dão bónus de combo. Sem pose, a parede **atira o boneco para a piscina**; ele volta à plataforma para a parede seguinte.
- O público (`js/publico.js`) são centenas de pessoas numa só malha, animadas pela placa gráfica: levanta os braços num PERFEITO e quase não custa desempenho.
- **Série com número fixo de paredes e sem vidas** (10 / 12 / 16): a sessão tem duração conhecida e ninguém perde a meio. No fim: estrelas, pontos e recorde.
- **Dificuldade:** muda o BPM, o espaço entre paredes e as poses (fácil: só braços; média: + braços de lado e joelhos; difícil: + estrela e T com joelho). **Modo sentado:** só braços, as pernas não contam.
- **Pausas:** botão do telemóvel, tecla P/Esc, ou sair da câmara (pausa automática; ao voltar há contagem 3-2-1). Se a pausa automática durar mais de 8 s, abre-se o menu de pausa. (Aqui não há pausa com as duas mãos no ar, porque "braços no ar" é uma das poses.)
- Valores em `config.js` → `MURO` (tempos, pontos, BPM, poses por dificuldade).

### Mini jogo 3: "Chuva de Coisas" (`js/jogos/chuva.js`)
- O boneco está **de frente, como num espelho**, na barraca de prémios de uma **feira popular** ao pôr do sol (`js/jogos/feira.js`): toldo, roda gigante, carrossel, montanha-russa, balões, e público que salta quando se apanha alguma coisa.
- **Duas garras**, como as das máquinas de peluches, mostram o que vem a seguir e largam-no **ao ritmo da música**: o jogador tem tempo para ver onde vai cair. Apanha-se com as **mãos do boneco**: ursos, patos, presentes, gelados, fruta e moedas (`js/jogos/premios.js`). As **bombas** não se tocam (perde pontos e o combo).
- Uma barra em cima enche com o que se apanha e acende as **3 estrelas**. Cada 5 seguidas há COMBO e fogo de artifício.
- Só se apanha com a **mão levantada** e acima da anca: com os braços em baixo não se apanha nada. É um exercício para os braços e os ombros, por isso funciona igual **de pé ou sentado**.
- A distância mão–coisa mede-se no plano do ecrã (a profundidade estimada das mãos não conta).
- Série com número fixo de coisas e sem vidas (20 / 28 / 40); no fim: estrelas, pontos, bombas tocadas e recorde. Pausas como no Muro Maluco.
- Valores em `config.js` → `CHUVA` (alturas, raio para apanhar, BPM, velocidade de queda, proporção de bombas).

### Mini jogo 4: "Segue o Ritmo" (`js/jogos/ritmo.js`)
- É o **jogo da v1**, com as mesmas regras, agora em A-Frame: decorar uma sequência de movimentos e repeti-la pela mesma ordem.
- **Escolher os movimentos** (`js/movimentos.js`): 8 cartões, pelo menos 3. Há um botão para todos e outro, com a cadeira de rodas, só com os que usam os braços; no modo sentado estes já vêm escolhidos. Ao escolher um movimento, o boneco faz a demonstração no palco.
- **5 níveis:** 2 movimentos no primeiro e mais um em cada nível (20 no total). Nunca saem dois iguais seguidos.
- **Memorizar e repetir:** as cartas mostram-se num ecrã gigante, viram-se, e cada uma volta a virar-se, a verde, quando se faz o movimento certo e se mantém durante 1/3 de segundo.
- **Pontos:** 100 por movimento, menos 5 por cada segundo que demorou, e nunca menos de 10.
- **Dificuldade:** muda o tempo para memorizar e o limite para cada movimento (fácil: sem limite; média: 20 s; difícil: 10 s), mostrado num rastilho com uma bomba na ponta. Se acabar, a carta leva um X e passa-se à seguinte.
- **Ninguém fica preso:** na fácil, ao fim de 12 s no mesmo movimento a carta volta a mostrar-se e a voz diz qual é; ao fim de 30 s passa-se ao seguinte (`AJUDA_MS` e `PASSAR_MS`). Antes, quem não conseguisse fazer uma pose ficava ali para sempre.
- **Cenário** (`js/jogos/arcada.js`): uma sala de jogos com luzes néon, com o que a v1 já tinha (máquinas de arcada, estante dos troféus, sofá roxo com dois amigos) e um tapete de dança que se acende.
- O tempo para quando a câmara não vê ninguém. Pausas como no Muro Maluco.
- Valores em `config.js` → `RITMO`.

### Mini jogo 5: "Voo das Argolas" (`js/jogos/voo.js`)
- O boneco voa dentro de um **avião de cartão** (`js/jogos/aviao.js`) por cima de um mar cheio de ilhas, e **as asas são os braços do jogador**: inclinar os braços vira, os dois para cima sobem, os dois para baixo descem.
- Atravessam-se **argolas**, uma no início de cada compasso da música. Seguidas valem cada vez mais (até 10) e passar mesmo pelo meio dá mais pontos. As estrelas pequenas mostram o caminho até à argola seguinte; as **nuvens de trovoada** dão um choque e tiram pontos.
- **Sem vidas:** a série tem 16, 24 ou 34 argolas e a barra de cima acende as estrelas (`VOO.ESTRELAS`). No FÁCIL, quem já vai perto de uma argola é puxado um pouco para ela (`ajuda`).
- **Braços fora da imagem:** com os braços abertos as mãos podem sair da câmara. Nesse caso conta só o cotovelo e, sem ele, fica o que se viu por último, para o avião não virar sozinho.
- **Cenário** (`js/jogos/ilhas.js`): nove tipos de ilhas e barcos, balões, gaivotas e nuvens que voltam a aparecer lá à frente depois de ficarem para trás, por isso o mar nunca acaba com sempre o mesmo número de objetos. O céu e o mar são shaders.
- Só conta a parte de cima do corpo: joga-se igual **de pé, sentado** ou **só com o telemóvel** (cada polegar é uma asa).
- A preparação, a contagem e as pausas estão em `js/jogos/jogo-corpo.js`, para os próximos jogos de corpo não repetirem esse código. As medidas do corpo que dão o mesmo perto ou longe da câmara (tamanho e se cada braço está em cima, ao lado ou em baixo) também estão lá, em `SOR.medidas`.

### Mini jogo 6: "Baliza Maluca" (`js/jogos/baliza.js`)
- O boneco é o **guarda-redes**, visto de costas, dentro da baliza de um estádio cheio (`js/jogos/estadio.js`). As outras personagens vêm à vez marcar **penáltis** e a bola chega à baliza **numa batida da música**.
- **Esticar um braço** para um lado faz o guarda-redes atirar-se para lá; com o braço na diagonal ou no ar também salta, para os cantos de cima. Quando a bola vai ao meio, defende-se com o corpo: basta ficar quieto.
- Um **círculo** mostra para onde vai a bola e fecha-se até ela chegar. Defesas seguidas e defesas nos cantos valem mais, e a **bola de ouro** vale o dobro.
- **Sem vidas:** a série tem 14, 18 ou 28 remates e um golo só acaba o combo. No DIFÍCIL há mais bolas com efeito, menos tempo de aviso e cantos mais longe.
- **Defesa justa:** a distância entre a luva e a bola mede-se como se vê do ecrã (`noPlano`), e conta a melhor posição à volta do momento em que a bola passa (`JANELA_MS`), para não castigar o atraso da câmara.
- O boneco **exagera o gesto** (`ATIRAR`, `TOMBAR`, `SALTO` em `config.js`): quem joga só mexe os braços, por isso joga-se igual **de pé, sentado** ou **só com o telemóvel**.

### Mini jogo 7: "Maestro Maluco" (`js/jogos/maestro.js`)
- O boneco é o **maestro**, de costas, em cima do pódio, num concerto ao ar livre ao anoitecer (`js/jogos/coreto.js`). À frente dele, **cinco músicos** (outras personagens) em leque: dois ao lado, dois em cima e um ao meio.
- Um **anel** fecha-se sobre o músico que tem de entrar. Na batida em que se fecha, o braço tem de apontar para ele: **para o lado**, **na diagonal** ou, para o do meio, **os dois braços no ar**. Nas dificuldades mais altas entram dois ao mesmo tempo, um com cada braço.
- **A música é feita por quem joga:** cada músico é uma **camada** (bateria, trompete, piano, xilofone e contrabaixo) com o seu próprio volume (`SOR.audio.camada`). Quem entra a tempo ouve-se e acende o seu arco do palco; quem falha desafina e adormece, e a música fica mais vazia. Com os cinco a tocar, a **orquestra fica completa** e cada entrada vale mais.
- **"NO TEMPO!":** dá mais pontos chegar com o braço mesmo na batida do que ficar lá à espera. O atraso normal da câmara é descontado (`ATRASO_MS`).
- **Sem vidas:** a música tem um número fixo de entradas e a barra de cima acende as estrelas. Joga-se igual **de pé, sentado** ou **só com o telemóvel**.

### Mini jogo 8: "Salada Maluca" (`js/jogos/salada.js`)
- O boneco está num **bar de sumos na praia** (`js/jogos/praia.js`), de frente, como num espelho, com uma espada de madeira em cada mão. A **fruta** (`js/jogos/frutas.js`) salta de trás do balcão e chega lá acima **na batida**.
- **Só corta um golpe:** a ponta da espada tem de passar pela fruta depressa (`VELOCIDADE_MIN`). Com o braço parado não acontece nada, por isso não basta deixar os braços esticados.
- **Várias frutas no mesmo golpe** valem mais ("TRIPLO!"), e cortar na batida também (o número aparece dourado). O ananás de ouro vale ainda mais.
- **Botas, meias e espinhas não são fruta:** quem as corta perde pontos e o combo. Aparecem do lado contrário ao da fruta, para obrigar a escolher o braço certo.
- **Liquidificador:** enche com o sumo do que se corta, na cor da fruta. Ao todo podem servir-se seis copos.
- **Melancia gigante:** a meio e no fim, balança de um lado para o outro e só se abre ao fim de vários golpes.
- As contas fazem-se no plano do boneco, **tal como se vê no ecrã**: a fruta e as espadas estão a distâncias diferentes da câmara, mas se no ecrã a espada passa por cima da fruta, corta.
- **Sem vidas:** a música tem um número fixo de frutas e a barra de cima acende as estrelas. Joga-se igual **de pé, sentado** ou **só com o telemóvel**.

### Mini jogo 9: "Museu Maluco" (`js/jogos/museu.js`)
- É de noite no museu (`js/jogos/galeria.js`) e o esqueleto do dinossauro perdeu um osso: o boneco leva-lho às costas, sem o guarda dar por nada. É o jogo **"Um, dois, três, estátua!"**.
- **Com o guarda de costas, corre-se:** quanto mais depressa o corpo mexe (braços **ou** pernas), mais depressa o boneco anda. Por isso joga-se igual **de pé, sentado** (a abanar os braços) ou **só com o telemóvel** (a mexer os polegares).
- **"1, 2, 3":** a contagem é na batida da música, para se poder adivinhar o momento em que o guarda se vira. A música pára e é preciso ficar quieto. O **anel no chão** avisa: verde, amarelo, vermelho.
- **Como se mede o movimento:** para cada ponto do corpo guarda-se o último meio segundo e calcula-se a **mediana** da distância à posição de agora, em "tamanhos do corpo" (dá igual estar perto ou longe da câmara). Assim, uma leitura errada da câmara não conta, um braço cansado que desce devagar também não, e quem continua a correr é sempre apanhado. O que se mexe antes de o guarda olhar não conta (`reacao` dá o tempo para parar).
- Uma estátua só vale pontos se se tiver corrido nessa ronda (`CORRER_MIN`): quem fica parado o jogo todo não ganha nada, e a voz lembra-o de que é para correr.
- **Imitar a estátua:** quase sempre aparece uma estátua ao lado (outra personagem, em pedra). Quem ficar na posição dela ganha mais.
- **Sem vidas:** quem é apanhado volta uns metros para trás. Há um número fixo de rondas e a barra de cima são os metros até ao dinossauro, que se põe a dançar quando recebe o osso.

### Mini jogo 10: "Salto à Lua" (`js/jogos/lua.js`)
- O boneco sai do trampolim do jardim e quer chegar à **Lua**, de trampolim em trampolim: balões, nuvens, discos voadores e asteroides (`js/jogos/subida.js`). O céu é **um só shader** que muda com a altura: dia, pôr do sol, aurora e espaço, com a Terra cada vez mais pequena.
- **Saltar na batida:** cada salto dura um compasso, e um anel fecha-se no sítio onde se vai tocar na rede. Conta um **salto a sério** ou **atirar os braços ao ar**, por isso joga-se igual de pé, sentado ou com os polegares. Quanto mais certo, mais se sobe.
- **Como se deteta o salto:** mede-se a velocidade a que as mãos (em relação aos ombros) ou os próprios ombros sobem, em "tamanhos do corpo" por segundo, e quanto já subiram (`SALTAR` em `config.js`). Um braço que treme ou sobe devagar não conta.
- **Truques no ar:** um amigo aparece numa bolha a fazer uma pose. Quem a imitar dá uma pirueta (AVIÃO!, SUPER-HERÓI!, RODA!…), ganha pontos e sobe mais um metro. Em Difícil há mais poses.
- **Trampolim dourado:** "1, 2, 3, já!". Quatro saltos seguidos, um por batida, acendem as lâmpadas e lançam o boneco num salto gigante com três truques.
- **Sem vidas:** quem falha fica aos saltinhos no mesmo trampolim. A barra de cima é o caminho até à Lua, com a altura "a sério" (até aos 384 400 km). Quem chegar antes de a música acabar ganha pontos pelos saltos que sobraram.
- **Sem enjoar:** a câmara segue uma linha suave entre os dois trampolins, não os saltos do boneco.

### Mini jogo 11: "Canoa Maluca" (`js/jogos/canoa.js`)
- Uma **corrida de canoas** contra três das outras personagens, por um rio da selva com curvas e cascatas (`js/jogos/rio.js`).
- **Remar no ritmo:** as mãos seguram um remo de duas pás. Sobem e descem, uma de cada vez, e cada troca de lado é uma remada. As que vão com a música empurram mais e fazem combo.
- **Virar:** inclinar o remo para um lado e segurar. Nas **cascatas**, os dois braços no ar dão balanço.
- **Pelo caminho** há bananas, correntes rápidas, pedras, troncos, jacarés, hipopótamos e remoinhos. Primeiro sorteia-se por onde se passa bem e só depois se põem os obstáculos, fora desse caminho: há sempre passagem, e as bananas mostram-na.
- **Como se deteta a remada:** mede-se a diferença de altura entre as duas mãos, em "tamanhos do corpo", e procura-se o momento em que ela muda de sentido. Serve igual de pé, sentado, só com um braço ou com os polegares (cada polegar é uma pá).
- **O ritmo de cada um:** o jogo aprende em que parte da batida o jogador costuma remar e compara com ela. Assim o atraso da câmara não conta contra ninguém.
- **Sem vidas:** bater só atrasa, e quem não remar chega na mesma, levado pela corrente. Os adversários têm um andamento próprio e esperam um pouco por quem fica para trás.
- A barra de cima é o rio, com as caras dos quatro. As estrelas dependem do lugar: três para o 1.º, duas para o 2.º e uma para o 3.º.

### Mini jogo 12: "Limpa-Vidros Maluco" (`js/jogos/vidros.js`)
- O ecrã é uma **janela vista de dentro de casa**. O boneco está do lado de fora, num andaime, e imita o jogador ao espelho (`js/jogos/predio.js`).
- **Esfregar:** as mãos são esponjas e o vidro limpa-se por onde elas passam. Há pó, lama, tinta, geada, doce e pegadas; uns saem à primeira e outros precisam de mais.
- **Subir:** com o vidro limpo, o andaime sobe para o andar seguinte. Cada andar tem a sua sala, e lá fora vai-se da manhã na rua ao fim da tarde no terraço.
- **Objetivo:** chegar ao terraço antes de a música acabar. Limpar depressa vale mais pontos e faz combo.
- **Gato e pombos:** o gato encosta a pata ao vidro para um "dá mais cinco". Os pombos sujam tudo outra vez, a não ser que se enxotem com a esponja.
- **Como funciona a sujidade:** o vidro é uma grelha de casinhas, cada uma com a quantidade de sujidade que ainda tem. A esponja tira um pouco às casinhas por onde passa, e um shader desenha a grelha com a borda arredondada. Por isso sabe-se sempre que parte falta e, se for pouca, um anel mostra onde está.
- **Sem vidas nem becos sem saída:** os braços não chegam aos cantos, por isso aí não há sujidade, e quem demorar muito numa janela leva a ajuda de um balde de água.
- Só contam as mãos: joga-se igual de pé, sentado, só com um braço ou com os polegares (cada um leva a esponja da sua metade do vidro).

### Mini jogo 13: "Mansão Maluca" (`js/jogos/mansao.js`)
- Uma casa às escuras com cinco salas (entrada, cozinha, biblioteca, quarto e salão). Cada mão do jogador é uma **lanterna**: a luz vai para onde o braço aponta (`js/jogos/casarao.js`).
- **Apanhar:** os fantasmas riem-se antes de aparecer e **ouve-se de que lado estão** (som em estéreo); no escuro só se lhes veem os olhos. Mantém-se a luz em cima até o anel fechar. Perto de um fantasma a luz cola-se um pouco a ele, para compensar o tremor da deteção.
- **Três feitios:** o normal, o **veloz** (verde), que atravessa a sala e tem de ser seguido, e o **grande** (roxo), que cede depressa às duas lanternas juntas.
- **Sustos:** quem espera tempo a mais prega um "BUUU!" e vai-se embora. Os **morcegos** dormem no teto e acordam com luz a mais. Nos dois casos perde-se o combo.
- **Final:** com a sala feita acende-se o candeeiro e abre-se a porta para a seguinte. Na última desce o **Rei Fantasma**, que afinal só queria companhia para uma festa.
- **Como funciona a luz:** um shader calcula, para cada ponto do ecrã, o ângulo entre esse ponto e a direção de cada lanterna. Dentro do cone vê-se a cor inteira, fora dele quase nada. É a mesma conta que decide se um fantasma está iluminado, por isso o que se vê é o que conta.
- **Sem vidas:** chega-se sempre à festa, e as estrelas contam os fantasmas apanhados. Joga-se igual de pé, sentado, só com um braço (os grandes demoram mais) ou com os polegares.

### Jogo a dois: "Bombeiros Malucos" (`js/jogos/bombeiros.js`)
- **Duas pessoas à frente da mesma câmara**, lado a lado, a jogar uma com a outra e não uma contra a outra: avó e neto, dois amigos num centro de dia. Abre-se em **JOGAR A DOIS** (na lista de todos os jogos) ou **A DOIS** (no modo simples).
- **Como se joga:** queimou-se uma torrada e os bichos saltam da janela para a rede que os dois seguram. Quando o anel se fecha, **levantam os braços ao mesmo tempo** e o bicho sobe; ao fim de uns saltos vai parar ao carro dos bombeiros. Levantar mesmo juntos (**JUNTOS!**) vale por dois saltos.
- **Sintonia:** no fim, além das estrelas, vê-se em percentagem quão certos os dois estiveram um com o outro.
- **Ninguém estraga o jogo ao outro:** se só um levantar os braços, o bicho dá um saltinho e tenta-se outra vez; nunca cai. Conta o **movimento** e não a altura: durante a partida, o jogo aprende até onde vai a mão de cada pessoa, e basta uma mão. Podem estar um de pé e outro sentado.
- **Duas pessoas na mesma imagem** (`escolherDois()` em `js/detetor-pose.js`): o MoveNet já vê várias de uma vez, por isso não fica mais lento. Cada jogador fica com o seu lugar mesmo que a câmara o perca por um instante; quem está a ver lá atrás não conta, porque aparece muito mais pequeno; e se trocarem de lugar, os bonecos também trocam. Se um deles sair, o jogo espera.
- **Testado** com duas pessoas simuladas nas três dificuldades (incluindo uma que quase não levanta o braço). **Falta experimentar com duas pessoas e uma câmara reais**: afinar `BOMBEIROS.CURSO`, `SUBIR` e `DIFICULDADES[…].janela`.
- Só com o corpo (com o telemóvel o botão não aparece) e sem ranking. Com `?simular`, os dois bombeiros fazem o mesmo.
- Cenário em `js/jogos/quartel.js`: a rede é uma malha que se deforma entre as mãos dos dois e afunda onde o bicho cai.

### Espelho mágico: realidade aumentada (`js/componentes/espelho.js`)
- Nos jogos vê-se um boneco; no espelho, a pessoa vê-se **a si própria** na câmara, com coroas, óculos, capas e asas **em 3D** que acompanham a cabeça e o corpo. Abre-se em todos os jogos → **ESPELHO MÁGICO**. Dá para **uma ou duas pessoas**, cada uma com o seu visual.
- **8 visuais** (Realeza, Festa, Primavera, Faroeste, Anjo, Herói, Viking e Magia), feitos com os acessórios da loja. As mãos deixam um rasto de estrelas, corações ou notas.
- **Fotografia de recordação:** 3, 2, 1 e fica uma imagem com moldura e data, para mandar à família. **Só é guardada se se carregar em GUARDAR**, e nada é enviado.
- **Como assenta no sítio:** os pontos do MoveNet (orelhas, olhos, nariz, ombros e ancas) passam para um plano 3D à frente da câmara; dão o sítio, o tamanho, a inclinação da cabeça e para que lado está virada. Para as asas ficarem **atrás** da pessoa, há uma cabeça e um tronco invisíveis que só escrevem na profundidade.
- Num ecrã largo a imagem da câmara é cortada quase toda em baixo, para não se perderem as cabeças.
- **Testado** com poses simuladas sobre o desenho de uma pessoa e com um vídeo de teste no lugar da câmara. **Falta ver com pessoas a sério**: afinar `PESSOA`, em `espelho.js`, se os chapéus ficarem altos ou baixos, e `ESPELHO.SUAVIZAR_MS`.

### Plateia: ver à distância, em realidade virtual ou aumentada (`js/plateia.js`, `plateia.html`, `js/plateia-vr.js`, `js/plateia-ar.js`)
![A avó a jogar ao Maestro Maluco, o neto a ver no telemóvel e a vista do camarote com óculos de realidade virtual](assets/plateia.jpg)

![O boneco em cima de uma mesa, em tamanho real no chão, e o jogo com 25 pessoas a ver e a plateia ao rubro](assets/sala.jpg)
*(Imagens do emulador: num telemóvel, em vez das salas desenhadas, vê-se a sala verdadeira.)*

- **Porquê:** exercitar-se sozinho custa mais do que com alguém a torcer. Um neto noutra cidade senta-se num **teatro virtual**, vê o boneco no palco a fazer, ao vivo, tudo o que a avó está a fazer, e manda-lhe palmas, corações, força ou um olá, que aparecem no jogo dela com o nome dele.
- **Como se abre:** todos os jogos → **MAIS PARA FAZER** → **PLATEIA**. Aparece um QR, um código de 4 números e **COPIAR LIGAÇÃO**, para mandar numa mensagem. Cabem **30 pessoas**, em cinco filas; cada uma vê sentadas ao seu lado as 7 mais próximas.
- **Quatro maneiras de ver** (`plateia.html`, sem instalar nada):
  - **na minha sala** (realidade aumentada, botão NA MINHA SALA, em Android): aponta-se o telemóvel para uma mesa ou para o chão, uma argola mostra onde há uma superfície, e um toque põe lá o palco com o boneco, ao vivo. Numa mesa fica com um palmo e meio de altura; no chão, do tamanho de uma pessoa. Dá para andar à volta, mudar de sítio e de tamanho;
  - **telemóvel:** uma janela para o teatro; vira-se o aparelho para olhar em volta (giroscópio) ou arrasta-se o dedo;
  - **óculos de realidade virtual ou cardboard** (WebXR, botão VER COM ÓCULOS): escolhe-se um sinal **olhando para ele 1,2 s** ou com o raio dos comandos dos óculos;
  - **computador:** arrasta-se com o rato.
- **O que sai do computador de quem joga:** 13 pontos do corpo, umas 12 vezes por segundo, a personagem, o nome de quem joga (se o tiver dito em QUEM ÉS?), o jogo e os pontos. **Nunca a imagem da câmara nem o som.** A plateia só existe depois de alguém a abrir, há sempre um aviso no canto a dizer quantos estão a ver, e FECHAR manda toda a gente embora. No registo dos testes não ficam nomes.
- **Palmómetro:** uma barra, igual para todos, que enche com os sinais de quem está a ver e se esvazia sozinha. Quando enche, a plateia fica **AO RUBRO**. Quanta mais gente, mais sinais são precisos, por isso enche-se em conjunto.
- **Realidade aumentada** (`js/plateia-ar.js`): WebXR `immersive-ar`, com `hit-test` para achar as superfícies (só se aceitam as deitadas) e `dom-overlay` para os botões. A sombra mostra onde o palco assenta; se o telemóvel não achar o chão, ao fim de 9 segundos um toque põe o palco à frente. A imagem da câmara do telemóvel fica no telemóvel: a página nem lhe tem acesso.
- **Ensaio** (`?ensaio`, ou *Não tens código?*): um boneco treina sozinho no palco (`js/plateia-ensaio.js`), para experimentar tudo isto sem outra pessoa a jogar.
- **Conforto em VR:** a câmara nunca se mexe sozinha, há uma referência parada (o camarote), nada voa para a cara e os sinais estão a 1,3 m, um pouco abaixo dos olhos.
- **Não atrapalhar quem joga:** os sinais sobem pelo canto do ecrã, com muita gente a mandar sinais só aparece um de cada vez (os outros contam para o palmómetro), a voz só fala da plateia de 15 em 15 segundos e, no ecrã calmo, os sinais não se mexem.
- **Como funciona:** a ligação é a mesma do telemóvel-comando (PeerJS), com várias pessoas ao mesmo tempo. Na plateia, os pontos recebidos voltam a ser o evento `sor-pose`, por isso o boneco é o mesmo do jogo, sem código à parte.
- **Testado** com 25 espectadores a fingir ao mesmo tempo e com aparelhos emulados (IWER): óculos, comandos, mira e realidade aumentada com superfícies inventadas. **Falta experimentar** com um telemóvel, com uns óculos verdadeiros e entre duas casas. No iPhone não há WebXR: vê-se em janela, com o giroscópio. Valores em `PLATEIA` (`config.js`).

### Jogar com óculos de realidade virtual (`js/oculos.js`, `js/oculos-paineis.js`, `js/oculos-ponte.js`)
![Os mesmos jogos vistos de dentro dos óculos](assets/oculos.jpg)

- **Os 13 jogos, o passeio e a sessão guiada, por dentro.** Na Baliza está-se entre os postes, no Muro as paredes vêm contra nós, no Voo está-se dentro do avião de cartão e no Maestro tem-se a orquestra à frente. Não há uma segunda versão de nada: o jogo é o mesmo e trocam-se três coisas.
  - **O corpo:** em vez da câmara, quem diz onde estão os braços são os comandos ou as mãos (*hand tracking*). Com elas e com a posição da cabeça faz-se uma pose com os pontos do MoveNet, que os jogos recebem como se viesse da câmara (o telemóvel já fazia o mesmo).
  - **A vista:** cada jogo continua a mandar na sua câmara; ao desenhar, ela passa a ser um **lugar** (tabela `VISTAS`) e é a cabeça de quem joga que olha à volta.
  - **Os ecrãs:** dentro dos óculos não se vê HTML. Os botões, os pontos, a legenda da voz e as mensagens são pintados em telas e pendurados à frente de quem joga. Carregar num botão do painel carrega no botão verdadeiro da página, por isso o fluxo é o de sempre.
- **Três maneiras de entrar:**
  - **Óculos com comandos** (Quest, Pico…): abrir o jogo com `?oculos` no browser dos óculos e carregar em PÔR OS ÓCULOS.
  - **Óculos de cartão** (um telemóvel Android lá dentro): lê-se o QR do ecrã ÓCULOS VR. O telemóvel mostra o jogo e a **câmara do computador vê os braços**: manda-lhe 13 pontos do corpo, 30 vezes por segundo, pela mesma ligação da plateia. É corpo inteiro em realidade virtual sem comprar nada.
  - **Óculos ligados ao computador:** o botão aparece no mesmo ecrã.
- **Escolher:** apontar e carregar no gatilho, juntar os dedos, ou só ficar a apontar durante 2 s (com óculos de cartão, a olhar durante 1,5 s). **Pausa:** o disco azul em baixo, ou B/Y no comando. **ENDIREITAR** volta a pôr tudo à frente de quem se virou na cadeira (dá uns segundos para olhar em frente). Escolher um jogo com o olhar não muda para onde é a frente.
- **Para ninguém enjoar nem cair:** joga-se sempre **sentado** e só com os braços; o horizonte nunca se inclina e a câmara não treme; quando o jogo anda depressa, as bordas da imagem fecham-se; ao mudar de sítio a imagem apaga-se um instante; na lista, os jogos parados vêm primeiro e os outros dizem **MEXE-SE**.
- **Medidas dos painéis:** letras com 25 *dmm* ou mais (1 dmm = 1 mm visto a 1 m; a Google recomenda 24) e nada a menos de meio metro da cara.
- Os céus pintados dos cenários ocupavam o ecrã todo; nos óculos passam a estar à volta (`SOR.fundoDeEcra` em `js/pincel.js`).
- **Testado** com uns óculos emulados (Meta Quest 3, emulador IWER): um jogador artificial mexeu os comandos e levou os jogos até ao fim, sem erros, com as pontuações de quem joga à frente da câmara. **Falta experimentar com óculos verdadeiros.** Valores em `OCULOS` (`config.js`).

### Passeio de balão: respirar num vídeo 360º (`js/jogos/passeio.js`, `ferramentas/passeio360.js`)
- Subir os braços a **inspirar** e baixá-los a **expirar** é o exercício com que acabam as aulas de ginástica para seniores. Uma argola cresce e encolhe de 8 em 8 segundos; a bola lá dentro é a respiração de quem joga e acende a chama do balão. Não se perde e não há pressa.
- **O vídeo 360º é nosso.** É Viana do Castelo em desenho, ao fim da tarde: Santa Luzia, a ponte Eiffel com o comboio, o Gil Eannes no cais, o casario e as velas do Cabedelo. A voz vai contando o que se vê. O mundo 3D está em `ferramentas/passeio360.js` (vê-se ao vivo em `ferramentas/passeio360.html`) e `ferramentas/filmar_passeio.py` fotografa-o em 360º, imagem a imagem, e junta tudo com o ffmpeg. Dá uma volta fechada: o fim encaixa no princípio.
- **Porquê em vídeo:** são milhares de casas, árvores e ondas, com sombras. Um telemóvel dentro de uns óculos de cartão não as desenhava duas vezes por imagem; um vídeo, qualquer um mostra.
- O vídeo está num `a-videosphere` do A-Frame; o cesto, a chama e o boneco são 3D verdadeiro por cima. Enquanto o vídeo não chega, ou sem internet, fica uma fotografia 360º do mesmo sítio.
- Também está no **modo simples**, e é proposto no fim de uma sessão guiada a quem respondeu CANSADO ou MUITO CANSADO.
- No ecrã, o balão vai rodando para o que a voz conta. Com óculos não roda (enjoava): olha-se para onde se quiser. Valores em `PASSEIO` (`config.js`).

### Demonstração: o jogo a jogar-se sozinho (`js/demonstracao.js`)
- Ver alguém jogar explica mais do que qualquer texto. No ecrã inicial, se **durante um minuto** não aparecer ninguém, passa uma demonstração, como nas máquinas de jogos dos cafés. Levantar uma mão, mexer no rato ou carregar numa tecla traz o jogo de volta.
- Com `?demo` no endereço, começa logo. Serve para mostrar o projeto numa apresentação ou num lar e para **filmar o vídeo do trabalho** (`?demo=muro,baliza,voo&segundos=8`).
- Quem joga é um jogador artificial: vê o que se passa em cada jogo e mexe um corpo inventado, com os pontos do MoveNet. A partir daí é tudo a sério, com as regras de sempre. Não se guardam recordes, moedas nem minutos de exercício, e a câmara não se liga.
- Afina-se em `DEMO` (`config.js`).

### Experimentar o modelo sem câmara (`js/manequim.js`)
- O simulador inventa os pontos do corpo, por isso não experimenta a parte mais delicada: o MoveNet a ver alguém numa imagem. O **manequim** é uma pessoa desenhada, com proporções reais, numa sala. A imagem segue o caminho da câmara verdadeira: vídeo → worker → modelo → poses → jogo.
- Em `?demo&manequim` é o jogador artificial que o mexe. Em `verificar.html`, mostra-se ao modelo em quatro poses e mede-se o erro: se o vê bem e a uma pessoa não, o problema é a luz ou a câmara; se nem a ele o vê, é o computador.
- **O que se mediu** (num computador sem placa gráfica, com só 4 a 5 análises por segundo; um portátil faz umas 30), no nível fácil, com o jogador artificial a mexer o manequim: Muro 10/10 paredes, Chuva 17/17, Voo 16/16 argolas, Baliza 14/14, Maestro 27/27, Salada 33/33, Segue o Ritmo 20/20 com os oito movimentos, Museu sem ser apanhado, Lua e Canoa até ao fim, Vidros 8/8, Mansão 22/25 e 61 faixas da Rua Maluca em minuto e meio, a levantar os joelhos.
- **Nos menus, só com as mãos:** começa-se com as duas mãos no ar (2,8 s) e escolhe-se GESTOS com o braço esquerdo (2,6 s). Depois, 25 de 28 botões ao acaso à primeira, com uma mediana de 3,4 s (2 s são a espera em cima do botão) e nenhum botão errado. Os três que não se conseguiram em 20 s ficam ao centro do ecrã, com a mão à frente do peito: é o que mais interessa experimentar com pessoas.
- **Com mais do que uma pessoa:** nos Bombeiros Malucos, com dois manequins lado a lado, 585 de 590 análises viram os dois e nunca os trocou (28 bichos salvos em duas partidas). No Muro, com alguém a passar para trás e para a frente atrás de quem joga, 10/10 paredes e nenhuma troca de jogador.
- **O que isto mostrou:** num computador lento, quem apontava a horas ao músico do Maestro ouvia muitas vezes "DESAFINOU!", porque a imagem chegava tarde. Agora o Maestro, a Baliza, o Muro e o Museu esperam a **folga** de cada computador (`detetorPose.folga`: o atraso a mais e meio intervalo entre análises, até 240 ms). Com o braço a começar a mexer-se 250 ms antes da batida, o Maestro contava 17 de 26 entradas; com a folga, 23 de 23 (uma partida de cada).

### Níveis na Rua Maluca
- De **20 em 20 faixas** há uma **meta** (faixa aos quadrados com bandeiras). Passar a meta sobe de nível: os veículos ficam 15% mais rápidos. As vidas perdidas não se recuperam.
- Completar o **5.º nível** ganha o jogo. Valores em `config.js` → `ESTRADA.NIVEIS`.
- Depois da pausa automática (jogador fora da câmara) há agora uma contagem 3-2-1 antes de continuar.

### Moedas e surpresas na Rua Maluca (`js/jogos/tesouros.js`)
- As moedas aparecem em **rastos** de 3 a 6 faixas que mostram um caminho; nos rios, só onde se pode pisar. Apanhar um rasto inteiro dá mais 3 moedas.
- **Uma surpresa por tema**, numa faixa segura: **íman** (Primavera, as moedas vêm ter com o jogador), **abóbora** (Outono, rebenta em moedas), **gelo** (Inverno, o trânsito para dentro de cubos de gelo), **escudo** (Verão, aguenta o próximo choque ou queda) e **moedas a dobrar** (Doces).
- O painel mostra as moedas e o tempo que resta a cada poder; a pausa também para esse tempo.
- Valores em `config.js` → `ESTRADA.TESOUROS`.

### Moedas e loja da Garagem (`js/carteira.js`, `js/loja.js`, `js/acessorios.js`)
- **Ganham-se a jogar:** as que se apanham na Rua Maluca, 5 por cada estrela nos outros jogos, 5 na estrada do mapa depois de cada jogo e 30 por cumprir o exercício do dia (`MOEDAS` em `config.js`). Não têm nada a ver com dinheiro.
- **24 acessórios**, de 30 a 200 moedas: 8 chapéus, 8 óculos e 8 coisas para as costas. Servem às 8 personagens e veem-se em todos os jogos, no mapa e no pódio.
- Ao escolher um quadrado, o boneco **experimenta-o** antes de comprar. Um botão compra, veste ou tira.
- São só aspeto: não mudam as regras nem a dificuldade.

### Ranking (`js/ranking.js`, `js/nome.js`, `js/classificacao.js`)
- As **10 melhores pontuações de cada jogo**, com o nome de quem as fez, como na v1, e uma aba GERAL com a soma do melhor resultado de cada jogador em todos os jogos.
- **Dificuldade:** os pontos valem ×1 na fácil, ×1,5 na média e ×2 na difícil, para se poderem comparar na mesma tabela.
- **Nome escrito** com o teclado do computador ou do telemóvel, até 10 letras. O nome da última vez já vem preenchido, por isso quem joga com gestos só tem de pôr a mão em GUARDAR.
- O nome só se pede quando os pontos entram na tabela. Quem já lá está com mais pontos passa à frente, com o botão OUTRO NOME para o caso de ter sido outra pessoa a jogar.
- **As tabelas começam vazias.** Para haver logo alguém para bater, as personagens podem já lá estar com a etiqueta RIVAL: basta dar-lhes pontos em `RANKING.RIVAIS` (`config.js`).
- **Cerimónia** (`js/componentes/podio.js`): os três primeiros dançam num pódio 3D com público e confetes, com a personagem e os acessórios que usavam; o primeiro leva uma coroa.
- Fica tudo guardado neste browser (`localStorage`).

### Modelos 3D glTF (`js/modelos.js`)
- Modelos da Kenney (licença MIT, ver `assets/modelos/LICENCA.txt`): um pinhal e as tendas da feira no horizonte do mapa, tijolos e uma moeda nas paredes do Muro Maluco e bandeiras nas metas da Rua Maluca.
- Carregam-se com o **`GLTFLoader`** do three.js que vem com o A-Frame: cada ficheiro uma só vez, e depois fazem-se cópias.
- `modelos.js` corrige um erro do three.js r184: pedidos simultâneos da mesma imagem deixavam as cópias sem textura.

### Recordes (`js/recordes.js`)
- O melhor resultado de cada jogo, por dificuldade e modo, fica guardado no browser (`localStorage`) e aparece no fim do jogo ("NOVO RECORDE!").

### Ecrã inicial (`js/componentes/festa.js`, `js/letras.js`)
- **Cenário 3D:** as 8 personagens dançam a mesma coreografia num campo com colinas, uma aldeia, um moinho e os carros do jogo a passar.
- **Logótipo em letras 3D**, construídas canto a canto em código (não vêm de nenhuma fonte), com um disco a rodar dentro do O e o "2" num selo em estrela. Saltam ao ritmo da dança.
- O browser só deixa tocar som, falar e pôr a página em ecrã inteiro depois de um clique ou de uma tecla. O ecrã inicial tem um botão **COMEÇAR** (ou Enter) que faz as três coisas de uma vez; quem acompanha o jogador carrega nele.
- Sem rato: as **duas mãos no ar durante 2 s** também passam este ecrã (nesse caso sem som, até alguém clicar). As personagens levantam-nas com o jogador.
- Se o telemóvel se ligar neste ecrã, mostra o botão COMEÇAR e segue para o mapa.

### Preparação antes de cada jogo com o corpo (`js/calibracao.js`)
- **Segurança:** o ecrã lembra sempre que se devem afastar tapetes e móveis e fazer uma pausa se doer ou se houver tonturas. Na primeira vez a voz também o diz, e a preparação espera por ela.
- Antes da contagem aparece o ecrã **PREPARA-TE**: a imagem da câmara em espelho com o esqueleto, a zona central marcada e uma lista que fica verde: **Vejo-te**, **Corpo inteiro** (ou **Os dois braços**, conforme o jogo), **Espaço para os braços** e **Ao centro**.
- Por baixo, a frase do que falta corrigir ("Dá um passo atrás: preciso de ver os teus joelhos", "Chega-te um pouco para a tua esquerda"), com uma seta animada para o lado certo. Uma silhueta mostra onde o jogador deve ficar.
- O corpo que a câmara vê é desenhado com contorno e com a cabeça da personagem escolhida (`js/esqueleto.js`), para se perceber de longe.
- **EXPERIMENTA** (`js/treino.js`): na primeira vez em cada jogo, pede-se à pessoa que faça o movimento uma vez ("levanta um joelho", "abre os braços, como um avião"), com o desenho da pose ao lado. Quando conta, o jogo diz "Isso mesmo!". Quem não conseguir em 10 s joga na mesma, e a voz lembra que o jogo se adapta aos braços. Cada pessoa só treina uma vez cada jogo.
- **Ninguém fica preso:** se a sala for pequena e os joelhos não couberem na imagem, ao fim de 22 s passa-se a jogar **só com os braços**; se faltar outra coisa (por exemplo, quem só mexe um braço), começa-se assim mesmo.
- Com tudo certo durante 1,5 s, o jogo começa sozinho. Quem acompanha pode saltar com **Enter** ou **COMEÇAR JÁ**.
- Se houver alguém colado ao jogador, os braços dos dois confundem-se: o ecrã pede que essa pessoa se afaste um pouco. Se ela não puder, o jogo começa na mesma ao fim de 6 segundos.
- Cada jogo pede o que precisa: a Rua Maluca de pé precisa de ver os joelhos; o Muro Maluco, o corpo todo e espaço para os braços no ar; o Segue o Ritmo, as pernas só se se escolheram movimentos com elas; a Chuva de Coisas e o modo sentado, só os braços.
- Valores em `config.js` → `CALIBRACAO` (confiança mínima, tempo, zona central, distância).
- **Pouca luz** (`js/luz.js`): se a sala estiver escura ou houver uma janela por trás, o aviso diz isso e o que fazer ("Está escuro: acende mais uma luz"), em vez de só "não te vejo". Mede-se o brilho da imagem reduzida a 32×24 px, duas vezes por segundo. É só um conselho: joga-se na mesma. Limiares em `LUZ` (`config.js`), por afinar com uma câmara real.

### Verificar o computador antes de uma sessão (`verificar.html`)
- Em 20 segundos diz se está tudo pronto e o que fazer se não estiver: browser, placa gráfica, câmara, **a que velocidade corre a deteção do corpo neste computador**, que partes do corpo se veem do sítio onde se vai jogar, luz, voz em português, ligação ao telemóvel e à plateia, cópia para jogar sem internet e bateria.
- Usa os mesmos módulos do jogo, por isso mede o que ele vai ter. **COPIAR RESULTADO** dá um resumo em texto, para juntar às notas dos testes.

### O atraso da câmara nos jogos de ritmo (`js/detetor-pose.js`)
- Entre o braço chegar ao sítio e o jogo o saber passam uns 110 ms (câmara, deteção e gesto). O Maestro, a Salada, o Salto à Lua e os Bombeiros descontam-nos (`ATRASO_MS`), para o "NO TEMPO!" ser de quem acertou na batida.
- A parte da deteção varia muito com o computador: mede-se em cada um, e a diferença para o normal (até 150 ms) também se desconta.

### Quando a câmara falha (`js/camara.js`, `js/main.js`)
- O cartão SEM COMANDO diz sempre o que se passa: a ligar, à espera de autorização, bloqueada, ocupada por outra aplicação, desligada. A voz e o ecrã PREPARA-TE dizem o mesmo, em vez de "não te vejo".
- Volta a tentar sozinha quando a câmara fica livre ou quando a internet falha a meio de descarregar o modelo que vê o corpo.
- **Mais do que uma câmara:** botão **OUTRA CÂMARA** no primeiro ecrã ou tecla **C**. A escolha fica guardada.
- Se a deteção encravar (a placa gráfica reiniciou, por exemplo), passa sozinha do Web Worker para a página.

### O computador não adormece (`js/acordado.js`)
- Quem joga com o corpo não toca no teclado: ao fim de uns minutos, o computador escurecia o ecrã a meio do jogo. A página pede ao browser que o mantenha ligado (Screen Wake Lock).
- Ao mudar de separador ou minimizar a janela, o jogo fica em pausa e o som cala-se.

### COMO JOGAR (`js/instrucoes.js`)
- A aba **E MAIS** explica a sessão guiada, o jogo a dois, a plateia, o espelho mágico, o passeio de balão e os óculos VR.
- Uma aba por assunto, em duas filas: em cima o mapa, as moedas e a pausa; em baixo os jogos. Cada uma tem poucas linhas, curtas e com um desenho.
- As linhas acendem-se uma de cada vez: a voz lê-a e o boneco **faz o gesto** em cima do palco. Quem não chega a ver as letras a 2 m fica só a ver e a ouvir.
- O texto muda com a maneira de jogar: de pé, sentado ou com o telemóvel.

### Voz: instruções faladas com legenda (`js/voz.js`, `js/narrador.js`)
- Síntese de voz do browser (Web Speech API, funciona sem internet), em português de Portugal quando há uma voz pt-PT (no Mac, "Joana"; no Windows, "Helia"), um pouco mais devagar do que o normal.
- **O que diz:** o que fazer em cada ecrã; o nome de cada paragem do mapa e como entrar; as correções da preparação; as instruções de cada jogo ao começar; o nome de cada pose do Muro Maluco quando a parede chega; os níveis da Rua Maluca; o resultado no fim; "Não te vejo" na pausa automática.
- **Ajuda quando o jogador não avança:** nos menus com gestos, se o ecrã não muda em 25 s, a voz repete a instrução de forma mais concreta ("põe a mão em cima de um botão e espera dois segundos").
- **Legenda** no fundo do ecrã com a mesma frase, para quem ouve mal ou numa sala com barulho.
- Cada frase tem uma chave e um tempo mínimo entre repetições, para a voz não se tornar cansativa.
- Ligar/desligar: botão do canto (balão), botão **VOZ** na pausa ou tecla **V** (fica guardado no browser).
- As frases estão todas em `narrador.js`, que só escuta os eventos que os outros módulos já emitem.

### Comandos de voz (`js/ouvir.js`)
- Para quem tem dificuldade em levantar o braço ou está longe do ecrã. É uma ajuda a mais: tudo se continua a fazer com a mão, com o rato ou com o telemóvel.
- **Uma regra só, para não haver nada para decorar:** nos menus, diz-se **o que está escrito no botão** ("jogar outra vez", "avó Rosa", "voltar"). A jogar, diz-se **"pausa"**. No mapa, o nome de um jogo leva logo a ele. **"Ajuda"** repete as instruções, em qualquer sítio.
- **Desligados até alguém os ligar**, no botão do microfone (canto do ecrã) ou com a tecla **O**. Com o microfone ligado, o botão tem um anel vermelho e aparece ao lado o que se ouviu: a verde se deu um comando, a cinzento se não.
- **Não é preciso dizer a palavra exata:** "médio" ou "normal" servem para MÉDIA, "cadeira" para SENTADO, e uma letra trocada pelo reconhecimento também passa. Nos menus espera-se um instante, para o reconhecimento acabar de decidir; a jogar, "pausa" é imediato.
- **O jogo não se ouve a si próprio:** tiram-se do que se ouviu os bocados da frase que a voz das instruções está a dizer. O que sobra é da pessoa, por isso pode responder logo a "De pé ou sentado?". Frases compridas (mais de 6 palavras) são conversa e também não contam.
- **Limites:** usa a Web Speech API (`SpeechRecognition`), que existe no Chrome, no Edge e no Safari. No Chrome, o som do microfone é enviado para um serviço da Google para ser reconhecido, por isso precisa de internet e deve-se **avisar os participantes** antes de o ligar. Se o browser já tiver o português instalado para reconhecer no próprio computador, usa-se esse. O jogo não grava nada.
- Falta experimentar com um microfone real e com a música ligada (até agora testou-se com um reconhecedor simulado). Afina-se em `OUVIR` (`config.js`).

### Comando: conduzir inclinando o telemóvel (`js/inclinacao.js`)
- Botão **INCLINAR** no topo do comando: em vez do joystick, conduz-se **inclinando o telemóvel** (acelerómetro, evento `devicemotion`). Um nível de bolha mostra a inclinação.
- A posição em que se segura o telemóvel ao ligar o modo conta como "parado"; tocar no nível volta a pô-la a zero. Funciona deitado na mesa, na mão ou no colo.
- **No mapa** a inclinação faz de joystick. **Na Rua Maluca**, inclinar para um lado muda de coluna (é preciso voltar ao meio antes de mudar outra vez); ▲ continua a avançar.
- Os eixos rodam com o ecrã (telemóvel deitado) e o sinal do iPhone é corrigido. Os sensores só funcionam em HTTPS (GitHub Pages); no iPhone o browser pede autorização.
- O PC sabe quando o modo está ligado e muda o texto de ajuda do mapa. Valores em `config.js` → `COMANDO.INCLINACAO`.

### Som posicional 3D (`js/som-3d.js`)
- Com o componente **`sound`** do A-Frame (`THREE.PositionalAudio`): o som vem de um ponto da cena e ouve-se mais alto perto e do lado onde está.
- **Rua Maluca:** cada comboio perto do boneco leva um som que anda com ele: ouve-se a chegar de um lado, passar e afastar-se.
- **Mapa:** cada paragem tem o seu som (trânsito, batida, chuva, sala de jogos, hélice do avião, claque do estádio, xilofone da orquestra, ondas do mar, cordas em bicos de pés no museu, molas do trampolim, tambores e água a correr na canoa, esponja a chiar no vidro, motor da garagem). Ao conduzir, ouve-se mais a paragem de que o carro se aproxima.
- **Chuva de Coisas:** cada coisa faz "plim" (a bomba chia) do lado onde cai, uma pista de som para quem vê mal.
- Sons sintetizados por nós com `ferramentas/gerar_sons.py` (WAV, para os sons em ciclo não terem cortes). O botão SOM (tecla M) também os desliga. Valores em `config.js` → `SOM.POSICIONAL`.

### Exercício de hoje (`js/progresso.js`)
- Cartão no mapa com os **minutos a jogar com o corpo** e os **movimentos** de hoje, uma barra até ao objetivo diário (10 min) e uma barra por dia da última semana.
- Contam os movimentos reconhecidos (passos e mudanças de coluna, paredes passadas, coisas apanhadas, movimentos repetidos). Com o telemóvel não conta nada, em nenhum jogo: mexer os polegares não é exercício.
- Ao chegar ao objetivo, a voz dá os parabéns (uma vez por dia).
- Os dados ficam só neste browser (`localStorage`). Valor em `config.js` → `PROGRESSO.OBJETIVO_MIN`.

### Evolução ao longo das semanas (`js/evolucao.js`, `evolucao.html`)
- **No jogo**, em Garagem → **A MINHA EVOLUÇÃO** (ou VER EVOLUÇÃO, no cartão do mapa): os dias, minutos e movimentos desta semana, o ponto mais alto a que chegou um braço e os minutos das últimas 8 semanas. A voz compara com a semana anterior.
- **Folha para imprimir** (`evolucao.html`), para mostrar à família ou ao fisioterapeuta: um resumo em palavras, minutos por semana, até onde levanta cada braço, como se sentiu no fim das sessões, os dias em que jogou e a tabela semana a semana. Guarda-se em PDF pelo browser ou descarrega-se em CSV. Mostra de 8 semanas a um ano.
- **Os braços medem-se sozinhos** enquanto se joga: em cada dia fica o ponto mais alto de cada mão (0° caída, 90° à altura do ombro, 180° na vertical), desde que se aguente lá 8 imagens seguidas, para uma leitura errada da câmara não contar. Usa-se o que a câmara viu, sem a ajuda do MEUS BRAÇOS. É uma câmara comum a ver em duas dimensões: serve para ver a tendência, **não é uma medida clínica**, e a folha di-lo.
- `evolucao.html?exemplo` mostra a folha com números inventados, com um aviso por cima, para a apresentar sem esperar semanas.
- Está tudo no `localStorage` deste browser (400 dias) e nada é enviado. Cada pessoa pode ter a sua (ver a seguir).

### Várias pessoas no mesmo computador (`js/pessoas.js`)
- Num centro de dia, ou em casa dos avós, o computador é de todos. Em **QUEM ÉS?** (cartão do mapa, modo simples ou A MINHA EVOLUÇÃO) escolhe-se quem está a jogar ou junta-se uma pessoa nova, até 8.
- **É de cada pessoa:** o exercício de cada dia e a folha de evolução, os MEUS BRAÇOS (já não é preciso medir outra vez), o cansaço da última sessão, a personagem, a dificuldade e se joga de pé ou sentado. O nome assina sozinho no ranking.
- **É de todos:** as moedas, a loja, os recordes e o ranking. Quem não quiser dizer o nome joga SEM NOME, como até aqui.
- **APAGAR** (carrega-se duas vezes) tira a pessoa e o exercício dela. Está tudo neste browser. No registo dos testes só fica que se mudou de pessoa, sem o nome.

### Registo para os testes com utilizadores (`js/registo.js`)
- Durante um teste, o jogo anota (com a hora) as mudanças de ecrã, as zonas visitadas, quanto tempo cada pessoa levou a preparar-se diante da câmara, o início e o fim de cada jogo (duração e movimentos), quando o jogador saiu da imagem ou outra pessoa tomou o lugar dele, a ligação do telemóvel e o som/voz ligados ou desligados.
- **Shift+L** descarrega o registo em CSV (colunas `segundos;hora;tipo;detalhe`; abre no Excel). Nada sai do computador e não se grava imagem.
- Anota também quem saiu de um jogo a meio, os erros do programa, os comandos de voz e a adaptação aos braços.
- **Medidas de cada partida** (`js/fluidez.js`): imagens por segundo e quantas chegaram atrasadas, deteções do corpo por segundo, quanto demora cada deteção e em que parte do tempo o jogador se via. Só conta enquanto se joga. Também aparecem, ao vivo, no painel da tecla **D**.
- **Fazer as contas** (`ferramentas/analise.html`): abre-se com duplo clique e larga-se lá um ficheiro por participante. Mostra o tempo até ao primeiro jogo, o que cada um jogou, quantas vezes a câmara o perdeu e o tempo de preparação, com a média e o desvio padrão, junta as medidas de cada jogo e calcula a nota do SUS a partir das respostas. O resumo descarrega-se em CSV para o relatório. Nada sai do computador.

### Testes automáticos (`ferramentas/testes.html`)
- Abre o jogo no simulador e confirma, em segundos, as regras que não se podem estragar: reconhecer as poses (perto, longe e fora do centro), um movimento = uma ação, quem é o jogador quando há mais gente, os avisos do PREPARA-TE, a folga nos computadores lentos, o EXPERIMENTA, os comandos de voz e as mãos que tremem.
- Corre-se depois de mudar alguma coisa em `js/`: `python3 servidor.py` e abrir `http://localhost:8000/ferramentas/testes.html`. Não mexe nas moedas, nos recordes nem nas pessoas deste browser.

### Créditos
- Céu 360º: "Kloofendal 48d Partly Cloudy (Pure Sky)", Poly Haven, CC0.
- Fonte `ARCADE_N.ttf`, imagens das poses, sons (`assets/sons/*.mp3`) e as regras do Segue o Ritmo: da v1.
- Sons do som posicional (`assets/sons/3d/`): sintetizados por nós (`ferramentas/gerar_sons.py`).
- Modelos 3D glTF: Kenney, "Starter Kit 3D Platformer" e "Starter Kit Racing" (MIT), em `assets/modelos/`.
- Modelo que vê o corpo: MoveNet MultiPose Lightning, da Google (Apache 2.0), a partir da conversão de Vladimir Mandic ([human-models](https://github.com/vladmandic/human-models), MIT); a redução para 8 bits é nossa.
- A-Frame (MIT), ml5.js (MIT), PeerJS (MIT) e qrcode-generator de Kazuhiko Arase (MIT).

---

## O que falta

### Urgente
1. **Testar com a câmara real e pessoas.** Até agora testou-se no simulador (um jogador artificial levou os 13 jogos até ao fim nas três dificuldades, de pé, e na média, sentado) e com o MoveNet verdadeiro a ver um manequim (em 3D, dos 2 aos 5 m, e desenhado, a jogar os 13 jogos). É preciso afinar em `config.js`:
   - `MARGEM_JOELHO`, para a deteção do joelho (mais baixo = basta levantar menos a perna);
   - `LIMIAR_COLUNA`, para o passo lateral;
   - a dificuldade (velocidades dos veículos);
   - no Muro Maluco: `MURO.MARGEM_SILHUETA`, `MURO.CONFIRMAR_MS`, `MURO.ABERTURA_MAX` e os BPM de cada dificuldade;
   - na preparação: `CALIBRACAO.ESPACO_BRACOS`, `CENTRO_MAX` e `OMBROS_MAX`.
2. **Fazer commits progressivos**, um por passo. É requisito do enunciado.

### Passos de desenvolvimento
3. **Testar com o telemóvel e a câmara reais**, em casa e na rede da universidade. Afinar `MUNDO.VEL_GESTOS`, `MUNDO.TEMPO_PARADO_MS` e `AFASTAMENTO_BRACO_LADO` em `config.js`.
4. Afinar `MENU.ALCANCE` em `config.js` com a câmara real (até onde é preciso esticar os braços para o cursor chegar às pontas do ecrã).
5. *(Opcional)* Trocar os veículos de formas simples (`js/jogos/veiculos.js`) por modelos glTF.
6. Afinar com a câmara real `CHUVA.RAIO_APANHAR` e `CHUVA.ALTURA_MIN_MAO`, e no Segue o Ritmo `RITMO.SEGURAR_MS` e os tempos de cada dificuldade.
7. Experimentar o modo INCLINAR num telemóvel real (Android e, se houver, iPhone) e afinar `COMANDO.INCLINACAO.ANGULO_MAX`.
8. Experimentar os **comandos de voz** com um microfone real e a música ligada, e **MEUS BRAÇOS** com quem não levante bem os braços (`OUVIR` e `AMPLITUDE` em `config.js`).
9. Experimentar a **PLATEIA** com um telemóvel noutra rede e, se houver, com óculos VR ou um cardboard: se a ligação se faz, o atraso e se os sinais ficam a uma altura cómoda.
    Fazer o mesmo com **ÓCULOS VR**: ver se os braços respondem, se se lê bem e se algum jogo enjoa (`OCULOS` em `config.js` e `VISTAS` em `oculos.js`).
10. Experimentar com **duas pessoas** o jogo a dois (`BOMBEIROS` em `config.js`) e o **espelho mágico** (`ESPELHO`): se os chapéus e as asas assentam bem e se os dois se veem à mesma distância.
11. Fazer uma **sessão guiada** inteira com uma pessoa e ver se o ritmo dos exercícios é confortável (`AULA.EXERCICIOS` e `AULA.BPM`) e se os avisos de pouca luz aparecem quando devem (`LUZ`).
12. Preparar o computador da apresentação para o caso de a internet falhar (ver "Se a internet falhar").
13. Ouvir a voz no computador da apresentação: se não houver voz pt-PT instalada, o browser usa outra (pt-BR ou a de omissão).

### Entrega
14. **Testes com utilizadores:**
   - definir tarefas e questionário (as contas fazem-se em `ferramentas/analise.html`);
   - fazer sessões com 5 a 8 pessoas;
   - analisar os resultados com as **heurísticas de usabilidade VR/AR da Nielsen Norman Group**.
15. **Relatório de 6 a 10 páginas.**
16. **Vídeo de 30 a 60 s.**

---

## Estrutura do código

```
index.html               cena A-Frame + menus + HUD (os scripts carregam por ordem no <head>;
                         os que precisam dos elementos da página, no fim do <body>)
comando.html             comando no browser do telemóvel (volante + botões)
plateia.html             a plateia: teatro 3D/VR para quem está longe ver o jogo e mandar palmas
verificar.html           diz se o computador está pronto para uma sessão de testes ou para a apresentação
teste-ligacao.html       teste da ligação telemóvel ↔ PC (QR, código, atraso)
servidor.py              servidor local sem cache
sw.js                    service worker: guarda uma cópia do jogo para quando a internet falhar (registado em js/sem-rede.js)
css/hud.css              camadas 2D do jogo: painel, legendas, miniatura da câmara, debug
css/mensagens.css        animações das mensagens de banda desenhada
css/simples.css          modo simples: cartões grandes e letras maiores
css/menu.css             ecrãs do menu e cursores das mãos
css/letras.css           contorno redondo das letras (PC e telemóvel)
css/ranking.css          ranking, nome e fim do jogo
css/loja.css             loja da Garagem
css/plateia.css          ecrã PLATEIA e sinais de quem está a ver (no jogo)
css/plateia-vr.css       a página da plateia
css/demonstracao.css     demonstração: a faixa com o nome de cada jogo
css/oculos.css           ecrãs MAIS PARA FAZER e ÓCULOS VR
css/instrucoes.css       ecrã COMO JOGAR
assets/                  céu 360º, fonte arcade e imagens das poses (v1), ícone da página e moeda (SVG)
js/config.js             TODAS as constantes (tempos em ms, limiares, dificuldades, trânsito)
js/utils.js              dist / lerp / aleatório (substitutos do p5)
js/camara.js             webcam
js/manequim.js           uma pessoa desenhada em frente de uma câmara a fingir, para experimentar o modelo (?demo&manequim)
js/detetor-pose.js       ml5 bodyPose → evento 'sor-pose' no document
js/detetor-trabalhador.js  a deteção num Web Worker, fora da página
js/desempenho.js         ritmo de desenho certo e resolução da cena conforme o computador
js/poses.js              analisarPose + verificarPose (regras da v1) + modos de controlo
js/gestos.js             DetetorGestos (pose → gesto) e SeletorColuna (posição → coluna)
js/simulador.js          poses falsas (?simular)
js/componentes/avatar-pose.js   boneco 3D (componente A-Frame)
js/componentes/avatar-animacoes.js  animações do boneco (quedas, impacto, festejos)
js/componentes/palco-escolha.js  palco 3D dos ecrãs de escolha (fundo, pódio e plataforma dos carros)
js/componentes/festa.js  cenário do ecrã inicial: personagens a dançar e logótipo
js/componentes/duelo.js  cenário do "Como queres jogar?": corpo contra telemóvel
js/componentes/podio.js  cerimónia do ranking: pódio, público e confetes
js/vista.js              empresta a câmara, o céu e a luz da cena a um ecrã ou jogo e devolve tudo no fim
js/letras.js             letras 3D do logótipo
js/pincel.js             objetos 3D com formas simples e fundos animados dos menus
js/personagens.js        as 8 personagens: cores, cabeça e adereços
js/retratos.js           fotografias dos modelos 3D para os cartões e o painel
js/selecao.js            ecrãs de escolha da personagem e do carro; abre o cenário 3D de cada menu
js/movimentos.js         ecrã de escolha dos movimentos do Segue o Ritmo
js/instrucoes.js         ecrã COMO JOGAR: abas lidas em voz alta e demonstradas pelo boneco
js/ranking.js            melhores pontuações de cada jogo, com nomes (localStorage)
js/nome.js               pede o nome no fim de um jogo, quando os pontos entram no ranking
js/classificacao.js      ecrã do ranking: abas, lista e pódio
js/carteira.js           moedas do jogador (localStorage)
js/loja.js               loja da Garagem: experimentar, comprar e vestir
js/acessorios.js         os 24 acessórios: modelo, preço e encaixe em cada personagem
js/publico.js            público de bancada: centenas de pessoas numa só malha
js/esqueleto.js          desenha o corpo que a câmara vê (miniatura, menus e PREPARA-TE)
js/mensagens.js          mensagens de banda desenhada (POW!, SPLASH!, faixa de nível…)
js/fim.js                cartões com o resultado no fim de cada jogo
js/lista.js              ecrã TODOS OS JOGOS: atalho do mapa para qualquer jogo, com o melhor resultado de cada um
js/simples.js            MODO SIMPLES: quatro jogos, letras maiores e pausas para descansar
js/circuito.js           vários jogos seguidos: CIRCUITO e SESSÃO GUIADA
js/plateia.js            a plateia, do lado do jogo: código, envio dos pontos do corpo e sinais que chegam
js/plateia-vr.js         o teatro virtual, do lado de quem vê (telemóvel, óculos VR ou computador)
js/plateia-ar.js         NA MINHA SALA: o palco em cima da mesa ou no chão, em realidade aumentada
js/plateia-ensaio.js     um boneco a treinar sozinho, para ver a plateia sem código
js/demonstracao.js       o jogo a jogar-se sozinho (?demo, ou no ecrã inicial quando não aparece ninguém)
js/oculos.js             jogar com óculos VR: sessão WebXR, corpo a partir das mãos, lugar da câmara em cada jogo, conforto
js/oculos-paineis.js     os botões, os pontos, a legenda e as mensagens, em 3D, para dentro dos óculos
js/oculos-ponte.js       óculos de cartão: o computador vê o corpo e manda-o ao telemóvel
js/plateia-comum.js      o que os dois lados têm de saber (pontos do corpo e sinais)
js/treino.js             EXPERIMENTA: o movimento de cada jogo, antes da primeira partida
js/acordado.js           o ecrã não se apaga a meio do jogo; pausa quando a página fica escondida
js/jogos/estrada.js      mini jogo Rua Maluca (componente A-Frame 'jogo-estrada')
js/jogos/estrada-temas.js  temas de cada nível da Rua Maluca (chão, rio, plantas, partículas)
js/jogos/tesouros.js     moedas e surpresas da Rua Maluca
js/corpo-comando.js      "corpo" gerado pelo telemóvel (polegares = braços) para os jogos de corpo
js/jogos/fundir.js       junta as formas paradas numa só malha, liberta memória e liga as sombras da Rua Maluca
js/jogos/veiculos.js     modelos dos veículos e do comboio (three.js)
js/jogos/carros.js       os 6 carros do mapa: modelo e condução
js/jogos/mundo.js        mapa com o carro (componente A-Frame 'mundo-menu'), colisões, fumo, marcas
js/jogos/mundo-cenario.js  árvores e arbustos, terreno à volta, marcas dos pneus e mini-mapa
js/jogos/mundo-vida.js   o que se mexe no mapa: comboio, moinho, animais, balões, moedas
js/jogos/muro.js         mini jogo Muro Maluco (componente A-Frame 'jogo-muro')
js/jogos/estudio.js      cenário do Muro Maluco: concurso de televisão com piscina
js/jogos/chuva.js        mini jogo Chuva de Coisas (componente A-Frame 'jogo-chuva')
js/jogos/feira.js        cenário da Chuva de Coisas: a feira, a barraca e as garras
js/jogos/premios.js      as coisas que caem e os efeitos (papelinhos, anéis, números)
js/jogos/ritmo.js        mini jogo Segue o Ritmo (componente A-Frame 'jogo-ritmo')
js/componentes/espelho.js  espelho mágico: realidade aumentada e fotografia
js/jogos/bombeiros.js    jogo a dois Bombeiros Malucos (componente A-Frame 'jogo-bombeiros')
js/jogos/quartel.js      cenário dos Bombeiros Malucos: rua, prédio, rede e carro
js/jogos/aula.js         aquecimento e alongamentos da sessão guiada (componente A-Frame 'jogo-aula')
js/jogos/passeio.js      passeio de balão: respirar num vídeo 360º (componente A-Frame 'jogo-passeio')
js/jogos/jardim.js       cenário da sessão guiada: aula de ginástica no jardim
js/jogos/jogo-corpo.js   o que é igual nos jogos de corpo: contagem, pausas e painel
js/jogos/voo.js          mini jogo Voo das Argolas (componente A-Frame 'jogo-voo')
js/jogos/aviao.js        o avião de cartão, com os braços do boneco como asas
js/jogos/ilhas.js        cenário do Voo: céu, mar, ilhas, balões, nuvens, pista e meta
js/jogos/baliza.js       mini jogo Baliza Maluca (componente A-Frame 'jogo-baliza')
js/jogos/estadio.js      cenário da Baliza: relvado, bancadas cheias, baliza com rede e a bola
js/jogos/maestro.js      mini jogo Maestro Maluco (componente A-Frame 'jogo-maestro')
js/jogos/coreto.js       cenário do Maestro: palco com arcos de luz, pedestais e os cinco instrumentos
js/jogos/salada.js       mini jogo Salada Maluca (componente A-Frame 'jogo-salada')
js/jogos/praia.js        cenário da Salada: bar de sumos na praia, com o mar e as ilhas do Voo ao fundo
js/jogos/frutas.js       fruta que se abre ao meio, lixo, rasto das espadas, manchas de sumo e liquidificador
js/jogos/museu.js        mini jogo Museu Maluco (componente A-Frame 'jogo-museu')
js/jogos/galeria.js      cenário do Museu: corredor que nunca acaba, peças expostas, luar e o dinossauro
js/jogos/lua.js          mini jogo Salto à Lua (componente A-Frame 'jogo-lua')
js/jogos/subida.js       cenário do Salto à Lua: o céu do jardim ao espaço, os trampolins e a Lua
js/jogos/canoa.js        mini jogo Canoa Maluca (componente A-Frame 'jogo-canoa')
js/jogos/rio.js          cenário da Canoa: rio às curvas com cascatas, selva, canoas e o que se encontra na água
js/jogos/vidros.js       mini jogo Limpa-Vidros Maluco (componente A-Frame 'jogo-vidros')
js/jogos/casarao.js      cenário da Mansão Maluca: salas, móveis, luz das lanternas, fantasmas e morcegos
js/jogos/mansao.js       mini jogo Mansão Maluca (componente A-Frame 'jogo-mansao')
js/jogos/predio.js       cenário do Limpa-Vidros: prédio visto de dentro, cidade, sujidade do vidro, gato e pombo
js/jogos/arcada.js       cenário do Segue o Ritmo: sala de jogos, ecrã gigante e cartas
js/audio.js              som: efeitos, música da v1 e música com ritmo (Web Audio API)
js/modelos.js            carregamento e cópias de modelos glTF
js/recordes.js           melhores resultados (localStorage)
js/ecra-inteiro.js       botão e tecla F de ecrã inteiro (página toda)
js/escala.js             a interface cresce com o ecrã, para se ler de longe
js/amplitude.js          adaptar o jogo até onde a pessoa consegue levantar cada braço
js/ouvir.js              comandos de voz (reconhecimento de fala); botão do microfone e tecla O
js/voz.js                voz (síntese de fala pt-PT) com legenda; botão e tecla V
js/narrador.js           o que a voz diz em cada momento (escuta os eventos do jogo)
js/calibracao.js         ecrã PREPARA-TE antes de cada jogo com o corpo
js/luz.js                avisa quando há pouca luz ou contraluz
js/som-3d.js             som posicional com o componente sound do A-Frame
js/progresso.js          exercício de hoje e da semana (cartão no mapa, localStorage)
js/pessoas.js            quem está a jogar: cada pessoa com a sua evolução e os seus braços
js/calmo.js              ECRÃ CALMO: sem tremores nem clarões fortes (css/calmo.css)
js/evolucao.js           contas e gráficos da evolução ao longo das semanas (ecrã e folha)
evolucao.html            folha de evolução para imprimir
js/fluidez.js            imagens e deteções por segundo em cada partida (vai para o registo)
js/registo.js            registo da sessão para os testes (Shift+L descarrega o CSV)
js/inclinacao.js         modo INCLINAR do comando (acelerómetro do telemóvel)
assets/sons/3d/          sons do som posicional (WAV, gerados por ferramentas/gerar_sons.py)
ferramentas/gerar_sons.py  script Python que sintetiza esses sons (não faz parte do jogo)
ferramentas/passeio360.js  o mundo 3D do vídeo 360º (ao vivo em passeio360.html; filmar_passeio.py faz o vídeo)
ferramentas/testes.html    testes automáticos: abre o jogo no simulador e confirma as regras principais
ferramentas/analise.html   junta os registos dos testes (CSV) e faz as contas: tempos, partidas, SUS (não faz parte do jogo)
assets/sons/             sons da v1
assets/modelo/           o modelo que vê o corpo (MoveNet, Apache 2.0) e respetiva licença
assets/modelos/          modelos glTF da Kenney (MIT) e respetiva licença
js/escolha.js            ecrã inicial: gestos (braço esquerdo de lado) ou comando (QR + código)
js/menu.js               ecrãs do menu e cursores das mãos (hover de 2 s)
js/comando-ligacao.js    ligação PC ↔ telemóvel (PeerJS), com sinal de vida
js/comando.js            lógica da página do comando (joystick, botões, layouts, envio 20×/s)
css/comando.css          aspeto da página do comando
js/main.js               arranque, fluxo entre menus e jogos, HUD
```

**Comunicação entre módulos.** Os módulos falam por eventos no `document`, sem dependerem uns dos outros:
- `sor-pose` — nova deteção do corpo;
- `sor-hud` — estado do jogo para o HUD;
- `sor-flash` — mensagem grande no ecrã (`{ texto, tipo, pos, lado }`, ver `mensagens.js`);
- `sor-comando` — mensagem do telemóvel (joystick, botões);
- `sor-comando-ligado` / `sor-comando-desligado` — o telemóvel ligou-se ou desligou-se;
- `sor-personagem` / `sor-carro` — mudou a personagem ou o carro escolhido;
- `sor-mundo` — o carro chegou a uma paragem, entrou nela ou buzinou;
- `sor-som` — pedir um efeito sonoro (`{ nome }`); `sor-som-mudou` — o som foi ligado/desligado;
- `sor-pedir-pausa` — um jogo de corpo pede a pausa (pausa automática longa);
- `sor-ecra` — mudou o ecrã do menu (`{ id }`);
- `sor-voz` — pedir uma frase à voz (`{ texto, chave, prioridade }`); `sor-voz-mudou` — a voz foi ligada/desligada;
- `sor-voz-fala` — a voz começou (`{ texto }`) ou acabou (`{ texto: null }`) uma frase; `sor-ajuda` — alguém pediu ajuda;
- `sor-erro` — um componente falhou num frame (o jogo continua; fica escrito no registo da sessão);
- `sor-movimento` — um movimento do corpo reconhecido por um jogo (conta para o exercício de hoje);
- `sor-moedas` — mudou o total de moedas (`{ total, mais }`); `sor-poderes` — poderes ligados na Rua Maluca;
- `sor-ranking` — a tabela das pontuações mudou.

**Convenções:**
- código e comentários em português;
- todos os tempos em milissegundos;
- sem ferramentas de build: HTML, CSS e JS simples.
