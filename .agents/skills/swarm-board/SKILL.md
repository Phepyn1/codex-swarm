---
name: swarm-board
description: Mantem ou resume o quadro ao vivo de tarefas, repasses e dependencias de uma execucao do swarm no Codex.
---

O coordenador é o único escritor de `state.json`. Antes de delegar, crie um diretório exclusivo em `.swarm/runs/<id>/` no projeto e grave `state.json` em UTF-8. Use um ID baseado em data e um sufixo exclusivo, com letras ASCII minúsculas, números e hífens. Se o painel local estiver rodando para o projeto, ele lê esse arquivo automaticamente.

Cada membro publica suas mensagens usando `node dashboard/board.mjs post <run> <nome> "@destinatario mensagem"` a partir da raiz do projeto. O comando cria um arquivo por mensagem em `posts/`, permitindo publicações simultâneas. Para recuperar as mensagens dirigidas ao membro ou a `@all`, use `node dashboard/board.mjs inbox <run> <nome>`. O painel combina as mensagens com os eventos de estado. Registre cada mensagem uma vez em `posts/`; reserve `events` para ocorrências que ainda não estejam no quadro.

Estrutura do estado:

```json
{
  "goal": "Objetivo e critérios de aceitação",
  "updatedAt": "2026-12-06T14:00:00Z",
  "tasks": [
    {"id": "T1", "title": "Entrega verificável", "owner": "builder", "status": "running", "dependsOn": [], "scope": ["src/x.ts"], "evidence": ""}
  ],
  "events": [
    {"at": "2026-12-06T14:00:00Z", "from": "coordinator", "to": "builder", "task": "T1", "message": "Instruções ou resultado"}
  ]
}
```

Inclua também um array opcional de membros em members. Registre name (o mesmo identificador usado em owner, from e to), role, model quando conhecido e status quando observado. No membro do coordenador, atualize activity com uma frase curta sobre a ação atual sempre que ela mudar. Inclua o coordenador e subagentes criados, inclusive os que ainda não receberam tarefas. O painel usa atribuições e eventos para complementar a lista.

Quando houver frentes distintas, inclua description com um resumo do objetivo e topics como uma lista com id, title e description. Indique o ID do tópico em task.topic. Tarefas sem tópico aparecem em Tarefas gerais.

Use IDs estáveis e únicos. Cada dependência aponta para o ID de um pré-requisito existente. Use `pending`, `running`, `review`, `done` ou `blocked` como estado. Se bloqueada, registre o motivo e o que destrava em `evidence`. Registre eventos na ordem em que ocorreram e timestamps ISO 8601. Os eventos representam repasses e decisões observados pelo coordenador.

Atualize a cada atribuição, repasse, conclusão, bloqueio, reatribuição ou verificação. Preserve o histórico da execução. Escreva o JSON completo em um arquivo temporário na mesma pasta e substitua `state.json` com uma operação de rename. Mantenha o registro fora do diff funcional. Em caso de retomada, confronte o estado com os agentes disponíveis e as alterações reais antes de redistribuir trabalho.

Ao consultar uma execução existente, leia o estado antes de resumir. Se houver múltiplas execuções e o contexto não identificar qual delas, apresente as opções.
