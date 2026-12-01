// Для локальной разработки на SQLite
// Запуск: npx prisma generate --config prisma.dev.config.ts
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL || 'file:./prisma/dev.db' },
});
