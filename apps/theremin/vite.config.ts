import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// The WASM fileset is loaded from jsDelivr at exactly the installed version of the JS.
const mediapipe = JSON.parse(readFileSync(new URL('./node_modules/@mediapipe/tasks-vision/package.json', import.meta.url), 'utf8'));

export default defineConfig({
  base: './',
  define: { __MEDIAPIPE_VERSION__: JSON.stringify(mediapipe.version) },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
