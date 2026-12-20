# Desktop App Best Practices — Tauri v2 + React + TypeScript

Deep engineering checklist distilled from Tauri v2 official documentation (`v2.tauri.app` — Security, Capabilities/ACL, IPC Commands, Path & SQL plugins), Clean Architecture, and cross-platform desktop engineering best practices.

---

## 1. Strict UI ↔ Rust Backend Separation of Concerns
```text
src/                        # React/TypeScript frontend (presentation & local UI state ONLY)
├── screens/                # App views/pages
├── components/             # Reusable UI widgets
├── lib/ipc.ts              # Thin, strictly-typed wrapper over invoke() — single IPC entry point
└── types/dto.ts            # Shared DTO shapes matching DOMAIN_MODEL.md & Rust serde structs

src-tauri/src/              # Rust backend (owns domain invariants, SQLite, OS paths, file I/O)
├── domain/                 # Pure Rust entities, value validation, allowed state transitions
├── storage/                # SQLite pool, migrations, atomic file helpers using app_data_dir()
├── commands/               # Narrow, allowlisted #[tauri::command] handlers calling domain + storage
└── lib.rs / main.rs        # App setup, managed state, graceful shutdown
src-tauri/capabilities/     # Least-privilege Tauri v2 capability JSON files
```

- **Model entities before commands (`ac-model-entities`):** define entities, invariants, and typed DTOs in `DOMAIN_MODEL.md` first, implement them in `src-tauri/src/domain/` with Rust unit tests (`cargo test`), and mirror only safe DTO fields in `src/types/dto.ts`.
- **Single IPC client:** never sprinkle raw `invoke("...")` string literals across React components — route every call through typed functions in `src/lib/ipc.ts`.

## 2. Tauri v2 Security & Capabilities (Least Privilege)
- **Deny by default:** Tauri v2 blocks all core and plugin commands until explicitly granted to a named window in `src-tauri/capabilities/*.json`. Keep permissions minimal and window-scoped.
- **Never expose raw shell or blanket filesystem access:**
  - Avoid `shell:allow-execute` and blanket `fs:read-all` / `fs:write-all` permissions.
  - Never let the frontend read/write the SQLite file via the generic `fs` plugin — encapsulate all DB access inside narrow `#[tauri::command]` handlers in Rust.
  - If users pick external files, use the native OS file picker (`@tauri-apps/plugin-dialog`) so only explicitly user-selected paths are accessed.
- **Treat IPC input as untrusted:** validate every argument in Rust (`domain/`) before touching SQLite or disk; use parameterized queries exclusively (`sqlx` / `rusqlite` bindings).
- **Content Security Policy (CSP):** keep a strict CSP in `tauri.conf.json` (no unsafe inline scripts or unrestricted remote origins).

## 3. Safe Local Persistence & Cross-Platform Hygiene
- **OS-standard data directories:** always resolve writable paths via `app.path().app_data_dir()` (Windows `%APPDATA%`, macOS `~/Library/Application Support`, Linux `~/.local/share`) — never write user data next to the executable (read-only in production installers and wiped on upgrades).
- **SQLite integrity:** enable `PRAGMA journal_mode = WAL;` and `PRAGMA foreign_keys = ON;`, run versioned SQL migrations on startup inside a transaction, and keep a clean user-triggered backup/export command.
- **Atomic file writes:** when writing JSON/config/export files, write to a temp file in the same directory and atomically rename so a crash or power loss never leaves a half-written corrupt file.
- **Cross-platform paths & encoding:** always use `PathBuf::join` (never hardcode `/` vs `\`), watch case-sensitive filenames on Linux, handle UTF-8 cleanly (strip UTF-8 BOM on user-edited JSON files on Windows).

## 4. Offline-First UX, Diagnostics & Distribution
- **Clear error recovery:** return structured, plain-English error messages across IPC (never panic/unwrap on user input or missing files); show friendly dialogs with actionable retry/export options.
- **Clean lifecycle:** close DB pools, file watchers, and background timers cleanly on window/app exit; rotate local logs without recording secrets.
- **Distribution readiness:** verify fresh-install startup with an empty `app_data_dir`, test save → quit → reopen persistence, configure app identifier/icons/version in `tauri.conf.json`, and document code-signing & updater choices in `DECISIONS.md` before public release.
