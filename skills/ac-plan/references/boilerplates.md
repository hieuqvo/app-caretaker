# Official Boilerplate Setup Commands

Always initialize new projects with these official, well-maintained starters (never hand-roll build configs from scratch), verify the scaffold builds cleanly, and immediately place the 4 living guardrail files (`APP_PLAN.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `AGENTS.md` + `CLAUDE.md`/`GEMINI.md`) at the project root.

---

## 1. Website (`ac-create-website`)

### Option A — Standard Next.js Website (Default)
```bash
npx create-next-app@latest <app-name> --ts --tailwind --eslint --app --src-dir --import-alias "@/*"
```
- **Add UI primitives (`shadcn/ui` + Tailwind v4 default):**
  ```bash
  npx shadcn@latest init
  npx shadcn@latest add button input card badge dialog tabs
  ```
  Import `../styles/tokens.css` (generated from `design-tokens.json` via `sync-design-tokens.mjs`) inside `src/app/globals.css` right after `@import "tailwindcss";` so every shadcn component automatically inherits the user's customized colors, fonts, and radii.
- **Verify:** `npm run build`
- **Add folders:** `src/components/`, `src/content/` (static copy/MDX), `tests/`

### Option B — Next.js + Embedded Payload CMS (Visual Admin Dashboard)
Official [`payloadcms/payload` website template](https://github.com/payloadcms/payload/tree/main/templates/website) (includes Next.js App Router, pages, posts, media, layout builder, live preview, and SEO):
```bash
npx create-payload-app@latest <app-name> --template website
```
- Pick **SQLite** (zero-config local/single-server) or **PostgreSQL** (multi-editor production).
- Keep `PAYLOAD_SECRET` and `DATABASE_URI` in gitignored `.env` and commit a blank `.env.example`.
- **Verify:** `npm run build`

---

## 2. Web App (`ac-create-web-app`)

### Option A — Fresh Cloud-DB-Ready Next.js Web App (Default)
Start from the exact same Next.js foundation as `ac-create-website`:
```bash
npx create-next-app@latest <app-name> --ts --tailwind --eslint --app --src-dir --import-alias "@/*"
```
Then add standard, portable PostgreSQL + self-hosted auth building blocks (works identically against local Docker Postgres, **AWS Aurora PostgreSQL**, **Supabase Postgres**, Neon, or any VPS Postgres — zero vendor-SDK lock-in):
```bash
# Schema validation + portable Postgres ORM & migrations
npm install drizzle-orm pg zod
npm install -D drizzle-kit @types/pg vitest

# Self-hosted auth stored in your own Postgres DB (only if login is needed)
npm install better-auth
```
- **Local dev DB (`docker-compose.yml`):** spin up standard `postgres:16-alpine` on `localhost:5432` so local schemas and migrations match AWS Aurora / Supabase Postgres 1:1. *(Only substitute `better-sqlite3` if the app is permanently single-machine local-only.)*
- **Add UI primitives (`shadcn/ui` + Tailwind v4 default):** run `npx shadcn@latest init` + `npx shadcn@latest add button input card badge dialog tabs select`, and import `../styles/tokens.css` inside `src/app/globals.css` so shadcn components automatically inherit `design-tokens.json`.
- **Add folders & files:** `src/core/` (business & permission rules), `src/data/db.ts` (singleton `pg.Pool` with SSL support), `src/data/schema.ts`, `src/data/storage.ts` (local dev → S3/R2 adapter), `src/app/api/health/route.ts`, `tests/`.
- **Commit `.env.example`:**
  ```dotenv
  DATABASE_URL=postgresql://postgres:postgres@localhost:5432/app
  # Optional direct non-pooled URL for running migrations on Supabase PgBouncer or AWS RDS Proxy:
  # DIRECT_URL=
  DATABASE_SSL=false
  BETTER_AUTH_SECRET=
  BETTER_AUTH_URL=http://localhost:3000
  ```
- **Moving to AWS Aurora or Supabase Postgres later (3 steps, zero code rewrite):**
  1. Set `DATABASE_URL` (pooled URL, `?sslmode=require` / `DATABASE_SSL=true`) and `DIRECT_URL` (direct DB URL for migrations) in cloud env vars.
  2. Run `npx drizzle-kit migrate` against the cloud database.
  3. Deploy the stateless Next.js app (Vercel, ECS/App Runner, Fly.io, or Docker VPS) and verify `/api/health`.
- **Verify locally:** `npm run build` + `npx vitest run`

### Option B — Upgrading an Existing `ac-create-website` Project
Do **not** run a new scaffold. Keep `src/app/` and `src/components/` intact, install only the missing packages above (or use existing Payload CMS collections & built-in auth), add `src/core/`, `src/data/`, and `tests/`, and update `APP_PLAN.md` + `ARCHITECTURE.md`.

---

## 3. Desktop App (`ac-create-desktop-app`)

### Official Tauri v2 + React + TypeScript (Default)
Check prerequisites first (`node -v` and `rustc --version`). If Rust is missing, install `rustup` (`winget install -e --id Rustlang.Rustup` or `https://win.rustup.rs` on Windows — note `%USERPROFILE%\.cargo\bin` must be on `PATH`).
```bash
npx --yes create-tauri-app@latest <app-name> --template react-ts --manager npm --identifier com.example.<app-name> --yes
cd <app-name>
npm install
```
Immediately replace the boilerplate's `"csp": null` in `src-tauri/tauri.conf.json` with an explicit strict CSP. Add official Tauri v2 plugins only when needed:
```bash
# Local SQLite persistence in OS app-data folder (or bundled rusqlite in Rust)
npm run tauri add sql

# Optional: native open/save file dialogs (pair with least-privilege capabilities, e.g. dialog:allow-open)
npm run tauri add dialog
```
- **Add UI primitives (`shadcn/ui` + Tailwind v4 default):** install Tailwind CSS v4 (`npm install tailwindcss @tailwindcss/vite`), import `src/styles/tokens.css` (generated from `design-tokens.json`), run `npx shadcn@latest init`, and add needed primitives (`npx shadcn@latest add button input card badge dialog tabs select`) into `src/components/ui/`.
- **Verify:** `npm run build`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml` (then `npm run tauri dev` or `npm run tauri build -- --no-bundle`).

---

## 4. Mobile App (`ac-create-mobile-app`)

### Official Expo (React Native + TypeScript + Expo Router, Default)
```bash
# Multi-screen / tabbed app (recommended default)
npx create-expo-app@latest <app-name> --template tabs

# Or single-screen utility without bottom tabs
npx create-expo-app@latest <app-name> --template blank-typescript
```
Add official Expo modules with `npx expo install` (pins SDK-compatible versions automatically):
```bash
# Offline-first local SQLite database
npx expo install expo-sqlite

# OS Keychain / Keystore for auth tokens (only if login is needed — never plaintext storage)
npx expo install expo-secure-store
```
- **Add folders:** `src/features/`, `src/data/`, `tests/` (alongside Expo Router `app/` and `components/`).
- **Verify:** `npx tsc --noEmit` (plus `npx expo start` to preview on simulator or Expo Go).
