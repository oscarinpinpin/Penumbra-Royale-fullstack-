import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js'],
      // El arranque (pool/servidor real) y el realtime portado se prueban aparte.
      exclude: ['src/index.js', 'src/realtime/**'],
      thresholds: { lines: 60, functions: 60, statements: 60, branches: 50 },
    },
  },
});
