/**
 * Первичное создание владельца (OWNER) на production.
 *
 * Отличие от seed.ts: НИКАКИХ демо-данных — только один пользователь.
 * Идемпотентен: если в системе уже есть активный OWNER, ничего не делает.
 *
 * Запуск:
 *   dev:        npm run create-owner
 *   production: docker-compose exec -T backend node dist/scripts/createOwner.js
 *
 * Требует env: SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD (мин. 10 символов).
 */
import bcrypt from 'bcryptjs';
import prisma from '../config/prisma.js';

const EXIT_OK = 0;
const EXIT_CONFIG = 1;

async function main(): Promise<number> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim();
  const password = process.env.SEED_ADMIN_PASSWORD;

  const existingOwner = await prisma.user.findFirst({
    where: { role: 'OWNER', isActive: true },
    select: { email: true },
  });
  if (existingOwner) {
    console.log(`[create-owner] OWNER уже существует (${existingOwner.email}) — пропускаю.`);
    return EXIT_OK;
  }

  if (!email || !email.includes('@')) {
    console.error('[create-owner] ОШИБКА: SEED_ADMIN_EMAIL не задан или некорректен.');
    return EXIT_CONFIG;
  }
  if (!password || password.length < 10) {
    console.error('[create-owner] ОШИБКА: SEED_ADMIN_PASSWORD обязателен (минимум 10 символов).');
    return EXIT_CONFIG;
  }
  const weak = ['password', '1234567890', 'qwertyuiop', 'admin12345'];
  if (weak.some((w) => password.toLowerCase().includes(w))) {
    console.error('[create-owner] ОШИБКА: SEED_ADMIN_PASSWORD слишком предсказуем.');
    return EXIT_CONFIG;
  }

  // Email может быть занят пользователем с другой ролью — не повышаем молча
  const sameEmail = await prisma.user.findUnique({ where: { email } });
  if (sameEmail) {
    console.error(`[create-owner] ОШИБКА: email ${email} уже занят пользователем с ролью ${sameEmail.role}. Выберите другой email или повысьте роль вручную.`);
    return EXIT_CONFIG;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: process.env.SEED_ADMIN_FIRST_NAME || 'Владелец',
      lastName: process.env.SEED_ADMIN_LAST_NAME || 'Бизнеса',
      role: 'OWNER',
    },
  });
  console.log(`[create-owner] OWNER создан: ${user.email}. Смените пароль после первого входа.`);
  return EXIT_OK;
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error('[create-owner] Непредвиденная ошибка:', e);
    process.exit(2);
  })
  .finally(() => prisma.$disconnect());
