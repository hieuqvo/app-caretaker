---
name: ac-architecture-check
description: Separation-of-concerns, abstraction, and platform-security audit subskill for App Caretaker. Runs scripts/check-boundaries.mjs and checks dependency direction, DAL/IPC isolation, DTO safety, and god-file bloat before shipping.
---

# ac-architecture-check — Guard Separation of Concerns & Boundaries

Run this check after scaffolding Milestone 1, before finishing any non-trivial feature in `ac-build-feature`, or whenever an app starts feeling tangled.

## 1. Run the Automated Boundary Checker First
Run the zero-dependency static checker bundled with `app-caretaker`:

```bash
node <app-caretaker-root>/scripts/check-boundaries.mjs \
  --root "<project-root>" \
  --type "<website|web-app|desktop-app|mobile-app>"
```

Fix every reported **ERROR** before proceeding; review every **WARN** and either fix it or document why in `DECISIONS.md`.

## 2. Verify Dependency Direction (Separation of Concerns)
Enforce one-way dependencies so changes in UI or database never ripple everywhere:

```text
UI (pages / components / screens)
   │  calls thin use cases / Server Actions / typed IPC
   ▼
Core (src/core/ — pure entities, invariants, use cases, ports)
   ▲  implements ports
   │
Data & Adapters (src/data/ — Postgres/Drizzle DAL, Payload, Tauri Rust SQLite, Expo SQLite, storage)
```

Check manually for leaks static tools can miss:
- **UI layer:** renders state, validates UX hints, calls thin actions/commands — **zero** raw SQL, DB drivers, auth-secret reads, or business-rule math. Reuse `src/components/ui/` primitives and semantic tokens from `DESIGN.md` / `design-tokens.json` (`check-boundaries.mjs` flags out-of-sync generated token files, raw hex colors, raw Tailwind palette shades like `bg-blue-500`, and hardcoded font families; also verify WCAG contrast, focus rings, and touch-target sizes).
- **Core layer:** pure TypeScript (or Rust domain module in Tauri) — **zero** React/UI imports and **zero** concrete DB driver imports; validates invariants and ownership rules.
- **Data / Adapter layer:** implements narrow repository/storage ports, uses parameterized queries only, returns explicit **safe DTOs** (never raw DB rows with secrets/hashes).
- **No duplicate logic or god-files:** if a helper is copied twice, extract once into `src/core/`; if a file grows past ~400–500 lines mixing concerns, split by feature/layer.

## 3. Platform-Specific Boundary Checklist
- **Website (Next.js + Payload):** Server Components by default (`"use client"` only on interactive leaves); no barrel-file bloat; Payload Local API calls passing `user` MUST set `overrideAccess: false`; no secrets in `NEXT_PUBLIC_*`.
- **Web App (Next.js + Postgres + Better Auth):** centralized `server-only` DAL; auth & ownership verified in every Server Action / Route Handler (never Middleware alone); dual-URL pooler hygiene (`DATABASE_URL` + `DIRECT_URL`, `prepare: false` for PgBouncer, `sslmode=require`).
- **Desktop App (Tauri v2):** deny-by-default capabilities in `src-tauri/capabilities/` and explicit strict CSP in `src-tauri/tauri.conf.json` (never `"csp": null`); pure `src-tauri/src/domain/` with zero `std::fs`/`tauri`/`rusqlite` imports or `HashMap` output nondeterminism; single `src/lib/ipc.ts` wrapper (no scattered `invoke()` in UI components); SQLite in `app_data_dir()` with `busy_timeout` + `spawn_blocking`.
- **Mobile App (React Native / Expo):** tokens strictly in `expo-secure-store` (never `AsyncStorage`); SQLite via `SQLiteProvider` + WAL mode + parameterized queries + outbox idempotency keys; virtualized lists (`FlashList`) without inline style objects.

## 4. Report in Plain English
Summarize findings to the owner as:
- **Pass / Fail** from `check-boundaries.mjs`
- **Real boundary issues** (`file:line` + smallest fix)
- **Clean checks** (what stayed properly separated)
