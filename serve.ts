// Striker Sunset — tiny static server for the game folder.
//
// Serves files under game/ on port 8080 (override with --port). Node
// standard library only. Any path that escapes game/ is refused.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, resolve, extname, sep } from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const root = resolve(import.meta.dirname, 'game');

let port = 8080;
const portFlag = process.argv.indexOf('--port');
if (portFlag >= 0 && process.argv[portFlag + 1]) {
  const parsed = Number(process.argv[portFlag + 1]);
  if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) port = parsed;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    // Tiny inline favicon so browsers do not 404 for it.
    if (pathname === '/favicon.ico' || pathname === '/favicon.svg') {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#fff" stroke="#12324f" stroke-width="2"/><circle cx="16" cy="16" r="4" fill="#12324f"/><circle cx="16" cy="6" r="2" fill="#12324f"/><circle cx="7" cy="20" r="2" fill="#12324f"/><circle cx="25" cy="20" r="2" fill="#12324f"/></svg>';
      res.writeHead(200, { 'content-type': 'image/svg+xml' });
      res.end(svg);
      return;
    }
    const filePath = resolve(join(root, normalize(pathname)));
    // Refuse anything outside game/.
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Forbidden\n');
      return;
    }
    const data = await readFile(filePath);
    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(data);
  } catch (err) {
    if (err && (err.code === 'ENOENT' || err.code === 'EISDIR')) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found\n');
    } else {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Server error\n');
    }
  }
});

server.listen(port, () => {
  console.log(`Striker Sunset serving game/ at http://localhost:${port}/`);
});
