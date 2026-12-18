# Segue o Ritmo 2

Trabalho de Interação e Experiência do Utilizador (Mestrado em Engenharia Informática).
É uma aplicação **A-Frame** controlada pelo corpo através da webcam: o **MoveNet** do **ml5.js** deteta a pose, sem p5.js.
É a v2 de [segueoritmo](https://github.com/andregoncalvessss/segueoritmo), feito em p5.js.

**Prazo de entrega: 12 de janeiro de 2027.**

---

## Como correr

```bash
cd segue-o-ritmo-v2 && python3 -m http.server 8000
```

Abrir no **Chrome** um destes endereços. A câmara só funciona em `localhost` ou em HTTPS; abrir com duplo clique não funciona.

| Endereço | O que abre |
|---|---|
| `http://localhost:8000` | Mini jogo "Rua Maluca", com a câmara |
| `?dificuldade=facil` / `dificil` | Mudar a dificuldade |
| `?sentado` | Modo de mobilidade reduzida: só braços |
| `?simular` | **Sem câmara**: as teclas 0–7 escolhem a pose, A marcha, ← → mudam de coluna, 3 = mãos no ar |
| `?jogo=espelho` | O boneco imita o jogador (demonstração do Passo 1) |

Teclas durante o jogo:
- **D** — painel de debug
- **S** — alternar entre de pé e sentado
- **R** — recomeçar depois do fim do jogo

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
  - Para recomeçar, levantar as duas mãos durante 1 s.
- **Visual:**
  - Câmara alta e na diagonal.
  - Céu 360º (Poly Haven, CC0).
  - Luzes nos veículos, sombras simples, postes de luz e árvores.
- Todos os valores do jogo estão em `js/config.js`.

### Créditos
- Céu 360º: "Kloofendal 48d Partly Cloudy (Pure Sky)", Poly Haven, CC0.
- A-Frame (MIT) e ml5.js (MIT).

---

## O que falta

### Urgente
1. **Testar com a câmara real.** Até agora só se testou no simulador. É preciso afinar em `config.js`:
   - `MARGEM_JOELHO`, para a deteção do joelho;
   - `LIMIAR_COLUNA`, para o passo lateral;
   - a dificuldade (velocidades dos veículos).
2. **Fazer commits progressivos**, um por passo. É requisito do enunciado.

### Passos de desenvolvimento
3. **Passo 3: menu controlado pelas mãos.**
   - Botões que se ativam ao manter a mão por cima durante 2 s, com um anel de progresso. Exemplo: `timerPulsoEsq` na v1.
   - Ranking em `localStorage`, como na v1.
   - Escolha de dificuldade e do modo de mobilidade reduzida no menu. Hoje fazem-se pelo endereço ou pela tecla S.
   - Pausa e botão de som.
   - Hoje o jogo arranca com um clique em "COMEÇAR", e esse clique tem de ser substituído.
4. **Passo 4: mini jogo "paredes de poses".** Paredes com uma silhueta avançam para o jogador, que tem de imitar a pose a tempo. Pode reaproveitar `verificarPose` e o boneco.
5. **Passo 5: multimédia.**
   - **Sons da v1** (pasta `sounds/` do repositório v1): música de fundo, acerto, erro e clique. Juntar também um aviso sonoro do comboio.
   - **Modelos glTF**: é requisito. Os veículos estão isolados em `js/jogos/veiculos.js` para poderem ser trocados.
   - O céu 360º já está feito.
6. *(Opcional)* **Mini jogo 3:** apanhar e desviar objetos com as mãos.

### Entrega
7. **Testes com utilizadores:**
   - definir tarefas e questionário;
   - fazer sessões com 5 a 8 pessoas;
   - analisar os resultados com as **heurísticas de usabilidade VR/AR da Nielsen Norman Group**.
8. **Relatório de 6 a 10 páginas.**
9. **Vídeo de 30 a 60 s.**

---

## Estrutura do código

```
index.html               cena A-Frame + HUD (os scripts carregam por ordem no <head>)
css/hud.css              camadas 2D: ecrã inicial, painel, mensagens, debug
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
js/main.js               arranque, escolha do jogo pelo endereço, HUD
```

**Comunicação entre módulos.** Os módulos falam por eventos no `document`, sem dependerem uns dos outros:
- `sor-pose` — nova deteção do corpo;
- `sor-hud` — estado do jogo para o HUD;
- `sor-flash` — mensagem grande no ecrã.

**Convenções:**
- código e comentários em português;
- todos os tempos em milissegundos;
- sem ferramentas de build: HTML, CSS e JS simples.
