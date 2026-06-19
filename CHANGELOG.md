# Changelog

All notable changes to the **EchoTime** project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] - 2026-08-11

### Added
- **Core Time Capsule Engine**:
  - Time-locked memory vault supporting title, letter content, theme selection (`cosmic`, `retro`, `minimal`, `cyberpunk`), custom location, soundscapes, and embedded media (Spotify, YouTube).
  - Multi-recipient dispatch with custom unlock date and immediate notification toggles.
- **Media & File Attachments**:
  - Multi-file attachment uploader (photos, audio, videos, documents up to 100MB per upload).
  - Single-click ZIP archive exporter (`/api/capsules/:id/export`) bundling letter, media files, and future predictions.
- **Gamified Predictions & Teaser Clues**:
  - Future prediction questionnaire with recipient guessing mechanism (`/api/capsules/:id/guess`).
  - Scheduled teaser clues unlocking ahead of the main unlock date.
- **Privacy & Security Controls**:
  - Management token authentication for capsule edition, extension, and deletion.
  - Password lock protection option for vault access.
  - Self-destruct 2-day auto-deletion setting after vault sealing.
  - Anonymous sender mode ("Forever Anonymous" and "Hide Until Unlock").
- **Real-Time Synchronizing & Queueing**:
  - Server-Sent Events (SSE) live updates on `/api/capsules/:id/events`.
  - Dual-mode scheduler: BullMQ background queue with Redis integration and automated in-memory fallback.
- **Production Readiness & Containerization**:
  - Multi-stage Dockerfile with Node.js Alpine base, non-root security context, and health check integration.
  - Docker Compose setups (`docker-compose.yml` and `docker-compose.prod.yml`).
  - `/api/health` system telemetry endpoint with DB connectivity status.
  - Native `node:test` integration test suite.
  - GitHub Actions CI/CD workflows (testing, Docker GHCR publishing, release packaging, and GitHub Pages documentation).
