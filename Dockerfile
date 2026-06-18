# ==========================================
# Stage 1: Build & Dependencies Stage
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies for native C++ SQLite bindings
RUN apk add --no-cache python3 make g++ sqlite-dev

# Copy package files
COPY package.json package-lock.json* ./

# Install all dependencies (including native modules)
RUN npm ci

# ==========================================
# Stage 2: Production Hardened Runtime Stage
# ==========================================
FROM node:20-alpine AS runner

WORKDIR /app

# Set Node environment to production
ENV NODE_ENV=production \
    PORT=3000

# Install runtime tools for healthcheck & shell execution
RUN apk add --no-cache curl sqlite

# Copy dependencies and application source from builder
COPY --from=builder /app/node_modules ./node_modules
COPY package.json ./
COPY server.js ./
COPY db ./db
COPY queues ./queues
COPY public ./public
COPY uploads ./uploads
COPY docker-entrypoint.sh ./

# Make entrypoint executable
RUN chmod +x /app/docker-entrypoint.sh

# Create persistent storage directories & set ownership to node user
RUN mkdir -p /app/db /app/uploads && \
    chown -R node:node /app

# Expose server port
EXPOSE 3000

# Switch to non-root user
USER node

# Health check instruction using curl on /api/health
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

# Launch container via entrypoint
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["npm", "start"]
