import bcrypt from 'bcryptjs';
import prisma from '../src/config/prisma.js';
import { logger } from '../src/config/logger.js';

async function main() {
  // Пароль администратора из env или случайный (печатается в лог)
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPassword) {
    logger.warn('SEED_ADMIN_PASSWORD не задан. Будет создан случайный пароль.');
    logger.warn('Для production: задайте SEED_ADMIN_PASSWORD в .env перед запуском seed.');
  }
  const password = adminPassword || crypto.randomUUID().split('-')[0];
  const passwordHash = await bcrypt.hash(password, 10);

  logger.info('Начинаю сидирование...');

  // ── Пользователь (только владелец для production) ──
  const owner = await prisma.user.upsert({
    where: { email: process.env.SEED_ADMIN_EMAIL || 'owner@kitchen-crm.local' },
    update: {},
    create: {
      email: process.env.SEED_ADMIN_EMAIL || 'owner@kitchen-crm.local',
      passwordHash,
      firstName: 'Владелец',
      lastName: 'Системы',
      role: 'OWNER',
    },
  });

  // Дополнительные пользователи только в dev-режиме
  if (process.env.NODE_ENV !== 'production') {
    const devPassword = 'dev-password';
    const devHash = await bcrypt.hash(devPassword, 10);

    await prisma.user.upsert({
      where: { email: 'manager@kitchen-crm.ru' },
      update: {},
      create: { email: 'manager@kitchen-crm.ru', passwordHash: devHash, firstName: 'Анна', lastName: 'Смирнова', role: 'MANAGER' },
    });
    await prisma.user.upsert({
      where: { email: 'designer@kitchen-crm.ru' },
      update: {},
      create: { email: 'designer@kitchen-crm.ru', passwordHash: devHash, firstName: 'Елена', lastName: 'Волкова', role: 'DESIGNER' },
    });
    await prisma.user.upsert({
      where: { email: 'measurer@kitchen-crm.ru' },
      update: {},
      create: { email: 'measurer@kitchen-crm.ru', passwordHash: devHash, firstName: 'Дмитрий', lastName: 'Козлов', role: 'MEASURER' },
    });
    await prisma.user.upsert({
      where: { email: 'installer@kitchen-crm.ru' },
      update: {},
      create: { email: 'installer@kitchen-crm.ru', passwordHash: devHash, firstName: 'Сергей', lastName: 'Морозов', role: 'INSTALLER' },
    });
    logger.info(`Dev-пользователи созданы (пароль: ${devPassword})`);
  }

  logger.info(`Владелец создан: ${owner.email}`);
  if (!adminPassword) {
    logger.info(`Случайный пароль владельца: ${password}`);
    logger.info('ЗАПИШИТЕ этот пароль! Он не будет показан снова.');
  }

  // ── Клиенты ──
  const client1 = await prisma.client.upsert({
    where: { phone: '79991234567' },
    update: {},
    create: {
      firstName: 'Михаил', lastName: 'Иванов', phone: '79991234567',
      email: 'm.ivanov@example.com', address: 'г. Москва, ул. Ленина, д. 10, кв. 25',
      source: 'WEBSITE', status: 'ACTIVE',
    },
  });
  const client2 = await prisma.client.upsert({
    where: { phone: '79997654321' },
    update: {},
    create: {
      firstName: 'Ольга', lastName: 'Сидорова', phone: '79997654321',
      email: 'o.sidorova@example.com', address: 'г. Москва, ул. Гагарина, д. 5, кв. 12',
      source: 'ADVERTISING', status: 'ACTIVE',
    },
  });
  logger.info(`Клиенты созданы: 2`);

  // ── Заказы ──
  const order1 = await prisma.order.create({
    data: { number: 'KC-2026-0001', clientId: client1.id, status: 'MEASUREMENT_DONE', totalAmount: 350000 },
  });
  const order2 = await prisma.order.create({
    data: { number: 'KC-2026-0002', clientId: client2.id, status: 'CALC_APPROVED', totalAmount: 520000, paidAmount: 260000 },
  });
  // Этапы заказов (20 на каждый) — согласованы со статусом,
  // как при создании через API
  const FLOW = [
    'NEW_REQUEST', 'FIRST_CONTACT', 'QUALIFICATION', 'PRELIMINARY_CALC',
    'MEASUREMENT_SCHEDULED', 'MEASUREMENT_DONE', 'DESIGNING', 'DESIGN_REVIEW',
    'CALC_APPROVED', 'CONTRACT', 'PREPAYMENT', 'PRODUCTION_PREP',
    'PRODUCTION_ACCEPTED', 'MANUFACTURING', 'READY', 'DELIVERY',
    'INSTALLATION', 'ACCEPTANCE', 'CLOSING', 'WARRANTY',
  ];
  for (const ord of [order1, order2]) {
    const curIdx = FLOW.indexOf(ord.status);
    const existingStages = await prisma.orderStage.count({ where: { orderId: ord.id } });
    if (existingStages === 0) {
      await prisma.orderStage.createMany({
        data: FLOW.map((status, idx) => ({
          orderId: ord.id,
          status: status as any,
          statusOrder: idx + 1,
          isCompleted: idx < curIdx,
          actualStart: idx <= curIdx ? new Date() : null,
          actualEnd: idx < curIdx ? new Date() : null,
        })),
      });
    }
  }
  logger.info(`Заказы созданы: 2 (по 20 этапов)`);

  // ── Позиция в заказе 1 ──
  await prisma.orderItem.create({
    data: {
      orderId: order1.id, name: 'Кухонный гарнитур (угловой)',
      specification: { layout: 'corner', length: '3.5м', color: 'белый дуб' },
      quantity: 1, unitPrice: 350000,
    },
  });

  // ── Замер для заказа 1 ──
  const measurer = await prisma.user.findUnique({ where: { email: 'measurer@kitchen-crm.ru' } });
  if (measurer) {
    await prisma.measurement.create({
      data: {
        orderId: order1.id, measurerId: measurer.id,
        scheduledAt: new Date('2026-12-05T10:00:00Z'),
        completedAt: new Date('2026-12-05T11:30:00Z'),
        status: 'COMPLETED', address: 'г. Москва, ул. Ленина, д. 10, кв. 25',
      },
    });
  }

  // ── Дизайн-проект для заказа 2 ──
  const designer = await prisma.user.findUnique({ where: { email: 'designer@kitchen-crm.ru' } });
  if (designer) {
    await prisma.designProject.create({
      data: {
        orderId: order2.id, designerId: designer.id, version: 1, status: 'APPROVED',
      },
    });
  }

  // ── Платежи ──
  await prisma.payment.create({
    data: { orderId: order2.id, amount: 260000, type: 'PREPAYMENT', method: 'CARD', status: 'COMPLETED', paidAt: new Date('2026-11-21T10:00:00Z') },
  });

  // ── Документы ──
  await prisma.document.create({
    data: { orderId: order2.id, type: 'CONTRACT', number: 'DOG-2026-00001', status: 'SIGNED', signedAt: new Date('2026-11-20T14:00:00Z') },
  });

  // ── Прейскурант ──
  const priceItems = [
    { category: 'MATERIAL', name: 'ЛДСП Egger 16мм', unit: 'м²', unitPrice: 3500 },
    { category: 'MATERIAL', name: 'МДФ-фасад матовый', unit: 'м²', unitPrice: 6800 },
    { category: 'HARDWARE', name: 'Петля Blum Clip Top', unit: 'шт', unitPrice: 450 },
    { category: 'WORK', name: 'Сборка гарнитура', unit: 'комплект', unitPrice: 25000 },
    { category: 'SERVICE', name: 'Доставка', unit: 'рейс', unitPrice: 3000 },
  ];
  for (const item of priceItems) {
    await prisma.priceItem.create({ data: item });
  }
  logger.info(`Прейскурант: ${priceItems.length} позиций`);

  // ── Партнёр производства ──
  await prisma.productionPartner.create({
    data: { name: 'Мебельная фабрика «Дом»', contactPerson: 'Виктор Лебедев', phone: '+74951234567' },
  });

  // ── Счётчики номеров ──
  // Выравниваем атомарные счётчики с созданными демо-данными,
  // иначе первый новый заказ получит конфликтующий номер KC-2026-0001.
  const year = new Date().getFullYear();
  const counters: Array<{ key: string; value: number }> = [
    { key: `ORD-${year}`, value: 2 }, // KC-...-0001, 0002 заняты
    { key: `DOG-${year}`, value: 1 }, // DOG-...-00001 занят
  ];
  for (const c of counters) {
    await prisma.docCounter.upsert({
      where: { key: c.key },
      update: { value: { set: Math.max(c.value, 0) } },
      create: c,
    });
  }

  logger.info('✅ Сидирование завершено');
}

main()
  .catch((e) => { logger.error('Ошибка при сидировании', e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
