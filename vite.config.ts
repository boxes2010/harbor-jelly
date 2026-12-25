import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  // `npm run portraits` builds only the page that draws the town's cards.
  build: process.env.HARBOR_PORTRAITS
    ? { target: 'esnext', outDir: 'dist-portraits', rollupOptions: { input: 'portraits.html' } }
    : { target: 'esnext' },
  test: { include: ['test/**/*.test.ts'], setupFiles: ['test/setup.ts'], testTimeout: 120000 },
})
