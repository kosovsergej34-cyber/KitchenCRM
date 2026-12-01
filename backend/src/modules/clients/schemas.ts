import { z } from 'zod';

export const createClientSchema = z.object({
  firstName: z.string().min(1, 'Укажите имя'),
  lastName: z.string().min(1, 'Укажите фамилию'),
  phone: z.string().min(6, 'Укажите телефон'),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  source: z.enum(['WEBSITE', 'ADVERTISING', 'REFERRAL', 'WALK_IN', 'CALL', 'OTHER']).optional(),
  notes: z.string().optional(),
});

export const updateClientSchema = createClientSchema.partial();

export const listClientsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['NEW', 'ACTIVE', 'ARCHIVED']).optional(),
  source: z.enum(['WEBSITE', 'ADVERTISING', 'REFERRAL', 'WALK_IN', 'CALL', 'OTHER']).optional(),
});

export const createInteractionSchema = z.object({
  type: z.enum(['CALL', 'EMAIL', 'MESSAGE', 'VISIT']),
  direction: z.enum(['INCOMING', 'OUTGOING']),
  subject: z.string().min(1, 'Укажите тему'),
  description: z.string().optional(),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type ListClientsQuery = z.infer<typeof listClientsQuerySchema>;
export type CreateInteractionInput = z.infer<typeof createInteractionSchema>;
