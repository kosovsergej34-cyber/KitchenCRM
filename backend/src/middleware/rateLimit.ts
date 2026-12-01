import type { Request, Response, NextFunction } from 'express';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

interface RateLimitOptions {
  /** Уникальное имя лимита, чтобы разные endpoints не делили один счётчик. */
  keyPrefix: string;
  windowMs: number;
  maxRequests: number;
}

const store = new Map<string, RateLimitEntry>();

/**
 * Создаёт отдельный IP rate limiter для конкретного endpoint.
 * Не подключать глобально ко всему API: SPA делает много штатных запросов.
 */
export function createRateLimiter(options: RateLimitOptions) {
  if (!options.keyPrefix.trim()) {
    throw new Error('Rate limiter keyPrefix must not be empty');
  }
  if (!Number.isSafeInteger(options.windowMs) || options.windowMs <= 0) {
    throw new Error('Rate limiter windowMs must be a positive safe integer');
  }
  if (!Number.isSafeInteger(options.maxRequests) || options.maxRequests <= 0) {
    throw new Error('Rate limiter maxRequests must be a positive safe integer');
  }

  return function rateLimiter(req: Request, res: Response, next: NextFunction) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();

    let entry = store.get(key);
    if (!entry || now >= entry.resetTime) {
      entry = { count: 0, resetTime: now + options.windowMs };
      store.set(key, entry);
    }

    entry.count++;

    const remaining = Math.max(0, options.maxRequests - entry.count);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetTime / 1000)));

    if (entry.count > options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetTime - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));

      return next({
        status: 429,
        message: 'Слишком много попыток. Попробуйте позже.',
        details: { retryAfterSeconds },
      });
    }

    next();
  };
}

// Лимиты действуют только на endpoints аутентификации, не на весь API.
const AUTH_WINDOW_MS = 15 * 60 * 1000;

export const loginRateLimiter = createRateLimiter({
  keyPrefix: 'auth:login',
  windowMs: AUTH_WINDOW_MS,
  maxRequests: 20,
});

export const refreshRateLimiter = createRateLimiter({
  keyPrefix: 'auth:refresh',
  windowMs: AUTH_WINDOW_MS,
  maxRequests: 120,
});

// OTP-портал: публичные endpoint'ы без аутентификации.
// request-code жёстко ограничен — каждая попытка стоит денег (SMS).
export const otpRequestRateLimiter = createRateLimiter({
  keyPrefix: 'portal:request-code',
  windowMs: AUTH_WINDOW_MS,
  maxRequests: 5,
});

export const otpVerifyRateLimiter = createRateLimiter({
  keyPrefix: 'portal:verify',
  windowMs: AUTH_WINDOW_MS,
  maxRequests: 15,
});

/** Очистка устаревших записей раз в час. */
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now >= entry.resetTime) store.delete(key);
  }
}, 60 * 60 * 1000).unref();
