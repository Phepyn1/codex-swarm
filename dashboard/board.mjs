import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const memberName = /^[a-z0-9][a-z0-9-]{0,63}$/;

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

async function main([command, runId, name, ...args]) {
  if (!['post', 'inbox'].includes(command) || !memberName.test(runId ?? '') || !memberName.test(name ?? '')) {
    throw new Error('Uso: node dashboard/board.mjs post <run> <membro> "<mensagem>" | inbox <run> <membro>');
  }
  const runDir = join(process.cwd(), '.swarm', 'runs', runId);
  const run = JSON.parse((await readFile(join(runDir, 'state.json'), 'utf8')).replace(/^\uFEFF/, ''));
  const names = new Set(run.members?.map(member => member.name));
  if (!names.has(name) || name === 'all') throw new Error('Membro desconhecido: ' + name);
  if (command === 'inbox') {
    if (args.length) throw new Error('inbox não aceita argumentos adicionais');
    const posts = await readPosts(runDir);
    console.log(JSON.stringify(posts.filter(post => post.from !== name &&
      (post.mentions.includes(name) || post.mentions.includes('all'))), null, 2));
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
