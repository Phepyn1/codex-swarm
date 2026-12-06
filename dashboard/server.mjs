import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const project = resolve(args.find(arg => !arg.startsWith('--')) ?? process.cwd());
const port = Number(args.find(arg => arg.startsWith('--port='))?.slice(7) ?? 4780);
const demo = args.includes('--demo');
const here = dirname(fileURLToPath(import.meta.url));
const dashboard = await readFile(join(here, 'index.html'));
const runsDir = join(project, '.swarm', 'runs');

export async function readRuns() {
  const folders = await readdir(runsDir, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const runs = [];
  const unreadable = [];
  for (const folder of folders.filter(item => item.isDirectory())) {
    try {
      const run = JSON.parse(await readFile(join(runsDir, folder.name, 'state.json'), 'utf8'));
      const ids = new Set(run.tasks?.map(task => task.id));
      if (typeof run.goal !== 'string' || !Array.isArray(run.events) ||
          !Array.isArray(run.tasks) || ids.size !== run.tasks.length ||
          run.tasks.some(task => typeof task.id !== 'string' || typeof task.title !== 'string' ||
            !Array.isArray(task.dependsOn) || task.dependsOn.some(id => !ids.has(id)))) {
        throw new Error('Invalid state');
      }
      runs.push({ ...run, id: folder.name });
    } catch (error) {
      if (error.code !== 'ENOENT') unreadable.push(folder.name);
    }
  }
  runs.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  if (demo) {
    const example = JSON.parse(await readFile(join(here, 'demo.json'), 'utf8'));
    runs.push({ ...example, id: 'demo' });
  }
  return { runs, unreadable };
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.method !== 'GET') {
    res.writeHead(405, { Allow: 'GET' }).end();
    return;
  }
  if (req.url === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
    }).end(dashboard);
    return;
  }
  if (req.url !== '/api/runs') {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readRuns();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
  } catch (error) {
    console.error(error.message);
    res.writeHead(500).end();
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Swarm UI: http://127.0.0.1:${server.address().port}`));
