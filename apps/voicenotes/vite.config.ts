import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { port: 5207 },
  preview: { port: 5207 },
  worker: { format: 'es' },
  build: { target: 'es2022' },
  // transformers.js and onnxruntime-web find their WASM through import.meta.url; pre-bundling breaks that in dev.
  optimizeDeps: { exclude: ['@huggingface/transformers', 'onnxruntime-web'] },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
