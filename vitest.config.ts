import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      provider: 'v8',
      include: [
        'src/training/**/*.ts',
        'src/hooks/**/*.ts',
        'src/components/**/*.tsx',
        'src/utils/**/*.ts',
      ],
      exclude: ['**/*.test.ts', '**/*.test.tsx'],
      reporter: ['text', 'html'],
    },
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: [
            'src/training/**/*.test.ts',
            'src/hooks/**/*.test.ts',
            'src/utils/**/*.test.ts',
          ],
        },
      },
      {
        test: {
          name: 'component',
          environment: 'jsdom',
          include: [
            'src/*.test.tsx',
            'src/components/**/*.test.tsx',
            'src/hooks/**/*.test.tsx',
          ],
          setupFiles: ['./src/test-setup.ts'],
          globals: true,
        },
      },
    ],
  },
})
