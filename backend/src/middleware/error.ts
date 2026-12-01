import type { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger.js';

interface AppError {
  status?: number;
  message: string;
  details?: unknown;
}

/** Единый формат ответа при ошибке */
export function errorHandler(err: AppError, req: Request, res: Response, _next: NextFunction) {
  const status = err.status || 500;
  const message = err.message || 'Внутренняя ошибка сервера';

  if (status >= 500) {
    logger.error(`${req.method} ${req.path}`, { message, details: err.details });
  }

  res.status(status).json({
    data: null,
    error: true,
    message,
    details: err.details,
  });
}

/** Обёртка для async-обработчиков — ловит rejected промисы */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
