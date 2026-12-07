---
name: swarm-intake
description: Ajuda o coordenador do Swarm a decidir se há informação suficiente para trabalhar, investigar ou pedir esclarecimento antes de delegar.
---

Avalie o pedido na conversa principal antes de criar uma execução ou abrir frentes. Use a conversa, as instruções do projeto e uma inspeção de leitura para descobrir o que já está disponível.

O coordenador deve conseguir identificar a entrega esperada, o alvo e os insumos acessíveis, as restrições que afetam o resultado e a evidência que vai confirmar a entrega. Para uma investigação, basta definir a pergunta e onde buscar evidências. Para uma implementação, cada frente precisa de escopo, dependências e verificação próprios antes de ser atribuída.

- Se a informação já estiver no projeto ou no histórico, consulte a fonte e prossiga. Para detalhes de implementação reversíveis que o usuário deixou em aberto, adote uma hipótese razoável e informe-a quando afetar o resultado.
- Se faltar uma informação que possa ser descoberta por leitura, investigue diretamente. Quando houver uma frente de descoberta independente e a delegação estiver autorizada, o coordenador pode abrir uma investigação delimitada com o `swarm-scout`. Defina a pergunta, as fontes e o retorno esperado antes de delegar. Reavalie o que já pode avançar ao receber os achados.
- Se faltar um insumo inacessível ou houver uma decisão que depende de uma preferência ou autorização do usuário, peça na conversa principal apenas a informação que destrava a decisão. Explique em uma frase por que ela é necessária. Se toda a entrega depender da resposta, aguarde sem criar uma execução. Se houver uma parte independente, entregue o progresso verificável e indique qual parte depende da resposta.

## Escolha do modo

- `direct`: trabalhe na conversa principal se a tarefa for pequena, se as frentes precisarem das mesmas decisões ou se a sessão não permitir delegação.
- `assist`: delegue uma única investigação ou verificação com um retorno definido quando ela puder avançar enquanto você trabalha na entrega principal.
- `team`: abra uma equipe quando houver pelo menos duas frentes independentes, com escopos claros e resultados integráveis. Comece com até dois executores em paralelo.

Registre o modo e a justificativa no Board quando houver trabalho que possa avançar. Reavalie a escolha se os insumos ou o escopo mudarem.

## Pedidos criativos abertos

Quando o usuário delegar a direção criativa, escolha um conceito coerente com o pedido e siga. Assuma as decisões de design que o projeto pode testar e revisar. Antes de dividir o trabalho, transforme os elementos que dão identidade ao pedido em critérios observáveis no resultado integrado.

Quando as partes dependerem da mesma direção criativa, produza primeiro uma amostra integrada que permita conferir o conceito. Use a amostra para definir os contratos das extensões que puderem avançar em paralelo.

Reaplique a triagem se um membro devolver um bloqueio, se o escopo mudar ou se uma dependência se mostrar inacessível. Use os resultados disponíveis para concluir o que for possível. Se a entrega depender do usuário, traga a pergunta para a conversa principal em vez de deixá-la apenas no quadro.
