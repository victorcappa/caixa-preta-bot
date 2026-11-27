# Elenco em Gaussian Splatting

Geógrafa, Elisa de branco e Elisa de vermelho foram preparados a partir das seis fotografias fornecidas em 25/11/2026. O Piloto continua usando o GLB original solicitado anteriormente.

1. O gerador de imagens integrado criou uma folha com oito vistas por pessoa: frente, duas diagonais dianteiras, dois perfis, duas diagonais traseiras e costas. Os prompts completos, referências e hashes estão em `generation-prompts.json` e `reference-sources.json`. As folhas originais permanecem em cada pasta `turntable.png`.
2. `scripts/prepare-intro-splat.py` extrai as oito células, normaliza o enquadramento e estima um anel de câmeras; a interseção das silhuetas inicia posições 3D. As vistas dos Elisas usam `--direction -1`, conforme a orientação efetivamente gerada; a Geógrafa usa `1`.
3. `scripts/train-intro-splat.py` ajusta posição, covariância, rotação, opacidade e cor dos Gaussians com [metal-gauss](https://github.com/nandometzger/metal-gauss), na GPU Metal do Mac. Foram 6.000 passos, capacidade de 40.000 Gaussians e resolução máxima de 448 pixels por vista. Transparências são compostas sobre preto durante treino e avaliação. Nenhum job ou GPU RunPod foi usado.
4. `scripts/pack-intro-splat.py` remove Gaussians sem apoio em pelo menos seis máscaras e volumes muito grandes, preservando o PLY completo e produzindo o `.splat` compacto usado na página. O navegador usa SH0; os arquivos PLY mantêm os coeficientes SH completos. A representação é 3DGS anisotrópica treinada, não uma conversão dos modelos geométricos anteriores.

Os resultados finais ficam em `public/intro-game-2/splats/`; arquivos de treino, versões brutas e prévias ficam em `artifacts/intro-game-2-splats/`. A fonte do visualizador é `lib/intro-game/dos-splat.js`.

## Limites observados

As vistas são geradas por IA a partir de poucas fotos, com pequenas diferenças de pose, rosto e figurino. As câmeras são aproximadas; não houve captura fotogramétrica calibrada. A rotação funciona, mas pode apresentar deformações e duplicações em ângulos intermediários. Os números de PSNR dos relatórios usam as próprias vistas de treino: não comprovam fidelidade a vistas reais independentes. O primeiro relatório `geografa-black-training.json` mediu a avaliação sobre fundo branco por engano; esse PSNR é inválido para o treino sobre preto e não deve ser usado.

## Reproduzir localmente

Usar ambiente virtual isolado, Python 3.13, `torch==2.15.0`, `metal-gauss==0.2.1`, Pillow, NumPy, SciPy e plyfile. O pacote 0.2.1 exigiu `scripts/patch-intro-splat-metal.py`: finaliza o encoder do PyTorch e obtém o command buffer dentro da fila Metal antes de executar os kernels. O patch afeta apenas a cópia instalada no ambiente virtual. Não apaga locks de compilação. A tentativa com PyTorch 2.8 vazava memória de driver e foi abandonada; limites de memória não foram desativados.

Exemplo, com o Python desse ambiente no PATH:

```bash
python scripts/prepare-intro-splat.py assets/intro-game-2/multiview/geografa
python scripts/patch-intro-splat-metal.py
TORCH_EXTENSIONS_DIR=/private/tmp/caixa-intro-splat-build python scripts/train-intro-splat.py --blender assets/intro-game-2/multiview/geografa --steps 6000 --budget 40000 --start-active 30000 --max-resolution 448 --num-downscales 1 --resolution-schedule 1500 --lr-means 0.00006 --lr-means-end 0.000002 --noise-weight 100 --eval-every 3000 --sh-warmup 1500 --out artifacts/intro-game-2-splats/geografa-black-training.json --export artifacts/intro-game-2-splats/geografa-black.ply
python scripts/pack-intro-splat.py artifacts/intro-game-2-splats/geografa-black.ply public/intro-game-2/splats/geografa.splat --dataset assets/intro-game-2/multiview/geografa
TORCH_EXTENSIONS_DIR=/private/tmp/caixa-intro-splat-build python scripts/preview-intro-splat.py public/intro-game-2/splats/geografa.ply artifacts/intro-game-2-splats/geografa-preview.png
```

A geração das folhas usou a ferramenta integrada de imagens. O treinamento e a preparação dos splats foram executados localmente.
