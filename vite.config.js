import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      // src/shared: bản sao thuật toán lịch Âm / xưng hô từ repo backend (giữ đồng bộ)
      alias: { '@shared': fileURLToPath(new URL('./src/shared', import.meta.url)) },
    },
    server: {
      port: 5173,
      proxy: { '/api': { target: process.env.API_URL || env.VITE_API_URL || 'http://127.0.0.1:4100', changeOrigin: true } },
    },
  };
});
