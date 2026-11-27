# Aberturas de jogo — versões 1 a 5

Página independente, acessível diretamente por `http://localhost:3000/intro-game`, sem item nas abas do operador. Não registra uma janela de projeção, não acessa o microfone, não chama modelos e não altera `showState` ou a apresentação em curso.

`http://localhost:3000/intro-game-2` é a segunda versão: fundo preto, verde `#00ff66`, fonte Modern DOS e narrativa ocupando a maior parte da tela. Combina cenários 3D e personagens em Gaussian Splatting com molduras de terminal. O roteiro e os controles são compartilhados; a primeira versão continua com sua arte, ritmo e áudio anteriores.

`http://localhost:3000/intro-game-3` mantém essa apresentação DOS com o roteiro revisado no [Google Doc fornecido](https://docs.google.com/document/d/12cPfZNErr-A-4IUwUgtXLuOPYzoiF59UsciKlGRVEfQ). São 24 momentos em oito capítulos. Aplica os cortes, “bugs sinestésicos”, a missão de se libertar do corpo material e a origem na pajelança marajoara. Conforme as decisões do usuário, preserva o acidente/ilha sem a frase narrativa de revelação da morte e usa **GHOST HAND**, com descrição de mão fantasma e gráfico translúcido. O arquivo original das versões 1/2 permanece intacto. Fonte com formatação, comentários e decisões: `assets/intro-game-3/source/`.

`http://localhost:3000/intro-game-4` adapta a revisão de 26/11/2026 do mesmo documento, ignorando a observação inicial por instrução do usuário. Tem apenas a abertura: 17 momentos em sete capítulos, até **ALIEN HAND — START**. Antes da tela inicial, um prelúdio mantém a imagem preta enquanto toca a chamada de atenção do bot duas vezes, com um segundo entre os inícios. Depois mostra só o cursor, digita **iniciando sistema** a 90 ms/caractere, preenche uma barra segmentada e traz a cena de **START** em fade de 1,4 s. Depois do fade, o START automático aguarda um segundo. Mantém DOS, personagens e cartela única de níveis; a ilha foi retirada e o fonógrafo foi substituído por um visualizador do áudio real. O final foi excluído por solicitação do usuário, incluindo barras, vídeo, Tea for Two, tarô e CONTINUA. Fonte e decisões: `assets/intro-game-4/source/`.

Na versão DOS, a digitação segue os 60 ms/caractere padrão do bot. Os efeitos chamam uma instância local de `RobotSoundEngine` (digitação, despertar, seleção e início), sem ativar relay/BroadcastChannel. A trilha mantém o timbre `system95`: onda quadrada, filtro passa-baixas de 1900 Hz e Q 0,7, como o `computerBlip`. `lib/intro-game/dos-score.js` renderiza notas com sobreposição num buffer de 4,8 s; um único `AudioBufferSourceNode` em loop toca pelo relógio de áudio, sem depender dos timers da animação. A pausa conserva a posição do loop.

Edison e Tea for Two são pré-carregados. As mudanças de trilha fazem crossfade de 320 ms; o som anterior permanece até `play()` completar e chegar sinal real do MP3. Isso cobre o silêncio inicial de cerca de 430 ms de Tea for Two. Timers apenas pausam mídias já silenciadas depois do fade; não agendam as notas. Uma troca cancelada, pausa ou saída da página invalida a transição pendente. Os trechos de reprodução continuam definidos pelo roteiro.

## Versão 5 — três vídeos independentes

O roteiro está em `lib/intro-game/script-5.js`. As versões anteriores conservam seus roteiros e sons.

| Rota | Conteúdo |
| --- | --- |
| `/intro-game-5` | **A VOZ PERMANECE** primeiro; som de atenção e **carregando território: ilha** com barra; **CARREGANDO PERSONAGENS**, onde começa a trilha; fichas e **LEVEL 01 / 04 — ALIEN HAND** com mão 3D e START/glitch/preto. |
| `/intro-game-5/acromatopsia` | **LEVEL 02 / 04 — ACROMATOPSIA**, com o olho 3D anterior e o mesmo START/glitch/preto. Sem prelúdio. |
| `/intro-game-5/demo` | Cartela **DEMO VERSION** com níveis 03/04 bloqueados, seguida por **Tea for Two / AUDIO LOOP — ∞**, com os textos da versão 3 e o SVG da versão 4. Sem música de fundo em nenhuma das duas telas. Termina em fade para preto, sem **continua**. |

A abertura não apresenta a tela inicial Ilha/START, as cartelas de Morel/1878/futuro do fonógrafo, os textos de corpos materiais/imateriais, reconfiguração, missão, seleção de níveis ou três formas de habitar. O espectro de **A VOZ PERMANECE** lê os efeitos de digitação reais, sem música nem Edison. O texto é **Para Thomas Edison, criador do fonógrafo, um dos seus principais usos era guardar o registro da voz dos que já morreram.** Os personagens repetem seus gestos sem saber a que mundo pertencem. As fichas exibem apenas a tabela, digitada a 60 ms/caractere; **Histórico / Acidente aéreo** substitui a consciência negativa do Piloto. Pausa e revelação de texto também controlam a tabela. Os modelos dos personagens são preservados.

Colocar **A VOZ PERMANECE** primeiro preserva o carregamento logo depois dela. São duas frases canônicas de atenção separadas por 1 s, preto por 2,6 s, cursor por 1 s, digitação de **carregando território: ilha** a 90 ms/caractere, pausa de 500 ms, barra segmentada de 0 a 100% em 2,4 s, espera de 600 ms e fade de 400 ms. A cena de personagens entra em fade de 1,4 s. `lib/intro-game/terminal.js` usa o relógio pausável da cinemática, incluindo as duas chamadas de atenção; o carregamento avança automaticamente após concluir, também em MANUAL. O ganho da música permanece em zero durante voz/território e sobe apenas ao entrar em **CARREGANDO PERSONAGENS**. O início/reinício configura o modo silencioso antes de ativar o áudio, para impedir um trecho breve de música antecipada.

As fichas usam uma grade ampliada de 2 × 2, inclusive em janelas desktop baixas; os valores chegam a 48 px, com a mesma fonte DOS dos títulos. O número do nível foi ampliado; START e a moldura do personagem compartilham o centro vertical da cena, tanto na página quanto no MP4. Os ajustes são restritos à versão 5.

Cada nível fica visível por 3 s antes do START, seguido de 180 ms pressionado e 1,2 s de fade/glitch. O terceiro vídeo mantém a cartela dos quatro níveis somente nessa sequência. Depois que o texto de Tea for Two termina de digitar, espera 5 s e faz fade-out de 1,2 s para preto. Não há cursor isolado, palavra continua ou espera terminal de 10 s. `lib/intro-game/outro.js` usa o relógio pausável da cena para essas fases. Tanto DEMO VERSION quanto Tea for Two mantêm o ganho musical em zero; nenhuma gravação musical é reproduzida. Permanecem os efeitos locais de digitação. Não inicia os outros vídeos nem altera o espetáculo.

Com um servidor preparado em `INTRO_GAME_BASE_URL` (padrão do teste: porta 3338), execute `node --no-warnings scripts/intro-game-5-browser-test.js`. O teste verifica voz primeiro, atenção, digitação/barra até 100%, pausa, início da trilha em personagens, fichas/alinhamento/ícones, bloqueios e ausência de escritas no show. No terceiro vídeo, verifica ganho musical zero nas duas telas, nenhuma gravação reproduzida, espera de 5 s, fade para preto e ausência de continua/cursor terminal. Evidências: `artifacts/intro-game-5-review-*/`.

Exporte cada vídeo separadamente com o servidor aberto (padrão do exportador: porta 3000):

```bash
INTRO_GAME_PATH=/intro-game-5 node --no-warnings scripts/export-intro-game.mjs
INTRO_GAME_PATH=/intro-game-5/acromatopsia node --no-warnings scripts/export-intro-game.mjs
INTRO_GAME_PATH=/intro-game-5/demo node --no-warnings scripts/export-intro-game.mjs
```

Cada comando gera seu próprio MP4 1080p/25 fps, áudio AAC estéreo 48 kHz, capítulos e relatório; aceita `--probe`, `INTRO_GAME_BASE_URL` e `INTRO_GAME_EXPORT_DIR`. Não há preroll de título. Os dois primeiros preservam START/glitch e 2 s em preto; o terceiro termina em preto após o fade. `terminalPhases` e `outroPhases` registram as fases de carregamento/encerramento. Arquivos brutos ficam em `capture/`. O teste da versão 4 cobre a regressão do componente compartilhado. Navegador e áudio codificado não comprovam audibilidade física.

## Operação

- Versões 1–3: **INICIAR CINEMÁTICA** / `Enter` começa a sequência e libera o áudio pelo gesto do usuário. Versão 4: sons com intervalo de 1 s → cursor → **iniciando sistema** → barra de carregamento → fade da cena inicial. **START** é acionado automaticamente um segundo após o fade; o botão/Enter permite antecipar só depois desse prelúdio.
- **AUTO / MANUAL**: avança com tempo de leitura ou aguarda comando. Nas versões 1–3, a última cena permanece em **GAME START**, com Tea for Two em loop; na versão 4, **ALIEN HAND** aciona o START central e fecha a imagem em preto. Não inicia outro jogo ou entrada de palco automaticamente.
- `Espaço`, `Enter` ou `→`: revela o restante do texto; depois avança. `Shift + →` pula diretamente à próxima cena; `←` retorna.
- `P`: pausa/retoma texto, cenário, música e efeitos. Mudar para outra aba pausa a experiência; a retomada é manual.
- `M`: silencia/ativa todos os sons. O volume controla trilha, efeitos e gravações. Nas versões 1–3, uma falha de reprodução oferece **ATIVAR ÁUDIO**. A versão 4 mantém apenas o controle **SOM**, sem sobrepor uma solicitação de ativação.
- `F` / botão de tela cheia: alterna tela cheia quando o navegador permite.
- O índice de capítulos e a barra segmentada permitem voltar a qualquer trecho. **REVER CINEMÁTICA** (versões 1–3) ou **REINICIAR** (versão 4) reinicia a abertura.
- A preferência do sistema por movimento reduzido desativa animações e apresenta cada bloco de texto inteiro.

Na versão 4, o prelúdio começa com uma tentativa automática de áudio. Se não concluir em 600 ms, o prelúdio visual segue automaticamente, sem botão ou pedido de ativação. Quando o navegador permite áudio, os sons tocam antes do cursor; quando bloqueia, o visual mantém a mesma sequência sem aguardar interação e sem enfileirar chamadas sonoras atrasadas. A instância local toca duas frases canônicas, com 1.000 ms entre os inícios, sem relay e sem alterar a chamada do bot nas outras telas. A imagem fica preta por 2,6 s; o cursor aparece sozinho por 1 s, seguido da digitação a 90 ms/caractere. Após 500 ms com a frase completa, a barra preenche 20 segmentos em 2,4 s e permanece cheia por 600 ms. Texto e barra saem por 400 ms antes do fade da cena em 1,4 s. A barra representa o tempo desse prelúdio; não mede downloads. Entradas repetidas durante o prelúdio não reiniciam as chamadas. O som físico e as permissões efetivas do Safari exigem conferência no equipamento.

Em **ALIEN HAND**, o botão **START** fica no centro da área da cena, acima da faixa de controles, e é pressionado automaticamente após 1,4 s, também em MANUAL. Toca uma vez o `gameStart` local do bot, mostra o botão pressionado por 180 ms e faz fade-out de 1,2 s com faixas/deslocamentos glitch, terminando em preto. A trilha permanece silenciada; não entra no final separado. A pausa congela o avanço e o efeito; voltar antes do START cancela o disparo. Depois do preto, `←` restaura a cena anterior e o índice inferior permite navegar. Movimento reduzido mantém o fade sem glitch. Os controles inferiores permanecem disponíveis.

## Conteúdo e implementação

As versões 1/2 têm 29 momentos em oito capítulos; a versão 3 tem 24 em oito; a versão 4 tem 17 em sete. As fichas apresentam os dois personagens e quatro níveis (dois indisponíveis na demo); as barras de matéria aparecem apenas nas versões 1–3. Os níveis são elementos da cinemática, sem interação de jogo.

Na versão 4, a barra de **CARREGANDO PERSONAGENS...** completa em 1,5 s. O texto e o avanço automático conservam seu tempo de leitura.

- Rota: `app/intro-game/page.js`.
- Rota DOS: `app/intro-game-2/page.js`; layout `components/IntroGameDos.module.css`; gráficos `components/IntroGameDosArt.js`, `IntroGameDos3D.js` e `lib/intro-game/dos-art.js`; som local `lib/intro-game/dos-audio.js`.
- Rota revisada: `app/intro-game-3/page.js`; `lib/intro-game/script-3.js` fornece a revisão ao componente compartilhado. O índice e o final seguem os 24 momentos. Usa os mesmos modelos e sons da versão 2. A cena explicativa dos dois sóis/luas foi cortada nessa revisão; continua na versão 2.
- Rota da revisão atual: `app/intro-game-4/page.js`; `lib/intro-game/script-4.js` fornece sete capítulos, prelúdio em `lib/intro-game/useBoot.js`, START automático, imagens omitidas, visualizador sonoro e tempos do START de ALIEN HAND. `IntroGame` usa o mesmo relógio de leitura para pressionar/fazer fade, sem timers de encerramento independentes; `IntroDosAudio` silencia a trilha em `silent` e usa `RobotSoundEngine.gameStart` local. A versão 3 mantém GHOST HAND e as barras anteriores.
- 3D DOS: `lib/intro-game/dos-3d.js` carrega o GLB original do Piloto, preservando malha/texturas, com shader esverdeado e pontilhado discreto. O centro da malha fica no centro do container. Ilha low-poly com casa/palmeiras, recorder com bobinas animadas e quatro cenas 3D de mão, olho, rede neural e desmaterialização substituem os desenhos ASCII. A cena de sobreposição mostra dois sóis e duas luas. O fonógrafo reaproveita `lib/createReferenceThing.js`. Rotação e animações respeitam a pausa.
- Geógrafa e os dois Elisas usam Gaussians anisotrópicos treinados localmente a partir de oito vistas geradas por pessoa, baseadas nas fotos enviadas. `lib/intro-game/dos-splat.js` projeta covariâncias, ordena por profundidade e compõe os Gaussians com transparência. Arquivos `.splat` (SH0 para o navegador) e `.ply` (SH completo) em `public/intro-game-2/splats/`. Não são malhas convertidas em pontos nem planos com fotos. Os nomes visuais são **Piloto**, **Geógrafa**, **Elisa**, **Elisa**, com espaço abaixo de cada figura; o Elisa de vermelho permanece mais alto.
- Os personagens ocupam áreas maiores nas cenas individuais e na grade do elenco, com altura adaptada à janela. A grade começa mais acima e mantém os nomes abaixo dos modelos. Os colchetes superior/inferior são desenhados em CSS na largura inteira da área visual, compartilhando o eixo central dos modelos e legendas. No celular, a narrativa das cenas coletivas começa depois da grade ampliada. O ajuste de tamanho fica em `components/IntroGameDos.module.css`.
- O loop 3D usa o elemento capturado na montagem e encerra callbacks quando ele sai do documento, inclusive antes do cleanup passivo do React. Isso evita RAFs tentando atualizar um ref já desconectado ao sair da grade de personagens.
- Nas versões 1–3, as barras de matéria ficam na coluna do texto e sobem em sequência, com o `computerBlip` do bot, até 100%, 70%, 35%, 0%. Barras com alvo zero fazem uma varredura e terminam vazias. A pausa congela valores e som; movimento reduzido apresenta os valores finais imediatamente.
- Um `AnalyserNode` lê a mistura real de trilha/gravações a 10 Hz (`lib/intro-game/dos-audio-scope.js`). Nas versões DOS 2/3, o espectro ASCII fica junto ao fonógrafo. Na versão 4, barras SVG simétricas e uma linha de onda ocupam toda a largura útil da moldura de ARCHIVES, centralizadas nos colchetes, sem ASCII ou modelo 3D. As barras espelham 24 faixas logarítmicas e suavizam a transição por 100 ms; a onda representa as amostras reais. Silenciar zera o sinal; pausar congela o gráfico. Com movimento reduzido, o sinal continua sendo atualizado, sem a suavização. Não é uma animação simulada.
- Reprodução, controles e layout: `components/IntroGame.js` e `components/IntroGame.module.css`. Na apresentação DOS, a seleção de texto e o cursor nativo do navegador ficam desativados; o bloco piscante da digitação continua visível.
- Roteiro e fichas: `lib/intro-game/script.js`.
- Arte procedural em canvas 640 × 360, ampliada sem suavização: `lib/intro-game/scene.js`. Ilha, máquina, fonógrafo, avião e personagens são desenhados localmente; não há dependência de imagens ou fontes externas.
- Elenco visual: piloto Ney com uniforme azul-escuro, quepe, óculos, medalha e mala (referências: `public/references/island/models/piloto.glb` e foto enviada); dois homens negros distintos: o de sobretudo vermelho é mais alto e usa locs longos presos, o de sobretudo branco listrado tem corte alto e angulado dos anos 1990; geógrafa com cabelo longo vinho em ondas, rosto detalhado, corset e botas vermelhas de salto fino. Os quatro aparecem na ilha e nas cenas coletivas. As fichas continuam dedicadas ao piloto e à geógrafa, conforme o roteiro.
- Trilha chiptune original e efeitos por Web Audio: `lib/intro-game/audio.js`.
- Arquivo sonoro: reutiliza `assets/audios/thomas-edson.mp3`, já usado nas cenas do espetáculo. A abertura não verifica a procedência histórica da gravação.
- Encerramento: reutiliza `assets/audios/Doris Day - Tea For Two (1950).mp3`. Os dois arquivos são servidos pelo endpoint existente `/api/game-assets`.

## Verificação

Com o servidor local aberto na porta 3000:

```bash
node --no-warnings scripts/intro-game-browser-test.js
INTRO_GAME_PATH=/intro-game-2 node --no-warnings scripts/intro-game-browser-test.js
node --no-warnings scripts/intro-game-3-browser-test.js
node --no-warnings scripts/intro-game-4-browser-test.js
node --no-warnings scripts/intro-game-audio-continuity-browser-test.js
INTRO_GAME_PATH=/intro-game-3 node --no-warnings scripts/intro-game-audio-continuity-browser-test.js
```

O teste percorre as 29 cenas, texto progressivo, avanço automático/manual, pausas, índice, som/volume, repetição e movimento reduzido; verifica enquadramento em desktop, celular e paisagem e ausência de escritas na apresentação. Guarda capturas num diretório temporário e aceita `INTRO_GAME_BASE_URL` para outro servidor de teste.

Na versão DOS, verifica também os três splats carregados, os quatro nomes, o GLB original, recorder, níveis 3D, céu duplicado, preenchimento/pausa das barras e sinal real do áudio. Em macOS, teste e exportação usam ANGLE Metal para evitar emulação de Gaussian Splatting por CPU. Proveniência, comandos de reconstrução e limites das vistas sintéticas: `assets/intro-game-2/multiview/README.md`.

O teste específico da versão 3 percorre os 24 momentos, confere as alterações/cortes editoriais e as duas decisões do usuário, os oito destinos de capítulo, modelos carregados, molduras alinhadas, fichas no celular e reprodução de Edison/Tea. Os testes das versões anteriores continuam cobrindo animação e controles compartilhados.

O teste da versão 4 percorre os 17 momentos e sete capítulos; confere START sem clique, início sem interação com áudio permitido ou bloqueado por simulação, ausência do final e das imagens de ilha/fonógrafo, reprodução de Edison e sinal sonoro SVG em movimento, silêncio e pausa, alinhamento das barras/onda aos colchetes, cartela única, modelos, reinício, texto sem sobrepor controles e START central em desktop/celular/paisagem. Confere também pressão automática, sequência real do som de início sem duplicação, glitch/preto, pausa/retomada, cancelamento ao voltar e movimento reduzido. Não escreve no espetáculo. Relatório e capturas: `artifacts/intro-game-4-review-*`. A ficha da Geógrafa tem fonte ajustada apenas na versão 4 em paisagem baixa.

O teste de continuidade grava o áudio real do navegador, bloqueia a UI por 1,2 s e atrasa artificialmente o início de Edison/Tea em 800/700 ms. Confere uma única fonte de música entre capítulos, pausa/retomada, ausência de lacunas de 80 ms abaixo de −65 dB e ausência de escritas no espetáculo. Guarda a gravação e o relatório em `artifacts/intro-game-2-audio-continuity-*`. Esse resultado não comprova a saída física nos alto-falantes.

Chromium e estado de reprodução de mídia não comprovam saída física nos alto-falantes nem comportamento no Safari. Faça a escuta local antes de usar em apresentação.

## Exportar MP4

Com o servidor já aberto, Chromium do Playwright e `ffmpeg`/`ffprobe` disponíveis:

```bash
node --no-warnings scripts/export-intro-game.mjs --probe
node --no-warnings scripts/export-intro-game.mjs
INTRO_GAME_PATH=/intro-game-2 node --no-warnings scripts/export-intro-game.mjs --probe
INTRO_GAME_PATH=/intro-game-2 node --no-warnings scripts/export-intro-game.mjs
INTRO_GAME_PATH=/intro-game-3 node --no-warnings scripts/export-intro-game.mjs --probe
INTRO_GAME_PATH=/intro-game-3 node --no-warnings scripts/export-intro-game.mjs
INTRO_GAME_PATH=/intro-game-4 node --no-warnings scripts/export-intro-game.mjs --probe
INTRO_GAME_PATH=/intro-game-4 node --no-warnings scripts/export-intro-game.mjs
```

O modo `--probe` gera uma amostra curta de título, trilha e Edison, com Tea for Two nas versões 1–3 ou cartela de níveis/START/glitch na versão 4. A exportação completa grava todas as cenas da versão escolhida no ritmo automático real. As versões 1–3 têm quatro segundos de título e 15 segundos na cena final. A versão 4 captura o prelúdio sonoro/terminal e o fade real da página, sem um preroll artificial; preserva um segundo da cena de START e os 17 momentos até START/glitch/fade, seguidos de dois segundos em preto. Captura o áudio Web Audio e os arquivos sonoros do navegador no mesmo relógio. A faixa visual usada para medir sincronismo fica fora dos 1080 pixels entregues.

Saída: diretório novo `artifacts/intro-game-<timestamp>/`, MP4 H.264/yuv420p em 1920 × 1080 a 25 fps, áudio AAC estéreo 48 kHz, capítulos (sete na versão 4, sem entrada vazia no início), fades de entrada/saída, capturas e `export-report.json` com duração, transições e SHA-256. Controles são ocultados apenas no navegador de captura; os dois STARTs da versão 4 permanecem visíveis, e o START de ALIEN HAND fica centralizado no quadro completo do vídeo. O relatório registra as fases ready/pressed/fading/blackout e a exportação falha se faltar uma delas. A exportação não altera a página normal nem a apresentação; não sobrescreve um MP4 existente. Preserve os arquivos brutos em `capture/` para recuperação.

Aceita `INTRO_GAME_BASE_URL` para outro servidor e `INTRO_GAME_EXPORT_DIR` para escolher um diretório novo. A captura demora aproximadamente a duração da cinemática, seguida da codificação. Confira a decodificação completa, o áudio e quadros extraídos do MP4 antes de entregar.

`INTRO_GAME_PATH` escolhe `/intro-game` (padrão), `/intro-game-2`, `/intro-game-3` ou `/intro-game-4`. Cada versão recebe nome e diretório próprios (`intro-game-2-dos-*`, `intro-game-3-dos-*`, `intro-game-4-dos-*`), preservando os MP4 anteriores. O tempo depende do roteiro e da digitação da versão escolhida.

O teste `node --no-warnings scripts/intro-game-4-browser-test.js` prepara um build e um servidor isolados na porta 3338 por padrão, sem alterar o show. `INTRO_GAME_BASE_URL` permite usar um servidor já preparado. Verifica início automático sem botão de áudio, preto inicial, as duas frases sonoras reais separadas por 1 s, cursor, digitação, barra de 0 a 100% em três tamanhos de tela e fade, além das cenas/áudio/START final existentes. A auditoria de navegador não comprova audibilidade física.
