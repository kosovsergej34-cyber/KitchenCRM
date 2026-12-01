import { z } from 'zod';

export const createChangeRequestSchema = z.object({
  orderId: z.string().uuid(),
  designId: z.string().uuid().optional(),
  initiator: z.enum(['CLIENT', 'MANAGER', 'PRODUCTION']).default('CLIENT'),
  description: z.string().min(1, 'Опишите изменение'),
  reason: z.string().optional(),
  costDelta: z.number().default(0),
  costDeltaPlanned: z.number().default(0),
  scheduleDelta: z.number().int().default(0),
  oldVersion: z.string().optional(),
  newVersion: z.string().optional(),
});

export const updateChangeRequestSchema = z.object({
  status: z.enum(['DRAFT', 'PENDING_CLIENT', 'APPROVED', 'REJECTED', 'IMPLEMENTED']).optional(),
  clientDecision: z.string().optional(),
  sentToProduction: z.boolean().optional(),
}).partial();

export const sendToClientSchema = z.object({
  // Отправить запрос на согласование клиенту
});
