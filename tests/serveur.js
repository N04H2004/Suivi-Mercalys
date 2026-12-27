// Essai en local, base en mémoire : node tests/serveur.js, puis http://localhost:3000
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { essaiBase } from './essai-base.js';
import { GET, POST } from '../api/index.js';

if (!process.env.DATABASE_URL) await essaiBase();
process.env.CODE_INSTALLATION ||= 'code-essai-en-local';
const racine = new URL('..', import.meta.url).pathname;
const entetes = Object.fromEntries(JSON.parse(await readFile(join(racine, 'vercel.json'))).headers[0].headers.map(h => [h.key, h.value]));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:3000');
  let r;
  if (url.pathname === '/api') {
    const m = [];
    for await (const x of req) m.push(x);
    r = await (req.method === 'POST' ? POST : GET)(new Request(url, { method: req.method, headers: req.headers, ...(req.method === 'POST' && { body: Buffer.concat(m) }) }));
  } else {
    const f = normalize(url.pathname === '/' ? '/index.html' : url.pathname);
    r = await readFile(join(racine, 'public', f)).then(b => new Response(b, { headers: { 'Content-Type': TYPES[extname(f)] || 'text/plain' } }), () => new Response('Introuvable', { status: 404 }));
  }
  res.writeHead(r.status, { ...entetes, ...Object.fromEntries(r.headers) });
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(3000, () => console.log('http://localhost:3000 | code d’installation :', process.env.CODE_INSTALLATION));
