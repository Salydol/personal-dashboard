/**
 * Продакшен-сервер: отдаёт собранный фронтенд из dist/ и API /api/news.
 * Запуск: npm run build && npm start (Node ≥ 22.18 исполняет .ts напрямую).
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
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

const server = createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.error(e);
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
});

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/api/news') return handleNewsRequest(req, res);

  // Битый %-код в адресе раньше ронял процесс (исключение в async-обработчике).
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.statusCode = 400;
    res.end('Bad Request');
    return;
  }
  // Защита от выхода за пределы dist (path traversal). Сравнение с разделителем,
  // иначе соседняя папка «dist-secret» тоже прошла бы проверку startsWith(DIST).
  const requested = normalize(join(DIST, pathname));
  const inside = requested === DIST || requested.startsWith(DIST + sep);
  let file = inside ? requested : join(DIST, 'index.html');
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
}

server.listen(PORT, () => {
  console.log(`Мой день: http://localhost:${PORT}`);
});
