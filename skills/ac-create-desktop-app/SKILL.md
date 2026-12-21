---
name: ac-create-desktop-app
description: Guide non-technical builders through planning, structuring, and packaging a desktop app (Windows, macOS, Linux) with best practices for UI/system boundaries, safe local storage, offline-first UX, paths, and distribution.
---

# ac-create-desktop-app — Build a Solid Desktop App

Use for installable Windows, macOS, or Linux apps (local-first tools, file processors, utilities, dashboards). If a browser app with zero install works just as well, suggest `ac-create-web-app` first. For deep Tauri v2 Capabilities/ACL, typed Rust IPC commands, `app_data_dir()` SQLite persistence, and atomic write rules, read [best-practices.md](./references/best-practices.md).

## 1. Quick Plain-English Interview
Ask 4–5 short questions (via `ac-plan` rules):
1. **Which computers need it?** (Windows only, macOS only, or Windows + macOS + Linux)
2. **Does it work completely offline, or sync with the cloud?**
3. **Does it read/write local files, sit in the system tray, or use keyboard shortcuts?**
4. **Who installs it?** (just you, a small team, or public customers expecting signed installers/auto-updates)
5. **What is the #1 task a user does in version 1?**

## 2. Recommended Boring Stack
- **Default desktop framework & UI library:** **Tauri v2** (React/TypeScript frontend with **Tailwind CSS v4** + **`shadcn/ui`** Radix/Base UI primitives in `src/components/ui/`, styled via `design-tokens.json` + lightweight Rust backend in `src-tauri/`) — small installers, low memory, strong OS permission boundaries, and shared React/UI components with `ac-create-website` / `ac-create-web-app`.
- **Local storage:** **SQLite** (single reliable file) or versioned JSON files with atomic writes inside the OS app-data folder.
- **Only switch away if required:** use Electron only if a required desktop plugin strictly depends on bundled Node/Chromium APIs, and record why in `DECISIONS.md`.

## 3. Desktop App Best Practices (Bake In From Day 1)
- **Strict UI ↔ system boundary (Tauri IPC):**
  - `src/` — React UI screens and presentation only.
  - `src-tauri/src/` — narrow, typed, allowlisted Tauri commands for filesystem/OS actions (least-privilege capabilities in `tauri.conf.json` / `capabilities/`).
  - **Never** expose raw shell execution or unrestricted arbitrary-path writes directly to the UI layer.
- **Use OS-standard data folders:** store user data/settings/logs in the OS app-data directory (`AppData`, `Application Support`, XDG config) — never inside the app's install folder (read-only on many systems and wiped on upgrade).
- **Safe local persistence:** write files atomically (write temp file → rename), handle backups/export cleanly, version the settings/data schema so app upgrades never corrupt old user files.
- **Cross-platform hygiene:** always use path helpers (never hardcode `/` vs `\`), watch case-sensitive filenames, handle UTF-8 cleanly (and strip UTF-8 BOM on JSON reads on Windows).
- **Resilient offline UX & diagnostics:** clear plain-English error dialogs (never silent crashes), rotate local logs without secrets, clean shutdown of background tasks/timers.
- **Distribution readiness:** installer build script, app icon, version number, upgrade path, and (for public users) code signing + auto-update plan noted in `DECISIONS.md`.

## 4. Boilerplate Setup & Build Order
1. Run **`ac-plan`** to confirm the recap and scaffold the living docs (`APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md`, `DESIGN.md`, `DECISIONS.md`, `AGENTS.md` — or run `node <plugin-root>/scripts/init-guardrails.mjs --type desktop-app --name "<App Name>"`).
2. Run **`ac-model-entities`** (entities, SQLite schema, safe IPC DTOs, Rust `src-tauri/src/domain/`) and **`ac-design-ui`** (`DESIGN.md`, user-customized `design-tokens.json`, generated `src/styles/tokens.css`, bundled local fonts for offline safety, OS theme sync, and default **`shadcn/ui` + Tailwind CSS v4** primitives in `src/components/ui/`) *before* building feature screens. Sync via `node <plugin-root>/scripts/sync-design-tokens.mjs --root <dir> --target desktop-app` (pass `--source <path/to/design-tokens.json>` to match a web companion).
3. **Initialize from the official Tauri v2 boilerplate + default UI library** (see `ac-plan/references/boilerplates.md`):
   - Check prerequisites first (`node -v` and `rustc --version`).
   - Scaffold + UI libs: `npx --yes create-tauri-app@latest <app-name> --template react-ts --manager npm --identifier com.example.<app-name> --yes`, `npm install`, install `tailwindcss @tailwindcss/vite`, configure `@/*` alias, import `src/styles/tokens.css`, then run `npx shadcn@latest init -d` + `npx shadcn@latest add button input card badge dialog tabs select -y`.
   - Replace `"csp": null` in `src-tauri/tauri.conf.json` with a strict CSP, keep `src-tauri/capabilities/` deny-by-default & least-privilege (never broad `shell:allow-execute` or `fs:write-all`), encapsulate SQLite in typed Rust `#[tauri::command]` handlers using `app.path().app_data_dir()`, and route all frontend calls through one typed `src/lib/ipc.ts`. Verify `npm run build`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, and `cargo test --manifest-path src-tauri/Cargo.toml` before Milestone 1.
4. Build Milestone 1 end-to-end, then add each feature via **`ac-build-feature`** (and optionally `ac-pi-helper` when enabled for repetitive UI views or tests).
5. **Release check:** run **`ac-architecture-check`** (`scripts/check-boundaries.mjs --type desktop-app`), test fresh startup with empty `app_data_dir`, verify save/restart persistence, check error dialogs, and build the real installer/package.
