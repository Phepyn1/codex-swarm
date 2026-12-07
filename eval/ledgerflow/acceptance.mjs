import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

const base = process.env.LEDGERFLOW_URL;
if (!base) throw new Error('Defina LEDGERFLOW_URL com a URL da instância de teste.');

const transientTenant = () => 'ledgerflow-' + randomUUID();
const split = (recipientId, basisPoints, escrowBasisPoints = 0) => ({ recipientId, basisPoints, escrowBasisPoints });
const plan = (amountCents, ...splits) => ({ amountCents, splits });
const one = (amountCents, escrow = 0) => plan(amountCents, split('a', 10000, escrow));

async function http(tenant, path, body, key) {
  const headers = { 'X-Tenant-Id': tenant };
  if (key) headers['Idempotency-Key'] = key;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(new URL(path, base), {
    method: body ? 'POST' : 'GET',
    headers,
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const content = await response.text();
  let data;
  if (content && response.headers.get('content-type')?.includes('json')) data = JSON.parse(content);
  return { status: response.status, data };
}

const settle = (tenant, payload, key = randomUUID()) => http(tenant, '/api/v1/transactions/settle', payload, key);
const refund = (tenant, id, amountCents) => http(tenant, '/api/v1/transactions/' + encodeURIComponent(id) + '/refund', { amountCents });
const withdraw = (tenant, amountCents) => http(tenant, '/_benchmark/accounts/a/withdraw', { amountCents });

function ok(response) {
  assert.ok([200, 202].includes(response.status), 'Status recebido: ' + response.status);
  assert.ok(typeof response.data?.id === 'string' && response.data.id.length > 0);
  return response.data;
}

async function snapshot(tenant) {
  const result = await http(tenant, '/_benchmark/snapshot');
  assert.equal(result.status, 200);
  return result.data;
}

function balanced(state) {
  for (const journal of state.journals) {
    assert.ok(journal.lines.length >= 2);
    let net = 0n;
    for (const line of journal.lines) {
      assert.ok(Number.isSafeInteger(line.amountCents) && line.amountCents > 0);
      assert.ok(['debit', 'credit'].includes(line.side));
      net += (line.side === 'debit' ? 1n : -1n) * BigInt(line.amountCents);
    }
    assert.equal(net, 0n, 'Lançamento desequilibrado: ' + journal.operationId);
  }
  for (const account of state.accounts) {
    for (const bucket of ['available', 'escrow', 'debt']) {
      const lines = state.journals.flatMap(journal => journal.lines)
        .filter(line => line.accountId === account.recipientId && line.bucket === bucket);
      const increase = bucket === 'debt' ? 'debit' : 'credit';
      const net = lines.reduce((total, line) =>
        total + BigInt(line.amountCents) * (line.side === increase ? 1n : -1n), 0n);
      assert.equal(BigInt(account[bucket + 'Cents']), net, account.recipientId + '/' + bucket);
    }
  }
}

test('idempotência sob disputa, com lançamento único', async () => {
  for (let round = 0; round < 3; round++) {
    const tenant = transientTenant();
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 8 }, () => settle(tenant, one(1300), key)));
    const ids = results.map(result => ok(result).id);
    assert.equal(new Set(ids).size, 1);
    const state = await snapshot(tenant);
    assert.equal(state.journals.length, 1);
    assert.equal(state.journals[0].operationId, ids[0]);
    assert.equal(state.accounts.find(x => x.recipientId === 'a').availableCents, 1300);
    balanced(state);
  }
});

test('conflito de payload, ordem dos splits e isolamento por tenant', async () => {
  const tenant = transientTenant();
  const other = transientTenant();
  const key = randomUUID();
  const payload = plan(1000, split('a', 5000), split('b', 5000));
  const original = ok(await settle(tenant, payload, key));
  assert.equal(ok(await settle(tenant, plan(1000, ...payload.splits.toReversed()), key)).id, original.id);
  assert.equal((await settle(tenant, { ...payload, amountCents: 1001 }, key)).status, 409);
  ok(await settle(other, one(999), key));
  assert.equal((await refund(other, original.id, 1)).status, 404);
  for (const [scope, amount] of [[tenant, 1000], [other, 999]]) {
    const state = await snapshot(scope);
    assert.equal(state.journals.length, 1);
    assert.equal(state.accounts.reduce((sum, account) => sum + account.availableCents, 0), amount);
    balanced(state);
  }
});

test('maiores restos, empate estável e retenção', async () => {
  const tenant = transientTenant();
  const result = ok(await settle(tenant, plan(1000, split('c', 3334), split('b', 3333, 2000), split('a', 3333, 2000))));
  assert.deepEqual(result.allocations.map(({ recipientId, amountCents, escrowCents }) =>
    [recipientId, amountCents, escrowCents]).sort(), [['a', 333, 66], ['b', 333, 66], ['c', 334, 0]]);
  const tie = ok(await settle(tenant, plan(3, split('b', 5000), split('a', 5000))));
  assert.deepEqual(tie.allocations.map(({ recipientId, amountCents }) =>
    [recipientId, amountCents]).sort(), [['a', 2], ['b', 1]]);
  balanced(await snapshot(tenant));
});

test('dois estornos concorrentes não excedem a liquidação', async () => {
  const tenant = transientTenant();
  const original = ok(await settle(tenant, one(1000)));
  const results = await Promise.all([refund(tenant, original.id, 700), refund(tenant, original.id, 700)]);
  assert.equal(results.filter(result => result.status === 409).length, 1);
  assert.equal(results.filter(result => [200, 202].includes(result.status)).length, 1);
  ok(await refund(tenant, original.id, 300));
  assert.equal((await refund(tenant, original.id, 1)).status, 409);
  const state = await snapshot(tenant);
  assert.equal(state.journals.filter(journal => journal.kind === 'refund').length, 2);
  assert.equal(state.accounts.find(x => x.recipientId === 'a').availableCents, 0);
  balanced(state);
});

test('estornos parciais preservam a distribuição e os limites por recebedor', async () => {
  const tenant = transientTenant();
  const original = ok(await settle(tenant, plan(101, split('a', 7500), split('b', 2500))));
  const initialJournal = (await snapshot(tenant)).journals.find(journal => journal.operationId === original.id);
  assert.ok(initialJournal);
  const lineKeys = journal => journal.lines.map(line =>
    JSON.stringify([line.accountId, line.bucket, line.side, line.amountCents])).sort();
  ok(await refund(tenant, original.id, 50));
  const first = await snapshot(tenant);
  assert.deepEqual(first.accounts.map(x => [x.recipientId, x.availableCents]).sort(), [['a', 38], ['b', 13]]);
  ok(await refund(tenant, original.id, 51));
  const final = await snapshot(tenant);
  assert.deepEqual(final.accounts.map(x => [x.recipientId, x.availableCents]).sort(), [['a', 0], ['b', 0]]);
  const retainedJournal = final.journals.find(journal => journal.operationId === original.id);
  assert.ok(retainedJournal);
  assert.equal(retainedJournal.kind, initialJournal.kind);
  assert.deepEqual(lineKeys(retainedJournal), lineKeys(initialJournal));
  balanced(final);
});

test('estorno consome reserva e disponível, cria dívida e bloqueia saque', async () => {
  const tenant = transientTenant();
  const original = ok(await settle(tenant, one(1000, 2000)));
  assert.equal((await withdraw(tenant, 700)).status, 200);
  ok(await refund(tenant, original.id, 250));
  const partial = (await snapshot(tenant)).accounts.find(x => x.recipientId === 'a');
  assert.deepEqual([partial.escrowCents, partial.availableCents, partial.debtCents], [0, 50, 0]);
  ok(await refund(tenant, original.id, 500));
  ok(await refund(tenant, original.id, 250));
  assert.equal((await withdraw(tenant, 1)).status, 409);
  const state = await snapshot(tenant);
  const account = state.accounts.find(x => x.recipientId === 'a');
  assert.deepEqual([account.escrowCents, account.availableCents, account.debtCents, account.withdrawalBlocked],
    [0, 0, 700, true]);
  assert.equal(state.events.filter(event => event.type === 'AccountInDefaultEvent' && event.recipientId === 'a').length, 1);
  assert.equal(state.journals.length, 5);
  balanced(state);
});
