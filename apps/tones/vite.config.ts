import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { port: 5201 },
  preview: { port: 5201 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
