# Settle

*Money, settled.*

A personal money tracker, built from the same stack as the STLL HAUS business app: see everything coming into and going out of your accounts, and keep an emergency fund, travel fund and savings on track.

Works in the browser on desktop and phone. On a phone, **Add to Home Screen** for an app-like experience.

## What it does

| Page | What you get |
|------|--------------|
| **Overview** | Total across all accounts, money in / out / left over this month, a 6-month in-vs-out chart, fund progress, bills coming up, spending by category, latest transactions |
| **In & out** | Every transaction by month. Filter by account, category, in or out, or search. Sort a transaction into a category in one click and tick “Always use this” to sort that payee automatically from now on |
| **Funds** | Emergency fund, travel fund, savings (add more). Targets, target dates, “put in $X a month to get there”, and for the emergency fund how many months of spending it covers |
| **Coming up** | Regular bills and pay, worked out from your history (weekly, fortnightly, monthly), with the next 30 days listed |
| **Accounts** | Bank accounts, cards and cash. Import CSV statements, or connect Akahu for a live feed |
| **Categories** | Categories, monthly budgets, and the rules that sort transactions automatically |

Money moved between your own accounts (to savings, paying the credit card) is spotted and left out of the in / out totals.

### Funds: two ways to track

- **Its own account**: if a fund lives in its own savings account, link it, and the fund’s balance is that account’s balance.
- **Recorded**: otherwise, record what you put in and take out on the Funds page.

### Getting transactions in

- **CSV**: in internet banking, export transactions as CSV and upload on the Accounts page. ANZ, ASB, BNZ, Kiwibank, Westpac and most other formats work. Re-uploading overlapping files is safe: lines already imported are skipped. Each import can be undone.
- **Akahu** (optional, NZ): create a free personal app at [my.akahu.nz/developers](https://my.akahu.nz/developers), connect your banks, and set `AKAHU_APP_TOKEN` and `AKAHU_USER_TOKEN`. Then use **Sync now** on the Accounts page, or call `/api/cron/akahu-sync` on a schedule with `Authorization: Bearer $CRON_SECRET`. Use either Akahu or CSV for a given account, not both.

## Run it locally

Needs Node 22 and Docker Desktop (running), for a local database only; Railway doesn't use Docker. Then one command does everything:

```bash
npm run setup
```

It creates `.env` (asking for the email and password you'll sign in with), installs packages, starts the database, prepares it, creates your login and starts the app at http://localhost:3000. Run it again any time to start the app; it fixes anything missing along the way. Add `-- --demo` the first time for six months of sample data.

### By hand

Needs Node 22 and PostgreSQL (`docker compose up -d` starts one).

```bash
cp .env.example .env
```

Fill in `DATABASE_URL`, `AUTH_SECRET`, `OWNER_EMAIL` and `OWNER_PASSWORD`, then:

```bash
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Open http://localhost:3000 and sign in with `OWNER_EMAIL` / `OWNER_PASSWORD`.

To try it with six months of sample data first: `SEED_DEMO=1 npm run db:seed` on an empty database.

## Deploy on Railway

1. New project → **PostgreSQL**.
2. **New → GitHub repo** → this repo. Railway builds it with its automatic Node builder, using the settings in `railway.toml`. No Docker needed.
3. On the web service, set variables:

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Reference → Postgres → `DATABASE_URL` |
| `AUTH_SECRET` | output of `openssl rand -base64 32` |
| `OWNER_EMAIL` | your login email |
| `OWNER_PASSWORD` | your password (change it later under Settings, then remove this variable) |
| `AKAHU_APP_TOKEN`, `AKAHU_USER_TOKEN`, `CRON_SECRET` | optional |

4. **Settings → Networking** → generate a domain.

Each start runs migrations, then the seed (creates your login and the starting categories and funds; it never touches your transactions), then the app.

## Deploy on Vercel too

Vercel runs the app; the database stays on Railway. Both copies share the same data.

1. In Railway, open the **Postgres** service → **Variables** and copy **`DATABASE_PUBLIC_URL`** (it contains `proxy.rlwy.net`). Vercel can't reach Railway's private address, so it needs this public one.
2. In Vercel: **Add New → Project** → import this repo. It's detected as Next.js; leave the build settings as they are.
3. Before deploying, add **Environment Variables**:

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | the `DATABASE_PUBLIC_URL` from step 1 |
| `AUTH_SECRET` | the same value as on Railway, or a new random one |
| `OWNER_EMAIL`, `OWNER_PASSWORD`, `OWNER_NAME` | the same as on Railway |

4. Deploy. Vercel runs `npm run vercel-build`, which prepares the database, makes sure your login exists, then builds the app.

Tip: in Vercel → **Settings → Functions**, set the region close to your Railway database's region so pages load faster.

## Development

```bash
npm test      # parser, sorting, transfers, regular payments, fund maths
npm run lint
npm run build
```

Stack: Next.js 16 (App Router, server actions), Prisma 7 + PostgreSQL, NextAuth (email + password), Tailwind 4, Recharts.
