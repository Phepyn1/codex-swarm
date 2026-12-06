---
name: swarm
description: Coordena subagentes Codex em tarefas de engenharia com frentes independentes. Use quando o usuario pedir um swarm ou delegacao paralela com integracao e verificacao.
---

A conversa principal coordena o objetivo, as dependências e a entrega. Use subagentes quando a delegação estiver autorizada e houver trabalho independente com benefício esperado. Para tarefas pequenas, trabalhe diretamente. Se o cliente não expuser delegação, siga em modo sequencial e registre isso.

1. Inspecione as instruções e o estado inicial do projeto. Defina critérios de aceitação verificáveis. Use `swarm-scout` quando faltarem caminhos ou contratos para dividir o trabalho sem colisões.
2. Crie um registro com a skill irmã `swarm-board` (leia seu SKILL.md). Dê a cada tarefa ID, dependências, responsável, arquivos graváveis e verificação. Preserve o trabalho existente do usuário.
3. Abra frentes independentes com `swarm-builder`. Comece com até dois implementadores simultâneos e aumente apenas quando houver frentes separadas e capacidade. Em um workspace compartilhado, cada arquivo tem um único escritor, inclusive configs, lockfiles e saídas geradas. Serialize integrações e testes que disputam recursos. Use worktrees apenas quando disponíveis e compatíveis com o estado inicial.
4. Envie a cada agente um briefing curto com objetivo, escopo, estado inicial relevante, critérios e formato de devolução. Use os papéis registrados se disponíveis. Caso contrário, use explorer para leitura e worker para implementação com as mesmas restrições.
5. Integre os resultados comparando alterações com os escopos e com o estado inicial. Passe a revisão integrada a `swarm-verifier` com objetivo, diff e comandos. Peça ao responsável pela frente para corrigir achados confirmados. Reexecute as verificações afetadas. Se uma dependência falhar, continue as frentes independentes e registre o bloqueio.
6. Entregue resultado, evidências e pendências. Distingua testes executados, testes indisponíveis e impedimentos. Marque como concluído só o que cumpriu o critério aplicável.
