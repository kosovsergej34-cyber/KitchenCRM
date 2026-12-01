import PDFDocument from 'pdfkit';
import path from 'path';
import fs from 'fs';

/**
 * Генерация PDF-документов из данных заказа.
 * Шрифты DejaVu (кириллица) лежат в backend/assets/fonts.
 * Реквизиты компании настраиваются через env (COMPANY_*).
 */

// __dirname доступен нативно (CommonJS-сборка)
const FONTS_DIR = path.resolve(__dirname, '../../assets/fonts');

export const COMPANY = {
  name: process.env.COMPANY_NAME || 'ООО «Кухни на заказ»',
  inn: process.env.COMPANY_INN || '0000000000',
  ogrn: process.env.COMPANY_OGRN || '0000000000000',
  address: process.env.COMPANY_ADDRESS || 'г. Москва, ул. Примерная, д. 1',
  phone: process.env.COMPANY_PHONE || '+7 (495) 000-00-00',
  email: process.env.COMPANY_EMAIL || 'info@kitchen-crm.local',
  bankName: process.env.COMPANY_BANK || 'АО «Банк»',
  bankBik: process.env.COMPANY_BIK || '000000000',
  bankAccount: process.env.COMPANY_ACCOUNT || '40700000000000000000',
  bankCorr: process.env.COMPANY_CORR || '30100000000000000000',
  director: process.env.COMPANY_DIRECTOR || '_________________',
};

export interface DocOrderItem {
  name: string;
  quantity: number;
  unitPrice: number | string;
}

export interface DocumentData {
  number: string;
  createdAt: Date;
  order: {
    number: string;
    totalAmount: number | string;
    paidAmount: number | string;
    title?: string | null;
  };
  client: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string | null;
    address?: string | null;
  };
  items: DocOrderItem[];
  /** Для счёта */
  invoiceAmount?: number | string;
  dueDate?: Date | null;
  /** Для гарантии */
  warrantyMonths?: number;
}

const rub = (v: number | string) =>
  new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v)) + ' ₽';

const dateRu = (d: Date) => d.toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' });

function createDoc(): PDFKit.PDFDocument {
  const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true });
  doc.registerFont('body', path.join(FONTS_DIR, 'DejaVuSans.ttf'));
  doc.registerFont('bold', path.join(FONTS_DIR, 'DejaVuSans-Bold.ttf'));
  doc.font('body').fontSize(10);
  return doc;
}

function collect(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

function header(doc: PDFKit.PDFDocument, title: string, number: string, date: Date) {
  doc.font('bold').fontSize(9).text(COMPANY.name, { align: 'right' });
  doc.font('body').fontSize(8)
    .text(`ИНН ${COMPANY.inn} · ОГРН ${COMPANY.ogrn}`, { align: 'right' })
    .text(COMPANY.address, { align: 'right' })
    .text(`${COMPANY.phone} · ${COMPANY.email}`, { align: 'right' });
  doc.moveDown(1.5);
  doc.font('bold').fontSize(14).text(title, { align: 'center' });
  doc.font('body').fontSize(10).text(`№ ${number} от ${dateRu(date)}`, { align: 'center' });
  doc.moveDown(1.5);
}

function clientBlock(doc: PDFKit.PDFDocument, data: DocumentData) {
  const c = data.client;
  doc.font('bold').fontSize(10).text('Заказчик: ', { continued: true })
    .font('body').text(`${c.lastName} ${c.firstName}, тел. ${c.phone}${c.email ? ', ' + c.email : ''}`);
  if (c.address) doc.text(`Адрес: ${c.address}`);
  doc.moveDown(0.8);
}

function itemsTable(doc: PDFKit.PDFDocument, items: DocOrderItem[], total: number | string) {
  const x = doc.page.margins.left;
  const widths = [24, 255, 50, 90, 90]; // №, наименование, кол-во, цена, сумма
  const headers = ['№', 'Наименование', 'Кол-во', 'Цена', 'Сумма'];
  const rowH = 20;

  const drawRow = (cells: string[], bold = false, y?: number) => {
    const yy = y ?? doc.y;
    let xx = x;
    doc.font(bold ? 'bold' : 'body').fontSize(9);
    cells.forEach((cell, i) => {
      doc.rect(xx, yy, widths[i], rowH).stroke();
      doc.text(cell, xx + 4, yy + 5, {
        width: widths[i] - 8,
        align: i >= 2 ? 'right' : i === 0 ? 'center' : 'left',
        lineBreak: false,
        ellipsis: true,
      });
      xx += widths[i];
    });
    doc.y = yy + rowH;
    doc.x = x;
  };

  drawRow(headers, true);
  const list = items.length
    ? items
    : [{ name: 'Кухонный гарнитур по индивидуальному проекту', quantity: 1, unitPrice: total }];
  list.forEach((it, idx) => {
    if (doc.y + rowH > doc.page.height - doc.page.margins.bottom - 40) doc.addPage();
    drawRow([
      String(idx + 1),
      it.name,
      String(it.quantity),
      rub(it.unitPrice),
      rub(Number(it.unitPrice) * it.quantity),
    ]);
  });
  doc.moveDown(0.5);
  doc.font('bold').fontSize(10).text(`Итого: ${rub(total)}`, { align: 'right' });
  doc.moveDown(1);
}

function signatures(doc: PDFKit.PDFDocument, leftTitle = 'Исполнитель', rightTitle = 'Заказчик') {
  doc.moveDown(2);
  const x = doc.page.margins.left;
  const colW = (doc.page.width - x * 2) / 2 - 10;
  const y = doc.y;
  doc.font('bold').fontSize(10).text(leftTitle, x, y, { width: colW });
  doc.font('body').fontSize(9)
    .text(COMPANY.name, x, doc.y, { width: colW })
    .text(`\n_________________ / ${COMPANY.director} /`, x, doc.y, { width: colW });
  doc.font('bold').fontSize(10).text(rightTitle, x + colW + 20, y, { width: colW });
  doc.font('body').fontSize(9).text('\n\n_________________ /_________________/', x + colW + 20, doc.y - 24, { width: colW });
  doc.x = x;
}

// ───────────────────────── Шаблоны ─────────────────────────

function contract(doc: PDFKit.PDFDocument, d: DocumentData) {
  header(doc, 'ДОГОВОР на изготовление мебели', d.number, d.createdAt);
  clientBlock(doc, d);
  const total = rub(d.order.totalAmount);
  doc.font('body').fontSize(10);
  const paragraphs = [
    `1. ПРЕДМЕТ ДОГОВОРА. ${COMPANY.name} (далее — Исполнитель) обязуется изготовить и передать Заказчику мебель по индивидуальному проекту (заказ № ${d.order.number}${d.order.title ? ', ' + d.order.title : ''}), а Заказчик — принять и оплатить её на условиях настоящего договора.`,
    `2. СТОИМОСТЬ И ПОРЯДОК ОПЛАТЫ. Общая стоимость работ составляет ${total}. Предоплата — не менее 50% при подписании договора; остаток — до передачи изделия. Оплата производится наличными, картой или переводом на расчётный счёт Исполнителя.`,
    '3. СРОКИ. Срок изготовления — до 45 рабочих дней с момента поступления предоплаты и утверждения проекта. Срок может быть изменён по соглашению сторон.',
    '4. ГАРАНТИЯ. Гарантийный срок на изделие — 24 месяца с даты подписания акта приёмки. Гарантия не распространяется на повреждения, возникшие вследствие неправильной эксплуатации.',
    '5. ОТВЕТСТВЕННОСТЬ СТОРОН. За нарушение сроков любая из сторон вправе требовать неустойку в размере 0,1% от суммы договора за каждый день просрочки, но не более 10% от стоимости договора.',
    '6. ПРОЧИЕ УСЛОВИЯ. Договор вступает в силу с момента подписания и действует до полного исполнения обязательств. Споры разрешаются переговорами, при недостижении согласия — в суде по месту нахождения Исполнителя.',
  ];
  paragraphs.forEach((p) => { doc.text(p, { align: 'justify' }); doc.moveDown(0.6); });
  doc.moveDown(0.5);
  doc.font('bold').text('Спецификация заказа:');
  doc.moveDown(0.3);
  itemsTable(doc, d.items, d.order.totalAmount);
  doc.font('body').fontSize(9)
    .text(`Банковские реквизиты Исполнителя: ${COMPANY.bankName}, БИК ${COMPANY.bankBik}, р/с ${COMPANY.bankAccount}, к/с ${COMPANY.bankCorr}`);
  signatures(doc);
}

function specification(doc: PDFKit.PDFDocument, d: DocumentData) {
  header(doc, 'СПЕЦИФИКАЦИЯ к заказу', d.number, d.createdAt);
  clientBlock(doc, d);
  doc.font('body').text(`Заказ № ${d.order.number}${d.order.title ? ' — ' + d.order.title : ''}`);
  doc.moveDown(0.8);
  itemsTable(doc, d.items, d.order.totalAmount);
  doc.font('body').fontSize(9).text('Спецификация является неотъемлемой частью договора. Изменения оформляются дополнительным соглашением.');
  signatures(doc);
}

function act(doc: PDFKit.PDFDocument, d: DocumentData) {
  header(doc, 'АКТ приёмки-передачи выполненных работ', d.number, d.createdAt);
  clientBlock(doc, d);
  doc.font('body')
    .text(`Исполнитель передал, а Заказчик принял результат работ по заказу № ${d.order.number}: изготовление и установка мебели по индивидуальному проекту.`)
    .moveDown(0.5)
    .text(`Общая стоимость работ: ${rub(d.order.totalAmount)}. Оплачено: ${rub(d.order.paidAmount)}.`)
    .moveDown(0.5)
    .text('Работы выполнены в полном объёме, в установленные сроки. Заказчик претензий по объёму, качеству и срокам не имеет.', { align: 'justify' });
  doc.moveDown(0.8);
  itemsTable(doc, d.items, d.order.totalAmount);
  signatures(doc, 'Сдал (Исполнитель)', 'Принял (Заказчик)');
}

function invoice(doc: PDFKit.PDFDocument, d: DocumentData) {
  header(doc, 'СЧЁТ на оплату', d.number, d.createdAt);
  doc.font('bold').fontSize(10).text('Получатель платежа:');
  doc.font('body').fontSize(9)
    .text(`${COMPANY.name}, ИНН ${COMPANY.inn}`)
    .text(`${COMPANY.bankName}, БИК ${COMPANY.bankBik}`)
    .text(`р/с ${COMPANY.bankAccount}, к/с ${COMPANY.bankCorr}`);
  doc.moveDown(0.8);
  clientBlock(doc, d);
  const amount = d.invoiceAmount ?? d.order.totalAmount;
  doc.font('body').text(`Назначение платежа: оплата по заказу № ${d.order.number} (договор/счёт № ${d.number}).`);
  if (d.dueDate) doc.text(`Срок оплаты: ${dateRu(d.dueDate)}.`);
  doc.moveDown(0.8);
  itemsTable(doc, [{ name: `Оплата по заказу № ${d.order.number}`, quantity: 1, unitPrice: amount }], amount);
  doc.font('bold').fontSize(11).text(`К оплате: ${rub(amount)}`, { align: 'right' });
  doc.moveDown(1.5);
  doc.font('body').fontSize(9).text(`Счёт действителен в течение 5 банковских дней. ${COMPANY.director}`);
}

function warrantyCert(doc: PDFKit.PDFDocument, d: DocumentData) {
  header(doc, 'ГАРАНТИЙНЫЙ ТАЛОН', d.number, d.createdAt);
  clientBlock(doc, d);
  const months = d.warrantyMonths ?? 24;
  doc.font('body')
    .text(`Изделие: мебель по индивидуальному проекту, заказ № ${d.order.number}${d.order.title ? ' — ' + d.order.title : ''}.`)
    .moveDown(0.5)
    .text(`Гарантийный срок: ${months} месяцев с даты подписания акта приёмки-передачи.`)
    .moveDown(0.5)
    .text('Гарантия включает бесплатное устранение производственных дефектов: фурнитуры, фасадов, корпусов, механизмов. Гарантия не распространяется на механические повреждения, следы воздействия влаги сверх допустимых норм и дефекты, возникшие при самостоятельной разборке изделия.', { align: 'justify' })
    .moveDown(0.5)
    .text(`Для обращения по гарантии: ${COMPANY.phone}, ${COMPANY.email}. При обращении укажите номер заказа.`);
  signatures(doc);
}

const TEMPLATES: Record<string, (doc: PDFKit.PDFDocument, d: DocumentData) => void> = {
  CONTRACT: contract,
  SPECIFICATION: specification,
  ACT: act,
  INVOICE: invoice,
  WARRANTY_CERTIFICATE: warrantyCert,
};

export function isPdfSupported(type: string): boolean {
  return type in TEMPLATES;
}

export async function generateDocumentPdf(type: string, data: DocumentData): Promise<Buffer> {
  const template = TEMPLATES[type];
  if (!template) throw { status: 400, message: `PDF-шаблон для типа ${type} не реализован` };
  if (!fs.existsSync(path.join(FONTS_DIR, 'DejaVuSans.ttf'))) {
    throw { status: 500, message: 'Шрифты для PDF не найдены (backend/assets/fonts)' };
  }
  const doc = createDoc();
  template(doc, data);
  return collect(doc);
}
