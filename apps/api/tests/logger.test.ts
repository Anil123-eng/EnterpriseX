/**
 * Structured Logging and Request ID Tests
 *
 * Tests:
 * - Logger outputs structured JSON with level, timestamp, message
 * - Logger includes requestId from context
 * - Request ID middleware generates ID when not provided
 * - Request ID middleware echoes client-provided ID
 * - Request ID returned in x-request-id response header
 * - Sensitive values (passwords, tokens) are not logged
 */

import { logger } from '../src/lib/logger';
import { requestIdMiddleware, AuthenticatedRequest } from '../src/middleware';
import type { Response } from 'express';

// Capture stdout writes for assertions
const originalWrite = process.stdout.write.bind(process.stdout);
let stdoutBuffer = '';

beforeEach(() => {
  stdoutBuffer = '';
  process.stdout.write = (chunk: string | Buffer) => {
    stdoutBuffer += chunk.toString();
    return true;
  };
});

afterEach(() => {
  process.stdout.write = originalWrite;
});

function parseLastLog(): Record<string, unknown> | null {
  const lines = stdoutBuffer.trim().split('\n').filter(Boolean);
  if (lines.length === 0) {
    return null;
  }
  try {
    return JSON.parse(lines[lines.length - 1]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

describe('Structured Logger', () => {
  it('outputs JSON with level, timestamp, and message', () => {
    logger.info('test message', { foo: 'bar' });
    const entry = parseLastLog();
    expect(entry).toBeDefined();
    expect(entry!.level).toBe('info');
    expect(entry!.message).toBe('test message');
    expect(entry!.timestamp).toBeDefined();
    expect(entry!.foo).toBe('bar');
  });

  it('includes requestId from context', () => {
    logger.info('request processed', { requestId: 'req-123' });
    const entry = parseLastLog();
    expect(entry!.requestId).toBe('req-123');
  });

  it('writes error level to stderr not stdout', () => {
    const originalStderr = process.stderr.write.bind(process.stderr);
    let stderrBuffer = '';
    process.stderr.write = (chunk: string | Buffer) => {
      stderrBuffer += chunk.toString();
      return true;
    };

    logger.error('error message', { code: 'ERR_1' });
    const stderrLines = stderrBuffer.trim().split('\n').filter(Boolean);
    const entry = JSON.parse(stderrLines[stderrLines.length - 1]);
    expect(entry.level).toBe('error');
    expect(entry.message).toBe('error message');

    process.stderr.write = originalStderr;
  });

  it('does not log sensitive values', () => {
    logger.info('user login', {
      userId: 'user-1',
      password: 'should-not-appear',
      token: 'should-not-appear-either',
      refreshToken: 'should-not-appear',
    });
    const entry = parseLastLog();
    const logString = JSON.stringify(entry);
    expect(logString).not.toContain('should-not-appear');
    expect(logString).not.toContain('password');
    expect(logString).not.toContain('token');
  });
});

describe('Request ID Middleware', () => {
  const mockNext = jest.fn() as jest.MockedFunction<(err?: any) => void>;

  function makeRequest(headers?: Record<string, string>): {
    req: AuthenticatedRequest;
    res: Response;
  } {
    const req: AuthenticatedRequest = {
      headers: { ...headers },
    } as AuthenticatedRequest;
    const res: Response = {
      setHeader: jest.fn(),
    } as unknown as Response;
    return { req, res };
  }

  it('generates a request ID when none is provided', () => {
    const { req, res } = makeRequest();
    requestIdMiddleware(req as AuthenticatedRequest, res, mockNext);
    expect(req.requestId).toBeDefined();
    expect(typeof req.requestId).toBe('string');
    expect(req.requestId!.length).toBeGreaterThan(0);
    expect(res.setHeader).toHaveBeenCalledWith('x-request-id', req.requestId);
    expect(mockNext).toHaveBeenCalledTimes(1);
  });

  it('uses client-provided x-request-id header', () => {
    const { req, res } = makeRequest({ 'x-request-id': 'client-req-456' });
    requestIdMiddleware(req as AuthenticatedRequest, res, mockNext);
    expect(req.requestId).toBe('client-req-456');
    expect(res.setHeader).toHaveBeenCalledWith('x-request-id', 'client-req-456');
  });

  it('sets x-request-id response header', () => {
    const { req, res } = makeRequest();
    requestIdMiddleware(req as AuthenticatedRequest, res, mockNext);
    expect(res.setHeader).toHaveBeenCalledWith('x-request-id', expect.any(String));
  });

  it('calls next to continue middleware chain', () => {
    const { req, res } = makeRequest();
    requestIdMiddleware(req as AuthenticatedRequest, res, mockNext);
    expect(mockNext).toHaveBeenCalledWith();
  });
});
