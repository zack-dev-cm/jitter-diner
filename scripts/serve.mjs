import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const port = Number(process.env.PORT || 4173);
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (!['index.html', 'tick.txt'].includes(file) || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(404);
    res.end('No order at this table.');
    return;
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      'content-type': (file === 'index.html' ? 'text/html' : 'text/plain') + '; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    });
    res.end(data);
  } catch {
    res.writeHead(500);
    res.end('Run npm run build first.');
  }
});
server.listen(port, '127.0.0.1', () =>
  console.log('Open http://127.0.0.1:' + server.address().port + '/'),
);
