<div align="center">

# ⏳ EchoTime

### Enterprise-Grade Digital Time Capsule & Memory Vault System

[![Node.js CI](https://github.com/echotime/EchoTime/actions/workflows/ci.yml/badge.svg)](https://github.com/echotime/EchoTime/actions/workflows/ci.yml)
[![Docker Publish](https://github.com/echotime/EchoTime/actions/workflows/docker-publish.yml/badge.svg)](https://github.com/echotime/EchoTime/actions/workflows/docker-publish.yml)
[![GitHub Pages Docs](https://github.com/echotime/EchoTime/actions/workflows/deploy-docs.yml/badge.svg)](https://github.com/echotime/EchoTime/actions/workflows/deploy-docs.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
[![Node Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](package.json)
[![Docker Supported](https://img.shields.io/badge/docker-ready-blue.svg)](Dockerfile)

**[📖 Documentation Portal](https://echotime.github.io/EchoTime/)** | **[🐳 Docker Hub / GHCR](https://github.com/echotime/EchoTime/pkgs/container/echotime)** | **[✨ Report Feature](https://github.com/echotime/EchoTime/issues/new?template=feature_request.yml)**

</div>

---

## 🌟 Overview

**EchoTime** is a full-featured, production-ready digital time capsule and memory vault platform. It enables users to encapsulate personal messages, high-resolution multi-media attachments, future prediction questionnaires, teaser clues, and soundscapes behind cryptographic management tokens, password locks, and precise time locks.

Built with a high-concurrency architecture, **EchoTime** combines an Express.js engine, SQLite (WAL mode), real-time Server-Sent Events (SSE), and a dual-engine task scheduler (BullMQ + Redis with automated in-memory fallback).

---

## ✨ Key Features

- **🔐 Cryptographic Time Locks & Password Vaults**: Set exact unlock dates/times. Protect sensitive vaults with custom passcodes and secret management tokens.
- **📁 Multi-Media Attachment Engine**: Upload photos, audio clips, videos, PDFs, and documents (up to 100MB per file) with single-click ZIP archive bundling (`/api/capsules/:id/export`).
- **🎯 Gamified Future Predictions**: Create interactive prediction questionnaires allowing recipients to guess outcomes before the vault unlocks.
- **💡 Teaser Clues**: Schedule teaser clues to release at milestones leading up to the grand unlock.
- **⚡ Dual Queue Scheduler**: High-performance BullMQ background processing queue with Redis integration and seamless automatic in-memory timer fallback if Redis is offline.
- **📡 Real-Time SSE Synchronization**: Live Server-Sent Events push progress, unlocking states, and countdown events directly to connected clients without page refreshes.
- **👤 Anonymous Sender Options**: "Forever Anonymous" and "Hide Sender Until Unlock" privacy controls.
- **📧 Multi-Channel Email Transporters**: Supports Gmail App Passwords, Custom SMTP servers, and Ethereal fallback mode.
- **🐳 Production Ready & Dockerized**: Includes multi-stage Alpine Dockerfiles, Docker Compose, automated health check telemetry (`/api/health`), and CI/CD GitHub Actions pipelines.

---

## 🏗️ System Architecture

```mermaid
graph TD
    Client[📱 Client Browser UI / SSE Listener] -->|HTTP REST / SSE| Express[🚀 Express API Server]
    Express -->|Read / Write| SQLite[(💾 SQLite Database - WAL Mode)]
    Express -->|Upload Storage| Uploads[📁 File Attachments Folder]
    Express -->|Job Dispatch| QueueManager{⚡ Queue Manager}
    QueueManager -->|Primary| Redis[(🔴 Redis / BullMQ Worker)]
    QueueManager -.->|Fallback| InMemory[⏱️ In-Memory Timer Scheduler]
    Redis -->|Trigger Email| Mailer[📧 Nodemailer Transporter]
    InMemory -->|Trigger Email| Mailer
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Node.js**: `v18.0.0` or higher
- **npm**: `v9.0.0` or higher

### Installation Steps

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/echotime/EchoTime.git
   cd EchoTime
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   ```bash
   cp .env.example .env
   ```

4. **Launch Development Server**:
   ```bash
   npm run dev
   ```
   The application will start at `http://localhost:3000`.

---

## 🐳 Docker Deployment

### Option A: Using Docker Compose (Recommended)

Start the EchoTime web container alongside Redis background queue:

```bash
docker-compose up -d --build
```

Access the app at `http://localhost:3000`. Check service health:
```bash
curl http://localhost:3000/api/health
```

To stop containers:
```bash
docker-compose down
```

### Option B: Standalone Docker Container

```bash
# Build Docker image
npm run docker:build

# Run container
npm run docker:run
```

---

## ⚙️ Environment Configuration

Edit your `.env` file to configure production settings:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP listening port |
| `NODE_ENV` | `development` | Environment mode (`development` / `production`) |
| `EMAIL_PROVIDER` | `ethereal` | Email transport mode (`gmail`, `smtp`, `ethereal`, `none`) |
| `SENDER_EMAIL` | `""` | Sender email address |
| `APP_PASSWORD` | `""` | SMTP or Gmail app password |
| `SMTP_HOST` | `smtp.gmail.com` | Custom SMTP host server |
| `SMTP_PORT` | `587` | Custom SMTP port |
| `REDIS_HOST` | `127.0.0.1` | Redis host for BullMQ queue |
| `REDIS_PORT` | `6379` | Redis port |
| `USE_REDIS` | `true` | Set `false` to force in-memory scheduler fallback |

---

## 📡 API Reference Overview

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health telemetry, DB connection check, memory usage & uptime |
| `POST` | `/api/capsules` | Create and seal a new time capsule with attachments |
| `GET` | `/api/capsules/:id` | Fetch public capsule payload (locks hidden before unlock date) |
| `POST` | `/api/capsules/:id/guess` | Submit recipient prediction answer |
| `GET` | `/api/capsules/:id/manage` | Fetch management dashboard data via token |
| `PUT` | `/api/capsules/:id/manage` | Update capsule details, extend unlock date, add attachments |
| `POST` | `/api/capsules/:id/seal` | Seal capsule for 2-day auto-deletion |
| `POST` | `/api/capsules/:id/force-unlock` | Emergency unlock capsule using management token |
| `DELETE` | `/api/capsules/:id/manage` | Delete capsule and purge attached media files |
| `GET` | `/api/capsules/:id/export` | Download complete ZIP bundle of unlocked capsule |
| `GET` | `/api/capsules/:id/events` | Server-Sent Events (SSE) live updates stream |

---

## 🧪 Testing & Quality Assurance

Run the built-in automated test suite using Node's native test runner:

```bash
npm test
```

For linting and code style checks:
```bash
npm run lint
```

---

## 📁 Repository Structure

```
EchoTime/
├── .github/
│   ├── ISSUE_TEMPLATE/       # Structured GitHub issue templates
│   ├── workflows/            # GitHub Actions CI/CD (Test, Docker, Pages, Release)
│   └── PULL_REQUEST_TEMPLATE.md
├── db/
│   ├── database.js           # SQLite prepared statements & WAL initialization
│   └── echotime.db           # SQLite database storage file
├── docs/                     # Interactive GitHub Pages documentation site
│   ├── index.html
│   ├── style.css
│   └── app.js
├── public/                   # Frontend Web Application (HTML5, Vanilla JS, CSS)
│   ├── css/style.css
│   ├── js/app.js, capsule.js, manage.js
│   ├── index.html, capsule.html, manage.html
├── queues/
│   └── capsuleQueue.js       # Dual BullMQ/Redis & In-Memory Timer Scheduler
├── test/
│   └── health.test.js        # Automated API integration test suite
├── uploads/                  # User attachments storage directory
├── .dockerignore
├── .env.example
├── .gitignore
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── Dockerfile
├── LICENSE
├── RELEASING.md
├── SECURITY.md
├── docker-compose.yml
├── docker-compose.prod.yml
├── docker-entrypoint.sh
├── package.json
└── server.js                 # Primary Express server application & SSE hub
```

---

## 📄 Community & Governance

- **[Code of Conduct](CODE_OF_CONDUCT.md)**: Standard Contributor Covenant v2.1.
- **[Contributing Guide](CONTRIBUTING.md)**: Developer setup, branching strategy, and PR checklist.
- **[Security Policy](SECURITY.md)**: Responsible vulnerability disclosure & response SLAs.
- **[Changelog](CHANGELOG.md)**: Version history log.
- **[Release Guide](RELEASING.md)**: Release management procedure.

---

## 📜 License

This project is open-source software licensed under the **[MIT License](LICENSE)**.
