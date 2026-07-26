# Payroll Client - Staging Deployment Quick Reference

## 🚀 Quick Deploy

```bash
# 1. Push to staging branch
git checkout -b staging
git push origin staging

# GitHub Actions will automatically deploy!
```

---

## 📋 Required GitHub Secrets

Go to: **Repository → Settings → Secrets and variables → Actions**

```
DOCKER_USERNAME = your_dockerhub_username
DOCKER_PASSWORD = your_dockerhub_token

STAGING_URL = https://stagingpayroll.techverseindia.com
STAGING_API_URL = https://stagingpayrollapi.techverseindia.com
```

**See [GITHUB-SECRETS.md](GITHUB-SECRETS.md) for details.**

---

## 🔧 Server Setup (One-time)

```bash
# 1. Install Docker & Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh && sudo sh get-docker.sh
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 2. Install Nginx
sudo apt install nginx certbot python3-certbot-nginx -y

# 3. Create directories
sudo mkdir -p /opt/payroll-stack/staging
sudo mkdir -p /opt/backups/payroll/staging

# 4. Configure Nginx
sudo tee /etc/nginx/sites-available/payroll-staging > /dev/null <<'EOF'
server {
    listen 80;
    server_name stagingpayroll.techverseindia.com;
    location / {
        proxy_pass http://localhost:6110;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/payroll-staging /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# 5. Setup SSL
sudo certbot --nginx -d stagingpayroll.techverseindia.com

# 6. Install GitHub Actions Runner
# Go to: Repository → Settings → Actions → Runners → New self-hosted runner
# Follow the instructions
```

---

## ✅ Verify Deployment

```bash
# Check container
docker ps | grep payroll_react_staging

# Check health
curl http://localhost:6110/health

# Check logs
docker logs payroll_react_staging --tail 50

# Test app
curl https://stagingpayroll.techverseindia.com
```

---

## 🆘 Quick Troubleshooting

| Issue | Solution |
|-------|----------|
| Container not running | `docker logs payroll_react_staging` |
| 502 Bad Gateway | `docker ps` - check if container is up |
| Health check fails | `curl http://localhost:4200/health` |
| Deployment fails | Check GitHub Actions logs |

---

## 🔄 Manual Commands

```bash
# Restart container
docker restart payroll_react_staging

# View logs
docker logs payroll_react_staging -f

# Manual deploy
cd /opt/payroll-stack/staging
docker compose -p payroll-staging pull
docker compose -p payroll-staging up -d --force-recreate

# Rollback
ROLLBACK_IMAGE=$(cat /opt/backups/payroll/staging/last_known_good_image.txt)
sed -i "s|image: .*payroll-react.*|image: $ROLLBACK_IMAGE|g" docker-compose.yml
docker compose -p payroll-staging up -d --force-recreate
```

---

## 📊 Key Information

- **URL**: https://stagingpayroll.techverseindia.com
- **API**: https://stagingpayrollapi.techverseindia.com
- **Port**: 6110
- **Node**: 22.16.0
- **Branch**: staging
- **Container**: payroll_react_staging
- **Directory**: /opt/payroll-stack/staging
- **Backups**: /opt/backups/payroll/staging

---

## 🎯 Production-Grade Features

✅ Auto-restart on failure  
✅ Health checks every 30s  
✅ Automatic rollback  
✅ Log rotation (10MB, 3 files)  
✅ Resource limits (1 CPU, 512MB)  
✅ Pre-deployment backups  
✅ Zero-downtime deployment  

---

**For detailed guide, see**: [STAGING-DEPLOYMENT.md](STAGING-DEPLOYMENT.md)
