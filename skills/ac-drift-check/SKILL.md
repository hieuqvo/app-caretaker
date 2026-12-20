---
name: ac-drift-check
description: Compare APP_PLAN.md, ARCHITECTURE.md, and DECISIONS.md against the actual codebase to catch silent drift (missing features, incomplete data shapes, hardcoded shortcuts, or architectural divergence) and let the owner decide what to update.
---

# ac-drift-check — Spot Drift Between Docs and Reality

Inspired by the Elephant-Goldfish Model's drift detection: check whether the code actually matches what the owner agreed to — **without** silently rewriting code or docs.

## Rules
- **Read-only by default.** Report findings first; never modify app code or living docs until the owner picks an option.
- **Report ONLY differences.** Skip everything that already matches. If nothing drifted, say: *"No drift detected — your docs and code match."*
- **Cite exact evidence.** Every finding needs the doc statement AND the real `file:line` (or missing file/route).
- **Prefer fresh eyes ("Goldfish").** When the host supports fresh subagents (or `linecook` MCP `review_code`), run the comparison in a fresh context with zero prior chat history so assumptions don't leak in.

## Steps

1. **Run the Fast Structural Helper First**
   - Run `node <app-caretaker-root>/scripts/check-drift.mjs --root "<project-root>"` to instantly verify missing guardrail docs, missing folders from `ARCHITECTURE.md`'s Folder Map, missing or out-of-sync token files vs `design-tokens.json`, documented entities in `DOMAIN_MODEL.md`, and `APP_PLAN.md` Feature Ledger counts.

2. **Load the Agreed Docs**
   - Read `APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md` (if present), `DESIGN.md` (if present), and `DECISIONS.md` (if missing, switch to `ac-adopt-app`).
   - Extract concrete promises: `Done` / `In Progress` features, folder map, entities/invariants, design token file/primitives, Do-Not-Break Contracts, Accepted/Rejected Decisions, and Landmines.

3. **Check Reality on Disk**
   - Inspect the referenced files, routes/screens, data models, config, and test commands (never print real `.env` secrets!).
   - Look specifically for 6 drift types:
     1. **Missing features:** marked `Done` in `APP_PLAN.md` but missing or stubbed in code.
     2. **Incomplete data shapes:** fields promised in `ARCHITECTURE.md` missing or renamed in code.
     3. **Hardcoded shortcuts:** fake/static data where real logic was promised.
     4. **Architectural divergence:** wrong folder placement, duplicate helpers, or unapproved library swaps.
     5. **Violated history:** undone Accepted Decisions, resurrected Rejected Options, or stepped-on Landmines.
     6. **Design-system drift:** raw hex colors, raw Tailwind palette shades (`bg-blue-500`), unapproved fonts, out-of-sync generated token files vs `design-tokens.json`, or one-off UI components bypassing `DESIGN.md` and `src/components/ui/`.

4. **Present a Plain-English Drift Report**
   - Keep it short and grouped by drift type. For each item:
     - **Doc says:** `<file>` — `<promise>`
     - **Code shows:** `<file>:<line>` — `<reality>`
     - **Suggested choice:** *Update the doc to match reality* OR *Fix the code to match the plan*
   - If there are 3+ findings (or the owner asks), offer to save the report as `DRIFT_REPORT_YYYY-MM-DD.md`.

5. **Halt for the Owner's Decision**
   - Stop after presenting the report and wait for the owner to choose per item.
   - Then update docs cleanly, or route code fixes through `ac-build-feature` / `ac-debug-fix`.
