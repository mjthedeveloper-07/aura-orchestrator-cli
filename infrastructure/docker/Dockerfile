# ═══════════════════════════════════════════════════════════════════════════
# AURA — Dockerfile
# Autonomous Unified Resource Architecture
# ═══════════════════════════════════════════════════════════════════════════

FROM node:22-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# Copy source
COPY tsconfig.json ./
COPY src/ ./src/

# Build
RUN npm run build

# ─── Production Image ────────────────────────────────────────────────────

FROM node:22-alpine AS production

WORKDIR /app

# Install runtime dependencies
RUN apk add --no-cache tini curl

# Copy built artifacts
COPY package.json package-lock.json ./
RUN npm ci --production --ignore-scripts

COPY --from=builder /app/dist/ ./dist/
COPY config/ ./config/

# Create non-root user
RUN addgroup -S aura && adduser -S aura -G aura
USER aura

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "require('http').createServer((r,s) => s.end('ok')).listen(9090)" || exit 1

# Expose ports
EXPOSE 9090

# Set environment
ENV NODE_ENV=production
ENV AURA_HOME=/app

# Use tini as init
ENTRYPOINT ["/sbin/tini", "--", "node", "dist/index.js"]
CMD ["start"]
