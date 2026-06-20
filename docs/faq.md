# ❓ Frequently Asked Questions (FAQ)

---

### Q: Is Redis mandatory for running EchoTime?
**A**: No. If Redis is unavailable, offline, or disabled (`USE_REDIS=false`), EchoTime automatically registers in-memory Javascript event timers without dropping tasks or throwing crashes.

---

### Q: How are database backups handled?
**A**: EchoTime uses SQLite in Write-Ahead Logging (WAL) mode (`db/echotime.db`). You can copy `echotime.db` or create volume snapshots at any time without stopping the server.

---

### Q: What happens to attached media files when a capsule is deleted?
**A**: Calling `/api/capsules/:id/manage` with `DELETE` purges both the database records and the corresponding uploaded files in `uploads/`.

---

### Q: Can I run EchoTime in serverless environments (AWS Lambda / Vercel)?
**A**: EchoTime uses persistent SQLite storage (`better-sqlite3`) and long-lived Server-Sent Events (SSE). It is best deployed as a long-running container (Docker, Railway, Render, Fly.io, VPS).
