import { z } from 'zod';

export const createCalculationSchema = z.object({
  orderId: z.string().uuid(),
  designId: z.string().uuid().optional(),
});

export const listCalculationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  orderId: z.string().uuid().optional(),
  status: z.string().optional(),
});

/** Строка в breakdown расчёта */
export const calcLineSchema = z.object({
  category: z.enum(['MATERIAL', 'HARDWARE', 'WORK', 'SERVICE']),
  priceItemId: z.string().uuid().optional(),
  name: z.string(),
  unit: z.string(),
  quantity: z.number().min(0),
  unitPrice: z.number().min(0),
});

export const updateBreakdownSchema = z.object({
  breakdown: z.array(calcLineSchema),
  margin: z.number().min(0).default(0),
});

export const createPriceItemSchema = z.object({
  category: z.enum(['MATERIAL', 'HARDWARE', 'WORK', 'SERVICE']),
  name: z.string().min(1),
  unit: z.string().min(1),
  unitPrice: z.number().min(0),
});

export const updatePriceItemSchema = createPriceItemSchema.partial();

export const listPriceItemsQuerySchema = z.object({
  category: z.string().optional(),
  isActive: z.enum(['true', 'false']).optional(),
});
