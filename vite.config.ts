import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const basePath = (process.env.VITE_BASE_PATH ?? '/').replace(/\/?$/, '/');

export default defineConfig({
  base: basePath,
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
        ws: true,
      },
      '/kombi-empire/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
        ws: true,
      },
    },
  },
  preview: {
    proxy: {},
  },
  plugins: [
    {
      name: 'kombi-static-preview-api-fallback',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/api/auth/me' || req.url === '/kombi-empire/api/auth/me') {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                ok: true,
                authenticated: false,
                user: null,
                csrfToken: null,
                sessionId: null,
                staticPreviewMode: true,
              })
            );
            return;
          }
          next();
        });
      },
    },
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        play: resolve(__dirname, 'play/index.html'),
      },
      output: {
        manualChunks: {
          'three-vendor': ['three'],
        },
      },
    },
  },
});
