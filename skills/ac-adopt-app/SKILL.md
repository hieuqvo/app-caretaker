---
name: ac-adopt-app
description: Inspect an existing undocumented app without rewriting it, create APP_PLAN.md, ARCHITECTURE.md, DECISIONS.md, and AGENTS.md, and flag fragile areas ("Landmines") before future feature work.
---

# ac-adopt-app — Safely Document an Existing App

Use when a builder already has code (maybe vibe-coded or inherited) and wants structure and guardrails **without breaking anything**.

## Rules
- **Read-only first.** Do not refactor, upgrade packages, move folders, or "clean up" code during adoption.
- Explain everything in plain English so the owner finally understands how their own app fits together.

## Steps

1. **Map What Exists**
   - Inspect top-level folders, package/config files (`package.json`, `pyproject.toml`, etc.), entry points, pages/screens, data/storage code, env examples (never print real `.env` secrets!), and existing tests.
   - Identify what commands actually run/build/test the app today.

2. **Identify Fragile Areas ("Landmines")**
   - Note duplicated logic, giant mixed UI+data files, hardcoded assumptions, missing validation, or untested critical flows.
   - **Record them honestly as Landmines** rather than silently rewriting them.

3. **Draft the 4 Guardrail Files**
   Use the templates in `ac-plan/references/templates.md`:
   - `APP_PLAN.md` — current working features (`Done`), known rough edges (`Backlog`), and core journeys to protect.
   - `ARCHITECTURE.md` — honest "map of the house" as it actually exists today + **Do-Not-Break Contracts**.
   - `DECISIONS.md` — detected stack choices + **Landmines** found during inspection.
   - `AGENTS.md` (+ `CLAUDE.md` / `GEMINI.md` `@AGENTS.md` shims) — guardrails preventing future AI sessions from making the mess worse.

4. **Optional Folder Contracts (For Larger Apps)**
   - If the app has ~6+ feature folders, offer to add a tiny local contract file (e.g., `AGENTS.md` or `NOTES.md` inside key folders — never overwrite a human-written `README.md`) with 3 short bullets: **Purpose**, **Promises (must stay true)**, and **Side effects** (writes data, sends email, calls external API). Skip this for small projects.

5. **Plain-English Tour & Safe Next Steps**
   - Walk the owner through their app in 5–8 everyday bullets.
   - Suggest 1–3 small, low-risk improvements (like adding a smoke test or running `ac-drift-check` after future changes) — wait for approval before touching code.
