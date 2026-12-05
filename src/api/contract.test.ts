// @vitest-environment node
import { ApiError } from './client';
import { refused } from './contract';

describe('live checks: a refused robot is not a data change', () => {
  it('treats rate limits and access denied as refusals, other failures as real errors', () => {
    expect(refused(new ApiError('rate-limit', 'Rate limited', 429, 27))).toBe(true);
    expect(refused(new ApiError('http', 'HTTP 403', 403))).toBe(true);
    expect(refused(new ApiError('http', 'HTTP 500', 500))).toBe(false);
    expect(refused(new ApiError('network', 'offline'))).toBe(false);
    expect(refused(new Error('parser changed'))).toBe(false);
  });
});
