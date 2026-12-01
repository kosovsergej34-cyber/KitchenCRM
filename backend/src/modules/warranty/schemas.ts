import { z } from 'zod';

export const createWarrantySchema = z.object({
  orderId: z.string().uuid(),
  startDate: z.string().datetime(),
  durationMonths: z.number().int().min(1).max(120).default(24),
});

export const createClaimSchema = z.object({
  description: z.string().min(1, 'Опишите проблему'),
});

export const updateClaimStatusSchema = z.object({
  status: z.enum(['SUBMITTED', 'REVIEWED', 'IN_REPAIR', 'RESOLVED', 'REJECTED']),
});

export const listWarrantiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  orderId: z.string().uuid().optional(),
});
