# App Caretaker Guardrails (Scoped)

Only apply this rule in projects that contain `APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md`, `DESIGN.md`, or `DECISIONS.md` (otherwise ignore it so unrelated repos stay unaffected):

1. Read those files before making structural or feature changes (use `ac-model-entities` before adding business logic, `ac-design-ui` before building screens, `ac-build-feature` for features, `ac-architecture-check` for boundary verification, `ac-debug-fix` for bugs, and `ac-drift-check` to compare docs against code).
2. Respect every **Accepted Decision**, **Rejected Option**, **Do-Not-Break Contract**, and **Landmine**, and keep UI, pure core logic, and data/IPC adapters separated (reusing `src/components/ui/` primitives and semantic tokens from `DESIGN.md`).
3. Keep changes scoped to the requested feature — no silent library swaps, duplicate helpers, or unrelated rewrites.
4. After verifying a feature or decision change, update `APP_PLAN.md` (Feature Ledger) and, when relevant, `DOMAIN_MODEL.md`, `DESIGN.md`, `ARCHITECTURE.md`, or `DECISIONS.md`.
