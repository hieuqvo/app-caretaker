---
name: ac-pi-helper
description: Optional, OFF-by-default Pi coding-agent helper for easy and repeating tasks in App Caretaker. Explains how to toggle it on/off, what tasks are safe to delegate, and how to verify every output on disk.
---

# ac-pi-helper — Optional Pi Helper (Toggleable)

`app-caretaker` ships an optional, **OFF-by-default** wrapper around [`@earendil-works/pi-coding-agent`](https://github.com/earendil-works/pi/tree/main/packages/coding-agent) (`pi-helper/`) for **easy and repeating tasks** so builders can move faster without bloating the main conversation.

## 1. Toggle ON / OFF / Check Status

Run from the `app-caretaker` plugin directory:

```bash
# Check whether Pi helper is ON or OFF
node pi-helper/toggle.mjs status

# Turn ON (installs @earendil-works/pi-coding-agent into pi-helper/node_modules if needed)
node pi-helper/toggle.mjs on

# Turn ON with a specific default profile (local | cloud-anthropic | cloud-openai)
node pi-helper/toggle.mjs on --profile local

# Turn OFF immediately
node pi-helper/toggle.mjs off
```

Settings are stored locally in gitignored `pi-helper/config.local.json`. API keys go in gitignored `pi-helper/.env` (copy from `pi-helper/.env.example`) — never commit keys.

*(Note: If the user already has the `linecook` MCP plugin enabled and prefers it, use `linecook` instead of double-running Pi.)*

## 2. When to Use Pi Helper (ONLY When Status is ON)

**Good fits (easy & repeating tasks):**
- Repetitive UI sections, boilerplate pages, or form fields matching an existing pattern
- Copy/content updates across multiple markdown/HTML/JSON files
- Simple unit test scaffolding matching an existing test file
- Cleaning up obvious boilerplate, dead comments, or formatting clutter in a single file

**Never delegate to Pi helper:**
- Product interviews, architecture choices, or `APP_PLAN.md` / `DECISIONS.md` changes
- Authentication, permissions, payments, security rules, or database migrations
- Cross-cutting refactors touching many files
- Anything requiring unsandboxed shell commands (`run.mjs` intentionally exposes only `none`, `read-only`, and `edit` — never `full`)

## 3. Running a Task & Verifying Output

```bash
node pi-helper/run.mjs \
  --task "Short concrete instruction" \
  --workspace "/path/to/project" \
  --mode read-only \
  --files "src/example.ts"
```

- Always inspect returned drafts or edits on disk before telling the user they're done.
- Run the project's test/build/smoke command from `AGENTS.md` after applying any Pi-assisted edit.
- If `toggle.mjs status` reports **OFF**, do not force-enable it — handle the task directly with the primary agent and mention once that the optional Pi helper can be toggled on anytime.
