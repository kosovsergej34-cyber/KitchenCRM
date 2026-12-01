import { z } from 'zod';

export const createMeasurementSchema = z.object({
  orderId: z.string().uuid(),
  measurerId: z.string().uuid(),
  scheduledAt: z.string().datetime(),
  address: z.string().min(1),
  notes: z.string().optional(),
});

export const updateMeasurementSchema = createMeasurementSchema.partial();

export const completeMeasurementSchema = z.object({
  completedAt: z.string().datetime().optional(),
  notes: z.string().optional(),
});

export const listMeasurementsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  measurerId: z.string().uuid().optional(),
  orderId: z.string().uuid().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export const createRoomSchema = z.object({
  name: z.string().min(1),
  data: z.record(z.unknown()),
});

export type CreateMeasurementInput = z.infer<typeof createMeasurementSchema>;
