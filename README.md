# Custom Shopify Admin Dashboard

A Next.js (App Router) + TypeScript + Tailwind + shadcn/ui dashboard that talks to the
Shopify Admin GraphQL API (`2026-10`) using the OAuth 2.0 Client Credentials Grant.

## Getting started

1. Copy `.env.example` to `.env.local` and fill in your custom-app credentials:

   ```env
   SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
   SHOPIFY_CLIENT_ID=...
   SHOPIFY_CLIENT_SECRET=...
   SHOPIFY_API_VERSION=2026-10
   ```

2. Install dependencies and start the dev server:

   ```
   npm install
   npm run dev
   ```

3. Visit `http://localhost:3000`. Health check: `GET /api/health` tests the token exchange.

## Modules

- **Dashboard (`/`)** — product status counts, collection count, store locations, low-stock variants.
- **Products (`/products`)** — searchable, filterable, cursor-paginated list with bulk delete and duplicate; `productSet` (`synchronous: true`) create/edit with media uploads, option matrix, variants, SEO and metafields.
- **Inventory (`/inventory`)** — per-location matrix with inline editing. Uses `inventorySetQuantities` with an `@idempotent` key and compare-and-swap. CSV import/export.
- **Collections (`/collections`)** — manual and automated collections using the 2026-07+ composable `sources` model. Rule builder translates the familiar column/relation/condition shape to typed source conditions (`appliedDisjunctively` → `matchType: ANY`).

## Architecture

- All Shopify API calls run server-side (route handlers under `src/app/api/**`). Credentials never reach the browser.
- `src/lib/shopify.ts` caches the access token in server memory and refreshes it five minutes before `expires_in`.
- GraphQL operations live under `src/lib/graphql/` (`products.ts`, `inventory.ts`, `collections.ts`, `uploads.ts`).
- Zod schemas in `src/lib/validators.ts` validate every request. `userErrors` are surfaced as toast notifications.
