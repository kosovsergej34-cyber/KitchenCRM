import prisma from '../../config/prisma.js';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { fileService } from '../../services/fileService.js';

// Локальный архив исходников .b3d, когда S3 не настроен (dev/превью)
// __dirname доступен нативно (CommonJS-сборка)
const LOCAL_BAZIS_DIR = path.resolve(__dirname, '../../../storage/bazis');

const manifestSchema = z.object({
  projectName: z.string().min(1),
  parts: z.array(z.record(z.unknown())),
  materials: z.array(z.record(z.unknown())),
  hardware: z.array(z.record(z.unknown())).optional(),
});

const MAX_MANIFEST_BYTES = 5 * 1024 * 1024;   // 5 МБ JSON-манифест
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;    // 25 МБ исходный .b3d

export const bazisService = {
  async listProjects(query: { orderId?: string }) {
    const where: Record<string, unknown> = {};
    if (query.orderId) where.orderId = query.orderId;
    return prisma.bazisProject.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { order: { select: { id: true, number: true } }, _count: { select: { parts: true } } },
    });
  },

  async getProject(id: string) {
    const p = await prisma.bazisProject.findUnique({
      where: { id },
      include: { parts: true, order: true },
    });
    if (!p) throw { status: 404, message: 'Проект БАЗИС не найден' };
    return p;
  },

  /** Вычисление контрольной суммы манифеста */
  computeHash(manifest: unknown): string {
    return crypto.createHash('sha256').update(JSON.stringify(manifest)).digest('hex');
  },

  /**
   * Приём файлов от BAZIS Bridge: декодирование и валидация манифеста,
   * архивирование исходного .b3d (S3 или локально), затем обычный import().
   */
  async importFromFiles(
    data: { orderId: string; designId?: string; manifestBase64: string; sourceFileBase64?: string; sourceFileName?: string },
    uploadedById?: string
  ) {
    // 1. Манифест: base64 -> JSON -> валидация структуры
    const manifestBuf = Buffer.from(data.manifestBase64, 'base64');
    if (manifestBuf.length === 0 || manifestBuf.length > MAX_MANIFEST_BYTES) {
      throw { status: 400, message: `Манифест пуст или больше ${MAX_MANIFEST_BYTES / 1024 / 1024} МБ` };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(manifestBuf.toString('utf8'));
    } catch {
      throw { status: 400, message: 'Манифест не является корректным JSON' };
    }
    const manifest = manifestSchema.safeParse(parsed);
    if (!manifest.success) {
      throw { status: 400, message: 'Структура манифеста некорректна: требуются projectName, parts[], materials[]' };
    }

    // 2. Архивирование исходного .b3d (без парсинга — формат проприетарный)
    let sourceFileUrl: string | undefined;
    if (data.sourceFileBase64) {
      const srcBuf = Buffer.from(data.sourceFileBase64, 'base64');
      if (srcBuf.length > MAX_SOURCE_BYTES) {
        throw { status: 413, message: `Исходный файл больше ${MAX_SOURCE_BYTES / 1024 / 1024} МБ` };
      }
      if (fileService.isConfigured()) {
        const key = await fileService.upload(srcBuf, 'application/octet-stream', 'documents');
        await prisma.fileObject.create({
          data: {
            key,
            orderId: data.orderId,
            uploadedById: uploadedById || null,
            contentType: 'application/octet-stream',
            size: srcBuf.length,
          },
        });
        sourceFileUrl = `s3:${key}`;
      } else {
        fs.mkdirSync(LOCAL_BAZIS_DIR, { recursive: true });
        const safeName = (data.sourceFileName || 'project.b3d').replace(/[^\w.\-]/g, '_');
        const localName = `${Date.now()}_${safeName}`;
        fs.writeFileSync(path.join(LOCAL_BAZIS_DIR, localName), srcBuf);
        sourceFileUrl = `local:${localName}`;
      }
    }

    // 3. Стандартный импорт манифеста (дубль-контроль по hash внутри)
    return this.import({
      orderId: data.orderId,
      designId: data.designId,
      sourceFileUrl,
      manifest: manifest.data as any,
    });
  },

  /** Импорт манифеста БАЗИС — всё в одной транзакции */
  async import(data: {
    orderId: string;
    designId?: string;
    sourceFileUrl?: string;
    manifest: {
      projectName: string;
      parts: any[];
      materials: any[];
      hardware?: any[];
    };
  }) {
    const hash = this.computeHash(data.manifest);

    // Проверка дублей — тот же hash для того же заказа
    const existing = await prisma.bazisProject.findFirst({
      where: { orderId: data.orderId, manifestHash: hash },
    });
    if (existing) {
      throw { status: 409, message: 'Проект с таким манифестом уже импортирован' };
    }

    const versionCount = await prisma.bazisProject.count({ where: { orderId: data.orderId } });

    // Вся операция импорта в одной транзакции
    return prisma.$transaction(async (tx) => {
      // 1. Создаём проект
      const project = await tx.bazisProject.create({
        data: {
          orderId: data.orderId,
          designId: data.designId || null,
          version: versionCount + 1,
          sourceFileUrl: data.sourceFileUrl || null,
          importStatus: 'imported',
          manifestHash: hash,
          partsCount: data.manifest.parts.length,
          materialsCount: data.manifest.materials.length,
          hardwareCount: data.manifest.hardware?.length || 0,
          importedAt: new Date(),
        },
      });

      // 2. Создаём все детали
      for (const part of data.manifest.parts) {
        await tx.bazisPart.create({
          data: {
            bazisProjectId: project.id,
            name: part.name,
            quantity: part.quantity || 1,
            length: part.length || null,
            width: part.width || null,
            thickness: part.thickness || null,
            materialCode: part.material?.code || null,
            materialName: part.material?.name || null,
            edgeInfo: part.edges ? JSON.stringify(part.edges) : null,
            operations: part.operations ? JSON.stringify(part.operations) : null,
            holes: part.holes ? JSON.stringify(part.holes) : null,
          },
        });
      }

      // 3. Создаём mapping для новых материалов (если ещё нет)
      for (const mat of data.manifest.materials) {
        const exists = await tx.bazisMaterialMapping.findUnique({
          where: { bazisCode: mat.code },
        });
        if (!exists) {
          await tx.bazisMaterialMapping.create({
            data: {
              bazisCode: mat.code,
              bazisName: mat.name,
              category: mat.category || null,
            },
          });
        }
      }

      return { project, hash, partsCreated: data.manifest.parts.length };
    });
  },

  async listMappings() {
    return prisma.bazisMaterialMapping.findMany({ orderBy: { bazisName: 'asc' } });
  },

  async createMapping(data: { bazisCode: string; bazisName: string; systemMaterialId?: string; systemName?: string; category?: string }) {
    return prisma.bazisMaterialMapping.create({
      data: {
        bazisCode: data.bazisCode,
        bazisName: data.bazisName,
        systemMaterialId: data.systemMaterialId || null,
        systemName: data.systemName || null,
        category: data.category || null,
      },
    });
  },

  async updateMapping(id: string, data: { systemMaterialId?: string; systemName?: string; category?: string }) {
    return prisma.bazisMaterialMapping.update({ where: { id }, data });
  },

  async getUnmappedMaterials(projectId: string) {
    const parts = await prisma.bazisPart.findMany({
      where: { bazisProjectId: projectId, materialCode: { not: null } },
      select: { materialCode: true, materialName: true },
    });
    const codes = [...new Set(parts.map((p) => p.materialCode!).filter(Boolean))];
    const mappings = await prisma.bazisMaterialMapping.findMany({
      where: { bazisCode: { in: codes }, systemMaterialId: { not: null } },
    });
    const mapped = new Set(mappings.map((m) => m.bazisCode));
    return codes.filter((c) => !mapped.has(c)).map((c) => ({
      bazisCode: c,
      bazisName: parts.find((p) => p.materialCode === c)?.materialName || c,
    }));
  },
};
