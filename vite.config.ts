import { defineConfig } from 'vitest/config';

export default defineConfig({
  // percorsi relativi: il sito funziona su GitHub Pages e aprendo dist/ da qualsiasi cartella
  base: './',
  // niente data: URI (font compresi): la Content-Security-Policy li bloccherebbe
  build: { assetsInlineLimit: 0 },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: [
        'src/core/**',
        'src/channel/**',
        'src/ui/geometry.ts',
        'src/ui/format.ts',
        'src/ui/palettes.ts',
        'src/ui/url-state.ts',
        'src/ui/i18n/**',
      ],
      reporter: ['text', 'html'],
    },
  },
});
