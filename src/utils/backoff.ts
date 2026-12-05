import { BASE_RETRY_DELAY_MS, MAX_RETRIES } from '../config/constants';

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  shouldRetry?: (error: unknown) => boolean;
  sleep?: (ms: number) => Promise<void>;
}

export function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

export function computeBackoffDelayMs(
  attempt: number,
  baseDelayMs = BASE_RETRY_DELAY_MS,
  jitterRatio = Math.random(),
): number {
  const exponential = baseDelayMs * Math.pow(2, attempt);
  const jitter = Math.floor(exponential * 0.25 * jitterRatio);
  return exponential + jitter;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxRetries = options.maxRetries ?? MAX_RETRIES;
  const baseDelayMs = options.baseDelayMs ?? BASE_RETRY_DELAY_MS;
  const shouldRetry = options.shouldRetry ?? (() => true);
  const sleep = options.sleep ?? defaultSleep;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= maxRetries || !shouldRetry(error)) {
        break;
      }
      const delayMs = computeBackoffDelayMs(attempt, baseDelayMs);
      await sleep(delayMs);
    }
  }

  throw lastError;
}
