import { describe, it, expect } from 'vitest';
import { requireRole } from '../src/middleware/auth.js';
import type { Request, Response, NextFunction } from 'express';

// Мок для req с role
function mockReq(role?: string): Request {
  return { user: role ? { userId: 'test', email: 'test@test', role: role as any } : undefined } as any;
}

function runMiddleware(role: string | undefined, ...allowedRoles: string[]) {
  const middleware = requireRole(...allowedRoles);
  const req = mockReq(role);
  let result: { status?: number; message?: string } | null = null;
  const next: NextFunction = (err?: any) => { result = err || null; };
  middleware(req, {} as Response, next);
  return result;
}

describe('RBAC — requireRole middleware', () => {
  describe('доступ по ролям', () => {
    it('OWNER имеет доступ ко всему', () => {
      expect(runMiddleware('OWNER', 'OWNER', 'ACCOUNTANT')).toBeNull();
      expect(runMiddleware('OWNER', 'OWNER', 'MANAGER')).toBeNull();
      expect(runMiddleware('OWNER', 'OWNER')).toBeNull();
    });

    it('ACCOUNTANT имеет доступ к финансам', () => {
      expect(runMiddleware('ACCOUNTANT', 'OWNER', 'MANAGER', 'ACCOUNTANT')).toBeNull();
    });

    it('ACCOUNTANT НЕ имеет доступа к закупкам', () => {
      const result = runMiddleware('ACCOUNTANT', 'OWNER', 'MANAGER');
      expect(result).not.toBeNull();
      expect(result?.status).toBe(403);
    });

    it('MANAGER НЕ имеет доступа к налогам', () => {
      const result = runMiddleware('MANAGER', 'OWNER', 'ACCOUNTANT');
      expect(result).not.toBeNull();
      expect(result?.status).toBe(403);
    });

    it('DESIGNER НЕ имеет доступа к финансам', () => {
      const result = runMiddleware('DESIGNER', 'OWNER', 'ACCOUNTANT');
      expect(result).not.toBeNull();
      expect(result?.status).toBe(403);
    });

    it('CLIENT НЕ имеет доступа к автоматизациям', () => {
      const result = runMiddleware('CLIENT', 'OWNER', 'MANAGER');
      expect(result).not.toBeNull();
      expect(result?.status).toBe(403);
    });

    it('PRODUCTION НЕ имеет доступа к согласиям', () => {
      const result = runMiddleware('PRODUCTION', 'OWNER');
      expect(result).not.toBeNull();
      expect(result?.status).toBe(403);
    });
  });

  describe('неавторизованный пользователь', () => {
    it('без user — 401', () => {
      const result = runMiddleware(undefined, 'OWNER');
      expect(result).not.toBeNull();
      expect(result?.status).toBe(401);
    });
  });

  describe('матрица доступа', () => {
    const matrix = [
      // модуль, разрешённые роли
      { module: 'finance', roles: ['OWNER', 'MANAGER', 'ACCOUNTANT'] },
      { module: 'taxes', roles: ['OWNER', 'ACCOUNTANT'] },
      { module: 'automations', roles: ['OWNER', 'MANAGER'] },
      { module: 'purchases', roles: ['OWNER', 'MANAGER'] },
      { module: 'consents', roles: ['OWNER'] },
      { module: 'auth/register', roles: ['ADMIN'] },
    ];

    const allRoles = ['OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'INSTALLER', 'ACCOUNTANT', 'PRODUCTION', 'CLIENT', 'ADMIN'];

    for (const { module, roles } of matrix) {
      for (const role of allRoles) {
        const shouldAllow = roles.includes(role);
        it(`${module}: ${role} → ${shouldAllow ? 'доступ' : '403'}`, () => {
          const result = runMiddleware(role, ...roles);
          if (shouldAllow) {
            expect(result).toBeNull();
          } else {
            expect(result?.status).toBe(403);
          }
        });
      }
    }
  });
});
