# Official Boilerplate Setup Commands

Always initialize new projects with these official, well-maintained starters (never hand-roll build configs from scratch), wire the default UI library (**Tailwind CSS v4 + `shadcn/ui`** on web/desktop; typed tokens + native primitives on mobile) right at boilerplate setup, verify the scaffold builds cleanly, and run `node <plugin-root>/scripts/init-guardrails.mjs` + `sync-design-tokens.mjs` to lock the living guardrail docs and user-customized `design-tokens.json`.

---

## 1. Website (`ac-create-website`)

### Option A — Standard Next.js Website + Tailwind v4 + `shadcn/ui` (Default)
```bash
npx create-next-app@latest <app-name> --ts --tailwind --eslint --app --src-dir --import-alias "@/*"
cd <app-name>

# Default UI library: shadcn/ui (Radix/Base UI headless primitives) in src/components/ui/
npx shadcn@latest init -d
npx shadcn@latest add button input card badge dialog tabs -y
```
- **Sync user-requested style:** run `node <plugin-root>/scripts/init-guardrails.mjs --target . --type website --name "<App Name>" --style <preset> [--primary "#hex"] --sync-tokens`, then add `@import "../styles/tokens.css";` right after `@import "tailwindcss";` in `src/app/globals.css`. Every `shadcn/ui` component immediately inherits the user's customized palette, fonts, and radii.
- **Add folders:** `src/core/`, `src/data/`, `src/content/` (static copy/MDX), `tests/`
- **Verify:** `npm run build`

### Option B — Next.js + Embedded Payload CMS + Tailwind + `shadcn/ui` (Visual Admin Dashboard)
Official [`payloadcms/payload` website template](https://github.com/payloadcms/payload/tree/main/templates/website) (includes Next.js App Router, Tailwind, `shadcn/ui` primitives, pages, posts, media, layout builder, live preview, and SEO):
```bash
npx create-payload-app@latest <app-name> --template website
cd <app-name>
```
- Pick **SQLite** (zero-config local/single-server) or **PostgreSQL** (multi-editor production).
- Run `init-guardrails.mjs --type website ... --sync-tokens`, import `tokens.css` into the global stylesheet so Payload's Tailwind + `shadcn/ui` components use the user's customized tokens, and add any extra primitives via `npx shadcn@latest add <component> -y`.
- Keep `PAYLOAD_SECRET` and `DATABASE_URI` in gitignored `.env` and commit a blank `.env.example`.
- **Verify:** `npm run build`

---

## 2. Web App (`ac-create-web-app`)

### Option A — Fresh Cloud-DB-Ready Next.js Web App + Tailwind v4 + `shadcn/ui` (Default)
Start from the exact same Next.js + Tailwind + `shadcn/ui` foundation as `ac-create-website`:
```bash
npx create-next-app@latest <app-name> --ts --tailwind --eslint --app --src-dir --import-alias "@/*"
cd <app-name>

# Default UI library: shadcn/ui (Radix/Base UI headless primitives) in src/components/ui/
npx shadcn@latest init -d
npx shadcn@latest add button input card badge dialog tabs select dropdown-menu -y
```
Then add standard, portable PostgreSQL + self-hosted auth building blocks (works identically against local Docker Postgres, **AWS Aurora PostgreSQL**, **Supabase Postgres**, Neon, or any VPS Postgres — zero vendor-SDK lock-in):
```bash
# Schema validation + portable Postgres ORM & migrations
npm install drizzle-orm pg zod
npm install -D drizzle-kit @types/pg vitest

# Self-hosted auth stored in your own Postgres DB (only if login is needed)
npm install better-auth
```
- **Sync user-requested style:** run `init-guardrails.mjs --target . --type web-app --name "<App Name>" --style <preset> [--primary "#hex"] --sync-tokens` and import `../styles/tokens.css` inside `src/app/globals.css` right after `@import "tailwindcss";`.
- **Local dev DB (`docker-compose.yml`):** spin up standard `postgres:16-alpine` on `localhost:5432` so local schemas and migrations match AWS Aurora / Supabase Postgres 1:1. *(Only substitute `better-sqlite3` if the app is permanently single-machine local-only.)*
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
Do **not** run a new scaffold. Keep `src/app/`, `src/components/ui/` (`shadcn/ui`), `DESIGN.md`, `design-tokens.json`, and `src/styles/tokens.css` intact, install only the missing backend packages above (or use existing Payload CMS collections & built-in auth), add `src/core/`, `src/data/`, and `tests/`, and update `APP_PLAN.md` + `ARCHITECTURE.md`.

---

## 3. Desktop App (`ac-create-desktop-app`)

### Official Tauri v2 + React + TypeScript + Tailwind v4 + `shadcn/ui` (Default)
Check prerequisites first (`node -v` and `rustc --version`). If Rust is missing, install `rustup` (`winget install -e --id Rustlang.Rustup` or `https://win.rustup.rs` on Windows — note `%USERPROFILE%\.cargo\bin` must be on `PATH`).
```bash
npx --yes create-tauri-app@latest <app-name> --template react-ts --manager npm --identifier com.example.<app-name> --yes
cd <app-name>
npm install

# Default UI library: Tailwind CSS v4 + shadcn/ui (Radix/Base UI headless primitives)
npm install tailwindcss @tailwindcss/vite
npm install -D @types/node
```
Wire `@tailwindcss/vite` and the `@/*` → `./src/*` path alias in `vite.config.ts` and `tsconfig.json`, import `./styles/tokens.css` (generated via `init-guardrails.mjs --type desktop-app ... --sync-tokens`) inside `src/styles/globals.css`, then initialize **`shadcn/ui`** right in the boilerplate:
```bash
npx shadcn@latest init -d
npx shadcn@latest add button input card badge dialog tabs select -y
```
Immediately replace the boilerplate's `"csp": null` in `src-tauri/tauri.conf.json` with an explicit strict CSP. Add official Tauri v2 plugins only when needed:
```bash
# Local SQLite persistence in OS app-data folder (or bundled rusqlite in Rust)
npm run tauri add sql

# Optional: native open/save file dialogs (pair with least-privilege capabilities, e.g. dialog:allow-open)
npm run tauri add dialog
```
- **Verify:** `npm run build`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml` (then `npm run tauri dev` or `npm run tauri build -- --no-bundle`).

---

## 4. Mobile App (`ac-create-mobile-app`)

### Official Expo (React Native + TypeScript + Expo Router, Default)
```bash
# Multi-screen / tabbed app (recommended default)
npx create-expo-app@latest <app-name> --template tabs
cd <app-name>

# Or single-screen utility without bottom tabs
npx create-expo-app@latest <app-name> --template blank-typescript
```
- **Default UI setup:** run `init-guardrails.mjs --target . --type mobile-app --name "<App Name>" --style <preset> [--primary "#hex"] --sync-tokens` to generate typed light/dark tokens in `src/theme/tokens.ts`, build touch-friendly native primitives (`>= 44pt` targets, `SafeAreaView`) in `src/components/ui/`, and optionally add **React Native Reusables** (`@rn-primitives`) when complex accessible dialogs, tabs, or selects are needed:
  ```bash
  # Optional headless mobile primitives (shadcn-style for React Native)
  npx @react-native-reusables/cli@latest init
  ```
Add official Expo modules with `npx expo install` (pins SDK-compatible versions automatically):
```bash
# Offline-first local SQLite database
npx expo install expo-sqlite

# OS Keychain / Keystore for auth tokens (only if login is needed — never plaintext storage)
npx expo install expo-secure-store
```
- **Add folders:** `src/components/ui/`, `src/core/`, `src/data/`, `tests/` (alongside Expo Router `app/`).
- **Verify:** `npx tsc --noEmit` (plus `npx expo start` to preview on simulator or Expo Go).
