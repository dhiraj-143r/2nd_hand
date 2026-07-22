# CampusKart production image — multi-stage, minimal, runs on ECS/Fargate.
# Uses Next.js standalone output so the runtime image ships only what it needs.

# ---- deps: install with lockfile ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

# ---- builder: generate Prisma client + build Next ----
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Prisma client must be generated before the Next build.
RUN npx prisma generate
RUN npm run build

# ---- runner: tiny production image ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Install Prisma CLI globally for runtime migrations (lock to v6 to match client)
RUN npm install -g prisma@6
# Run as non-root.
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# Standalone server + static assets + public dir.
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Prisma engine + schema + migrations for runtime migration.
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/prisma ./prisma

# Entrypoint script that runs migrations then starts the server.
COPY --chown=nextjs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

USER nextjs
EXPOSE 3000
ENV PORT=3000
# The entrypoint runs prisma migrate deploy, then starts the server.
CMD ["./docker-entrypoint.sh"]
