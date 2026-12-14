# Deploying to Vercel

The dashboard is a Next.js App Router app backed by Neon Postgres (via Prisma),
Upstash Redis for webhook rate limits, iron-session for auth, and Shopify's
Admin GraphQL API. Everything runs on Vercel's default Node runtime — no Edge.

## Environment variables

Set these in **Vercel → Project → Settings → Environment Variables** (Production
+ Preview; mirror them in `.env.local` for local dev).

| Name | Notes |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string. Use the **pooled** URL (ends in `-pooler.<region>.aws.neon.tech`). The Prisma Neon adapter in `src/lib/db.ts` activates automatically when the host matches `neon.tech` / `neon.build`. |
| `SHOPIFY_ADMIN_ACCESS_TOKEN` | Admin API token from the custom app install. |
| `SHOPIFY_STORE_DOMAIN` | `your-shop.myshopify.com` (no scheme). Used as the expected `X-Shopify-Shop-Domain`. |
| `SHOPIFY_WEBHOOK_SECRET` | Shopify webhook signing secret. Required — HMAC verify fails closed without it. |
| `SESSION_PASSWORD` | iron-session cookie encryption key. **At least 32 chars**, high-entropy, and **stable across deploys** — rotating it signs every user out. Generate once with `openssl rand -base64 48`. |
| `PUBLIC_WEBHOOK_BASE_URL` | Public HTTPS origin Shopify will hit, e.g. `https://dash.vercel.app`. The webhook registration script appends `/api/webhooks/<topic>`. |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL (per-DB, not the account root). |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token. If either Upstash var is missing the webhook route falls back to an in-memory limiter (fine for `next dev`, useless on serverless — set both in Vercel). |

## First deploy

1. **Create Neon database** (if not done).
   - In Neon, create a project and a database. Copy the **pooled** connection string.
2. **Create Upstash Redis** database.
   - Upstash Console → Create Database → Global, TLS on. Copy the REST URL + token (UI shows them under "REST API").
3. **Create Vercel project.**
   - Import the Git repo. Framework preset auto-detects Next.js.
   - Add all env vars above to Production + Preview.
   - Build command stays the default (`npm run build`, which is `prisma generate && next build`). `postinstall` also runs `prisma generate` as a safety net.
4. **First deploy** — Vercel runs `npm install` (triggers `postinstall` → `prisma generate`) then `npm run build`. Prisma Client is generated into `node_modules/.prisma/client` as part of the build output.
5. **Apply migrations against prod Neon.** Prisma does not auto-migrate on deploy. From your local machine, with `DATABASE_URL` pointed at the production Neon URL:
   ```sh
   npx prisma migrate deploy
   npm run db:seed    # one-time: seeds roles/permissions + the first super-admin
   ```
6. **Register Shopify webhooks against the live URL.**
   - Set `PUBLIC_WEBHOOK_BASE_URL` locally to the Vercel URL (or use Vercel CLI `vercel env pull`).
   - Run:
     ```sh
     npx tsx scripts/register-webhooks.ts
     ```
   - Verify deliveries in the Shopify admin → Settings → Notifications → Webhooks and in the Vercel function logs for `/api/webhooks/[topic]`.

## Runtime pins

Routes that need Node (HMAC + bcryptjs + iron-session) are pinned explicitly:

- `src/app/api/webhooks/[topic]/route.ts` — `runtime = "nodejs"`, `dynamic = "force-dynamic"`.
- `src/app/api/auth/{me,sign-in,sign-out}/route.ts` — same.

`src/middleware.ts` is also pinned `nodejs` (iron-session needs Node APIs).
Everything else inherits Node by default.

## vercel.json

Only one override: the webhook function gets `maxDuration: 10` so a cold start
+ a slow Neon connect + handler work can't trip Vercel's default 10s cap on
Hobby plans. Bump it (Pro: up to 60s) if your handlers grow.

## Local dev

Nothing changes locally — `npm run dev` works as before. Without Upstash env
vars the webhook route logs a warning and uses the in-memory limiter. With a
non-Neon `DATABASE_URL` the Prisma client falls back to the default engine.

## Rotating secrets

- **`SESSION_PASSWORD`**: rotation invalidates all sessions. Expect every user
  to be signed out on the next request.
- **`SHOPIFY_WEBHOOK_SECRET`**: rotate in the Shopify admin and in Vercel in
  lock-step; in-flight deliveries signed with the old secret will 401 until
  Shopify retries with the new one.
