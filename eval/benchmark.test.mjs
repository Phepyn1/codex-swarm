import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { compare, prepare } from './benchmark.mjs';

test('prepara pares com os mesmos insumos e soma as avaliações', t => {
  const base = mkdtempSync(join(tmpdir(), 'swarm-benchmark-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const root = prepare(base);
  const results = JSON.parse(readFileSync(join(root, 'results.json'), 'utf8'));
  const prompts = readFileSync(join(root, 'prompts.md'), 'utf8');
  const ids = Object.keys(results.cases);
  assert.deepEqual(ids, ['codigo', 'pesquisa', 'dados', 'documentos', 'criativo']);
  results.setup = 'Modelo e permissões compartilhados';
  assert.throws(() => compare(results), /Resultado incompleto.*codigo\/direto/);

  for (const id of ids) {
    assert.ok(prompts.includes('## ' + id));
    const direct = join(root, 'direto', id);
    const swarm = join(root, 'swarm', id);
    const files = readdirSync(direct, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile());
    assert.ok(files.length > 0);
    for (const file of files) {
      const relativeDirectory = file.parentPath.slice(direct.length);
      assert.deepEqual(readFileSync(join(direct, relativeDirectory, file.name)),
        readFileSync(join(swarm, relativeDirectory, file.name)));
    }
    Object.assign(results.cases[id].direto, {
      completed: true, criteria: [true, false, true, false], seconds: 10,
      rework: 1, evidence: 'Artefato entregue'
    });
    Object.assign(results.cases[id].swarm, {
      completed: true, criteria: [true, true, true, false], seconds: 20,
      rework: 0, tokens: 100, evidence: 'Artefato e revisão'
    });
  }

  const report = compare(results);
  assert.equal(report.cases.length, 5);
  assert.deepEqual(report.total.direto, {
    completed: 5, passed: 10, seconds: 50, rework: 5, tokens: null
  });
  assert.deepEqual(report.total.swarm, {
    completed: 5, passed: 15, seconds: 100, rework: 0, tokens: 500
  });
});
