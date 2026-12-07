import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const memberName = /^[a-z0-9][a-z0-9-]{0,63}$/;
const postId = /^\d+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function runMembers(run) {
  const members = Array.isArray(run.members) ? run.members : [];
  return new Set(members.map(member => member?.name).filter(name =>
    typeof name === 'string' && memberName.test(name) && name !== 'all'));
}

function recipients(post, names) {
  if (Array.isArray(post.recipients)) {
    return post.recipients.filter(name => typeof name === 'string' &&
      memberName.test(name) && name !== 'all' && name !== post.from);
  }
  const mentions = new Set(post.mentions);
  return [...names].filter(name => name !== post.from && (mentions.has(name) || mentions.has('all')));
}

export async function readPosts(runDir) {
  const directory = join(runDir, 'posts');
  const files = await readdir(directory, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  return Promise.all(files.filter(file => file.isFile() && file.name.endsWith('.json'))
    .map(file => file.name).sort()
    .map(async name => JSON.parse(await readFile(join(directory, name), 'utf8'))));
}

async function readAck(path) {
  try {
    const { mtime } = await stat(path);
    return { status: 'confirmed', at: mtime.toISOString() };
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function readDelivery(runDir, run, id, name) {
  const ack = postId.test(id) && await readAck(join(runDir, 'acks', id, name + '.ack'));
  if (ack) return ack;
  const recorded = run.deliveries?.[id]?.[name];
  if (['forwarded', 'confirmed'].includes(recorded?.status)) return recorded;
  return { status: 'pending' };
}

export async function readBoardPosts(runDir, run) {
  const names = runMembers(run);
  const posts = await readPosts(runDir);
  return Promise.all(posts.map(async post => {
    const namesMentioned = recipients(post, names);
    const deliveries = await Promise.all(namesMentioned.map(async name =>
      [name, await readDelivery(runDir, run, post.id, name)]));
    return { ...post, deliveries: Object.fromEntries(deliveries) };
  }));
}

async function confirmDelivery(runDir, name, id) {
  const directory = join(runDir, 'acks', id);
  await mkdir(directory, { recursive: true });
  const path = join(directory, name + '.ack');
  try {
    // The marker needs no payload. Its timestamp records the first acknowledgement.
    await writeFile(path, '', { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return readAck(path);
}

async function main([command, runId, name, ...args]) {
  if (!['post', 'inbox', 'ack'].includes(command) || !memberName.test(runId ?? '') || !memberName.test(name ?? '')) {
    throw new Error('Uso: node dashboard/board.mjs post <run> <membro> "<mensagem>" | inbox <run> <membro> | ack <run> <membro> <postId>');
  }
  const runDir = join(process.cwd(), '.swarm', 'runs', runId);
  const run = JSON.parse((await readFile(join(runDir, 'state.json'), 'utf8')).replace(/^\uFEFF/, ''));
  const names = runMembers(run);
  if (!names.has(name)) throw new Error('Membro desconhecido: ' + name);
  if (command === 'inbox') {
    if (args.length) throw new Error('inbox não aceita argumentos adicionais');
    const posts = await readPosts(runDir);
    const inbox = await Promise.all(posts.filter(post => recipients(post, names).includes(name))
      .map(async post => ({ ...post, delivery: await readDelivery(runDir, run, post.id, name) })));
    console.log(JSON.stringify(inbox, null, 2));
    return;
  }
  if (command === 'ack') {
    const [id] = args;
    if (args.length !== 1 || !postId.test(id)) throw new Error('Informe um ID de mensagem válido');
    const path = join(runDir, 'posts', id + '.json');
    const post = JSON.parse(await readFile(path, 'utf8'));
    if (post.id !== id || !recipients(post, names).includes(name)) throw new Error('Mensagem não destinada a ' + name);
    console.log(JSON.stringify(await confirmDelivery(runDir, name, id)));
    return;
  }

  const [message] = args;
  if (args.length !== 1 || !message.trim()) throw new Error('Informe uma mensagem');
  const mentions = [...new Set([...message.matchAll(/(?<![\w@.-])@([\w-]+)/g)].map(match => match[1]))];
  const unknown = mentions.find(mention => mention !== 'all' && !names.has(mention));
  if (unknown) throw new Error('Menção desconhecida: @' + unknown);
  const at = new Date().toISOString();
  const id = Date.parse(at) + '-' + randomUUID();
  const post = { id, at, from: name, to: mentions.map(mention => '@' + mention).join(', '), mentions, message };
  post.recipients = recipients(post, names);
  const directory = join(runDir, 'posts');
  await mkdir(directory, { recursive: true });
  const temporary = join(directory, id + '.tmp');
  await writeFile(temporary, JSON.stringify(post), { flag: 'wx' });
  try {
    await rename(temporary, join(directory, id + '.json'));
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
  console.log(JSON.stringify(post));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
