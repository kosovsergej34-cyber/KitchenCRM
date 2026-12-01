import config from '../config/env.js';
import { logger } from '../config/logger.js';

/**
 * SMS-провайдер. Контракт: accepted=true ТОЛЬКО если провайдер
 * подтвердил принятие сообщения в очередь отправки.
 *
 * Поддерживается SMS_PROVIDER=smsc (smsc.ru) через env:
 *   SMS_PROVIDER=smsc
 *   SMSC_LOGIN=...
 *   SMSC_PASSWORD=...
 * Без настроенного провайдера в production отправка честно
 * возвращает accepted=false (портал сообщит 503), а не молча "sent:true".
 */
export interface SmsResult {
  accepted: boolean;
  providerId?: string;
  error?: string;
}

async function sendViaSmsc(phone: string, text: string): Promise<SmsResult> {
  const login = process.env.SMSC_LOGIN;
  const password = process.env.SMSC_PASSWORD;
  if (!login || !password) {
    return { accepted: false, error: 'SMSC credentials are not configured' };
  }

  const params = new URLSearchParams({
    login,
    psw: password,
    phones: phone,
    mes: text,
    fmt: '3', // JSON
    charset: 'utf-8',
  });

  try {
    const res = await fetch('https://smsc.ru/sys/send.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json()) as { id?: number; error?: string; error_code?: number };
    if (body.error || !body.id) {
      logger.error(`SMSC error: ${body.error ?? 'unknown'} (code ${body.error_code ?? '-'})`);
      return { accepted: false, error: body.error ?? 'SMSC rejected the message' };
    }
    return { accepted: true, providerId: String(body.id) };
  } catch (error) {
    logger.error(`SMSC request failed: ${(error as Error).message}`);
    return { accepted: false, error: (error as Error).message };
  }
}

export async function sendSms(phone: string, text: string): Promise<SmsResult> {
  const provider = process.env.SMS_PROVIDER ?? '';

  switch (provider.toLowerCase()) {
    case 'smsc':
      return sendViaSmsc(phone, text);
    case 'log':
      // Явный режим для стейджинга: сообщение только в лог
      logger.info(`[SMS:log] -> ${phone}: ${text}`);
      return { accepted: true, providerId: 'log' };
    default:
      if (!config.isProd) {
        logger.info(`[SMS:dev] -> ${phone}: ${text}`);
        return { accepted: true, providerId: 'dev' };
      }
      return { accepted: false, error: 'SMS_PROVIDER is not configured' };
  }
}
