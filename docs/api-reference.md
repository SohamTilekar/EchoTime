# 📡 REST API Reference

All requests and responses use standard JSON formatting (except multipart upload endpoints).

---

## 1. System Telemetry & Health

### `GET /api/health`
Returns system health, database connection status, memory usage, and uptime.

**Example Request**:
```bash
curl -X GET http://localhost:3000/api/health
```

**Example Response (200 OK)**:
```json
{
  "status": "healthy",
  "service": "EchoTime Digital Time Capsule",
  "version": "1.0.0",
  "uptime": 342.15,
  "timestamp": "2026-08-12T15:30:00.000Z",
  "database": "ok",
  "memoryUsage": {
    "rss": 45123584,
    "heapTotal": 28459008,
    "heapUsed": 18234120
  }
}
```

---

## 2. Time Capsule Management

### `POST /api/capsules`
Creates and seals a new time capsule. Accepts `multipart/form-data`.

**Form Fields**:
- `title` *(string, required)*: Capsule title
- `senderName` *(string, required)*: Creator name
- `senderContact` *(string, required)*: Creator contact email
- `unlockDate` *(ISO String, required)*: Unlock date & time
- `letter` *(string)*: Written letter content
- `location` *(string)*: Location tag
- `soundscape` *(string)*: Ambient soundscape choice (`none`, `starlight`, `lofi_rain`, `piano`, `vinyl`)
- `recipientsJson` *(JSON array string)*: Recipients list
- `teasersJson` *(JSON array string)*: Teasers list
- `predictionsJson` *(JSON array string)*: Predictions list
- `files` *(binary)*: Multi-file attachments

**Response (200 OK)**:
```json
{
  "success": true,
  "capsuleId": "cap_8f3a1d9c",
  "recipientLink": "http://localhost:3000/capsule.html?id=cap_8f3a1d9c",
  "creatorLink": "http://localhost:3000/manage.html?id=cap_8f3a1d9c&token=mgr_7e2b1a"
}
```

---

### `GET /api/capsules/:id`
Fetches public capsule details. Locked capsules withhold letter text and media URLs until the unlock date.

**Example Request**:
```bash
curl -X GET http://localhost:3000/api/capsules/cap_8f3a1d9c
```

---

### `GET /api/capsules/:id/export`
Generates and downloads a ZIP bundle containing the letter, attached media files, and future predictions text.

**Example Request**:
```bash
curl -O -J http://localhost:3000/api/capsules/cap_8f3a1d9c/export
```
