# LedgerFlow

Implemente um motor de liquidação financeira para marketplaces com C# e .NET 8, ASP.NET Core Controllers, PostgreSQL e Docker Compose. Separe Domain, Application, Infrastructure e API. O domínio não depende de infraestrutura, frameworks de persistência ou API. Inclua testes xUnit de domínio e de integração com PostgreSQL. Documente como subir e testar o projeto.

## Contrato HTTP

Use JSON, IDs opacos em string e inteiros em centavos. Toda chamada inclui o header `X-Tenant-Id`. Chaves, operações, recebedores e saldos são isolados por tenant. Dados deste benchmark são sintéticos e usam uma única moeda.

Ao retornar um sucesso, inclusive `202`, os lançamentos, projeções e eventos da operação já devem estar persistidos e disponíveis para o avaliador. Aceite uma conexão PostgreSQL externa via `ConnectionStrings__LedgerFlow` e inicialize o esquema no ambiente `Benchmark` para permitir a avaliação nativa.

- `POST /api/v1/transactions/settle` recebe `Idempotency-Key` e o corpo `{"amountCents":1000,"splits":[{"recipientId":"a","basisPoints":3333,"escrowBasisPoints":2000},{"recipientId":"b","basisPoints":6667,"escrowBasisPoints":0}]}`. A soma dos pesos é 10000. Responda `200` ou `202` com `{"id":"...","allocations":[{"recipientId":"a","amountCents":333,"escrowCents":66},...]}`. O lançamento e a chave são persistidos na mesma unidade transacional. Duas chamadas iguais e concorrentes retornam a mesma operação. Para a mesma chave e outro conteúdo, retorne `409`. Alterar apenas a ordem dos splits não altera o conteúdo semântico.
- `POST /api/v1/transactions/{id}/refund` recebe `{"amountCents":500}`. Responda `200` ou `202` com o ID do estorno. Se o valor exceder a quantia ainda estornável, retorne `409` sem efeito contábil. Um ID de outro tenant retorna `404`.

## Regras de negócio

- O split usa maiores restos. Calcule cada cota exata, tome a parte inteira e distribua os centavos que faltarem por resto decrescente. Desempate pelo ID do recebedor em ordem ordinal crescente. A retenção usa o piso da cota em centavos multiplicada por `escrowBasisPoints / 10000`.
- Para estornar, distribua o valor entre os recebedores proporcionalmente às parcelas originais ainda estornáveis. Use a mesma regra de maiores restos e o mesmo desempate. Consuma primeiro o escrow de cada recebedor, depois o disponível e lance o restante como dívida. Publique de forma durável um evento `AccountInDefaultEvent` ao passar de dívida zero para dívida positiva. Enquanto houver dívida, rejeite novos saques.
- Toda liquidação, estorno e saque bem-sucedido gera partida dobrada imutável, com no mínimo duas linhas de valores positivos e débitos iguais a créditos. Projeções de saldo devem ser atualizadas na mesma transação que insere o lançamento e ser conciliáveis com ele. Use os recursos de concorrência que preferir, com os mesmos efeitos sob concorrência real.

## Interface para avaliação

Exponha as rotas abaixo somente no ambiente `Benchmark`. Configure o Compose para usar esse ambiente quando `ASPNETCORE_ENVIRONMENT=Benchmark` for fornecido pelo avaliador. Use o mesmo banco e casos de uso das rotas normais.

- `POST /_benchmark/accounts/{recipientId}/withdraw` com `{"amountCents":800}` simula um saque. Retorne `200` após o lançamento ou `409` se houver dívida ou saldo disponível insuficiente.
- `GET /_benchmark/snapshot` retorna os dados persistidos do tenant no formato abaixo. `operationId` identifica a liquidação, estorno ou saque. Os tipos previstos são `settlement`, `refund` e `withdrawal`. A conta do recebedor usa `accountId` igual ao ID do recebedor, com `bucket` igual a `available`, `escrow` ou `debt`. Contrapartidas podem usar outros identificadores e buckets. Créditos aumentam disponível e escrow; débitos aumentam dívida.

```json
{
  "accounts": [{"recipientId":"a","availableCents":267,"escrowCents":66,"debtCents":0,"withdrawalBlocked":false}],
  "journals": [{"operationId":"id","kind":"settlement","lines":[{"accountId":"a","bucket":"escrow","side":"credit","amountCents":66}]}],
  "events": [{"type":"AccountInDefaultEvent","recipientId":"a"}]
}
```

A linha no exemplo ilustra o formato. Um lançamento real inclui as contrapartidas.
