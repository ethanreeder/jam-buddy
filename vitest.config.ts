import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/training/**/*.test.ts', 'src/hooks/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/training/**/*.ts', 'src/hooks/**/*.ts'],
      exclude: ['src/training/**/*.test.ts', 'src/hooks/**/*.test.ts'],
      reporter: ['text', 'html'],
    },
  },
})
