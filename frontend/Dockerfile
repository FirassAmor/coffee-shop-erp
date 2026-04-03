# =============================================================================
# Coffee Shop ERP - Frontend Dockerfile for Cloud Run
# Cloud Run requires port 8080
# =============================================================================

# Stage 1: Build the React app
FROM node:20-alpine AS builder

WORKDIR /app

# Build argument for API URL (baked into the JS bundle at build time)
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

COPY package*.json ./
RUN HUSKY=0 npm ci

COPY . .
RUN npx vite build

# Stage 2: Production with nginx on port 8080
FROM nginx:alpine AS production

# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf

# Copy Cloud Run nginx config template
COPY nginx.cloudrun.conf /etc/nginx/templates/default.conf.template

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Cloud Run uses PORT env var (default 8080)
ENV PORT=8080

# Nginx will substitute $PORT via envsubst (built into nginx:alpine docker image)
# The /etc/nginx/templates/*.template files are auto-processed on startup

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT}/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
