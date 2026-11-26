import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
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
        server.middlewares.use('/api/auth/me', (_req, res) => {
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
        });
      },
    },
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three'],
        },
      },
    },
  },
});
