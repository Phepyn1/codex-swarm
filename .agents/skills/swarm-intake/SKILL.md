---
name: swarm-intake
description: Ajuda o coordenador do Swarm a decidir se há informação suficiente para trabalhar, investigar ou pedir esclarecimento antes de delegar.
---

Avalie o pedido na conversa principal antes de criar uma execução ou abrir frentes. Use a conversa, as instruções do projeto e uma inspeção de leitura para descobrir o que já está disponível.

O coordenador deve conseguir identificar a entrega esperada, o alvo e os insumos acessíveis, as restrições que afetam o resultado e a evidência que vai confirmar a entrega. Para uma investigação, basta definir a pergunta e onde buscar evidências. Para uma implementação, cada frente precisa de escopo, dependências e verificação próprios antes de ser atribuída.

- Se a informação já estiver no projeto ou no histórico, consulte a fonte e prossiga. Para detalhes de implementação reversíveis que o usuário deixou em aberto, adote uma hipótese razoável e informe-a quando afetar o resultado.
- Se faltar uma informação que possa ser descoberta por leitura, investigue diretamente. Quando houver uma frente de descoberta independente e a delegação estiver autorizada, o coordenador pode abrir uma investigação delimitada com o `swarm-scout`. Defina a pergunta, as fontes e o retorno esperado antes de delegar. Reavalie o que já pode avançar ao receber os achados.
- Se faltar um insumo inacessível ou houver interpretações com entregas materialmente diferentes, peça na conversa principal apenas a informação que destrava a decisão. Explique em uma frase por que ela é necessária. Se toda a entrega depender da resposta, aguarde sem criar uma execução. Se houver uma parte independente, entregue o progresso verificável e indique qual parte depende da resposta.
- Se houver informação suficiente e a tarefa couber na conversa principal, execute diretamente. Abra um swarm quando houver frentes realmente independentes e benefício em delegá-las.

Reaplique a triagem se um membro devolver um bloqueio, se o escopo mudar ou se uma dependência se mostrar inacessível. Use os resultados disponíveis para concluir o que for possível. Se a entrega depender do usuário, traga a pergunta para a conversa principal em vez de deixá-la apenas no quadro.
