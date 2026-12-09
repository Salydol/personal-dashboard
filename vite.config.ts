/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { handleNewsRequest } from './server/news.ts';

/** В режиме разработки отдаём /api/news прямо из dev-сервера Vite — один процесс, одна команда. */
function newsApi(): Plugin {
  return {
    name: 'news-api',
    configureServer(server) {
      server.middlewares.use('/api/news', (req, res) => {
        void handleNewsRequest(req, res);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/news', (req, res) => {
        void handleNewsRequest(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), newsApi()],
  server: { port: 5173 },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
});
