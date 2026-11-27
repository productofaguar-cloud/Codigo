import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, config } from './src/config.js';
import { createCatalog } from './src/catalog.js';

const root = path.dirname(fileURLToPath(import.meta.url));
await loadEnv(path.join(root, '.env'));
const cfg = config();
const catalog = createCatalog(cfg, root);
await catalog.refresh().catch((e) => console.error('Primera carga falló:', e.message));
setInterval(() => catalog.refresh().catch((e) => console.error('Refresco falló:', e.message)),
  cfg.refreshMinutes * 60_000);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/catalog') return send(res, 200, catalog.summary());
    if (url.pathname.startsWith('/api/products/')) {
      const p = catalog.detail(decodeURIComponent(url.pathname.split('/').pop()));
      return p ? send(res, 200, p) : send(res, 404, { error: 'not_found' });
    }
    const file = path.join(root, 'public', url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(path.join(root, 'public'))) return send(res, 403, 'forbidden', 'text/plain');
    const data = await fs.readFile(file);
    send(res, 200, data, MIME[path.extname(file)] || 'application/octet-stream');
  } catch (e) {
    send(res, e.code === 'ENOENT' ? 404 : 500, e.code === 'ENOENT' ? 'No encontrado' : 'Error', 'text/plain');
  }
}).listen(cfg.port, () => console.log(`Kiosco en http://localhost:${cfg.port}  (${cfg.demo ? 'DEMO' : 'Tiendanube'})`));
