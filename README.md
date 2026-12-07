# Swarm para Codex

O pacote reúne as skills `$swarm`, `$swarm-intake` e `$swarm-board`, três subagentes e o painel local com Overview, Board, Membros e Graph.

O `$swarm` serve para código, pesquisa, análise de dados, documentos e tarefas criativas. Ao abrir o Board, o coordenador usa `swarm-intake` para confirmar a entrega, buscar contexto disponível e identificar o que depende do usuário. Se faltar um dado indispensável, pergunta na conversa principal e avança nas partes independentes que puder concluir.

O coordenador registra o modo escolhido e o motivo. No modo **Execução direta**, conduz a entrega na conversa principal. No modo **Delegação pontual**, delega uma frente enquanto trabalha na entrega principal. No modo **Equipe**, distribui frentes independentes e pede ao verificador que confira o resultado integrado. Os papéis ganham nomes conforme a tarefa, como `@pesquisa` ou `@revisao-editorial`.

## Instalação

### Pelo Git

Clone o repositório de instalação:

```powershell
git clone https://github.com/Phepyn1/codex-swarm.git
```

Para experimentar em um projeto já existente, copie as pastas `.agents`, `.codex` e `dashboard` do clone para a raiz do projeto. Para praticar no próprio clone, abra a pasta `codex-swarm` como projeto local no Codex.

### Pelo ZIP

Você precisa do Codex local, do Node.js e de um projeto de teste. Abra o ZIP e copie os arquivos para a raiz do projeto, preservando as pastas `.agents`, `.codex` e `dashboard`. Se já existirem arquivos com os mesmos nomes, confira o conteúdo antes de copiar. A instalação não altera arquivos de configuração globais do Codex.

Na raiz desse projeto, inicie o painel e mantenha o terminal aberto:

```powershell
node dashboard/server.mjs --demo
```

Abra [Swarm UI](http://127.0.0.1:4780) para conferir a demonstração. O servidor escuta apenas no próprio computador. Se a porta estiver ocupada, use `--port=4781` e abra a porta correspondente no navegador.

## Primeiro teste com um projeto real

Ao chamar `$swarm`, o coordenador tenta abrir automaticamente a aba **Board**. Se o cliente impedir a abertura, o coordenador informa o link local quando o servidor estiver disponível. No Windows, o atalho manual equivalente é `./dashboard/open-board.ps1`.

Abra um chat novo no Codex com a raiz do mesmo projeto como pasta de trabalho. Selecione a skill digitando `$swarm` e envie este pedido:

```text
$swarm Faça um diagnóstico somente de leitura. Em paralelo, use um subagente para mapear os pontos de entrada e outro para mapear como os testes são organizados e executados. Registre os dois tópicos, os agentes, a atividade do coordenador e os repasses no quadro. Faça as alterações de arquivo somente em .swarm/runs para gravar o estado. Entregue um resumo com os caminhos encontrados.
```

Confirme que o seletor do painel recebeu uma execução nova, que o **Overview** mostra seus dois tópicos e que **Membros** exibe os participantes. O **Board** recebe os repasses do coordenador. O **Graph** desenha setas quando há dependências entre tarefas.

O estado fica em `.swarm/runs/<id>/state.json`. O painel lê esse arquivo aproximadamente uma vez por segundo. Quando quiser rodar sem a demonstração, inicie com `node dashboard/server.mjs`.

## Mensagens e replay

O coordenador registra os membros por nome e publica os briefings no quadro. Os agentes leem seus recados e publicam as próprias mensagens usando o mesmo comando. A partir da raiz do projeto, substitua `2026-12-06-exemplo` pelo ID de uma execução ativa com os membros `dates` e `verifier` registrados:

```powershell
$post = node dashboard/board.mjs post 2026-12-06-exemplo dates "@verifier Os testes de data passaram. Pode revisar?" | ConvertFrom-Json
node dashboard/board.mjs inbox 2026-12-06-exemplo verifier
node dashboard/board.mjs ack 2026-12-06-exemplo verifier $post.id
```

Use `@all` para endereçar todos os outros membros. O Board distingue mensagens pendentes, encaminhadas pelo coordenador e confirmadas pelo destinatário. Durante a execução, o coordenador retoma agentes em espera quando o cliente oferece essa operação. Quando o trabalho para, o Board indica se depende de outra frente, do usuário ou de uma operação indisponível no cliente. As mensagens ficam disponíveis na caixa de entrada para a próxima retomada.

Em **Graph**, alterne entre **Menções** e **Dependências entre tarefas**. Cada opção ocupa o mesmo espaço do painel. Em **Menções**, use **Reproduzir** ou avance mensagem por mensagem para ver como as conexões entre agentes se formaram. **Ao vivo** acompanha as novas mensagens.

Se o Codex não oferecer `$swarm`, confira se o ZIP foi extraído diretamente na raiz aberta no Codex e reinicie o cliente. Se a sessão não oferecer subagentes, a skill pode seguir sequencialmente. Nesse caso, o teste de paralelismo continua pendente.

Para relatar um problema, informe a etapa, o cliente do Codex, a saída de `node --version` e o que apareceu no painel. Se compartilhar capturas ou o estado da execução, confira se eles contêm informações internas do projeto.

## Avaliação local

Use `node eval/benchmark.mjs prepare` para preparar cinco pares de casos com os mesmos insumos. O [protocolo da bateria](eval/README.md) descreve como executar e comparar o Codex sozinho com o `$swarm`. A avaliação funciona localmente com Node.js e as sessões do Codex que você já usa.

Para comparar trabalho direto, ajuda pontual e equipe em uma entrega maior, use o [benchmark LedgerFlow](eval/ledgerflow/README.md). A suíte externa roda contra ASP.NET Core 8 e PostgreSQL nativo quando o Docker estiver indisponível.
