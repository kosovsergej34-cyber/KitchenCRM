import { z } from 'zod';

export const createDesignSchema = z.object({
  orderId: z.string().uuid(),
  designerId: z.string().uuid(),
  layoutData: z.record(z.unknown()).optional(),
});

export const listDesignsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  orderId: z.string().uuid().optional(),
  status: z.string().optional(),
  designerId: z.string().uuid().optional(),
});

export const updateDesignStatusSchema = z.object({
  status: z.enum(['DRAFT', 'REVIEW', 'APPROVED', 'REJECTED']),
});

export type CreateDesignInput = z.infer<typeof createDesignSchema>;
