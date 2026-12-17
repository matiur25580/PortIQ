import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Integration suites share one replica-set database and reset it between tests.
    // Serial file execution prevents concurrent dropDatabase/index recreation races.
    fileParallelism: false,
    coverage: { reporter: ['text', 'html'] },
  },
});
