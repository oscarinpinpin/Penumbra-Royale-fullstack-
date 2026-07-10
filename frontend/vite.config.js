import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, proxyea /api al BFF (que a su vez agrega los microservicios).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/main.jsx', 'src/engine/**', 'src/test/**', 'src/components/Game.jsx'],
      thresholds: { lines: 60, functions: 55, statements: 60, branches: 55 },
    },
  },
});
