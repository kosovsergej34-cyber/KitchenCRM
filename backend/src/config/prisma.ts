import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const dbUrl = process.env.DATABASE_URL || 'file:./prisma/dev.db';

// SQLite для локальной разработки
// PostgreSQL для production — переключить schema.prisma на "postgresql"
// и использовать @prisma/adapter-pg
const adapter = new PrismaBetterSqlite3({ url: dbUrl });

const prisma = new PrismaClient({
  adapter,
  log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['warn', 'error'],
});

export default prisma;
