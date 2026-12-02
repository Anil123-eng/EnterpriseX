import { logger } from './logger';

export interface RetryOptions {
  /** Maximum number of attempts (default 3). */
  attempts?: number;
  /** Base delay in ms for exponential backoff (default 500). */
  baseDelayMs?: number;
  /** Maximum delay in ms (default 10000). */
  maxDelayMs?: number;
  /** Predicate to decide whether an error is retryable. Defaults to retrying all errors. */
  isRetryable?: (err: unknown) => boolean;
  requestId?: string;
}

/**
 * Retry an idempotent async operation with exponential backoff.
 *
 * Only idempotent actions should be retried (safe to apply more than once).
 * Non-idempotent actions must not use this helper.
 *
 * @param fn - Idempotent async operation to retry.
 * @param options - Retry configuration.
 * @returns The resolved value of fn.
 * @throws The last error if all attempts are exhausted.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    attempts = 3,
    baseDelayMs = 500,
    maxDelayMs = 10000,
    isRetryable = () => true,
    requestId,
  } = options;

  let lastErr: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      if (attempt === attempts || !isRetryable(err)) {
        logger.error('Operation failed after retries', {
          attempt,
          attempts,
          requestId,
          error: err instanceof Error ? err.message : String(err),
        });
        throw err;
      }
      const delay = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
      logger.warn('Operation failed, retrying', {
        attempt,
        attempts,
        delayMs: delay,
        requestId,
        error: err instanceof Error ? err.message : String(err),
      });
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  throw lastErr;
}
