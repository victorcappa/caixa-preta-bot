# Tarô Final

A aba **Tarô Final** abre o controle privado `/taro-final/controle`; **ABRIR PROJEÇÃO** abre `/taro-final`. Abrir as páginas não inicia leitura nem muda o modo ativo. **INICIAR TARÔ FINAL** habilita o reconhecimento local e troca a rodada. **INICIAR PRÓLOGO**, na aba TARÔ, retorna ao modo original.

## Perfil próprio

O padrão é **Descritivo e objetivo**, **Liberdade interpretativa 0**, associação com a carta limitada a **10%**, **3 cenas por leitura** e **2 ações ou dispositivos por cena**. **USAR LEITURA OBJETIVA** restaura esse perfil sem apagar o percurso já apresentado. Os ajustes podem ser preparados antes de iniciar o Final.

- **Tom**: exposição direta, narração de acontecimentos ou linguagem poética ancorada nas cenas.
- **Liberdade interpretativa**: zero restringe a fala ao que está escrito; valores maiores admitem associações breves. Não autoriza inventar acontecimentos como fatos.
- **Espaço para associação com a carta**: de 0 a 30% do texto; o restante apresenta a dramaturgia. Mesmo em zero, uma identificação visual breve ancora os elementos da imagem.
- **Cenas por leitura**: 2, 3 ou 4. **Detalhes por cena**: 2 ou 3 ações/dispositivos concretos.
- **Limite de palavras**: padrão 180, com faixa mínima 120; limite ajustável de 120 a 240. A extensão mínima acompanha o ajuste.

A geração do Final tem instruções próprias e não recebe a personalidade, o perfil de expressão, os exemplos de HOST ou o histórico de respostas do bot principal. Ajustes ficam em `tarot.finalReading.settings`, persistidos pelas preferências existentes. Uma mudança cancela geração ainda pendente e vale para a próxima leitura; **INTERPRETAR CARTA ATUAL** permite ler novamente com os novos ajustes.

A fala usa Piloto, Copiloto, Geógrafa/Gamer, Borboleta, Vivo, Morto e Técnicos. Apresenta quem faz o quê e com quais objetos. Marca a continuação como proposta, sem repetir “talvez” em cada ação já escrita. Hipóteses ficam nos pontos realmente abertos do documento. Três parágrafos organizam as cenas; não exigem uma observação, uma filosofia e uma metáfora final.

## Documento inteiro e percurso

O material é `assets/dramaturgia/proximas-etapas-da-peca.pdf`, 12 páginas, cenas 7–15. `lib/tarot/final-source.js` usa a extração integral existente em `knowledge/sources/proximas-etapas-da-peca.json`, verificando hash e estrutura; cada geração recebe o mapa das nove cenas e o texto integral das cenas selecionadas. As sínteses de `final-reading.js` são literais e acompanham ações/dispositivos verificáveis.

**Panorama: início, meio e fim** é o padrão. Com o indicador zerado e três cenas por leitura, o percurso é 7/10/13, depois 8/11/14, depois 9/12/15. Assim entram reencenação, espelhos, videoclipe, ritual/Pietà, ferramentas/ilha virtual, galos, Borboleta, glitch/corpo em pixel e bicicleta. **Seguir a ordem das cenas** percorre o documento cronologicamente. Os dois modos priorizam cenas menos apresentadas e uma nova apresentação da carta avança o percurso, mesmo sendo uma carta anterior. Movimento contínuo não dispara novas chamadas.

**Priorizar afinidade com a carta** permite voltar aos trechos mais próximos dos signos visuais. Nesse modo, a opção de gerar nova leitura no retorno fica disponível; reaproveitamento exige a mesma versão, perfil e limite de palavras.

Depois do reconhecimento estável, a interpretação do Final continua mesmo se a câmera perder a carta. O retorno da mesma carta durante a geração ou apresentação mantém a leitura existente. Uma pausa no processamento da câmera não conta como retirada e reapresentação. A fala só avança com a carta visível; trocar de carta, interromper pelo controle, alterar o perfil ou encerrar a rodada continua cancelando a geração anterior. O prólogo conserva seu cancelamento ao perder a carta.

O indicador privado conta somente leituras que terminaram sua apresentação. Geração, perda da carta, interrupção, falha ou resposta cancelada não avançam a cobertura. Uma confirmação duplicada não conta duas vezes; reapresentar uma resposta em cache também não. **REINICIAR PERCURSO** zera o indicador e a fala atual, conservando perfil, conversa e acervo. A cobertura é execução da sessão e não preferência: reset/recovery a limpa, preservando os ajustes.

## Contrato e limites

A versão narrativa 5 do Final exige os IDs das cenas planejadas no JSON privado. A validação exige personagens, extensão mínima e correspondências com ações/dispositivos de cada cena; alegar IDs sem detalhes no texto falha. É uma verificação lexical, não prova de fidelidade semântica ou qualidade artística. Uma saída inválida permite uma única correção no mesmo trabalho cancelável; falhas de rede/provedor não ganham repetição automática.

Sessão, SSE, catálogo, câmera, áudio, layout e histórico permanecem na arquitetura existente. Só o modo ativo captura/apresenta. Configurações, planejamento, evidências e textos integrais não entram na projeção nem na conversa pública. O acervo guarda a fala e os IDs das cenas; a projeção recebe texto e elementos visuais. O Final não entra em chão/autonomia nem pesquisa web. O prólogo mantém versão 3 e limite próprio de 30–60 palavras.

O controle usa uma área rolável e a projeção encaixa o texto entre 24 px e o tamanho escolhido; desativar o encaixe nas opções de composição continua respeitado. Servidor com controller anterior à versão 13 retorna `TAROT_RUNTIME_RESTART_REQUIRED`; reinicie em um ponto seguro conforme `docs/brain/OPERATIONS.md` e inicie o modo desejado.

Verificação: `npm run test:tarot:final`, `npm run test:tarot:final:browser`, testes existentes de experiência, preferências e acervo, lint direcionado e checks do brain. A auditoria usa tracker real, câmera sintética e modelo simulado em servidor isolado. A fidelidade e o tom de uma leitura de modelo real, câmera/Safari físicos, projeção e som exigem ensaio próprio.
