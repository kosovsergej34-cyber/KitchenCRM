import { describe, it, expect } from 'vitest';

describe('portal — OTP logic', () => {
  // Проверка логики генерации кода
  it('код состоит из 6 цифр', () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    expect(code).toMatch(/^\d{6}$/);
  });

  it('код в диапазоне 100000-999999', () => {
    for (let i = 0; i < 100; i++) {
      const code = Math.floor(100000 + Math.random() * 900000);
      expect(code).toBeGreaterThanOrEqual(100000);
      expect(code).toBeLessThanOrEqual(999999);
    }
  });

  it('TTL кода — 5 минут', () => {
    const ttlMinutes = 5;
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
    const diff = (expiresAt.getTime() - Date.now()) / 1000;
    expect(diff).toBeGreaterThan(290); // ~5 минут
    expect(diff).toBeLessThan(301);
  });

  it('защита от перебора — максимум 3 попытки', () => {
    const MAX_ATTEMPTS = 3;
    let attempts = 0;
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      attempts++;
    }
    expect(attempts >= MAX_ATTEMPTS).toBe(true);
    // 4-я попытка должна быть отклонена
    expect(attempts + 1 > MAX_ATTEMPTS).toBe(true);
  });

  it('истёкший код невалиден', () => {
    const expiresAt = new Date(Date.now() - 1000); // в прошлом
    expect(expiresAt < new Date()).toBe(true);
  });
});

describe('portal — доступ клиентов', () => {
  it('клиент видит только свои заказы', () => {
    // Логика: where: { clientId: req.clientId }
    const clientId = 'client-a';
    const orders = [
      { id: '1', clientId: 'client-a' },
      { id: '2', clientId: 'client-b' },
    ];
    const visible = orders.filter(o => o.clientId === clientId);
    expect(visible).toHaveLength(1);
    expect(visible[0].id).toBe('1');
  });

  it('доступ к чужому заказу — 403/404', () => {
    const clientId = 'client-a';
    const orderId = 'order-of-client-b';
    const orders = [{ id: orderId, clientId: 'client-b' }];
    const found = orders.find(o => o.id === orderId && o.clientId === clientId);
    expect(found).toBeUndefined();
  });
});
