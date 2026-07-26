# Payroll Client - Staging Deployment Guide

## 🎯 Overview

This guide covers the staging deployment setup for the Payroll Client React application.

- **Staging URL**: https://stagingpayroll.techverseindia.com
- **API URL**: https://stagingpayrollapi.techverseindia.com
- **Node Version**: 22.16.0
- **Branch**: `staging`
- **Port**: 6110

---

## 📋 Prerequisites

### Server Requirements
- Ubuntu 20.04/22.04 server
- Docker and Docker Compose installed
- Nginx installed
- GitHub Actions self-hosted runner configured
- Minimum 2GB RAM, 20GB disk space

### Domain Configuration
- DNS A record: `stagingpayroll.techverseindia.com` → Server IP
- SSL certificate (Let's Encrypt)

### GitHub Secrets

Configure these secrets in **GitHub Repository → Settings → Secrets and variables → Actions**:

```
DOCKER_USERNAME=your_dockerhub_username
DOCKER_PASSWORD=your_dockerhub_password_or_token

STAGING_URL=https://stagingpayroll.techverseindia.com
STAGING_API_URL=https://stagingpayrollapi.techverseindia.com
```

**See [GITHUB-SECRETS.md](GITHUB-SECRETS.md) for detailed instructions.**

---

## 🚀 Quick Start

### 1. Server Setup

```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Install Nginx
sudo apt install nginx certbot python3-certbot-nginx -y

# Create directories
sudo mkdir -p /opt/payroll-stack/staging
sudo mkdir -p /opt/backups/payroll/staging
```

### 2. Configure Nginx

Create `/etc/nginx/sites-available/payroll-staging`:

```nginx
server {
    listen 80;
    server_name stagingpayroll.techverseindia.com;

    location / {
        proxy_pass http://localhost:6110;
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
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/payroll-staging /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 3. Setup SSL

```bash
sudo certbot --nginx -d stagingpayroll.techverseindia.com
```

### 4. Deploy

```bash
# Push to staging branch
git checkout -b staging
git push origin staging
```

GitHub Actions will automatically build and deploy!

---

## 🏗️ Architecture

### Docker Configuration

**Dockerfile** (Multi-stage build):
- **Stage 1**: Build with Node 22.16.0
- **Stage 2**: Serve with Nginx Alpine

**Features**:
- ✅ Health checks at `/health`
- ✅ Gzip compression
- ✅ Security headers
- ✅ Optimized caching
- ✅ Small image size (~50MB)

### GitHub Actions Workflow

**Triggers**: Push to `staging` branch

**Jobs**:
1. **build-and-push**: Builds Docker image and pushes to Docker Hub
2. **deploy**: Deploys to self-hosted runner with health checks and rollback

**Production-Grade Features**:
- ✅ Automatic restart: `unless-stopped`
- ✅ Health checks with retries
- ✅ Logging: 10MB max, 3 files
- ✅ Resource limits: 1 CPU, 512MB RAM
- ✅ Automatic rollback on failure
- ✅ Pre-deployment backups
- ✅ Post-deployment verification

---

## 🔧 Configuration

### Environment Variables

Set in workflow build args:
- `REACT_APP_API_BASE_URL`: https://stagingpayrollapi.techverseindia.com
- `REACT_APP_VERSION`: Git commit SHA

### Resource Limits

```yaml
deploy:
  resources:
    limits:
      cpus: '1.0'
      memory: 512M
    reservations:
      cpus: '0.25'
      memory: 128M
```

### Logging

```yaml
logging:
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"
```

---

## 📊 Monitoring

### Check Container Status

```bash
# View running containers
docker ps | grep payroll

# View logs
docker logs payroll_react_staging --tail 100 -f

# Check health
curl http://localhost:4200/health
```

### Health Check Endpoint

```bash
curl https://stagingpayroll.techverseindia.com/health
# Response: healthy
```

### Resource Usage

```bash
docker stats payroll_react_staging
```

---

## 🆘 Troubleshooting

### Container Won't Start

```bash
# Check logs
docker logs payroll_react_staging

# Check docker-compose
cd /opt/payroll-stack/staging
cat docker-compose.yml

# Restart manually
docker compose -p payroll-staging restart
```

### 502 Bad Gateway

```bash
# Verify container is running
docker ps | grep payroll_react_staging

# Check Nginx config
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

### Deployment Failed

```bash
# Check GitHub Actions logs
# Go to: Repository → Actions → Latest workflow run

# Check backup
cat /opt/backups/payroll/staging/last_known_good_image.txt

# Manual rollback
cd /opt/payroll-stack/staging
ROLLBACK_IMAGE=$(cat /opt/backups/payroll/staging/last_known_good_image.txt)
sed -i "s|image: .*payroll-react.*|image: $ROLLBACK_IMAGE|g" docker-compose.yml
docker compose -p payroll-staging up -d --force-recreate
```

### Health Check Failing

```bash
# Test health endpoint
curl http://localhost:4200/health

# Check nginx config inside container
docker exec payroll_react_staging cat /etc/nginx/conf.d/default.conf

# Check if app is built correctly
docker exec payroll_react_staging ls -la /usr/share/nginx/html
```

---

## 🔄 Manual Deployment

If you need to deploy manually:

```bash
cd /opt/payroll-stack/staging

# Pull latest image
docker compose -p payroll-staging pull

# Restart containers
docker compose -p payroll-staging up -d --force-recreate

# Verify
curl http://localhost:4200/health
```

---

## 🧹 Maintenance

### Clean Up Old Images

```bash
docker image prune -a -f
```

### View Backups

```bash
ls -lh /opt/backups/payroll/staging/
```

### Update SSL Certificate

```bash
sudo certbot renew
sudo systemctl reload nginx
```

---

## 📋 Common Commands

```bash
# View all containers
docker ps -a

# View logs
docker logs payroll_react_staging --tail 100 -f

# Restart container
docker restart payroll_react_staging

# Stop container
docker stop payroll_react_staging

# Start container
docker start payroll_react_staging

# Remove container
docker rm -f payroll_react_staging

# Check Nginx status
sudo systemctl status nginx

# Reload Nginx
sudo systemctl reload nginx

# Check SSL certificates
sudo certbot certificates
```

---

## ✅ Verification Checklist

After deployment:

- [ ] Container is running: `docker ps | grep payroll_react_staging`
- [ ] Health check passes: `curl http://localhost:4200/health`
- [ ] App loads locally: `curl http://localhost:4200/`
- [ ] App loads via domain: `https://stagingpayroll.techverseindia.com`
- [ ] SSL certificate is valid
- [ ] Logs are rotating properly
- [ ] Resource limits are applied: `docker stats`

---

## 🔐 Security

### Firewall Rules

```bash
sudo ufw allow 22/tcp   # SSH
sudo ufw allow 80/tcp   # HTTP
sudo ufw allow 443/tcp  # HTTPS
sudo ufw enable
```

### Security Headers

Configured in `nginx.conf`:
- `X-Frame-Options: SAMEORIGIN`
- `X-Content-Type-Options: nosniff`
- `X-XSS-Protection: 1; mode=block`

---

## 📞 Support

- **GitHub Actions**: Check workflow logs in repository
- **Docker Hub**: Verify image availability
- **Backups**: `/opt/backups/payroll/staging/`
- **Logs**: `docker logs payroll_react_staging`

---

**Created**: February 6, 2026  
**Environment**: Staging  
**Node Version**: 22.16.0  
**Deployment**: Automated via GitHub Actions
