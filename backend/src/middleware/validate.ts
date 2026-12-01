import type { ZodSchema } from 'zod';
import type { Request, Response, NextFunction } from 'express';

/** Валидация тела запроса через Zod-схему */
export function validateBody(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next({
        status: 400,
        message: 'Ошибка валидации',
        details: result.error.flatten(),
      });
    }
    req.body = result.data;
    next();
  };
}

/** Валидация параметров пути */
export function validateParams(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return next({
        status: 400,
        message: 'Некорректные параметры',
        details: result.error.flatten(),
      });
    }
    next();
  };
}

/** Валидация query-параметров */
export function validateQuery(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next({
        status: 400,
        message: 'Некорректные параметры запроса',
        details: result.error.flatten(),
      });
    }
    req.query = result.data;
    next();
  };
}
