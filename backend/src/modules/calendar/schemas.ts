import { z } from 'zod';

export const createEventSchema = z.object({
  type: z.enum(['MEASUREMENT', 'CLIENT_MEETING', 'DESIGN_REVIEW', 'PRODUCTION_DEADLINE', 'DELIVERY', 'INSTALLATION', 'PAYMENT_DUE', 'REMINDER', 'OTHER']),
  title: z.string().min(1),
  description: z.string().optional(),
  orderId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime().optional(),
  location: z.string().optional(),
  isAllDay: z.boolean().default(false),
  assignedTo: z.string().optional(),
});

export const listEventsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  type: z.string().optional(),
  orderId: z.string().uuid().optional(),
});
