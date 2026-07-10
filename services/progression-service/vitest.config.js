import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js'],
      exclude: ['src/index.js'], // solo cableado de arranque (pool real)
      thresholds: { lines: 60, functions: 60, statements: 60, branches: 50 },
    },
  },
});
