import { defineConfig } from 'vitest/config';

export default defineConfig({
  // percorsi relativi: il sito funziona su GitHub Pages e aprendo dist/ da qualsiasi cartella
  base: './',
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/core/**', 'src/channel/**'],
      reporter: ['text', 'html'],
    },
  },
});
