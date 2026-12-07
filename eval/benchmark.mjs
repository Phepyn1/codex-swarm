import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, '..');
const suite = JSON.parse(readFileSync(join(here, 'suite.json'), 'utf8'));
const modes = ['direto', 'swarm'];

export function prepare(destination = join(project, '.swarm', 'eval')) {
  mkdirSync(destination, { recursive: true });
  const root = mkdtempSync(join(resolve(destination), 'comparacao-'));
  for (const mode of modes) {
    for (const testCase of suite.cases) {
      const workspace = join(root, mode, testCase.id);
      cpSync(join(here, 'fixtures', testCase.id), workspace, { recursive: true });
      for (const entry of ['.agents', '.codex', 'dashboard']) {
        cpSync(join(project, entry), join(workspace, entry), { recursive: true });
      }
    }
  }

  const results = { version: suite.version, setup: '', cases: {} };
  for (const testCase of suite.cases) {
    results.cases[testCase.id] = Object.fromEntries(modes.map(mode => [mode, {
      completed: null,
      criteria: testCase.criteria.map(() => null),
      seconds: null,
      rework: null,
      tokens: null,
      evidence: ''
    }]));
  }
  writeFileSync(join(root, 'results.json'), JSON.stringify(results, null, 2) + '\n');
  const prompts = suite.cases.map(({ id, prompt }) => '## ' + id + '\n\n' + prompt).join('\n\n');
  writeFileSync(join(root, 'prompts.md'), '# Use o mesmo texto nos dois chats\n\n' + prompts + '\n');
  return root;
}

function score(result, testCase, mode) {
  const prefix = testCase.id + '/' + mode;
  if (!result ||
      typeof result.completed !== 'boolean' ||
      !Array.isArray(result.criteria) ||
      result.criteria.length !== testCase.criteria.length ||
      result.criteria.some(value => typeof value !== 'boolean') ||
      !Number.isFinite(result.seconds) || result.seconds < 0 ||
      !Number.isSafeInteger(result.rework) || result.rework < 0 ||
      (result.tokens !== null && (!Number.isSafeInteger(result.tokens) || result.tokens < 0)) ||
      typeof result.evidence !== 'string' || !result.evidence.trim()) {
    throw new Error('Resultado incompleto ou inválido: ' + prefix);
  }
  return {
    completed: result.completed,
    passed: result.criteria.filter(Boolean).length,
    seconds: result.seconds,
    rework: result.rework,
    tokens: result.tokens
  };
}

export function compare(results) {
  if (results?.version !== suite.version || typeof results.setup !== 'string' || !results.setup.trim()) {
    throw new Error('Preencha a configuração da rodada e mantenha a versão da bateria.');
  }
  const cases = suite.cases.map(testCase => ({
    id: testCase.id,
    criteria: testCase.criteria.length,
    direto: score(results.cases?.[testCase.id]?.direto, testCase, 'direto'),
    swarm: score(results.cases?.[testCase.id]?.swarm, testCase, 'swarm')
  }));
  const total = Object.fromEntries(modes.map(mode => {
    const runs = cases.map(row => row[mode]);
    const sum = key => runs.reduce((total, run) => total + run[key], 0);
    return [mode, {
      completed: runs.filter(run => run.completed).length,
      passed: sum('passed'),
      seconds: sum('seconds'),
      rework: sum('rework'),
      tokens: runs.every(run => run.tokens !== null) ? sum('tokens') : null
    }];
  }));
  return { cases, total };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [command, argument, ...rest] = process.argv.slice(2);
    if (command === 'prepare' && !rest.length) {
      console.log(prepare(argument));
    } else if (command === 'compare' && argument && !rest.length) {
      console.log(JSON.stringify(compare(JSON.parse(readFileSync(argument, 'utf8').replace(/^\uFEFF/, ''))), null, 2));
    } else {
      throw new Error('Uso: node eval/benchmark.mjs prepare [pasta-base] ou compare <results.json>');
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
