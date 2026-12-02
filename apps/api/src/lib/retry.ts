import { logger } from './logger';

export interface RetryOptions {
  /** Maximum number of attempts (default 3). */
  attempts?: number;
  /** Base delay in ms for exponential backoff (default 500). */
  baseDelayMs?: number;
  /** Maximum delay in ms (default 10000). */
  maxDelayMs?: number;
  /**
   * Predicate to decide whether an error is retryable.
   * Defaults to retrying only transient/network failures (ECONNREFUSED,
   * ECONNRESET, ETIMEDOUT, 5xx responses). Never retries validation,
   * authorization, or other permanent failures.
   */
  isRetryable?: (err: unknown) => boolean;
  requestId?: string;
}

/**
 * Default retryability check. Returns true only for transient failures
 * that may succeed on a subsequent attempt (network errors, 5xx responses).
 * Returns false for validation errors (4xx), authorization errors, and
 * other permanent failures.
 */
function isTransientError(err: unknown): boolean {
  if (err instanceof Error) {
    // Node.js network error codes
    const retryableCodes = [
      'ECONNREFUSED',
      'ECONNRESET',
      'ETIMEDOUT',
      'EHOSTUNREACH',
      'ENETUNREACH',
      'EAI_AGAIN',
    ];
    if (retryableCodes.includes((err as any).code)) {
      return true;
    }

    // HTTP 5xx server errors are potentially transient
    const status = (err as any).statusCode ?? (err as any).status;
    if (typeof status === 'number' && status >= 500 && status < 600) {
      return true;
    }

    // Common transient error messages
    const transientMessages = [
      'connection refused',
      'connection reset',
      'connection timed out',
      'network is unreachable',
      'host is unreachable',
      'temporary failure',
      'service unavailable',
    ];
    const msg = err.message.toLowerCase();
    if (transientMessages.some(m => msg.includes(m))) {
      return true;
    }
  }
  return false;
}

/**
 * Retry an idempotent async operation with exponential backoff.
 *
 * Only idempotent actions should be retried (safe to apply more than once).
 * Non-idempotent actions must not use this helper.
 *
 * Never use this helper for financial transactions, payments, invoice
 * posting, or stock movements — those require explicit idempotency keys
 * and compensation logic instead of blind retries.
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
    isRetryable = isTransientError,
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
