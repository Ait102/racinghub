import { defineConfig } from 'vitest/config';

// Live API contract checks: `npm run test:contract`. Kept out of `npm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.contract.ts'],
    // A source may ask to wait up to a minute before a retry (src/api/contract.ts).
    testTimeout: 240_000,
    hookTimeout: 240_000,
    // One file, sequential: stay well inside the API rate limit.
    fileParallelism: false,
  },
});
