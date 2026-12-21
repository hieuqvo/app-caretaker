#!/usr/bin/env node
/**
 * Canonical design-token generator & consistency checker for App Caretaker.
 * Keeps one selected Design Style (design-tokens.json) byte-for-byte consistent
 * across Website (Next.js), Web App (Next.js), Desktop App (Tauri v2), and
 * Mobile App (React Native + Expo). Pure Node.js ESM — zero external dependencies.
 *
 * Usage:
 *   node scripts/sync-design-tokens.mjs --root /path/to/app [--source /path/to/design-tokens.json] [--target website|web-app|desktop-app|mobile-app|web|desktop|mobile|all] [--check]
 */

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const COLOR_KEYS = [
  "background",
  "surface",
  "foreground",
  "muted",
  "primary",
  "primaryForeground",
  "accent",
  "accentForeground",
  "danger",
  "success",
  "warning",
  "border",
];

const TYPOGRAPHY_KEYS = ["sans", "heading", "mono"];
const SPACING_KEYS = ["xs", "sm", "md", "lg", "xl", "xxl"];
const RADII_KEYS = ["sm", "md", "lg", "full"];

export const STYLE_PRESETS = {
  "calm-workspace": {
    schemaVersion: 1,
    styleName: "calm-workspace",
    mood: "calm, clear, utilitarian",
    themeMode: "light+dark",
    colors: {
      light: {
        background: "#f8fafc",
        surface: "#ffffff",
        foreground: "#0f172a",
        muted: "#475569",
        primary: "#0f766e",
        primaryForeground: "#ffffff",
        accent: "#e6fffa",
        accentForeground: "#115e59",
        danger: "#b91c1c",
        success: "#15803d",
        warning: "#a16207",
        border: "#e2e8f0",
      },
      dark: {
        background: "#0b1120",
        surface: "#111827",
        foreground: "#f1f5f9",
        muted: "#94a3b8",
        primary: "#2dd4bf",
        primaryForeground: "#042f2e",
        accent: "#134e4a",
        accentForeground: "#ccfbf1",
        danger: "#f87171",
        success: "#4ade80",
        warning: "#facc15",
        border: "#1e293b",
      },
    },
    typography: {
      sans: "Inter, system-ui, -apple-system, sans-serif",
      heading: "Inter, system-ui, -apple-system, sans-serif",
      mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
    radii: { sm: 6, md: 8, lg: 12, full: 9999 },
    touchTargetMin: 44,
  },
  "clean-editorial": {
    schemaVersion: 1,
    styleName: "clean-editorial",
    mood: "warm paper, composed, readable",
    themeMode: "light+dark",
    colors: {
      light: {
        background: "#faf8f5",
        surface: "#fffdf9",
        foreground: "#1c1917",
        muted: "#57534e",
        primary: "#1b5e4a",
        primaryForeground: "#faf8f5",
        accent: "#e7efe9",
        accentForeground: "#164e3d",
        danger: "#991b1b",
        success: "#166534",
        warning: "#92400e",
        border: "#e5e0d8",
      },
      dark: {
        background: "#141210",
        surface: "#1d1a17",
        foreground: "#f5f2ec",
        muted: "#a8a29e",
        primary: "#52b788",
        primaryForeground: "#0c241b",
        accent: "#1f3329",
        accentForeground: "#d8f3dc",
        danger: "#f87171",
        success: "#6ee7b7",
        warning: "#fbbf24",
        border: "#2f2a25",
      },
    },
    typography: {
      sans: "Source Sans 3, system-ui, -apple-system, sans-serif",
      heading: "Newsreader, Georgia, Cambria, serif",
      mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 36 },
    radii: { sm: 4, md: 6, lg: 10, full: 9999 },
    touchTargetMin: 44,
  },
  "warm-craft": {
    schemaVersion: 1,
    styleName: "warm-craft",
    mood: "tactile, friendly, grounded",
    themeMode: "light+dark",
    colors: {
      light: {
        background: "#fbf7f2",
        surface: "#ffffff",
        foreground: "#231915",
        muted: "#6b5a52",
        primary: "#c2410c",
        primaryForeground: "#ffffff",
        accent: "#ffedd5",
        accentForeground: "#9a3412",
        danger: "#b91c1c",
        success: "#15803d",
        warning: "#b45309",
        border: "#eadfd3",
      },
      dark: {
        background: "#1a1412",
        surface: "#251d1a",
        foreground: "#faf5ef",
        muted: "#b8a69d",
        primary: "#fb923c",
        primaryForeground: "#2d1203",
        accent: "#431407",
        accentForeground: "#fed7aa",
        danger: "#f87171",
        success: "#4ade80",
        warning: "#facc15",
        border: "#3b2f2a",
      },
    },
    typography: {
      sans: "DM Sans, system-ui, -apple-system, sans-serif",
      heading: "Plus Jakarta Sans, system-ui, -apple-system, sans-serif",
      mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
    radii: { sm: 8, md: 12, lg: 16, full: 9999 },
    touchTargetMin: 44,
  },
  "crisp-minimal": {
    schemaVersion: 1,
    styleName: "crisp-minimal",
    mood: "sharp, focused, high-contrast",
    themeMode: "light+dark",
    colors: {
      light: {
        background: "#ffffff",
        surface: "#f9fafb",
        foreground: "#09090b",
        muted: "#52525b",
        primary: "#1d4ed8",
        primaryForeground: "#ffffff",
        accent: "#eff6ff",
        accentForeground: "#1e40af",
        danger: "#dc2626",
        success: "#16a34a",
        warning: "#ca8a04",
        border: "#e4e4e7",
      },
      dark: {
        background: "#09090b",
        surface: "#18181b",
        foreground: "#fafafa",
        muted: "#a1a1aa",
        primary: "#60a5fa",
        primaryForeground: "#0f172a",
        accent: "#172554",
        accentForeground: "#dbeafe",
        danger: "#f87171",
        success: "#4ade80",
        warning: "#facc15",
        border: "#27272a",
      },
    },
    typography: {
      sans: "Geist, system-ui, -apple-system, sans-serif",
      heading: "Geist, system-ui, -apple-system, sans-serif",
      mono: "Geist Mono, ui-monospace, SFMono-Regular, monospace",
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
    radii: { sm: 2, md: 4, lg: 8, full: 9999 },
    touchTargetMin: 44,
  },
};

function camelToKebab(str) {
  return str.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
}

function normalizeLf(text) {
  return text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

function detectTargetFromRoot(rootDir) {
  const planPath = path.join(rootDir, "APP_PLAN.md");
  if (fs.existsSync(planPath)) {
    const text = normalizeLf(fs.readFileSync(planPath, "utf8"));
    const match = /##\s+App Type\s*\n+([a-z-]+)/i.exec(text);
    if (match) {
      const t = match[1].toLowerCase();
      if (["website", "web-app", "desktop-app", "mobile-app"].includes(t)) return t;
    }
  }
  if (fs.existsSync(path.join(rootDir, "src-tauri"))) return "desktop-app";
  if (fs.existsSync(path.join(rootDir, "app.json"))) {
    try {
      const appJson = JSON.parse(normalizeLf(fs.readFileSync(path.join(rootDir, "app.json"), "utf8")));
      if (appJson && typeof appJson === "object" && "expo" in appJson) return "mobile-app";
    } catch {
      // ignore invalid app.json
    }
  }
  return "web";
}

export function buildDefaultTokens(styleName = "calm-workspace") {
  const preset = STYLE_PRESETS[styleName];
  if (!preset) {
    throw new Error(
      `Unknown design style '${styleName}'. Expected one of: ${Object.keys(STYLE_PRESETS).join(", ")}.`,
    );
  }
  return structuredClone(preset);
}

export function validateTokensSchema(tokens) {
  const errors = [];
  if (!tokens || typeof tokens !== "object" || Array.isArray(tokens)) {
    return ["design-tokens.json must be a JSON object."];
  }
  if (tokens.schemaVersion !== 1) {
    errors.push(`schemaVersion must be 1 (got ${JSON.stringify(tokens.schemaVersion)}).`);
  }
  if (typeof tokens.styleName !== "string" || !tokens.styleName.trim()) {
    errors.push("styleName must be a non-empty string.");
  }
  for (const mode of ["light", "dark"]) {
    const palette = tokens.colors?.[mode];
    if (!palette || typeof palette !== "object") {
      errors.push(`colors.${mode} object is required.`);
      continue;
    }
    for (const key of COLOR_KEYS) {
      if (typeof palette[key] !== "string" || !palette[key].trim()) {
        errors.push(`colors.${mode}.${key} must be a non-empty color string.`);
      }
    }
  }
  for (const [section, keys] of [
    ["typography", TYPOGRAPHY_KEYS],
    ["spacing", SPACING_KEYS],
    ["radii", RADII_KEYS],
  ]) {
    const obj = tokens[section];
    if (!obj || typeof obj !== "object") {
      errors.push(`${section} object is required.`);
      continue;
    }
    for (const key of keys) {
      if (section === "typography") {
        if (typeof obj[key] !== "string" || !obj[key].trim()) {
          errors.push(`typography.${key} must be a non-empty string.`);
        }
      } else if (typeof obj[key] !== "number" || !Number.isFinite(obj[key]) || obj[key] < 0) {
        errors.push(`${section}.${key} must be a non-negative number.`);
      }
    }
  }
  if (errors.length > 0) {
    throw new Error(`Invalid design-tokens.json:\n  - ${errors.join("\n  - ")}`);
  }
  return tokens;
}

export function resolveTargets(targetArg) {
  const parts = String(targetArg ?? "")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new Error("Missing --target value.");
  }

  const byPath = new Map();
  const addCss = () => byPath.set("src/styles/tokens.css", { kind: "css", relPath: "src/styles/tokens.css" });
  const addTs = () => byPath.set("src/theme/tokens.ts", { kind: "ts", relPath: "src/theme/tokens.ts" });

  for (const part of parts) {
    if (part === "all") {
      addCss();
      addTs();
    } else if (["website", "web-app", "web", "desktop-app", "desktop"].includes(part)) {
      addCss();
    } else if (["mobile-app", "mobile"].includes(part)) {
      addTs();
    } else {
      throw new Error(
        `Invalid target '${part}'. Expected website, web-app, desktop-app, mobile-app, web, desktop, mobile, or all.`,
      );
    }
  }

  return [...byPath.values()];
}

export function renderCssTokens(tokens) {
  validateTokensSchema(tokens);
  const lightLines = COLOR_KEYS.map((k) => `  --${camelToKebab(k)}: ${tokens.colors.light[k]};`).join("\n");
  const darkLines = COLOR_KEYS.map((k) => `  --${camelToKebab(k)}: ${tokens.colors.dark[k]};`).join("\n");
  const shadcnAliases = [
    "  --card: var(--surface);",
    "  --card-foreground: var(--foreground);",
    "  --popover: var(--surface);",
    "  --popover-foreground: var(--foreground);",
    "  --secondary: var(--accent);",
    "  --secondary-foreground: var(--accent-foreground);",
    "  --muted-foreground: var(--muted);",
    "  --destructive: var(--danger);",
    "  --destructive-foreground: var(--primary-foreground);",
    "  --input: var(--border);",
    "  --ring: var(--primary);",
    "  --radius: var(--radius-md);",
  ].join("\n");
  const radiiLines = RADII_KEYS.map((k) => `  --radius-${k}: ${tokens.radii[k]}px;`).join("\n");
  const spacingLines = SPACING_KEYS.map((k) => `  --space-${k}: ${tokens.spacing[k]}px;`).join("\n");
  const themeColorLines = COLOR_KEYS.map((k) => `  --color-${camelToKebab(k)}: var(--${camelToKebab(k)});`).join("\n");
  const themeShadcnLines = [
    "  --color-card: var(--card);",
    "  --color-card-foreground: var(--card-foreground);",
    "  --color-popover: var(--popover);",
    "  --color-popover-foreground: var(--popover-foreground);",
    "  --color-secondary: var(--secondary);",
    "  --color-secondary-foreground: var(--secondary-foreground);",
    "  --color-muted-foreground: var(--muted-foreground);",
    "  --color-destructive: var(--destructive);",
    "  --color-destructive-foreground: var(--destructive-foreground);",
    "  --color-input: var(--input);",
    "  --color-ring: var(--ring);",
  ].join("\n");
  const themeRadiiLines = RADII_KEYS.map((k) => `  --radius-${k}: var(--radius-${k});`).join("\n");

  return [
    "/* AUTO-GENERATED by app-caretaker/scripts/sync-design-tokens.mjs from design-tokens.json — DO NOT EDIT DIRECTLY */",
    `/* Style: ${tokens.styleName} (Tailwind CSS v4 + shadcn/ui compatible) */`,
    "",
    ":root {",
    lightLines,
    spacingLines,
    radiiLines,
    shadcnAliases,
    `  --font-app-sans: ${tokens.typography.sans};`,
    `  --font-app-heading: ${tokens.typography.heading};`,
    `  --font-app-mono: ${tokens.typography.mono};`,
    "}",
    "",
    ".dark {",
    darkLines,
    shadcnAliases,
    "}",
    "",
    "@theme inline {",
    themeColorLines,
    themeShadcnLines,
    themeRadiiLines,
    "  --font-sans: var(--font-app-sans);",
    "  --font-heading: var(--font-app-heading);",
    "  --font-mono: var(--font-app-mono);",
    "}",
    "",
  ].join("\n");
}

export function renderMobileTokensTs(tokens) {
  validateTokensSchema(tokens);
  const formatObj = (obj) =>
    Object.entries(obj)
      .map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`)
      .join("\n");

  return [
    "// AUTO-GENERATED by app-caretaker/scripts/sync-design-tokens.mjs from design-tokens.json — DO NOT EDIT DIRECTLY",
    `export const DESIGN_STYLE_NAME = ${JSON.stringify(tokens.styleName)} as const;`,
    "",
    "export const lightColors = {",
    formatObj(Object.fromEntries(COLOR_KEYS.map((k) => [k, tokens.colors.light[k]]))),
    "} as const;",
    "",
    "export const darkColors = {",
    formatObj(Object.fromEntries(COLOR_KEYS.map((k) => [k, tokens.colors.dark[k]]))),
    "} as const;",
    "",
    "export const typography = {",
    formatObj(Object.fromEntries(TYPOGRAPHY_KEYS.map((k) => [k, tokens.typography[k]]))),
    "} as const;",
    "",
    "export const spacing = {",
    formatObj(Object.fromEntries(SPACING_KEYS.map((k) => [k, tokens.spacing[k]]))),
    "} as const;",
    "",
    "export const radii = {",
    formatObj(Object.fromEntries(RADII_KEYS.map((k) => [k, tokens.radii[k]]))),
    "} as const;",
    "",
    `export const touchTargetMin = ${tokens.touchTargetMin ?? 44} as const;`,
    "",
    "export type SemanticColors = typeof lightColors;",
    "",
  ].join("\n");
}

function loadTokens(resolvedSource) {
  if (!fs.existsSync(resolvedSource)) {
    throw new Error(`Token source file not found: ${resolvedSource}`);
  }
  const raw = normalizeLf(fs.readFileSync(resolvedSource, "utf8"));
  const parsed = JSON.parse(raw);
  return validateTokensSchema(parsed);
}

export function syncDesignTokens({ rootDir, sourcePath, target, check = false }) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedSource = path.resolve(sourcePath ?? path.join(resolvedRoot, "design-tokens.json"));
  const resolvedTargetArg = target ?? detectTargetFromRoot(resolvedRoot);
  const tokens = loadTokens(resolvedSource);
  const targets = resolveTargets(resolvedTargetArg);
  const results = [];

  for (const t of targets) {
    const outPath = path.join(resolvedRoot, t.relPath);
    const expected = t.kind === "css" ? renderCssTokens(tokens) : renderMobileTokensTs(tokens);

    if (check) {
      if (!fs.existsSync(outPath)) {
        results.push({ relPath: t.relPath, status: "missing" });
      } else {
        const current = normalizeLf(fs.readFileSync(outPath, "utf8"));
        results.push({ relPath: t.relPath, status: current === expected ? "ok" : "out-of-sync" });
      }
      continue;
    }

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, expected, "utf8");
    results.push({ relPath: t.relPath, status: "written" });
  }

  return { styleName: tokens.styleName, sourcePath: resolvedSource, results };
}

export function checkSyncedTokenFiles({ rootDir, appType, sourcePath }) {
  return syncDesignTokens({
    rootDir,
    sourcePath,
    target: appType,
    check: true,
  });
}

function main() {
  const parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: false,
    options: {
      root: { type: "string" },
      source: { type: "string" },
      target: { type: "string" },
      check: { type: "boolean", default: false },
    },
  });

  const report = syncDesignTokens({
    rootDir: parsed.values.root ?? process.cwd(),
    sourcePath: parsed.values.source,
    target: parsed.values.target,
    check: parsed.values.check,
  });

  const bad = report.results.filter((r) => r.status === "missing" || r.status === "out-of-sync");
  if (parsed.values.check) {
    console.log(`Design token check (style=${report.styleName}) from ${report.sourcePath}`);
    for (const r of report.results) {
      console.log(`  [${r.status.toUpperCase()}] ${r.relPath}`);
    }
    return bad.length > 0 ? 1 : 0;
  }

  console.log(`Synced design tokens (style=${report.styleName}) from ${report.sourcePath}`);
  for (const r of report.results) {
    console.log(`  [WRITTEN] ${r.relPath}`);
  }
  return 0;
}

if (import.meta.filename && path.resolve(process.argv[1] ?? "") === path.resolve(import.meta.filename)) {
  try {
    process.exitCode = main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}
