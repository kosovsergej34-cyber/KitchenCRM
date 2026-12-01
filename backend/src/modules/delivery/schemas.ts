import { z } from 'zod';

export const createDeliverySchema = z.object({
  orderId: z.string().uuid(),
  address: z.string().min(1),
  scheduledAt: z.string().datetime(),
  driverName: z.string().optional(),
  vehiclePlate: z.string().optional(),
});

export const updateDeliveryStatusSchema = z.object({
  status: z.enum(['PLANNED', 'IN_TRANSIT', 'DELIVERED', 'FAILED']),
});

export const createInstallationSchema = z.object({
  orderId: z.string().uuid(),
  teamLeadId: z.string().uuid(),
  address: z.string().min(1),
  scheduledAt: z.string().datetime(),
});

export const updateInstallationStatusSchema = z.object({
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ISSUES']),
  notes: z.string().optional(),
});

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  orderId: z.string().uuid().optional(),
});
