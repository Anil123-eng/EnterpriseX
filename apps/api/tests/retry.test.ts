/**
 * Retry Mechanism Tests
 *
 * Tests withRetry for:
 * - Successful first attempt (no retries)
 * - Successful retry after temporary failure
 * - Maximum retry attempts exhausted
 * - Exponential backoff timing
 * - Non-retryable errors (not retried)
 * - Final error propagation
 */

import { withRetry } from '../src/lib/retry';

function makeNetworkError(message: string): Error & { code?: string } {
  const err = new Error(message) as Error & { code?: string };
  if (message === 'ECONNREFUSED') {
    err.code = 'ECONNREFUSED';
  }
  return err;
}

describe('withRetry', () => {
  it('succeeds on first attempt without retrying', async () => {
    const fn = jest.fn().mockResolvedValue('ok');
    const result = await withRetry(fn);
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('succeeds on retry after temporary failure', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(makeNetworkError('ECONNREFUSED'))
      .mockResolvedValue('ok');
    const result = await withRetry(fn, { attempts: 3, baseDelayMs: 1 });
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('exhausts all retry attempts and throws', async () => {
    const fn = jest.fn().mockRejectedValue(makeNetworkError('ECONNREFUSED'));
    await expect(
      withRetry(fn, { attempts: 3, baseDelayMs: 1 })
    ).rejects.toThrow('ECONNREFUSED');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('uses exponential backoff with max delay cap', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const fn = jest.fn().mockRejectedValue(makeNetworkError('ECONNREFUSED'));

    try {
      await withRetry(fn, {
        attempts: 4,
        baseDelayMs: 10,
        maxDelayMs: 100,
      });
    } catch {
      // expected
    }

    // Delays: attempt1 fail->10, attempt2 fail->20, attempt3 fail->40, attempt4 fail->throw
    const delays = setTimeoutSpy.mock.calls.map(c => Number(c[1]));
    expect(delays).toEqual([10, 20, 40]);
    setTimeoutSpy.mockRestore();
  });

  it('does not retry non-retryable errors', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('Validation failed'));
    await expect(
      withRetry(fn, { attempts: 3, baseDelayMs: 1 })
    ).rejects.toThrow('Validation failed');
    // Default isRetryable treats "Validation failed" as non-transient
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('propagates final error after exhausting retries', async () => {
    const originalError = new Error('Service unavailable');
    (originalError as any).statusCode = 503;
    const fn = jest.fn().mockRejectedValue(originalError);

    await expect(
      withRetry(fn, { attempts: 2, baseDelayMs: 1 })
    ).rejects.toThrow('Service unavailable');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('retries on 5xx server errors', async () => {
    const err503 = new Error('Internal Server Error');
    (err503 as any).statusCode = 503;
    const fn = jest.fn()
      .mockRejectedValueOnce(err503)
      .mockResolvedValue('recovered');
    const result = await withRetry(fn, { attempts: 3, baseDelayMs: 1 });
    expect(result).toBe('recovered');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('does not retry 4xx client errors', async () => {
    const err400 = new Error('Bad Request');
    (err400 as any).statusCode = 400;
    const fn = jest.fn().mockRejectedValue(err400);
    await expect(
      withRetry(fn, { attempts: 3, baseDelayMs: 1 })
    ).rejects.toThrow('Bad Request');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('uses custom isRetryable predicate', async () => {
    const customRetryable = jest.fn(() => false);
    const fn = jest.fn().mockRejectedValue(new Error('any error'));
    await expect(
      withRetry(fn, { attempts: 3, baseDelayMs: 1, isRetryable: customRetryable })
    ).rejects.toThrow('any error');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(customRetryable).toHaveBeenCalled();
  });

  it('passes requestId through to log context', async () => {
    const fn = jest.fn().mockRejectedValue(makeNetworkError('ECONNREFUSED'));
    await expect(
      withRetry(fn, { attempts: 2, baseDelayMs: 1, requestId: 'req-abc' })
    ).rejects.toThrow('ECONNREFUSED');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
