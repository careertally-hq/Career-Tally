import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@tanstack/react-router': fileURLToPath(new URL('./src/lib/router-shim.tsx', import.meta.url))
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/healthz': 'http://127.0.0.1:8000',
      '/v1': 'http://127.0.0.1:8000',
      '/api': {
        target: 'http://127.0.0.1:8000',
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  }
});
