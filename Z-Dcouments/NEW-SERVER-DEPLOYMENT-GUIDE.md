# Complete Server Deployment Guide
## From Zero to Production-Ready Docker Deployment

**Purpose:** Use this guide to set up a brand new server with staging and production environments for React + WordPress applications.

**Time Required:** 2-3 hours  
**Skill Level:** Intermediate Linux/DevOps

---

## 📋 PREREQUISITES

Before starting, have ready:

- [ ] Fresh Ubuntu 20.04/22.04 server
- [ ] Root SSH access to server
- [ ] Domain name(s) configured (DNS A records pointing to server IP)
- [ ] GitHub repository with React application
- [ ] Docker Hub account
- [ ] GitHub account with repository access

---

## 🎯 WHAT WE'LL SET UP

### Environments
- **Staging:** Testing environment (ports 4200, 4300)
- **Production:** Live environment (ports 4201, 4301)

### Services per Environment
- React Application (Nginx-served)
- WordPress (with PHP-FPM)
- MySQL Database (shared or separate)

### Infrastructure
- Docker & Docker Compose
- Nginx reverse proxy with SSL
- Let's Encrypt SSL certificates
- GitHub Actions CI/CD
- Automated backups
- Health monitoring

---

## 🚀 STEP-BY-STEP DEPLOYMENT

### PHASE 1: SERVER INITIAL SETUP

#### Step 1.1: Connect to Server

```bash
# Replace with your server IP
ssh root@YOUR_SERVER_IP

# Update system
apt update && apt upgrade -y
```

#### Step 1.2: Create Non-Root User (Optional but Recommended)

```bash
# Create user
adduser deployer
usermod -aG sudo deployer

# Switch to new user
su - deployer
```

#### Step 1.3: Install Docker

```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Add user to docker group
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Verify installation
docker --version
docker-compose --version

# Start Docker
sudo systemctl enable docker
sudo systemctl start docker
```

#### Step 1.4: Install Nginx

```bash
# Install Nginx
sudo apt install nginx -y

# Enable and start Nginx
sudo systemctl enable nginx
sudo systemctl start nginx

# Verify
sudo systemctl status nginx
```

#### Step 1.5: Install Certbot (Let's Encrypt)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Verify
certbot --version
```

#### Step 1.6: Configure Firewall

```bash
# Install UFW if not installed
sudo apt install ufw -y

# Allow SSH (IMPORTANT: Do this first!)
sudo ufw allow 22/tcp

# Allow HTTP and HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Enable firewall
sudo ufw enable

# Check status
sudo ufw status
```

---

### PHASE 2: DIRECTORY STRUCTURE SETUP

#### Step 2.1: Create Project Directories

```bash
# Create directory structure
sudo mkdir -p /opt/{PROJECT_NAME}-stack/{staging,production}
sudo mkdir -p /opt/backups/{PROJECT_NAME}/{staging,production}
sudo mkdir -p /opt/scripts
sudo mkdir -p /var/log/{PROJECT_NAME}

# For WordPress data (if using host paths)
sudo mkdir -p /var/www/staging/{PROJECT_NAME}/wp-content/{uploads,plugins,themes}
sudo mkdir -p /var/www/prod/{PROJECT_NAME}/wp-content/{uploads,plugins,themes}

# Set permissions
sudo chown -R $USER:$USER /opt/{PROJECT_NAME}-stack
sudo chown -R www-data:www-data /var/www
```

**Replace `{PROJECT_NAME}` with your actual project name (e.g., `advocate`, `techverse`)**

---

### PHASE 3: GITHUB ACTIONS RUNNER SETUP

#### Step 3.1: Install GitHub Actions Self-Hosted Runner

```bash
# Create runner directory
mkdir -p ~/actions-runner && cd ~/actions-runner

# Download latest runner (check GitHub for latest version)
curl -o actions-runner-linux-x64-2.311.0.tar.gz -L https://github.com/actions/runner/releases/download/v2.311.0/actions-runner-linux-x64-2.311.0.tar.gz

# Extract
tar xzf ./actions-runner-linux-x64-2.311.0.tar.gz

# Configure (you'll need a token from GitHub)
# Go to: GitHub Repo → Settings → Actions → Runners → New self-hosted runner
./config.sh --url https://github.com/YOUR_ORG/YOUR_REPO --token YOUR_TOKEN

# Install as service
sudo ./svc.sh install
sudo ./svc.sh start

# Verify
sudo ./svc.sh status
```

#### Step 3.2: Configure Runner User

```bash
# The runner needs Docker access
sudo usermod -aG docker runner

# Grant sudo permissions for deployment scripts
sudo visudo
# Add this line:
# runner ALL=(ALL) NOPASSWD: /usr/bin/docker, /usr/bin/docker-compose, /bin/mkdir, /bin/cp, /bin/chown, /usr/bin/tee
```

---

### PHASE 4: MYSQL DATABASE SETUP

#### Step 4.1: Install MySQL (or use Docker)

**Option A: Install MySQL Directly on Host**

```bash
# Install MySQL
sudo apt install mysql-server -y

# Secure installation
sudo mysql_secure_installation

# Login to MySQL
sudo mysql

# Create databases and users
CREATE DATABASE {PROJECT_NAME}_staging;
CREATE DATABASE {PROJECT_NAME}_production;

CREATE USER 'dbuser'@'%' IDENTIFIED BY 'STRONG_PASSWORD_HERE';
GRANT ALL PRIVILEGES ON {PROJECT_NAME}_staging.* TO 'dbuser'@'%';
GRANT ALL PRIVILEGES ON {PROJECT_NAME}_production.* TO 'dbuser'@'%';
FLUSH PRIVILEGES;
EXIT;

# Configure MySQL to accept connections from Docker
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf
# Change: bind-address = 127.0.0.1
# To: bind-address = 0.0.0.0

# Restart MySQL
sudo systemctl restart mysql
```

**Option B: Use Docker MySQL Container**

```bash
# Create Docker network
docker network create mysql-network

# Run MySQL container
docker run -d \
  --name mysql-server \
  --network mysql-network \
  -e MYSQL_ROOT_PASSWORD=STRONG_ROOT_PASSWORD \
  -e MYSQL_DATABASE={PROJECT_NAME}_production \
  -e MYSQL_USER=dbuser \
  -e MYSQL_PASSWORD=STRONG_PASSWORD \
  -v mysql-data:/var/lib/mysql \
  -p 3306:3306 \
  --restart unless-stopped \
  mysql:8.0

# Verify
docker ps | grep mysql
```

---

### PHASE 5: NGINX REVERSE PROXY CONFIGURATION

#### Step 5.1: Create Nginx Configuration for Staging

```bash
sudo nano /etc/nginx/sites-available/{PROJECT_NAME}-staging
```

**Paste this configuration:**

```nginx
# Staging - React App
server {
    listen 80;
    server_name staging.yourdomain.com;

    location / {
        proxy_pass http://localhost:4200;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}

# Staging - WordPress API
server {
    listen 80;
    server_name api-staging.yourdomain.com;

    client_max_body_size 100M;

    location / {
        proxy_pass http://localhost:4300;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

#### Step 5.2: Create Nginx Configuration for Production

```bash
sudo nano /etc/nginx/sites-available/{PROJECT_NAME}-production
```

**Paste this configuration:**

```nginx
# Production - React App
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    location / {
        proxy_pass http://localhost:4201;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}

# Production - WordPress API
server {
    listen 80;
    server_name api.yourdomain.com;

    client_max_body_size 100M;

    location / {
        proxy_pass http://localhost:4301;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

#### Step 5.3: Enable Sites and Test

```bash
# Enable sites
sudo ln -s /etc/nginx/sites-available/{PROJECT_NAME}-staging /etc/nginx/sites-enabled/
sudo ln -s /etc/nginx/sites-available/{PROJECT_NAME}-production /etc/nginx/sites-enabled/

# Remove default site
sudo rm /etc/nginx/sites-enabled/default

# Test configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

---

### PHASE 6: SSL CERTIFICATE SETUP

#### Step 6.1: Obtain SSL Certificates

```bash
# For staging
sudo certbot --nginx -d staging.yourdomain.com -d api-staging.yourdomain.com

# For production
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com -d api.yourdomain.com

# Follow the prompts:
# - Enter email address
# - Agree to terms
# - Choose to redirect HTTP to HTTPS (recommended)
```

#### Step 6.2: Test Auto-Renewal

```bash
# Dry run
sudo certbot renew --dry-run

# If successful, auto-renewal is configured
# Certbot automatically adds a cron job or systemd timer
```

#### Step 6.3: Verify SSL

```bash
# Check certificate status
sudo certbot certificates

# Test in browser
# https://yourdomain.com
# https://api.yourdomain.com
```

---

### PHASE 7: GITHUB REPOSITORY SETUP

#### Step 7.1: Create Dockerfile

Create `Dockerfile` in your repository root:

```dockerfile
# Multi-stage build for React application
FROM node:18-alpine AS build

ARG BUILD_ENV=production
ARG REACT_APP_API_BASE_URL
ARG REACT_APP_WP_BASE_URL
ARG REACT_APP_VERSION

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --silent --production=false

# Copy source code
COPY . .

# Build the application with environment variables
ENV NODE_ENV=${BUILD_ENV}
ENV REACT_APP_VERSION=${REACT_APP_VERSION}
ENV REACT_APP_API_BASE_URL=${REACT_APP_API_BASE_URL}
ENV REACT_APP_WP_BASE_URL=${REACT_APP_WP_BASE_URL}

RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine

# Install curl for health checks
RUN apk add --no-cache curl

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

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
```

#### Step 7.2: Create nginx.conf

Create `nginx.conf` in your repository root:

```nginx
server {
    listen 80;
    server_name localhost;
    root /usr/share/nginx/html;
    index index.html;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/x-javascript application/xml+rss application/json application/javascript;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Health check endpoint
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }

    # React app
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

#### Step 7.3: Create WordPress functions.php

Create `wordpress/functions.php`:

```php
<?php
// Add your custom WordPress functions here
// This file will be mounted into the WordPress container

// Example: Enable CORS for API
add_action('rest_api_init', function() {
    remove_filter('rest_pre_serve_request', 'rest_send_cors_headers');
    add_filter('rest_pre_serve_request', function($value) {
        header('Access-Control-Allow-Origin: *');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Headers: Authorization, Content-Type');
        return $value;
    });
}, 15);
```

---

### PHASE 8: GITHUB ACTIONS WORKFLOWS

#### Step 8.1: Create Staging Workflow

Create `.github/workflows/deploy-staging.yml`:

```yaml
name: Deploy to Staging

on:
  push:
    branches:
      - staging

env:
  DOCKER_REGISTRY: docker.io
  IMAGE_NAME: {PROJECT_NAME}-react

jobs:
  build-and-push:
    runs-on: ubuntu-latest
    environment:
      name: staging
    outputs:
      image-tag: ${{ steps.meta.outputs.version }}

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v2

      - name: Log in to Docker Registry
        uses: docker/login-action@v2
        with:
          registry: ${{ env.DOCKER_REGISTRY }}
          username: ${{ secrets.DOCKER_USERNAME }}
          password: ${{ secrets.DOCKER_PASSWORD }}

      - name: Extract metadata
        id: meta
        uses: docker/metadata-action@v4
        with:
          images: ${{ env.DOCKER_REGISTRY }}/${{ secrets.DOCKER_USERNAME }}/${{ env.IMAGE_NAME }}
          tags: |
            type=sha,prefix={{branch}}-
            type=raw,value=staging

      - name: Build and push Docker image
        uses: docker/build-push-action@v4
        with:
          context: .
          push: true
          no-cache: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          build-args: |
            BUILD_ENV=production
            REACT_APP_VERSION=${{ github.sha }}
            REACT_APP_API_BASE_URL=https://api-staging.yourdomain.com/wp-json
            REACT_APP_WP_BASE_URL=https://api-staging.yourdomain.com
          cache-from: type=registry,ref=${{ env.DOCKER_REGISTRY }}/${{ secrets.DOCKER_USERNAME }}/${{ env.IMAGE_NAME }}:buildcache
          cache-to: type=registry,ref=${{ env.DOCKER_REGISTRY }}/${{ secrets.DOCKER_USERNAME }}/${{ env.IMAGE_NAME }}:buildcache,mode=max

  deploy:
    needs: build-and-push
    runs-on: self-hosted
    environment:
      name: staging
      url: https://staging.yourdomain.com

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Copy configuration files
        run: |
          sudo mkdir -p /opt/{PROJECT_NAME}-stack/staging
          sudo cp wordpress/functions.php /opt/{PROJECT_NAME}-stack/staging/
          sudo chown -R runner:runner /opt/{PROJECT_NAME}-stack/staging

      - name: Deploy application
        run: |
          APP_DIR="/opt/{PROJECT_NAME}-stack/staging"
          export REACT_IMAGE="${{ secrets.DOCKER_USERNAME }}/${{ env.IMAGE_NAME }}:staging"
          export MYSQL_USER="${{ secrets.MYSQL_USER }}"
          export MYSQL_PASS="${{ secrets.MYSQL_PASSWORD }}"
          export MYSQL_DB="${{ secrets.MYSQL_DATABASE_STAGING }}"

          sudo mkdir -p $APP_DIR
          cd $APP_DIR

          # Create docker-compose.yml
          sudo tee docker-compose.yml > /dev/null <<EOF
          version: '3.8'
          services:
            react-app:
              image: $REACT_IMAGE
              container_name: {PROJECT_NAME}_react_staging
              ports:
                - "4200:80"
              restart: unless-stopped
              logging:
                driver: "json-file"
                options:
                  max-size: "10m"
                  max-file: "3"
              deploy:
                resources:
                  limits:
                    cpus: '1.0'
                    memory: 512M
                  reservations:
                    cpus: '0.25'
                    memory: 128M
              healthcheck:
                test: ["CMD", "curl", "-f", "http://localhost:80/health"]
                interval: 30s
                timeout: 10s
                retries: 3
                start_period: 40s
              networks:
                - {PROJECT_NAME}-staging-net

            wordpress:
              image: wordpress:6.4.3
              container_name: {PROJECT_NAME}_wordpress_staging
              ports:
                - "4300:80"
              restart: unless-stopped
              logging:
                driver: "json-file"
                options:
                  max-size: "10m"
                  max-file: "3"
              deploy:
                resources:
                  limits:
                    cpus: '2.0'
                    memory: 1G
                  reservations:
                    cpus: '0.5'
                    memory: 256M
              environment:
                WORDPRESS_DB_HOST: "YOUR_SERVER_IP"
                WORDPRESS_DB_USER: $MYSQL_USER
                WORDPRESS_DB_PASSWORD: $MYSQL_PASS
                WORDPRESS_DB_NAME: $MYSQL_DB
                WORDPRESS_CONFIG_EXTRA: |
                  define('WP_HOME', 'https://api-staging.yourdomain.com');
                  define('WP_SITEURL', 'https://api-staging.yourdomain.com');
                  define('FORCE_SSL_ADMIN', true);
              volumes:
                - {PROJECT_NAME}_staging_wp_uploads:/var/www/html/wp-content/uploads
                - {PROJECT_NAME}_staging_wp_plugins:/var/www/html/wp-content/plugins
                - {PROJECT_NAME}_staging_wp_themes:/var/www/html/wp-content/themes
                - ./functions.php:/var/www/html/wp-content/themes/twentytwentyfive/functions.php
              healthcheck:
                test: ["CMD", "curl", "-f", "http://localhost:80"]
                interval: 30s
                timeout: 10s
                retries: 3
                start_period: 60s
              networks:
                - {PROJECT_NAME}-staging-net

          networks:
            {PROJECT_NAME}-staging-net:
              driver: bridge

          volumes:
            {PROJECT_NAME}_staging_wp_uploads:
            {PROJECT_NAME}_staging_wp_plugins:
            {PROJECT_NAME}_staging_wp_themes:
          EOF

          # Backup current state
          BACKUP_DIR="/opt/backups/{PROJECT_NAME}/staging"
          BACKUP_TIMESTAMP=$(date +%Y%m%d-%H%M%S)
          mkdir -p $BACKUP_DIR

          if docker ps | grep -q "{PROJECT_NAME}_react_staging"; then
            CURRENT_IMAGE=$(docker inspect {PROJECT_NAME}_react_staging --format='{{.Config.Image}}' 2>/dev/null || echo "")
            if [ -n "$CURRENT_IMAGE" ]; then
              echo "$CURRENT_IMAGE" > $BACKUP_DIR/last_known_good_image.txt
            fi
          fi

          # Deploy
          docker compose -p {PROJECT_NAME}-staging down 2>/dev/null || true
          docker compose -p {PROJECT_NAME}-staging pull
          docker compose -p {PROJECT_NAME}-staging up -d --force-recreate

          # Health checks
          sleep 30
          
          if ! curl -f -s http://localhost:4200/ > /dev/null 2>&1; then
            echo "❌ Deployment failed - React app not responding"
            exit 1
          fi

          if ! curl -f -s http://localhost:4300/ > /dev/null 2>&1; then
            echo "❌ Deployment failed - WordPress not responding"
            exit 1
          fi

          echo "✅ Deployment successful!"
          docker ps | grep {PROJECT_NAME}
```

#### Step 8.2: Create Production Workflow

Create `.github/workflows/deploy-production.yml`:

**(Same structure as staging, but change:**
- Branch: `production`
- Ports: `4201` and `4301`
- URLs: `yourdomain.com` and `api.yourdomain.com`
- Container names: `{PROJECT_NAME}_react_app` and `{PROJECT_NAME}_wordpress`
- Image tag: `latest` instead of `staging`
- Database: `MYSQL_DATABASE_PRODUCTION`
- Volumes: `{PROJECT_NAME}_prod_wp_*`

---

### PHASE 9: GITHUB SECRETS CONFIGURATION

#### Step 9.1: Add Repository Secrets

Go to: **GitHub Repository → Settings → Secrets and variables → Actions → New repository secret**

Add these secrets:

```
DOCKER_USERNAME=your_dockerhub_username
DOCKER_PASSWORD=your_dockerhub_password_or_token

MYSQL_USER=dbuser
MYSQL_PASSWORD=your_strong_password
MYSQL_DATABASE_STAGING={PROJECT_NAME}_staging
MYSQL_DATABASE_PRODUCTION={PROJECT_NAME}_production
MYSQL_ROOT_PASSWORD=your_root_password

# Optional
SLACK_WEBHOOK_URL=your_slack_webhook_url
DISCORD_WEBHOOK_URL=your_discord_webhook_url
```

#### Step 9.2: Configure Environment Protection (Optional)

Go to: **GitHub Repository → Settings → Environments**

Create two environments:
1. **staging** - No protection rules needed
2. **production** - Add protection rules:
   - Required reviewers
   - Wait timer (e.g., 5 minutes)
   - Deployment branches: only `production` branch

---

### PHASE 10: MONITORING & MAINTENANCE SCRIPTS

#### Step 10.1: Create Disk Monitoring Script

```bash
sudo nano /opt/scripts/monitor-disk.sh
```

```bash
#!/bin/bash
THRESHOLD=80
CURRENT=$(df -h / | grep / | awk '{print $5}' | sed 's/%//g')

if [ "$CURRENT" -gt "$THRESHOLD" ]; then
  echo "⚠️ Disk usage is at ${CURRENT}%"
  docker image prune -a -f
  find /opt/backups -type f -name "*.sql" -mtime +7 -delete
  find /opt/backups -type f -name "*.yml" -mtime +7 -delete
fi
```

```bash
sudo chmod +x /opt/scripts/monitor-disk.sh
```

#### Step 10.2: Create Container Health Monitoring

```bash
sudo nano /opt/scripts/monitor-containers.sh
```

```bash
#!/bin/bash

check_container() {
  local container_name=$1
  local project_dir=$2
  local compose_project=$3
  
  if ! docker ps | grep -q "$container_name.*Up"; then
    echo "❌ $container_name is down! Attempting restart..."
    cd $project_dir
    docker compose -p $compose_project up -d
  fi
}

# Check staging
check_container "{PROJECT_NAME}_react_staging" "/opt/{PROJECT_NAME}-stack/staging" "{PROJECT_NAME}-staging"
check_container "{PROJECT_NAME}_wordpress_staging" "/opt/{PROJECT_NAME}-stack/staging" "{PROJECT_NAME}-staging"

# Check production
check_container "{PROJECT_NAME}_react_app" "/opt/{PROJECT_NAME}-stack/production" "{PROJECT_NAME}-production"
check_container "{PROJECT_NAME}_wordpress" "/opt/{PROJECT_NAME}-stack/production" "{PROJECT_NAME}-production"
```

```bash
sudo chmod +x /opt/scripts/monitor-containers.sh
```

#### Step 10.3: Add to Crontab

```bash
crontab -e
```

Add these lines:

```cron
# Disk monitoring - every hour
0 * * * * /opt/scripts/monitor-disk.sh >> /var/log/{PROJECT_NAME}/disk-monitor.log 2>&1

# Container health - every 5 minutes
*/5 * * * * /opt/scripts/monitor-containers.sh >> /var/log/{PROJECT_NAME}/container-monitor.log 2>&1

# SSL renewal - twice daily
0 0,12 * * * certbot renew --quiet --post-hook "systemctl reload nginx"
```

---

### PHASE 11: FIRST DEPLOYMENT

#### Step 11.1: Push to Staging

```bash
# In your local repository
git checkout -b staging
git push origin staging
```

Watch the GitHub Actions workflow run and verify:
- Build completes successfully
- Deployment succeeds
- Health checks pass
- Site is accessible at https://staging.yourdomain.com

#### Step 11.2: Test Staging

```bash
# SSH to server
ssh root@YOUR_SERVER_IP

# Check containers
docker ps | grep {PROJECT_NAME}

# Check logs
docker logs {PROJECT_NAME}_react_staging
docker logs {PROJECT_NAME}_wordpress_staging

# Test endpoints
curl http://localhost:4200/
curl http://localhost:4300/
```

#### Step 11.3: Deploy to Production

```bash
# In your local repository
git checkout -b production
git merge staging
git push origin production
```

Watch the workflow and verify production deployment.

---

### PHASE 12: POST-DEPLOYMENT VERIFICATION

#### Step 12.1: Verify All Services

```bash
# Check all containers
docker ps -a

# Check Nginx
sudo systemctl status nginx
sudo nginx -t

# Check SSL certificates
sudo certbot certificates

# Check disk space
df -h

# Check logs
tail -f /var/log/nginx/access.log
tail -f /var/log/nginx/error.log
```

#### Step 12.2: Test Websites

Visit these URLs in browser:
- ✅ https://staging.yourdomain.com
- ✅ https://api-staging.yourdomain.com
- ✅ https://yourdomain.com
- ✅ https://api.yourdomain.com

Check for:
- ✅ Valid SSL certificate (green padlock)
- ✅ No mixed content warnings
- ✅ React app loads correctly
- ✅ WordPress API responds

#### Step 12.3: Test Rollback

```bash
# Manually trigger a rollback to test the mechanism
cd /opt/{PROJECT_NAME}-stack/production
BACKUP_DIR="/opt/backups/{PROJECT_NAME}/production"

if [ -f "$BACKUP_DIR/last_known_good_image.txt" ]; then
  ROLLBACK_IMAGE=$(cat $BACKUP_DIR/last_known_good_image.txt)
  echo "Would rollback to: $ROLLBACK_IMAGE"
fi
```

---

## 📋 COMPLETE CHECKLIST

### Server Setup
- [ ] Ubuntu server provisioned
- [ ] SSH access configured
- [ ] Docker installed
- [ ] Docker Compose installed
- [ ] Nginx installed
- [ ] Certbot installed
- [ ] Firewall configured
- [ ] GitHub Actions runner installed

### Directory Structure
- [ ] Project directories created
- [ ] Backup directories created
- [ ] Scripts directory created
- [ ] Log directories created
- [ ] Permissions set correctly

### Database
- [ ] MySQL installed/configured
- [ ] Staging database created
- [ ] Production database created
- [ ] Database users created
- [ ] Permissions granted

### Nginx & SSL
- [ ] Staging Nginx config created
- [ ] Production Nginx config created
- [ ] Sites enabled
- [ ] SSL certificates obtained
- [ ] Auto-renewal tested
- [ ] HTTPS redirect working

### GitHub Repository
- [ ] Dockerfile created
- [ ] nginx.conf created
- [ ] functions.php created
- [ ] Staging workflow created
- [ ] Production workflow created
- [ ] Secrets configured
- [ ] Environments configured

### Monitoring
- [ ] Disk monitoring script created
- [ ] Container health script created
- [ ] Cron jobs configured
- [ ] Log rotation working

### Deployment
- [ ] Staging deployed successfully
- [ ] Staging tested and verified
- [ ] Production deployed successfully
- [ ] Production tested and verified
- [ ] Rollback tested

---

## 🎯 CUSTOMIZATION TEMPLATE

**Replace these placeholders throughout:**

| Placeholder | Example | Your Value |
|------------|---------|------------|
| `{PROJECT_NAME}` | advocate | __________ |
| `YOUR_SERVER_IP` | 168.231.103.17 | __________ |
| `yourdomain.com` | srskannan.com | __________ |
| `staging.yourdomain.com` | beta.srskannan.com | __________ |
| `api.yourdomain.com` | api.srskannan.com | __________ |
| `api-staging.yourdomain.com` | betaapi.srskannan.com | __________ |
| `YOUR_ORG/YOUR_REPO` | Jeevan-Tech/advocate_react | __________ |

---

## 🆘 TROUBLESHOOTING

### Issue: Containers won't start

```bash
# Check logs
docker logs {PROJECT_NAME}_react_staging
docker logs {PROJECT_NAME}_wordpress_staging

# Check compose file
cd /opt/{PROJECT_NAME}-stack/staging
cat docker-compose.yml

# Try manual start
docker compose -p {PROJECT_NAME}-staging up
```

### Issue: SSL certificate fails

```bash
# Check DNS
nslookup yourdomain.com

# Check Nginx config
sudo nginx -t

# Try manual certificate
sudo certbot certonly --nginx -d yourdomain.com
```

### Issue: GitHub Actions fails

```bash
# Check runner status
cd ~/actions-runner
sudo ./svc.sh status

# Check runner logs
journalctl -u actions.runner.*
```

### Issue: Database connection fails

```bash
# Test MySQL connection
mysql -u dbuser -p -h localhost

# Check MySQL status
sudo systemctl status mysql

# Check MySQL logs
sudo tail -f /var/log/mysql/error.log
```

---

## 📞 SUPPORT & RESOURCES

- **Docker Documentation:** https://docs.docker.com
- **Nginx Documentation:** https://nginx.org/en/docs/
- **Let's Encrypt:** https://letsencrypt.org/docs/
- **GitHub Actions:** https://docs.github.com/en/actions

---

**Created:** February 2, 2026  
**Version:** 1.0  
**Estimated Setup Time:** 2-3 hours  
**Difficulty:** Intermediate
