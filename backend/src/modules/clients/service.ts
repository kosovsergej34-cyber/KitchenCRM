import prisma from '../../config/prisma.js';
import { normalizePhone } from '../../utils/helpers.js';

export const clientService = {
  async list(query: { page: number; pageSize: number; search?: string; status?: string; source?: string }) {
    const { page, pageSize, search, status, source } = query;
    const skip = (page - 1) * pageSize;
    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (source) where.source = source;
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      prisma.client.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { orders: true } } },
      }),
      prisma.client.count({ where }),
    ]);
    return { items, total, page, pageSize };
  },

  async getById(id: string) {
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        interactions: { orderBy: { createdAt: 'desc' }, take: 20 },
        orders: { select: { id: true, number: true, status: true, totalAmount: true, createdAt: true }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!client) throw { status: 404, message: 'Клиент не найден' };
    return client;
  },

  async create(data: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    address?: string;
    source?: string;
    notes?: string;
  }) {
    const phone = normalizePhone(data.phone);
    const existing = await prisma.client.findUnique({ where: { phone } });
    if (existing) {
      throw { status: 409, message: 'Клиент с таким телефоном уже существует' };
    }
    return prisma.client.create({
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        phone,
        email: data.email || null,
        address: data.address || null,
        source: (data.source as any) || 'OTHER',
        notes: data.notes || null,
        status: 'NEW',
      },
    });
  },

  async update(id: string, data: Record<string, unknown>) {
    const client = await prisma.client.findUnique({ where: { id } });
    if (!client) throw { status: 404, message: 'Клиент не найден' };
    if (data.phone) data.phone = normalizePhone(data.phone as string);
    if (data.email === '') data.email = null;
    return prisma.client.update({ where: { id }, data });
  },

  async archive(id: string) {
    const client = await prisma.client.findUnique({ where: { id } });
    if (!client) throw { status: 404, message: 'Клиент не найден' };
    return prisma.client.update({ where: { id }, data: { status: 'ARCHIVED' } });
  },

  async listInteractions(clientId: string) {
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) throw { status: 404, message: 'Клиент не найден' };
    return prisma.interaction.findMany({
      where: { clientId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async addInteraction(clientId: string, data: {
    type: string;
    direction: string;
    subject: string;
    description?: string;
  }) {
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) throw { status: 404, message: 'Клиент не найден' };
    return prisma.interaction.create({
      data: {
        clientId,
        type: data.type as any,
        direction: data.direction as any,
        subject: data.subject,
        description: data.description || null,
      },
    });
  },
};
