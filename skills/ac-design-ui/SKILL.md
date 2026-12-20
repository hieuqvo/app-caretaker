---
name: ac-design-ui
description: Plain-English UI/UX and design-system subskill for App Caretaker. Runs after ac-plan/ac-model-entities and BEFORE building screens — defines DESIGN.md visual direction, semantic tokens, reusable UI primitives, UI states, and accessibility rules across web, desktop, and mobile.
---

# ac-design-ui — Design System Before Screens

Never scatter raw hex colors, random fonts, or one-off button styles across feature screens. Define a **small, intentional design system** first so every screen looks cohesive and future AI sessions follow the same visual language. For anti-"AI slop" rules, the UI state matrix, accessibility checks, and copy-paste token starters, read [design-guidelines.md](./references/design-guidelines.md).

## Why Design System First Prevents UI Drift
When AI jumps straight into pages without a design contract, every screen picks slightly different shades, spacing, and button styles—and forgets loading, empty, or error states. Locking **`DESIGN.md` → tokens → reusable primitives** once gives the whole app one visual source of truth.

## Step 1: Plain-English Look & Feel Interview
Ask **4–5 short questions** (no design jargon without a 1-line explanation):
1. **Vibe & personality:** how should it feel in 2–3 words? *(e.g., calm & minimal, crisp & utilitarian, warm & editorial, bold & playful)*
2. **Color mood & themes:** light only, dark only, or both? Any brand color to keep (or should we pick a restrained neutral palette with 1 accent)?
3. **Visual references (optional):** any app/site you like—or would you like to draft screens/tokens first using **Stitch Design** (outputs `DESIGN.md` directly) or real-app patterns from **Mobbin**?
4. **Density & navigation:** airy marketing pages, compact data workspace, or simple bottom-tab mobile flow?
5. **Key screens & states:** which 2–4 screens come first in v1, and what should users see when data is **loading**, **empty**, **errored**, or **offline**?

End with a brief **5-line visual recap** (vibe, palette roles, fonts, nav layout, first primitives). **Halt for approval** before writing `DESIGN.md` or styling code.

## Step 2: Lock `DESIGN.md` + `design-tokens.json`
Create or update `DESIGN.md` and **`design-tokens.json`** (the single machine-readable source of truth) at the project root using `ac-plan/references/templates.md` or:

```bash
node <plugin-root>/scripts/init-guardrails.mjs \
  --target <dir> --type <website|web-app|desktop-app|mobile-app> --name "<App Name>" --style <preset>
```

Pick one of 4 curated starter presets (`calm-workspace`, `clean-editorial`, `warm-craft`, `crisp-minimal`) — or merge custom tokens / a **Stitch Design** export into `design-tokens.json`. Record the locked style in `DECISIONS.md` and `ARCHITECTURE.md` **Do-Not-Break Contracts**.

## Step 3: Build the 3-Layer Integration (Single Source → Generated Tokens → Primitives)

1. **Layer 1 — `DESIGN.md` + `design-tokens.json` (The Locked Contract):** documents mood, color roles (`background`, `surface`, `foreground`, `muted`, `primary`, `primaryForeground`, `accent`, `accentForeground`, `danger`, `success`, `warning`, `border`), typography, spacing, and radii.
2. **Layer 2 — Generated Platform Token File (Never Hand-Edit):**
   Generate platform tokens deterministically from `design-tokens.json`:
   ```bash
   node <plugin-root>/scripts/sync-design-tokens.mjs --root <dir> --target <website|web-app|desktop-app|mobile-app|all>
   ```
   - **Website & Web App (Next.js):** writes `src/styles/tokens.css` (imported right after `@import "tailwindcss";` in `src/app/globals.css`) + `next/font` in `layout.tsx`.
   - **Desktop App (Tauri v2):** writes the exact same `src/styles/tokens.css` + **bundled local fonts** (offline-safe) + OS theme sync.
   - **Mobile App (React Native + Expo):** writes typed `src/theme/tokens.ts` (`lightColors`, `darkColors`, `typography`, `spacing`, `radii`, `touchTargetMin`) + `useColorScheme()` + `expo-font`.
   - **Cross-app consistency:** for companion apps (e.g., Website + Web App + Desktop + Mobile), pass `--source <path/to/shared/design-tokens.json>` so every surface renders the **exact same** style. To change a style later, edit *only* `design-tokens.json` and re-sync all surfaces.
3. **Layer 3 — Reusable UI Primitives (`src/components/ui/`):**
   Build a small owned starter kit first—feature screens compose these instead of styling raw tags:
   - `Button`, `Input`, `Card`, `Badge`, `Dialog`/`Modal`, `EmptyState`, `ErrorState`, `Skeleton`.
   - Use **only** semantic classes (`bg-primary`, `text-foreground`, `colors.primary`) — forbid raw hex codes, raw Tailwind palette shades (`bg-blue-500`), and hardcoded font families.

## Step 4: Quick Visual, Sync & Accessibility Check
- Optionally keep a dev-only `/styleguide` route (or preview screen) displaying every primitive and state together.
- Verify sync and in-app consistency:
  - `node <plugin-root>/scripts/sync-design-tokens.mjs --root <dir> --check`
  - **`ac-architecture-check`** (`scripts/check-boundaries.mjs` flags out-of-sync token files, raw hex codes, raw Tailwind palette classes, and hardcoded fonts).
- Verify WCAG 2.2 AA basics:
  - Text contrast **≥ 4.5:1** (**≥ 3:1** for large text and UI controls/borders).
  - Visible keyboard focus rings (`:focus-visible`) on every interactive control.
  - Explicit labels on every form input; respect `prefers-reduced-motion`.
  - Mobile tap targets **≥ 44pt** (iOS) / **48dp** (Android) with safe-area insets.
