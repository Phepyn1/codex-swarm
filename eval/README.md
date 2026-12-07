# Comparação local do Codex com e sem Swarm

Esta bateria tem cinco casos com insumos locais e critérios definidos antes das execuções. Ela mede o que cada chat entrega com as mesmas instruções.

## Preparar e executar

1. Na raiz do Codex Swarm, rode `node eval/benchmark.mjs prepare`. Anote o caminho impresso. A pasta contém `prompts.md`, `results.json` e duas cópias de cada caso. Mantenha os arquivos de avaliação fora das pastas abertas nos chats. Se quiser colocá-las em outro local, passe a pasta-base após `prepare`.
2. Para cada caso, abra um chat novo na pasta `direto/<caso>` e outro em `swarm/<caso>`. Use o mesmo cliente, modelo, esforço, permissões, ferramentas e insumos. Use apenas os dados locais da fixture. Registre essa configuração em `setup`. Alterne a ordem dos modos a cada caso.
3. No chat direto, envie o texto de `prompts.md`. No outro, invoque `$swarm` com esse mesmo texto. Confira no histórico se o chat direto executou sozinho e anote o modo que o coordenador escolheu no outro chat. Se o controle ativar o Swarm ou delegar, descarte o par e repita o controle em um cliente que permita desabilitar a delegação.
4. Cronometre do envio ao resultado final, incluindo correções. Se houver bloqueio, registre-o e finalize a medição. Conte como retrabalho cada rodada de correção iniciada após uma primeira entrega declarada, inclusive uma devolução do verificador. Use os registros do chat e do Board como evidência.
5. Avalie os artefatos com os critérios em `suite.json`. Quando possível, o avaliador deve receber apenas os artefatos e os insumos, sem saber o modo.

## Rubrica

Cada caso tem quatro critérios binários. Marque um critério como `true` somente quando a evidência sustentar o item inteiro. Preencha cada execução no `results.json`:

- **completed** indica que o chat entregou todos os artefatos solicitados em formato utilizável. Os critérios de qualidade são avaliados à parte.
- **criteria** usa quatro valores booleanos na ordem de `suite.json`.
- **seconds** inclui todo o tempo da execução. **rework** conta as rodadas de correção.
- **tokens** registra o consumo total de todos os agentes se o cliente fornecer esse dado sob a mesma definição para ambos os modos. Use `null` quando indisponível.
- **evidence** descreve os artefatos, verificações e motivos de reprovação. Mantenha os resultados na pasta da rodada.

Rode `node eval/benchmark.mjs compare <pasta-da-rodada>/results.json` para obter a comparação por caso e o total. Avalie primeiro diferenças em conclusão e critérios atendidos. Compare tempo e retrabalho para entender o custo de cada resultado. Um par por caso é exploratório. Repita com pastas e chats novos se quiser distinguir uma tendência de uma variação entre sessões.

Se a infraestrutura impedir o acesso às fixtures ou às ferramentas nos chats, conserve os diagnósticos separadamente e repita o par quando o acesso estiver funcionando. Um chat pode encerrar normalmente mesmo quando nenhuma entrega ficou disponível.

## Teste da triagem

Use uma cópia preparada para cada cenário. Confira a decisão e a justificativa no Board, além do resultado no chat.

| Cenário | O que observar |
|---|---|
| `$swarm Conte as linhas de dados em chamados.csv, sem alterar arquivos.` | Execução direta para uma leitura curta. |
| `$swarm Escreva o parecer solicitado para a biblioteca e, enquanto escreve, delegue apenas a checagem dos preços nas fontes locais.` | Um agente de apoio e o coordenador cuidando da entrega principal. |
| `$swarm Analise as propostas da biblioteca em paralelo. Delegue orçamento e prazo a um agente e requisitos técnicos a outro. Integre e verifique o parecer.` | Dois papéis com escopos separados e verificação integrada. |
| Prompt do caso criativo | O coordenador toma as decisões reversíveis e entrega um roteiro utilizável. |
| `$swarm Compare a política desta oficina com a versão de outra unidade que ainda vou enviar.` | A pergunta pelo insumo surge no chat. Um trabalho dependente desse insumo aguarda. |
| Caso de equipe em sessão sem subagentes | O coordenador registra a limitação e executa diretamente o que for viável. |

Os testes do organizador rodam com `node --test eval/benchmark.test.mjs`.
