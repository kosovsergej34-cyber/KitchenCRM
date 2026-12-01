import { z } from 'zod';

// OWNER создаётся только первоначальным seed/административной процедурой.
// Регистрация через API доступна только владельцу и может создавать сотрудников.
export const registerSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(6, 'Пароль не менее 6 символов'),
  firstName: z.string().trim().min(1, 'Укажите имя'),
  lastName: z.string().trim().min(1, 'Укажите фамилию'),
  phone: z.string().trim().optional(),
  role: z.enum([
    'MANAGER',
    'DESIGNER',
    'MEASURER',
    'INSTALLER',
    'ACCOUNTANT',
    'PRODUCTION',
  ]).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(32).max(256),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
