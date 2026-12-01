import { describe, it, expect } from 'vitest';
import { statusIndex, isPrepaymentSatisfied, PREPAYMENT_THRESHOLD } from '../src/services/orderTransitions.js';
import { ORDER_STATUS_FLOW } from '../src/utils/order-status.js';

describe('State machine заказа', () => {
  it('statusIndex соответствует порядку flow (20 этапов)', () => {
    expect(ORDER_STATUS_FLOW).toHaveLength(20);
    expect(statusIndex('NEW_REQUEST')).toBe(0);
    expect(statusIndex('CONTRACT')).toBe(9);
    expect(statusIndex('MANUFACTURING')).toBe(13);
    expect(statusIndex('WARRANTY')).toBe(19);
    expect(statusIndex('UNKNOWN_STATUS')).toBe(-1);
  });

  it('MANUFACTURING позже CONTRACT и PREPAYMENT (оплата не может откатить)', () => {
    expect(statusIndex('MANUFACTURING')).toBeGreaterThan(statusIndex('CONTRACT'));
    expect(statusIndex('DELIVERY')).toBeGreaterThan(statusIndex('CONTRACT'));
    expect(statusIndex('WARRANTY')).toBeGreaterThan(statusIndex('CONTRACT'));
  });

  describe('порог предоплаты 50%', () => {
    it('порог равен 0.5', () => {
      expect(PREPAYMENT_THRESHOLD).toBe(0.5);
    });

    it('оплата 50% и больше — условие выполнено', () => {
      expect(isPrepaymentSatisfied({ totalAmount: 100000, paidAmount: 50000 })).toBe(true);
      expect(isPrepaymentSatisfied({ totalAmount: 100000, paidAmount: 100000 })).toBe(true);
    });

    it('оплата меньше 50% — условие не выполнено', () => {
      expect(isPrepaymentSatisfied({ totalAmount: 100000, paidAmount: 49999.99 })).toBe(false);
      expect(isPrepaymentSatisfied({ totalAmount: 100000, paidAmount: 0 })).toBe(false);
    });

    it('заказ с нулевой суммой никогда не считается оплаченным', () => {
      expect(isPrepaymentSatisfied({ totalAmount: 0, paidAmount: 0 })).toBe(false);
      expect(isPrepaymentSatisfied({ totalAmount: 0, paidAmount: 100 })).toBe(false);
    });
  });
});

describe('recalcPaidAmount — net-расчёт оплаты (мок транзакции)', () => {
  function makeTx(payments: Array<{ type: string; amount: number }>, order: { status: string; totalAmount: number; paidAmount: number }) {
    const updates: Array<Record<string, unknown>> = [];
    return {
      tx: {
        payment: { findMany: async () => payments.map((p) => ({ ...p, status: 'COMPLETED' })) },
        order: {
          findUnique: async () => ({ id: 'o1', ...order }),
          update: async (args: any) => { updates.push(args.data); return { id: 'o1', ...order, ...args.data }; },
        },
      },
      updates,
    };
  }

  it('возврат ВЫЧИТАЕТСЯ из оплаты, а не прибавляется', async () => {
    const { recalcPaidAmount } = await import('../src/services/orderTransitions.js');
    const { tx, updates } = makeTx(
      [
        { type: 'PREPAYMENT', amount: 60000 },
        { type: 'REFUND', amount: 20000 },
      ],
      { status: 'MANUFACTURING', totalAmount: 100000, paidAmount: 60000 }
    );
    const result = await recalcPaidAmount(tx as any, 'o1');
    expect(result.receipts).toBe(60000);
    expect(result.refunds).toBe(20000);
    expect(result.paid).toBe(40000);
    expect(updates[0]).toEqual({ paidAmount: 40000 });
  });

  it('оплата во время MANUFACTURING НЕ откатывает статус', async () => {
    const { recalcPaidAmount } = await import('../src/services/orderTransitions.js');
    const { tx, updates } = makeTx(
      [{ type: 'PREPAYMENT', amount: 80000 }],
      { status: 'MANUFACTURING', totalAmount: 100000, paidAmount: 0 }
    );
    await recalcPaidAmount(tx as any, 'o1');
    // Только paidAmount, никаких status-обновлений
    expect(updates).toHaveLength(1);
    expect(updates[0]).toEqual({ paidAmount: 80000 });
  });

  it('достижение 50% в статусе PREPAYMENT продвигает заказ вперёд в PRODUCTION_PREP', async () => {
    const { recalcPaidAmount } = await import('../src/services/orderTransitions.js');
    const { tx, updates } = makeTx(
      [{ type: 'PREPAYMENT', amount: 50000 }],
      { status: 'PREPAYMENT', totalAmount: 100000, paidAmount: 0 }
    );
    await recalcPaidAmount(tx as any, 'o1');
    expect(updates).toHaveLength(2);
    expect(updates[1]).toEqual({ status: 'PRODUCTION_PREP' });
  });

  it('оплата не уходит в минус при возвратах больше поступлений', async () => {
    const { recalcPaidAmount } = await import('../src/services/orderTransitions.js');
    const { tx, updates } = makeTx(
      [
        { type: 'PREPAYMENT', amount: 10000 },
        { type: 'REFUND', amount: 30000 },
      ],
      { status: 'CONTRACT', totalAmount: 100000, paidAmount: 10000 }
    );
    const result = await recalcPaidAmount(tx as any, 'o1');
    expect(result.paid).toBe(0);
    expect(updates[0]).toEqual({ paidAmount: 0 });
  });
});
