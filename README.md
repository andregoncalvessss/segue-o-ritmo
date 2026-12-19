# Segue o Ritmo 2

Trabalho de Interação e Experiência do Utilizador (Mestrado em Engenharia Informática).
É uma aplicação **A-Frame** controlada pelo corpo através da webcam: o **MoveNet** do **ml5.js** deteta a pose, sem p5.js.
É a v2 de [segueoritmo](https://github.com/andregoncalvessss/segueoritmo), feito em p5.js.

**Prazo de entrega: 12 de janeiro de 2027.**

---

## Como correr

```bash
cd segue-o-ritmo-v2 && python3 servidor.py
```

Abrir no **Chrome** um destes endereços. A câmara só funciona em `localhost` ou em HTTPS; abrir com duplo clique não funciona.

| Endereço | O que abre |
|---|---|
| `http://localhost:8000` | Menu principal, com a câmara (os botões usam-se com a mão ou o rato) |
| `?simular` | **Sem câmara**: as teclas 0–7 escolhem a pose, A marcha, ← → mudam de coluna, 3 = mãos no ar |
| `?dificuldade=facil` / `dificil` | Valor inicial da dificuldade (também se escolhe no menu) |
| `?sentado` | Começa no modo sentado (também se escolhe no menu) |

Teclas de desenvolvimento:
- **D** — painel de debug
- **S** — alternar entre de pé e sentado
- **R** — recomeçar depois do fim do jogo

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
  - Luzes nos veículos, sombras simples, postes de luz e árvores.
- Todos os valores do jogo estão em `js/config.js`.

### Passo 3 (parte 1): menus controlados pelas mãos
- **Fluxo:** Menu principal (JOGAR, INSTRUÇÕES) → Dificuldade → Modo (de pé / sentado) → Mini jogos → Capa do mini jogo → Jogo → Fim (Jogar outra vez / Menu).
- **Mãos como cursor:** cada pulso controla um cursor no ecrã, em espelho. Manter a mão num botão durante **2 s** ativa-o; o anel do cursor e uma barra no botão mostram o progresso. Depois de ativar, essa mão só volta a contar quando sair do botão. O rato também funciona.
- Com os braços em baixo, os cursores ficam no fundo do ecrã, longe dos botões: é preciso levantar a mão para escolher.
- A câmara liga logo ao abrir a página, para os menus já funcionarem com as mãos.
- **Estilo:** menus como a v1 (fonte arcade, botões brancos com contorno preto), com o boneco ao lado a imitar o jogador. A capa e o fim dos mini jogos usam letras em blocos coloridas, com o mundo do jogo a mexer-se por trás.
- Muro Maluco e Chuva de Coisas aparecem no menu como "em breve".

### Escolha inicial: gestos ou comando
- Ao abrir, o jogo pergunta **"COMO QUERES JOGAR?"**:
  - **Esquerda, SEM COMANDO:** mostra a câmara com o esqueleto. Esticar o **braço esquerdo para o lado** durante 1,5 s escolhe jogar com gestos (no simulador, tecla 8). Clicar no cartão também escolhe.
  - **Direita, COM COMANDO:** um **QR** e um **código de 4 números**. Quando o telemóvel se liga, o jogo passa sozinho para o modo comando. Se o telemóvel se desligar, o jogo volta a este ecrã (o código continua o mesmo).
- O modo gestos continua para o menu de botões controlado pelas mãos. O modo comando mostra, por agora, um ecrã provisório com o que chega do telemóvel; o mundo 3D com o carro é o passo seguinte.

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

### Créditos
- Céu 360º: "Kloofendal 48d Partly Cloudy (Pure Sky)", Poly Haven, CC0.
- Fonte `ARCADE_N.ttf` e imagens das poses: reaproveitadas da v1.
- A-Frame (MIT), ml5.js (MIT), PeerJS (MIT) e qrcode-generator de Kazuhiko Arase (MIT).

---

## O que falta

### Urgente
1. **Testar com a câmara real.** Até agora só se testou no simulador. É preciso afinar em `config.js`:
   - `MARGEM_JOELHO`, para a deteção do joelho;
   - `LIMIAR_COLUNA`, para o passo lateral;
   - a dificuldade (velocidades dos veículos).
2. **Fazer commits progressivos**, um por passo. É requisito do enunciado.

### Passos de desenvolvimento
3. **Mundo 3D com o carro (menu dos dois modos):** mapa visto de cima com zonas para Rua Maluca, Muro Maluco, Chuva de Coisas, Instruções e Garagem (dificuldade, de pé ou sentado). Com comando conduz-se com o joystick e entra-se com ENTRAR. Com gestos, o braço direito ou esquerdo à altura do ombro faz o carro andar nesse sentido, e ficar parado numa zona alguns segundos entra nela.
   - **Mini jogos com comando:** a Rua Maluca joga-se com ◀ ▶ ▲ no telemóvel.
   - **Pausa e sair**, nos dois modos: botão no telemóvel ou um gesto.
   - Testar a ligação na rede da universidade.
4. **Passo 3 (resto):** pausa a meio do jogo e botão de som. Afinar `MENU.ZOOM` e `MENU.CENTRO` em `config.js` com a câmara real.
5. **Passo 4: mini jogo "paredes de poses".** Paredes com uma silhueta avançam para o jogador, que tem de imitar a pose a tempo. Pode reaproveitar `verificarPose` e o boneco.
6. **Passo 5: multimédia.**
   - **Sons da v1** (pasta `sounds/` do repositório v1): música de fundo, acerto, erro e clique. Juntar também um aviso sonoro do comboio.
   - **Modelos glTF**: é requisito. Os veículos estão isolados em `js/jogos/veiculos.js` para poderem ser trocados.
   - O céu 360º já está feito.
7. *(Opcional)* **Mini jogo 3:** apanhar e desviar objetos com as mãos.

### Entrega
8. **Testes com utilizadores:**
   - definir tarefas e questionário;
   - fazer sessões com 5 a 8 pessoas;
   - analisar os resultados com as **heurísticas de usabilidade VR/AR da Nielsen Norman Group**.
9. **Relatório de 6 a 10 páginas.**
10. **Vídeo de 30 a 60 s.**

---

## Estrutura do código

```
index.html               cena A-Frame + menus + HUD (os scripts carregam por ordem no <head>)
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
js/jogos/veiculos.js     modelos dos veículos e do comboio (three.js)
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
- `sor-comando-ligado` / `sor-comando-desligado` — o telemóvel ligou-se ou desligou-se.

**Convenções:**
- código e comentários em português;
- todos os tempos em milissegundos;
- sem ferramentas de build: HTML, CSS e JS simples.
