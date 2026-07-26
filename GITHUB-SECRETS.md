# GitHub Secrets Configuration for Payroll Client Staging

## Required Secrets

Configure these secrets in **GitHub Repository → Settings → Secrets and variables → Actions**:

### Docker Hub Credentials

| Secret Name | Description | Example Value |
|-------------|-------------|---------------|
| `DOCKER_USERNAME` | Docker Hub username | `mycompany` |
| `DOCKER_PASSWORD` | Docker Hub password or access token | `dckr_pat_xxxxx` |

### Staging Environment URLs

| Secret Name | Description | Example Value |
|-------------|-------------|---------------|
| `STAGING_URL` | Staging application URL | `https://stagingpayroll.techverseindia.com` |
| `STAGING_API_URL` | Staging API base URL | `https://stagingpayrollapi.techverseindia.com` |

---

## How to Add Secrets

1. Go to your GitHub repository
2. Click **Settings** → **Secrets and variables** → **Actions**
3. Click **New repository secret**
4. Enter the secret name (e.g., `STAGING_URL`)
5. Enter the secret value (e.g., `https://stagingpayroll.techverseindia.com`)
6. Click **Add secret**
7. Repeat for all required secrets

---

## Port Configuration

The staging environment uses **port 6110** for the React application.

**Nginx Configuration:**
```nginx
server {
    listen 80;
    server_name stagingpayroll.techverseindia.com;
    
    location / {
        proxy_pass http://localhost:6110;
        # ... other proxy settings ...
    }
}
```

---

## Verification

After adding secrets, verify they are set correctly:

1. Go to **Repository → Settings → Secrets and variables → Actions**
2. You should see all 4 secrets listed:
   - ✅ `DOCKER_USERNAME`
   - ✅ `DOCKER_PASSWORD`
   - ✅ `STAGING_URL`
   - ✅ `STAGING_API_URL`

---

## Security Notes

- ✅ Secrets are encrypted and never exposed in logs
- ✅ Only workflow runs can access secrets
- ✅ Secrets can be updated anytime without code changes
- ✅ Use different secrets for staging and production environments

---

**Created**: February 6, 2026  
**Updated**: Port changed to 6110, URLs moved to secrets
