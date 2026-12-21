---
name: ac-create-web-app
description: Guide non-technical builders through planning, structuring, and building a full-stack web app (accounts, dashboards, CRUD data, APIs) with best practices for folder boundaries, security, validation, data integrity, and testing.
---

# ac-create-web-app — Build a Reliable Web App

Use for browser-based apps where users log in, create/edit/save data, collaborate, or use dashboards/workflows. For simple marketing/content sites, use `ac-create-website`. For deep Next.js DAL security, Clean Architecture layering, Drizzle/PgBouncer/Aurora/Supabase pooling, and Better Auth rules, read [best-practices.md](./references/best-practices.md).

## 1. Quick Plain-English Interview
Ask 4–5 short questions (via `ac-plan` rules):
1. **Who uses it & what is the #1 job it does?** (1–2 sentences)
2. **What are the 2–3 core things users do in version 1?** (e.g., create X, edit/filter X, share/export X)
3. **Do users need accounts/login, or roles (admin vs regular user)?**
4. **What data gets saved — and does it need to sync across devices or stay private to one team?**
5. **Any payments, emails, file uploads, or external apps to connect in v1?** (Defer anything non-essential to *Backlog*.)

## 2. Recommended Boring Stack (Portable, Cloud-DB Ready, Low Lock-In)
- **Single-repo full-stack web app:** **Next.js (App Router)** — the exact same foundation as `ac-create-website`, so a website can grow into a web app in place without rewriting pages, layouts, or URLs.
- **Database (standard PostgreSQL by default — zero rewrite when moving to cloud):**
  - Use **PostgreSQL** (`pg` + **Drizzle ORM** `pgTable` schema & versioned SQL migrations — or **Payload CMS** Postgres adapter if upgrading from a Payload site) from day one.
  - Run locally with a tiny `docker-compose.yml` Postgres container in dev; move to **AWS Aurora PostgreSQL**, **Supabase Postgres**, Neon, or any VPS Postgres simply by changing `DATABASE_URL` and running migrations.
  - Talk to cloud Postgres over standard SQL/Drizzle — **never** couple UI/logic to proprietary provider DB SDKs (so switching between Aurora, Supabase, and self-hosted Postgres stays a 1-env-var change).
  - *(Only use **SQLite** if the owner explicitly wants a permanently single-user, single-machine tool that will never move to a separate DB server.)*
- **Login (self-hosted in your own Postgres DB, no third-party auth lock-in):** **Better Auth** or **Auth.js** (or **Payload CMS built-in auth** if Payload is already installed), storing users and sessions directly in Postgres — never hand-roll password hashing or session crypto.
- **Validation:** **Zod** at every form, Server Action, and API route boundary.
- **External services (strictly opt-in & behind adapters):** standard **SMTP** for email, a small `src/data/storage` adapter for uploads (local disk in dev → S3 / R2 / Supabase Storage in cloud), and a hosted processor (e.g., Stripe) *only* if taking card payments.

### Upgrading an Existing `ac-create-website` Project
If the builder already started a Next.js site via `ac-create-website`, **do not start a new repo**: keep `src/app/`, `src/components/`, **`DESIGN.md`**, **`design-tokens.json`**, **`src/styles/tokens.css`**, and `src/components/ui/` intact so the website and web app share one exact design style. Add `src/core/` (business & permission rules) and `src/data/` (Postgres schema, migrations, queries, storage adapter), wire in self-hosted auth (or enable Payload's built-in auth), and update `APP_PLAN.md` + `ARCHITECTURE.md` to protect all existing public pages and the locked style as Do-Not-Break Contracts.

## 3. Web App Best Practices (Bake In From Day 1)
- **Strict layer boundaries:**
  - `src/app/` — Next.js pages, layouts, and thin route/action handlers (no raw SQL or DB queries inside UI components).
  - `src/components/` — reusable visual components shared with any public website pages.
  - `src/core/` — business rules & permissions checks.
  - `src/data/` — database schema, migrations, queries, seed data, and storage adapters.
  - `tests/` — automated checks for core user journeys and permission rules.
- **Security by default:**
  - Check authentication **and** ownership/role authorization on the server for every read/write/delete (never trust hidden UI buttons or client IDs).
  - Validate and sanitize every input on the server; use parameterized queries only.
  - Keep all secrets in server-only `.env` (gitignored); commit a blank `.env.example`. Never expose private keys via `NEXT_PUBLIC_` prefixes.
- **Data integrity & cloud-DB readiness (AWS Aurora / Supabase / VPS):**
  - Read `DATABASE_URL` (plus optional `DIRECT_URL` for migrations when runtime uses PgBouncer / AWS RDS Proxy) strictly from env vars; reuse a singleton connection pool (`pg.Pool`) with configurable SSL (`?sslmode=require` / `DATABASE_SSL=true`).
  - Keep the web server **stateless** (sessions in Postgres, uploads behind `src/data/storage`, no local-disk runtime state) and expose a lightweight `/api/health` endpoint checking DB connectivity.
  - Keep versioned SQL migrations (`drizzle-kit generate` + `migrate`), safe defaults, and a seed script for realistic test data.
- **Great everyday UX:** every async screen handles **Loading**, **Empty** (helpful first-run message), and **Error** (plain-English message + retry) states; preserve form inputs on error.
- **Smoke-tested core journeys:** at least one automated check for the main create/read/update/delete flow and one check that unauthorized users are blocked.

## 4. Boilerplate Setup & Build Order
1. Run **`ac-plan`** to confirm the recap and scaffold the living docs (`APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md`, `DESIGN.md`, `DECISIONS.md`, `AGENTS.md` — or run `node <plugin-root>/scripts/init-guardrails.mjs --type web-app --name "<App Name>"`).
2. Run **`ac-model-entities`** (entities, invariants, transitions, safe DTOs, and ports in `DOMAIN_MODEL.md` + `src/core/`) and **`ac-design-ui`** (`DESIGN.md`, user-customized `design-tokens.json`, generated `src/styles/tokens.css` imported by `src/app/globals.css`, `next/font`, and default **`shadcn/ui` + Tailwind CSS v4** primitives in `src/components/ui/` with Loading/Empty/Error states) *before* building feature screens. Sync via `node <plugin-root>/scripts/sync-design-tokens.mjs --root <dir> --target web-app` (or pass `--source` to reuse a website/companion app's `design-tokens.json`).
3. **Initialize from the official boilerplate** (see `ac-plan/references/boilerplates.md` — skip if upgrading an existing `ac-create-website` repo in place):
   - Scaffold: `npx create-next-app@latest <app-name> --ts --tailwind --eslint --app --src-dir --import-alias "@/*"`
   - Install self-hosted packages: `drizzle-orm`, `pg`, `@types/pg`, `zod`, `drizzle-kit`, `vitest`, plus `better-auth` when login is required (singleton `pg.Pool` with `DATABASE_URL`, optional `DIRECT_URL` for migrations, `prepare: false` for PgBouncer, SSL support, and local `docker-compose.yml` Postgres).
   - Wire `src/data/` (`import "server-only"`, Drizzle schema + DAL + DTO mappers + storage adapter), `src/core/use-cases/` (business & ownership rules), thin `src/app/` handlers, `/api/health`, and `.env.example`. Verify `npm run build` passes before Milestone 1.
4. Build Milestone 1 (one working end-to-end journey), then add each feature through **`ac-build-feature`** (optionally offloading repetitive CRUD forms or test scaffolding via `ac-pi-helper` when enabled).
5. **Pre-launch check:** run **`ac-architecture-check`** (`scripts/check-boundaries.mjs --type web-app`), verify server-side auth & ownership tests, confirm `.env` is gitignored, run migrations cleanly, and verify `npm run build` + `npx vitest run`.
