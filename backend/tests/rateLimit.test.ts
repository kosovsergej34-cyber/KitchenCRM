import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { createRateLimiter } from '../src/middleware/rateLimit.js';

function runLimiter(middleware: ReturnType<typeof createRateLimiter>, ip: string) {
  const next = vi.fn<NextFunction>();
  const setHeader = vi.fn();
  const req = {
    ip,
    socket: { remoteAddress: ip },
  } as unknown as Request;
  const res = { setHeader } as unknown as Response;

  middleware(req, res, next);

  return { next, setHeader };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('endpoint rate limiter', () => {
  it('blocks only after the configured request count', () => {
    const limiter = createRateLimiter({
      keyPrefix: 'test:threshold',
      windowMs: 60_000,
      maxRequests: 2,
    });

    expect(runLimiter(limiter, '192.0.2.10').next).toHaveBeenCalledWith();
    expect(runLimiter(limiter, '192.0.2.10').next).toHaveBeenCalledWith();

    const blocked = runLimiter(limiter, '192.0.2.10');
    expect(blocked.next).toHaveBeenCalledWith(expect.objectContaining({ status: 429 }));
    expect(blocked.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
  });

  it('keeps counters separate for different IP addresses and endpoint prefixes', () => {
    const loginLimiter = createRateLimiter({
      keyPrefix: 'test:login',
      windowMs: 60_000,
      maxRequests: 1,
    });
    const refreshLimiter = createRateLimiter({
      keyPrefix: 'test:refresh',
      windowMs: 60_000,
      maxRequests: 1,
    });

    runLimiter(loginLimiter, '192.0.2.11');
    expect(runLimiter(loginLimiter, '192.0.2.12').next).toHaveBeenCalledWith();
    expect(runLimiter(refreshLimiter, '192.0.2.11').next).toHaveBeenCalledWith();

    const blockedLogin = runLimiter(loginLimiter, '192.0.2.11');
    expect(blockedLogin.next).toHaveBeenCalledWith(expect.objectContaining({ status: 429 }));
  });

  it('resets the counter when the time window expires', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00.000Z'));

    const limiter = createRateLimiter({
      keyPrefix: 'test:window-reset',
      windowMs: 1_000,
      maxRequests: 1,
    });

    expect(runLimiter(limiter, '192.0.2.13').next).toHaveBeenCalledWith();

    vi.setSystemTime(new Date('2026-12-01T10:00:01.001Z'));

    expect(runLimiter(limiter, '192.0.2.13').next).toHaveBeenCalledWith();
  });
});
