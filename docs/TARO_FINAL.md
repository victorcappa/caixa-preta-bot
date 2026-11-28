# Tarô Final

A aba **Tarô Final** abre o controle privado `/taro-final/controle`; **ABRIR PROJEÇÃO** abre `/taro-final`. Abrir as páginas não inicia leitura nem muda o modo ativo. **INICIAR TARÔ FINAL** habilita o reconhecimento local e troca a rodada. **INICIAR PRÓLOGO**, na aba TARÔ, retorna ao modo original.

**CHAMAR ATENÇÃO**, no cabeçalho do controle, dispara o mesmo sinal sonoro duplo do bot, pela saída de áudio compartilhada e com o volume atual. Funciona também com a leitura parada; não inicia nem interrompe a interpretação. Se o navegador bloquear o áudio, o controle informa a falha para permitir uma nova tentativa ou reconexão.

## Perfil próprio

Como no prólogo, cada leitura revela apenas parte da dramaturgia, relacionada à carta tirada, em **um ou dois parágrafos curtos**. Prefere um parágrafo; o segundo só desenvolve a mesma ponte entre imagem, ação cênica e reflexão. O bot interpreta o futuro da peça, suas tensões e possibilidades, sem ficar apenas no relato dos acontecimentos. O padrão é **Reflexivo e interpretativo**, **Liberdade interpretativa 65**, até **60%** para a associação com a carta, **1 cena por leitura**, **1 ação ou dispositivo por cena** e **até 100 palavras**. **USAR LEITURA BREVE** restaura esse perfil sem apagar o percurso já apresentado. Os ajustes podem ser preparados antes de iniciar o Final.

- **Tom**: reflexivo e interpretativo por padrão; também permite exposição direta, narração ou linguagem poética. A reflexão parte de uma ação escrita e de um elemento da carta.
- **Liberdade interpretativa**: zero relaciona a carta por forma, posição ou gesto às ações escritas; valores maiores ampliam a interpretação do bot, suas reflexões e hipóteses sobre a continuação. Desdobramentos imaginados devem ser apresentados como possibilidades, sem confundi-los com acontecimentos do roteiro.
- **Espaço para associação com a carta**: de 0 a 70% do texto, integrando a imagem às ações reveladas. Mesmo em zero, há uma ponte visual direta; zero elimina apenas a interpretação simbólica.
- **Cenas por leitura**: 1 ou 2. **Detalhes por cena**: 1 ou 2 ações/dispositivos concretos.
- **Limite de palavras**: padrão 100, ajustável de 40 a 120; a extensão mínima é de até 40 palavras e acompanha limites menores. O limite de dois parágrafos vale em todos os ajustes.

A geração do Final tem instruções próprias e não recebe a personalidade, o perfil de expressão, os exemplos de HOST ou o histórico de respostas do bot principal. Ajustes ficam em `tarot.finalReading.settings`, persistidos pelas preferências existentes. Perfis salvos anteriores à versão 2 migram para a leitura breve por afinidade; limites antigos acima de 120 são reduzidos ao novo teto. Uma mudança cancela geração ainda pendente e vale para a próxima leitura; **INTERPRETAR CARTA ATUAL** permite ler novamente com os novos ajustes.

A fala usa Piloto, Copiloto, Geógrafa/Gamer, Borboleta, Vivo, Morto e Técnicos. Apresenta quem faz o quê e com quais objetos. Marca a continuação como proposta, sem repetir “talvez” em cada ação já escrita. A interpretação pode refletir sobre o sentido das ações e imaginar desdobramentos, marcando-os como hipóteses e preservando o que está escrito. Um elemento ou relação real da carta conduz a revelação do trecho: a associação e as ações aparecem na mesma fala, sem uma descrição solta seguida de sinopse.

## Fonte e ponto atual da peça

O material é `assets/dramaturgia/proximas-etapas-da-peca.pdf`, 12 páginas, cenas 7–15. `lib/tarot/final-source.js` usa a extração integral existente em `knowledge/sources/proximas-etapas-da-peca.json`, verificando hash e estrutura; o arquivo integral é preservado, mas cada geração recebe somente o mapa das cinco cenas futuras (11–15) e o texto integral das selecionadas. A Pietà (cena 10) já está acontecendo durante o Tarô Final: ela e os trechos anteriores ficam fora do planejamento, das sínteses enviadas e dos papéis dos personagens. Nenhum percurso pode escolhê-los. As sínteses de `final-reading.js` são literais e acompanham ações/dispositivos verificáveis.

**Priorizar afinidade com a carta** é o padrão: primeiro entram cenas com pontes editoriais para a carta reconhecida; entre elas, a cobertura favorece as menos apresentadas. A instrução exige explicitar a relação entre um elemento visual real e uma ação, objeto ou pergunta do trecho integral do PDF. As reflexões devem nascer desses detalhes, evitando comentários genéricos sobre memória ou corpo. Cada leitura revela um recorte; não há obrigação de resumir toda a continuação. Esse modo permite voltar aos mesmos trechos. Gerar outra leitura no retorno é opcional; reaproveitamento exige a mesma versão, perfil e limite de palavras.

**Panorama: início, meio e fim** e **Seguir a ordem das cenas** continuam como opções. Priorizam cenas menos apresentadas, em recortes de uma ou duas cenas, sempre ligados à carta e com no máximo dois parágrafos. Uma nova apresentação da carta avança o percurso; movimento contínuo não dispara novas chamadas.

Depois do reconhecimento estável, a interpretação do Final continua mesmo se a câmera perder a carta. O retorno da mesma carta durante a geração ou apresentação mantém a leitura existente. Uma pausa no processamento da câmera não conta como retirada e reapresentação. A fala só avança com a carta visível; trocar de carta, interromper pelo controle, alterar o perfil ou encerrar a rodada continua cancelando a geração anterior. O prólogo conserva seu cancelamento ao perder a carta.

O indicador privado conta somente leituras que terminaram sua apresentação. Geração, perda da carta, interrupção, falha ou resposta cancelada não avançam a cobertura. Uma confirmação duplicada não conta duas vezes; reapresentar uma resposta em cache também não. **REINICIAR PERCURSO** zera o indicador e a fala atual, conservando perfil, conversa e acervo. A cobertura é execução da sessão e não preferência: reset/recovery a limpa, preservando os ajustes.

## Contrato e limites

A versão narrativa 7 do Final usa `paragraphs` (um ou dois parágrafos, cada um com trechos e IDs visuais) e os IDs das cenas planejadas no JSON privado. A validação exige no máximo dois parágrafos, um elemento identificado de cada carta, personagens, extensão mínima curta e correspondências com ações/dispositivos de cada cena; alegar IDs sem detalhes no texto falha. Menções explícitas à Pietà são rejeitadas e permitem a correção única. Leituras de versões anteriores não são reaproveitadas, incluindo as que podiam anunciar a cena atual como futura. É uma verificação lexical, não prova de fidelidade semântica ou qualidade artística. Uma saída inválida permite uma única correção no mesmo trabalho cancelável; falhas de rede/provedor não ganham repetição automática.

Sessão, SSE, catálogo, câmera, áudio, layout e histórico permanecem na arquitetura existente. Só o modo ativo captura/apresenta. Configurações, planejamento, evidências e textos integrais não entram na projeção nem na conversa pública. O acervo guarda a fala e os IDs das cenas; a projeção recebe texto e elementos visuais. O Final não entra em chão/autonomia nem pesquisa web. O prólogo mantém versão 3 e limite próprio de 30–60 palavras.

O controle usa uma área rolável e a projeção encaixa o texto entre 24 px e o tamanho escolhido; desativar o encaixe nas opções de composição continua respeitado. Servidor com controller anterior à versão 13 retorna `TAROT_RUNTIME_RESTART_REQUIRED`; reinicie em um ponto seguro conforme `docs/brain/OPERATIONS.md` e inicie o modo desejado.

Na projeção do Final, os elementos da carta ficam acima da câmera na coluna direita; o texto continua à esquerda. As posições desses dois blocos usam `tarot-final-elements` e `tarot-final-vision`, independentes das posições do prólogo. **AJUSTAR LAYOUT** salva e restaura esses blocos do Final; o outro Tarô conserva câmera acima e elementos abaixo.

Verificação: `npm run test:tarot:final`, `npm run test:tarot:final:browser`, testes existentes de experiência, preferências e acervo, lint direcionado e checks do brain. A auditoria usa tracker real, câmera sintética e modelo simulado em servidor isolado. A fidelidade e o tom de uma leitura de modelo real, câmera/Safari físicos, projeção e som exigem ensaio próprio.
