# SwaadSetu Production Deployment Guide (Railway)

SwaadSetu consists of three coordinated services that run cleanly inside a single **Railway** project:

1. **MySQL 8 Database** (`MySQL` Railway service)
2. **SwaadSetu API & Socket.IO Server** ([`Dockerfile.api`](../Dockerfile.api))
3. **SwaadSetu Web Frontend (Next.js 15)** ([`Dockerfile.web`](../Dockerfile.web))

---

## Step 1: Create the Railway Project & MySQL Database

1. Push the latest `main` branch to GitHub (`git push origin main`).
2. In [Railway](https://railway.app/), create a **New Project** -> **Database** -> **Add MySQL**.
3. Open the MySQL service **Variables** tab and note the generated `MYSQL_URL` (private/public connection string).

---

## Step 2: Deploy the API Service (`Dockerfile.api`)

1. Inside the same Railway project, click **+ Create** -> **GitHub Repo** -> select `SwaadSetu`.
2. Open **Settings**:
   - **Service Name:** `swaadsetu-api`
   - **Builder:** Dockerfile
   - **Dockerfile Path:** `Dockerfile.api`
   - **Healthcheck Path:** `/health`
3. Attach a **Railway Volume** mounted at `/app/uploads` (so restaurant-uploaded food photos survive redeploys).
4. Generate a public domain under **Settings -> Networking -> Generate Domain** (for example: `https://swaadsetu-api-production.up.railway.app`).
5. Set the API service **Variables**:
   - `NODE_ENV=production`
   - `DATABASE_URL=${{MySQL.MYSQL_URL}}`
   - `API_URL=https://<your-api-domain>.up.railway.app`
   - `CORS_ORIGIN=https://<your-web-domain>.up.railway.app` _(set right after creating the Web service in Step 3)_
   - `UPLOAD_DIR=/app/uploads`
   - `OTP_MODE=sms` _(or disable OTP per restaurant settings in `/restaurant/settings` if no SMS provider is attached yet)_
   - `ONLINE_PAYMENTS_ENABLED=false`
   - Generate 5 unique 64-char hex secrets (`openssl rand -hex 32`) for:
     - `JWT_ACCESS_SECRET`
     - `JWT_REFRESH_SECRET`
     - `TABLE_SESSION_SECRET`
     - `OTP_HMAC_SECRET`
     - `CSRF_SECRET`

> On startup, `Dockerfile.api` automatically runs `npx prisma migrate deploy` and binds to Railway's injected `PORT`. Cross-subdomain `SameSite=None; Secure` cookies activate automatically when `API_URL` and `CORS_ORIGIN` use separate HTTPS domains.

---

## Step 3: Deploy the Web Frontend (`Dockerfile.web`)

1. Click **+ Create** -> **GitHub Repo** -> select `SwaadSetu` again.
2. Open **Settings**:
   - **Service Name:** `swaadsetu-web`
   - **Builder:** Dockerfile
   - **Dockerfile Path:** `Dockerfile.web`
3. Generate a public domain under **Settings -> Networking -> Generate Domain** (for example: `https://swaadsetu-web-production.up.railway.app`).
4. Set the Web service **Variables** _(required at build time by Next.js)_:
   - `NODE_ENV=production`
   - `NEXT_PUBLIC_API_URL=https://<your-api-domain>.up.railway.app`
   - `NEXT_PUBLIC_SOCKET_URL=https://<your-api-domain>.up.railway.app`
   - `NEXT_PUBLIC_APP_URL=https://<your-web-domain>.up.railway.app`
5. Go back to `swaadsetu-api` **Variables**, set `CORS_ORIGIN=https://<your-web-domain>.up.railway.app`, and redeploy both services once so `NEXT_PUBLIC_*` and `CORS_ORIGIN` match each other cleanly.

---

## Step 4: Create Your Production Super Admin

Do **not** run `npm run db:seed` in production. Instead, run the production bootstrap script once inside the `swaadsetu-api` shell (`railway run` or Railway CLI):

```bash
SUPER_ADMIN_EMAIL="admin@yourdomain.com" \
SUPER_ADMIN_PASSWORD="ReplaceWithStrongPassword!2026" \
npx tsx scripts/create-super-admin.ts
```

Sign in at `https://<your-web-domain>.up.railway.app/login` -> **Platform Super-Admin** (`/platform-admin`) to approve newly registered restaurants!

---

## Production Hardening Checklist

- [ ] `NODE_ENV=production` enabled on both `swaadsetu-api` and `swaadsetu-web`.
- [ ] All 5 cryptographic secrets rotated from development defaults.
- [ ] `CORS_ORIGIN` strictly matches your exact HTTPS frontend URL.
- [ ] Persistent volume mounted at `/app/uploads` for uploaded menu imagery.
- [ ] Daily automated MySQL backups enabled in Railway.
- [ ] `OTP_MODE=sms` configured with live SMS provider keys (or OTP toggled per tenant).
