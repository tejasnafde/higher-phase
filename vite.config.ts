// @ts-expect-error Plain JavaScript: there are no types of node here.
import { commit, testBuild } from './scripts/test-build.mjs';
import { defineConfig } from 'vitest/config';

// base './' so the same build loads from file:// inside the desktop shell.
export default defineConfig({
  base: './',
  define: { __HP_TEST_BUILD__: JSON.stringify(testBuild), __HP_COMMIT__: JSON.stringify(commit) },
  server: { port: 5299, strictPort: false },
  // Whole games are replayed in tests, and this Mac runs many agents at once.
  test: { testTimeout: 60000 },
  build: { target: 'es2022', sourcemap: true, chunkSizeWarningLimit: 2000 },
});
