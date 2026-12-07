import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { readBoardPosts } from '../dashboard/board.mjs';
import { readRuns } from '../dashboard/server.mjs';

const runNode = promisify(execFile);
const boardPath = fileURLToPath(new URL('../dashboard/board.mjs', import.meta.url));
const scratchPath = fileURLToPath(new URL('../.swarm/', import.meta.url));

async function fixture(t) {
  await mkdir(scratchPath, { recursive: true });
  const project = await mkdtemp(join(scratchPath, 'board-test-'));
  const relativePath = relative(scratchPath, project);
  assert.ok(relativePath && !relativePath.startsWith('..') && !isAbsolute(relativePath));
  t.after(() => rm(project, { recursive: true, force: true }));
  const runDir = join(project, '.swarm', 'runs', 'case');
  await mkdir(runDir, { recursive: true });
  const statePath = join(runDir, 'state.json');
  const state = {
    goal: 'Verificar as entregas',
    updatedAt: '2026-01-01T00:00:00.000Z',
    tasks: [],
    events: [],
    members: [{ name: 'coordinator' }, { name: 'worker', status: 'running' }, { name: 'reviewer', status: 'waiting' }]
  };
  const save = () => writeFile(statePath, JSON.stringify(state));
  await save();
  const command = async (verb, name, ...args) => {
    const { stdout } = await runNode(process.execPath, [boardPath, verb, 'case', name, ...args], { cwd: project });
    return JSON.parse(stdout);
  };
  return { project, runDir, state, statePath, save, command };
}

test('rastreia mensagens por destinatário antes e depois de retomar a coordenação', async t => {
  const { runDir, state, statePath, save, command } = await fixture(t);
  const post = await command('post', 'coordinator', '@all Verifiquem a entrega');
  assert.deepEqual(await command('inbox', 'coordinator'), []);
  assert.equal((await command('inbox', 'worker'))[0].delivery.status, 'pending');
  assert.equal((await command('inbox', 'reviewer'))[0].delivery.status, 'pending');

  const forwarded = { status: 'forwarded', at: new Date().toISOString() };
  state.deliveries = { [post.id]: { reviewer: forwarded } };
  state.members[2].agentId = 'reviewer-id';
  await save();
  assert.deepEqual((await command('inbox', 'reviewer'))[0].delivery, forwarded);

  const [first, repeated] = await Promise.all([
    command('ack', 'reviewer', post.id),
    command('ack', 'reviewer', post.id)
  ]);
  assert.equal(first.status, 'confirmed');
  assert.deepEqual(repeated, first);
  const reloadedState = JSON.parse(await readFile(statePath, 'utf8'));
  const [message] = await readBoardPosts(runDir, reloadedState);
  assert.deepEqual(message.deliveries, { worker: { status: 'pending' }, reviewer: first });
  assert.deepEqual(reloadedState.deliveries, state.deliveries);
  assert.equal((await command('inbox', 'reviewer'))[0].delivery.status, 'confirmed');
  assert.equal((await readBoardPosts(runDir, state)).length, 1);
});

test('só confirma mensagens destinadas ao membro e mantém os posts existentes', async t => {
  const { command } = await fixture(t);
  const [direct, other] = await Promise.all([
    command('post', 'coordinator', '@worker Implemente a tarefa'),
    command('post', 'worker', '@reviewer Confira o relatório')
  ]);
  await assert.rejects(command('ack', 'reviewer', direct.id), /não destinada/);
  await assert.rejects(command('ack', 'worker', '../state'), /válido/);
  assert.deepEqual((await command('inbox', 'worker')).map(post => post.id), [direct.id]);
  assert.deepEqual((await command('inbox', 'reviewer')).map(post => post.id), [other.id]);
});

test('mensagens @all novas conservam os destinatários que estavam presentes no envio', async t => {
  const { project, runDir, state, save, command } = await fixture(t);
  const before = await command('post', 'coordinator', '@all Primeiro aviso');
  assert.deepEqual(before.recipients, ['worker', 'reviewer']);
  const { recipients, ...legacy } = await command('post', 'coordinator', '@all Aviso no formato anterior');
  await writeFile(join(runDir, 'posts', legacy.id + '.json'), JSON.stringify(legacy));

  state.members.push({ name: 'later', status: 'waiting' });
  await save();
  const after = await command('post', 'coordinator', '@all Segundo aviso');
  assert.deepEqual(after.recipients, [...recipients, 'later']);
  const laterInbox = await command('inbox', 'later');
  assert.deepEqual(laterInbox.map(post => post.id), [legacy.id, after.id]);
  await assert.rejects(command('ack', 'later', before.id), /não destinada/);
  assert.equal((await command('ack', 'later', after.id)).status, 'confirmed');

  const { runs } = await readRuns(project, false);
  const posts = new Map(runs[0].events.map(post => [post.id, post]));
  assert.deepEqual(posts.get(before.id).recipients, before.recipients);
  assert.equal(Object.hasOwn(posts.get(before.id).deliveries, 'later'), false);
  assert.equal(posts.get(legacy.id).deliveries.later.status, 'pending');
  assert.equal(posts.get(after.id).deliveries.later.status, 'confirmed');
});

test('leitor do servidor exibe estado novo e histórico de execuções legadas', async t => {
  const { project, state, save, command } = await fixture(t);
  const legacyDir = join(project, '.swarm', 'runs', 'legacy');
  await mkdir(legacyDir);
  const legacyEvent = { from: 'coordinator', to: 'worker', at: state.updatedAt, message: 'Entrega anterior' };
  await writeFile(join(legacyDir, 'state.json'), JSON.stringify({
    goal: 'Execução legada', updatedAt: state.updatedAt, tasks: [], events: [legacyEvent]
  }));
  state.mode = 'team';
  state.modeReason = 'Frentes independentes';
  state.wait = { reason: 'client', detail: 'O cliente está sem retomada' };
  state.members[1].status = 'waiting';
  await save();
  const post = await command('post', 'coordinator', '@worker Retome a execução');
  const { runs, unreadable } = await readRuns(project, false);
  assert.deepEqual(unreadable, []);
  const active = runs.find(run => run.id === 'case');
  assert.equal(active.mode, 'team');
  assert.deepEqual(active.wait, state.wait);
  assert.equal(active.events[0].id, post.id);
  assert.equal(active.events[0].deliveries.worker.status, 'pending');
  assert.deepEqual(runs.find(run => run.id === 'legacy').events, [legacyEvent]);
});
