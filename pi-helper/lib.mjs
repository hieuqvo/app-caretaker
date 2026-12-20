/**
 * Shared config, sandboxing, .env, and secret-redaction helpers for app-caretaker's optional Pi helper.
 * Pure ESM JavaScript — zero build step required.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const HELPER_ROOT = path.resolve(import.meta.dirname);

export function expandUser(rawPath) {
  if (rawPath === "~") {
    return os.homedir();
  }
  if (rawPath.startsWith("~/") || rawPath.startsWith("~\\")) {
    return path.join(os.homedir(), rawPath.slice(2));
  }
  return rawPath;
}

export function readJsonBomSafe(filePath) {
  const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  return JSON.parse(raw);
}

export function loadDotenv(envPath) {
  const values = {};
  if (!fs.existsSync(envPath)) {
    return values;
  }
  const rawText = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  for (const raw of rawText.split(/\r?\n|\r/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const idx = line.indexOf("=");
    if (idx < 1) {
      continue;
    }
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (
      val.length >= 2 &&
      val[0] === val[val.length - 1] &&
      (val[0] === '"' || val[0] === "'")
    ) {
      val = val.slice(1, -1);
    }
    values[key] = val;
  }
  return values;
}

export function getSecretValue(envName, dotenv = {}) {
  if (!envName || typeof envName !== "string" || !envName.trim()) {
    return null;
  }
  const key = envName.trim();
  const envVal = Object.hasOwn(process.env, key) ? process.env[key] : undefined;
  if (typeof envVal === "string" && envVal.trim()) {
    return envVal.trim();
  }
  const dotVal = Object.hasOwn(dotenv, key) ? dotenv[key] : undefined;
  if (typeof dotVal === "string" && dotVal.trim()) {
    return dotVal.trim();
  }
  return null;
}

export function isPiInstalled(helperRoot = HELPER_ROOT) {
  return fs.existsSync(
    path.join(helperRoot, "node_modules", "@earendil-works", "pi-coding-agent", "package.json"),
  );
}

export function getPiHelperState(helperRoot = HELPER_ROOT) {
  const configPath = path.join(helperRoot, "config.json");
  const localConfigPath = path.join(helperRoot, "config.local.json");
  const envPath = path.join(helperRoot, ".env");

  const base = fs.existsSync(configPath) ? readJsonBomSafe(configPath) : {};
  const local = fs.existsSync(localConfigPath) ? readJsonBomSafe(localConfigPath) : {};
  const profiles = {
    ...(base.profiles && typeof base.profiles === "object" ? base.profiles : {}),
    ...(local.profiles && typeof local.profiles === "object" ? local.profiles : {}),
  };

  const enabled = typeof local.enabled === "boolean" ? local.enabled : Boolean(base.enabled);
  const defaultProfile =
    typeof local.default_profile === "string" && local.default_profile.trim()
      ? local.default_profile.trim()
      : typeof base.default_profile === "string" && base.default_profile.trim()
        ? base.default_profile.trim()
        : "local";
  const timeoutSeconds =
    typeof local.timeout_seconds === "number" && local.timeout_seconds > 0
      ? local.timeout_seconds
      : typeof base.timeout_seconds === "number" && base.timeout_seconds > 0
        ? base.timeout_seconds
        : 180;
  const maxToolCalls =
    typeof local.max_tool_calls === "number" && local.max_tool_calls > 0
      ? Math.trunc(local.max_tool_calls)
      : typeof base.max_tool_calls === "number" && base.max_tool_calls > 0
        ? Math.trunc(base.max_tool_calls)
        : 10;

  return {
    enabled,
    installed: isPiInstalled(helperRoot),
    configPath,
    localConfigPath,
    envPath,
    dotenv: loadDotenv(envPath),
    defaultProfile,
    timeoutSeconds,
    maxToolCalls,
    profiles,
  };
}

function resolveRealWithFallback(targetPath) {
  const abs = path.resolve(targetPath);
  try {
    return fs.realpathSync(abs);
  } catch {
    const parts = [];
    let cur = abs;
    while (true) {
      const parent = path.dirname(cur);
      if (parent === cur) {
        return abs;
      }
      parts.unshift(path.basename(cur));
      cur = parent;
      try {
        return path.join(fs.realpathSync(cur), ...parts);
      } catch {
        // Keep walking up.
      }
    }
  }
}

export function isPathInsideWorkspace(targetPath, workspace) {
  const wsReal = resolveRealWithFallback(expandUser(workspace));
  const targetReal = resolveRealWithFallback(expandUser(targetPath));
  const normWs = process.platform === "win32" ? wsReal.toLowerCase() : wsReal;
  const normTarget = process.platform === "win32" ? targetReal.toLowerCase() : targetReal;
  const rel = path.relative(normWs, normTarget);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

export function resolveSafePath(rawPath, workspace) {
  const expanded = expandUser(rawPath);
  const resolvedWs = path.resolve(expandUser(workspace));
  const resolved = path.isAbsolute(expanded)
    ? path.resolve(expanded)
    : path.resolve(resolvedWs, expanded);
  if (!isPathInsideWorkspace(resolved, resolvedWs)) {
    throw new Error(
      `Path '${rawPath}' resolves outside workspace '${resolvedWs}'.`,
    );
  }
  return resolved;
}

export function collectSecrets(state) {
  const secrets = new Set();
  for (const prof of Object.values(state.profiles ?? {})) {
    if (!prof || typeof prof !== "object") continue;
    const fromEnv = getSecretValue(prof.api_key_env, state.dotenv);
    if (fromEnv) secrets.add(fromEnv);
    if (typeof prof.api_key === "string" && prof.api_key.trim()) {
      secrets.add(prof.api_key.trim());
    }
  }
  return [...secrets];
}

export function sanitizeError(text, secrets = [], maxChars = 600) {
  let out = String(text ?? "");
  out = out.replace(/(https?:\/\/)[^/\s"'`<>@]+@/gi, "$1[redacted]@");
  out = out.replace(/\?[^\s"'`<>)\]}?#]+/g, "");
  out = out.replace(/\bBearer\s+(?!\[redacted\])[^\s"'`,;)\]}]+/gi, "Bearer [redacted]");
  out = out.replace(/\bBasic\s+(?!\[redacted\])[^\s"'`,;)\]}]+/gi, "Basic [redacted]");
  out = out.replace(/\b(x-api-key\s*[:=]\s*)(?!\[redacted\])[^\s"'`,;)\]}]+/gi, "$1[redacted]");

  const sorted = [...new Set(secrets.filter((s) => typeof s === "string" && s.trim()))].sort(
    (a, b) => b.length - a.length,
  );
  for (const secret of sorted) {
    out = out.split(secret).join("[redacted]");
  }
  if (out.length > maxChars) {
    out = `${out.slice(0, maxChars)}…`;
  }
  return out;
}
