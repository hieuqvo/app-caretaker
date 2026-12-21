# App Caretaker Templates

Keep every file short, concrete, and plain-English so both non-technical owners and AI agents actually read it.

---

## 1. `APP_PLAN.md`

```markdown
# <App Name> — App Plan

## What This App Does
<2–3 plain-English sentences: who it's for and the main problem it solves.>

## App Type
<website | web-app | desktop-app | mobile-app>

## Core User Journeys (Must Always Work)
1. **<Journey 1>:** <e.g., A visitor opens the home page on a phone, submits the contact form, and sees a confirmation.>
2. **<Journey 2>:** <e.g., ...>

## v1 Milestones
- [ ] **Milestone 1 (Foundation):** <smallest working end-to-end slice> — *Check:* <how to verify>
- [ ] **Milestone 2:** <next core journey> — *Check:* <how to verify>

## Feature Ledger
| Feature | Status | Notes |
| :--- | :--- | :--- |
| <Core flow 1> | In Progress | Milestone 1 |
| <Core flow 2> | Planned | Milestone 2 |
| <Nice-to-have> | Backlog | After v1 |

## Out of Scope (Do Not Build Yet)
- <Feature explicitly deferred to keep v1 clean and simple>
```

---

## 2. `ARCHITECTURE.md`

```markdown
# <App Name> — Architecture ("Map of the House")

## Stack (Plain English)
- **Interface (what users see):** <e.g., Next.js (+ optional Payload CMS) / Tauri / React Native>
- **Logic & data:** <e.g., SQLite local file / Postgres / static content>
- **How to run locally:** `<command>`
- **How to check nothing is broken:** `<test / build / typecheck command>`

## Folder Map (Where Things Belong)
- `<ui folder>` — Pages, screens, and visual components only (no database queries).
- `<logic folder>` — Business rules and reusable helpers.
- `<data folder>` — Reading, saving, validating, and migrating stored data.
- `tests/` — Automated checks proving core journeys work.

## Key Data Shapes
- **<Entity Name>:** <plain-English list of fields, e.g., title, status, created_at>

## Do-Not-Break Contracts
- <e.g., Existing saved records must keep loading after updates.>
- <e.g., Public URLs/routes stay stable unless the owner approves a change.>
```

---

## 2B. `DOMAIN_MODEL.md`

```markdown
# <App Name> — Domain Model (Entities First)

Define entities, invariants, allowed state transitions, ownership, and safe DTOs **before** writing business logic, API routes, or UI screens.

## Entities

### <Entity Name>
- **Fields:** `id` (UUID), `title` (string, required, 1–200 chars), `status` (`draft | active | archived`), `createdAt`, `updatedAt`
- **Invariants:** `<Rules that must always hold, e.g., totalCents >= 0>`
- **Allowed state transitions:** `draft -> active`, `active -> archived`
- **Ownership & access:** `<Who can create, read, update, delete>`
- **Safe DTO fields (sent to UI):** `id`, `title`, `status`, `createdAt`

## Relationships & Delete Rules
- `<Parent -> Child relationship and cascade/archive/block rule>`

## Ports (Interfaces in `src/core/ports/`)
- `<Entity>Repository`: `findById`, `listByOwner`, `save`, `delete`
```

---

## 2C. `DESIGN.md`

```markdown
# <App Name> — Design System (Tokens Before Screens)

Lock visual direction, semantic tokens, reusable UI primitives, and required UI states **before** building feature screens.

## Style Lock
- **Selected style:** `<calm-workspace | clean-editorial | warm-craft | crisp-minimal | custom>`
- **Lock rule:** Keep this exact style across all screens and companion apps (website, web app, desktop, mobile). Edit only `design-tokens.json`, then re-run `sync-design-tokens.mjs` — never hand-edit generated token files.

## Canonical Token Source
- `design-tokens.json`

## Visual Direction
- **Mood (2–3 words):** <e.g., calm, crisp, utilitarian>
- **Theme mode:** <light | dark | light + dark>
- **Density & navigation:** <e.g., airy landing page | compact workspace | bottom-tab mobile>
- **References (optional):** <links, Stitch Design notes, or Mobbin patterns>

## Token File
- `<src/styles/tokens.css | src/theme/tokens.ts>`

## Semantic Color Tokens
- `background` — main app canvas
- `surface` — cards, panels, dialogs
- `foreground` — primary readable text (>= 4.5:1 contrast)
- `muted` — secondary labels and metadata
- `primary` / `primary-foreground` — main call-to-action accent
- `accent` / `accent-foreground` — subtle highlight surfaces
- `danger` / `success` / `warning` — status feedback
- `border` — subtle 1px dividers and inputs

## Typography & Spacing
- **Fonts:** `<e.g., next/font, bundled local .woff2 for Tauri, or expo-font>`
- **Scale:** consistent spacing (`4 / 8 / 12 / 16 / 24 / 32 / 48`) and radii (`sm / md / lg / full`)

## Reusable UI Primitives (`src/components/ui/`)
- **Default UI library (web & desktop):** `shadcn/ui` (Radix/Base UI headless primitives) + Tailwind CSS v4 styled via `src/styles/tokens.css` (`Button`, `Input`, `Card`, `Badge`, `Dialog`, `Tabs`, `Select`, plus `EmptyState`, `ErrorState`, `Skeleton`). *(Mobile: native-first primitives styled via `src/theme/tokens.ts`, plus optional `@rn-primitives`.)*

## Required UI States
- Every interactive control and async screen handles: **Default**, **Focus-visible**, **Disabled**, **Loading**, **Empty**, **Error + Retry** *(and **Offline** on mobile/desktop)*.

## Accessibility & Visual Rules
- Reuse `src/components/ui/` primitives and semantic tokens — no raw hex colors, raw Tailwind palette shades (e.g., `bg-blue-500`), hardcoded font names, or one-off button/card styles in feature screens.
- Never hand-edit generated token files; update `design-tokens.json` and re-run `sync-design-tokens.mjs`.
- Meet WCAG 2.2 AA contrast, keyboard focus rings, explicit form labels, and `prefers-reduced-motion` (>= 44pt/48dp tap targets on mobile).
```

---

## 3. `DECISIONS.md`

```markdown
# <App Name> — Decisions & Landmines

Log choices once so future AI sessions don't re-debate or accidentally undo them.

## Accepted Decisions
- **YYYY-MM-DD — <Decision title>:** <What we chose and why in 1–2 sentences.>

## Rejected Options (Do Not Re-Propose Without New Evidence)
- **<Option>:** <Why we skipped it.>

## Landmines (Read Before Editing)
- **<Area / file>:** <What silently breaks if changed carelessly, and the safe way to change it.>
```

---

## 4. `AGENTS.md`

```markdown
# AGENTS.md — Rules for AI Agents

Always read `APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md`, `DESIGN.md`, and `DECISIONS.md` before changing this project.

## Ground Rules
- **Plain English with the owner:** Avoid unexplained jargon; summarize what will change and what won't.
- **Stay in your lane:** Put every new file in the matching folder from `ARCHITECTURE.md`. Do not create duplicate helpers or grab-bag folders.
- **Design system first:** Reuse `src/components/ui/` primitives and semantic tokens from `DESIGN.md` / `design-tokens.json`. Do not add raw hex colors, raw Tailwind palette shades (`bg-blue-500`), hardcoded fonts, or one-off button/card styles — and never hand-edit generated token files (edit `design-tokens.json` and run `sync-design-tokens.mjs`).
- **Small, safe edits:** Only touch files needed for the requested feature. Never reformat unrelated files, swap libraries, or delete existing behavior silently.
- **Respect history:** Never undo an **Accepted Decision** or step on a **Landmine** in `DECISIONS.md` without flagging it first.
- **Optional Pi helper:** <OFF | ON (easy/repeating tasks only; verify output before applying)>

## Feature-Add Checklist
1. Confirm scope in plain English (goal, files to touch, what won't be touched).
2. Reuse existing components, semantic tokens (`DESIGN.md`), and helpers before adding new ones.
3. Keep every Do-Not-Break Contract intact.
4. Run the verification command: `<test / build command>`.
5. Update `APP_PLAN.md` (Feature Ledger), plus `ARCHITECTURE.md` / `DESIGN.md` / `DECISIONS.md` if structure, tokens, or choices changed.
```

---

## 5. `CLAUDE.md` and `GEMINI.md` Shims

Create both files at the project root with a single line so every coding agent shares the same rules:

```markdown
@AGENTS.md
```
