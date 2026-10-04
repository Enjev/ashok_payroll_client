# Multi-stage build for Payroll React Application
# Stage 1: Build
FROM node:22.16.0-alpine AS build

ARG BUILD_ENV=production
ARG REACT_APP_API_BASE_URL
ARG REACT_APP_VERSION

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --silent

# Copy source code
COPY . .

# Build the application with environment variables
ENV NODE_ENV=${BUILD_ENV}
ENV REACT_APP_VERSION=${REACT_APP_VERSION}
ENV REACT_APP_API_BASE_URL=${REACT_APP_API_BASE_URL}

# Keep the build's memory bounded. It runs on the self-hosted CI runner, which
# shares the VPS with the live apps and has no swap: with source maps on, this
# build exhausted RAM and the kernel OOM killer started killing processes.
# - GENERATE_SOURCEMAP=false drops the largest part of the build's memory use
#   (and stops shipping .map files, i.e. readable source, to browsers).
# - The heap cap makes an oversized build fail inside Node with a clear
#   "heap out of memory" error instead of pushing the whole host into OOM.
# CRA inlines a small runtime script into index.html by default, which the
# Content-Security-Policy (script-src 'self') would block.
ENV INLINE_RUNTIME_CHUNK=false
ENV GENERATE_SOURCEMAP=false
ENV NODE_OPTIONS=--max-old-space-size=3072

RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine

# Install curl for health checks
RUN apk add --no-cache curl

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf

# Copy built files from build stage
COPY --from=build /app/build /usr/share/nginx/html

# Add version info
ARG REACT_APP_VERSION
RUN echo "${REACT_APP_VERSION}" > /usr/share/nginx/html/version.txt

# Create health check script
RUN echo '#!/bin/sh' > /healthcheck.sh && \
    echo 'curl -f http://localhost/health || exit 1' >> /healthcheck.sh && \
    chmod +x /healthcheck.sh

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["/healthcheck.sh"]

# Expose port 80
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
