# ⚙️ Environment Configuration Reference

EchoTime reads configuration from environment variables or `.env` file.

---

## 📋 Environment Variables List

| Variable Name | Type | Default Value | Description |
| --- | --- | --- | --- |
| `PORT` | Number | `3000` | HTTP listening port |
| `NODE_ENV` | String | `development` | Environment mode (`development` / `production` / `test`) |
| `EMAIL_PROVIDER` | String | `ethereal` | Email transport mode (`gmail`, `smtp`, `ethereal`, `none`) |
| `SENDER_EMAIL` | String | `""` | Sender email address for outgoing notifications |
| `APP_PASSWORD` | String | `""` | SMTP or Gmail app password |
| `SMTP_HOST` | String | `smtp.gmail.com` | Custom SMTP server hostname |
| `SMTP_PORT` | Number | `587` | Custom SMTP port |
| `REDIS_HOST` | String | `127.0.0.1` | Redis host for BullMQ background processing |
| `REDIS_PORT` | Number | `6379` | Redis server port |
| `USE_REDIS` | String | `true` | Set `false` to disable Redis and force in-memory timer fallback |
