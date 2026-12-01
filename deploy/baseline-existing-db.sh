#!/bin/bash
# Безопасный перевод СУЩЕСТВУЮЩЕЙ базы Kitchen CRM (созданной через
# `prisma db push` в старых версиях) на версионные миграции.
#
# Проблема: `prisma migrate deploy` на заполненной базе без _prisma_migrations
# падает (P3005) или пытается заново создать существующие таблицы.
# Решение (baseline): пометить фактически применённые миграции через
# `prisma migrate resolve --applied`, докатить остальные, исправить
# legacy-артефакты (роль ADMIN).
#
# Запуск из backend/:  bash ../deploy/baseline-existing-db.sh
# Требует DATABASE_URL в окружении или backend/.env.
# Скрипт идемпотентен: повторный запуск ничего не ломает.
set -Eeuo pipefail

cd "$(dirname "$0")/../backend"

if [[ -z "${DATABASE_URL:-}" && -f .env ]]; then
  set -a; # shellcheck disable=SC1091
  source .env; set +a
fi
: "${DATABASE_URL:?DATABASE_URL must be set (env or backend/.env)}"

psql_js() { # выполняет SQL через node+pg (psql может отсутствовать)
  node -e "
const { Client } = require('pg');
const c = new Client({ connectionString: process.env.DATABASE_URL });
c.connect().then(async () => {
  try {
    const r = await c.query(process.argv[1]);
    if (r.rows) r.rows.forEach(row => console.log(Object.values(row).join('|')));
  } finally { await c.end(); }
}).catch(e => { console.error('SQL ERROR:', e.message); process.exit(1); });
" "$1"
}

has() { [[ "$(psql_js "SELECT CASE WHEN $1 THEN 1 ELSE 0 END AS v")" == "1" ]]; }

echo "=== Kitchen CRM: baseline существующей БД ==="

# ── 0. ОБЯЗАТЕЛЬНО: бэкап до любых изменений ──
if [[ "${SKIP_BACKUP_CONFIRM:-0}" != "1" ]]; then
  echo "ВНИМАНИЕ: перед продолжением сделайте резервную копию БД:"
  echo "  pg_dump \"\$DATABASE_URL\" | gzip > backup_before_baseline.sql.gz"
  read -r -p "Бэкап сделан? (yes/no) " ans
  [[ "$ans" == "yes" ]] || { echo "Остановлено. Сделайте бэкап."; exit 1; }
fi

# ── 1. Диагностика состояния ──
HAS_USERS=$(has "EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='users')" && echo 1 || echo 0)
HAS_MIG=$(has "EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='_prisma_migrations')" && echo 1 || echo 0)

if [[ "$HAS_USERS" == "0" ]]; then
  echo "БД пустая — baseline не нужен. Выполняю обычный migrate deploy."
  npx prisma migrate deploy
  exit 0
fi
if [[ "$HAS_MIG" == "1" ]]; then
  APPLIED=$(psql_js "SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL")
  echo "_prisma_migrations уже существует (применено: $APPLIED) — БД уже на миграциях."
  echo "Докатываю недостающие миграции..."
  npx prisma migrate deploy
  exit 0
fi

echo "Обнаружена db-push база: таблицы есть, _prisma_migrations нет. Выполняю baseline."

# ── 2. Legacy-артефакт: роль ADMIN (заменена на OWNER в текущей схеме) ──
if has "EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid WHERE t.typname='UserRole' AND e.enumlabel='ADMIN')"; then
  N_ADMIN=$(psql_js "SELECT count(*) FROM users WHERE role::text='ADMIN'")
  echo "Найден legacy-enum ADMIN (пользователей с ролью: $N_ADMIN). Мигрирую ADMIN -> OWNER."
  psql_js "
    BEGIN;
    UPDATE users SET role='OWNER' WHERE role::text='ADMIN';
    ALTER TYPE \"UserRole\" RENAME TO \"UserRole_legacy\";
    CREATE TYPE \"UserRole\" AS ENUM ('OWNER','MANAGER','DESIGNER','MEASURER','INSTALLER','ACCOUNTANT','PRODUCTION');
    ALTER TABLE users ALTER COLUMN role DROP DEFAULT;
    ALTER TABLE users ALTER COLUMN role TYPE \"UserRole\" USING (role::text::\"UserRole\");
    ALTER TABLE users ALTER COLUMN role SET DEFAULT 'MANAGER';
    DROP TYPE \"UserRole_legacy\";
    COMMIT;" >/dev/null
  echo "Роль ADMIN устранена."
fi

# ── 3. Определяем, какие миграции УЖЕ фактически применены (по маркерам) ──
declare -a TO_RESOLVE=()

# init: базовые таблицы есть (проверено выше)
TO_RESOLVE+=("20261201000000_init")

# hash_refresh_tokens: только чистит plaintext-токены; безопасно выполнить вручную
echo "Чищу legacy plaintext refresh-токены (пользователи просто перелогинятся)..."
psql_js "DELETE FROM refresh_tokens WHERE token !~ '^[0-9a-f]{64}\$'" >/dev/null || true
TO_RESOLVE+=("20261201160000_hash_refresh_tokens")

# security_integrity_hardening: маркер — таблица doc_counters
if has "EXISTS (SELECT 1 FROM pg_tables WHERE tablename='doc_counters')"; then
  TO_RESOLVE+=("20261202000000_security_integrity_hardening")
fi
# sync_enums_with_schema: маркер — enum ClientSource
if has "EXISTS (SELECT 1 FROM pg_type WHERE typname='ClientSource')"; then
  TO_RESOLVE+=("20261202010000_sync_enums_with_schema")
fi

# ── 4. Baseline: помечаем применённые, докатываем остальные ──
for m in "${TO_RESOLVE[@]}"; do
  echo "resolve --applied $m"
  npx prisma migrate resolve --applied "$m"
done

echo "Докатываю оставшиеся миграции..."
npx prisma migrate deploy

# ── 5. Выравнивание счётчиков номеров с существующими данными ──
# (миграция hardening создала doc_counters пустой; count()+1 больше не используется)
echo "Выравниваю счётчики doc_counters с существующими данными..."
psql_js "
INSERT INTO doc_counters(key, value)
SELECT 'ORD-' || EXTRACT(YEAR FROM now())::int,
       COALESCE(MAX(SUBSTRING(number FROM '[0-9]+\$')::int), 0)
FROM orders WHERE number LIKE 'KC-' || EXTRACT(YEAR FROM now())::int || '-%'
ON CONFLICT (key) DO UPDATE SET value = GREATEST(doc_counters.value, EXCLUDED.value);
INSERT INTO doc_counters(key, value)
SELECT 'INV-' || EXTRACT(YEAR FROM now())::int,
       COALESCE(MAX(SUBSTRING(number FROM '[0-9]+\$')::int), 0)
FROM invoices WHERE number LIKE 'INV-%'
ON CONFLICT (key) DO UPDATE SET value = GREATEST(doc_counters.value, EXCLUDED.value);
INSERT INTO doc_counters(key, value)
SELECT 'PUR-' || EXTRACT(YEAR FROM now())::int,
       COALESCE(MAX(SUBSTRING(number FROM '[0-9]+\$')::int), 0)
FROM purchase_requests WHERE number LIKE 'PUR-%'
ON CONFLICT (key) DO UPDATE SET value = GREATEST(doc_counters.value, EXCLUDED.value);
INSERT INTO doc_counters(key, value)
SELECT prefix || '-' || EXTRACT(YEAR FROM now())::int,
       COALESCE(MAX(SUBSTRING(number FROM '[0-9]+\$')::int), 0)
FROM documents, LATERAL (SELECT SPLIT_PART(number, '-', 1) AS prefix) p
WHERE number ~ '^[A-Z]+-[0-9]{4}-[0-9]+\$'
GROUP BY prefix
ON CONFLICT (key) DO UPDATE SET value = GREATEST(doc_counters.value, EXCLUDED.value);
" >/dev/null

echo "=== Baseline завершён. Проверка: ==="
npx prisma migrate status || true
echo "Готово. Дальше используйте только 'prisma migrate deploy' (db push запрещён)."
