---
name: ac-model-entities
description: Domain-first entity modeling subskill for App Caretaker. Runs after ac-plan and BEFORE writing business logic or UI — defines entities, invariants, state transitions, safe DTOs, and repository ports in DOMAIN_MODEL.md and pure core modules.
---

# ac-model-entities — Model Entities Before Business Logic

Never write business logic, forms, or database queries until the app's **entities** (the real-world things the app tracks) and their rules are written down cleanly.

## Why This Prevents Spaghetti Code
When AI jumps straight into pages or API routes, every file invents slightly different field names, skips validation, and leaks private fields to the UI. Defining entities first gives the entire app **one source of truth**.

## Step 1: Plain-English Entity Discovery
From `APP_PLAN.md`, list the 2–6 core things ("nouns") the app manages (e.g., `User`, `Project`, `Task`, `Invoice`, `Post`). For each entity, confirm with the owner in plain English:
1. **Fields & types:** what facts belong on it (required vs optional, unique fields, timestamps)?
2. **Invariants (must-always-be-true rules):** e.g., *"Title cannot be blank"*, *"Price is stored as integer cents ≥ 0"*, *"End date ≥ start date"*.
3. **Allowed state transitions:** if it has a status (e.g., `draft → published → archived`), list which transitions are legal and which are forbidden.
4. **Relationships & delete rule:** what belongs to what, and what happens when a parent is deleted (cascade, archive, or block)?
5. **Ownership & Safe DTO fields:** who is allowed to read/edit/delete it, and which fields may be sent to the UI vs kept server/backend-only?

## Step 2: Write `DOMAIN_MODEL.md`
Create or update `DOMAIN_MODEL.md` at the project root using the template in `ac-plan/references/templates.md` (or run `node <plugin-root>/scripts/init-guardrails.mjs`). Keep it short and concrete.

## Step 3: Implement the Pure Domain Layer First (Before Use Cases & UI)
Keep domain code **100% pure** — zero imports from React/Next.js UI, database drivers (`pg`, `drizzle-orm`, `expo-sqlite`), or HTTP frameworks:
1. **Entity types, schemas & invariant constructors** in `src/core/entities/` (or `src-tauri/src/domain/` for Tauri Rust commands):
   - Use factory/validation functions (e.g., Zod schemas + pure domain helpers) so invalid states cannot be constructed.
   - Put state-transition checks *inside* entity functions (never scattered across UI buttons or route handlers).
2. **Safe Output DTOs:** define explicit client-safe projection types so raw DB rows (password hashes, internal flags, tokens) never leak to the UI.
3. **Ports (Repository / Storage Interfaces)** in `src/core/ports/`:
   - Declare narrow interfaces (`findById`, `listByOwner`, `save`, `delete`) that `src/core/` use cases depend on.
   - Implement those ports *separately* in `src/data/` (Drizzle Postgres, Payload collections, Tauri SQLite, or Expo SQLite).

## Platform Mapping
- **Website (Next.js + optional Payload CMS):** content entities in `src/core/entities/` (or typed Payload collections in `src/collections/` with explicit `access` rules).
- **Web App (Next.js + Postgres/Drizzle):** pure entities + Zod schemas + ports in `src/core/`; Drizzle `pgTable` definitions & DAL adapters in `src/data/`.
- **Desktop App (Tauri v2):** Rust domain structs + invariant validation in `src-tauri/src/domain/`; typed IPC DTOs mirrored in `src/lib/ipc.ts`.
- **Mobile App (React Native / Expo):** pure entities + Zod schemas in `src/core/`; `expo-sqlite` tables + `outbox` sync rows in `src/data/`.

## Step 4: Verify Entities Before Writing Business Logic
- Write fast, in-memory unit tests for entity invariants and illegal state transitions (zero DB or network needed).
- Only after entity tests pass, build use cases (`src/core/use-cases/`), data adapters (`src/data/`), and UI screens.
