# Lava lamps / pré-BT

Abra a aba **lava-lamps** (`/lava-lamps`). A matriz tem 18 lâmpadas 3D e cinco pontos de lava por lâmpada. Arraste para mudar o ponto de vista; **Pausar movimento** mantém o instante e **Tela cheia** apresenta a experiência sem a navegação externa.

**Registrar** congela a matriz e apresenta uma sequência de oito segundos: varredura, coordenadas e código. A tabela mostra o centro médio dos cinco pontos de cada lâmpada em coordenadas normalizadas. Selecione uma linha para ver seus cinco pontos. O botão **↺** cancela a sequência e libera a captura. Ao concluir, o movimento retorna ao estado anterior: continua se estava rodando ou permanece pausado.

O código de 64 caracteres é um SHA-256 calculado no navegador a partir das posições da matriz e dos pontos que de fato desenham a lava, arredondadas a cinco casas. Registrar novamente um instante pausado reproduz o código; outro instante gera outro resumo. A captura anterior pode ser comparada na saída. Web Crypto requer localhost ou HTTPS. O registro fica apenas na memória desta aba e não altera o show, a projeção ou as APIs.

## Referência e limites

Esta é uma demonstração cênica: o movimento é procedural e as marcações simulam visão computacional. Não há treinamento de modelo, câmera física, fonte real de entropia ou criptografia de mensagens. SHA-256 aqui é um resumo dos dados, não uma chave segura gerada por entropia física.

Na referência da [Cloudflare](https://blog.cloudflare.com/randomness-101-lavarand-in-production/), uma câmera registra imagens das lâmpadas como fonte adicional de entropia para o sistema de geração aleatória. A visualização de posições 3D é uma adaptação didática desse princípio, não uma reprodução do processamento da empresa.

## Implementação e verificação

- Interface: `components/LavaLamps.js`, `components/LavaLamps.module.css`.
- Three.js / metaballs / captura das mesmas posições: `components/LavaLampsScene.js`, `lib/lava-lamps/model.js`.
- Navegação: `lib/controllerSurfaces.js`; sem navegação automática de projeção.
- `node --no-warnings scripts/lava-lamps-browser-test.js`: build isolado, Chromium, coordenadas e hash da captura, repetição pausada, mudança em movimento, cancelamento, ausência de escritas de show, tela cheia, viewport estreito e descarte/recriação do WebGL. Usa a porta 3346 e não encerra processos preexistentes. Evidências em diretório temporário indicado na saída. Não comprova desempenho no projetor ou em outro hardware.
