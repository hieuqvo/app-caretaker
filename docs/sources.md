# Sources & Engineering References

Every best practice, architectural guardrail, and platform checklist baked into `app-caretaker`'s `ac-*` skills and `scripts/` comes from official platform documentation and proven open-source agent-skill frameworks:

---

## 1. Workflow, Meta-Skills & Plugin Architecture
- **Superpowers** (`obra/superpowers` — https://github.com/obra/superpowers): One-command multi-host plugin packaging (`.antigravity-plugin/`, `.claude-plugin/`, `.codex-plugin/`, `.cursor-plugin/`, `gemini-extension.json`), entry-router skill (`ac-start`), verification-before-completion, and systematic root-cause debugging (`ac-debug-fix`).
- **Elephant-Goldfish Model (EGM)** (`google/elephant-goldfish-model` — https://github.com/google/elephant-goldfish-model): Fresh-eyes ("Goldfish") zero-history reviews, report-only-differences drift checking (`ac-drift-check`), explicit halt-for-approval checkpoints, and optional subfolder contracts.
- **Addy Osmani's Agent Skills** (`addyosmani/agent-skills` — https://github.com/addyosmani/agent-skills): Spec-driven development, incremental implementation, API/interface design, accessibility engineering, security hardening, and ADR/decision logging.
- **Clean Architecture & Domain-Driven Design** (Robert C. Martin / Eric Evans): Entity-first domain modeling (`ac-model-entities`, `DOMAIN_MODEL.md`), invariant constructors, explicit state transitions, narrow repository/storage ports, and inward dependency direction (`UI → Core ← Data`).
- **Pi Coding Agent** (`earendil-works/pi` — https://github.com/earendil-works/pi/tree/main/packages/coding-agent): Optional, toggleable (`OFF` by default) isolated worker runtime (`pi-helper/`) for easy and repeating tasks.

---

## 2. Website (`ac-create-website`) — Next.js App Router + Optional Payload CMS v3
- **Vercel Agent Skills** (`vercel-labs/agent-skills` — https://github.com/vercel-labs/agent-skills, specifically `react-best-practices`, `composition-patterns`, `web-design-guidelines`): Eliminating async waterfalls (`Promise.all`, `<Suspense>`), avoiding barrel-file bundle bloat, `next/dynamic`, `React.cache()`, and Server Components by default.
- **Next.js Official Documentation** (https://nextjs.org/docs): App Router `create-next-app` (`--ts --tailwind --eslint --app --src-dir`), Metadata API (`generateMetadata`, `sitemap.ts`, `robots.ts`), `next/image`, `next/font`, and Server Actions validation.
- **Payload CMS v3 Official Documentation** (https://payloadcms.com/docs & `payloadcms/payload/templates/website`): Embedded Next.js App Router website template (`create-payload-app --template website`), function-based collection `access` rules, Local API `overrideAccess: false` requirement whenever passing `user`, and immutable migrations (`payload migrate`).
- **W3C WCAG 2.2 AA** (https://www.w3.org/TR/WCAG22/) & **Web.dev Core Web Vitals** (https://web.dev/articles/vitals): Semantic landmarks, contrast ratios, keyboard focus, form labels, and zero layout shift.

---

## 3. Web App (`ac-create-web-app`) — Next.js + PostgreSQL + Drizzle + Better Auth
- **Next.js App Router Security & Data Access Layer (DAL) Guide** (https://nextjs.org/docs/app/guides/data-security): Centralized `server-only` DAL, verifying authentication and ownership inside DAL/Server Actions (never Middleware alone), Zod validation on every Server Action, and explicit Safe DTO projection.
- **Drizzle ORM Documentation** (https://orm.drizzle.team/docs/overview): Portable PostgreSQL `pgTable` schemas, versioned SQL migrations (`drizzle-kit generate` / `migrate`), and transaction safety.
- **PostgreSQL / AWS Aurora / Supabase PgBouncer Pooling Guides** (https://supabase.com/docs/guides/database/connecting-to-postgres & AWS RDS Proxy / Aurora docs): Dual-URL strategy (`DATABASE_URL` pooled transaction mode with `prepare: false` + `sslmode=require` vs. `DIRECT_URL` direct port `5432` for migrations), singleton pool sizing, and stateless app servers with S3-compatible storage adapters.
- **Better Auth Documentation** (https://www.better-auth.com/docs): Self-hosted Drizzle PostgreSQL adapter (`user`, `session`, `account`, `verification` tables in your own DB, `toNextJsHandler`, zero third-party auth lock-in).
- **OWASP Top 10 & API Security** (https://owasp.org/www-project-top-ten/): Server-side authorization, parameterized queries, and secret/env hygiene.

---

## 4. Desktop App (`ac-create-desktop-app`) — Tauri v2 + React + TypeScript
- **Tauri v2 Official Documentation** (https://v2.tauri.app/): Official `create-tauri-app --template react-ts`, deny-by-default **Capabilities & ACL** security model (`src-tauri/capabilities/`), typed Rust `#[tauri::command]` IPC boundaries, treating IPC input as untrusted, OS-standard `app.path().app_data_dir()`, SQLite isolation in Rust (never exposing raw `fs:write-all` / `shell:allow-execute`), CSP, and installer/signing checklists.

---

## 5. Mobile App (`ac-create-mobile-app`) — React Native + Expo + Expo Router
- **Expo Official Skills** (`expo/skills` — https://github.com/expo/skills: `expo-project-structure`, `expo-router`, `expo-data-fetching`, `expo-native-ui`, `eas-app-stores`) & **Expo Docs** (https://docs.expo.dev/): `create-expo-app --template tabs`, `npx expo install`, `<SQLiteProvider>` with `PRAGMA journal_mode = 'wal'`, `PRAGMA foreign_keys = ON`, `PRAGMA user_version` migrations, parameterized `?` queries, `expo-secure-store` (Keychain/Keystore strictly for tokens/secrets), and Outbox pattern with idempotency keys for offline sync.
- **Vercel React Native Skills** (`vercel-labs/agent-skills` `react-native-skills`): List virtualization (`FlashList`), memoized rows, stable callbacks, avoiding inline style objects in hot lists, and GPU-only animations (`transform` / `opacity`).
- **Apple Human Interface Guidelines** (https://developer.apple.com/design/human-interface-guidelines/) & **Google Play / Material Design**: ≥ 44pt touch targets, safe-area insets, keyboard avoidance, just-in-time permissions, and App Store / Play Store privacy & account-deletion requirements.

---

## 6. UI/UX Design Systems & Accessibility (`ac-design-ui`)
- **Anthropic `frontend-design` Skill** (`anthropics/skills` — https://github.com/anthropics/skills): Committing to an intentional visual direction, typography pairing, and restrained palette up front to avoid generic "AI slop" UIs.
- **Vercel Agent Skills** (`vercel-labs/agent-skills` — `web-design-guidelines` & `composition-patterns`): Auditing UI usability, focus states, layout hierarchy, and composable component APIs over boolean-prop sprawl.
- **Addy Osmani's Agent Skills** (`addyosmani/agent-skills` — `frontend-ui-engineering` & `accessibility-engineering`): Component organization, responsive layouts, UI state coverage, and WCAG accessibility engineering.
- **shadcn/ui (Radix UI / Base UI) & Tailwind CSS v4 `@theme` Tokens** (https://ui.shadcn.com/docs & https://tailwindcss.com/docs/theme) + **W3C WCAG 2.2 AA** (https://www.w3.org/TR/WCAG22/): Copy-owned accessible primitives in `src/components/ui/` styled by a single generated token file (`src/styles/tokens.css` / `src/theme/tokens.ts`), 4.5:1 text / 3:1 UI contrast, keyboard focus rings, and `prefers-reduced-motion`.
- **Optional Visual Companions (Antigravity Marketplace):** **Stitch Design** (generates UI screens and `DESIGN.md` design systems) and **Mobbin** (real shipped mobile/web UX reference patterns).
