import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer as viteServer } from 'vite';
import generate from './api/generate.js';
import receipt from './api/receipt.js';
import view from './api/view.js';
import voice from './api/voice.js';

const handlers = { '/api/generate': generate, '/api/receipt': receipt, '/api/view': view, '/api/voice': voice };
const host = '127.0.0.1';
const port = Number(process.env.PORT || 8767);
process.env.NEVERLOST_SIGNING_SECRET ||= randomBytes(32).toString('hex');

const server = createServer();
const vite = await viteServer({ root: fileURLToPath(new URL('.', import.meta.url)), server: { middlewareMode: { server }, host, port, ws: { server } } });

server.on('request', async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const handler = handlers[pathname];
  if (!handler) {
    vite.middlewares(req, res);
    return;
  }
  if (req.method === 'POST') {
    let received = 0;
    const parts = [];
    for await (const part of req) {
      received += part.length;
      if (received > 4096) {
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Request too large.' }));
        return;
      }
      parts.push(part);
    }
    req.body = Buffer.concat(parts);
  }
  await handler(req, res);
});

server.listen(port, host, () => console.log('NeverLost is running at http://localhost:' + port + '/'));
