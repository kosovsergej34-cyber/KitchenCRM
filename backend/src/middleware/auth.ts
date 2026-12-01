import type { Request, Response, NextFunction } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import prisma from '../config/prisma.js';
import config from '../config/env.js';
import type { UserPayload } from './types.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: UserPayload;
  }
}

function unauthorized(message = 'Недействительный или истёкший токен') {
  return { status: 401, message };
}

export function authMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(unauthorized('Не авторизован: отсутствует токен'));
    return;
  }

  const token = header.slice(7).trim();
  if (!token) {
    next(unauthorized());
    return;
  }

  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(token, config.jwt.secret, {
      algorithms: ['HS256'],
    });
  } catch {
    next(unauthorized());
    return;
  }

  if (typeof decoded === 'string' || typeof decoded.userId !== 'string' || !decoded.userId) {
    next(unauthorized());
    return;
  }

  // Не доверяем роли, записанной в JWT: проверяем актуального пользователя в БД.
  // Это отзывает доступ после блокировки или смены роли сотрудника.
  void prisma.user.findUnique({
    where: { id: decoded.userId },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
    },
  }).then((user) => {
    if (!user || !user.isActive) {
      next(unauthorized('Пользователь не найден или доступ отключён'));
      return;
    }

    req.user = {
      userId: user.id,
      email: user.email,
      role: user.role as UserPayload['role'],
    };

    next();
  }).catch((error: unknown) => {
    next(error);
  });
}

/** Доступ только перечисленным ролям. Иерархическое наследование не применяется. */
export function requireRole(...roles: string[]) {
  const allowedRoles = new Set(roles);

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next({ status: 401, message: 'Не авторизован' });
      return;
    }

    if (!allowedRoles.has(req.user.role)) {
      next({ status: 403, message: 'Недостаточно прав для этого действия' });
      return;
    }

    next();
  };
}
