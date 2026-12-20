#!/usr/bin/env node
/**
 * Toggle app-caretaker's optional Pi coding-agent helper ON, OFF, or inspect status.
 *
 * Usage:
 *   node pi-helper/toggle.mjs status
 *   node pi-helper/toggle.mjs on [--profile <name>] [--no-install]
 *   node pi-helper/toggle.mjs off
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { getPiHelperState, HELPER_ROOT, readJsonBomSafe } from "./lib.mjs";

function checkNodeVersion() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 19)) {
    throw new Error(
      `Node.js >= 22.19.0 is required for Pi helper (found ${process.versions.node}).`,
    );
  }
}

function installPiDeps(helperRoot) {
  console.log(`Installing optional @earendil-works/pi-coding-agent in ${helperRoot}...`);
  if (process.platform === "win32") {
    execFileSync("cmd.exe", ["/d", "/c", "npm", "install", "--no-audit", "--no-fund"], {
      cwd: helperRoot,
      stdio: "inherit",
    });
    return;
  }
  execFileSync("npm", ["install", "--no-audit", "--no-fund"], {
    cwd: helperRoot,
    stdio: "inherit",
  });
}

function updateLocalConfig(helperRoot, updates) {
  const localPath = path.join(helperRoot, "config.local.json");
  const existing = fs.existsSync(localPath) ? readJsonBomSafe(localPath) : {};
  const next = {
    ...(existing && typeof existing === "object" && !Array.isArray(existing) ? existing : {}),
    ...updates,
  };
  fs.writeFileSync(localPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return localPath;
}

function printStatus(state) {
  console.log(`Pi helper: ${state.enabled ? "ON" : "OFF"}`);
  console.log(`Installed: ${state.installed ? "yes" : "no (installed on first 'toggle.mjs on')"}`);
  console.log(`Default profile: ${state.defaultProfile}`);
  console.log(`Profiles: ${Object.keys(state.profiles).sort().join(", ") || "none"}`);
  console.log(`Local config: ${state.localConfigPath}`);
  if (!state.enabled) {
    console.log("To enable: node pi-helper/toggle.mjs on");
  } else {
    console.log("To disable: node pi-helper/toggle.mjs off");
  }
}

function main() {
  const parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      profile: { type: "string" },
      "no-install": { type: "boolean", default: false },
      "helper-root": { type: "string" },
    },
  });

  const action = (parsed.positionals[0] ?? "status").toLowerCase();
  const helperRoot = parsed.values["helper-root"]
    ? path.resolve(parsed.values["helper-root"])
    : HELPER_ROOT;

  if (action === "status") {
    printStatus(getPiHelperState(helperRoot));
    return 0;
  }

  if (action === "on") {
    checkNodeVersion();
    const current = getPiHelperState(helperRoot);
    if (parsed.values.profile && !current.profiles[parsed.values.profile]) {
      const avail = Object.keys(current.profiles).sort().join(", ");
      throw new Error(`Unknown profile '${parsed.values.profile}'. Available: ${avail}`);
    }
    if (!parsed.values["no-install"] && !current.installed) {
      installPiDeps(helperRoot);
    }
    const patch = { enabled: true };
    if (parsed.values.profile) {
      patch.default_profile = parsed.values.profile;
    }
    updateLocalConfig(helperRoot, patch);
    printStatus(getPiHelperState(helperRoot));
    return 0;
  }

  if (action === "off") {
    updateLocalConfig(helperRoot, { enabled: false });
    printStatus(getPiHelperState(helperRoot));
    return 0;
  }

  throw new Error(`Unknown action '${action}'. Use: on, off, or status.`);
}

try {
  process.exitCode = main();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
