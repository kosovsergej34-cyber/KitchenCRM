import prisma from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { automationService } from '../modules/automations/service.js';

const CHECK_INTERVAL_MS = 60 * 1000; // проверка каждую минуту
const MAX_RETRIES = 3;

/**
 * Планировщик автоматизаций.
 * Проверяет PENDING-выполнения и делает retry.
 * Запускается при старте сервера и работает в фоне.
 */
export function startAutomationScheduler() {
  logger.info('⏰ Планировщик автоматизаций запущен (интервал: 60s)');

  const interval = setInterval(async () => {
    try {
      // Находим все PENDING-выполнения
      const pending = await prisma.automationExecution.findMany({
        where: { status: 'PENDING' },
        take: 10,
      });

      for (const exec of pending) {
        // Проверяем, не исчерпаны ли попытки
        if (exec.attempt >= MAX_RETRIES) {
          await prisma.automationExecution.update({
            where: { id: exec.id },
            data: { status: 'FAILED', error: 'Max retries exceeded' },
          });
          await prisma.automationRule.update({
            where: { id: exec.ruleId },
            data: { lastError: 'Max retries exceeded', status: 'ERROR' },
          });
          continue;
        }

        // Повторяем выполнение
        logger.debug(`Retry execution ${exec.id} (attempt ${exec.attempt + 1})`);
        try {
          await automationService.runExecution(exec.id);
        } catch (err: any) {
          logger.error(`Retry failed for ${exec.id}: ${err.message}`);
        }
      }

      // Находим AWAITING_CONFIRM и логируем (требуют ручного подтверждения)
      const awaiting = await prisma.automationExecution.count({
        where: { status: 'AWAITING_CONFIRM' },
      });
      if (awaiting > 0) {
        logger.info(`${awaiting} выполнений ожидают подтверждения`);
      }
    } catch (err: any) {
      logger.error('Ошибка планировщика:', err.message);
    }
  }, CHECK_INTERVAL_MS);

  // Не блокируем завершение процесса
  interval.unref();
}

/**
 * Очистка устаревших OTP-кодов (раз в час)
 */
export function startOtpCleanup() {
  const interval = setInterval(async () => {
    try {
      await prisma.otpCode.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      });
    } catch (err: any) {
      logger.error('OTP cleanup error:', err.message);
    }
  }, 60 * 60 * 1000);
  interval.unref();
}
