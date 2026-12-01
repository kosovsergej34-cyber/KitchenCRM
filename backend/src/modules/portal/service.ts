import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import prisma from '../../config/prisma.js';
import config from '../../config/env.js';
import { normalizePhone } from '../../utils/helpers.js';

// В production: код генерируется случайно и хранится в БД с TTL 5 минут.
// В dev: код 123456 для удобства (только если NODE_ENV !== production).
const CODE_TTL_MINUTES = 5;

function generateCode(): string {
  if (!config.isProd) return '123456'; // только для разработки
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Простое in-memory хранилище кодов (в production — Redis)
const codeStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();

// Очистка устаревших кодов
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of codeStore.entries()) {
    if (now > entry.expiresAt) codeStore.delete(key);
  }
}, 60 * 1000).unref();

export const portalService = {
  async requestCode(phone: string) {
    const normalized = normalizePhone(phone);
    const client = await prisma.client.findFirst({
      where: { phone: normalized, status: { not: 'ARCHIVED' } },
    });
    if (!client) {
      throw { status: 404, message: 'Клиент с таким телефоном не найден' };
    }

    // Генерируем код и сохраняем
    const code = generateCode();
    const expiresAt = Date.now() + CODE_TTL_MINUTES * 60 * 1000;
    codeStore.set(normalized, { code, expiresAt, attempts: 0 });

    // В production: отправка SMS через провайдера
    // В dev: возвращаем код в ответе (только для разработки)
    return {
      sent: true,
      demoCode: config.isDev ? code : undefined,
      expiresIn: CODE_TTL_MINUTES * 60,
    };
  },

  async verifyCode(phone: string, code: string) {
    const normalized = normalizePhone(phone);
    const entry = codeStore.get(normalized);

    if (!entry) {
      throw { status: 401, message: 'Код не запрашивался или истёк' };
    }
    if (Date.now() > entry.expiresAt) {
      codeStore.delete(normalized);
      throw { status: 401, message: 'Срок действия кода истёк' };
    }

    // Защита от перебора — максимум 3 попытки
    entry.attempts++;
    if (entry.attempts > 3) {
      codeStore.delete(normalized);
      throw { status: 429, message: 'Слишком много попыток. Запросите новый код.' };
    }

    if (entry.code !== code) {
      throw { status: 401, message: 'Неверный код' };
    }

    // Код верный — удаляем, выдаём токен
    codeStore.delete(normalized);

    const client = await prisma.client.findFirst({ where: { phone: normalized } });
    if (!client) {
      throw { status: 404, message: 'Клиент не найден' };
    }

    const token = jwt.sign(
      { clientId: client.id, role: 'CLIENT' },
      config.jwt.secret,
      { expiresIn: '7d' as any }
    );

    return {
      token,
      client: { id: client.id, firstName: client.firstName, lastName: client.lastName },
    };
  },

  async listOrders(clientId: string) {
    return prisma.order.findMany({
      where: { clientId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, number: true, status: true,
        totalAmount: true, paidAmount: true,
        createdAt: true, updatedAt: true,
      },
    });
  },

  async getOrder(clientId: string, orderId: string) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, clientId },
      include: { items: true },
    });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return order;
  },

  async getDesigns(clientId: string, orderId: string) {
    const order = await prisma.order.findFirst({ where: { id: orderId, clientId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.designProject.findMany({
      where: { orderId },
      orderBy: { version: 'desc' },
    });
  },

  async reviewDesign(clientId: string, designId: string, action: string) {
    const design = await prisma.designProject.findUnique({
      where: { id: designId },
      include: { order: true },
    });
    if (!design) throw { status: 404, message: 'Проект не найден' };
    if (design.order.clientId !== clientId) throw { status: 403, message: 'Нет доступа' };
    if (design.status !== 'REVIEW') throw { status: 400, message: 'Проект не на согласовании' };
    const updated = await prisma.designProject.update({
      where: { id: designId },
      data: { status: action as any },
    });
    if (action === 'APPROVED') {
      await prisma.order.update({ where: { id: design.orderId }, data: { status: 'DESIGN_REVIEW' } });
    }
    return updated;
  },

  async getDocuments(clientId: string, orderId: string) {
    const order = await prisma.order.findFirst({ where: { id: orderId, clientId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.document.findMany({
      where: { orderId, status: { in: ['SENT', 'SIGNED'] } },
      orderBy: { createdAt: 'desc' },
    });
  },

  async getPayments(clientId: string, orderId: string) {
    const order = await prisma.order.findFirst({ where: { id: orderId, clientId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    const [payments, orderData] = await Promise.all([
      prisma.payment.findMany({ where: { orderId }, orderBy: { createdAt: 'desc' } }),
      prisma.order.findUnique({ where: { id: orderId }, select: { totalAmount: true, paidAmount: true } }),
    ]);
    return {
      payments,
      totalAmount: orderData?.totalAmount || 0,
      paidAmount: orderData?.paidAmount || 0,
      remaining: Number(orderData?.totalAmount || 0) - Number(orderData?.paidAmount || 0),
    };
  },
};
