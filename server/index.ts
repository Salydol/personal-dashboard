/**
 * Продакшен-сервер: отдаёт собранный фронтенд из dist/ и API /api/news.
 * Запуск: npm run build && npm start (Node ≥ 22.18 исполняет .ts напрямую).
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleNewsRequest } from './news.ts';

const PORT = Number(process.env.PORT ?? 3000);
const DIST = resolve(fileURLToPath(new URL('../dist', import.meta.url)));

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/api/news') return handleNewsRequest(req, res);

  // Защита от выхода за пределы dist (path traversal).
  const requested = normalize(join(DIST, decodeURIComponent(url.pathname)));
  let file = requested.startsWith(DIST) ? requested : join(DIST, 'index.html');
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
  } catch {
    file = join(DIST, 'index.html'); // SPA-фолбэк
  }
  try {
    const body = await readFile(file);
    res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
    res.end(body);
  } catch {
    res.statusCode = 500;
    res.end('Сначала соберите фронтенд: npm run build');
  }
});

server.listen(PORT, () => {
  console.log(`Мой день: http://localhost:${PORT}`);
});
