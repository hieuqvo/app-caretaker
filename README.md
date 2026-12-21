# app-caretaker

A friendly, **zero-setup plugin and `ac-*` skill suite** that helps non-technical builders plan, structure, and safely grow websites, web apps, desktop apps, and mobile apps—without letting AI agents create spaghetti code or undo past decisions.

Inspired by [`obra/superpowers`](https://github.com/obra/superpowers)'s one-command, multi-host plugin design. Default install is **100% pure Markdown** (no build step, no API keys required). An optional **Pi coding-agent helper** is included and stays **OFF** until you turn it on.

---

## One-Command Install

| Host | Install |
| :--- | :--- |
| **Antigravity** | `agy plugin install https://github.com/hieuqvo/app-caretaker` |
| **Claude Code** | `/plugin marketplace add hieuqvo/app-caretaker` → `/plugin install app-caretaker@app-caretaker` |
| **Gemini CLI** | `gemini extensions install https://github.com/hieuqvo/app-caretaker` |
| **Codex / Cursor** | Uses `.codex-plugin/plugin.json` / `.cursor-plugin/plugin.json` (or copy `skills/ac-*` to `~/.agents/skills/`) |

See [docs/install.md](docs/install.md) for local-clone and Windows PowerShell setup.

---

## How It Protects Your App

Before writing app code, `app-caretaker` creates **short, plain-English living files** that every future AI session obeys:

- **`APP_PLAN.md`** — Product summary, core journeys, phased v1 milestones, *Out of Scope*, and live **Feature Ledger**.
- **`ARCHITECTURE.md`** — 1-page "map of the house" (where screens, logic, data, and tests live, dependency direction) + **Do-Not-Break Contracts**.
- **`DOMAIN_MODEL.md`** — Core entities, invariants, allowed state transitions, safe DTOs, and repository ports (defined *before* business logic).
- **`DESIGN.md` + `design-tokens.json`** — Locked, user-customized visual style (`shadcn/ui` + Tailwind CSS v4 default on web/desktop, native tokens on mobile), synced identically across surfaces via `sync-design-tokens.mjs`, with required UI states.
- **`DECISIONS.md`** — Dated **Accepted Decisions**, **Rejected Options**, and **Landmines** (*"don't touch X without checking Y"*).
- **`AGENTS.md`** *(+ `CLAUDE.md` / `GEMINI.md` pointers)* — Always-on rules and the feature-add checklist for every coding agent.

---

## `ac-*` Skills Library

### Build by Category (With Best Practices)
| Skill | What It Guides |
| :--- | :--- |
| **`ac-create-website`** | Next.js (+ optional Payload CMS) sites — responsive layout, accessibility, SEO, speed, safe forms |
| **`ac-create-web-app`** | Cloud-ready Next.js apps (upgrades from website) — portable Postgres (local → AWS Aurora / Supabase), self-hosted auth, validation, smoke tests |
| **`ac-create-desktop-app`** | Tauri apps for Windows/macOS/Linux — typed IPC boundaries, OS app-data folders, atomic local storage, packaging |
| **`ac-create-mobile-app`** | React Native (Expo) apps for iOS & Android — navigation, touch & safe-area UX, offline states, secure storage, store readiness |

### Core Workflow Skills
| Skill | Purpose |
| :--- | :--- |
| **`ac-start`** | Entry-point router — checks project state and picks the right `ac-*` skill automatically |
| **`ac-plan`** | Plain-English interview (halt-for-approval recap) + living guardrail files + optional fresh-eyes ("Goldfish") plan check |
| **`ac-model-entities`** | Define entities, invariants, state transitions, safe DTOs, and repository ports *before* writing business logic |
| **`ac-design-ui`** | Define `DESIGN.md`, semantic design tokens, reusable `src/components/ui/` primitives, UI states, and accessibility rules *before* building screens |
| **`ac-build-feature`** | Safe feature loop: read docs → Impact Check → Feature Card (halt) → entities first → scoped edits → boundary & diff check → update Ledger |
| **`ac-architecture-check`** | Separation-of-concerns, abstraction, and platform-security audit powered by `scripts/check-boundaries.mjs` |
| **`ac-adopt-app`** | Read-only audit of an existing undocumented app → documents structure, Landmines, & optional folder contracts |
| **`ac-drift-check`** | Fresh-eyes comparison of docs vs. actual code — reports *only* differences so you decide whether to fix code or update docs |
| **`ac-debug-fix`** | Reproduce → root cause in plain English → smallest fix → regression check → log Landmine |
| **`ac-pi-helper`** | Optional, toggleable Pi helper for easy & repeating tasks (**OFF by default**) |

---

## Optional Toggleable Pi Helper

Want a lightweight worker powered by [`@earendil-works/pi-coding-agent`](https://github.com/earendil-works/pi/tree/main/packages/coding-agent) for **easy, repeating tasks** (boilerplate sections, repetitive CRUD forms, copy edits, test scaffolding)?

```bash
node pi-helper/toggle.mjs status                  # Check ON / OFF
node pi-helper/toggle.mjs on                      # Install Pi deps & turn ON (default: local)
node pi-helper/toggle.mjs on --profile local      # Pick default profile
node pi-helper/toggle.mjs off                     # Turn OFF immediately
```

Safety defaults: **OFF by default**, workspace-sandboxed (`none`, `read-only`, `edit` — never unsandboxed shell execution), tool-call capped, secret-redacted errors, and never used for architecture, auth, payments, or migrations.

*(If you already use [`linecook`](https://github.com/hieuqvo/linecook), `app-caretaker` works cleanly alongside it with zero conflicts.)*

---

## Repository Layout

```text
app-caretaker/
├── plugin.json                         # Antigravity root manifest
├── .antigravity-plugin/plugin.json     # Antigravity plugin metadata
├── .claude-plugin/                     # Claude Code plugin & marketplace manifests
├── .codex-plugin/plugin.json           # OpenAI Codex manifest
├── .cursor-plugin/plugin.json          # Cursor manifest
├── gemini-extension.json               # Gemini CLI extension manifest
├── AGENTS.md / CLAUDE.md / GEMINI.md   # Shared repo rules
├── agents/app-caretaker.md             # Main-agent & subagent persona
├── rules/AGENTS.md                     # Scoped rule (projects with APP_PLAN/ARCHITECTURE/DECISIONS only)
├── skills/ac-*/SKILL.md                # 14 composable plain-English skills + category & design references
├── scripts/                            # Zero-dep helpers (init-guardrails, sync-design-tokens, check-boundaries, check-drift)
├── pi-helper/                          # Optional OFF-by-default Pi helper (toggle.mjs, run.mjs, lib.mjs)
├── docs/                               # Per-host install guide (install.md) & sources catalog (sources.md)
└── tests/validate.mjs                  # Zero-dependency manifest, skill, script, toggle & sandbox test suite
```

## Verify Locally

```bash
node tests/validate.mjs
```

## License

MIT — see [LICENSE](LICENSE).
