import config from '../config/env.js';
import { logger } from '../config/logger.js';
import { sendSms } from './smsService.js';

/**
 * Канальные адаптеры исходящих сообщений клиентам.
 *
 * Принцип честности: accepted=true ТОЛЬКО если провайдер подтвердил
 * приём сообщения. Ненастроенный канал возвращает accepted=false
 * с понятной ошибкой — статус в MessageLog станет FAILED, а не
 * фиктивным SENT.
 *
 * Конфигурация (env):
 *   TELEGRAM_BOT_TOKEN       — бот для канала TELEGRAM (recipient = chat_id)
 *   SMTP_HOST/PORT/USER/PASS, SMTP_FROM — канал EMAIL
 *   SMS_PROVIDER (+ SMSC_*)  — канал PHONE (SMS), см. smsService
 */
export interface DispatchResult {
  accepted: boolean;
  externalId?: string;
  error?: string;
}

async function sendTelegram(chatId: string, text: string): Promise<DispatchResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { accepted: false, error: 'TELEGRAM_BOT_TOKEN не настроен' };
  if (!/^-?\d+$/.test(chatId.trim())) {
    return { accepted: false, error: `recipient для TELEGRAM должен быть chat_id (число), получено: "${chatId}"` };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId.trim(), text }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json()) as { ok: boolean; result?: { message_id: number }; description?: string };
    if (!body.ok) return { accepted: false, error: body.description ?? 'Telegram API отклонил сообщение' };
    return { accepted: true, externalId: String(body.result?.message_id ?? '') };
  } catch (e) {
    return { accepted: false, error: (e as Error).message };
  }
}

/**
 * EMAIL через «голый» SMTP не реализуем в рамках модуля — используем
 * HTTP-API провайдера рассылок, если настроен (RESEND_API_KEY, resend.com),
 * как самый простой честный транспорт без новых зависимостей.
 */
async function sendEmail(to: string, subject: string, text: string): Promise<DispatchResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { accepted: false, error: 'EMAIL канал не настроен (RESEND_API_KEY, EMAIL_FROM)' };
  if (!to.includes('@')) return { accepted: false, error: `recipient для EMAIL должен быть адресом почты: "${to}"` };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json()) as { id?: string; message?: string };
    if (!res.ok || !body.id) return { accepted: false, error: body.message ?? `Email API ответил ${res.status}` };
    return { accepted: true, externalId: body.id };
  } catch (e) {
    return { accepted: false, error: (e as Error).message };
  }
}

/**
 * Отправка исходящего сообщения по каналу MessageLog.
 * Возвращает результат; вызывающий код сам обновляет deliveryStatus.
 */
export async function dispatchMessage(params: {
  channel: string;
  recipient: string;
  body: string;
  subject?: string;
}): Promise<DispatchResult> {
  const { channel, recipient, body } = params;
  switch (channel) {
    case 'TELEGRAM':
      return sendTelegram(recipient, body);
    case 'EMAIL':
      return sendEmail(recipient, params.subject ?? 'Kitchen CRM', body);
    case 'PHONE': {
      const r = await sendSms(recipient, body);
      return { accepted: r.accepted, externalId: r.providerId, error: r.error };
    }
    case 'WHATSAPP':
    case 'AVITO':
      // Честно: адаптер не реализован — нужен подтверждённый API-доступ
      return { accepted: false, error: `Канал ${channel} не подключён (нет настроенного провайдера)` };
    case 'WEBSITE':
    case 'MANUAL':
      // Журнальные каналы: фактическая отправка вне системы
      return { accepted: true, externalId: 'log-only' };
    default:
      return { accepted: false, error: `Неизвестный канал: ${channel}` };
  }
}

export function isDispatchableChannel(channel: string): boolean {
  return ['TELEGRAM', 'EMAIL', 'PHONE'].includes(channel);
}

if (config.isDev) {
  logger.info('messagingService: каналы TELEGRAM/EMAIL/PHONE активируются переменными окружения');
}
