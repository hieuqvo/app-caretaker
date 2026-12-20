---
name: ac-build-feature
description: Safe feature-addition and verification loop for App Caretaker projects. Reads the 4 living docs, checks Landmines and Do-Not-Break Contracts, builds scoped edits, proves everything still works, and updates the Feature Ledger.
---

# ac-build-feature — Add Features Without Breaking the App

Run this loop **every time** you add, change, or extend a feature.

## 1. Read the Guardrails First
- Read `APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md` (if present), `DESIGN.md` (if present), `DECISIONS.md`, and `AGENTS.md`.
- If those files are missing in a repo that already has code, pause and run `ac-adopt-app` (or ask the owner if they want lightweight docs created first).

## 2. Impact Check (Before Editing)
Check whether the requested feature:
- Touches any **Do-Not-Break Contract** in `ARCHITECTURE.md`
- Steps on any **Landmine** or contradicts an **Accepted / Rejected Decision** in `DECISIONS.md`
- Changes saved data, user login/permissions, recurring cost, or public URLs

If it does, explain the risk in plain English and get a quick "yes" first.

## 3. Share a 5-Line Feature Card (and Halt for Approval)
For any non-trivial change, show the owner:
- **Goal:** plain-English summary
- **Files to touch:** short, bounded list
- **Will NOT touch:** existing flows explicitly kept safe
- **How we'll verify:** exact command(s) + quick user check
- **Need a decision?** any choice on UX, data, or cost

**Halt for approval** on non-trivial changes (especially anything touching saved data, login, cost, or a Do-Not-Break Contract) before editing files.

## 4. Build Cleanly (Entities First & Anti-Spaghetti Rules)
- If the feature adds or changes data shapes, invariants, or statuses, run **`ac-model-entities`** first to update `DOMAIN_MODEL.md` and pure entity schemas/tests *before* writing use cases or UI.
- Put every new file in the exact folder defined in `ARCHITECTURE.md` and respect one-way dependencies (`UI → Core ← Data`).
- Reuse `src/components/ui/` primitives and semantic tokens from `DESIGN.md` / `design-tokens.json` — never scatter raw hex colors, raw Tailwind palette shades (`bg-blue-500`), hardcoded fonts, or one-off component styles, and never hand-edit generated token files (edit `design-tokens.json` and run `sync-design-tokens.mjs`). Include **Loading**, **Empty**, and **Error** states on async UI.
- Do **not** swap libraries, rename existing data fields, or reformat unrelated files.
- Never silently remove or weaken existing behavior.
- If the change includes easy, repeating work (boilerplate forms, repeated sections, test scaffolding, copy cleanup), check `ac-pi-helper` — delegate *only* if the user turned Pi helper **ON**, and verify every returned snippet on disk.

## 5. Verify, Check Boundaries & Fresh-Eyes ("Goldfish") Check Before Claiming Done
- Run the project's automated checks/build/smoke command from `AGENTS.md`.
- Run **`ac-architecture-check`** (`node <plugin-root>/scripts/check-boundaries.mjs --root <dir>`) to catch UI→DB leaks, impure core files, secret exposure, or oversized god-files.
- Never say "it works" without actually running the check and reporting the result.
- If something breaks, switch to `ac-debug-fix` instead of guessing patches.
- **Fresh-eyes diff check (for non-trivial features):** When fresh subagents are available (or `linecook` MCP `review_code` with `station="review"`), have a zero-history reviewer check only the changed files/diff against `APP_PLAN.md`, `ARCHITECTURE.md`, and `DECISIONS.md` to catch unstated assumptions, broken contracts, or unintended edits. Verify any reported finding against disk before fixing.

## 6. Update the Living Docs
- **`APP_PLAN.md`:** update the Feature Ledger (and milestone checkbox if done). Park extra ideas in `Backlog` instead of sneaking them into the diff.
- **`ARCHITECTURE.md` / `DESIGN.md`:** update only if folders, data shapes, commands, contracts, design tokens (`design-tokens.json` + re-run `sync-design-tokens.mjs`), or UI primitives changed.
- **`DECISIONS.md`:** record any new trade-off, rejected option, or landmine learned.
- Finish with a short plain-English recap: what changed, what was verified, and what's next.
