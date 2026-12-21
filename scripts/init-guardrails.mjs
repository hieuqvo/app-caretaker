#!/usr/bin/env node
/**
 * Scaffolds the living App Caretaker guardrail docs into a target project directory:
 *   APP_PLAN.md, ARCHITECTURE.md, DOMAIN_MODEL.md, DESIGN.md, design-tokens.json, DECISIONS.md, AGENTS.md, CLAUDE.md, GEMINI.md
 *
 * Usage:
 *   node scripts/init-guardrails.mjs --target /path/to/app --type web-app --name "My App" [--style calm-workspace] [--primary "#0f766e"] [--sync-tokens] [--force]
 */

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { buildDefaultTokens, STYLE_PRESETS, syncDesignTokens } from "./sync-design-tokens.mjs";

const VALID_TYPES = new Set(["website", "web-app", "desktop-app", "mobile-app"]);

const STYLE_LOCK_CONTRACT =
  "Selected Design Style (`design-tokens.json` & `DESIGN.md`) stays locked across all screens and companion apps; change styles only in `design-tokens.json` and re-run `sync-design-tokens.mjs`.";

const STACK_PRESETS = {
  website: {
    interface: "Next.js (App Router) + Tailwind CSS v4 + shadcn/ui + optional embedded Payload CMS",
    logicData: "Pure content entities in `src/core/` + static MDX or Payload CMS (SQLite/Postgres)",
    tokenFile: "src/styles/tokens.css",
    designNotes: "shadcn/ui (Radix/Base UI) + Tailwind CSS v4 @theme + CSS variables (imported by `src/app/globals.css`), next/font, WCAG 2.2 AA contrast",
    runCmd: "npm run dev",
    checkCmd: "npm run build",
    folders: [
      "`src/app/` — Next.js pages, layouts, metadata, `sitemap.ts`, `robots.ts`.",
      "`src/components/` — Reusable UI components (Server Components by default; `\"use client\"` on interactive leaves only).",
      "`src/core/` — Pure content entities, Zod form schemas, and formatting rules (no UI/DB imports).",
      "`src/data/` — Server-only loaders (`import \"server-only\"`; Payload Local API uses `overrideAccess: false` with `user`).",
      "`tests/` — Smoke and accessibility/form checks.",
    ],
    contracts: [
      "Public page URLs and navigation links stay stable unless approved by the owner.",
      "No secrets exposed in `NEXT_PUBLIC_*` environment variables.",
      STYLE_LOCK_CONTRACT,
    ],
  },
  "web-app": {
    interface: "Next.js (App Router) + Tailwind CSS v4 + shadcn/ui — upgrades smoothly from `ac-create-website`",
    logicData: "Pure domain (`src/core/`) + Portable PostgreSQL (`pg` + Drizzle ORM, local Docker -> AWS Aurora / Supabase) + Better Auth",
    tokenFile: "src/styles/tokens.css",
    designNotes: "shadcn/ui (Radix/Base UI) + Tailwind CSS v4 @theme + CSS variables (imported by `src/app/globals.css`), next/font, Loading/Empty/Error states",
    runCmd: "npm run dev",
    checkCmd: "npm run build && npx vitest run",
    folders: [
      "`src/app/` — Thin Next.js pages, Server Actions, and Route Handlers (`/api/health`, `/api/auth`).",
      "`src/components/` — Pure visual components (zero DB imports, zero raw SQL).",
      "`src/core/` — Pure entities, invariants, safe DTOs, repository ports, and use cases (zero UI/DB driver imports).",
      "`src/data/` — Server-only Drizzle Postgres schema, migrations, DAL (`verifySession`), DTO mappers, and storage adapter.",
      "`tests/` — Fast unit tests for `src/core/` + CRUD & authorization smoke tests.",
    ],
    contracts: [
      "Every protected read/write checks authentication and ownership inside the DAL/use-case layer (never Middleware alone).",
      "All DB connections use `DATABASE_URL` (+ optional `DIRECT_URL` for migrations) with zero proprietary provider-SDK lock-in.",
      "Only safe DTOs are serialized to Client Components (never raw DB rows).",
      STYLE_LOCK_CONTRACT,
    ],
  },
  "desktop-app": {
    interface: "Tauri v2 (React/TypeScript + Tailwind CSS v4 + shadcn/ui frontend + lightweight Rust backend)",
    logicData: "Rust domain structs (`src-tauri/src/domain/`) + SQLite in OS `app_data_dir()`",
    tokenFile: "src/styles/tokens.css",
    designNotes: "shadcn/ui (Radix/Base UI) + Tailwind CSS v4 @theme + CSS variables, bundled local fonts (offline-safe), keyboard focus & OS theme sync",
    runCmd: "npm run tauri dev",
    checkCmd: "npm run build && cargo check --manifest-path src-tauri/Cargo.toml",
    folders: [
      "`src/` — React UI screens, reusable components, and single typed IPC wrapper (`src/lib/ipc.ts`).",
      "`src-tauri/src/domain/` — Pure Rust entities, invariant checks, and state transitions.",
      "`src-tauri/src/storage/` — SQLite migrations, parameterized queries, and atomic file writes inside `app_data_dir()`.",
      "`src-tauri/src/commands/` — Narrow, allowlisted `#[tauri::command]` IPC handlers validating untrusted UI inputs.",
      "`src-tauri/capabilities/` — Deny-by-default least-privilege Tauri v2 capability JSON files.",
      "`tests/` — Golden snapshot fixtures and automated verification checks.",
    ],
    contracts: [
      "User data is stored only inside OS `app_data_dir()` (never inside the app install directory).",
      "No broad `shell:allow-execute` or blanket `fs:write-all` capabilities granted to the UI window.",
      STYLE_LOCK_CONTRACT,
    ],
  },
  "mobile-app": {
    interface: "React Native with Expo + Expo Router + typed tokens (`src/theme/tokens.ts`) + optional React Native Reusables",
    logicData: "Pure domain (`src/core/`) + local-first `expo-sqlite` (WAL mode + migrations) + `expo-secure-store` for tokens",
    tokenFile: "src/theme/tokens.ts",
    designNotes: "Typed semantic tokens + useColorScheme() light/dark, expo-font, >= 44pt tap targets, SafeAreaView",
    runCmd: "npx expo start",
    checkCmd: "npx tsc --noEmit",
    folders: [
      "`app/` — Thin Expo Router screens and navigation layouts (`_layout.tsx`, `(auth)/`, `(tabs)/`).",
      "`src/components/` — Touch-friendly UI components (>= 44pt targets, safe-area aware).",
      "`src/core/` — Pure entities, invariants, ports, and business logic (zero React Native / Expo imports).",
      "`src/data/` — `expo-sqlite` init/migrations, parameterized repositories, offline outbox queue, API client, and `expo-secure-store` wrapper.",
      "`tests/` — Unit tests for `src/core/` and offline/sync edge cases.",
    ],
    contracts: [
      "Auth tokens and secrets live strictly in `expo-secure-store` (never `AsyncStorage` or bundled constants).",
      "Core screens handle Loading, Empty, Offline, and Error + Retry states gracefully.",
      STYLE_LOCK_CONTRACT,
    ],
  },
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function buildFiles(appName, appType, styleName = "calm-workspace", primaryOverride = null) {
  const preset = STACK_PRESETS[appType];
  const tokens = buildDefaultTokens(styleName);
  if (primaryOverride) {
    tokens.colors.light.primary = primaryOverride;
  }
  const date = todayIso();

  const appPlan = `# ${appName} — App Plan

## What This App Does
<2–3 plain-English sentences: who it's for and the main problem it solves.>

## App Type
${appType}

## Core User Journeys (Must Always Work)
1. **<Journey 1>:** <User does X and sees Y.>
2. **<Journey 2>:** <User does A and sees B.>

## v1 Milestones
- [ ] **Milestone 1 (Foundation):** Model core entities (\`DOMAIN_MODEL.md\`), lock design tokens (\`DESIGN.md\`), and build the first working slice — *Check:* \`${preset.checkCmd}\`
- [ ] **Milestone 2:** <Next core user journey> — *Check:* <how to verify>

## Feature Ledger
| Feature | Status | Notes |
| :--- | :--- | :--- |
| Core entity model (\`DOMAIN_MODEL.md\`) | Planned | Model before business logic |
| Design system & tokens (\`DESIGN.md\`) | Planned | Define before building UI screens |
| <Core flow 1> | Planned | Milestone 1 |
| <Nice-to-have> | Backlog | After v1 |

## Out of Scope (Do Not Build Yet)
- <Feature explicitly deferred to keep v1 clean and simple>
`;

  const architecture = `# ${appName} — Architecture ("Map of the House")

## Stack (Plain English)
- **Interface (what users see):** ${preset.interface}
- **Logic & data:** ${preset.logicData}
- **How to run locally:** \`${preset.runCmd}\`
- **How to check nothing is broken:** \`${preset.checkCmd}\`

## Folder Map (Where Things Belong)
${preset.folders.map((f) => `- ${f}`).join("\n")}

## Dependency Direction (Separation of Concerns)
- UI calls thin use cases / Server Actions / typed IPC — never raw DB drivers or SQL.
- Core (\`src/core/\` or \`src-tauri/src/domain/\`) owns entities, invariants, and ports with zero UI or DB driver imports.
- Data/adapters implement ports and return explicit safe DTOs.

## Do-Not-Break Contracts
${preset.contracts.map((c) => `- ${c}`).join("\n")}
`;

  const domainModel = `# ${appName} — Domain Model (Entities First)

Define entities, invariants, allowed state transitions, ownership, and safe DTO fields **before** writing business logic, API routes, or UI screens.

## Entities

### <PrimaryEntity>
- **Fields:** \`id\` (string/UUID), \`title\` (string, required, trimmed), \`status\` (\`draft | active | archived\`), \`createdAt\`, \`updatedAt\`
- **Invariants (must always be true):**
  - \`title\` cannot be blank (1–200 chars).
- **Allowed state transitions:**
  - \`draft -> active\`, \`active -> archived\` (forbid \`archived -> draft\`).
- **Ownership & access:** <Who can create, read, update, delete>
- **Safe DTO fields (sent to UI):** \`id\`, \`title\`, \`status\`, \`createdAt\` *(never include secrets/internal flags)*

## Relationships & Delete Rules
- <e.g., Each Item belongs to one User; deleting a User archives or cascades Items explicitly.>

## Ports (Abstract Interfaces in \`src/core/ports/\`)
- \`<PrimaryEntity>Repository\`: \`findById\`, \`listByOwner\`, \`save\`, \`delete\`
`;

  const designDoc = `# ${appName} — Design System (Tokens Before Screens)

Lock visual direction, semantic tokens, reusable UI primitives, and required UI states **before** building feature screens.

## Visual Direction
- **Mood (2–3 words):** <e.g., calm, crisp, utilitarian>
- **Theme mode:** <light | dark | light + dark>
- **Density & navigation:** <e.g., airy landing page | compact workspace | bottom-tab mobile>
- **Stack design defaults:** ${preset.designNotes}

## Style Lock
- **Selected style:** \`${tokens.styleName}\` (${tokens.mood})
- **Lock rule:** Keep this exact style across all screens and companion apps (website, web app, desktop, mobile). Edit only \`design-tokens.json\`, then re-run \`sync-design-tokens.mjs\` — never hand-edit generated token files.

## Canonical Token Source
- \`design-tokens.json\`

## Token File
- \`${preset.tokenFile}\`
${appType === "website" || appType === "web-app" ? "\n*Next.js:* import `../styles/tokens.css` from `src/app/globals.css` right after `@import \"tailwindcss\";`.\n" : ""}

## Semantic Color Tokens
- \`background\` — main app canvas
- \`surface\` — cards, panels, dialogs
- \`foreground\` — primary readable text (>= 4.5:1 contrast)
- \`muted\` — secondary labels and metadata
- \`primary\` / \`primary-foreground\` — main call-to-action accent
- \`danger\` — destructive actions and errors
- \`border\` — subtle 1px dividers and inputs

## Typography & Spacing
- **Fonts:** <Specify via \`ac-design-ui\`; use local bundled fonts on desktop for offline support>
- **Scale:** spacing \`4 / 8 / 12 / 16 / 24 / 32 / 48\`, radii \`sm / md / lg / full\`

## Reusable UI Primitives (\`src/components/ui/\`)
- ${appType === "mobile-app" ? "Owned native primitives (optional React Native Reusables `@rn-primitives` for dialogs/selects): `Button`, `Input`, `Card`, `Badge`, `Dialog`, `EmptyState`, `ErrorState`, `Skeleton`" : "**Default UI library:** `shadcn/ui` (Radix/Base UI headless primitives) + Tailwind CSS v4 styled via `src/styles/tokens.css` — add components into `src/components/ui/` (`Button`, `Input`, `Card`, `Badge`, `Dialog`, `Tabs`, `Select`, `EmptyState`, `ErrorState`, `Skeleton`)"}

## Required UI States
- Every interactive control and async screen handles: **Default**, **Focus-visible**, **Disabled**, **Loading**, **Empty**, **Error + Retry** *(and **Offline** on mobile/desktop)*.

## Accessibility & Visual Rules
- No raw hex colors, raw Tailwind palette classes (e.g., \`bg-blue-500\`), hardcoded font names, or one-off button/card styles in feature screens — read from semantic tokens and \`src/components/ui/\`.
- Meet WCAG 2.2 AA contrast, keyboard focus rings, explicit form labels, and \`prefers-reduced-motion\` (>= 44pt/48dp tap targets on mobile).
`;

  const decisions = `# ${appName} — Decisions & Landmines

Log choices once so future AI sessions don't re-debate or accidentally undo them.

## Accepted Decisions
- **${date} — App type & stack (${appType}):** Chose ${preset.interface} with ${preset.logicData} for clean separation of concerns and low vendor lock-in.
- **${date} — Locked Design Style (\`${tokens.styleName}\`):** Canonical tokens live in \`design-tokens.json\`; generated platform token files are kept in sync with \`scripts/sync-design-tokens.mjs\` across screens and companion apps.

## Rejected Options (Do Not Re-Propose Without New Evidence)
- **Skipping entity modeling before business logic:** Causes duplicated validation and drifting field names across UI and DB.

## Landmines (Read Before Editing)
- **<Area / file>:** <Record sneaky traps here as soon as you discover them.>
`;

  const agents = `# AGENTS.md — Rules for AI Agents

Always read \`APP_PLAN.md\`, \`ARCHITECTURE.md\`, \`DOMAIN_MODEL.md\`, \`DESIGN.md\`, and \`DECISIONS.md\` before changing this project.

## Ground Rules
- **Plain English with the owner:** Avoid unexplained jargon; summarize what will change and what won't.
- **Entities before business logic:** Update \`DOMAIN_MODEL.md\` and pure entity types/invariants before writing use cases, DB queries, or UI forms.
- **Design system first:** Reuse \`src/components/ui/\` primitives and semantic tokens from \`DESIGN.md\` / \`design-tokens.json\` (\`${preset.tokenFile}\`). Do not scatter raw hex colors, raw Tailwind palette classes (\`bg-blue-500\`), hardcoded fonts, or one-off button/card styles — and never hand-edit generated token files (edit \`design-tokens.json\` and run \`sync-design-tokens.mjs\`).
- **Stay in your lane:** Put every new file in the matching folder from \`ARCHITECTURE.md\`. Keep UI, core logic, and data adapters strictly separated.
- **Small, safe edits:** Only touch files needed for the requested feature. Never reformat unrelated files, swap libraries, or delete existing behavior silently.
- **Respect history:** Never undo an **Accepted Decision** or step on a **Landmine** in \`DECISIONS.md\` without flagging it first.
- **Optional Pi helper:** OFF (enable only via \`ac-pi-helper\` for easy, repeating tasks; always verify output on disk).

## Feature-Add Checklist
1. Confirm scope in plain English (goal, files to touch, what won't be touched).
2. Update \`DOMAIN_MODEL.md\` + entity tests first if data shapes or state rules change.
3. Reuse existing \`src/components/ui/\` primitives, semantic tokens (\`DESIGN.md\`), and helpers; keep every Do-Not-Break Contract intact.
4. Run verification: \`${preset.checkCmd}\` (and boundary check via \`ac-architecture-check\`).
5. Update \`APP_PLAN.md\` (Feature Ledger), plus \`ARCHITECTURE.md\` / \`DESIGN.md\` / \`DECISIONS.md\` if structure, tokens, or choices changed.
`;

  return {
    "APP_PLAN.md": appPlan,
    "ARCHITECTURE.md": architecture,
    "DOMAIN_MODEL.md": domainModel,
    "DESIGN.md": designDoc,
    "design-tokens.json": `${JSON.stringify(tokens, null, 2)}\n`,
    "DECISIONS.md": decisions,
    "AGENTS.md": agents,
    "CLAUDE.md": "@AGENTS.md\n",
    "GEMINI.md": "@AGENTS.md\n",
  };
}

function main() {
  const parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: false,
    options: {
      target: { type: "string" },
      type: { type: "string" },
      name: { type: "string" },
      style: { type: "string", default: "calm-workspace" },
      primary: { type: "string" },
      "sync-tokens": { type: "boolean", default: false },
      force: { type: "boolean", default: false },
    },
  });

  const targetDir = path.resolve(parsed.values.target ?? process.cwd());
  const appType = (parsed.values.type ?? "").trim().toLowerCase();
  if (!VALID_TYPES.has(appType)) {
    throw new Error(
      `Missing or invalid --type '${parsed.values.type ?? ""}'. Expected one of: website, web-app, desktop-app, mobile-app.`,
    );
  }
  const styleName = (parsed.values.style ?? "calm-workspace").trim().toLowerCase();
  if (!(styleName in STYLE_PRESETS)) {
    throw new Error(
      `Invalid --style '${styleName}'. Expected one of: ${Object.keys(STYLE_PRESETS).join(", ")}.`,
    );
  }
  const primaryOverride = parsed.values.primary ? parsed.values.primary.trim() : null;
  if (primaryOverride && !/^#[0-9a-fA-F]{6}$/.test(primaryOverride)) {
    throw new Error(`Invalid --primary '${primaryOverride}'. Expected 6-digit hex like #0f766e.`);
  }
  const appName = (parsed.values.name ?? path.basename(targetDir)).trim() || "My App";

  fs.mkdirSync(targetDir, { recursive: true });
  const files = buildFiles(appName, appType, styleName, primaryOverride);
  const created = [];
  const skipped = [];

  for (const [filename, content] of Object.entries(files)) {
    const fullPath = path.join(targetDir, filename);
    if (fs.existsSync(fullPath) && !parsed.values.force) {
      skipped.push(filename);
      continue;
    }
    fs.writeFileSync(fullPath, content, "utf8");
    created.push(filename);
  }

  console.log(`Initialized App Caretaker guardrails in ${targetDir} (type=${appType}, style=${styleName}, name="${appName}")`);
  if (created.length > 0) console.log(`  Created: ${created.join(", ")}`);
  if (skipped.length > 0) console.log(`  Skipped existing (use --force to overwrite): ${skipped.join(", ")}`);
  if (parsed.values["sync-tokens"]) {
    const synced = syncDesignTokens({ rootDir: targetDir, target: appType });
    console.log(`  Synced tokens: ${synced.results.map((r) => r.relPath).join(", ")}`);
  }
  return 0;
}

try {
  process.exitCode = main();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
