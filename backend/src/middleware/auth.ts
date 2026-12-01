import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config/env.js';
import type { UserPayload } from './types.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: UserPayload;
  }
}

export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next({ status: 401, message: 'Не авторизован: отсутствует токен' });
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, config.jwt.secret) as UserPayload;
    req.user = payload;
    next();
  } catch {
    return next({ status: 401, message: 'Недействительный или истёкший токен' });
  }
}

/** Только для указанных ролей */
export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next({ status: 401, message: 'Не авторизован' });
    }
    if (!roles.includes(req.user.role)) {
      return next({ status: 403, message: 'Недостаточно прав для этого действия' });
    }
    next();
  };
}
