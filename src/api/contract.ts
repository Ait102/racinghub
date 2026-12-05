// Live source checks (npm run test:contract, weekly in CI). The sources often refuse robots on
// shared CI addresses (429 "too many requests", 403): that says nothing about their data, so such
// a check is skipped with a note. Only a source that answers with data we no longer read fails.
import { beforeAll, it, type TestContext } from 'vitest';

import { ApiError, createClient } from './client';

// A plain client name, like the data scripts use; no personal details.
const USER_AGENT = 'RacingHub/0.1 (personal noncommercial project; weekly data check)';

/** API client for live checks: introduces itself, keeps nothing, waits as long as the source asks. */
export function contractClient(options: Parameters<typeof createClient>[0]) {
  return createClient({
    storage: null,
    maxRetryWaitMs: 60_000,
    ...options,
    fetchFn: (input, init) =>
      fetch(input, {
        ...init,
        headers: {
          ...(init?.headers as Record<string, string>),
          'User-Agent': USER_AGENT,
          'Api-User-Agent': USER_AGENT,
        },
      }),
  });
}

/** The source refused the request itself (rate limit, access denied), not that its data changed. */
export function refused(e: unknown): e is ApiError {
  return e instanceof ApiError && (e.kind === 'rate-limit' || e.status === 403);
}

let refusal: ApiError | null = null;

/** beforeAll whose refusal skips the checks of the file instead of failing them. */
export function liveBeforeAll(load: () => Promise<void>): void {
  beforeAll(async () => {
    try {
      await load();
    } catch (e) {
      if (!refused(e)) throw e;
      refusal = e;
    }
  });
}

/** `it` for live checks: skipped with a note when the source refuses the robot. */
export function liveIt(name: string, check: () => Promise<void> | void): void {
  it(name, async (ctx: TestContext) => {
    const skip = (e: ApiError) => ctx.skip(`источник не пустил проверку: ${e.message}`);
    if (refusal) return skip(refusal);
    try {
      await check();
    } catch (e) {
      if (refused(e)) return skip(e);
      throw e;
    }
  });
}
