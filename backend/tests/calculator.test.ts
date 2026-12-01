import { describe, it, expect } from 'vitest';
import { calculatorService } from '../src/modules/calculator/service.js';

describe('calculator service — computeTotal', () => {
  it('суммирует строки breakdown', () => {
    const breakdown = [
      { category: 'MATERIAL', name: 'ЛДСП', unit: 'м²', quantity: 10, unitPrice: 3500 },
      { category: 'HARDWARE', name: 'Петли', unit: 'шт', quantity: 8, unitPrice: 450 },
    ];
    // 10*3500 + 8*450 = 35000 + 3600 = 38600
    expect(calculatorService.computeTotal(breakdown, 0)).toBe(38600);
  });

  it('применяет наценку', () => {
    const breakdown = [
      { category: 'WORK', name: 'Сборка', unit: 'компл', quantity: 1, unitPrice: 25000 },
    ];
    // 25000 * (1 + 20/100) = 25000 * 1.2 = 30000
    expect(calculatorService.computeTotal(breakdown, 20)).toBe(30000);
  });

  it('обрабатывает пустой breakdown', () => {
    expect(calculatorService.computeTotal([], 10)).toBe(0);
  });

  it('обрабатывает нулевую наценку', () => {
    const breakdown = [
      { category: 'MATERIAL', name: 'Кварц', unit: 'м', quantity: 4.5, unitPrice: 28000 },
    ];
    // 4.5 * 28000 = 126000
    expect(calculatorService.computeTotal(breakdown, 0)).toBe(126000);
  });

  it('округляет до 2 знаков', () => {
    const breakdown = [
      { category: 'SERVICE', name: 'Доставка', unit: 'рейс', quantity: 1, unitPrice: 3333 },
    ];
    // 3333 * (1 + 15/100) = 3333 * 1.15 = 3832.95 → округление до 3832.95
    const result = calculatorService.computeTotal(breakdown, 15);
    expect(result).toBeCloseTo(3832.95, 2);
  });
});
