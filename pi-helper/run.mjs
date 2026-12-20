#!/usr/bin/env node
/**
 * Bounded, workspace-sandboxed Pi coding-agent runner for easy and repeating tasks.
 *
 * Intentionally supports only `none`, `read-only` (default), and `edit` modes —
 * never unsandboxed shell execution. Respects `pi-helper/toggle.mjs on|off`.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  collectSecrets,
  getPiHelperState,
  getSecretValue,
  HELPER_ROOT,
  resolveSafePath,
  sanitizeError,
} from "./lib.mjs";

const ALLOWED_MODES = new Set(["none", "read-only", "edit"]);
const SANDBOXED_PATH_TOOLS = new Set(["read", "grep", "find", "ls", "edit", "write"]);

function toolsForMode(mode) {
  switch (mode) {
    case "none":
      return [];
    case "read-only":
      return ["read", "grep", "find", "ls"];
    case "edit":
      return ["read", "grep", "find", "ls", "edit", "write"];
    default:
      throw new Error(`Unsupported mode '${mode}'. Allowed: none, read-only, edit.`);
  }
}

function hasTraversalPattern(pattern) {
  const trimmed = String(pattern ?? "").trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("\\") ||
    /^[a-zA-Z]:/.test(trimmed) ||
    trimmed === ".." ||
    /(?:^|[\\/])\.\.(?:$|[\\/])/.test(trimmed)
  );
}

function detectApiFormat(baseUrl, explicitFormat) {
  if (explicitFormat) {
    const cleaned = String(explicitFormat).trim().toLowerCase();
    if (cleaned === "openai" || cleaned === "anthropic") {
      return cleaned;
    }
    throw new Error(`Unsupported api_format '${explicitFormat}'.`);
  }
  const lower = String(baseUrl ?? "").trim().replace(/\/+$/, "").toLowerCase();
  return lower.includes("anthropic") ? "anthropic" : "openai";
}

function normalizeAnthropicBaseUrl(baseUrl) {
  let clean = String(baseUrl ?? "").trim().replace(/\/+$/, "");
  if (clean.toLowerCase().endsWith("/v1/messages")) clean = clean.slice(0, -12);
  else if (clean.toLowerCase().endsWith("/messages")) clean = clean.slice(0, -9);
  if (clean.toLowerCase().endsWith("/v1")) clean = clean.slice(0, -3);
  return clean;
}

async function resolveOpenAiAutoModel(baseUrl, apiKey, signal) {
  const headers = {};
  if (apiKey && apiKey !== "local-no-key") {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  try {
    const resp = await fetch(`${baseUrl.replace(/\/+$/, "")}/models`, {
      headers,
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(3000)]) : AbortSignal.timeout(3000),
    });
    if (resp.ok) {
      const payload = await resp.json();
      const firstId = payload?.data?.[0]?.id;
      if (typeof firstId === "string" && firstId.trim()) {
        return firstId.trim();
      }
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }
  return "default";
}

function readInlineFiles(rawList, workspace, maxBytes = 120000) {
  const files = rawList
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (files.length === 0) return "";
  let remaining = maxBytes;
  const sections = [];
  for (const rel of files) {
    const full = resolveSafePath(rel, workspace);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      sections.push(`### File: ${rel} (NOT FOUND)`);
      continue;
    }
    if (remaining <= 0) {
      sections.push(`### File: ${rel} (SKIPPED: budget reached)`);
      continue;
    }
    const buf = fs.readFileSync(full);
    const slice = buf.length > remaining ? buf.subarray(0, remaining) : buf;
    remaining -= slice.length;
    sections.push(`### File: ${rel}\n\`\`\`\n${slice.toString("utf8")}\n\`\`\``);
  }
  return sections.join("\n\n");
}

function extractLastAssistant(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg?.role !== "assistant") continue;
    const textParts = [];
    if (Array.isArray(msg.content)) {
      for (const b of msg.content) {
        if (b?.type === "text" && typeof b.text === "string") {
          textParts.push(b.text);
        }
      }
    }
    return {
      text: textParts.join("").trim(),
      stopReason: msg.stopReason,
      errorMessage: msg.errorMessage,
    };
  }
  return { text: "" };
}

async function main() {
  const parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: false,
    options: {
      task: { type: "string" },
      workspace: { type: "string" },
      profile: { type: "string" },
      mode: { type: "string", default: "read-only" },
      files: { type: "string" },
      "max-tokens": { type: "string" },
      thinking: { type: "string" },
      "helper-root": { type: "string" },
      force: { type: "boolean", default: false },
    },
  });

  const task = (parsed.values.task ?? "").trim();
  if (!task) {
    throw new Error("Missing required --task \"<instruction>\" argument.");
  }

  const mode = (parsed.values.mode ?? "read-only").trim().toLowerCase();
  if (!ALLOWED_MODES.has(mode)) {
    throw new Error(`Unsupported --mode '${mode}'. Allowed: none, read-only, edit.`);
  }

  const helperRoot = parsed.values["helper-root"]
    ? path.resolve(parsed.values["helper-root"])
    : HELPER_ROOT;
  const state = getPiHelperState(helperRoot);

  if (!state.enabled && !parsed.values.force) {
    throw new Error(
      "Pi helper is OFF. Run 'node pi-helper/toggle.mjs on' to enable it.",
    );
  }
  if (!state.installed) {
    throw new Error(
      "Pi helper dependencies are not installed yet. Run 'node pi-helper/toggle.mjs on' to install @earendil-works/pi-coding-agent.",
    );
  }

  const profileName = (parsed.values.profile ?? "").trim() || state.defaultProfile;
  const prof = state.profiles[profileName];
  if (!prof) {
    throw new Error(
      `Unknown profile '${profileName}'. Available: ${Object.keys(state.profiles).sort().join(", ")}`,
    );
  }

  const workspace = path.resolve(parsed.values.workspace ?? process.cwd());
  const secrets = collectSecrets(state);
  const envUrl = prof.base_url_env ? getSecretValue(prof.base_url_env, state.dotenv) : null;
  const baseUrl = (envUrl ?? prof.base_url ?? "").trim();
  if (!baseUrl) {
    throw new Error(`Profile '${profileName}' has no base_url configured.`);
  }

  const apiFormat = detectApiFormat(baseUrl, prof.api_format);
  let apiKey = "local-no-key";
  if (prof.api_key_env) {
    const found = getSecretValue(prof.api_key_env, state.dotenv);
    if (!found) {
      throw new Error(
        `Profile '${profileName}' requires '${prof.api_key_env}' (set it in your environment or ${state.envPath}).`,
      );
    }
    apiKey = found;
  } else if (typeof prof.api_key === "string" && prof.api_key.trim()) {
    apiKey = prof.api_key.trim();
  }

  const thinkingLevel =
    (parsed.values.thinking ?? prof.thinking_level ?? "off").trim().toLowerCase();
  const maxTokens = parsed.values["max-tokens"]
    ? Number(parsed.values["max-tokens"])
    : typeof prof.max_tokens === "number"
      ? prof.max_tokens
      : 6144;
  if (!Number.isFinite(maxTokens) || maxTokens < 1) {
    throw new Error(`Invalid --max-tokens value: ${parsed.values["max-tokens"]}`);
  }

  const timeoutSignal = AbortSignal.timeout(state.timeoutSeconds * 1000);
  let modelId = String(prof.model ?? "auto").trim();
  if (!modelId || modelId.toLowerCase() === "auto") {
    if (apiFormat === "anthropic") {
      throw new Error(`Anthropic profile '${profileName}' requires an explicit model ID.`);
    }
    modelId = await resolveOpenAiAutoModel(baseUrl, apiKey, timeoutSignal);
  }

  const inlineContext = parsed.values.files
    ? readInlineFiles(parsed.values.files, workspace)
    : "";
  const userPrompt = inlineContext
    ? `Task:\n${task}\n\nContext files:\n${inlineContext}`
    : `Task:\n${task}`;

  const piSdk = await import("@earendil-works/pi-coding-agent");
  const {
    createAgentSession,
    DefaultResourceLoader,
    ModelRuntime,
    SessionManager,
    SettingsManager,
  } = piSdk;

  const providerId = "ac-pi-helper";
  const apiType = apiFormat === "anthropic" ? "anthropic-messages" : "openai-completions";
  const piBaseUrl =
    apiFormat === "anthropic" ? normalizeAnthropicBaseUrl(baseUrl) : baseUrl.replace(/\/+$/, "");

  const modelRuntime = await ModelRuntime.create({
    modelsPath: null,
    credentials: {
      read: async () => undefined,
      list: async () => [],
      modify: async () => undefined,
      delete: async () => {},
    },
    refreshOnCreate: false,
  });

  const modelDef = {
    id: modelId,
    name: modelId,
    api: apiType,
    provider: providerId,
    baseUrl: piBaseUrl,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    reasoning: thinkingLevel !== "off",
    contextWindow: 131072,
    maxTokens: Math.trunc(maxTokens),
    compat:
      apiFormat === "openai"
        ? { supportsStore: false, maxTokensField: "max_tokens" }
        : { supportsEagerToolInputStreaming: false },
  };

  modelRuntime.registerProvider(providerId, {
    baseUrl: piBaseUrl,
    api: apiType,
    apiKey,
    models: [modelDef],
  });
  await modelRuntime.setRuntimeApiKey(providerId, apiKey);

  const settingsManager = SettingsManager.inMemory({
    compaction: { enabled: true },
    retry: { enabled: true, maxRetries: 1 },
  });
  settingsManager.setProjectTrusted(false);

  const tools = toolsForMode(mode);
  const maxToolCalls = state.maxToolCalls;
  let toolCallCount = 0;

  const systemPrompt =
    "You are App Caretaker's optional Pi helper handling easy, repeating coding tasks. " +
    "Stay strictly within the requested task, match existing repository conventions, " +
    "do not modify unrelated files, and briefly note assumptions or edge cases at the end.";

  const tempAgentDir = fs.mkdtempSync(path.join(os.tmpdir(), "ac-pi-"));
  let session = null;
  const onAbort = () => {
    if (session) void session.abort();
  };

  try {
    const extensionFactories = [];
    if (apiFormat === "anthropic" && thinkingLevel === "off") {
      extensionFactories.push((pi) => {
        pi.on("before_provider_request", (event) => {
          if (typeof event.payload !== "object" || event.payload === null) return undefined;
          return { ...event.payload, thinking: { type: "disabled" } };
        });
      });
    }
    if (tools.length > 0) {
      extensionFactories.push((pi) => {
        pi.on("tool_call", (event) => {
          if (toolCallCount + 1 > maxToolCalls) {
            return {
              block: true,
              reason: `Tool call limit reached (${maxToolCalls}). Finish using information already gathered.`,
            };
          }
          if (SANDBOXED_PATH_TOOLS.has(event.toolName)) {
            const input = event.input ?? {};
            if (typeof input.path === "string" && input.path.trim()) {
              const rawPath = input.path.startsWith("@") ? input.path.slice(1) : input.path;
              try {
                resolveSafePath(rawPath, workspace);
              } catch (err) {
                return { block: true, reason: err instanceof Error ? err.message : String(err) };
              }
            }
            if (event.toolName === "find" && hasTraversalPattern(input.pattern)) {
              return { block: true, reason: `Path traversal pattern '${input.pattern}' is not allowed.` };
            }
            if (event.toolName === "grep" && hasTraversalPattern(input.glob)) {
              return { block: true, reason: `Path traversal pattern '${input.glob}' is not allowed.` };
            }
          }
          toolCallCount += 1;
          return undefined;
        });
      });
    }

    const resourceLoader = new DefaultResourceLoader({
      cwd: workspace,
      agentDir: tempAgentDir,
      settingsManager,
      noExtensions: true,
      noSkills: true,
      noPromptTemplates: true,
      noThemes: true,
      noContextFiles: true,
      systemPromptOverride: () => systemPrompt,
      appendSystemPromptOverride: () => [],
      extensionFactories,
    });
    await resourceLoader.reload();

    const created = await createAgentSession({
      cwd: workspace,
      agentDir: tempAgentDir,
      modelRuntime,
      model: modelDef,
      thinkingLevel,
      tools,
      resourceLoader,
      sessionManager: SessionManager.inMemory(workspace),
      settingsManager,
    });
    session = created.session;
    timeoutSignal.addEventListener("abort", onAbort, { once: true });

    const startMs = Date.now();
    await session.prompt(userPrompt);
    const assistant = extractLastAssistant(session.messages);
    if (assistant.stopReason === "error") {
      throw new Error(sanitizeError(assistant.errorMessage || "Model request failed", secrets));
    }
    if (timeoutSignal.aborted) {
      throw new Error(`Pi helper timed out after ${state.timeoutSeconds}s.`);
    }
    const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
    const stats = session.getSessionStats();
    console.log(
      `[ac-pi-helper | profile=${profileName} | model=${modelId} | mode=${mode} | elapsed=${elapsedSec}s | tokens: prompt=${stats.tokens.input}, completion=${stats.tokens.output}]\n`,
    );
    console.log(assistant.text);
    return 0;
  } catch (err) {
    throw new Error(sanitizeError(err instanceof Error ? err.message : String(err), secrets));
  } finally {
    timeoutSignal.removeEventListener("abort", onAbort);
    session?.dispose();
    fs.rmSync(tempAgentDir, { recursive: true, force: true });
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
