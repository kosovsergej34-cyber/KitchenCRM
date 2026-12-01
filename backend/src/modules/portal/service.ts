import jwt from 'jsonwebtoken';
import prisma from '../../config/prisma.js';
import config from '../../config/env.js';
import { normalizePhone } from '../../utils/helpers.js';

const CODE_TTL_MINUTES = 5;
const MAX_ATTEMPTS = 3;

function generateCode(): string {
  if (!config.isProd) return '123456';
  return String(Math.floor(100000 + Math.random() * 900000));
}

export const portalService = {
  async requestCode(phone: string) {
    const normalized = normalizePhone(phone);
    const client = await prisma.client.findFirst({
      where: { phone: normalized, status: { not: 'ARCHIVED' } },
    });
    if (!client) {
      throw { status: 404, message: 'Клиент с таким телефоном не найден' };
    }

    // Инвалидируем старые коды
    await prisma.otpCode.updateMany({
      where: { phone: normalized, used: false },
      data: { used: true },
    });

    // Создаём новый код в БД
    const code = generateCode();
    const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);
    await prisma.otpCode.create({
      data: { phone: normalized, code, expiresAt },
    });

    // В production: отправка SMS через провайдера
    // В dev: возвращаем код в ответе
    return {
      sent: true,
      demoCode: config.isDev ? code : undefined,
      expiresIn: CODE_TTL_MINUTES * 60,
    };
  },

  async verifyCode(phone: string, code: string) {
    const normalized = normalizePhone(phone);

    // Ищем активный код
    const otp = await prisma.otpCode.findFirst({
      where: { phone: normalized, used: false },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp) {
      throw { status: 401, message: 'Код не запрашивался или истёк' };
    }
    if (otp.expiresAt < new Date()) {
      await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
      throw { status: 401, message: 'Срок действия кода истёк' };
    }

    // Защита от перебора
    await prisma.otpCode.update({
      where: { id: otp.id },
      data: { attempts: otp.attempts + 1 },
    });

    if (otp.attempts + 1 > MAX_ATTEMPTS) {
      await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
      throw { status: 429, message: 'Слишком много попыток. Запросите новый код.' };
    }

    if (otp.code !== code) {
      throw { status: 401, message: 'Неверный код' };
    }

    // Код верный — помечаем использованным
    await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });

    const client = await prisma.client.findFirst({ where: { phone: normalized } });
    if (!client) throw { status: 404, message: 'Клиент не найден' };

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
      select: { id: true, number: true, status: true, totalAmount: true, paidAmount: true, createdAt: true, updatedAt: true },
    });
  },

  async getOrder(clientId: string, orderId: string) {
    const order = await prisma.order.findFirst({ where: { id: orderId, clientId }, include: { items: true } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return order;
  },

  async getDesigns(clientId: string, orderId: string) {
    const order = await prisma.order.findFirst({ where: { id: orderId, clientId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.designProject.findMany({ where: { orderId }, orderBy: { version: 'desc' } });
  },

  async reviewDesign(clientId: string, designId: string, action: string) {
    const design = await prisma.designProject.findUnique({ where: { id: designId }, include: { order: true } });
    if (!design) throw { status: 404, message: 'Проект не найден' };
    if (design.order.clientId !== clientId) throw { status: 403, message: 'Нет доступа' };
    if (design.status !== 'REVIEW') throw { status: 400, message: 'Проект не на согласовании' };
    const updated = await prisma.designProject.update({ where: { id: designId }, data: { status: action as any } });
    if (action === 'APPROVED') {
      await prisma.order.update({ where: { id: design.orderId }, data: { status: 'DESIGN_REVIEW' } });
    }
    return updated;
  },

  async getDocuments(clientId: string, orderId: string) {
    const order = await prisma.order.findFirst({ where: { id: orderId, clientId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.document.findMany({ where: { orderId, status: { in: ['SENT', 'SIGNED'] } }, orderBy: { createdAt: 'desc' } });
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
