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

    it('принимает опциональную роль', () => {
      const result = registerSchema.safeParse({
        email: 'test@example.com',
        password: 'password123',
        firstName: 'Иван',
        lastName: 'Петров',
        role: 'ADMIN',
      });
      expect(result.success).toBe(true);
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
    it('принимает токен', () => {
      const result = refreshTokenSchema.safeParse({ refreshToken: 'some-token-uuid' });
      expect(result.success).toBe(true);
    });

    it('отклоняет пустой токен', () => {
      const result = refreshTokenSchema.safeParse({ refreshToken: '' });
      expect(result.success).toBe(false);
    });
  });
});
