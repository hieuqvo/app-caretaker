#!/usr/bin/env node
/**
 * Deterministic drift helper for ac-drift-check.
 * Compares ARCHITECTURE.md Folder Map, DOMAIN_MODEL.md entities, and APP_PLAN.md
 * Feature Ledger against the actual filesystem and reports concrete gaps.
 *
 * Usage:
 *   node scripts/check-drift.mjs --root /path/to/app [--json]
 */

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { checkSyncedTokenFiles } from "./sync-design-tokens.mjs";

function readIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
}

function extractFolderMapPaths(archText) {
  const sectionMatch = /##\s+Folder Map[^\r\n]*\r?\n([\s\S]*?)(?=\r?\n##\s+|$)/i.exec(archText);
  if (!sectionMatch) return [];
  const paths = [];
  for (const line of sectionMatch[1].split(/\r?\n/)) {
    const m = /^\s*[-*]\s+`([^`<>]+)`/.exec(line);
    if (m) {
      const candidate = m[1].trim();
      if (!candidate.includes(" ") && !candidate.startsWith("http")) {
        paths.push(candidate);
      }
    }
  }
  return [...new Set(paths)];
}

function extractFeatureLedgerCounts(planText) {
  const counts = { done: 0, in_progress: 0, planned: 0, backlog: 0, other: 0 };
  const sectionMatch = /##\s+Feature Ledger[^\r\n]*\r?\n([\s\S]*?)(?=\r?\n##\s+|$)/i.exec(planText);
  if (!sectionMatch) return counts;
  for (const line of sectionMatch[1].split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) continue;
    const cols = line.split("|").map((c) => c.trim()).filter(Boolean);
    if (cols.length < 2) continue;
    if (/^feature$/i.test(cols[0]) || /^:?-+:?$/.test(cols[0])) continue;
    const status = cols[1].toLowerCase();
    if (status === "done") counts.done += 1;
    else if (status === "in progress") counts.in_progress += 1;
    else if (status === "planned") counts.planned += 1;
    else if (status === "backlog") counts.backlog += 1;
    else counts.other += 1;
  }
  return counts;
}

function extractEntities(domainText) {
  const entities = [];
  const sectionMatch = /##\s+Entities[^\r\n]*\r?\n([\s\S]*?)(?=\r?\n##\s+|$)/i.exec(domainText);
  if (!sectionMatch) return entities;
  for (const line of sectionMatch[1].split(/\r?\n/)) {
    const m = /^###\s+([^\r\n]+)/.exec(line.trim());
    if (m && !m[1].includes("<")) {
      entities.push(m[1].trim());
    }
  }
  return entities;
}

function extractDesignTokenFiles(designText) {
  const sectionMatch = /##\s+Token File[^\r\n]*\r?\n([\s\S]*?)(?=\r?\n##\s+|$)/i.exec(designText);
  if (!sectionMatch) return [];
  const paths = [];
  for (const line of sectionMatch[1].split(/\r?\n/)) {
    const m = /^\s*[-*]\s+`([^`<>]+)`/.exec(line);
    if (m) {
      const candidate = m[1].trim();
      if (!candidate.includes(" ") && !candidate.startsWith("http")) {
        paths.push(candidate);
      }
    }
  }
  return [...new Set(paths)];
}

export function runDriftCheck(rootDir) {
  const resolvedRoot = path.resolve(rootDir);
  const drifts = [];

  const requiredDocs = [
    "APP_PLAN.md",
    "ARCHITECTURE.md",
    "DOMAIN_MODEL.md",
    "DESIGN.md",
    "design-tokens.json",
    "DECISIONS.md",
    "AGENTS.md",
  ];
  const docs = {};
  for (const doc of requiredDocs) {
    const content = readIfExists(path.join(resolvedRoot, doc));
    docs[doc] = content;
    if (content === null) {
      drifts.push({
        type: "missing-doc",
        doc,
        detail: `${doc} does not exist at project root.`,
      });
    }
  }

  let declaredFolders = [];
  if (docs["ARCHITECTURE.md"]) {
    declaredFolders = extractFolderMapPaths(docs["ARCHITECTURE.md"]);
    for (const rel of declaredFolders) {
      const full = path.join(resolvedRoot, rel);
      if (!fs.existsSync(full)) {
        drifts.push({
          type: "missing-folder",
          doc: "ARCHITECTURE.md",
          path: rel,
          detail: `ARCHITECTURE.md Folder Map lists '${rel}', which does not exist on disk.`,
        });
      }
    }
  }

  let tokenFiles = [];
  if (docs["DESIGN.md"]) {
    tokenFiles = extractDesignTokenFiles(docs["DESIGN.md"]);
    for (const rel of tokenFiles) {
      const full = path.join(resolvedRoot, rel);
      if (!fs.existsSync(full)) {
        drifts.push({
          type: "missing-token-file",
          doc: "DESIGN.md",
          path: rel,
          detail: `DESIGN.md lists token file '${rel}', which does not exist on disk.`,
        });
      }
    }
  }

  let styleName = null;
  if (docs["design-tokens.json"]) {
    try {
      const targetArg = tokenFiles.some((p) => p.endsWith(".ts")) && tokenFiles.some((p) => p.endsWith(".css"))
        ? "all"
        : tokenFiles.some((p) => p.endsWith(".ts"))
          ? "mobile-app"
          : tokenFiles.some((p) => p.endsWith(".css"))
            ? "web-app"
            : undefined;
      const syncReport = checkSyncedTokenFiles({
        rootDir: resolvedRoot,
        appType: targetArg,
        sourcePath: path.join(resolvedRoot, "design-tokens.json"),
      });
      styleName = syncReport.styleName;
      for (const r of syncReport.results) {
        if (r.status === "out-of-sync") {
          drifts.push({
            type: "design-tokens-drift",
            doc: "design-tokens.json",
            path: r.relPath,
            detail: `Generated token file '${r.relPath}' is out of sync with design-tokens.json. Run scripts/sync-design-tokens.mjs.`,
          });
        }
      }
    } catch (err) {
      drifts.push({
        type: "invalid-design-tokens",
        doc: "design-tokens.json",
        path: "design-tokens.json",
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const ledger = docs["APP_PLAN.md"] ? extractFeatureLedgerCounts(docs["APP_PLAN.md"]) : null;
  const entities = docs["DOMAIN_MODEL.md"] ? extractEntities(docs["DOMAIN_MODEL.md"]) : [];

  return {
    rootDir: resolvedRoot,
    declaredFolders,
    tokenFiles,
    styleName,
    entities,
    ledger,
    drifts,
  };
}

function main() {
  const parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: false,
    options: {
      root: { type: "string" },
      json: { type: "boolean", default: false },
    },
  });

  const report = runDriftCheck(parsed.values.root ?? process.cwd());
  if (parsed.values.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Drift check on ${report.rootDir}`);
    if (report.ledger) {
      console.log(
        `  Feature Ledger: done=${report.ledger.done}, in_progress=${report.ledger.in_progress}, planned=${report.ledger.planned}, backlog=${report.ledger.backlog}`,
      );
    }
    if (report.entities.length > 0) {
      console.log(`  Documented Entities: ${report.entities.join(", ")}`);
    }
    if (report.styleName) {
      console.log(`  Locked Design Style: ${report.styleName}`);
    }
    if (report.drifts.length === 0) {
      console.log("  No structural doc/filesystem drift detected.");
    } else {
      console.log(`  Differences found (${report.drifts.length}):`);
      for (const d of report.drifts) {
        console.log(`    - [${d.type}] ${d.detail}`);
      }
    }
  }
  return report.drifts.length > 0 ? 1 : 0;
}

if (import.meta.filename && path.resolve(process.argv[1] ?? "") === path.resolve(import.meta.filename)) {
  try {
    process.exitCode = main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}
