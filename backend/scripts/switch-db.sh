#!/bin/bash
# Переключение Prisma между SQLite (dev) и PostgreSQL (production)
# Usage: ./scripts/switch-db.sh sqlite | postgresql

SCHEMA="prisma/schema.prisma"
MODE=${1:-sqlite}

if [ "$MODE" = "sqlite" ]; then
  sed -i 's/provider = "postgresql"/provider = "sqlite"/' "$SCHEMA"
  echo "Switched to SQLite (local dev)"
elif [ "$MODE" = "postgresql" ]; then
  sed -i 's/provider = "sqlite"/provider = "postgresql"/' "$SCHEMA"
  echo "Switched to PostgreSQL (production)"
else
  echo "Usage: $0 sqlite|postgresql"
  exit 1
fi
