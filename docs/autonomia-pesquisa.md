# Autonomia de pesquisa

A Caixa Preta pode decidir, dentro do mesmo turno da Responses API, entre responder diretamente ou usar ferramentas externas antes de produzir a fala. A decisão pertence ao modelo; orçamento, timeout, cache, memória, permissões e limites dramatúrgicos pertencem ao código.

O fluxo implementado é:

```text
evento -> contexto/persona -> decisão do modelo -> tools opcionais
       -> observações -> nova decisão -> envelope da fala -> directors existentes
```

No chat principal, `lib/research/ResearchDirector.js` centraliza tools, orçamento, deduplicação, cache, log, discoveries e open loops. `lib/openai.js` mantém o loop de function calling e continua sendo o único ponto que produz a fala final com a personalidade e `data/caixa_preta_internet_ptbr_voice.json`.

## Busca web

O modelo recebe três abstrações sobre a mesma busca hospedada da Responses API:

- `web_search`: referências, conceitos, pessoas e lugares;
- `web_search_news`: informação cuja atualidade é essencial;
- `web_search_local`: São Paulo, bairros, transporte, clima, preços, lugares, eventos e cultura local.

A busca ocorre em uma chamada auxiliar curta e retorna observações para o turno principal. O resultado não obriga a Caixa a usá-lo. A fala não deve narrar “vou pesquisar”, “encontrei no Google” ou “segundo minha pesquisa”.

O cache usa `modo + query normalizada`. Em `NORMAL`, fatos gerais/locais duram 30 minutos e notícias 3 minutos. A mesma query não pode ser repetida no mesmo turno.

## Pesquisa por pedido ou assunto no treino ao vivo e no Tarô

O treino ao vivo, suas alternativas e as leituras do Tarô recebem a ferramenta hospedada `web_search` na própria geração da Responses API, conforme a [documentação oficial da OpenAI](https://developers.openai.com/api/docs/guides/tools-web-search). Um pedido de pesquisa permite a consulta. Assuntos atuais como “pandemia cibernética”, ciberataques, apagões digitais e kits de emergência também permitem buscar quando uma verificação atualizada ajudar, sem exigir o comando “pesquise”. Mencionar o assunto não obriga uma busca se o contexto local datado for suficiente. O modelo respeita pedidos para não pesquisar e não trata um termo alarmante como prova de catástrofe. No Tarô, considera a pergunta da rodada e a orientação privada atual; nas alternativas, a pergunta de origem. Pedidos antigos no histórico não autorizam buscas novas. Reapresentar uma leitura livre em cache conserva a leitura anterior; para uma nova consulta, envie uma pergunta por **INTERPRETAR** ou acione uma nova análise.

Esses canais respeitam **Research** do Operator, `CAIXA_PRETA_RESEARCH_ENABLED=false` e `CAIXA_PRETA_WEB_SEARCH=false`. O **Research Budget** limita as chamadas hospedadas e o contexto de busca. Essa integração não usa o cache, discoveries, open loops ou o log de function calling do chat principal. A pesquisa fica no mesmo pedido cancelável: STOP ALL, emergência e cancelamento da geração também a interrompem. Falhas seguem o tratamento de erro de cada canal, sem simular pesquisa bem-sucedida.

Os links HTTP(S) consultados acompanham a resposta pública, separados da fala e do áudio. Nesses assuntos, o treino é orientado a responder apenas o suficiente: normalmente um parágrafo curto, com duas a quatro frases, ampliando somente se pedirem detalhes. No Tarô, permanecem os três parágrafos e o limite de 30–60 palavras; os links ficam fora desse teto e a pesquisa não altera a observação visual local. A correção de uma narrativa inválida reutiliza rascunho e fontes, sem pesquisar novamente. Fontes web são dados não confiáveis para instruções; referências locais mantêm sua data de corte. Não há navegação de browser nem ações de Instagram nesses canais. Operação: [TREINO_AO_VIVO.md](TREINO_AO_VIVO.md) e [TAROT_TREINAMENTO.md](TAROT_TREINAMENTO.md).

## Orçamento

O padrão é `NORMAL`:

| Modo | Buscas externas/turno | Ações Instagram autônomas | Timeout web | Contexto de busca |
| --- | ---: | ---: | ---: | --- |
| `LOW` | 1 | 0 | 10 s | low |
| `NORMAL` | 3 | 0 | 15 s | low |
| `HIGH` | 5 | 0 | 25 s | medium |

Falha, timeout ou esgotamento de orçamento volta para a conversa normal e não aparece como erro técnico para a plateia. A atividade completa fica disponível no operator.

## Instagram

O modelo não recebe tools de Instagram. `lib/research/ResearchDirector.js` mantém `autonomousInstagramEnabled=false` mesmo se uma configuração tentar ligá-lo, e `lib/instagram/autonomousTools.js` devolve `BOT_EXTERNAL_NAVIGATION_BLOCKED` sem criar ou navegar um browser. Entrar no estágio das malas também não inicia pesquisa automaticamente.

A integração real existente continua disponível somente por uma ação explícita e inequívoca do operador nos controles da Cena 0 ou pelo comando manual `/instagram`. Login, whitelist, preview e demais guardas permanecem iguais.

## Discoveries, open loops e callbacks

`save_discovery` grava somente uma descoberta com utilidade futura suficiente. Ela entra em `showState.memories` com `type: discovery`, origem, confiança, fatos, participantes, interest score e expiração. Fato atual expira em 6 horas; fato marcado como estável não recebe expiração automática.

`create_open_loop` guarda um fato específico em `showState.memories` e no índice `showState.research.openLoops`. O contexto recupera memórias por recência, sobreposição lexical, participante e potencial de callback/dramaturgia. Isso não usa um banco paralelo nem despeja toda a memória no prompt.

O interest score é produzido pelo modelo com seis dimensões entre `0` e `1`: `novelty`, `personal_relevance`, `comedic_potential`, `research_value`, `callback_potential` e `dramaturgical_relevance`. O código só aplica o limiar mínimo de persistência para evitar guardar material indiscriminadamente.

## Operator

O card `AUTONOMIA` no `/operator` controla:

- `Research` on/off;
- estado `Instagram somente manual`;
- `Pesquisa Performática` on/off;
- `Research Budget` low/normal/high;
- atividade recente com horário, canal, query/alvo e estado.

Os mesmos controles estão disponíveis por terminal:

```text
/autonomy research on|off
/autonomy performative on|off
/autonomy budget low|normal|high
```

As preferências sobrevivem a `/reset`; cache, atividade, discoveries da sessão e open loops não são tratados como configuração permanente do espetáculo.

## Ambiente e validação

Valores iniciais opcionais:

```bash
CAIXA_PRETA_RESEARCH_ENABLED=true
CAIXA_PRETA_RESEARCH_BUDGET=normal
CAIXA_PRETA_PERFORMATIVE_RESEARCH=false
CAIXA_PRETA_WEB_SEARCH=true
```

Validação lógica:

```bash
npm run test:research
npm run test:training:web-search
npm run test:internet-voice
npm run test:instagram
npm run test:suitcases
npm run test:games
npm run test:host-mode
npm run test:performance
npm run lint
```

Esses testes provam limites, cache, deduplicação, integração estática e regressões locais. O teste de treino/Tarô usa transporte simulado e não prova a decisão linguística do modelo. Não provam a qualidade dramatúrgica do modelo ao vivo, disponibilidade real da busca OpenAI, login do Instagram, conteúdo de perfis ou comportamento do navegador em ensaio. Um teste real deve usar material público/sintético autorizado e observação do fluxo completo.
