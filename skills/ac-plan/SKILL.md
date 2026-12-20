---
name: ac-plan
description: Plain-English interview and blueprint generator for App Caretaker. Creates the 4 living AI guardrail docs (APP_PLAN.md, ARCHITECTURE.md, DECISIONS.md, AGENTS.md + CLAUDE.md/GEMINI.md) and a phased v1 plan before writing app code.
---

# ac-plan — Interview & Living Guardrails

Turn a plain-English idea into a clean, bite-sized blueprint that keeps every future AI coding session aligned. For copy-ready document templates, read [templates.md](./references/templates.md); for official starter commands per app type, read [boilerplates.md](./references/boilerplates.md).

## Phase 1: Plain-English Interview

- Ask **at most 4–5 short questions per round**. Never dump a giant questionnaire.
- Offer **concrete options with one recommended default** (and explain any technical term in 1 everyday sentence).
- Cover the essentials:
  1. **Who is it for & what problem does it solve?** (1–2 sentences)
  2. **What are the 2–3 must-have flows in version 1?** (Park everything else in *Later / Backlog*.)
  3. **Where do people use it?** (If not already answered by `ac-create-website`, `ac-create-web-app`, `ac-create-desktop-app`, or `ac-create-mobile-app`.)
  4. **Data, login, & privacy:** local only vs shared/cloud, accounts needed or not.
  5. **Constraints & finish line:** budget, timeline, existing tools to connect, and what "v1 works!" looks like.

End the interview with a short **"Here's what I heard"** recap:
- App goal (2 lines)
- v1 must-haves (2–3 bullets)
- Explicitly NOT in v1 (2–3 bullets)
- Recommended boring stack (1 line per piece, why it fits)
- Optional: ask if they want to turn on the **Pi helper** (`ac-pi-helper`) later for easy/repeating tasks.

**Halt for approval:** End the turn after showing the recap and wait for the user's "yes" (or adjustments) before creating project files or writing code.

## Phase 2: Create the Living Guardrail Files

Write the living guardrail files cleanly at the project root using [templates.md](./references/templates.md) — or scaffold them automatically via `node <plugin-root>/scripts/init-guardrails.mjs --target <dir> --type <website|web-app|desktop-app|mobile-app> --name "<App Name>"`:

1. **`APP_PLAN.md`** — Plain-English summary, core user journeys (must always work), **Feature Ledger** (`Planned` / `In Progress` / `Done` / `Backlog`), phased v1 milestones, and *Out of Scope*.
2. **`ARCHITECTURE.md`** — 1-page "map of the house": stack in plain English, exact folder boundaries, dependency direction, and **Do-Not-Break Contracts**.
3. **`DOMAIN_MODEL.md`** — Core entities, invariants, allowed state transitions, safe DTOs, and repository ports (populated in detail by **`ac-model-entities`** *before* writing business logic).
4. **`DESIGN.md`** — Visual direction, semantic color/type/spacing tokens, reusable `src/components/ui/` primitives, and required UI states (populated in detail by **`ac-design-ui`** *before* building screens).
5. **`DECISIONS.md`** — Dated **Accepted Decisions**, **Rejected Options** (stops AI from re-proposing them), and **Landmines** (*"don't touch X without checking Y"*).
6. **`AGENTS.md`** + **`CLAUDE.md`** + **`GEMINI.md`** — Always-on rules for every AI coding agent (`CLAUDE.md` and `GEMINI.md` each contain just `@AGENTS.md`).

Keep each file short and scannable (under ~100 lines) — sprawling specs get ignored by AI agents.

## Phase 3: Quick Fresh-Eyes Check & First Working Slice

1. **Optional fresh-eyes ("Goldfish") plan check:** Before scaffolding, if the host supports fresh subagents (or `linecook` MCP), have a fresh-context reviewer read **only** the 4 living docs (no chat history) to spot unstated assumptions, missing error states, or a verification command that doesn't actually test the changed code. Summarize any real gaps in plain English and ask the owner before fixing them. *(Skip for tiny single-page prototypes; if subagents aren't available, do a strict self-check against the 4 docs.)*
2. Break v1 into **2–4 small milestones**, each with:
   - One plain-English goal
   - One acceptance check ("open X, do Y, see Z")
3. **Halt for approval** if the plan check surfaced any decision, then run **`ac-model-entities`** (entities, invariants, and ports) and **`ac-design-ui`** (`DESIGN.md`, semantic tokens, and starter UI primitives) *before* building **Milestone 1** via `ac-build-feature`.
