# SwaadSetu Deployment Guide

## 1. Environment Variables

Copy `.env.example` to `.env` and configure:

- `NODE_ENV=production`
- `DATABASE_URL` pointing to a managed MySQL 8.4 LTS instance with TLS enabled.
- Strong random secrets (`openssl rand -hex 32`) for:
  - `JWT_ACCESS_SECRET`
  - `JWT_REFRESH_SECRET`
  - `TABLE_SESSION_SECRET`
  - `OTP_HMAC_SECRET`
  - `CSRF_SECRET`
- `CORS_ORIGIN` set to your exact production web origin (e.g., `https://app.yourdomain.com`).
- `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`, and `NEXT_PUBLIC_APP_URL` set to public HTTPS URLs.
- **OTP in Production**: Set `OTP_MODE=sms` and wire a production SMS provider adapter (`SMS_PROVIDER`, `SMS_PROVIDER_API_KEY`, `SMS_PROVIDER_SENDER_ID`).
- **Online Payments (Optional)**: Keep `ONLINE_PAYMENTS_ENABLED=false` for Cash-at-Counter only, or configure your payment provider credentials and `PAYMENT_WEBHOOK_SECRET` (standard payment gateway transaction charges apply per provider agreement).

## 2. Database Setup

```bash
npm run db:generate
npm run db:migrate:deploy
```

Do **not** run `npm run db:seed` in production.

## 3. Build & Run

```bash
npm run build
# Start API server
npm run start --workspace=@swaadsetu/api
# Start Next.js frontend
npm run start --workspace=@swaadsetu/web
```

## 4. Production Checklist

- [ ] HTTPS/TLS termination configured via reverse proxy (Nginx / Caddy / Cloud Load Balancer) with WebSocket upgrade headers enabled for Socket.IO.
- [ ] All secrets rotated from development placeholders.
- [ ] `OTP_MODE=sms` configured with live SMS provider credentials (or OTP disabled per restaurant settings).
- [ ] Automated daily MySQL backups enabled.
- [ ] Persistent object/volume storage mounted for `UPLOAD_DIR` if staff upload custom dish photos.
