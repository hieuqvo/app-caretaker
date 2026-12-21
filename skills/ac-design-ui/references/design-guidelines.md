# UI/UX Design & Token Guidelines

Reference rules for `ac-design-ui`. Synthesized from Anthropic's `frontend-design`, Vercel's `web-design-guidelines` & `composition-patterns`, Addy Osmani's `frontend-ui-engineering` & `accessibility-engineering`, Tailwind CSS v4 `@theme`, and W3C WCAG 2.2 AA.

---

## 1. Anti-"AI Slop" Aesthetic Rules
Generic AI-generated UIs all look the same (purple-blue gradients, vague card soup, interchangeable fonts). Avoid that by committing up front:
- **Intentional visual direction:** pick one concrete mood (e.g., editorial paper, crisp industrial tool, warm craft studio) and let spacing, borders, and type reflect it.
- **Restrained color palette:** use 90% neutral surfaces/text (`background`, `surface`, `foreground`, `muted`, `border`), **1 primary accent** for key actions, and semantic status colors (`danger`, `success`, `warning`).
- **Distinct typography pairing:** choose purposeful font weights and sizes with clear visual hierarchy (page title → section heading → body → caption/meta); avoid tiny low-contrast gray body text.
- **Earn every card & shadow:** prefer clean alignment, generous whitespace, and subtle `1px` borders over nesting cards inside cards with heavy drop shadows.
- **Consistent scale:** stick to a predictable spacing scale (`4 / 8 / 12 / 16 / 24 / 32 / 48`) and a small set of border radii (`sm / md / lg / full`).

---

## 2. Required UI State Matrix
Every interactive control and async screen must account for all relevant states—not just the happy path:

| State | Expected Behavior |
| :--- | :--- |
| **Default** | Clear hierarchy, readable contrast, obvious primary action. |
| **Hover** *(web/desktop)* | Subtle visual feedback (never shift layout size). |
| **Focus-visible** | Clear high-contrast focus ring for keyboard navigation. |
| **Active / Pressed** | Immediate tactile feedback on click or tap. |
| **Disabled** | Visually muted, non-interactive, explains *why* when helpful. |
| **Loading** | Skeleton or spinner matching final layout (zero layout jump). |
| **Empty** | Friendly plain-English explanation + single clear next action button. |
| **Error + Retry** | Plain-English message describing what happened + Retry button; preserve typed form input. |
| **Offline** *(mobile/desktop/PWA)* | Banner or state telling the user work stays local / can retry when reconnected. |

---

## 3. Accessibility & Component Composition
- **Semantic structure first:** `<header>`, `<nav>`, `<main>`, `<footer>`, proper heading order (`h1 → h2 → h3`), real `<button>` for actions and `<a>` for links (never clickable `<div>`s).
- **WCAG 2.2 AA contrast:** `>= 4.5:1` for normal text, `>= 3:1` for large text (`>= 18pt` / `24px`, or bold `>= 14pt` / `18.6px`) and essential UI borders/icons.
- **Forms & dialogs:** explicit `<label>` bound to every input, inline plain-English validation messages (`aria-describedby` / `aria-invalid`), focus trap + `Escape` close on modals/dialogs.
- **Motion & density:** honor `prefers-reduced-motion: reduce`; animate only `transform` and `opacity` (GPU-friendly).
- **Composition over prop sprawl:** keep `src/components/ui/` primitives small and composable (`<Card><CardHeader /><CardBody /></Card>`) instead of one giant component with 20 boolean flags.

---

## 4. Curated Style Presets & Cross-App `design-tokens.json` Sync

Instead of hand-copying hex codes between apps, lock **one** `design-tokens.json` file (light + dark palettes, typography, spacing, radii, `touchTargetMin`) and generate each platform's token file with `scripts/sync-design-tokens.mjs`.

| Preset | Mood | Primary (Light) | Radius `md` | Best For |
| :--- | :--- | :--- | :--- | :--- |
| `calm-workspace` *(default)* | Calm, clear, utilitarian | `#0f766e` (teal on slate) | `8px` | Dashboards, SaaS, tools |
| `clean-editorial` | Warm paper, composed, readable | `#1b5e4a` (forest on ivory, serif headings) | `6px` | Blogs, docs, marketing sites |
| `warm-craft` | Tactile, friendly, grounded | `#c2410c` (terracotta on sand) | `12px` | Consumer apps, creative studios |
| `crisp-minimal` | Sharp, focused, high-contrast | `#1d4ed8` (cobalt on monochrome) | `4px` | Developer tools, dense workspaces |

### Default UI Component Layer (`shadcn/ui` + Tailwind CSS v4)
- **Website, Web App (Next.js) & Desktop App (Tauri + React):** Default to **`shadcn/ui`** (built on Radix UI / Base UI headless primitives) + **Tailwind CSS v4**, copy-owned in `src/components/ui/`.
  - `scripts/sync-design-tokens.mjs` automatically emits all standard shadcn CSS variables (`--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--destructive`, `--destructive-foreground`, `--border`, `--input`, `--ring`, `--radius`) mapped directly from `design-tokens.json` in both `:root` and `.dark`.
  - When a user requests custom brand colors, fonts, or corner roundness, edit `design-tokens.json` (checking WCAG AA contrast) and re-run `sync-design-tokens.mjs` — every `shadcn/ui` component updates automatically without editing component code.
  - Install only the interactive components needed: `npx shadcn@latest add button input card badge dialog tabs select dropdown-menu`. Never hand-roll complex focus-trapped overlays or keyboard-navigable tabs/menus.
- **Mobile App (React Native + Expo):** Keep native-first primitives in `src/components/ui/` styled from generated `src/theme/tokens.ts`; optionally add **React Native Reusables** (`@rn-primitives`) if complex dialogs/menus/selects are needed.

### How Each Surface Imports the Generated File
- **Website & Web App (Next.js App Router):** keep app CSS in `src/app/globals.css` and import the generated file right after Tailwind:
  ```css
  @import "tailwindcss";
  @import "../styles/tokens.css";
  ```
- **Desktop App (Tauri v2 + React):** import `src/styles/tokens.css` (byte-for-byte identical to the web CSS!) and bundle `.woff2` font files locally under `src/assets/fonts/` for offline rendering.
- **Mobile App (React Native + Expo):** import `lightColors`, `darkColors`, `spacing`, `radii`, `typography`, and `touchTargetMin` from generated `src/theme/tokens.ts` and select light/dark with `useColorScheme()`.

### Multi-Surface Sync Playbook (Website + Web App + Desktop + Mobile)
- **Single monorepo:** keep one `design-tokens.json` at repo root and run `node <plugin-root>/scripts/sync-design-tokens.mjs --root . --target all` (generates both `src/styles/tokens.css` and `src/theme/tokens.ts`).
- **Separate repos:** pass `--source <path/to/primary-app/design-tokens.json>` when syncing each companion repo so all surfaces inherit identical tokens.
- **Drift check in CI / before shipping:** run `node <plugin-root>/scripts/sync-design-tokens.mjs --root <dir> --check` (exits non-zero if any generated file is missing or edited out of sync).

---

## 5. Generated Token Examples (Reference Only)

### A. Website & Web App / Desktop (`src/app/globals.css` or `src/styles/tokens.css` — Tailwind CSS v4)
```css
@import "tailwindcss";

:root {
  --background: #f8fafc;
  --surface: #ffffff;
  --foreground: #0f172a;
  --muted: #475569;
  --primary: #0f766e;
  --primary-foreground: #ffffff;
  --danger: #b91c1c;
  --border: #e2e8f0;
  --radius-md: 0.5rem;
}

.dark {
  --background: #0b1120;
  --surface: #111827;
  --foreground: #f1f5f9;
  --muted: #94a3b8;
  --primary: #2dd4bf;
  --primary-foreground: #042f2e;
  --danger: #f87171;
  --border: #1e293b;
}

@theme inline {
  --color-background: var(--background);
  --color-surface: var(--surface);
  --color-foreground: var(--foreground);
  --color-muted: var(--muted);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-danger: var(--danger);
  --color-border: var(--border);
  --radius-md: var(--radius-md);
  --font-sans: var(--font-app-sans), system-ui, sans-serif;
}
```
*Desktop tip (Tauri):* bundle `.woff2` font files locally under `src/assets/fonts/` with `@font-face` instead of remote CDNs so offline mode stays crisp.

### B. Mobile App (`src/theme/tokens.ts` — React Native + Expo)
```ts
export const lightColors = {
  background: "#f8fafc",
  surface: "#ffffff",
  foreground: "#0f172a",
  muted: "#475569",
  primary: "#0f766e",
  primaryForeground: "#ffffff",
  danger: "#b91c1c",
  border: "#e2e8f0",
} as const;

export const darkColors = {
  background: "#0b1120",
  surface: "#111827",
  foreground: "#f1f5f9",
  muted: "#94a3b8",
  primary: "#2dd4bf",
  primaryForeground: "#042f2e",
  danger: "#f87171",
  border: "#1e293b",
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 6, md: 10, lg: 16, full: 9999 } as const;
export const touchTargetMin = 44; // pt (48dp target on Android)
```
Pair with `useColorScheme()` so screens read semantic names (`colors.surface`, `colors.primary`) instead of raw hex strings.
