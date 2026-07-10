# CampusKart production image — multi-stage, minimal, runs on ECS/Fargate.
# Uses Next.js standalone output so the runtime image ships only what it needs.

# ---- deps: install with lockfile ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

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
# Run as non-root.
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# Standalone server + static assets + public dir.
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Prisma engine + schema for runtime migrations if needed.
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/prisma ./prisma

USER nextjs
EXPOSE 3000
ENV PORT=3000
# Force bind to 0.0.0.0 inline: the platform (App Runner/ECS) injects its own
# HOSTNAME (the container's hostname), which Next.js standalone would otherwise
# bind to — leaving the health check on localhost unable to reach the server.
# The inline assignment overrides any inherited HOSTNAME for this process.
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 node server.js"]
