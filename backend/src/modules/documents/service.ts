import path from 'path';
import fs from 'fs';
import prisma from '../../config/prisma.js';
import { generateDocNumber } from '../../utils/helpers.js';
import { nextSequence, yearScope } from '../../utils/counters.js';
import { statusIndex } from '../../services/orderTransitions.js';
import { automationService } from '../automations/service.js';
import { generateDocumentPdf, isPdfSupported, type DocumentData } from '../../services/pdfService.js';
import { fileService } from '../../services/fileService.js';

// __dirname доступен нативно (CommonJS-сборка)
// Локальное хранилище PDF, когда S3 не настроен (dev/превью)
const LOCAL_DOCS_DIR = path.resolve(__dirname, '../../../storage/documents');

function localPdfPath(documentId: string): string {
  return path.join(LOCAL_DOCS_DIR, `${documentId}.pdf`);
}

async function buildDocumentData(orderId: string, number: string, extra?: Partial<DocumentData>): Promise<DocumentData> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { client: true, items: true },
  });
  if (!order) throw { status: 404, message: 'Заказ не найден' };
  return {
    number,
    createdAt: new Date(),
    order: {
      number: order.number,
      totalAmount: Number(order.totalAmount),
      paidAmount: Number(order.paidAmount),
      title: order.title,
    },
    client: {
      firstName: order.client.firstName,
      lastName: order.client.lastName,
      phone: order.client.phone,
      email: order.client.email,
      address: order.client.address,
    },
    items: order.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: Number(i.unitPrice) })),
    ...extra,
  };
}

/**
 * Генерирует PDF и сохраняет: S3 (если настроен) или локальная папка.
 * Возвращает fileUrl: ключ S3 `s3://<key>` либо `local` (скачивание через /download).
 */
async function renderAndStorePdf(documentId: string, type: string, data: DocumentData): Promise<string> {
  const pdf = await generateDocumentPdf(type, data);
  if (fileService.isConfigured()) {
    const key = await fileService.upload(pdf, 'application/pdf', 'documents');
    return `s3:${key}`;
  }
  fs.mkdirSync(LOCAL_DOCS_DIR, { recursive: true });
  fs.writeFileSync(localPdfPath(documentId), pdf);
  return 'local';
}

export const documentService = {
  async list(query: { page: number; pageSize: number; orderId?: string; type?: string; status?: string }) {
    const { page, pageSize, orderId, type, status } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (orderId) where.orderId = orderId;
    if (type) where.type = type;
    if (status) where.status = status;
    const [items, total] = await Promise.all([
      prisma.document.findMany({ where, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
      prisma.document.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string) {
    const d = await prisma.document.findUnique({ where: { id }, include: { order: true } });
    if (!d) throw { status: 404, message: 'Документ не найден' };
    return d;
  },

  async generate(data: { orderId: string; type: string }) {
    const order = await prisma.order.findUnique({
      where: { id: data.orderId },
      include: { client: true, items: true },
    });
    if (!order) throw { status: 404, message: 'Заказ не найден' };

    const prefixes: Record<string, string> = {
      CONTRACT: 'DOG',
      SPECIFICATION: 'SPC',
      ACT: 'ACT',
      INVOICE: 'INV',
      WARRANTY_CERTIFICATE: 'WRN',
    };
    const prefix = prefixes[data.type] || 'DOC';

    // Нумерация — атомарный счётчик по типу и году (уникальность — в БД).
    const document = await prisma.$transaction(async (tx) => {
      const seq = await nextSequence(tx, yearScope(prefix));
      const number = generateDocNumber(prefix, seq);
      return tx.document.create({
        data: {
          orderId: data.orderId,
          type: data.type as any,
          number,
          status: 'DRAFT',
          fileUrl: null,
        },
      });
    });

    // Генерация PDF из шаблона. Сбой генерации не отменяет запись:
    // PDF можно перегенерировать через regeneratePdf().
    if (isPdfSupported(data.type)) {
      try {
        const docData = await buildDocumentData(data.orderId, document.number);
        const fileUrl = await renderAndStorePdf(document.id, data.type, docData);
        return prisma.document.update({ where: { id: document.id }, data: { fileUrl } });
      } catch (error) {
        console.error(`PDF generation failed for ${document.number}:`, (error as Error).message ?? error);
      }
    }
    return document;
  },

  /** Перегенерировать PDF существующего документа (например, после смены позиций заказа) */
  async regeneratePdf(id: string) {
    const d = await prisma.document.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Документ не найден' };
    if (d.status === 'SIGNED') {
      throw { status: 422, message: 'Подписанный документ нельзя перегенерировать' };
    }
    if (!isPdfSupported(d.type)) throw { status: 400, message: `PDF для типа ${d.type} не поддерживается` };
    const docData = await buildDocumentData(d.orderId, d.number);
    const fileUrl = await renderAndStorePdf(d.id, d.type, docData);
    return prisma.document.update({ where: { id }, data: { fileUrl } });
  },

  /**
   * Подготовка скачивания PDF. Возвращает либо redirect-URL (S3),
   * либо локальный путь для стриминга.
   */
  async getPdfLocation(id: string): Promise<{ document: { number: string }; redirectUrl?: string; localPath?: string }> {
    const d = await prisma.document.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Документ не найден' };
    if (!d.fileUrl) throw { status: 404, message: 'PDF ещё не сгенерирован. Используйте перегенерацию.' };

    if (d.fileUrl.startsWith('s3:')) {
      const url = await fileService.getDownloadUrl(d.fileUrl.slice(3));
      return { document: { number: d.number }, redirectUrl: url };
    }
    const localPath = localPdfPath(d.id);
    if (!fs.existsSync(localPath)) {
      throw { status: 404, message: 'PDF-файл не найден в хранилище. Перегенерируйте документ.' };
    }
    return { document: { number: d.number }, localPath };
  },

  async updateStatus(id: string, status: string, signedAt?: string) {
    const d = await prisma.document.findUnique({ where: { id } });
    if (!d) throw { status: 404, message: 'Документ не найден' };

    const contractSigned = status === 'SIGNED' && d.type === 'CONTRACT' && d.status !== 'SIGNED';

    const updated = await prisma.$transaction(async (tx) => {
      // Подписание договора продвигает заказ до CONTRACT только вперёд (без отката)
      if (contractSigned) {
        const order = await tx.order.findUnique({ where: { id: d.orderId } });
        if (order && statusIndex(order.status) < statusIndex('CONTRACT')) {
          await tx.order.update({ where: { id: d.orderId }, data: { status: 'CONTRACT' } });
        }
      }
      return tx.document.update({
        where: { id },
        data: {
          status: status as any,
          signedAt: signedAt ? new Date(signedAt) : (status === 'SIGNED' ? new Date() : null),
        },
      });
    });

    // Бизнес-операция сама порождает событие автоматизации
    if (contractSigned) {
      await automationService.triggerEvent('CONTRACT_SIGNED', d.orderId).catch(() => {
        /* сбой автоматизации не должен ломать подписание */
      });
    }

    return updated;
  },
};
