# AGENTS.md — Contributor Guide

- Keep `agents/app-caretaker.md`, all `skills/ac-*/SKILL.md` files, and `skills/ac-plan/references/templates.md` consistent with each other.
- Keep `rules/AGENTS.md` strictly scoped to projects containing `APP_PLAN.md`, `ARCHITECTURE.md`, or `DECISIONS.md` so unrelated repos stay unaffected.
- Keep plugin manifests (`plugin.json`, `.antigravity-plugin/plugin.json`, `.claude-plugin/*.json`, `.codex-plugin/plugin.json`, `.cursor-plugin/plugin.json`, `gemini-extension.json`) in sync on version bumps and saved as UTF-8 without BOM.
- Keep `pi-helper/` **OFF by default** (`pi-helper/config.json` `"enabled": false`) and never commit `pi-helper/config.local.json`, `pi-helper/.env`, or `pi-helper/node_modules/`.
- Run `node tests/validate.mjs` before finishing changes.
