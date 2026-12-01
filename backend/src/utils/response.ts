import type { Response } from 'express';

/** Единый формат успешного ответа */
export function sendSuccess<T>(res: Response, data: T, status = 200) {
  return res.status(status).json({
    data,
    error: false,
    message: null,
  });
}

/** Единый формат ответа с ошибкой */
export function sendError(res: Response, message: string, status = 400, details?: unknown) {
  return res.status(status).json({
    data: null,
    error: true,
    message,
    details,
  });
}

/** Ответ с пагинацией */
export function sendPaginated<T>(
  res: Response,
  data: T[],
  total: number,
  page: number,
  pageSize: number
) {
  return res.status(200).json({
    data,
    error: false,
    message: null,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}
