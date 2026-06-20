# 🐳 Deployment & Production Guide

This guide details how to deploy **EchoTime** to production using Docker, Docker Compose, systemd, or Nginx reverse proxy servers.

---

## 🐳 Docker Deployment

### 1. Docker Compose (Recommended)
EchoTime provides pre-configured Docker Compose files:

```bash
# Clone the repository
git clone https://github.com/echotime/EchoTime.git
cd EchoTime

# Launch App + Redis background queue
docker-compose up -d --build
```

Check health:
```bash
curl http://localhost:3000/api/health
```

### 2. Production Compose (`docker-compose.prod.yml`)
For hardened production servers with container resource limits and log rotation:
```bash
docker-compose -f docker-compose.prod.yml up -d
```

---

## 🌐 Nginx Reverse Proxy Setup

When running behind Nginx, configure Server-Sent Events (SSE) buffering to ensure live updates push instantly to clients:

```nginx
server {
    listen 80;
    server_name echotime.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Disable buffering for Server-Sent Events (SSE) live updates
    location /api/capsules/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Connection '';
        proxy_buffering off;
        proxy_cache off;
        chunked_transfer_encoding off;
    }
}
```
