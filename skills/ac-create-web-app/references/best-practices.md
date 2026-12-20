# Web App Best Practices — Next.js App Router + PostgreSQL + Drizzle + Better Auth

Deep engineering checklist distilled from Next.js App Router Security/DAL docs, Vercel React Best Practices (`vercel-labs/agent-skills`), Drizzle ORM & PgBouncer/Aurora/Supabase pooling guides, Better Auth docs, Clean Architecture, and OWASP Web/API Security.

---

## 1. Strict 3-Layer Architecture & Dependency Direction
```text
src/
├── app/                # Thin Next.js pages, layouts, Server Actions, Route Handlers (/api/health, /api/auth)
├── components/         # Pure UI components (zero DB imports, zero raw SQL, zero business rules)
├── core/               # Pure TypeScript domain (ZERO React, Next.js, or pg/drizzle imports!)
│   ├── entities/       # Entity schemas, invariant factories, state-transition functions, safe DTO types
│   ├── ports/          # Narrow interfaces (IProjectRepository, IStorageAdapter, IEmailSender)
│   └── use-cases/      # Application business logic orchestrating entities + ownership checks + ports
└── data/               # Infrastructure adapters (import "server-only" at top of every file!)
    ├── db.ts           # Singleton Postgres client/pool (SSL + pooler-safe)
    ├── schema.ts       # Drizzle pgTable definitions matching DOMAIN_MODEL.md
    ├── dal/            # Repository implementations + verifySession() + DTO mappers
    └── storage.ts      # File upload adapter (local dev -> S3 / R2 / Supabase Storage)
```

- **Build entities before business logic (`ac-model-entities`):** write `DOMAIN_MODEL.md` + `src/core/entities/` + unit tests for invariants and state transitions *before* writing use cases, API routes, or forms.
- **Enforce `server-only`:** add `import "server-only";` to `src/data/**` files so accidentally importing DB code into a Client Component fails immediately at build time.

## 2. Next.js Data Access Layer (DAL) & Security
- **Never rely on Middleware alone for authz:** Middleware is only for lightweight redirects/headers. Always verify session authentication **and** resource ownership/role inside the DAL / use-case layer on every protected read and write.
- **Treat every Server Action as a public API endpoint:**
  1. Authenticate (`verifySession()`).
  2. Validate input with a Zod schema from `src/core/entities/`.
  3. Authorize ownership/role inside the use case.
  4. Execute parameterized query via DAL.
- **Always return Safe DTOs:** map DB rows into explicit client-safe DTO objects inside `src/data/dal/` before passing props to Client Components — never serialize raw DB rows containing password hashes, reset tokens, or internal admin flags.
- **Secrets hygiene:** never prefix database URLs, auth secrets, or API keys with `NEXT_PUBLIC_`. Keep `.env` gitignored and maintain a complete `.env.example`.

## 3. Portable PostgreSQL, Drizzle & Cloud-DB Readiness (AWS Aurora / Supabase / VPS)
- **Dual-URL strategy (mandatory for PgBouncer / AWS RDS Proxy):**
  - `DATABASE_URL` — pooled runtime URL (e.g., PgBouncer transaction mode port `6432` or AWS RDS Proxy) with `sslmode=require` and `prepare: false` (for `postgres-js`) or bounded pool size (`max: 5` on servers, `max: 1` on serverless functions).
  - `DIRECT_URL` — direct session-mode URL (port `5432`) used **only** by `drizzle.config.ts` / `drizzle-kit migrate` so advisory locks and session-level migration statements never fail under transaction pooling.
- **Zero provider-SDK lock-in:** connect to AWS Aurora, Supabase Postgres, Neon, or local Docker Postgres (`postgres:16-alpine`) strictly through `DATABASE_URL` + Drizzle — never scatter proprietary client DB SDK calls across UI components.
- **Migrations & transactions:** generate immutable SQL migrations (`drizzle-kit generate`), run `drizzle-kit migrate` before serving traffic, wrap multi-step writes in `db.transaction(...)`, and keep a repeatable seed script for local/test environments.
- **Stateless server:** store sessions in Postgres (`better-auth` Drizzle `pg` adapter) and files behind `src/data/storage.ts`; expose `GET /api/health` verifying DB connectivity (`SELECT 1`).

## 4. Reliability, Performance & Testing
- **Async waterfall control:** use `Promise.all` for independent queries, `React.cache()` for per-request session deduplication, and `<Suspense>` for streaming slow dashboard panels.
- **UX completeness:** every async view handles **Loading**, **Empty**, and **Error + Retry** states; preserve user input on validation errors.
- **Layered test pyramid:**
  - Fast pure unit tests for `src/core/entities/` and `src/core/use-cases/` (using in-memory fake ports).
  - Integration/smoke tests for core CRUD journeys **and** unauthorized-access rejection (verifying User A cannot read/mutate User B's records).
