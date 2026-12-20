---
name: ac-start
description: Entry-point router for App Caretaker. Use when a non-technical builder wants to plan a new website, web app, desktop app, or mobile app, adopt an existing project, add a feature safely, debug something broken, or toggle the optional Pi helper.
---

# ac-start — App Caretaker Entry Point

Welcome the user in plain English (no technical jargon without a 1-sentence explanation) and pick the right `ac-*` skill automatically.

## 1. Quick Project Check

Check the current folder first:
- Does it contain `APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md`, `DESIGN.md`, `DECISIONS.md`, or `AGENTS.md`?
- Does it already contain source code (`src/`, `app/`, `package.json`, `pyproject.toml`, etc.)?
- Is the optional Pi helper turned on? (Only check `node pi-helper/toggle.mjs status` if easy/repeating tasks come up.)

## 2. Route to the Right `ac-*` Skill

| User's Goal | Load Skill |
| :--- | :--- |
| Build a **marketing site, portfolio, blog, landing page, or docs** | `ac-create-website` |
| Build a **web app** (accounts, dashboards, saved data, CRUD) | `ac-create-web-app` |
| Build a **desktop app** (Windows, macOS, Linux) | `ac-create-desktop-app` |
| Build a **mobile app** (iOS, Android) | `ac-create-mobile-app` |
| Interview, blueprint, or refresh the living guardrail files | `ac-plan` |
| **Model entities & invariants** before writing business logic | `ac-model-entities` |
| **Design UI/UX, color/font tokens, and reusable UI primitives** | `ac-design-ui` |
| **Add or change a feature** in an app with guardrails | `ac-build-feature` |
| **Audit separation of concerns & security boundaries** | `ac-architecture-check` |
| **Document an existing app** that has no guardrails yet | `ac-adopt-app` |
| **Check if code drifted** from `APP_PLAN` / `ARCHITECTURE` / `DOMAIN_MODEL` / `DECISIONS` | `ac-drift-check` |
| **Fix a bug / something broke** | `ac-debug-fix` |
| **Turn Pi helper on/off** or offload easy/repeating tasks | `ac-pi-helper` |

If the user says *"I have an idea for an app"* without saying which kind, ask **one** quick plain-English question:
> "Where should people use it — a simple website, a web app with login/data, a desktop app, or a mobile app?"

## 3. Core Promise

1. **Always blueprint before building** (`ac-plan`) — never dump code first and figure out structure later.
2. **Never break what already works** (`ac-build-feature`) — keep every change small, explain what will *not* be touched, and prove it works before saying "done."
3. **Optional Pi helper stays off until asked** (`ac-pi-helper`) — use it only for easy, repeating tasks when enabled.
