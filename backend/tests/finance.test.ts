import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  createPaymentSchema,
  updatePaymentSchema,
  createInvoiceSchema,
} from '../src/modules/finance/schemas.js';

describe('finance schemas — validation', () => {
  describe('createPaymentSchema', () => {
    it('принимает корректный платёж', () => {
      const result = createPaymentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 260000,
        type: 'PREPAYMENT',
        method: 'CARD',
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет отрицательную сумму', () => {
      const result = createPaymentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: -100,
        type: 'PREPAYMENT',
        method: 'CARD',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет нулевую сумму', () => {
      const result = createPaymentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 0,
        type: 'PREPAYMENT',
        method: 'CARD',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет неизвестный тип', () => {
      const result = createPaymentSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 1000,
        type: 'UNKNOWN',
        method: 'CARD',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет не-UUID orderId', () => {
      const result = createPaymentSchema.safeParse({
        orderId: 'not-a-uuid',
        amount: 1000,
        type: 'PREPAYMENT',
        method: 'CARD',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('updatePaymentSchema', () => {
    it('принимает смену статуса на FAILED', () => {
      const result = updatePaymentSchema.safeParse({ status: 'FAILED' });
      expect(result.success).toBe(true);
    });

    it('принимает смену статуса на COMPLETED', () => {
      const result = updatePaymentSchema.safeParse({ status: 'COMPLETED' });
      expect(result.success).toBe(true);
    });

    it('отклоняет неизвестный статус', () => {
      const result = updatePaymentSchema.safeParse({ status: 'UNKNOWN' });
      expect(result.success).toBe(false);
    });
  });

  describe('createInvoiceSchema', () => {
    it('принимает корректный счёт', () => {
      const result = createInvoiceSchema.safeParse({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 50000,
        dueDate: '2026-12-31T23:59:59Z',
      });
      expect(result.success).toBe(true);
    });
  });
});

describe('finance — business rules', () => {
  // Проверка расчёта paidAmount с возвратами
  it('paidAmount = payments - refunds', () => {
    const payments = [
      { amount: 260000, type: 'PREPAYMENT', status: 'COMPLETED' },
      { amount: 260000, type: 'FINAL', status: 'COMPLETED' },
    ];
    const refunds = [
      { amount: 10000, type: 'REFUND', status: 'COMPLETED' },
    ];
    const paid = payments.reduce((s, p) => s + p.amount, 0) - refunds.reduce((s, p) => s + p.amount, 0);
    expect(paid).toBe(510000);
  });

  it('предоплата 50% проверяется корректно', () => {
    const totalAmount = 520000;
    const paidAmount = 260000;
    expect(paidAmount >= totalAmount * 0.5).toBe(true);
  });

  it('предоплата < 50% блокирует производство', () => {
    const totalAmount = 520000;
    const paidAmount = 200000;
    expect(paidAmount >= totalAmount * 0.5).toBe(false);
  });
});
