import { describe, it, expect } from 'vitest';
import {
  createClientSchema,
  updateClientSchema,
  listClientsQuerySchema,
  createInteractionSchema,
} from '../src/modules/clients/schemas.js';

describe('clients schemas', () => {
  describe('createClientSchema', () => {
    it('принимает корректные данные', () => {
      const result = createClientSchema.safeParse({
        firstName: 'Михаил',
        lastName: 'Иванов',
        phone: '+79991234567',
        email: 'm.ivanov@example.com',
        source: 'WEBSITE',
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет короткий телефон', () => {
      const result = createClientSchema.safeParse({
        firstName: 'Михаил',
        lastName: 'Иванов',
        phone: '123',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет пустое имя', () => {
      const result = createClientSchema.safeParse({
        firstName: '',
        lastName: 'Иванов',
        phone: '+79991234567',
      });
      expect(result.success).toBe(false);
    });

    it('принимает пустой email как валидный', () => {
      const result = createClientSchema.safeParse({
        firstName: 'Михаил',
        lastName: 'Иванов',
        phone: '+79991234567',
        email: '',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('updateClientSchema', () => {
    it('принимает частичные данные', () => {
      const result = updateClientSchema.safeParse({ firstName: 'Новое имя' });
      expect(result.success).toBe(true);
    });

    it('принимает пустой объект', () => {
      const result = updateClientSchema.safeParse({});
      expect(result.success).toBe(true);
    });
  });

  describe('listClientsQuerySchema', () => {
    it('устанавливает значения по умолчанию', () => {
      const result = listClientsQuerySchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(1);
        expect(result.data.pageSize).toBe(20);
      }
    });

    it('принимает параметры пагинации', () => {
      const result = listClientsQuerySchema.safeParse({ page: '3', pageSize: '50' });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(3);
        expect(result.data.pageSize).toBe(50);
      }
    });

    it('отклонивает pageSize > 100', () => {
      const result = listClientsQuerySchema.safeParse({ pageSize: '200' });
      expect(result.success).toBe(false);
    });
  });

  describe('createInteractionSchema', () => {
    it('принимает корректные данные', () => {
      const result = createInteractionSchema.safeParse({
        type: 'CALL',
        direction: 'INCOMING',
        subject: 'Консультация',
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет неизвестный тип', () => {
      const result = createInteractionSchema.safeParse({
        type: 'UNKNOWN',
        direction: 'INCOMING',
        subject: 'Консультация',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет пустую тему', () => {
      const result = createInteractionSchema.safeParse({
        type: 'CALL',
        direction: 'INCOMING',
        subject: '',
      });
      expect(result.success).toBe(false);
    });
  });
});
