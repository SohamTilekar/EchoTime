# 🏗️ System Architecture

EchoTime is engineered for extreme reliability, zero-overhead memory consumption, and real-time responsiveness.

---

## 🎨 High-Level Architecture Diagram

```text
+-----------------------------------------------------------------------+
|                             CLIENT LAYER                              |
|   HTML5 + Vanilla JS | CSS Glassmorphism UI | Server-Sent Events (SSE) |
+-----------------------------------------------------------------------+
                                    |
                                HTTP / SSE
                                    v
+-----------------------------------------------------------------------+
|                           EXPRESS API SERVER                          |
|   /api/capsules | /api/health | SSE Broadcasts | Multer Uploads       |
+-----------------------------------------------------------------------+
            |                                           |
            v                                           v
+-----------------------+                   +-----------------------+
|  SQLITE DB (WAL MODE) |                   | DUAL QUEUE SCHEDULER  |
|  capsules, media,     |                   | BullMQ + Redis        |
|  teasers, predictions |                   | (Fallback In-Memory)  |
+-----------------------+                   +-----------------------+
```

---

## 🗄️ Database Schema & Storage

EchoTime utilizes **SQLite3** in **Write-Ahead Logging (WAL) mode** for high concurrency and zero-configuration data persistence (`db/echotime.db`).

### Primary Tables
- **`capsules`**: Stores title, theme, sender details, anonymity flags, unlock date, letter text, soundscape choice, management token hash, and passcode.
- **`recipients`**: Multiple contact channels per capsule (Email, Phone, Instagram).
- **`teasers`**: Scheduled milestone clues with title, unlock date, hint text, and attachment media URL.
- **`predictions`**: Questionnaires for recipients to guess before unlock.
- **`guesses`**: Recipient submitted guess answers before vault opening.
- **`media`**: Uploaded file metadata (filename, original name, mimetype, size, URL).

---

## ⚡ Dual Queue Task Scheduler

EchoTime features a fallback scheduler architecture:
1. **Primary Queue (BullMQ + Redis)**: Handles delayed jobs for capsule unlocks, teaser releases, and 2-day auto-deletions when Redis is active.
2. **Fallback Queue (In-Memory `setTimeout`)**: If Redis is offline or disabled (`USE_REDIS=false`), EchoTime automatically registers Javascript event timers without dropping scheduled tasks or throwing crashes.

---

## 📡 Real-Time Server-Sent Events (SSE)

When a recipient views a capsule on `/capsule.html?id=...`, the browser connects to `/api/capsules/:id/events`. When milestone events, unlock dates, or updates occur, the server broadcasts live reload signals directly to connected clients.
