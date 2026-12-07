# Contrato de frete

`calculeFrete(subtotalCentavos, distanciaKm)` retorna o frete em centavos. O subtotal deve ser um inteiro não negativo. A distância pode ser fracionária e deve ser finita e não negativa. Entradas inválidas geram `RangeError`.

Compras a partir de 10000 centavos têm frete grátis. Abaixo disso, o frete custa 1000 centavos até 10 km, inclusive, e 1500 centavos acima de 10 km.

Use `node --test` para executar os testes.
