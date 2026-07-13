#!/bin/sh
set -e

echo "[entrypoint] Running database migrations..."
npx prisma migrate deploy 2>&1 || {
  echo "[entrypoint] WARNING: Migration failed — server starting anyway"
}

echo "[entrypoint] Starting Next.js server..."
HOSTNAME=0.0.0.0 exec node server.js
