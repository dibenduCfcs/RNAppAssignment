import {
  computeBackoffDelayMs,
  isRetryableHttpStatus,
  withRetry,
} from '../utils/backoff';

describe('backoff & retry', () => {
  it('computes exponential backoff with bounded jitter', () => {
    expect(computeBackoffDelayMs(0, 500, 0)).toBe(500);
    expect(computeBackoffDelayMs(1, 500, 0)).toBe(1000);
    expect(computeBackoffDelayMs(2, 500, 1)).toBe(2500);
  });

  it('identifies retryable HTTP status codes', () => {
    expect(isRetryableHttpStatus(429)).toBe(true);
    expect(isRetryableHttpStatus(503)).toBe(true);
    expect(isRetryableHttpStatus(404)).toBe(false);
  });

  it('retries transient errors and succeeds before exhaustion', async () => {
    let attempts = 0;
    const delays: number[] = [];

    const result = await withRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          throw new Error('transient');
        }
        return 'ok';
      },
      {
        maxRetries: 3,
        baseDelayMs: 100,
        sleep: async ms => {
          delays.push(ms);
        },
      },
    );

    expect(result).toBe('ok');
    expect(attempts).toBe(3);
    expect(delays).toHaveLength(2);
  });

  it('does not retry non-retryable errors', async () => {
    let attempts = 0;
    await expect(
      withRetry(
        async () => {
          attempts += 1;
          throw new Error('404');
        },
        {
          maxRetries: 3,
          shouldRetry: () => false,
          sleep: async () => {},
        },
      ),
    ).rejects.toThrow('404');
    expect(attempts).toBe(1);
  });
});
