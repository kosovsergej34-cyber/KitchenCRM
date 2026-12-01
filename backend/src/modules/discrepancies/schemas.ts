import { z } from 'zod';

export const createDiscrepancySchema = z.object({
  productionJobId: z.string().uuid(),
  type: z.enum(['MISSING_PART', 'DAMAGED', 'WRONG_SIZE', 'WRONG_EDGE', 'WRONG_COLOR', 'WRONG_HOLE', 'OTHER']),
  reason: z.enum(['DESIGN_ERROR', 'PRODUCTION_ERROR', 'TRANSPORT_DAMAGE', 'CLIENT_CHANGE']).optional(),
  description: z.string().min(1, 'Опишите проблему'),
  partName: z.string().optional(),
  partCount: z.number().int().min(1).default(1),
  photoUrl: z.string().optional(),
  costImpact: z.number().min(0).default(0),
});

export const updateDiscrepancySchema = z.object({
  reason: z.enum(['DESIGN_ERROR', 'PRODUCTION_ERROR', 'TRANSPORT_DAMAGE', 'CLIENT_CHANGE']).optional(),
  status: z.enum(['REPORTED', 'IN_REVIEW', 'RESOLVED', 'REJECTED']).optional(),
  costImpact: z.number().min(0).optional(),
  photoUrl: z.string().optional(),
}).partial();

export const TYPE_LABELS: Record<string, string> = {
  MISSING_PART: 'Недостающая деталь',
  DAMAGED: 'Повреждение',
  WRONG_SIZE: 'Неправильный размер',
  WRONG_EDGE: 'Неправильная кромка',
  WRONG_COLOR: 'Несоответствие декора',
  WRONG_HOLE: 'Ошибка присадки',
  OTHER: 'Другое',
};

export const REASON_LABELS: Record<string, string> = {
  DESIGN_ERROR: 'Ошибка проектирования',
  PRODUCTION_ERROR: 'Ошибка производства',
  TRANSPORT_DAMAGE: 'Повреждение при перевозке',
  CLIENT_CHANGE: 'Изменение со стороны клиента',
};
