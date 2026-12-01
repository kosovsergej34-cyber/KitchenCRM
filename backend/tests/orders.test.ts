import { describe, it, expect } from 'vitest';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  listOrdersQuerySchema,
  createOrderItemSchema,
} from '../src/modules/orders/schemas.js';

describe('orders schemas', () => {
  describe('createOrderSchema', () => {
    it('принимает корректные данные', () => {
      const result = createOrderSchema.safeParse({
        clientId: '550e8400-e29b-41d4-a716-446655440000',
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет не-UUID clientId', () => {
      const result = createOrderSchema.safeParse({ clientId: 'not-a-uuid' });
      expect(result.success).toBe(false);
    });

    it('принимает опциональный managerId', () => {
      const result = createOrderSchema.safeParse({
        clientId: '550e8400-e29b-41d4-a716-446655440000',
        managerId: '550e8400-e29b-41d4-a716-446655440001',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('updateOrderStatusSchema', () => {
    it('принимает валидный статус', () => {
      const result = updateOrderStatusSchema.safeParse({ status: 'MANUFACTURING' });
      expect(result.success).toBe(true);
    });

    it('отклоняет неизвестный статус', () => {
      const result = updateOrderStatusSchema.safeParse({ status: 'UNKNOWN' });
      expect(result.success).toBe(false);
    });

    it('принимает все 20 статусов', () => {
      const statuses = [
        'NEW_REQUEST', 'FIRST_CONTACT', 'QUALIFICATION', 'PRELIMINARY_CALC',
        'MEASUREMENT_SCHEDULED', 'MEASUREMENT_DONE', 'DESIGNING', 'DESIGN_REVIEW',
        'CALC_APPROVED', 'CONTRACT', 'PREPAYMENT', 'PRODUCTION_PREP',
        'PRODUCTION_ACCEPTED', 'MANUFACTURING', 'READY', 'DELIVERY',
        'INSTALLATION', 'ACCEPTANCE', 'CLOSING', 'WARRANTY',
      ];
      for (const status of statuses) {
        const result = updateOrderStatusSchema.safeParse({ status });
        expect(result.success).toBe(true);
      }
    });
  });

  describe('listOrdersQuerySchema', () => {
    it('устанавливает значения по умолчанию', () => {
      const result = listOrdersQuerySchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(1);
        expect(result.data.pageSize).toBe(20);
      }
    });

    it('отклоняет pageSize > 100', () => {
      const result = listOrdersQuerySchema.safeParse({ pageSize: '500' });
      expect(result.success).toBe(false);
    });
  });

  describe('createOrderItemSchema', () => {
    it('принимает корректные данные', () => {
      const result = createOrderItemSchema.safeParse({
        name: 'Кухонный гарнитур',
        specification: { layout: 'corner', color: 'белый' },
        quantity: 1,
        unitPrice: 350000,
      });
      expect(result.success).toBe(true);
    });

    it('устанавливает quantity по умолчанию = 1', () => {
      const result = createOrderItemSchema.safeParse({
        name: 'Столешница',
        specification: {},
        unitPrice: 28000,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.quantity).toBe(1);
      }
    });

    it('отклоняет отрицательную цену', () => {
      const result = createOrderItemSchema.safeParse({
        name: 'Тест',
        specification: {},
        quantity: 1,
        unitPrice: -100,
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет quantity < 1', () => {
      const result = createOrderItemSchema.safeParse({
        name: 'Тест',
        specification: {},
        quantity: 0,
        unitPrice: 100,
      });
      expect(result.success).toBe(false);
    });
  });
});
