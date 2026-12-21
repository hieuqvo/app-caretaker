#!/usr/bin/env node
/**
 * Deterministic separation-of-concerns, architecture, and platform-security checker
 * for App Caretaker projects. Pure Node.js ESM — zero external dependencies.
 *
 * Usage:
 *   node scripts/check-boundaries.mjs --root /path/to/app [--type website|web-app|desktop-app|mobile-app] [--max-lines 500] [--strict] [--json]
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { checkSyncedTokenFiles, validateTokensSchema } from "./sync-design-tokens.mjs";

const VALID_TYPES = new Set(["website", "web-app", "desktop-app", "mobile-app"]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "out",
  "target",
  ".expo",
  ".turbo",
  "coverage",
  "__pycache__",
  ".venv",
]);
const CODE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".rs"]);

const DB_DRIVER_IMPORT_RE =
  /(?:from\s+["']|require\(\s*["'])(pg|postgres|drizzle-orm(?:\/[^"']*)?|better-sqlite3|@prisma\/client|sqlite3|mysql2|expo-sqlite)["']/g;
const UI_FRAMEWORK_IMPORT_RE =
  /(?:from\s+["']|require\(\s*["'])(react|react-dom|react-native|next\/[^"']+|expo-[^"']+|@tauri-apps\/[^"']+)["']/g;
const PUBLIC_SECRET_ENV_RE =
  /\b(NEXT_PUBLIC|EXPO_PUBLIC|VITE)_[A-Z0-9_]*(SECRET|PASSWORD|PRIVATE_KEY|DATABASE_URL|DIRECT_URL|SERVICE_ROLE|DB_PASS)[A-Z0-9_]*\b/g;
const ASYNC_STORAGE_SECRET_RE =
  /AsyncStorage\.(setItem|multiSet)\s*\([^)]*(token|secret|password|jwt|session|apikey|api_key)/i;
const PAYLOAD_LOCAL_API_RE = /payload\.(find|findByID|create|update|delete)\s*\(\s*\{([\s\S]{0,600}?)\}/g;
const TAILWIND_ARBITRARY_COLOR_RE =
  /\b(?:bg|text|border|ring|outline|fill|stroke|from|via|to|accent|caret|decoration)-\[(?:#[0-9a-fA-F]{3,8}|(?:rgb|hsl)a?\([^)\]]+\))\]/g;
const HEX_6_8_LITERAL_RE = /(?<!\b(?:href|to)\s*=\s*)["']#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?["']/g;
const HEX_3_STYLE_PROP_RE =
  /\b(?:color|backgroundColor|borderColor|fill|stroke|shadowColor|tintColor|background)\s*[:=]\s*["']#[0-9a-fA-F]{3}["']/gi;
const TAILWIND_RAW_PALETTE_RE =
  /\b(?:bg|text|border|ring|outline|fill|stroke|from|via|to|accent|divide|decoration)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950)\b/g;
const HARDCODED_FONT_RE =
  /(?:\bfont-\[['"][^'"]+['"]\]|\bfontFamily\s*:\s*["'][^"']+["'])/g;
const RUST_IMPURE_IMPORT_RE =
  /\b(?:use\s+|)(?:std::fs\b|std::net\b|tauri::|rusqlite::|sqlx::|calamine::|rust_xlsxwriter::|zip::)/g;
const RUST_HASHMAP_RE = /\bstd::collections::(?:HashMap|HashSet)\b/g;
const TAURI_RAW_INVOKE_RE =
  /(?:from\s+["']@tauri-apps\/api\/core["']|require\(\s*["']@tauri-apps\/api\/core["']\))/g;

function walkFiles(dir, rootDir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, rootDir, out);
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, full).split(path.sep).join("/");
      out.push({ full, rel, ext: path.extname(entry.name).toLowerCase() });
    }
  }
  return out;
}

function detectAppType(rootDir) {
  const planPath = path.join(rootDir, "APP_PLAN.md");
  if (fs.existsSync(planPath)) {
    const text = fs.readFileSync(planPath, "utf8").replace(/^\uFEFF/, "");
    const match = /##\s+App Type\s*\r?\n+([a-z-]+)/i.exec(text);
    if (match && VALID_TYPES.has(match[1].toLowerCase())) {
      return match[1].toLowerCase();
    }
  }
  if (fs.existsSync(path.join(rootDir, "src-tauri"))) return "desktop-app";
  if (fs.existsSync(path.join(rootDir, "app.json"))) {
    try {
      const appJson = JSON.parse(fs.readFileSync(path.join(rootDir, "app.json"), "utf8").replace(/^\uFEFF/, ""));
      if (appJson && typeof appJson === "object" && "expo" in appJson) return "mobile-app";
    } catch {
      // ignore
    }
  }
  return "web-app";
}

function lineNumberAt(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}

function isUiFile(rel) {
  return (
    rel.startsWith("src/components/") ||
    rel.startsWith("src/screens/") ||
    rel.startsWith("src/ui/") ||
    /^src\/app\/.*\/?page\.[jt]sx?$/.test(rel) ||
    (rel.startsWith("app/") && !rel.startsWith("app/api/"))
  );
}

function isThemeOrTokenFile(rel) {
  return /(?:^|\/)(?:theme|tokens?|palette|colors?|styles?|styleguide)(?:\/|\.)/i.test(rel);
}

function isLayoutFile(rel) {
  return /(?:^|\/)_?layout\.[jt]sx?$/i.test(rel);
}

function isCoreFile(rel) {
  return rel.startsWith("src/core/") || rel.startsWith("src/domain/");
}

function isRustDomainFile(rel) {
  return rel.startsWith("src-tauri/src/domain/") && rel.endsWith(".rs");
}

function isDesktopIpcWrapper(rel) {
  return /^src\/lib\/ipc\.[jt]sx?$/i.test(rel);
}

function isDataFile(rel) {
  return rel.startsWith("src/data/") || rel.startsWith("src/db/");
}

function checkTrackedEnv(rootDir, findings) {
  if (!fs.existsSync(path.join(rootDir, ".git"))) return;
  try {
    const out = execFileSync("git", ["ls-files", ".env", ".env.local", ".env.production"], {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (out) {
      findings.push({
        severity: "ERROR",
        rule: "secrets-tracked-env",
        file: out.split(/\r?\n/)[0],
        message: `Secret env file(s) tracked in git: ${out.split(/\r?\n/).join(", ")}. Remove from git and add to .gitignore.`,
      });
    }
  } catch {
    // git unavailable or not a git worktree
  }
}

export function runBoundaryCheck({ rootDir, appType, maxLines = 500 }) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedType = appType || detectAppType(resolvedRoot);
  const findings = [];

  // 1. Living guardrail docs
  for (const doc of ["APP_PLAN.md", "ARCHITECTURE.md", "DECISIONS.md", "AGENTS.md"]) {
    if (!fs.existsSync(path.join(resolvedRoot, doc))) {
      findings.push({
        severity: "WARN",
        rule: "guardrail-docs",
        file: doc,
        message: `Missing living guardrail doc '${doc}'. Run init-guardrails.mjs or ac-plan.`,
      });
    }
  }
  if (!fs.existsSync(path.join(resolvedRoot, "DOMAIN_MODEL.md"))) {
    findings.push({
      severity: "WARN",
      rule: "domain-model-doc",
      file: "DOMAIN_MODEL.md",
      message: "Missing DOMAIN_MODEL.md (run ac-model-entities to document entities before business logic).",
    });
  }
  const designDocExists = fs.existsSync(path.join(resolvedRoot, "DESIGN.md"));
  if (!designDocExists) {
    findings.push({
      severity: "WARN",
      rule: "design-doc",
      file: "DESIGN.md",
      message:
        "Missing DESIGN.md (run ac-design-ui to define semantic tokens and reusable UI primitives before styling screens).",
    });
  }

  const tokensJsonPath = path.join(resolvedRoot, "design-tokens.json");
  const tokensJsonExists = fs.existsSync(tokensJsonPath);
  const hasDesignSystem = designDocExists || tokensJsonExists;
  if (tokensJsonExists) {
    try {
      const parsedTokens = JSON.parse(fs.readFileSync(tokensJsonPath, "utf8").replace(/^\uFEFF/, ""));
      validateTokensSchema(parsedTokens);
      const syncReport = checkSyncedTokenFiles({ rootDir: resolvedRoot, appType: resolvedType, sourcePath: tokensJsonPath });
      for (const r of syncReport.results) {
        if (r.status === "out-of-sync") {
          findings.push({
            severity: "ERROR",
            rule: "design-tokens-out-of-sync",
            file: r.relPath,
            message: `Generated token file '${r.relPath}' is out of sync with design-tokens.json. Edit design-tokens.json and re-run scripts/sync-design-tokens.mjs instead of editing generated files.`,
          });
        }
      }
    } catch (err) {
      findings.push({
        severity: "ERROR",
        rule: "design-tokens-invalid",
        file: "design-tokens.json",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // 2. Tracked .env check
  checkTrackedEnv(resolvedRoot, findings);

  // 3. Scan source files
  const files = walkFiles(resolvedRoot, resolvedRoot);
  const codeFiles = files.filter((f) => CODE_EXTS.has(f.ext));

  for (const file of codeFiles) {
    const text = fs.readFileSync(file.full, "utf8").replace(/^\uFEFF/, "");
    const lineCount = text.split(/\r?\n/).length;

    // God-file warning
    if (lineCount > maxLines) {
      findings.push({
        severity: "WARN",
        rule: "file-size",
        file: file.rel,
        message: `File has ${lineCount} lines (>${maxLines}). Consider splitting by responsibility/layer.`,
      });
    }

    // Public env var secret leak
    PUBLIC_SECRET_ENV_RE.lastIndex = 0;
    let m;
    while ((m = PUBLIC_SECRET_ENV_RE.exec(text)) !== null) {
      findings.push({
        severity: "ERROR",
        rule: "public-secret-env",
        file: `${file.rel}:${lineNumberAt(text, m.index)}`,
        message: `Secret-like variable '${m[0]}' uses a client-exposed prefix; move it to a server-only env var.`,
      });
    }

    // UI -> DB driver leak & hardcoded color token sprawl
    if (isUiFile(file.rel)) {
      const isExpoRootLayout =
        resolvedType === "mobile-app" && /^app\/_layout\.[jt]sx?$/.test(file.rel);
      DB_DRIVER_IMPORT_RE.lastIndex = 0;
      while ((m = DB_DRIVER_IMPORT_RE.exec(text)) !== null) {
        if (isExpoRootLayout && m[1] === "expo-sqlite" && text.includes("SQLiteProvider")) {
          continue;
        }
        findings.push({
          severity: "ERROR",
          rule: "ui-imports-db",
          file: `${file.rel}:${lineNumberAt(text, m.index)}`,
          message: `UI file imports database driver '${m[1]}' directly. Route data access through src/data/ (DAL/repositories) and src/core/.`,
        });
      }

      if (!isThemeOrTokenFile(file.rel)) {
        const colorHits = [];
        for (const re of [TAILWIND_ARBITRARY_COLOR_RE, HEX_6_8_LITERAL_RE, HEX_3_STYLE_PROP_RE]) {
          re.lastIndex = 0;
          while ((m = re.exec(text)) !== null) {
            colorHits.push({ sample: m[0], index: m.index });
          }
        }
        if (colorHits.length > 0) {
          colorHits.sort((a, b) => a.index - b.index);
          const first = colorHits[0];
          findings.push({
            severity: "WARN",
            rule: "ui-hardcoded-color",
            file: `${file.rel}:${lineNumberAt(text, first.index)}`,
            message: `Found ${colorHits.length} hardcoded color(s) (first: ${first.sample}). Use semantic tokens from DESIGN.md instead of raw hex/rgb colors.`,
          });
        }

        if (hasDesignSystem) {
          TAILWIND_RAW_PALETTE_RE.lastIndex = 0;
          const paletteHits = [];
          while ((m = TAILWIND_RAW_PALETTE_RE.exec(text)) !== null) {
            paletteHits.push({ sample: m[0], index: m.index });
          }
          if (paletteHits.length > 0) {
            const first = paletteHits[0];
            findings.push({
              severity: "WARN",
              rule: "ui-raw-palette-color",
              file: `${file.rel}:${lineNumberAt(text, first.index)}`,
              message: `Found ${paletteHits.length} raw Tailwind palette class(es) (first: ${first.sample}). Use semantic tokens (e.g. bg-primary, text-muted, border-border) so the locked Design Style stays consistent.`,
            });
          }
        }

        if (!isLayoutFile(file.rel)) {
          HARDCODED_FONT_RE.lastIndex = 0;
          const fontHits = [];
          while ((m = HARDCODED_FONT_RE.exec(text)) !== null) {
            fontHits.push({ sample: m[0], index: m.index });
          }
          if (fontHits.length > 0) {
            const first = fontHits[0];
            findings.push({
              severity: "WARN",
              rule: "ui-hardcoded-font",
              file: `${file.rel}:${lineNumberAt(text, first.index)}`,
              message: `Found ${fontHits.length} hardcoded font declaration(s) (first: ${first.sample}). Use typography tokens from DESIGN.md instead.`,
            });
          }
        }
      }
    }

    // Core purity check (no UI or DB drivers in src/core or src/domain)
    if (isCoreFile(file.rel)) {
      DB_DRIVER_IMPORT_RE.lastIndex = 0;
      while ((m = DB_DRIVER_IMPORT_RE.exec(text)) !== null) {
        findings.push({
          severity: "ERROR",
          rule: "core-imports-db",
          file: `${file.rel}:${lineNumberAt(text, m.index)}`,
          message: `Domain/core file imports concrete DB driver '${m[1]}'. Depend on an abstract port in src/core/ports/ instead.`,
        });
      }
      UI_FRAMEWORK_IMPORT_RE.lastIndex = 0;
      while ((m = UI_FRAMEWORK_IMPORT_RE.exec(text)) !== null) {
        findings.push({
          severity: "ERROR",
          rule: "core-imports-ui",
          file: `${file.rel}:${lineNumberAt(text, m.index)}`,
          message: `Domain/core file imports UI/framework package '${m[1]}'. Keep src/core/ framework-agnostic.`,
        });
      }
    }

    // Pure Rust domain boundary check (desktop-app: src-tauri/src/domain/)
    if (isRustDomainFile(file.rel)) {
      RUST_IMPURE_IMPORT_RE.lastIndex = 0;
      while ((m = RUST_IMPURE_IMPORT_RE.exec(text)) !== null) {
        findings.push({
          severity: "ERROR",
          rule: "rust-domain-impure",
          file: `${file.rel}:${lineNumberAt(text, m.index)}`,
          message: `Pure Rust domain file references I/O or framework module '${m[0].trim()}'. Move filesystem/DB/Tauri logic to src-tauri/src/storage/ or commands/.`,
        });
      }
      RUST_HASHMAP_RE.lastIndex = 0;
      if ((m = RUST_HASHMAP_RE.exec(text)) !== null) {
        findings.push({
          severity: "WARN",
          rule: "rust-domain-hashmap",
          file: `${file.rel}:${lineNumberAt(text, m.index)}`,
          message: `Rust domain file uses non-deterministic '${m[0]}'. Prefer IndexMap or BTreeMap for deterministic ordering.`,
        });
      }
    }

    // Desktop UI raw Tauri invoke() check (must route through src/lib/ipc.ts)
    if (resolvedType === "desktop-app" && file.rel.startsWith("src/") && !isDesktopIpcWrapper(file.rel)) {
      TAURI_RAW_INVOKE_RE.lastIndex = 0;
      if ((m = TAURI_RAW_INVOKE_RE.exec(text)) !== null) {
        findings.push({
          severity: "WARN",
          rule: "desktop-raw-invoke",
          file: `${file.rel}:${lineNumberAt(text, m.index)}`,
          message: "UI file imports @tauri-apps/api/core directly. Route all Tauri invoke() calls through src/lib/ipc.ts.",
        });
      }
    }

    // Platform: web-app / website checks
    if (resolvedType === "web-app" || resolvedType === "website") {
      if (isDataFile(file.rel) && (file.ext === ".ts" || file.ext === ".tsx" || file.ext === ".js")) {
        const isSchemaOnly = /schema\.[jt]s$/i.test(file.rel);
        if (!isSchemaOnly && !/import\s+["']server-only["']/.test(text)) {
          findings.push({
            severity: "WARN",
            rule: "data-missing-server-only",
            file: file.rel,
            message: `Server data file does not import "server-only" at the top (Next.js DAL guardrail against client bundle leaks).`,
          });
        }
      }

      PAYLOAD_LOCAL_API_RE.lastIndex = 0;
      while ((m = PAYLOAD_LOCAL_API_RE.exec(text)) !== null) {
        const optsBlock = m[2];
        if (/\buser\b(?:\s*[:,]|\s*$)/.test(optsBlock) && !/overrideAccess\s*:\s*false/.test(optsBlock)) {
          findings.push({
            severity: "ERROR",
            rule: "payload-override-access",
            file: `${file.rel}:${lineNumberAt(text, m.index)}`,
            message: `Payload Local API '${m[1]}' passes 'user' without 'overrideAccess: false' (Local API bypasses access control by default).`,
          });
        }
      }
    }

    // Platform: mobile-app checks
    if (resolvedType === "mobile-app") {
      const asyncMatch = ASYNC_STORAGE_SECRET_RE.exec(text);
      if (asyncMatch) {
        findings.push({
          severity: "ERROR",
          rule: "mobile-asyncstorage-secret",
          file: `${file.rel}:${lineNumberAt(text, asyncMatch.index)}`,
          message: "Storing auth tokens/secrets in AsyncStorage is insecure. Use expo-secure-store (Keychain/Keystore) instead.",
        });
      }
    }
  }

  // 4. Platform config checks
  if (resolvedType === "web-app") {
    const envExample = path.join(resolvedRoot, ".env.example");
    if (!fs.existsSync(envExample)) {
      findings.push({
        severity: "WARN",
        rule: "webapp-env-example",
        file: ".env.example",
        message: "Missing .env.example documenting DATABASE_URL (and optional DIRECT_URL) for cloud DB transitions.",
      });
    } else {
      const envText = fs.readFileSync(envExample, "utf8");
      if (!envText.includes("DATABASE_URL")) {
        findings.push({
          severity: "WARN",
          rule: "webapp-database-url",
          file: ".env.example",
          message: ".env.example does not list DATABASE_URL for portable PostgreSQL configuration.",
        });
      }
    }
  }

  if (resolvedType === "desktop-app") {
    const tauriConf = path.join(resolvedRoot, "src-tauri", "tauri.conf.json");
    if (fs.existsSync(tauriConf)) {
      try {
        const conf = JSON.parse(fs.readFileSync(tauriConf, "utf8").replace(/^\uFEFF/, ""));
        const csp = conf?.app?.security?.csp;
        if (csp === null || csp === undefined || (typeof csp === "string" && !csp.trim())) {
          findings.push({
            severity: "ERROR",
            rule: "tauri-csp-disabled",
            file: "src-tauri/tauri.conf.json",
            message: 'Tauri CSP is disabled ("csp": null). Set an explicit strict Content Security Policy in app.security.csp.',
          });
        }
      } catch (err) {
        findings.push({
          severity: "ERROR",
          rule: "tauri-invalid-config",
          file: "src-tauri/tauri.conf.json",
          message: `Invalid JSON in tauri.conf.json: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }

    const capDir = path.join(resolvedRoot, "src-tauri", "capabilities");
    if (fs.existsSync(capDir)) {
      for (const entry of fs.readdirSync(capDir)) {
        if (!entry.toLowerCase().endsWith(".json")) continue;
        const full = path.join(capDir, entry);
        const rel = `src-tauri/capabilities/${entry}`;
        try {
          const cap = JSON.parse(fs.readFileSync(full, "utf8").replace(/^\uFEFF/, ""));
          const perms = Array.isArray(cap.permissions) ? cap.permissions : [];
          for (const p of perms) {
            const pStr = typeof p === "string" ? p : JSON.stringify(p);
            if (/shell:allow-execute|fs:write-all|fs:read-all/.test(pStr)) {
              findings.push({
                severity: "ERROR",
                rule: "tauri-broad-capability",
                file: rel,
                message: `Overly broad Tauri capability '${pStr}'. Use narrow typed Rust #[tauri::command] handlers instead.`,
              });
            }
          }
        } catch (err) {
          findings.push({
            severity: "ERROR",
            rule: "tauri-invalid-capability",
            file: rel,
            message: `Invalid JSON in capability file: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      }
    }
  }

  return { rootDir: resolvedRoot, appType: resolvedType, scannedFiles: codeFiles.length, findings };
}

function main() {
  const parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: false,
    options: {
      root: { type: "string" },
      type: { type: "string" },
      "max-lines": { type: "string", default: "500" },
      strict: { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });

  const appType = parsed.values.type ? parsed.values.type.trim().toLowerCase() : undefined;
  if (appType && !VALID_TYPES.has(appType)) {
    throw new Error(`Invalid --type '${appType}'. Expected: website, web-app, desktop-app, mobile-app.`);
  }
  const maxLines = Number(parsed.values["max-lines"]);
  if (!Number.isFinite(maxLines) || maxLines < 50) {
    throw new Error(`Invalid --max-lines '${parsed.values["max-lines"]}'.`);
  }

  const report = runBoundaryCheck({
    rootDir: parsed.values.root ?? process.cwd(),
    appType,
    maxLines: Math.trunc(maxLines),
  });

  const errors = report.findings.filter((f) => f.severity === "ERROR");
  const warns = report.findings.filter((f) => f.severity === "WARN");

  if (parsed.values.json) {
    console.log(JSON.stringify({ ...report, errorCount: errors.length, warnCount: warns.length }, null, 2));
  } else {
    console.log(
      `Boundary check (${report.appType}) on ${report.rootDir} — scanned ${report.scannedFiles} code file(s): ${errors.length} error(s), ${warns.length} warning(s)`,
    );
    for (const f of report.findings) {
      console.log(`  [${f.severity}] (${f.rule}) ${f.file}: ${f.message}`);
    }
    if (report.findings.length === 0) {
      console.log("  All separation-of-concerns and platform checks passed.");
    }
  }

  if (errors.length > 0 || (parsed.values.strict && warns.length > 0)) {
    return 1;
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
