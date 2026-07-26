# Quick Server Setup Checklist
## Fast Reference for New Server Deployment

**Use this for quick setup. See `NEW-SERVER-DEPLOYMENT-GUIDE.md` for detailed instructions.**

---

## ⚡ QUICK SETUP (Copy & Paste Commands)

### 1️⃣ Initial Server Setup (5 minutes)

```bash
# Update system
apt update && apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Install Docker Compose
curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# Install Nginx & Certbot
apt install nginx certbot python3-certbot-nginx ufw -y

# Configure Firewall
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable

# Start services
systemctl enable docker nginx
systemctl start docker nginx
```

---

### 2️⃣ Create Directory Structure (2 minutes)

```bash
# Replace {PROJECT} with your project name
PROJECT="myproject"

mkdir -p /opt/${PROJECT}-stack/{staging,production}
mkdir -p /opt/backups/${PROJECT}/{staging,production}
mkdir -p /opt/scripts
mkdir -p /var/log/${PROJECT}
mkdir -p /var/www/{staging,prod}/${PROJECT}/wp-content/{uploads,plugins,themes}

chown -R $USER:$USER /opt/${PROJECT}-stack
chown -R www-data:www-data /var/www
```

---

### 3️⃣ Setup MySQL (5 minutes)

```bash
# Install MySQL
apt install mysql-server -y
mysql_secure_installation

# Create databases
mysql -u root -p <<EOF
CREATE DATABASE ${PROJECT}_staging;
CREATE DATABASE ${PROJECT}_production;
CREATE USER 'dbuser'@'%' IDENTIFIED BY 'CHANGE_THIS_PASSWORD';
GRANT ALL PRIVILEGES ON ${PROJECT}_staging.* TO 'dbuser'@'%';
GRANT ALL PRIVILEGES ON ${PROJECT}_production.* TO 'dbuser'@'%';
FLUSH PRIVILEGES;
EOF

# Allow Docker connections
sed -i 's/bind-address.*/bind-address = 0.0.0.0/' /etc/mysql/mysql.conf.d/mysqld.cnf
systemctl restart mysql
```

---

### 4️⃣ Configure Nginx (10 minutes)

**Staging Config:**

```bash
cat > /etc/nginx/sites-available/${PROJECT}-staging <<'EOF'
server {
    listen 80;
    server_name staging.YOURDOMAIN.com;
    location / {
        proxy_pass http://localhost:4200;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name api-staging.YOURDOMAIN.com;
    client_max_body_size 100M;
    location / {
        proxy_pass http://localhost:4300;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
```

**Production Config:**

```bash
cat > /etc/nginx/sites-available/${PROJECT}-production <<'EOF'
server {
    listen 80;
    server_name YOURDOMAIN.com www.YOURDOMAIN.com;
    location / {
        proxy_pass http://localhost:4201;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name api.YOURDOMAIN.com;
    client_max_body_size 100M;
    location / {
        proxy_pass http://localhost:4301;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
```

**Enable Sites:**

```bash
ln -s /etc/nginx/sites-available/${PROJECT}-staging /etc/nginx/sites-enabled/
ln -s /etc/nginx/sites-available/${PROJECT}-production /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
```

---

### 5️⃣ Setup SSL (5 minutes)

```bash
# Staging
certbot --nginx -d staging.YOURDOMAIN.com -d api-staging.YOURDOMAIN.com

# Production
certbot --nginx -d YOURDOMAIN.com -d www.YOURDOMAIN.com -d api.YOURDOMAIN.com

# Test auto-renewal
certbot renew --dry-run
```

---

### 6️⃣ Install GitHub Actions Runner (10 minutes)

```bash
# Create runner directory
mkdir -p ~/actions-runner && cd ~/actions-runner

# Download (check GitHub for latest version)
curl -o actions-runner-linux-x64-2.311.0.tar.gz -L \
  https://github.com/actions/runner/releases/download/v2.311.0/actions-runner-linux-x64-2.311.0.tar.gz
tar xzf ./actions-runner-linux-x64-2.311.0.tar.gz

# Configure (get token from GitHub: Repo → Settings → Actions → Runners)
./config.sh --url https://github.com/YOUR_ORG/YOUR_REPO --token YOUR_TOKEN

# Install as service
sudo ./svc.sh install
sudo ./svc.sh start

# Grant permissions
sudo usermod -aG docker runner
```

**Add to sudoers:**

```bash
sudo visudo
# Add this line:
runner ALL=(ALL) NOPASSWD: /usr/bin/docker, /usr/bin/docker-compose, /bin/mkdir, /bin/cp, /bin/chown, /usr/bin/tee
```

---

### 7️⃣ Setup Monitoring Scripts (5 minutes)

**Disk Monitor:**

```bash
cat > /opt/scripts/monitor-disk.sh <<'EOF'
#!/bin/bash
THRESHOLD=80
CURRENT=$(df -h / | grep / | awk '{print $5}' | sed 's/%//g')
if [ "$CURRENT" -gt "$THRESHOLD" ]; then
  echo "⚠️ Disk usage is at ${CURRENT}%"
  docker image prune -a -f
  find /opt/backups -type f -name "*.sql" -mtime +7 -delete
  find /opt/backups -type f -name "*.yml" -mtime +7 -delete
fi
EOF

chmod +x /opt/scripts/monitor-disk.sh
```

**Container Monitor:**

```bash
cat > /opt/scripts/monitor-containers.sh <<'EOF'
#!/bin/bash
PROJECT="YOURPROJECT"

check_container() {
  if ! docker ps | grep -q "$1.*Up"; then
    echo "❌ $1 is down! Restarting..."
    cd $2 && docker compose -p $3 up -d
  fi
}

check_container "${PROJECT}_react_staging" "/opt/${PROJECT}-stack/staging" "${PROJECT}-staging"
check_container "${PROJECT}_wordpress_staging" "/opt/${PROJECT}-stack/staging" "${PROJECT}-staging"
check_container "${PROJECT}_react_app" "/opt/${PROJECT}-stack/production" "${PROJECT}-production"
check_container "${PROJECT}_wordpress" "/opt/${PROJECT}-stack/production" "${PROJECT}-production"
EOF

chmod +x /opt/scripts/monitor-containers.sh
```

**Add to Crontab:**

```bash
crontab -e
# Add these lines:
0 * * * * /opt/scripts/monitor-disk.sh >> /var/log/${PROJECT}/disk-monitor.log 2>&1
*/5 * * * * /opt/scripts/monitor-containers.sh >> /var/log/${PROJECT}/container-monitor.log 2>&1
0 0,12 * * * certbot renew --quiet --post-hook "systemctl reload nginx"
```

---

### 8️⃣ GitHub Secrets (5 minutes)

**Go to:** GitHub Repo → Settings → Secrets and variables → Actions

**Add these secrets:**

```
DOCKER_USERNAME=your_dockerhub_username
DOCKER_PASSWORD=your_dockerhub_token

MYSQL_USER=dbuser
MYSQL_PASSWORD=your_strong_password
MYSQL_DATABASE_STAGING=project_staging
MYSQL_DATABASE_PRODUCTION=project_production
MYSQL_ROOT_PASSWORD=your_root_password
```

---

### 9️⃣ Deploy! (2 minutes)

```bash
# In your local repository

# Deploy to staging
git checkout -b staging
git push origin staging

# Watch GitHub Actions, then deploy to production
git checkout -b production
git merge staging
git push origin production
```

---

## ✅ VERIFICATION CHECKLIST

After deployment, verify:

```bash
# On server
docker ps -a                    # All containers running?
docker logs CONTAINER_NAME      # No errors?
systemctl status nginx          # Nginx running?
certbot certificates            # SSL valid?
df -h                           # Disk space OK?

# In browser
https://staging.YOURDOMAIN.com      # ✅ Loads?
https://api-staging.YOURDOMAIN.com  # ✅ Loads?
https://YOURDOMAIN.com              # ✅ Loads?
https://api.YOURDOMAIN.com          # ✅ Loads?
```

---

## 🔧 COMMON COMMANDS

```bash
# View all containers
docker ps -a

# View logs
docker logs CONTAINER_NAME --tail 100 -f

# Restart container
docker restart CONTAINER_NAME

# Restart all project containers
cd /opt/PROJECT-stack/production
docker compose -p PROJECT-production restart

# Check Nginx config
nginx -t

# Reload Nginx
systemctl reload nginx

# Check SSL certificates
certbot certificates

# Manual SSL renewal
certbot renew

# Check disk space
df -h

# Clean Docker
docker system prune -a
```

---

## 🆘 QUICK TROUBLESHOOTING

| Problem | Solution |
|---------|----------|
| Container won't start | `docker logs CONTAINER_NAME` |
| 502 Bad Gateway | Check if container is running: `docker ps` |
| SSL not working | `certbot certificates` and check DNS |
| Deployment fails | Check GitHub Actions logs |
| Out of disk space | `docker system prune -a` |
| Database connection fails | Check MySQL: `systemctl status mysql` |

---

## 📋 REPLACEMENT CHECKLIST

**Find and replace these in all files:**

- [ ] `{PROJECT}` or `{PROJECT_NAME}` → Your project name
- [ ] `YOURDOMAIN.com` → Your domain
- [ ] `YOUR_SERVER_IP` → Your server IP
- [ ] `YOUR_ORG/YOUR_REPO` → Your GitHub org/repo
- [ ] `CHANGE_THIS_PASSWORD` → Strong passwords
- [ ] Port numbers if different (4200, 4201, 4300, 4301)

---

## 🎯 ESTIMATED TIME

| Phase | Time |
|-------|------|
| Server setup | 5 min |
| Directories | 2 min |
| MySQL | 5 min |
| Nginx | 10 min |
| SSL | 5 min |
| GitHub Runner | 10 min |
| Monitoring | 5 min |
| GitHub Secrets | 5 min |
| Deploy | 2 min |
| **TOTAL** | **~50 min** |

---

## 📞 NEXT STEPS

1. ✅ Complete this checklist
2. ✅ Read `NEW-SERVER-DEPLOYMENT-GUIDE.md` for details
3. ✅ Review `PRODUCTION-GRADE-REVIEW.md` for best practices
4. ✅ Implement `CRITICAL-FIXES.md` recommendations

---

**Created:** February 2, 2026  
**For:** Quick server deployment reference  
**See Also:** NEW-SERVER-DEPLOYMENT-GUIDE.md (detailed version)
