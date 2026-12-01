import { z } from 'zod';

export const requestCodeSchema = z.object({
  phone: z.string().min(6, 'Укажите телефон'),
});

export const verifyCodeSchema = z.object({
  phone: z.string().min(6),
  code: z.string().length(6, 'Код из 6 цифр'),
});

export const reviewDesignSchema = z.object({
  action: z.enum(['APPROVED', 'REJECTED']),
});
