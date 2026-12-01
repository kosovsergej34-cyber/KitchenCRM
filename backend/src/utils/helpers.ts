/** Генерация человекочитаемого номера заказа: KC-2026-0001 */
export function generateOrderNumber(sequence: number): string {
  const year = new Date().getFullYear();
  return `KC-${year}-${String(sequence).padStart(4, '0')}`;
}

/** Нормализация телефона: +7 (XXX) XXX-XX-XX → 7XXXXXXXXXX */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '').replace(/^8/, '7');
}

/** Форматирование суммы в рублях */
export function formatMoney(amount: number | string): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(num);
}

/** Генерация номера документа */
export function generateDocNumber(prefix: string, sequence: number): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(sequence).padStart(5, '0')}`;
}

/** Вычисление даты окончания гарантии */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}
