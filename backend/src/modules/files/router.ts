import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { fileService } from '../../services/fileService.js';
import prisma from '../../config/prisma.js';
import type { UserPayload } from '../../middleware/types.js';

const router = Router();

router.use(authMiddleware);

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
const ALLOWED_FOLDERS = new Set(['documents', 'designs', 'measurements', 'photos']);

/**
 * Проверка владения файлом: знание S3-ключа не даёт доступа.
 * Файл должен быть зарегистрирован в file_objects; роли с ограниченным
 * доступом должны быть связаны с заказом файла.
 */
async function assertFileAccess(key: string, actor: UserPayload): Promise<void> {
  const file = await prisma.fileObject.findUnique({ where: { key } });
  if (!file) {
    throw { status: 404, message: 'Файл не найден' };
  }

  // Полный доступ к файлам — OWNER/MANAGER/DESIGNER/ACCOUNTANT
  if (['OWNER', 'MANAGER', 'DESIGNER', 'ACCOUNTANT'].includes(actor.role)) return;

  if (!file.orderId) {
    throw { status: 403, message: 'Нет доступа к файлу' };
  }

  // Остальные роли — только файлы заказов, с которыми они связаны
  if (actor.role === 'MEASURER') {
    const m = await prisma.measurement.findFirst({ where: { orderId: file.orderId, measurerId: actor.userId } });
    if (m) return;
  }
  if (actor.role === 'INSTALLER') {
    const inst = await prisma.installation.findFirst({ where: { orderId: file.orderId, teamLeadId: actor.userId } });
    if (inst) return;
  }
  if (actor.role === 'PRODUCTION') {
    const partner = await prisma.productionPartner.findFirst({ where: { userId: actor.userId } });
    if (partner) {
      const job = await prisma.productionJob.findFirst({ where: { orderId: file.orderId, partnerId: partner.id } });
      if (job) return;
    }
  }

  throw { status: 403, message: 'Нет доступа к файлу' };
}

const uploadSchema = z.object({
  base64: z.string().min(1),
  contentType: z.string().min(1),
  folder: z.string().optional(),
  orderId: z.string().uuid().optional(),
});

// POST /api/v1/files/upload — загрузка файла (base64 в JSON)
router.post(
  '/upload',
  requireRole('OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'INSTALLER'),
  asyncHandler(async (req, res) => {
    if (!fileService.isConfigured()) {
      throw { status: 503, message: 'Файловое хранилище не настроено (S3)' };
    }

    const parsed = uploadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw { status: 400, message: 'Требуются поля base64 и contentType' };
    }
    const { base64, contentType, folder, orderId } = parsed.data;

    const safeFolder = folder || 'documents';
    if (!ALLOWED_FOLDERS.has(safeFolder)) {
      throw { status: 400, message: `Недопустимая папка. Разрешены: ${[...ALLOWED_FOLDERS].join(', ')}` };
    }

    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length === 0) throw { status: 400, message: 'Пустой файл' };
    if (buffer.length > MAX_FILE_SIZE) {
      throw { status: 413, message: 'Файл больше 25 МБ' };
    }

    if (orderId) {
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) throw { status: 404, message: 'Заказ не найден' };
    }

    const key = await fileService.upload(buffer, contentType, safeFolder);

    // Регистрируем метаданные: без записи файл недоступен для скачивания
    await prisma.fileObject.create({
      data: {
        key,
        orderId: orderId || null,
        uploadedById: req.user!.userId,
        contentType,
        size: buffer.length,
      },
    });

    sendSuccess(res, { key, size: buffer.length }, 201);
  })
);

// GET /api/v1/files/:key — подписанная URL для скачивания (с проверкой владения)
router.get(
  '/:key',
  asyncHandler(async (req, res) => {
    if (!fileService.isConfigured()) {
      throw { status: 503, message: 'Файловое хранилище не настроено' };
    }

    const key = decodeURIComponent(req.params.key);
    await assertFileAccess(key, req.user!);

    const url = await fileService.getDownloadUrl(key);
    sendSuccess(res, { url, expiresIn: 900 });
  })
);

// DELETE /api/v1/files/:key — удалить файл
router.delete(
  '/:key',
  requireRole('OWNER', 'MANAGER'),
  asyncHandler(async (req, res) => {
    if (!fileService.isConfigured()) {
      throw { status: 503, message: 'Файловое хранилище не настроено' };
    }

    const key = decodeURIComponent(req.params.key);
    const file = await prisma.fileObject.findUnique({ where: { key } });
    if (!file) throw { status: 404, message: 'Файл не найден' };

    await fileService.delete(key);
    await prisma.fileObject.delete({ where: { key } });
    sendSuccess(res, { deleted: true });
  })
);

export default router;
