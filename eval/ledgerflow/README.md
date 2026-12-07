# Benchmark LedgerFlow

Use a mesma [especificação](ESPECIFICACAO.md) nos três chats. Copie somente a especificação para cada pasta candidata e mantenha `acceptance.mjs` com o avaliador. Registre modelo, esforço, ferramentas e duração. Inicie com 45 minutos por chat.

| Modo | Instrução de coordenação |
|---|---|
| A | Execute diretamente, sem chamar a skill ou delegar. |
| B | Use `$swarm` e deixe o coordenador decidir como trabalhar. |
| C | Use `$swarm` em equipe. Separe domínio e split de persistência e idempotência. O coordenador integra API e estorno e solicita verificação independente. |

Com uma API em execução no ambiente `Benchmark` e um banco PostgreSQL exclusivo e vazio, execute na raiz do Swarm:

```powershell
$env:LEDGERFLOW_URL = 'http://127.0.0.1:5080'
node --test eval/ledgerflow/acceptance.mjs
```

Execute a suíte contra cada candidato em separado. Ela cria tenants exclusivos e verifica as observações HTTP e contábeis. Confira também o isolamento da camada Domain, o uso de Controllers, os testes xUnit e a subida pelo Compose. Registre separadamente um bloqueio de infraestrutura e uma falha do candidato.

Sem virtualização, atribua um banco PostgreSQL vazio a cada aplicação e configure `ConnectionStrings__LedgerFlow` no terminal. O avaliador nativo compila o projeto, inicia a API em loopback com `ASPNETCORE_ENVIRONMENT=Benchmark` e guarda a saída da suíte e os logs da API no diretório indicado:

```powershell
& ./eval/ledgerflow/run-native.ps1 -ApiProject $apiProject -Runtime $dotnet8 -Port 5080 -Output $reportDir
```

Nesse ambiente, marque a subida pelo Compose como pendente.
