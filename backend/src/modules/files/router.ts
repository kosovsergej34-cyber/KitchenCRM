import { Router } from 'express';
import { authMiddleware, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { sendSuccess } from '../../utils/response.js';
import { fileService } from '../../services/fileService.js';

const router = Router();

router.use(authMiddleware);

// POST /api/v1/files/upload — загрузка файла (multipart)
router.post(
  '/upload',
  requireRole('OWNER', 'MANAGER', 'DESIGNER', 'MEASURER', 'INSTALLER'),
  asyncHandler(async (req, res) => {
    if (!fileService.isConfigured()) {
      throw { status: 503, message: 'Файловое хранилище не настроено (S3)' };
    }

    // Express не парсит multipart по умолчанию — ожидаем base64 в JSON
    const { base64, contentType, folder } = req.body;
    if (!base64 || !contentType) {
      throw { status: 400, message: 'Требуются поля base64 и contentType' };
    }

    const buffer = Buffer.from(base64, 'base64');
    const key = await fileService.upload(buffer, contentType, folder || 'documents');

    sendSuccess(res, { key, size: buffer.length }, 201);
  })
);

// GET /api/v1/files/:key — получить подписанную URL для скачивания
router.get(
  '/:key',
  asyncHandler(async (req, res) => {
    if (!fileService.isConfigured()) {
      throw { status: 503, message: 'Файловое хранилище не настроено' };
    }

    const key = decodeURIComponent(req.params.key);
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
    await fileService.delete(key);
    sendSuccess(res, { deleted: true });
  })
);

export default router;
