# 🚀 Getting Started with EchoTime

This guide will help you install, configure, and run **EchoTime** on your local machine.

---

## 📋 System Requirements

- **Node.js**: `v18.0.0` or higher (Node 20+ recommended)
- **npm**: `v9.0.0` or higher
- **SQLite3**: Pre-packaged with `better-sqlite3` binding
- **Redis** *(Optional)*: Required only if running BullMQ background queues (EchoTime automatically falls back to in-memory timers if Redis is absent).

---

## 🛠️ Step-by-Step Installation

### 1. Clone the Repository
```bash
git clone https://github.com/echotime/EchoTime.git
cd EchoTime
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Setup Environment Variables
Copy the example environment template:
```bash
cp .env.example .env
```

### 4. Start the Application
For local development with live-reloading:
```bash
npm run dev
```

For production execution:
```bash
npm start
```

Open your browser and navigate to `http://localhost:3000`.

---

## 🧪 Running Automated Tests

EchoTime includes an integration test suite built using Node.js's native `node:test` runner.

To run tests:
```bash
npm test
```

Expected output:
```text
✔ GET /api/health returns 200 OK and health JSON payload
✔ GET / returns HTML index page
ℹ tests 2
ℹ pass 2
```
