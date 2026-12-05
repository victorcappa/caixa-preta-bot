# Imagem → 3D + vídeo em loop

Abra a aba **modelo-3D** no cabeçalho dos controles (ao lado de Operator), em `/modelo-3d`.

## Neste Mac · objeto 360° — padrão

Para **uma foto com volume, laterais e verso estimados**, use **Neste Mac · objeto 360°** e **Gerar 3D neste Mac**. Não precisa de várias fotos, conta externa ou GPU paga. O TripoSR gera um campo volumétrico do objeto, do qual extraímos uma superfície fechada. Essa superfície é amostrada em **180 mil Gaussianas anisotrópicas**, com sobreposição e espessura normal não nula para cobrir frente, perfis e verso; não se trata de espelhar a frente do SHARP nem de treinar um splat multivista. O GLB da superfície também fica disponível. Código e pesos TripoSR usam [licença MIT](https://github.com/VAST-AI-Research/TripoSR).

O modo isola o objeto localmente com U²-Net; PNG com alfa existente preserva o recorte e dispensa a segmentação. Prefira um objeto inteiro, isolado e bem iluminado. **Partes ocultas são estimadas**, não observadas: silhueta, detalhes, texto fino e cores podem diferir da peça real. Objetos finos podem continuar finos; a verificação de superfície fechada não comprova fidelidade ao objeto físico. Para plateias e cenas que precisam conservar a fotografia, selecione o SHARP abaixo.

O vídeo mantém 1920×1080, 30 fps, 600 quadros/20 segundos, volta completa no eixo Y começando de frente, fundo preto e sem áudio. Salva em Downloads com a mesma proteção contra sobrescrita. A prévia permite girar o objeto inteiro por arrasto e aproximar pela roda. A fila, o cancelamento e a retomada são compartilhados com os outros motores; retomar vídeo reaproveita a superfície e o splat salvos. Resultados antigos não são modificados.

Instalação única:

```bash
npm run modelo-3d:object:setup
```

Usa Python 3.11+, ambiente isolado `.runtime/model-3d-local/object/`, código TripoSR fixado em `107cefdc244c39106fa830359024f6a2f1c78871`, pesos oficiais na revisão `5b521936b01fbe1890f6f9baed0254ab6351c04a`, configuração DINO e U²-Net locais. A instalação adapta marching cubes para scikit-image/CPU, sem compilação CUDA; a inferência usa Metal/MPS quando disponível, ou CPU. `CAIXA_PRETA_OBJECT_DIR` e `CAIXA_PRETA_OBJECT_PYTHON` alteram o ambiente. Depois da instalação, os sockets Python são bloqueados, os caches são separados e o processo não recebe credenciais de provedores. Nenhuma imagem é enviada para fora. O diagnóstico não baixa pesos nem chama RunPod/SHARP.

Cada inferência avalia o campo em malha 192³ por blocos, fecha os limites do campo e rejeita superfícies abertas, vazias ou não finitas antes de publicar os arquivos. A orientação original é convertida para a convenção OpenCV do visualizador e para Y vertical no GLB. Gaussianas mantêm cor estimada, covariância tangencial e opacidade; PLY usa o formato 3DGS convencional. O perfil `object-surface-v1` identifica esta estimativa. Prévia e MP4 mantêm todas as 180 mil Gaussianas, abaixo do limite de amostragem do visualizador.

O ETA é independente do SHARP, baseado somente em fluxos completos do mesmo motor/perfil/processador. Sem amostras, mostra **2–10 min em Metal** ou **5–25 min em CPU**, como previsão provisória. **Observado em 05/12/2026:** uma foto recortada do morango gerou superfície fechada, 180 mil Gaussianas e o MP4 validado/copiado ao destino de teste em **43,79 s** no M4 Pro; o preditor isolado levou aproximadamente 10 s. Frente, dois perfis e verso foram inspecionados. Essa medição é específica, não garantia de fidelidade nem tempo para qualquer foto. Evidência: `.runtime/model-3d/_validation/object-360-2026-12-05/full-pipeline.json`; exemplo em `artifacts/modelo-3d-volume-2026-12-05/`.

## Neste Mac · Gaussian Splat

Essa opção conserva o fluxo **SHARP de foto com profundidade**, para vistas próximas da original; não completa o volume inteiro. Envie PNG, JPEG ou WebP (até 20 MB e 40 megapixels) e clique em **Gerar 3D neste Mac**. O SHARP oficial da Apple infere uma representação de Gaussian Splats usando Metal/MPS no Apple Silicon; se Metal não estiver disponível, usa CPU. A tarefa continua em processo separado ao fechar a aba. O Mac precisa continuar ligado. Há uma tarefa ativa por vez, compartilhada com as outras opções; cancelamento, retomada após falha e recarga da lista são privados.

O mesmo botão gera o splat e um **MP4 em loop, com giro contínuo de 360° no eixo Y, fundo preto, 1920×1080, 30 fps, 600 quadros/20 segundos e sem áudio**. O giro começa de frente e mantém a câmera parada e o objeto centralizado, como o movimento de volta completa do pós-demo. Os ângulos são `2π × quadro / 600`, sem repetir o primeiro quadro no final. O enquadramento considera toda a volta. Lacunas e distorções no verso continuam possíveis: a rotação mostra a reconstrução disponível de uma única foto.

Ao concluir, o worker salva automaticamente uma cópia em **`~/Downloads/<imagem>-360-loop-<id>.mp4`**, mesmo que a aba esteja fechada. A interface só marca **Concluído** depois dessa gravação e mostra o nome do arquivo. Arquivos existentes não são sobrescritos; uma repetição idêntica reutiliza o arquivo e uma colisão recebe sufixo. `CAIXA_PRETA_MODEL_3D_DOWNLOADS` altera o diretório do servidor (os testes usam uma pasta temporária). Se o Mac pedir permissão de acesso a Downloads ao processo que hospeda o servidor, permita a gravação e use **Retomar vídeo**; o MP4 privado permanece baixável pela aba. O destino é o Mac do servidor, não a pasta de um dispositivo remoto.

Resultados antigos, que tenham somente o splat, oferecem **Gerar vídeo 360°**. Falhas de renderização ou gravação oferecem **Retomar vídeo**, reaproveitando o splat salvo. Uma cópia em Downloads que falhou reaproveita também o MP4 validado, sem repetir inferência nem renderização.

O resultado também oferece **Abrir prévia 3D**, **Baixar Gaussian PLY**, **Baixar SPLAT** e **Baixar vídeo MP4**. Prévia e vídeo projetam covariâncias anisotrópicas em perspectiva/ortografia, ordenadas por profundidade; a prévia permite pequenos deslocamentos da câmera. Ambos usam amostragem estratificada de até 200 mil Gaussianas, com compensação da área dos splats; a tela da prévia fica limitada a 640 pixels por dimensão e o vídeo é renderizado em Full HD. Os arquivos PLY/SPLAT preservam todas as Gaussianas. O modelo não é uma malha GLB. O renderizador CUDA do SHARP não é chamado: o vídeo usa Three.js/WebGL/Metal, Chromium local, WebCodecs e FFmpeg. Cada ângulo produz um `VideoFrame` explícito; a fila do codificador tem controle de pressão para preservar os 600 quadros mesmo abaixo de 30 fps durante a produção. O H.264 Annex B é montado em MP4 a 30 fps, sem recaptura em tempo real; FFprobe confirma quadros, codec, formato, duração e ausência de áudio. O servidor temporário aceita somente conexões em `127.0.0.1` e bloqueia recursos externos.

Instalação única, sem serviços pagos:

```bash
npm run modelo-3d:sharp:setup
```

O comando usa Python 3.13, cria um ambiente isolado em `.runtime/model-3d-local/sharp/`, instala o código Apple fixado na revisão `aed6527499ef91cba3b54c18d49a870f25947190` e baixa aproximadamente 2,8 GB de pesos. Depois, clique em **Verificar novamente**. `CAIXA_PRETA_SHARP_DIR` altera esse diretório e `CAIXA_PRETA_SHARP_PYTHON` permite indicar seu Python já preparado. O código e os pesos têm [termos próprios da Apple](https://github.com/apple-aiml-research/ml-sharp/blob/main/LICENSE_MODEL), que restringem o modelo a pesquisa não comercial; a instalação não concede licença para outros usos.

Após essa preparação, a inferência lê apenas o checkpoint local e bloqueia conexões de rede no Python. O processo recebe um ambiente mínimo, sem credenciais do RunPod/OpenAI/Studio. Abrir a opção local, consultar diagnóstico e gerar não consulta nem ativa o RunPod; bloqueios do provedor e ausência do ImaginAR não impedem a conversão local.

Antes de gerar, a aba mostra uma faixa estimada para **imagem → splat → vídeo → Downloads**. Sem medições desse fluxo completo, usa uma previsão provisória de **90 s a 6 min em Metal** ou **4 a 20 min em CPU**; não é um benchmark. Após gerações completas, calcula uma faixa de 70% a 180% da mediana das últimas oito execuções no mesmo processador/dispositivo e perfil de vídeo. Tempos antigos de imagem → splat e retomadas somente do vídeo não calibram essa faixa. O tempo inclui Python/modelo, inferência, renderização, montagem, validação e gravação, excluindo instalação/download inicial. Durante a tarefa mostra tempo decorrido e previsão restante; se ultrapassar a faixa, informa o atraso sem inventar progresso. A inferência tem limite de 30 minutos e a captura de vídeo de 15 minutos; cancelar encerra o processo Python ou a captura local.

**OBSERVADO em 29/11/2026, antes do vídeo automático:** a imagem local `assets/intro-game-2/multiview/elisa-branco/views/00.png` (512×512) produziu PLY e SPLAT com **1.179.648 Gaussianas em 39,79 s**, incluindo o processo Python, num **Apple M4 Pro / 24 GB**, usando MPS. Essa medição não inclui vídeo nem gravação em Downloads e não calibra a previsão atual. Evidência privada: `.runtime/model-3d/_validation/sharp-local-2026-11-29/result.json`.

**OBSERVADO com vídeo automático no mesmo Mac:** imagem → splat → MP4 → Downloads concluiu em **61,81 s**. O arquivo `teste-modelo-local-360-loop-8096603d.mp4` foi salvo em Downloads; FFprobe confirmou H.264/yuv420p, Full HD, 30 fps, 600 quadros, 20 segundos e somente vídeo. A primeira amostra completa calibra a faixa em **43–112 s**. Evidência privada: `.runtime/model-3d/_validation/sharp-video-2026-11-29/full-pipeline.json`. A inspeção de quadros confirmou fundo/margens pretos, rotação e emenda próxima à diferença entre quadros adjacentes. A reconstrução monocular ficou muito fina e escura numa das vistas de perfil; gerar o giro não preenche superfícies ausentes.

Arquivos privados por tarefa: `.runtime/model-3d/<id>/input`, `task.json`, `model.ply`, `model.splat`, `splat-info.json`, `loop.mp4` e `splat-video-info.json`. Não entram em `showState`, SSE, projeção ou reset do espetáculo. A prévia só baixa o splat quando aberta.

## RunPod · modelo GLB + vídeo

1. Envie uma imagem PNG, JPEG ou WebP de até 20 MB. Prefira o objeto inteiro e bem iluminado. A remoção de fundo é opcional; o fundo do vídeo é sempre preto.
2. Use **Rápida (512)**, selecionada por padrão, ou escolha Padrão (1024)/Alta (1536) para maior resolução e tempo de processamento.
3. Autorize a cobrança dessa geração na conta RunPod configurada e clique em **Gerar modelo + vídeo**.
4. Acompanhe preparação, geração, renderização e montagem do vídeo. Ao concluir, baixe o GLB e o MP4. O vídeo pode ser visualizado em loop na própria aba.

O MP4 usa H.264/yuv420p, 1920×1080, 30 fps, 600 quadros/20 segundos, sem áudio e com giro uniforme de 360 graus no Y do GLB. A câmera fica 25° acima do objeto e começa em três quartos (35° de lateral), mostrando o topo e os lados. WebGL e Blender compartilham o perfil em `lib/model-3d/turntable-view.json`. O último quadro não repete o primeiro. O enquadramento considera a extensão total da rotação e a profundidade projetada pela câmera elevada; materiais e geometria importados são preservados. As partes ocultas do objeto são estimativas do gerador a partir de uma única imagem.

## Execução e recuperação

Para a opção RunPod, o servidor precisa estar neste computador, com Node 22.15+/24, Chromium do Playwright (`npx playwright install chromium`), Blender, FFmpeg e FFprobe instalados. A geração usa o pipeline **TRELLIS** já existente no checkout local do ImaginAR; não usa o SPAR3D nem troca de motor automaticamente. Não é necessário abrir o Studio ou pedir a um agente que rode comandos para cada imagem.

O vídeo usa Three.js/WebGL e a GPU local, com captura dos 600 ângulos e normalização para 30 fps. A captura H.264 sem quadros reordenados é aproveitada sem nova compressão; outros codecs são convertidos pelo FFmpeg. O servidor temporário fica somente em `127.0.0.1`, com rotas limitadas ao modelo e bibliotecas locais; requisições externas do navegador são bloqueadas. O Chromium recebe apenas variáveis do sistema, sem credenciais do provedor. Se a captura falhar ou perder quadros, o mesmo GLB passa ao Blender Eevee, sem nova inferência. Nesse caminho, Y glTF corresponde a Z no Blender.

Um processo Node separado continua trabalhando ao fechar a aba ou reiniciar apenas o servidor Next. Se o computador ou worker parar, volte à aba e use **Retomar tarefa**. Se o modelo já estiver salvo, **Retomar vídeo** executa apenas o trabalho local, sem nova geração paga. Falhas de geração não são reenviadas automaticamente. Uma submissão sem confirmação é exibida como `SUBMISSION_UNCERTAIN_DO_NOT_RETRY`: confira o job original no RunPod antes de iniciar outra geração.

**Cancelar tarefa** cancela o job original quando há um identificador confirmado e interrompe o render local. O cancelamento depende de acesso ao provedor; uma falha de conexão não comprova interrupção da cobrança. Há uma tarefa ativa por vez. Os resultados prontos ficam disponíveis após recarregar ou reiniciar o servidor.

Arquivos privados ficam em `.runtime/model-3d/<id>/`: original, `task.json`, fila isolada `studio/`, `model.glb`, `loop.mp4` e relatório de vídeo. Não entram no `showState`, SSE, reset de apresentação ou projeção. Quadros intermediários ficam em `frames-<versão do perfil>` e são removidos após um MP4 validado; em falhas ficam para retomada. A versão separa os quadros da câmera elevada dos antigos quadros frontais. Vídeos já concluídos mantêm o ângulo anterior até serem renderizados novamente a partir do GLB salvo. Esses dados locais não têm retenção automática: acompanhe o espaço em disco e faça backup dos resultados necessários.

## Configuração do servidor

O worker reutiliza `.env` do Studio e `api/local.settings.json` do ImaginAR somente no processo privado; valores de ambiente já definidos têm precedência. Nenhuma chave, URL assinada ou resposta bruta do provedor é enviada à interface. A fila e os arquivos do Studio original não são alterados.

Durante a inicialização, o worker local consulta os estados dos workers RunPod a cada 15 segundos. Quando identifica falha no worker associado ao job, ou uma inicialização sem workers anteriores em que todos os workers atuais falharam, cancela o job original. Logs são classificados em memória; não são salvos nem enviados à interface. Uma falha de permissão do registro é exibida como `GHCR_IMAGE_PULL_DENIED`. Se o cancelamento ficar sem confirmação, a aba mantém **Cancelar tarefa** e bloqueia novas gerações até reconciliar o job.

Antes do envio, o adaptador privado confirma duas leituras consecutivas de `workersMax>0` no controle v1, depois da ativação pelo controle v2. Não envia inferência durante essa espera. Uma rejeição HTTP 409 explicitamente identificada como `ENDPOINT_PAUSED` ou `ENDPOINT_NOT_READY`, sem ID de job, permite até três envios administrativos com nova confirmação de ativação entre eles. O primeiro sucesso encerra os envios. Erro desconhecido, ID retornado, falha de rede, resposta 5xx ou erro após iniciar a inferência nunca provoca repetição automática. Só status/código conhecidos entram no registro público; corpo bruto, URLs e credenciais são descartados.

O limite local de `GENERATING 3D` é 15 minutos somente no processo privado do Caixa Preta, alinhado à janela de execução já configurada no provedor. O limite anterior de cinco minutos cancelou o teste real de 1024 antes de existir um GLB. O checkout e os limites do Studio original não são alterados. Aumentar o limite evita o cancelamento prematuro; a redução de trabalho vem do perfil Rápida (512).

Após um acesso negado confirmado, `.runtime/model-3d/provider-block.json` impede novos envios com a mesma imagem e credencial de registro. O diagnóstico volta a avaliar a configuração depois de a credencial vinculada ao endpoint mudar; consultar o diagnóstico não inicia workers. A substituição de credenciais precisa de autorização operacional própria.

| Variável opcional | Padrão / finalidade |
| --- | --- |
| `CAIXA_PRETA_IMAGINAR_ROOT` | `../../ImaginAR/8th wall/buildable/imaginar`, relativo à raiz do Caixa Preta |
| `CAIXA_PRETA_MODEL_3D_DIR` | `.runtime/model-3d` |
| `CAIXA_PRETA_BLENDER_BIN` | Blender configurado pelo Studio ou `/Applications/Blender.app/Contents/MacOS/Blender` |
| `CAIXA_PRETA_FFMPEG_BIN` | `ffmpeg` no PATH |
| `CAIXA_PRETA_FFPROBE_BIN` | `ffprobe` no PATH |
| `CAIXA_PRETA_MODEL_3D_RENDERER` | WebGL por padrão; `blender` força a alternativa Eevee |
| `CAIXA_PRETA_SEGMENTATION_MODELS` | Cache `models/segmentation` do Studio original; somente o modelo de remoção de fundo necessário é copiado para a tarefa |

O ImaginAR deve ter dependências instaladas, Python de preparação em `STUDIO_SEGMENTATION_PYTHON` (ou `tools/segmentation/bin/python`), configuração de armazenamento, `RUNPOD_TRELLIS_ENDPOINT_ID`, `RUNPOD_TRELLIS_API_KEY` e `ENABLE_RUNPOD=1`. A remoção de fundo também precisa de `birefnet-general-lite.onnx` no cache original. Falhas locais de preparação não enviam inferência.

O diagnóstico é somente leitura. Confere dependências, configuração e saúde do endpoint, mas nenhum worker é iniciado por abrir a página, consultar status ou verificar novamente. A submissão explícita reutiliza a ativação sob demanda do ImaginAR (`min=0`, `max` de 0 para 1 quando necessário, idle timeout 10 s), sem alterar imagem, credencial, pool ou mínimo de workers. `0/0 Running` indica o limite máximo zero; o adaptador o abre antes do envio. Zero workers em repouso é esperado, mas não comprova inferência funcional nem custo final zero. O início a frio da GPU pode acrescentar minutos ao processamento; confira o faturamento RunPod.

A tentativa única autorizada em 11/11/2026 foi enviada pela nova aba com `objeto-01.png`, qualidade padrão, sem remoção de fundo. A preparação local concluiu, mas o worker confirmou novamente `denied` ao baixar a imagem privada GHCR, antes da inferência. Job local `5d2285fe-159f-41a3-9470-25eb6838c3d0`; job RunPod `d57dc17c-2ce2-4ebe-b694-92de9cd5b613-u1`. O monitor de teste cancelou o job e restaurou `min=0,max=0`; a leitura final mostrou fila vazia e nenhum worker. Não houve GLB nem MP4, nem repetição da inferência. A consulta imediata de faturamento não mostrou lançamentos, o que não comprova custo final zero. Evidências privadas: `.runtime/model-3d/_validation/2026-11-11/receipt.json`.

A correção operacional de 11/11/2026 foi explicitamente autorizada: a nova credencial `caixa-preta-trellis-ghcr-2026-11-11` foi vinculada somente ao endpoint `3yn597xooctr2k`. O token atual do GitHub CLI foi armazenado no RunPod com autorização específica para seus escopos existentes (`gist`, `read:org`, `repo`, `workflow`, `write:packages`); não é um token exclusivo de leitura. O valor não foi exposto nem salvo no projeto. A credencial anterior foi preservada. Leituras antes/depois confirmaram que imagem, GPU, escala, ambiente e demais parâmetros não mudaram. A continuidade desse acesso depende da validade/revogação do token cadastrado; o fluxo por imagem não depende de um agente ou do GitHub CLI.

O primeiro envio após essa correção recebeu HTTP 409 sem ID de job. A causa específica desse 409 não foi preservada pelo transporte original; propagação da ativação permanece hipótese. Depois de autorização para reconciliar rejeições administrativas, mantendo teto total de US$1 e no máximo uma inferência aceita, a mesma tarefa local foi retomada. O RunPod aceitou o job `5441efb8-26ce-4ce0-996c-77b303c203b1-u2`: cerca de 292 segundos de fila/inicialização, seguidos de 307 segundos de execução. O limite local anterior de cinco minutos em `GENERATING 3D` provocou cancelamento confirmado (`CANCELLED`), sem GLB recuperável. Não houve segunda inferência aceita. O endpoint voltou a `min=0,max=0`, sem fila nem workers; o faturamento consultado ainda não tinha lançamento consolidado. Evidências privadas: `.runtime/model-3d/_registry/repair-2026-11-11/receipt.json` e `.runtime/model-3d/_validation/2026-11-11-after-registry-fix/receipt.json`. A aceitação real de imagem → GLB → MP4 com os ajustes continua pendente.

O render integrado completo foi medido separadamente, sem GPU RunPod, em 11/11/2026 num Apple M4 Pro. Um GLB já existente do Studio produziu MP4 Full HD, 600 quadros, 30 fps e exatamente 20 segundos em **23,507 segundos**, incluindo captura, montagem e validação. Isso mede somente GLB → MP4, não o tempo de geração de uma imagem nova. Um GLB sintético também passou na conferência de fundo preto, enquadramento, rotação e continuidade da emenda. Evidências: `.runtime/model-3d/_validation/render-benchmark-2026-11-11/integrated-report.json`.

## Verificação

- `npm run test:modelo-3d:object`: gerador/vídeo simulados; admissão/cancelamento, idempotência, isolamento de credenciais, independência de SHARP/cloud, estimativas separadas, rejeição de superfície aberta e retomada sem repetir inferência.
- `npm run test:modelo-3d:object:geometry`: ambiente do objeto instalado; geometria conhecida fechada/aberta, volume em oito ângulos, orientação, covariâncias e exportações PLY/SPLAT, sem carregar pesos nem executar o modelo.
- `npm run test:modelo-3d:sharp`: preditor/vídeo simulados, sem baixar pesos nem executar inferência; independência da configuração cloud, idempotência entre motores, PLY/SPLAT/MP4, previsão do fluxo completo, cópia atômica em Downloads sem sobrescrita, retomada da gravação sem repetir inferência/render, falha de memória, cancelamento, admissão compartilhada e ambiente sem credenciais. O teste usa seu próprio diretório temporário de Downloads.
- `npm run test:modelo-3d`: orquestração com provedor local simulado, idempotência, falha do vídeo, retomada, cancelamento, submissão incerta, admissão concorrente, falha de startup/GHCR, cancelamento pendente, ativação com leitura antiga e reconciliação limitada de rejeições explícitas, sem repetir envios incertos ou já aceitos.
- `npm run test:modelo-3d:local`: preparação real do ImaginAR sem acesso ao provedor, alternativa Blender em 320×180/12 quadros e exportação WebGL/FFmpeg completa de um GLB sintético em 1920×1080/600 quadros/30 fps/20 segundos. Confere fundo, enquadramento, rotação, codificação e emenda do loop. Não envia jobs RunPod.
- `npm run build`: compilação da aplicação. `npm run test:modelo-3d:browser` cria seu próprio build em `.runtime/model-3d/_validation/` usando `CAIXA_PRETA_NEXT_DIST_DIR`, sem disputar `.next` com a apresentação ou outras sessões. Usa navegador na porta isolada 3321 (`CAIXA_PRETA_MODEL_3D_TEST_PORT` altera), geradores/provedor/vídeo simulados, modo objeto padrão com prévia giratória, SHARP legado, upload local sem consentimento de custo, PLY/SPLAT/GLB, autorização RunPod, perfil rápido padrão, recuperação da lista, downloads, byte ranges, separação pública/privada e bloqueio de outra origem. Não usa nem reseta a porta 3000.

Build, testes simulados e render local não validam inferência paga nem qualidade de um novo modelo inferido. Para validar o fluxo real, envie uma imagem pela aba e autorize uma geração com o custo correspondente. A conta RunPod e a máquina local devem continuar disponíveis durante o processamento.
