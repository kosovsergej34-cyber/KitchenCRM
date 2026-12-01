import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware, STAFF_AUDIENCE, PORTAL_AUDIENCE } from '../src/middleware/auth.js';

const SECRET = process.env.JWT_SECRET!;

function runAuth(token?: string): Promise<{ status?: number; message?: string } | null> {
  return new Promise((resolve) => {
    const req = {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    } as unknown as Request;
    const next: NextFunction = (err?: any) => resolve(err ?? null);
    authMiddleware(req, {} as Response, next);
    // Токены, отклоняемые ДО запроса к БД, резолвятся синхронно.
    // Страховка на случай, если next не вызван:
    setTimeout(() => resolve({ status: -1, message: 'next not called' }), 250);
  });
}

describe('Разделение staff/portal токенов', () => {
  it('portal-токен (aud=portal) НЕ проходит staff-аутентификацию', async () => {
    const portalToken = jwt.sign(
      { clientId: 'c0ffee00-0000-0000-0000-000000000000', role: 'CLIENT' },
      SECRET,
      { expiresIn: '7d', algorithm: 'HS256', audience: PORTAL_AUDIENCE }
    );
    const result = await runAuth(portalToken);
    expect(result).not.toBeNull();
    expect(result?.status).toBe(401);
  });

  it('токен старого формата (без aud) отклоняется', async () => {
    const legacyToken = jwt.sign(
      { userId: 'u1', email: 'a@b.c', role: 'OWNER' },
      SECRET,
      { expiresIn: '15m', algorithm: 'HS256' }
    );
    const result = await runAuth(legacyToken);
    expect(result?.status).toBe(401);
  });

  it('подделка: aud=staff, но role=CLIENT — отклоняется с 403', async () => {
    const forged = jwt.sign(
      { userId: 'u1', email: 'a@b.c', role: 'CLIENT', clientId: 'x' },
      SECRET,
      { expiresIn: '15m', algorithm: 'HS256', audience: STAFF_AUDIENCE }
    );
    const result = await runAuth(forged);
    expect(result?.status).toBe(403);
  });

  it('подделка: aud=staff + clientId без staff-роли — отклоняется', async () => {
    const forged = jwt.sign(
      { userId: 'u1', email: 'a@b.c', role: 'MANAGER', clientId: 'c1' },
      SECRET,
      { expiresIn: '15m', algorithm: 'HS256', audience: STAFF_AUDIENCE }
    );
    const result = await runAuth(forged);
    expect(result?.status).toBe(403);
  });

  it('токен с неверной подписью отклоняется', async () => {
    const badToken = jwt.sign(
      { userId: 'u1', email: 'a@b.c', role: 'OWNER' },
      'another-secret-entirely-that-is-long-enough-for-the-check',
      { expiresIn: '15m', algorithm: 'HS256', audience: STAFF_AUDIENCE }
    );
    const result = await runAuth(badToken);
    expect(result?.status).toBe(401);
  });

  it('без токена — 401', async () => {
    const result = await runAuth();
    expect(result?.status).toBe(401);
  });

  it('staff-токен не проходит проверку portal-audience (верификация напрямую)', () => {
    const staffToken = jwt.sign(
      { userId: 'u1', email: 'a@b.c', role: 'OWNER' },
      SECRET,
      { expiresIn: '15m', algorithm: 'HS256', audience: STAFF_AUDIENCE }
    );
    expect(() =>
      jwt.verify(staffToken, SECRET, { algorithms: ['HS256'], audience: PORTAL_AUDIENCE })
    ).toThrow();
  });
});
