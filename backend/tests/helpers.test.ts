import { describe, it, expect } from 'vitest';
import {
  generateOrderNumber,
  normalizePhone,
  formatMoney,
  generateDocNumber,
  addMonths,
} from '../src/utils/helpers.js';

describe('helpers', () => {
  describe('generateOrderNumber', () => {
    it('генерирует номер в формате KC-YYYY-NNNN', () => {
      const number = generateOrderNumber(1);
      expect(number).toMatch(/^KC-\d{4}-0001$/);
    });

    it('дополняет номер нулями до 4 цифр', () => {
      expect(generateOrderNumber(42)).toMatch(/-0042$/);
      expect(generateOrderNumber(999)).toMatch(/-0999$/);
      expect(generateOrderNumber(1000)).toMatch(/-1000$/);
    });
  });

  describe('normalizePhone', () => {
    it('нормализует +7 формат', () => {
      expect(normalizePhone('+7 (999) 123-45-67')).toBe('79991234567');
    });

    it('заменяет 8 на 7', () => {
      expect(normalizePhone('89991234567')).toBe('79991234567');
    });

    it('убирает все не-цифры', () => {
      expect(normalizePhone('8 (999) 123-45-67')).toBe('79991234567');
    });
  });

  describe('formatMoney', () => {
    it('форматирует число в рубли', () => {
      const result = formatMoney(350000);
      expect(result).toContain('350');
      expect(result).toContain('000');
    });

    it('принимает строку', () => {
      const result = formatMoney('50000');
      expect(result).toContain('50');
    });
  });

  describe('generateDocNumber', () => {
    it('генерирует номер документа с префиксом', () => {
      const number = generateDocNumber('DOG', 1);
      expect(number).toMatch(/^DOG-\d{4}-00001$/);
    });

    it('дополняет нулями до 5 цифр', () => {
      expect(generateDocNumber('INV', 42)).toMatch(/-00042$/);
    });
  });

  describe('addMonths', () => {
    it('добавляет месяцы к дате', () => {
      const start = new Date('2026-01-15');
      const end = addMonths(start, 24);
      expect(end.getFullYear()).toBe(2028);
      expect(end.getMonth()).toBe(0); // январь
    });

    it('корректно обрабатывает конец месяца', () => {
      const start = new Date('2026-12-31');
      const end = addMonths(start, 2);
      // JS Date переносит 31 февраля → 3 марта
      expect(end.getFullYear()).toBe(2027);
      expect(end.getMonth()).toBe(2); // март (перенос с 31 февраля)
    });
  });
});
