# Multi-stage Hardened Dockerfile untuk Stealth Password Vault Web App (Next.js 16)
# Memenuhi kontrol: non-root (1001:1001), bebas .env di layer image, minimal runtime Alpine

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json prisma.config.ts next.config.ts tsconfig.json ./
COPY prisma ./prisma
COPY src ./src
COPY public ./public

# Placeholder non-rahasia hanya agar Prisma generate & next build dapat dikompilasi terisolasi tanpa menyentuh DB nyata
ARG BUILD_DB_URL="postgresql://build:build@localhost:5432/build"
ENV DATABASE_URL=${BUILD_DB_URL}
ENV BETTER_AUTH_SECRET="build-time-placeholder-min-32-chars-only"
ENV NEXT_TELEMETRY_DISABLED=1

RUN npx prisma generate && npm run build && npm prune --omit=dev

FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -g 1001 -S nodejs && \
    adduser -u 1001 -S nextjs -G nodejs -s /sbin/nologin -h /app

COPY --from=builder --chown=1001:1001 /app/package.json ./package.json
COPY --from=builder --chown=1001:1001 /app/next.config.ts ./next.config.ts
COPY --from=builder --chown=1001:1001 /app/node_modules ./node_modules
COPY --from=builder --chown=1001:1001 /app/generated ./generated
COPY --from=builder --chown=1001:1001 /app/public ./public
COPY --from=builder --chown=1001:1001 /app/.next ./.next
COPY --chown=1001:1001 docker-entrypoint.sh /app/docker-entrypoint.sh

RUN sed -i 's/\r$//' /app/docker-entrypoint.sh && \
    chmod 550 /app/docker-entrypoint.sh && \
    mkdir -p /app/.next/cache && \
    chown -R 1001:1001 /app/.next

USER 1001:1001

EXPOSE 3000

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
