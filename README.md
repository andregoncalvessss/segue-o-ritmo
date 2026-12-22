# Segue o Ritmo 2

Trabalho de Interação e Experiência do Utilizador (Mestrado em Engenharia Informática).
É uma aplicação **A-Frame** controlada pelo corpo através da webcam: o **MoveNet** do **ml5.js** deteta a pose, sem p5.js.
É a v2 de [segueoritmo](https://github.com/andregoncalvessss/segueoritmo), feito em p5.js.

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
| `?simular` | **Sem câmara**: as teclas 0–9 escolhem a pose (8 e 9 = braço esquerdo ou direito para o lado), A marcha, ← → mudam de coluna, 3 = mãos no ar |
| `?dificuldade=facil` / `dificil` | Valor inicial da dificuldade (também se escolhe no menu) |
| `?sentado` | Começa no modo sentado (também se escolhe no menu) |
| `?janela` | O botão COMEÇAR não põe a página em ecrã inteiro (útil a desenvolver) |

Teclas de desenvolvimento:
- **D** — painel de debug
- **S** — alternar entre de pé e sentado
- **R** — recomeçar depois do fim do jogo
- **P** ou **Esc** — pausar / continuar (útil para quem acompanha o jogador)
- **M** — ligar / desligar o som
- **V** — ligar / desligar a voz (instruções faladas)
- **F** — ecrã inteiro (também há um botão no canto superior direito)
- **Enter** — no ecrã inicial, começa; no ecrã PREPARA-TE, salta a preparação

O `servidor.py` é o `http.server` do Python, mas sem cache: cada alteração aparece logo ao recarregar.

---

## O que está feito

### Passo 1: base (câmara, poses, boneco)
- Câmara ligada com `getUserMedia` e MoveNet através do ml5 1.5.1, **sem p5**.
  - Atenção: é obrigatório definir `video.width`/`height`, senão os keypoints saem todos a 0.
- `poses.js`: as regras de `verificarPose` da v1, mais as poses novas (joelhos e braços).
- `gestos.js`: um gesto só conta se a pose se mantiver **120 ms**. Depois disso, o jogador tem de voltar à posição neutra durante 100 ms antes de o gesto voltar a contar. Tudo medido em milissegundos.
- `avatar-pose.js`: boneco 3D estilo brinquedo que imita o jogador. Os ossos têm comprimento fixo e a profundidade é estimada pelo encurtamento na imagem.
- Simulador de poses (`?simular`) para trabalhar sem câmara.

### Passo 2: mini jogo "Rua Maluca" (atravessar a estrada)
- **Controlos:**
  - Levantar um joelho avança uma faixa. No modo sentado, levantar um braço.
  - Passo para o lado (ou inclinar o tronco) escolhe uma de 3 colunas. Tem calibração do centro e histerese.
- **Faixas:**
  - **Estradas** com carros, camiões e motas. Cada veículo tem a sua velocidade e trava atrás do da frente.
  - **Ciclovias**, com símbolo de bicicleta no chão, onde só andam bicicletas.
  - **Linhas de comboio**: o sinal pisca 1,6 s antes e o comboio passa a 30 m/s.
  - **Rios**: só se pisa nos nenúfares, e há sempre um caminho possível.
- **Regras:**
  - 3 vidas, sem limite de tempo.
  - Cair à água devolve o boneco à última margem segura.
  - Se o jogador sair da câmara, o jogo pausa sozinho.
  - Antes de começar há uma contagem 3-2-1.
- **Visual:**
  - Câmara alta e na diagonal.
  - Céu 360º (Poly Haven, CC0).
  - Luzes nos veículos, postes de luz e árvores.
  - **Relevo:** a relva fica acima da estrada, dos carris e da água (`ALTURAS` em `config.js`), com lancil ou margem na fronteira; o boneco desce e sobe com o chão.
  - **Sombras projetadas** pelo sol da cena, só neste jogo e sem mudar as luzes (`SOMBRAS_REAIS`). No telemóvel ficam as sombras simples, mais leves.
  - **Desempenho** (`js/jogos/fundir.js`): tudo o que está parado numa faixa é fundido numa só malha, com a cor nos vértices, e cada faixa apagada liberta a sua memória gráfica. Os shaders são preparados antes da partida, para o jogo não parar quando aparece o primeiro rio ou comboio. O mapa usa a mesma fusão, em blocos de 14 m.
  - A deteção do corpo corre num Web Worker (`js/detetor-trabalhador.js`), fora da página, e só analisa imagens novas da câmara: o jogo não pára enquanto o modelo trabalha. Se o browser não suportar, corre na página.
  - `js/desempenho.js` mantém 60 desenhos por segundo certos em ecrãs de 120 Hz (sobra placa gráfica para a deteção) e baixa um degrau a resolução da cena 3D se o computador não acompanhar.
- **Níveis cada vez mais difíceis** (tabela `ESTRADA.NIVEIS.PROGRESSAO` no `config.js`): a cada nível há menos nenúfares (de 2 até 1–2), nenúfares que **afundam** de vez em quando (com um anel vermelho a avisar e a tremer antes), mais faixas de rio (até 4) e de estrada seguidas, mais trânsito, comboios mais frequentes e com menos aviso, e menos relva para descansar. O nenúfar do caminho garantido nunca afunda. As faixas depois de cada meta já vêm com a dificuldade do nível seguinte.
- **Visual**: água dos rios a correr (riscas que andam com a corrente) e espuma nas margens, árvores e arbustos variados (os mesmos do mapa), tufos de relva e flores, e partículas: poeira a cada salto, salpicos ao cair à água, estrelas num choque e confettis ao subir de nível.
- **Um tema por nível** (`js/jogos/estrada-temas.js`), que muda na meta: 🌸 Primavera → 🍂 Outono → ❄️ Inverno (neve, rio gelado com blocos de gelo, pinheiros com neve e bonecos de neve) → 🔥 Verão escaldante (areia, rio de **lava** com pedras, catos e palmeiras) → 🍭 Terra dos Doces (rio de chocolate com bolachas, chupa-chupas e algodão-doce). Cada tema tem as suas partículas no ar (pétalas, folhas, neve, brasas, granulado), a sua cor de nevoeiro, a sua estrada (alcatrão gelado, escaldante, de chocolate) e as suas bermas (montes de neve, folhas, pedrinhas, rebuçados). No Inverno os carros têm neve no tejadilho; na lava rebentam bolhas. Cada tema tem também adereços próprios (canteiros e bancos; abóboras e fardos; iglus e cristais; vulcões e guarda-sóis; donuts e queques). Em cada meta, uma placa ao lado da passagem anuncia o tema seguinte ("A SEGUIR: Inverno ❄️"). As regras não mudam: lava, gelo e chocolate são "rio".
- **Painel do jogo** (estilo do logótipo, com rebordo branco para se destacar do fundo): em cima à esquerda, o nível com a cor do tema e as vidas; ao centro, uma mini estrada em que o boneco avança até ao medalhão do próximo nível, com três estrelas que acendem pelo caminho. A dica do gesto esconde-se depois das primeiras faixas e volta se o jogador ficar parado.
- **Vidas**: corações desenhados (SVG) que batem; ao perder uma vida o coração parte-se e o ecrã pisca a vermelho; a última vida bate mais depressa; ao recomeçar o jogo, os corações voltam com um salto. As 3 vidas são para o jogo todo: passar de nível não recupera nenhuma.
- Todos os valores do jogo estão em `js/config.js`.

### Passo 3 (parte 1): menus controlados pelas mãos
- **Fluxo:** Início → Escolha → Mapa → paragem (Garagem: dificuldade → modo; Instruções; Rua Maluca → jogo → fim).
- **Mãos como cursor:** cada pulso controla um cursor no ecrã, em espelho. Manter a mão num botão durante **2 s** ativa-o; o anel do cursor e uma barra no botão mostram o progresso. Depois de ativar, essa mão só volta a contar quando sair do botão. O rato também funciona.
- Com os braços em baixo, os cursores ficam no fundo do ecrã, longe dos botões: é preciso levantar a mão para escolher.
- A câmara liga logo ao abrir a página, para os menus já funcionarem com as mãos.
- **Estilo:** ecrãs de menu como a v1 (fonte arcade, botões brancos com contorno preto), com o boneco ao lado a imitar o jogador. A pausa e o fim usam letras em blocos coloridas.

### Escolha inicial: gestos ou comando
- Depois do ecrã inicial (COMEÇAR), o jogo pergunta **"COMO QUERES JOGAR?"**:
  - **Esquerda, SEM COMANDO:** mostra a câmara com o esqueleto. Esticar o **braço esquerdo para o lado** durante 1,5 s escolhe jogar com gestos (no simulador, tecla 8). Clicar no cartão também escolhe.
  - **Direita, COM COMANDO:** um **QR** e um **código de 4 números**. Quando o telemóvel se liga, o jogo passa sozinho para o modo comando. Se o telemóvel se desligar, o jogo volta a este ecrã (o código continua o mesmo).
- Os dois modos levam ao **mapa**.

### Mapa: o mundo 3D com o carro (`js/jogos/mundo.js`)
- Uma ilha vista de cima, com uma estrada e cinco paragens com placa e adereço: **Instruções**, **Garagem** (dificuldade e modo de pé ou sentado), **Rua Maluca**, **Muro Maluco** e **Chuva de Coisas**.
- O carro é vermelho e leva o boneco ao volante.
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
- **Mini-mapa** no canto: estrada, lago, árvores, paragens com ícone, o carro (seta) e a paragem atual realçada com o nome.
- Afinar em `MUNDO` no `config.js`: `PLANTAS`, `LIMITES`, `CAMARA_DESLOCAMENTO`, `CAMARA_FOCO_FRENTE`, `CAMARA_FOV` e `NEVOEIRO`.

### Muro Maluco e Chuva de Coisas só com o telemóvel (`js/corpo-comando.js`)
- Com **comando**, estes jogos jogam-se **só com o telemóvel**, sem câmara. Está pensado para jogar **sem olhar** para o telemóvel, por exemplo com o jogo num cardboard.
- **Cada polegar é um braço** do boneco (ecrã "braços" no telemóvel): metade esquerda = braço esquerdo, metade direita = braço direito. O joystick aparece onde o polegar toca. Arrastar para cima = braço no ar; para fora = braço de lado; largar = braço em baixo.
- O telemóvel **vibra** quando o braço muda de zona (baixo · lado · cima), quando a pose fica certa (Muro), quando se apanha uma coisa (Chuva), num PERFEITO/COMBO e quando se falha.
- O telemóvel gera um "corpo" no mesmo formato da câmara (keypoints do MoveNet), por isso o boneco e as regras dos jogos são os mesmos. Enquanto isso, as poses da câmara são ignoradas. Com o telemóvel só há braços: usam-se as regras do modo sentado.
- Ao telemóvel com teclado (para testar no PC): Q/W/E = braço esquerdo em baixo/lado/cima; I/O/P = braço direito.

### Tudo funciona nos dois modos
- **Ecrãs de botões** (garagem, instruções, fim, pausa): com gestos usam-se com a mão (hover de 2 s). Com comando, o telemóvel mostra os **mesmos botões como lista** e carregar num deles carrega no botão do ecrã.
- **Rua Maluca com comando:** ▲ avança e ◀ ▶ mudam de coluna. Começa logo com a contagem, sem esperar pela posição do corpo.
- **Pausa:** botão ❚❚ no telemóvel, ou as **duas mãos no ar durante 2 s** com gestos. Tem CONTINUAR (com uma contagem 3-2-1) e SAIR (volta ao mapa).
- **Fim do jogo:** JOGAR OUTRA VEZ ou MAPA.
- Se o telemóvel se desligar, o jogo volta à escolha inicial.

### Comando no telemóvel
- `comando.html`: abre-se no **browser do telemóvel**, sem instalar nada. Estilo consola: telemóvel **deitado**, fundo escuro, botões redondos grandes. Se o telemóvel estiver na vertical, aparece "Roda o telemóvel".
- O **jogo decide o ecrã do comando** com mensagens `layout`:
  - `conduzir`: joystick à esquerda (aparece onde o dedo toca), ENTRAR e BUZINA à direita;
  - `rua`: ◀ ▶ para mudar de coluna e ▲ para avançar;
  - `lista`: botões com texto, por exemplo CONTINUAR e SAIR DO JOGO na pausa.
- Há sempre um botão de pausa no canto. No computador testa-se com as setas, o Enter e o Espaço.
- `teste-ligacao.html`: página de teste no PC com o QR, o código, o joystick e os botões recebidos, o atraso de ida e volta, e botões para mudar o ecrã do comando.
- Ligação direta (WebRTC) com **PeerJS 1.5.5**. O servidor gratuito do PeerJS só serve para os aparelhos se encontrarem. Todo o código da ligação está em `js/comando-ligacao.js`, para ser fácil trocar por outra (Firebase, MQTT…).
- O QR aponta sempre para o comando no GitHub Pages, porque o telemóvel não chega ao `localhost` do PC. O PC pode estar em `localhost` na mesma.
- Um "sinal de vida" a cada segundo deteta quando o outro lado se desliga (em cerca de 4 s).

### Modo comando: câmara desligada
- Quando o telemóvel se liga, a **câmara desliga-se de verdade** (a luz apaga-se e o portátil deixa de correr o MoveNet). O boneco fica em descanso e mexe-se pelo comando (salta com ▲, muda de coluna com ◀ ▶).
- Se o telemóvel se desligar, o jogo volta à escolha inicial e a câmara liga-se outra vez (sem pedir de novo a permissão).
- Exceção: o **Muro Maluco** e a **Chuva de Coisas** jogam-se com o corpo, por isso a câmara liga-se só durante esses jogos; o telemóvel serve para pausar.

### Ecrã inteiro
- O botão de ecrã inteiro do A-Frame punha em ecrã inteiro só o `<canvas>`, e o HTML por cima (vidas, menus, QR) desaparecia. Na 1.8 o componente chama-se `xr-mode-ui` (o `vr-mode-ui` era ignorado): agora está desligado.
- Há um botão próprio (canto superior direito) e a tecla **F**, que põem em ecrã inteiro a **página toda**.

### Som (`js/audio.js`)
- Web Audio API, sem bibliotecas. Efeitos da v1 (clique, acerto, erro, pontuação) e efeitos gerados na hora (passo, buzina, sino do comboio, splash, contagem, parede…).
- Música da v1 (`somdefundo.mp3`) no mapa, nos menus e na Rua Maluca; baixa durante a pausa.
- No Muro Maluco a música é **gerada em tempo real** (bateria, baixo e acordes) com um andamento (BPM) conhecido: as paredes chegam **na batida**.
- O browser só deixa tocar som depois de um clique ou tecla na página: o botão do som pisca até isso acontecer. Ligar/desligar: botão do canto, botão **SOM** na pausa (também com a mão ou no telemóvel) ou tecla **M**.
- Outros módulos pedem sons com o evento `sor-som` (`{ nome }`), sem dependerem do `audio.js`.

### Mini jogo 2: "Muro Maluco" (`js/jogos/muro.js`)
- Paredes com um **buraco em forma de boneco** avançam para o jogador ao ritmo da música. É preciso imitar a pose antes de a parede chegar; o boneco (de costas) mostra se o jogador cabe no buraco.
- O buraco é desenhado com as **mesmas proporções do boneco 3D** (canvas → textura), com uma folga configurável.
- **Feedback contínuo:** o contorno do buraco e o cartão da pose ficam **amarelos** quando a pose está certa e **verdes** quando conta (pose mantida 300 ms).
- Na pose quando a parede chega = **PERFEITO** (100); confirmada antes = **BOA** (60); paredes seguidas dão bónus de combo. Sem pose, a parede cai e os tijolos saltam.
- **Série com número fixo de paredes e sem vidas** (10 / 12 / 16): a sessão tem duração conhecida e ninguém perde a meio. No fim: estrelas, pontos e recorde.
- **Dificuldade:** muda o BPM, o espaço entre paredes e as poses (fácil: só braços; média: + braços de lado e joelhos; difícil: + estrela e T com joelho). **Modo sentado:** só braços, as pernas não contam.
- **Pausas:** botão do telemóvel, tecla P/Esc, ou sair da câmara (pausa automática; ao voltar há contagem 3-2-1). Se a pausa automática durar mais de 8 s, abre-se o menu de pausa. (Aqui não há pausa com as duas mãos no ar, porque "braços no ar" é uma das poses.)
- Valores em `config.js` → `MURO` (tempos, pontos, BPM, poses por dificuldade).

### Mini jogo 3: "Chuva de Coisas" (`js/jogos/chuva.js`)
- O boneco está **de frente, como num espelho**. Moedas e frutas caem de uma nuvem **ao ritmo da música** e apanham-se com as **mãos do boneco**; as **bombas** não se tocam (perde pontos e o combo).
- Só se apanha com a **mão levantada** e acima da anca: com os braços em baixo não se apanha nada. É um exercício para os braços e os ombros, por isso funciona igual **de pé ou sentado**.
- A distância mão–coisa mede-se no plano do ecrã (a profundidade estimada das mãos não conta).
- Série com número fixo de coisas e sem vidas (20 / 28 / 40); no fim: estrelas, pontos, bombas tocadas e recorde. Pausas como no Muro Maluco.
- Valores em `config.js` → `CHUVA` (alturas, raio para apanhar, BPM, velocidade de queda, proporção de bombas).

### Níveis na Rua Maluca
- De **20 em 20 faixas** há uma **meta** (faixa aos quadrados com bandeiras). Passar a meta sobe de nível: os veículos ficam 12% mais rápidos. As vidas perdidas não se recuperam.
- Completar o **5.º nível** ganha o jogo. Valores em `config.js` → `ESTRADA.NIVEIS`.
- Depois da pausa automática (jogador fora da câmara) há agora uma contagem 3-2-1 antes de continuar.

### Modelos 3D glTF (`js/modelos.js`)
- Modelos da Kenney (licença MIT, ver `assets/modelos/LICENCA.txt`): florestas e tendas ao lado da pista do Muro Maluco, tijolos que saltam quando uma parede cai, moeda quando uma parede passa, bandeiras nas metas da Rua Maluca, moedas e nuvem da Chuva de Coisas e nuvens no cenário dos menus.
- Duas formas de carregar: com o componente **`gltf-model`** do A-Frame (nuvens, no `index.html`) e com o **`GLTFLoader`** do three.js (cópias do mesmo modelo, em `modelos.js`).
- `modelos.js` corrige um erro do three.js r184: pedidos simultâneos da mesma imagem deixavam as cópias sem textura.

### Recordes (`js/recordes.js`)
- O melhor resultado de cada jogo, por dificuldade e modo, fica guardado no browser (`localStorage`) e aparece no fim do jogo ("NOVO RECORDE!").

### Ecrã inicial (`index.html`, `js/main.js`)
- O browser só deixa tocar som, falar e pôr a página em ecrã inteiro depois de um clique ou de uma tecla. O ecrã inicial tem um botão **COMEÇAR** (ou Enter) que faz as três coisas de uma vez; quem acompanha o jogador carrega nele.
- Sem rato: as **duas mãos no ar durante 2 s** também passam este ecrã (nesse caso sem som, até alguém clicar).
- Se o telemóvel se ligar neste ecrã, mostra o botão COMEÇAR e segue para o mapa.

### Preparação antes de cada jogo com o corpo (`js/calibracao.js`)
- Antes da contagem aparece o ecrã **PREPARA-TE**: a imagem da câmara em espelho com o esqueleto, a zona central marcada e uma lista que fica verde: **Vejo-te**, **Corpo inteiro** (ou **Os dois braços**, conforme o jogo), **Espaço para os braços** e **Ao centro**.
- Por baixo, a frase do que falta corrigir ("Dá um passo atrás: preciso de ver os teus joelhos", "Chega-te um pouco para a tua esquerda"), com uma seta animada para o lado certo.
- Com tudo certo durante 1,5 s, o jogo começa sozinho. Quem acompanha pode saltar com **Enter** ou **COMEÇAR JÁ**.
- Cada jogo pede o que precisa: a Rua Maluca de pé precisa de ver os joelhos; o Muro Maluco, o corpo todo e espaço para os braços no ar; a Chuva de Coisas e o modo sentado, só os braços.
- Valores em `config.js` → `CALIBRACAO` (confiança mínima, tempo, zona central, distância).

### Voz: instruções faladas com legenda (`js/voz.js`, `js/narrador.js`)
- Síntese de voz do browser (Web Speech API, funciona sem internet), em português de Portugal quando há uma voz pt-PT (no Mac, "Joana"; no Windows, "Helia"), um pouco mais devagar do que o normal.
- **O que diz:** o que fazer em cada ecrã; o nome de cada paragem do mapa e como entrar; as correções da preparação; as instruções de cada jogo ao começar; o nome de cada pose do Muro Maluco quando a parede chega; os níveis da Rua Maluca; o resultado no fim; "Não te vejo" na pausa automática.
- **Ajuda quando o jogador não avança:** nos menus com gestos, se o ecrã não muda em 25 s, a voz repete a instrução de forma mais concreta ("põe a mão em cima de um botão e espera dois segundos").
- **Legenda** no fundo do ecrã com a mesma frase, para quem ouve mal ou numa sala com barulho.
- Cada frase tem uma chave e um tempo mínimo entre repetições, para a voz não se tornar cansativa.
- Ligar/desligar: botão do canto (balão), botão **VOZ** na pausa ou tecla **V** (fica guardado no browser).
- As frases estão todas em `narrador.js`, que só escuta os eventos que os outros módulos já emitem.

### Comando: conduzir inclinando o telemóvel (`js/inclinacao.js`)
- Botão **INCLINAR** no topo do comando: em vez do joystick, conduz-se **inclinando o telemóvel** (acelerómetro, evento `devicemotion`). Um nível de bolha mostra a inclinação.
- A posição em que se segura o telemóvel ao ligar o modo conta como "parado"; tocar no nível volta a pô-la a zero. Funciona deitado na mesa, na mão ou no colo.
- **No mapa** a inclinação faz de joystick. **Na Rua Maluca**, inclinar para um lado muda de coluna (é preciso voltar ao meio antes de mudar outra vez); ▲ continua a avançar.
- Os eixos rodam com o ecrã (telemóvel deitado) e o sinal do iPhone é corrigido. Os sensores só funcionam em HTTPS (GitHub Pages); no iPhone o browser pede autorização.
- O PC sabe quando o modo está ligado e muda o texto de ajuda do mapa. Valores em `config.js` → `COMANDO.INCLINACAO`.

### Som posicional 3D (`js/som-3d.js`)
- Com o componente **`sound`** do A-Frame (`THREE.PositionalAudio`): o som vem de um ponto da cena e ouve-se mais alto perto e do lado onde está.
- **Rua Maluca:** cada comboio perto do boneco leva um som que anda com ele: ouve-se a chegar de um lado, passar e afastar-se.
- **Mapa:** cada paragem tem o seu som (trânsito, batida, chuva, motor da garagem). Ao conduzir, ouve-se mais a paragem de que o carro se aproxima.
- **Chuva de Coisas:** cada coisa faz "plim" (a bomba chia) do lado onde cai, uma pista de som para quem vê mal.
- Sons sintetizados por nós com `ferramentas/gerar_sons.py` (WAV, para os sons em ciclo não terem cortes). O botão SOM (tecla M) também os desliga. Valores em `config.js` → `SOM.POSICIONAL`.

### Exercício de hoje (`js/progresso.js`)
- Cartão no mapa com os **minutos a jogar com o corpo** e os **movimentos** de hoje, uma barra até ao objetivo diário (10 min) e uma barra por dia da última semana.
- Contam os movimentos reconhecidos (passos e mudanças de coluna, paredes passadas, coisas apanhadas). A Rua Maluca com o telemóvel não conta como exercício.
- Ao chegar ao objetivo, a voz dá os parabéns (uma vez por dia).
- Os dados ficam só neste browser (`localStorage`). Valor em `config.js` → `PROGRESSO.OBJETIVO_MIN`.

### Registo para os testes com utilizadores (`js/registo.js`)
- Durante um teste, o jogo anota (com a hora) as mudanças de ecrã, as zonas visitadas, quanto tempo cada pessoa levou a preparar-se diante da câmara, o início e o fim de cada jogo (duração e movimentos), a ligação do telemóvel e o som/voz ligados ou desligados.
- **Shift+L** descarrega o registo em CSV (colunas `segundos;hora;tipo;detalhe`; abre no Excel). Nada sai do computador e não se grava imagem.

### Créditos
- Céu 360º: "Kloofendal 48d Partly Cloudy (Pure Sky)", Poly Haven, CC0.
- Fonte `ARCADE_N.ttf`, imagens das poses e sons (`assets/sons/*.mp3`): reaproveitados da v1.
- Sons do som posicional (`assets/sons/3d/`): sintetizados por nós (`ferramentas/gerar_sons.py`).
- Modelos 3D glTF: Kenney, "Starter Kit 3D Platformer" e "Starter Kit Racing" (MIT), em `assets/modelos/`.
- A-Frame (MIT), ml5.js (MIT), PeerJS (MIT) e qrcode-generator de Kazuhiko Arase (MIT).

---

## O que falta

### Urgente
1. **Testar com a câmara real.** Até agora só se testou no simulador. É preciso afinar em `config.js`:
   - `MARGEM_JOELHO`, para a deteção do joelho;
   - `LIMIAR_COLUNA`, para o passo lateral;
   - a dificuldade (velocidades dos veículos);
   - no Muro Maluco: `MURO.MARGEM_SILHUETA`, `MURO.CONFIRMAR_MS` e os BPM de cada dificuldade;
   - na preparação: `CALIBRACAO.ESPACO_BRACOS`, `CENTRO_MAX` e `OMBROS_MAX`.
2. **Fazer commits progressivos**, um por passo. É requisito do enunciado.

### Passos de desenvolvimento
3. **Testar com o telemóvel e a câmara reais**, em casa e na rede da universidade. Afinar `MUNDO.VEL_GESTOS`, `MUNDO.TEMPO_PARADO_MS` e `AFASTAMENTO_BRACO_LADO` em `config.js`.
4. Afinar `MENU.ZOOM` e `MENU.CENTRO` em `config.js` com a câmara real.
5. *(Opcional)* Trocar os veículos de formas simples (`js/jogos/veiculos.js`) por modelos glTF.
6. Afinar com a câmara real `CHUVA.RAIO_APANHAR` e `CHUVA.ALTURA_MIN_MAO`.
7. Experimentar o modo INCLINAR num telemóvel real (Android e, se houver, iPhone) e afinar `COMANDO.INCLINACAO.ANGULO_MAX`.
8. Ouvir a voz no computador da apresentação: se não houver voz pt-PT instalada, o browser usa outra (pt-BR ou a de omissão).

### Entrega
9. **Testes com utilizadores:**
   - definir tarefas e questionário;
   - fazer sessões com 5 a 8 pessoas;
   - analisar os resultados com as **heurísticas de usabilidade VR/AR da Nielsen Norman Group**.
10. **Relatório de 6 a 10 páginas.**
11. **Vídeo de 30 a 60 s.**

---

## Estrutura do código

```
index.html               cena A-Frame + menus + HUD (os scripts carregam por ordem no <head>;
                         os que precisam dos elementos da página, no fim do <body>)
comando.html             comando no browser do telemóvel (volante + botões)
teste-ligacao.html       teste da ligação telemóvel ↔ PC (QR, código, atraso)
servidor.py              servidor local sem cache
css/hud.css              camadas 2D do jogo: painel, mensagens, miniatura da câmara, debug
css/menu.css             ecrãs do menu e cursores das mãos
assets/                  céu 360º, fonte arcade e imagens das poses (v1)
js/config.js             TODAS as constantes (tempos em ms, limiares, dificuldades, trânsito)
js/utils.js              dist / lerp / aleatório (substitutos do p5)
js/camara.js             webcam
js/detetor-pose.js       ml5 bodyPose → evento 'sor-pose' no document
js/poses.js              analisarPose + verificarPose (regras da v1) + modos de controlo
js/gestos.js             DetetorGestos (pose → gesto) e SeletorColuna (posição → coluna)
js/simulador.js          poses falsas (?simular)
js/componentes/avatar-pose.js   boneco 3D (componente A-Frame)
js/jogos/estrada.js      mini jogo Rua Maluca (componente A-Frame 'jogo-estrada')
js/jogos/estrada-temas.js  temas de cada nível da Rua Maluca (chão, rio, plantas, partículas)
js/corpo-comando.js      "corpo" gerado pelo telemóvel (polegares = braços) para o Muro e a Chuva
js/jogos/fundir.js       junta as formas paradas numa só malha, liberta memória e liga as sombras da Rua Maluca
js/jogos/veiculos.js     modelos dos veículos e do comboio (three.js)
js/jogos/mundo.js        mapa com o carro (componente A-Frame 'mundo-menu'), colisões, fumo, marcas
js/jogos/mundo-cenario.js  árvores e arbustos, terreno à volta, marcas dos pneus e mini-mapa
js/jogos/muro.js         mini jogo Muro Maluco (componente A-Frame 'jogo-muro')
js/jogos/chuva.js        mini jogo Chuva de Coisas (componente A-Frame 'jogo-chuva')
js/audio.js              som: efeitos, música da v1 e música com ritmo (Web Audio API)
js/modelos.js            carregamento e cópias de modelos glTF
js/recordes.js           melhores resultados (localStorage)
js/ecra-inteiro.js       botão e tecla F de ecrã inteiro (página toda)
js/voz.js                voz (síntese de fala pt-PT) com legenda; botão e tecla V
js/narrador.js           o que a voz diz em cada momento (escuta os eventos do jogo)
js/calibracao.js         ecrã PREPARA-TE antes de cada jogo com o corpo
js/som-3d.js             som posicional com o componente sound do A-Frame
js/progresso.js          exercício de hoje e da semana (cartão no mapa, localStorage)
js/registo.js            registo da sessão para os testes (Shift+L descarrega o CSV)
js/inclinacao.js         modo INCLINAR do comando (acelerómetro do telemóvel)
assets/sons/3d/          sons do som posicional (WAV, gerados por ferramentas/gerar_sons.py)
ferramentas/gerar_sons.py  script Python que sintetiza esses sons (não faz parte do jogo)
assets/sons/             sons da v1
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
- `sor-flash` — mensagem grande no ecrã;
- `sor-comando` — mensagem do telemóvel (joystick, botões);
- `sor-comando-ligado` / `sor-comando-desligado` — o telemóvel ligou-se ou desligou-se;
- `sor-mundo` — o carro chegou a uma paragem, entrou nela ou buzinou;
- `sor-som` — pedir um efeito sonoro (`{ nome }`); `sor-som-mudou` — o som foi ligado/desligado;
- `sor-pedir-pausa` — o Muro Maluco pede a pausa (pausa automática longa);
- `sor-ecra` — mudou o ecrã do menu (`{ id }`);
- `sor-voz` — pedir uma frase à voz (`{ texto, chave, prioridade }`); `sor-voz-mudou` — a voz foi ligada/desligada;
- `sor-movimento` — um movimento do corpo reconhecido por um jogo (conta para o exercício de hoje).

**Convenções:**
- código e comentários em português;
- todos os tempos em milissegundos;
- sem ferramentas de build: HTML, CSS e JS simples.
