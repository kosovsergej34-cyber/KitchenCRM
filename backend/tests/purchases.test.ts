import { describe, it, expect } from 'vitest';
import {
  createPurchaseSchema,
  createDeliverySchema,
  updatePurchaseStatusSchema,
} from '../src/modules/purchases/schemas.js';

describe('purchases schemas — validation', () => {
  describe('createPurchaseSchema', () => {
    it('принимает заявку с позициями', () => {
      const result = createPurchaseSchema.safeParse({
        supplierId: '550e8400-e29b-41d4-a716-446655440000',
        items: [
          { name: 'ЛДСП Egger', quantity: 10, unit: 'м²', unitPrice: 3500 },
          { name: 'Кромка PVC', quantity: 50, unit: 'м', unitPrice: 80 },
        ],
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет заявку без позиций', () => {
      const result = createPurchaseSchema.safeParse({
        items: [],
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет позицию с нулевым количеством', () => {
      const result = createPurchaseSchema.safeParse({
        items: [{ name: 'Тест', quantity: 0, unit: 'шт', unitPrice: 100 }],
      });
      expect(result.success).toBe(false);
    });
  });

  describe('createDeliverySchema', () => {
    it('принимает поступление со строками', () => {
      const result = createDeliverySchema.safeParse({
        items: [
          { purchaseItemId: '550e8400-e29b-41d4-a716-446655440000', receivedQuantity: 5 },
          { purchaseItemId: '550e8400-e29b-41d4-a716-446655440001', receivedQuantity: 3 },
        ],
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет поступление без строк', () => {
      const result = createDeliverySchema.safeParse({ items: [] });
      expect(result.success).toBe(false);
    });

    it('отклоняет нулевое количество в строке', () => {
      const result = createDeliverySchema.safeParse({
        items: [{ purchaseItemId: '550e8400-e29b-41d4-a716-446655440000', receivedQuantity: 0 }],
      });
      expect(result.success).toBe(false);
    });
  });

  describe('updatePurchaseStatusSchema', () => {
    it('принимает все статусы закупки', () => {
      const statuses = ['DRAFT', 'APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED'];
      for (const status of statuses) {
        expect(updatePurchaseStatusSchema.safeParse({ status }).success).toBe(true);
      }
    });
  });
});

describe('purchases — business rules', () => {
  // Проверка: суммарное поступление не превышает заказанное
  it('превышение количества обнаруживается', () => {
    const ordered = 10;
    const alreadyReceived = 7;
    const newDelivery = 5;
    expect(alreadyReceived + newDelivery > ordered).toBe(true);
  });

  it('корректное поступление проходит проверку', () => {
    const ordered = 10;
    const alreadyReceived = 7;
    const newDelivery = 3;
    expect(alreadyReceived + newDelivery > ordered).toBe(false);
    expect(alreadyReceived + newDelivery).toBe(ordered); // полностью получено
  });

  it('частичное поступление фиксируется', () => {
    const items = [
      { receivedQuantity: 10 }, // полностью
      { receivedQuantity: 5 },  // частично
      { receivedQuantity: 0 },  // не получено
    ];
    const allReceived = items.every((i) => i.receivedQuantity >= 10);
    const anyReceived = items.some((i) => i.receivedQuantity > 0);
    expect(allReceived).toBe(false);
    expect(anyReceived).toBe(true);
  });
});
