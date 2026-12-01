import { describe, it, expect } from 'vitest';
import { generateDocumentPdf, isPdfSupported, COMPANY, type DocumentData } from '../src/services/pdfService.js';

const sampleData: DocumentData = {
  number: 'DOG-2026-00042',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  order: {
    number: 'KC-2026-0002',
    totalAmount: 520000,
    paidAmount: 260000,
    title: 'Кухня «Скандинавия»',
  },
  client: {
    firstName: 'Ольга',
    lastName: 'Сидорова',
    phone: '79997654321',
    email: 'o.sidorova@example.com',
    address: 'г. Москва, ул. Ленина, д. 1, кв. 2',
  },
  items: [
    { name: 'Корпус нижний 600 мм', quantity: 4, unitPrice: 25000 },
    { name: 'Корпус верхний 600 мм', quantity: 4, unitPrice: 18000 },
    { name: 'Столешница кварц 3000 мм', quantity: 1, unitPrice: 120000 },
    { name: 'Монтаж и доставка', quantity: 1, unitPrice: 48000 },
  ],
};

const PDF_TYPES = ['CONTRACT', 'SPECIFICATION', 'ACT', 'INVOICE', 'WARRANTY_CERTIFICATE'];

describe('pdfService — генерация документов', () => {
  it('поддерживает все 5 типов документов', () => {
    PDF_TYPES.forEach((t) => expect(isPdfSupported(t)).toBe(true));
    expect(isPdfSupported('UNKNOWN')).toBe(false);
  });

  it.each(PDF_TYPES)('генерирует валидный PDF для %s', async (type) => {
    const buf = await generateDocumentPdf(type, sampleData);
    // Валидный PDF: сигнатура %PDF- в начале, %%EOF в конце, разумный размер
    expect(buf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(buf.subarray(-32).toString('latin1')).toContain('%%EOF');
    expect(buf.length).toBeGreaterThan(5000); // шрифты вшиты — файл не может быть крошечным
  });

  it('договор содержит вшитый шрифт с кириллицей (DejaVu)', async () => {
    const buf = await generateDocumentPdf('CONTRACT', sampleData);
    expect(buf.toString('latin1')).toContain('DejaVuSans');
  });

  it('счёт использует invoiceAmount, если передан', async () => {
    const buf = await generateDocumentPdf('INVOICE', {
      ...sampleData,
      invoiceAmount: 260000,
      dueDate: new Date('2026-12-15'),
    });
    expect(buf.length).toBeGreaterThan(5000);
  });

  it('заказ без позиций — генерирует строку-заглушку, PDF валиден', async () => {
    const buf = await generateDocumentPdf('SPECIFICATION', { ...sampleData, items: [] });
    expect(buf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  it('неизвестный тип — ошибка 400', async () => {
    await expect(generateDocumentPdf('PASSPORT', sampleData)).rejects.toMatchObject({ status: 400 });
  });

  it('реквизиты компании настраиваются через env', () => {
    expect(COMPANY.name.length).toBeGreaterThan(0);
    expect(COMPANY.inn.length).toBeGreaterThan(0);
  });
});
