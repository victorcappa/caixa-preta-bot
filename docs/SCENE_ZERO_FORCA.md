# Forca: reprodução e prevenção de travamentos

A saída de uma rodada ativa executava `poesrobotSoundEngine.stopHangmanMusic()` em `SceneZeroProjectionLayer`. O nome inexistente lançava `ReferenceError` e o `PublicErrorBoundary` substituía a projeção por **SINAL INTERROMPIDO**. Acertar, revelar, perder e sair da etapa acionam essa limpeza. O servidor podia continuar avançando: consultar apenas o estado não comprovava que a projeção funcionava.

A limpeza usa `robotSoundEngine`. O boundary mantém sua assinatura do estado fora da árvore com erro; uma mudança de sessão, etapa ou seleção de mala permite montar novamente a projeção. Uma atualização de conversa na mesma etapa não provoca tentativas contínuas.

Havia também um bloqueio independente no teclado: enviar a palavra por Enter deixava o foco no campo vazio **PALPITE COMPLETO**, onde as setas são tratadas como edição. Ao concluir ou perder a tentativa, o controle libera esse foco. Durante uma tentativa ativa, o campo continua disponível para digitar outros palpites.

## Regressão integrada

```sh
npm run test:scene-zero:hangman:flow
```

O comando cria uma cópia compilada, servidor em porta dinâmica diferente de 3000 e runtime separados. Não aponta para a apresentação em andamento. Usa as APIs, SSE, controlador e projeção reais; não simula respostas do jogo. O resultado físico da gincana é marcado pelo teste; câmera, microfone e som físico não são certificados. Não usa modelo externo.

Cenários:

- Revelar a palavra.
- Errar quatro palavras, repetir e acertar com Enter.
- Errar quatro palavras e revelar.
- Acertar a palavra com Enter.
- Acertar pelo botão ENVIAR PALPITE.
- Acertar pelas letras.
- Deixar o tempo real esgotar, repetir e acertar.
- Trocar de etapa durante a forca ativa.
- Injetar uma falha de limpeza uma única vez para verificar recuperação pelo índice, sem recarregar a projeção. Essa injeção testa recuperação; a reprodução original não depende dela.

O relatório JSON registra ações HTTP, estados, foco, texto público, falhas do boundary e capturas de tela. O caminho da evidência é impresso no fim. As verificações exigem resultado visível, ausência de **SINAL INTERROMPIDO**, avanço pelas setas e chegada à Mala 1. `pageerror` sozinho não basta: React pode capturar o erro e reportá-lo apenas em `/api/reliability`.

Para comparar uma compilação isolada anterior, `CAIXA_PRETA_OPERATOR_AUDIT_ROOT` seleciona a cópia; `HANGMAN_EXPECT_PROGRESS=0` registra falhas esperadas sem tratá-las como aprovação da correção. `HANGMAN_AUDIT_CASES` seleciona cenários e `HANGMAN_AUDIT_LABEL` identifica o relatório. A execução normal exige sucesso.
