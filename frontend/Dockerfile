# =============================================================================
# Coffee Shop ERP - Frontend Dockerfile
# Multi-stage build for development and production
# =============================================================================

# =============================================================================
# Stage 1: Base image with Node.js
# =============================================================================
FROM node:20-alpine AS base

WORKDIR /app

# Copy package files
COPY package*.json ./

# =============================================================================
# Stage 2: Development image
# =============================================================================
FROM base AS development

# Install dependencies (including devDependencies)
RUN npm install

# Copy source code
COPY . .

# Expose Vite dev server port
EXPOSE 5173

# Start development server
CMD ["npm", "run", "dev"]

# =============================================================================
# Stage 3: Build image
# =============================================================================
FROM base AS builder

# Install dependencies (production only)
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# =============================================================================
# Stage 4: Production image with Nginx
# =============================================================================
FROM nginx:alpine AS production

# Copy built assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost/ || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
