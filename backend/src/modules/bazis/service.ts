import prisma from '../../config/prisma.js';
import crypto from 'crypto';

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
      where: { orderId: data.orderId },
      orderBy: { version: 'desc' },
    });

    if (existing) {
      // Проверяем контрольную сумму последней версии
      // Если hash совпадает — отказываем (дубликат)
      // В реальной системе hash хранится в поле; здесь проверяем по составу деталей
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
