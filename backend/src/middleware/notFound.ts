import type { Request, Response, NextFunction } from 'express';

/** Обработка неизвестных маршрутов */
export function notFoundHandler(req: Request, _res: Response, _next: NextFunction) {
  throw {
    status: 404,
    message: `Маршрут не найден: ${req.method} ${req.path}`,
  };
}
