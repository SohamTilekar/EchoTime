# ⏳ EchoTime Documentation

Welcome to the official developer and operator documentation for **EchoTime** — an enterprise-grade digital time capsule and memory vault platform.

> EchoTime enables creators to seal messages, high-resolution multi-media attachments, future prediction questionnaires, teaser clues, and soundscapes behind cryptographic management tokens, password locks, and precise time locks.

---

## 🚀 Key Platform Features

- **🔐 Cryptographic Time Locks & Password Vaults**: Set exact unlock dates/times. Protect sensitive vaults with custom passcodes and secret management tokens.
- **📁 Multi-Media Attachment Engine**: Upload photos, audio clips, videos, PDFs, and documents (up to 100MB per file) with single-click ZIP archive bundling (`/api/capsules/:id/export`).
- **🎯 Gamified Future Predictions**: Create interactive prediction questionnaires allowing recipients to guess outcomes before the vault unlocks.
- **💡 Teaser Clues**: Schedule teaser clues to release at milestones leading up to the grand unlock.
- **⚡ Dual Queue Scheduler**: High-performance BullMQ background processing queue with Redis integration and seamless automatic in-memory timer fallback if Redis is offline.
- **📡 Real-Time SSE Synchronization**: Live Server-Sent Events push progress, unlocking states, and countdown events directly to connected clients without page refreshes.
- **👤 Anonymous Sender Options**: "Forever Anonymous" and "Hide Sender Until Unlock" privacy controls.
- **📧 Multi-Channel Email Transporters**: Supports Gmail App Passwords, Custom SMTP servers, and Ethereal fallback mode.

---

## 📚 Navigation Guide

- [Quickstart Guide](getting-started.md) — Get EchoTime running locally in under 2 minutes.
- [System Architecture](architecture.md) — Dive into database schemas, SSE streaming, and background queueing.
- [Docker & Production Deployment](deployment.md) — Deploy EchoTime using Docker, Docker Compose, Nginx, or cloud providers.
- [Environment Configuration](environment.md) — Complete environment variable reference guide.
- [REST API Reference](api-reference.md) — Complete endpoint documentation with cURL examples.
- [FAQ & Troubleshooting](faq.md) — Common questions and operational guidance.
