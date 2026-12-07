---
name: swarm-board
description: Mantem ou resume o quadro ao vivo de tarefas, repasses e dependencias de uma execucao do swarm no Codex.
---

## Abrir o painel

Ao iniciar `$swarm`, execute `& '<instalação>/dashboard/open-board.ps1' -Project '<raiz do projeto>'` no PowerShell. Resolva a instalação a partir do diretório que contém esta skill. O script inicia ou reutiliza o servidor do projeto e tenta abrir a aba Board no navegador padrão. Se o cliente oferecer um navegador integrado, use `-NoBrowser` e abra nele a URL impressa pelo script. Em outros sistemas, inicie `node dashboard/server.mjs "<raiz do projeto>" --port=0` em uma sessão persistente e abra a URL informada com `?view=board`. Se o cliente impedir a abertura, informe o motivo e mostre a URL recebida no chat, quando disponível. Prossiga com a triagem. A abertura do painel não cria uma execução.

O coordenador é o único escritor de `state.json`. Antes de delegar, crie um diretório exclusivo em `.swarm/runs/<id>/` no projeto e grave `state.json` em UTF-8. Use um ID baseado em data e um sufixo exclusivo, com letras ASCII minúsculas, números e hífens. Se o painel local estiver rodando para o projeto, ele lê esse arquivo automaticamente.

Cada membro publica mensagens com `node dashboard/board.mjs post <run> <nome> "@destinatario mensagem"` a partir da raiz do projeto. O comando grava um arquivo por mensagem em `posts/`. Use `node dashboard/board.mjs inbox <run> <nome>` para ler mensagens dirigidas ao membro ou a `@all`. Confirme uma mensagem lida com `node dashboard/board.mjs ack <run> <nome> <postId>`. Uma confirmação repetida tem o mesmo efeito. Use os posts para mensagens e os eventos para decisões e mudanças de estado.

## Encaminhamento e espera

- O inbox mostra o estado por destinatário. A mensagem começa `pending`. Para um agente trabalhando, ela fica disponível no inbox. Para um agente em espera, envie em um follow-up os IDs pendentes acionáveis quando o cliente oferecer essa operação. Peça que consulte o inbox, confirme os IDs lidos e aja sobre as mensagens relevantes.
- Após a ferramenta aceitar o encaminhamento, o coordenador grava em `state.deliveries[postId][nome]` o objeto `{"status":"forwarded","at":"<ISO 8601>"}`. A confirmação escrita pelo destinatário em `acks/` tem precedência e aparece como `confirmed`. Confirme também as mensagens que o coordenador ler. Mensagens informativas podem aguardar a próxima leitura sem despertar o destinatário.
- Use o par ID da mensagem e destinatário para deduplicar. Na retomada, confira as confirmações, o estado registrado e os agentes disponíveis. Se o envio anterior estiver incerto, use o mesmo ID e instrua o destinatário a verificar se já tratou a mensagem antes de agir. Se o cliente recusar a retomada, registre o motivo e deixe a mensagem pendente para leitura posterior.
- Em uma execução incompleta sem agente trabalhando nem tarefa pronta para avançar, grave `wait: {reason, detail}`. Use `peer` para dependência entre frentes, `user` para insumo aguardado na conversa principal e `client` para limitação de capacidade, cota ou ferramentas. Em `detail`, diga o que destrava. Limpe o campo quando puder avançar ou concluir.

Estrutura do estado:

```json
{
  "goal": "Objetivo e critérios de aceitação",
  "updatedAt": "2026-12-06T14:00:00Z",
  "mode": "team",
  "modeReason": "Há duas frentes independentes com entregas integráveis.",
  "tasks": [
    {"id": "T1", "title": "Entrega verificável", "owner": "builder", "status": "running", "dependsOn": [], "scope": ["src/x.ts"], "evidence": ""}
  ],
  "events": [
    {"at": "2026-12-06T14:00:00Z", "from": "coordinator", "to": "builder", "task": "T1", "message": "Instruções ou resultado"}
  ]
}
```

Para novas execuções, registre `mode` como `direct`, `assist` ou `team`, com a justificativa em `modeReason`. Inclua o coordenador e os agentes em `members`. Registre `name` (usado em owner, from e to), `role`, `agentId` quando fornecido pelo cliente, `model` quando conhecido e `status` quando observado. Atualize `activity` no coordenador quando a ação mudar. Os campos adicionais são opcionais para execuções antigas.

Quando houver frentes distintas, inclua description com um resumo do objetivo e topics como uma lista com id, title e description. Indique o ID do tópico em task.topic. Tarefas sem tópico aparecem em Tarefas gerais.

Use IDs estáveis e únicos. Cada dependência aponta para o ID de um pré-requisito existente. Use `pending`, `running`, `review`, `done` ou `blocked` como estado. Se bloqueada, registre o motivo e o que destrava em `evidence`. Registre eventos na ordem em que ocorreram e timestamps ISO 8601. Os eventos representam repasses e decisões observados pelo coordenador.

Atualize a cada atribuição, repasse, conclusão, bloqueio, reatribuição ou verificação. Preserve o histórico da execução. Escreva o JSON completo em um arquivo temporário na mesma pasta e substitua `state.json` com uma operação de rename. Mantenha o registro fora do diff funcional. Em caso de retomada, confronte o estado com os agentes disponíveis e as alterações reais antes de redistribuir trabalho.

Ao consultar uma execução existente, leia o estado antes de resumir. Se houver múltiplas execuções e o contexto não identificar qual delas, apresente as opções.
