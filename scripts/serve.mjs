import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL(process.argv.includes('--dist') ? '../dist/' : '../', import.meta.url));
const base = process.argv.includes('--subpath') ? '/arcade/' : '/';
const port = Number(process.env.PORT || 4173);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    if (!path.startsWith(base)) throw new Error('Unknown base path');
    const file = resolve(root, path.slice(base.length));
    const location = relative(root, file);
    if (location.split(sep).some(part => part.startsWith('.'))) throw new Error('Invalid path');
    const directory = (await stat(file)).isDirectory();
    if (directory && !url.pathname.endsWith('/')) {
      response.writeHead(308, { Location: url.pathname + '/' + url.search }).end();
      return;
    }
    const entry = directory ? resolve(file, 'index.html') : file;
    const type = types[extname(entry)];
    if (!type) throw new Error('Unknown asset type');
    const content = await readFile(entry);
    response.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
    response.end(content);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('找不到這個頁面。');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${server.address().port}${base}`);
});
