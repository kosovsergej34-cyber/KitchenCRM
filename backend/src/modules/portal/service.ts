import jwt, { type SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import prisma from '../../config/prisma.js';
import config from '../../config/env.js';
import { normalizePhone } from '../../utils/helpers.js';
import { PORTAL_AUDIENCE } from '../../middleware/auth.js';
import { transitionOrder } from '../../services/orderTransitions.js';
import { sendSms } from '../../services/smsService.js';

const CODE_TTL_MINUTES = 5;
const MAX_ATTEMPTS = 3;
// Анти-SMS-флуд по номеру: повторный код не чаще раза в минуту
// и не более 5 кодов в час на один телефон (независимо от IP).
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_CODES_PER_HOUR = 5;

function generateCode(): string {
  if (!config.isProd) return '123456';
  // Криптографический генератор вместо Math.random()
  return String(crypto.randomInt(100000, 1000000));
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

    // Cooldown и почасовой лимит по номеру телефона.
    // В dev отключён (demo-код 123456, SMS не отправляется).
    if (!config.isDev) {
    const lastCode = await prisma.otpCode.findFirst({
      where: { phone: normalized },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (lastCode && Date.now() - lastCode.createdAt.getTime() < RESEND_COOLDOWN_MS) {
      const wait = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - lastCode.createdAt.getTime())) / 1000);
      throw { status: 429, message: `Код уже отправлен. Повторный запрос через ${wait} сек.` };
    }
    const lastHourCount = await prisma.otpCode.count({
      where: { phone: normalized, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (lastHourCount >= MAX_CODES_PER_HOUR) {
      throw { status: 429, message: 'Превышен лимит SMS на этот номер. Попробуйте через час.' };
    }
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

    // Production: sent=true только если SMS-провайдер принял сообщение.
    // Dev: код возвращается в ответе для ручного тестирования.
    if (config.isProd) {
      const delivery = await sendSms(normalized, `Код входа Kitchen CRM: ${code}. Действует ${CODE_TTL_MINUTES} мин.`);
      if (!delivery.accepted) {
        // Код не доставлен — инвалидируем, чтобы не оставлять «мёртвый» активный OTP
        await prisma.otpCode.updateMany({ where: { phone: normalized, used: false }, data: { used: true } });
        throw { status: 503, message: 'Не удалось отправить SMS. Попробуйте позже.' };
      }
    }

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

    const codeMatches = crypto.timingSafeEqual(
      Buffer.from(otp.code.padEnd(16)),
      Buffer.from(String(code).slice(0, 16).padEnd(16))
    );

    if (codeMatches) {
      // Атомарное потребление: ровно один конкурентный запрос сможет
      // пометить код использованным (условный UPDATE used=false AND attempts<MAX).
      const consumed = await prisma.otpCode.updateMany({
        where: { id: otp.id, used: false, attempts: { lt: MAX_ATTEMPTS } },
        data: { used: true, attempts: { increment: 1 } },
      });
      if (consumed.count !== 1) {
        throw { status: 401, message: 'Код уже использован или истёк' };
      }
    } else {
      // Неверный код: атомарный инкремент попыток; при исчерпании — инвалидация
      const counted = await prisma.otpCode.updateMany({
        where: { id: otp.id, used: false, attempts: { lt: MAX_ATTEMPTS } },
        data: { attempts: { increment: 1 } },
      });
      if (counted.count !== 1) {
        throw { status: 429, message: 'Слишком много попыток. Запросите новый код.' };
      }
      const fresh = await prisma.otpCode.findUnique({ where: { id: otp.id } });
      if (fresh && fresh.attempts >= MAX_ATTEMPTS) {
        await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
        throw { status: 429, message: 'Слишком много попыток. Запросите новый код.' };
      }
      throw { status: 401, message: 'Неверный код' };
    }

    const client = await prisma.client.findFirst({ where: { phone: normalized } });
    if (!client) throw { status: 404, message: 'Клиент не найден' };

    const token = jwt.sign(
      { clientId: client.id, role: 'CLIENT' },
      config.jwt.secret,
      {
        expiresIn: '7d' as SignOptions['expiresIn'],
        algorithm: 'HS256',
        audience: PORTAL_AUDIENCE,
      }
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
    return prisma.$transaction(async (tx) => {
      const updated = await tx.designProject.update({ where: { id: designId }, data: { status: action as any } });
      if (action === 'APPROVED') {
        await transitionOrder(tx, design.orderId, 'DESIGN_REVIEW', { skipPreconditions: true, silentIfBehind: true });
      }
      return updated;
    });
  },

  async getDocuments(clientId: string, orderId: string) {
    const order = await prisma.order.findFirst({ where: { id: orderId, clientId } });
    if (!order) throw { status: 404, message: 'Заказ не найден' };
    return prisma.document.findMany({ where: { orderId, status: { in: ['SENT', 'SIGNED'] } }, orderBy: { createdAt: 'desc' } });
  },

  /** Скачивание PDF клиентом: только свой документ и только SENT/SIGNED */
  async getDocumentPdf(clientId: string, documentId: string) {
    const d = await prisma.document.findUnique({ where: { id: documentId }, include: { order: true } });
    if (!d || d.order.clientId !== clientId) throw { status: 404, message: 'Документ не найден' };
    if (!['SENT', 'SIGNED'].includes(d.status)) throw { status: 403, message: 'Документ ещё не отправлен' };
    const { documentService } = await import('../documents/service.js');
    return documentService.getPdfLocation(documentId);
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
