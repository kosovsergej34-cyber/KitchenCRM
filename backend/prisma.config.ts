import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// DATABASE_URL не обязателен для `prisma generate` (этап сборки Docker).
// Обязателен только для `prisma migrate deploy` и runtime.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: process.env.DATABASE_URL,
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
