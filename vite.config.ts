import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: process.env.ELECTRON_BUILD === '1' ? './' : '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    cssTarget: ['chrome95', 'safari14', 'firefox95'],
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    proxy: {
      '/api': process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:4310',
      '/media': process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:4310',
    },
  },
});
