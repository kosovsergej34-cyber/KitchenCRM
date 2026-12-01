import { describe, it, expect } from 'vitest';
import { registerSchema, loginSchema, refreshTokenSchema } from '../src/modules/auth/schemas.js';

describe('auth schemas', () => {
  describe('registerSchema', () => {
    it('принимает корректные данные', () => {
      const result = registerSchema.safeParse({
        email: 'test@example.com',
        password: 'password123',
        firstName: 'Иван',
        lastName: 'Петров',
        phone: '+79991234567',
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет короткий пароль', () => {
      const result = registerSchema.safeParse({
        email: 'test@example.com',
        password: '123',
        firstName: 'Иван',
        lastName: 'Петров',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет некорректный email', () => {
      const result = registerSchema.safeParse({
        email: 'not-an-email',
        password: 'password123',
        firstName: 'Иван',
        lastName: 'Петров',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет пустое имя', () => {
      const result = registerSchema.safeParse({
        email: 'test@example.com',
        password: 'password123',
        firstName: '',
        lastName: 'Петров',
      });
      expect(result.success).toBe(false);
    });

    it('принимает корректную роль сотрудника', () => {
      const result = registerSchema.safeParse({
        email: 'designer@example.com',
        password: 'password123',
        firstName: 'Елена',
        lastName: 'Волкова',
        role: 'DESIGNER',
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет назначение OWNER через регистрацию', () => {
      const result = registerSchema.safeParse({
        email: 'owner2@example.com',
        password: 'password123',
        firstName: 'Второй',
        lastName: 'Владелец',
        role: 'OWNER',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет устаревшую роль ADMIN', () => {
      const result = registerSchema.safeParse({
        email: 'admin@example.com',
        password: 'password123',
        firstName: 'Администратор',
        lastName: 'Системы',
        role: 'ADMIN',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('loginSchema', () => {
    it('принимает корректные данные', () => {
      const result = loginSchema.safeParse({
        email: 'test@example.com',
        password: 'password123',
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет пустой пароль', () => {
      const result = loginSchema.safeParse({
        email: 'test@example.com',
        password: '',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('refreshTokenSchema', () => {
    it('принимает токен достаточной длины', () => {
      const result = refreshTokenSchema.safeParse({ refreshToken: 'r'.repeat(43) });
      expect(result.success).toBe(true);
    });

    it('отклоняет короткий токен', () => {
      const result = refreshTokenSchema.safeParse({ refreshToken: 'short-token' });
      expect(result.success).toBe(false);
    });

    it('отклоняет чрезмерно длинный токен', () => {
      const result = refreshTokenSchema.safeParse({ refreshToken: 'r'.repeat(257) });
      expect(result.success).toBe(false);
    });
  });
});
