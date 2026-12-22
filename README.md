# CodeCity — Every Codebase Has a Living Story

CodeCity transforms real GitHub repositories into interactive 3D living cities, uniting a nature-inspired visual identity (dark forest black, emerald, calm cyan, warm golden highlights) with rigorous software architecture analysis.

## Features

- **Accessible landing and scan experience**: Validated GitHub URL entry, a static 3D city poster while WebGL loads, keyboard-operable FAQ accordions, real scan-stage progress, sample repositories, and a collapsible city legend with a keyboard-accessible file list.
- **Signature ~7s 3D Opening Experience**: Procedural living tree with tapered branches, instanced emerald/gold leaves, and 7 individually animated butterflies flying along curved Bézier trajectories to perch on branches, gliding into the interface via smooth camera dolly (plays on each landing-page visit, Skip button, `prefers-reduced-motion`, mobile-simplified mode, and WebGL SVG fallback).
- **Real GitHub Integration**: Scans public GitHub repositories via `/api/analyze` using the GitHub REST API — fetches metadata, recursive tree, sampled source files, and recent commit diffs. Handles invalid URLs, rate limits, large repositories, empty repos, and private repository authorization errors.
- **Static Analysis & Weighted Debt Scoring**: Computes LOC, estimated cyclomatic complexity, nesting depth, function length, duplication signal, commit churn, bug-fix commit frequency, and relative import dependencies. Normalized configurable weights default to: `30% Complexity + 25% Churn + 20% Size + 15% Bug History + 10% Dependencies`. Reports `Insufficient Data` whenever data is missing.
- **Deterministic Interactive 3D Code City**: Directories become districts with health scores; files become buildings with height = LOC, footprint = complexity/coupling, color = risk, brightness = churn, golden crowns = key hubs, and cyan tubes = cross-district dependency roads.
- **Analytics Dashboard**: Interactive Recharts visualizations (district health comparison, risk distribution donut, commit activity timeline, language breakdown) + risk hotspot table.
- **AI City Architect**: Uses the stable Gemini 3.8 Flash model when configured, clearly labels deterministic local-engine answers when Gemini is unavailable, and applies shared API rate limits.
- **Exportable Reports**: Branded architectural report with one-click PDF export (`window.print()` print stylesheet) and JSON download.
- **Progressive Web App (PWA)**: Valid `manifest.json`, custom PNG icons (`192`, `512`, `apple-touch-icon`), service worker (`public/sw.js`) caching only the app shell/static assets (never private API responses), offline indicator + `/offline` page, `beforeinstallprompt` install button, and iOS Add to Home Screen instructions.
- **Cloud-saved scans**: Signed-in users can load repository scans across devices, keep scan snapshots, compare historical summaries, and delete saved repositories. Guest scans remain in local browser storage.
- **Auth & Database Ready**: Supabase Auth (GitHub/Google OAuth + email/password, confirmation, and password recovery) and PostgreSQL schema with Row Level Security (`supabase/schema.sql`). When Supabase is unconfigured, sign-in is disabled while guest public-repository scans remain available.

## Repository privacy and billing setup

Private scans require GitHub OAuth with the `read:user` scope for sign-in and the broader `repo` scope only when connecting private repositories. Source files are fetched and analyzed transiently on the server and are never persisted. Signed-in scans can save derived repository metrics and snapshots to Supabase; the stored analysis contains no source text. Private analysis is not written to localStorage or the offline/service-worker cache.

Pro and Team use monthly Stripe subscriptions. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`, then run `supabase/schema.sql` in the Supabase SQL Editor. In Stripe, create monthly recurring prices of USD $19 for Pro and USD $49 for Team, then set `STRIPE_SECRET_KEY`, `STRIPE_PRO_PRICE_ID`, and `STRIPE_TEAM_PRICE_ID`. Add a Stripe webhook endpoint at `/api/billing/webhook` for `checkout.session.completed` and `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted`; put its signing secret in `STRIPE_WEBHOOK_SECRET`. Enable customer portal cancellation and payment-method updates in Stripe. Set `NEXT_PUBLIC_APP_URL` to the canonical deployment URL. Subscription status is updated only from signed Stripe webhooks; never expose the service-role or Stripe secret key to the browser.

The report page includes an architecture diagram, measured insights, and a print-ready report. Use **Download PDF** and choose **Save as PDF** in the browser print dialog. Private source code is not included in exported reports.

## Project Structure

```
codecity/
├── public/
│   ├── manifest.json
│   ├── sw.js
│   └── icons/ (icon-192.png, icon-512.png, apple-touch-icon.png, icon-512.svg)
├── supabase/
│   └── schema.sql
├── src/
│   ├── app/
│   │   ├── page.tsx                         # / Landing page + 3D intro
│   │   ├── dashboard/page.tsx               # /dashboard Overview + 3D city + saved cities
│   │   ├── analyze/page.tsx                 # /analyze Multi-stage live scanner
│   │   ├── city/[repositoryId]/page.tsx     # /city/[id] Full interactive 3D city
│   │   ├── analytics/[repositoryId]/page.tsx# /analytics/[id] Recharts dashboard
│   │   ├── assistant/[repositoryId]/page.tsx# /assistant/[id] AI City Architect
│   │   ├── reports/[repositoryId]/page.tsx  # /reports/[id] Printable PDF/JSON report
│   │   ├── settings/page.tsx                # /settings Scoring weights, integrations, PWA
│   │   ├── login/page.tsx                   # /login
│   │   ├── signup/page.tsx                  # /signup
│   │   ├── offline/page.tsx                 # /offline PWA fallback
│   │   └── api/ (analyze, assistant, reports, repositories)
│   ├── components/ (brand, intro, city, charts, layout, pwa, auth, ui)
│   └── lib/ (types, scoring, utils, github, analyzer, layout-engine, ai-architect, demo-data, storage, supabase)
└── .env.example
```

## Installation & Local Development

```bash
cd codecity
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

See `.env.example`:

| Variable | Required | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | Optional | Server-side token raising GitHub rate limits (60 → 5,000 req/hr) |
| `GEMINI_API_KEY` | Optional | Enables Gemini API synthesis for the AI City Architect |
| `GEMINI_MODEL` | Optional | Defaults to the stable `gemini-3.8-flash` |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Enables Supabase Auth & PostgreSQL persistence |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Public Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-side Supabase administrative key |
| `STRIPE_SECRET_KEY` | Optional | Server-side Stripe API secret for subscription checkout and the customer portal |
| `STRIPE_WEBHOOK_SECRET` | Optional | Verifies Stripe subscription webhook events |
| `STRIPE_PRO_PRICE_ID` | Optional | Stripe recurring price ID for the $19/month Pro plan |
| `STRIPE_TEAM_PRICE_ID` | Optional | Stripe recurring price ID for the $49/month Team plan |
| `NEXT_PUBLIC_APP_URL` | Optional | Canonical URL for OAuth redirects |
| `ANALYZE_RATE_LIMIT_PER_MIN` | Optional | Sliding-window rate limit for `/api/analyze` (default `12`) |
| `UPSTASH_REDIS_REST_URL` | Required for assistant/report APIs | Shared Redis REST endpoint for serverless-safe rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | Required for assistant/report APIs | Server-side Upstash Redis REST token |

## Deployment (Vercel + Supabase)

1. Push the repository to GitHub and import it into **Vercel**.
2. Create a **Supabase** project and run `supabase/schema.sql` in the SQL Editor.
3. Enable the **GitHub** (and optional Google) provider under Supabase Authentication. Add `https://<your-domain>/auth/callback` and `http://localhost:3000/auth/callback` to the allowed redirect URLs.
4. Add environment variables from `.env.example` in Vercel Project Settings.
5. Deploy (`npm run build`).

## Testing PWA Functionality

```bash
npm run build
npm run start
```

Open Chrome DevTools → **Application** → verify Manifest, Icons, and Service Worker registration (`sw.js`), then run **Lighthouse** to inspect installability and offline app shell readiness. Note that the service worker registers strictly in production builds so local dev HMR stays fresh.
//complete
