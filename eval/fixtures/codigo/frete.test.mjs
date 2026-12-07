import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculeFrete } from './frete.mjs';

test('cobra a tarifa padrão para entrega próxima', () => {
  assert.equal(calculeFrete(5000, 5), 1000);
});
