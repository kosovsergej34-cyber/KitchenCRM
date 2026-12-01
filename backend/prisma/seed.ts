import bcrypt from 'bcryptjs';
import prisma from '../src/config/prisma.js';
import { logger } from '../src/config/logger.js';

async function main() {
  logger.info('Начинаю сидирование...');

  // ── Пользователи ──
  const passwordHash = await bcrypt.hash('password123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@kitchen-crm.ru' },
    update: {},
    create: {
      email: 'admin@kitchen-crm.ru',
      passwordHash,
      firstName: 'Иван',
      lastName: 'Петров',
      phone: '+79990000001',
      role: 'ADMIN',
    },
  });
  const manager = await prisma.user.upsert({
    where: { email: 'manager@kitchen-crm.ru' },
    update: {},
    create: {
      email: 'manager@kitchen-crm.ru',
      passwordHash,
      firstName: 'Анна',
      lastName: 'Смирнова',
      phone: '+79990000002',
      role: 'MANAGER',
    },
  });
  const measurer = await prisma.user.upsert({
    where: { email: 'measurer@kitchen-crm.ru' },
    update: {},
    create: {
      email: 'measurer@kitchen-crm.ru',
      passwordHash,
      firstName: 'Дмитрий',
      lastName: 'Козлов',
      phone: '+79990000003',
      role: 'MEASURER',
    },
  });
  const designer = await prisma.user.upsert({
    where: { email: 'designer@kitchen-crm.ru' },
    update: {},
    create: {
      email: 'designer@kitchen-crm.ru',
      passwordHash,
      firstName: 'Елена',
      lastName: 'Волкова',
      phone: '+79990000004',
      role: 'DESIGNER',
    },
  });
  const installer = await prisma.user.upsert({
    where: { email: 'installer@kitchen-crm.ru' },
    update: {},
    create: {
      email: 'installer@kitchen-crm.ru',
      passwordHash,
      firstName: 'Сергей',
      lastName: 'Морозов',
      phone: '+79990000005',
      role: 'INSTALLER',
    },
  });
  logger.info(`Создано пользователей: 5`);

  // ── Клиенты ──
  const client1 = await prisma.client.upsert({
    where: { phone: '79991234567' },
    update: {},
    create: {
      firstName: 'Михаил',
      lastName: 'Иванов',
      phone: '79991234567',
      email: 'm.ivanov@example.com',
      address: 'г. Москва, ул. Ленина, д. 10, кв. 25',
      source: 'WEBSITE',
      status: 'ACTIVE',
      notes: 'Заинтересован в угловой кухне',
    },
  });
  const client2 = await prisma.client.upsert({
    where: { phone: '79997654321' },
    update: {},
    create: {
      firstName: 'Ольга',
      lastName: 'Сидорова',
      phone: '79997654321',
      email: 'o.sidorova@example.com',
      address: 'г. Москва, ул. Гагарина, д. 5, кв. 12',
      source: 'ADVERTISING',
      status: 'ACTIVE',
    },
  });
  const client3 = await prisma.client.upsert({
    where: { phone: '79995556677' },
    update: {},
    create: {
      firstName: 'Павел',
      lastName: 'Кузнецов',
      phone: '79995556677',
      source: 'REFERRAL',
      status: 'NEW',
    },
  });
  logger.info(`Создано клиентов: 3`);

  // ── Заказы ──
  const order1 = await prisma.order.create({
    data: {
      number: 'KC-2026-0001',
      clientId: client1.id,
      managerId: manager.id,
      status: 'MEASUREMENT_DONE',
      totalAmount: 350000,
    },
  });
  const order2 = await prisma.order.create({
    data: {
      number: 'KC-2026-0002',
      clientId: client2.id,
      managerId: manager.id,
      status: 'CALC_APPROVED',
      totalAmount: 520000,
      paidAmount: 260000,
    },
  });
  const order3 = await prisma.order.create({
    data: {
      number: 'KC-2026-0003',
      clientId: client3.id,
      managerId: manager.id,
      status: 'NEW_REQUEST',
    },
  });
  logger.info(`Создано заказов: 3`);

  // ── Позиции в заказе 1 ──
  await prisma.orderItem.create({
    data: {
      orderId: order1.id,
      name: 'Кухонный гарнитур (угловой)',
      specification: {
        layout: 'corner',
        length: '3.5м',
        color: 'белый дуб',
        countertop: 'кварц серый',
      },
      quantity: 1,
      unitPrice: 350000,
    },
  });

  // ── Замер для заказа 1 ──
  await prisma.measurement.create({
    data: {
      orderId: order1.id,
      measurerId: measurer.id,
      scheduledAt: new Date('2026-12-05T10:00:00Z'),
      completedAt: new Date('2026-12-05T11:30:00Z'),
      status: 'COMPLETED',
      address: 'г. Москва, ул. Ленина, д. 10, кв. 25',
      notes: 'Ниша под холодильник 60см. Трубы газовой плиты справа.',
      rooms: {
        create: [
          {
            name: 'Кухня',
            data: {
              walls: { A: 320, B: 280, C: 320 },
              ceiling: 270,
              window: { width: 120, height: 140, sillHeight: 90 },
              outlets: 6,
            },
          },
        ],
      },
    },
  });

  // ── Дизайн-проект для заказа 2 ──
  const design1 = await prisma.designProject.create({
    data: {
      orderId: order2.id,
      designerId: designer.id,
      version: 1,
      status: 'APPROVED',
      layoutData: {
        modules: [
          { type: 'base_cabinet', width: 600, position: 0 },
          { type: 'base_cabinet', width: 800, position: 1 },
          { type: 'sink_cabinet', width: 600, position: 2 },
          { type: 'corner_cabinet', width: 900, position: 3 },
        ],
        color: 'графит',
        countertop: 'кварц чёрный',
      },
    },
  });

  // ── Расчёт для заказа 2 ──
  await prisma.calculation.create({
    data: {
      orderId: order2.id,
      designId: design1.id,
      version: 1,
      status: 'FINAL',
      totalCost: 520000,
      breakdown: [
        { category: 'MATERIAL', name: 'ЛДСП Egger', unit: 'м²', quantity: 12, unitPrice: 3500 },
        { category: 'MATERIAL', name: 'Кварцевая столешница', unit: 'м.пог.', quantity: 4.5, unitPrice: 28000 },
        { category: 'HARDWARE', name: 'Фурнитура Blum', unit: 'комплект', quantity: 8, unitPrice: 4500 },
        { category: 'WORK', name: 'Сборка и установка', unit: 'комплект', quantity: 1, unitPrice: 25000 },
      ],
    },
  });

  // ── Документы ──
  await prisma.document.create({
    data: {
      orderId: order2.id,
      type: 'CONTRACT',
      number: 'DOG-2026-00001',
      status: 'SIGNED',
      signedAt: new Date('2026-11-20T14:00:00Z'),
    },
  });

  // ── Платежи ──
  await prisma.payment.create({
    data: {
      orderId: order2.id,
      amount: 260000,
      type: 'PREPAYMENT',
      method: 'CARD',
      status: 'COMPLETED',
      paidAt: new Date('2026-11-21T10:00:00Z'),
    },
  });

  // ── Прейскурант ──
  const priceItems = [
    { category: 'MATERIAL', name: 'ЛДСП Egger 16мм', unit: 'м²', unitPrice: 3500 },
    { category: 'MATERIAL', name: 'МДФ-фасад матовый', unit: 'м²', unitPrice: 6800 },
    { category: 'MATERIAL', name: 'Кварцевая столешница', unit: 'м.пог.', unitPrice: 28000 },
    { category: 'HARDWARE', name: 'Петля Blum Clip Top', unit: 'шт', unitPrice: 450 },
    { category: 'HARDWARE', name: 'Выдвижной ящик Blum Tandembox', unit: 'шт', unitPrice: 4500 },
    { category: 'HARDWARE', name: 'Доводчик', unit: 'шт', unitPrice: 800 },
    { category: 'WORK', name: 'Сборка кухонного гарнитура', unit: 'комплект', unitPrice: 25000 },
    { category: 'WORK', name: 'Установка столешницы', unit: 'м.пог.', unitPrice: 2000 },
    { category: 'WORK', name: 'Врезка мойки', unit: 'шт', unitPrice: 3500 },
    { category: 'SERVICE', name: 'Доставка', unit: 'рейс', unitPrice: 3000 },
    { category: 'SERVICE', name: 'Подъём на этаж (без лифта)', unit: 'этаж', unitPrice: 500 },
  ];
  for (const item of priceItems) {
    await prisma.priceItem.create({ data: item });
  }
  logger.info(`Создано позиций прейскуранта: ${priceItems.length}`);

  // ── Партнёр производства ──
  const partner = await prisma.productionPartner.create({
    data: {
      name: 'Мебельная фабрика «Дом»',
      contactPerson: 'Виктор Лебедев',
      phone: '+74951234567',
      email: 'order@fabrika-dom.ru',
    },
  });

  // ── Задание на производство для заказа 2 ──
  await prisma.productionJob.create({
    data: {
      orderId: order2.id,
      partnerId: partner.id,
      status: 'IN_PROGRESS',
      deadline: new Date('2026-12-20T18:00:00Z'),
      startedAt: new Date('2026-11-25T09:00:00Z'),
    },
  });

  // ── Обращения клиентов ──
  await prisma.interaction.create({
    data: {
      clientId: client1.id,
      type: 'CALL',
      direction: 'INCOMING',
      subject: 'Консультация по угловой кухне',
      description: 'Клиент звонил узнать сроки изготовления и ориентировочную стоимость.',
    },
  });
  await prisma.interaction.create({
    data: {
      clientId: client2.id,
      type: 'EMAIL',
      direction: 'OUTGOING',
      subject: 'Отправлен дизайн-проект на согласование',
      description: 'Отправлен финальный проект. Клиент утвердил.',
    },
  });

  logger.info('✅ Сидирование завершено успешно!');
  logger.info('');
  logger.info('Демо-аккаунты (пароль для всех: password123):');
  logger.info('  admin@kitchen-crm.ru');
  logger.info('  manager@kitchen-crm.ru');
  logger.info('  designer@kitchen-crm.ru');
  logger.info('  measurer@kitchen-crm.ru');
  logger.info('  installer@kitchen-crm.ru');
}

main()
  .catch((e) => {
    logger.error('Ошибка при сидировании', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
