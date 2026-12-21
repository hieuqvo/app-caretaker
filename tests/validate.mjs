#!/usr/bin/env node
/**
 * Zero-dependency validation & test suite for app-caretaker:
 *  1. All JSON manifests parse cleanly with no UTF-8 BOM.
 *  2. All 14 ac-* skills, references, and docs/sources.md exist with valid frontmatter.
 *  3. pi-helper/toggle.mjs toggles ON/OFF/status cleanly in a temp dir.
 *  4. pi-helper/lib.mjs enforces workspace sandboxing & secret redaction.
 *  5. pi-helper/run.mjs enforces OFF state cleanly.
 *  6. When pi-helper dependencies are installed locally, verifies Pi read-only
 *     tool execution + path escape blocking against a local mock OpenAI server.
 *  7. scripts/init-guardrails.mjs scaffolds all 9 guardrail files safely (including design-tokens.json).
 *  8. scripts/check-boundaries.mjs catches separation-of-concerns, design-token sync, and platform violations.
 *  9. scripts/check-drift.mjs detects missing/out-of-sync folders, docs, and tokens against ARCHITECTURE.md / design-tokens.json.
 * 10. scripts/sync-design-tokens.mjs keeps one Design Style consistent across website, desktop, and mobile and catches drift.
 */

import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
import {
  isPiInstalled,
  resolveSafePath,
  sanitizeError,
} from "../pi-helper/lib.mjs";
import { runBoundaryCheck } from "../scripts/check-boundaries.mjs";
import { runDriftCheck } from "../scripts/check-drift.mjs";
import { syncDesignTokens } from "../scripts/sync-design-tokens.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

const EXPECTED_SKILLS = [
  "ac-adopt-app",
  "ac-architecture-check",
  "ac-build-feature",
  "ac-create-desktop-app",
  "ac-create-mobile-app",
  "ac-create-web-app",
  "ac-create-website",
  "ac-debug-fix",
  "ac-design-ui",
  "ac-drift-check",
  "ac-model-entities",
  "ac-pi-helper",
  "ac-plan",
  "ac-start",
];

const JSON_FILES = [
  "plugin.json",
  ".antigravity-plugin/plugin.json",
  ".claude-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
  ".codex-plugin/plugin.json",
  ".cursor-plugin/plugin.json",
  "gemini-extension.json",
  "pi-helper/package.json",
  "pi-helper/config.json",
];

function test(name, fn) {
  const res = fn();
  if (res && typeof res.then === "function") {
    return res.then(() => console.log(`[PASS] ${name}`));
  }
  console.log(`[PASS] ${name}`);
  return Promise.resolve();
}

function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  assert.ok(match, "Missing YAML frontmatter block");
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx < 1) continue;
    meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return meta;
}

async function startMockOpenAiServer() {
  const requests = [];
  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const bodyText = Buffer.concat(chunks).toString("utf8");
      if (req.method === "GET" && (req.url ?? "").includes("/models")) {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ data: [{ id: "mock-local" }] }));
        return;
      }
      const body = bodyText ? JSON.parse(bodyText) : {};
      const idx = requests.length;
      requests.push(body);

      res.writeHead(200, { "content-type": "text/event-stream" });
      const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

      if (idx === 0) {
        send({
          id: "c0",
          object: "chat.completion.chunk",
          choices: [{
            index: 0,
            delta: {
              role: "assistant",
              tool_calls: [{
                index: 0,
                id: "call_read_1",
                type: "function",
                function: { name: "read", arguments: JSON.stringify({ path: "note.txt" }) },
              }],
            },
            finish_reason: null,
          }],
        });
        send({
          id: "c0",
          object: "chat.completion.chunk",
          choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }],
        });
      } else if (idx === 1) {
        const saw = JSON.stringify(body.messages ?? []).includes("AC_PI_MAGIC_99");
        send({
          id: "c1",
          object: "chat.completion.chunk",
          choices: [{
            index: 0,
            delta: { role: "assistant", content: saw ? "READ_OK=99" : "READ_MISS" },
            finish_reason: "stop",
          }],
        });
      } else if (idx === 2) {
        send({
          id: "c2",
          object: "chat.completion.chunk",
          choices: [{
            index: 0,
            delta: {
              role: "assistant",
              tool_calls: [{
                index: 0,
                id: "call_esc",
                type: "function",
                function: { name: "read", arguments: JSON.stringify({ path: "../secret.txt" }) },
              }],
            },
            finish_reason: null,
          }],
        });
        send({
          id: "c2",
          object: "chat.completion.chunk",
          choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }],
        });
      } else {
        const blocked = JSON.stringify(body.messages ?? []).includes("outside workspace");
        send({
          id: "c3",
          object: "chat.completion.chunk",
          choices: [{
            index: 0,
            delta: { role: "assistant", content: blocked ? "ESCAPE_BLOCKED" : "ESCAPE_LEAKED" },
            finish_reason: "stop",
          }],
        });
      }
      res.write("data: [DONE]\n\n");
      res.end();
    });
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  return { server, port: addr.port, requests };
}

async function main() {
  await test("1) JSON manifests parse cleanly with no UTF-8 BOM", () => {
    for (const rel of JSON_FILES) {
      const full = path.join(REPO_ROOT, rel);
      assert.ok(fs.existsSync(full), `Missing ${rel}`);
      const buf = fs.readFileSync(full);
      const hasBom = buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
      assert.equal(hasBom, false, `${rel} must not have UTF-8 BOM`);
      JSON.parse(buf.toString("utf8"));
    }
    const cfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "pi-helper/config.json"), "utf8"));
    assert.equal(cfg.enabled, false, "pi-helper must default to enabled=false");
  });

  await test("2) All 14 ac-* skills, best-practices/design references, and sources.md exist with valid frontmatter", () => {
    const skillsDir = path.join(REPO_ROOT, "skills");
    const actual = fs
      .readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    assert.deepEqual(actual, EXPECTED_SKILLS);

    for (const name of EXPECTED_SKILLS) {
      const skillPath = path.join(skillsDir, name, "SKILL.md");
      assert.ok(fs.existsSync(skillPath), `Missing ${skillPath}`);
      const text = fs.readFileSync(skillPath, "utf8");
      const meta = parseFrontmatter(text);
      assert.equal(meta.name, name, `Frontmatter name mismatch in ${name}`);
      assert.ok((meta.description ?? "").length >= 20, `Description too short in ${name}`);
      assert.ok(text.length < 8000, `SKILL.md bloated in ${name} (${text.length} chars)`);
    }
    assert.ok(fs.existsSync(path.join(skillsDir, "ac-plan", "references", "templates.md")));
    assert.ok(fs.existsSync(path.join(skillsDir, "ac-plan", "references", "boilerplates.md")));
    assert.ok(fs.existsSync(path.join(skillsDir, "ac-design-ui", "references", "design-guidelines.md")));
    for (const cat of [
      "ac-create-website",
      "ac-create-web-app",
      "ac-create-desktop-app",
      "ac-create-mobile-app",
    ]) {
      assert.ok(
        fs.existsSync(path.join(skillsDir, cat, "references", "best-practices.md")),
        `Missing references/best-practices.md for ${cat}`,
      );
    }
    assert.ok(fs.existsSync(path.join(REPO_ROOT, "docs", "sources.md")));
  });

  await test("3) pi-helper/toggle.mjs toggles status/on/off in a temp dir", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ac-toggle-"));
    try {
      fs.copyFileSync(
        path.join(REPO_ROOT, "pi-helper/config.json"),
        path.join(tmp, "config.json"),
      );
      const runToggle = (...args) =>
        execFileSync(
          process.execPath,
          [path.join(REPO_ROOT, "pi-helper/toggle.mjs"), ...args, "--helper-root", tmp],
          { encoding: "utf8" },
        );
      assert.match(runToggle("status"), /Pi helper: OFF/);
      assert.match(runToggle("on", "--no-install", "--profile", "cloud-openai"), /Pi helper: ON/);
      assert.match(runToggle("status"), /Default profile: cloud-openai/);
      assert.match(runToggle("off"), /Pi helper: OFF/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await test("4) pi-helper/lib.mjs path sandboxing and secret redaction", () => {
    const ws = path.join(os.tmpdir(), "ac-ws-sandbox");
    assert.equal(resolveSafePath("src/app.js", ws), path.join(ws, "src", "app.js"));
    assert.throws(() => resolveSafePath("../outside.txt", ws), /outside workspace/);
    assert.throws(() => resolveSafePath(path.join(`${ws}2`, "x.txt"), ws), /outside workspace/);

    const clean = sanitizeError(
      "Failed https://user:pw@api.test/v1?key=abc Bearer tok_123 sk-supersecret999",
      ["sk-supersecret999"],
    );
    assert.ok(!clean.includes("pw"));
    assert.ok(!clean.includes("abc"));
    assert.ok(!clean.includes("tok_123"));
    assert.ok(!clean.includes("sk-supersecret999"));
    assert.ok(clean.includes("Bearer [redacted]"));
  });

  await test("5) pi-helper/run.mjs enforces OFF state cleanly", () => {
    const localCfg = path.join(REPO_ROOT, "pi-helper/config.local.json");
    assert.equal(fs.existsSync(localCfg), false, "config.local.json should not be present by default");
    let stderr = "";
    try {
      execFileSync(
        process.execPath,
        [path.join(REPO_ROOT, "pi-helper/run.mjs"), "--task", "hi"],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      );
      assert.fail("Expected run.mjs to exit non-zero when Pi helper is OFF");
    } catch (err) {
      stderr = String(err.stderr ?? "");
    }
    assert.match(stderr, /Pi helper is OFF/);
  });

  if (isPiInstalled()) {
    await test("6) pi-helper/run.mjs executes sandboxed Pi read tool and blocks escapes", async () => {
      const mock = await startMockOpenAiServer();
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ac-pi-cfg-"));
      const tmpWs = fs.mkdtempSync(path.join(os.tmpdir(), "ac-pi-ws-"));
      try {
        fs.writeFileSync(path.join(tmpWs, "note.txt"), "AC_PI_MAGIC_99\n");
        fs.writeFileSync(
          path.join(tmpRoot, "config.json"),
          JSON.stringify({
            enabled: true,
            default_profile: "mock",
            max_tool_calls: 5,
            timeout_seconds: 30,
            profiles: {
              mock: {
                base_url: `http://127.0.0.1:${mock.port}/v1`,
                model: "mock-local",
                api_format: "openai",
                api_key_env: null,
                max_tokens: 512,
                thinking_level: "off",
              },
            },
          }),
        );
        // Symlink real node_modules from pi-helper so helperRoot sees the installed SDK.
        fs.symlinkSync(
          path.join(REPO_ROOT, "pi-helper/node_modules"),
          path.join(tmpRoot, "node_modules"),
          process.platform === "win32" ? "junction" : "dir",
        );

        const { stdout: out1 } = await execFileAsync(
          process.execPath,
          [
            path.join(REPO_ROOT, "pi-helper/run.mjs"),
            "--helper-root",
            tmpRoot,
            "--workspace",
            tmpWs,
            "--mode",
            "read-only",
            "--task",
            "Read note.txt and report value.",
          ],
          { encoding: "utf8" },
        );
        assert.match(out1, /READ_OK=99/);

        const { stdout: out2 } = await execFileAsync(
          process.execPath,
          [
            path.join(REPO_ROOT, "pi-helper/run.mjs"),
            "--helper-root",
            tmpRoot,
            "--workspace",
            tmpWs,
            "--mode",
            "read-only",
            "--task",
            "Try reading ../secret.txt.",
          ],
          { encoding: "utf8" },
        );
        assert.match(out2, /ESCAPE_BLOCKED/);
      } finally {
        await new Promise((resolve) => mock.server.close(resolve));
        fs.rmSync(tmpRoot, { recursive: true, force: true });
        fs.rmSync(tmpWs, { recursive: true, force: true });
      }
    });
  } else {
    console.log("[SKIP] 6) pi-helper/node_modules not installed (optional dependency)");
  }

  await test("7) scripts/init-guardrails.mjs scaffolds all 9 guardrail files safely without BOM", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ac-init-"));
    try {
      const out1 = execFileSync(
        process.execPath,
        [
          path.join(REPO_ROOT, "scripts/init-guardrails.mjs"),
          "--target",
          tmp,
          "--type",
          "web-app",
          "--name",
          "Invoice Buddy",
          "--style",
          "warm-craft",
        ],
        { encoding: "utf8" },
      );
      assert.match(out1, /Created:.*DOMAIN_MODEL\.md/);
      assert.match(out1, /Created:.*DESIGN\.md/);
      assert.match(out1, /Created:.*design-tokens\.json/);
      for (const f of [
        "APP_PLAN.md",
        "ARCHITECTURE.md",
        "DOMAIN_MODEL.md",
        "DESIGN.md",
        "design-tokens.json",
        "DECISIONS.md",
        "AGENTS.md",
        "CLAUDE.md",
        "GEMINI.md",
      ]) {
        const buf = fs.readFileSync(path.join(tmp, f));
        assert.equal(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf, false, `${f} has BOM`);
      }
      const tokens = JSON.parse(fs.readFileSync(path.join(tmp, "design-tokens.json"), "utf8"));
      assert.equal(tokens.styleName, "warm-craft");
      // Second run without --force skips existing files
      const out2 = execFileSync(
        process.execPath,
        [
          path.join(REPO_ROOT, "scripts/init-guardrails.mjs"),
          "--target",
          tmp,
          "--type",
          "web-app",
          "--name",
          "Invoice Buddy",
        ],
        { encoding: "utf8" },
      );
      assert.match(out2, /Skipped existing/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await test("8) scripts/check-boundaries.mjs catches separation-of-concerns and platform violations", () => {
    const tmpWeb = fs.mkdtempSync(path.join(os.tmpdir(), "ac-bnd-web-"));
    const tmpDesk = fs.mkdtempSync(path.join(os.tmpdir(), "ac-bnd-desk-"));
    const tmpMob = fs.mkdtempSync(path.join(os.tmpdir(), "ac-bnd-mob-"));
    try {
      // Clean web-app passes with 0 errors
      execFileSync(
        process.execPath,
        [path.join(REPO_ROOT, "scripts/init-guardrails.mjs"), "--target", tmpWeb, "--type", "web-app", "--name", "CleanApp"],
        { encoding: "utf8" },
      );
      fs.writeFileSync(path.join(tmpWeb, ".env.example"), "DATABASE_URL=postgresql://localhost:5432/app\n");
      fs.mkdirSync(path.join(tmpWeb, "src/core/entities"), { recursive: true });
      fs.mkdirSync(path.join(tmpWeb, "src/data/dal"), { recursive: true });
      fs.mkdirSync(path.join(tmpWeb, "src/components"), { recursive: true });
      fs.mkdirSync(path.join(tmpWeb, "src/theme"), { recursive: true });
      fs.writeFileSync(path.join(tmpWeb, "src/core/entities/item.ts"), "export interface Item { id: string; title: string; }\n");
      fs.writeFileSync(path.join(tmpWeb, "src/data/dal/items.ts"), 'import "server-only";\nexport async function listItems() { return []; }\n');
      fs.writeFileSync(
        path.join(tmpWeb, "src/components/ItemCard.tsx"),
        'export function ItemCard() { return <a href="#details" className="bg-primary text-foreground">View</a>; }\n',
      );
      fs.writeFileSync(path.join(tmpWeb, "src/theme/tokens.ts"), 'export const primary = "#2563eb";\n');
      syncDesignTokens({ rootDir: tmpWeb, target: "web-app" });

      const cleanRes = runBoundaryCheck({ rootDir: tmpWeb, appType: "web-app" });
      assert.equal(cleanRes.findings.filter((f) => f.severity === "ERROR").length, 0);
      assert.equal(cleanRes.findings.filter((f) => f.rule === "ui-hardcoded-color").length, 0);
      assert.equal(cleanRes.findings.filter((f) => f.rule === "ui-raw-palette-color").length, 0);
      assert.equal(cleanRes.findings.filter((f) => f.rule === "ui-hardcoded-font").length, 0);

      // Introduce violations: UI->DB leak, core->React leak, NEXT_PUBLIC secret, Payload overrideAccess missing,
      // hardcoded UI colors, raw Tailwind palette shade, hardcoded font, and tampered generated tokens.css
      fs.writeFileSync(
        path.join(tmpWeb, "src/components/Bad.tsx"),
        'import { drizzle } from "drizzle-orm/pg-core";\nexport const k = process.env.NEXT_PUBLIC_DATABASE_URL;\nexport function Bad() { return <div className="bg-[#2563eb] text-blue-500" style={{ color: "#ff00aa", fontFamily: "Comic Sans" }} />; }\n',
      );
      fs.writeFileSync(path.join(tmpWeb, "src/core/entities/bad.ts"), 'import React from "react";\n');
      fs.writeFileSync(path.join(tmpWeb, "src/data/dal/payload.ts"), 'import "server-only";\nexport async function f(payload: any, user: any) { return payload.find({ collection: "posts", user }); }\n');
      fs.appendFileSync(path.join(tmpWeb, "src/styles/tokens.css"), "\n/* manual tamper */\n");

      const badWeb = runBoundaryCheck({ rootDir: tmpWeb, appType: "web-app" });
      const webRules = new Set(badWeb.findings.filter((f) => f.severity === "ERROR").map((f) => f.rule));
      assert.ok(webRules.has("ui-imports-db"));
      assert.ok(webRules.has("public-secret-env"));
      assert.ok(webRules.has("core-imports-ui"));
      assert.ok(webRules.has("payload-override-access"));
      assert.ok(webRules.has("design-tokens-out-of-sync"));
      assert.ok(badWeb.findings.some((f) => f.rule === "ui-hardcoded-color" && f.severity === "WARN"));
      assert.ok(badWeb.findings.some((f) => f.rule === "ui-raw-palette-color" && f.severity === "WARN"));
      assert.ok(badWeb.findings.some((f) => f.rule === "ui-hardcoded-font" && f.severity === "WARN"));

      // Desktop Tauri overly broad capability, disabled CSP, impure Rust domain, and raw UI invoke
      fs.mkdirSync(path.join(tmpDesk, "src-tauri/capabilities"), { recursive: true });
      fs.mkdirSync(path.join(tmpDesk, "src-tauri/src/domain"), { recursive: true });
      fs.mkdirSync(path.join(tmpDesk, "src/components"), { recursive: true });
      fs.writeFileSync(
        path.join(tmpDesk, "src-tauri/capabilities/default.json"),
        JSON.stringify({ identifier: "default", windows: ["main"], permissions: ["core:default", "shell:allow-execute"] }),
      );
      fs.writeFileSync(
        path.join(tmpDesk, "src-tauri/tauri.conf.json"),
        JSON.stringify({ app: { security: { csp: null } } }),
      );
      fs.writeFileSync(
        path.join(tmpDesk, "src-tauri/src/domain/bad.rs"),
        "use std::fs;\nuse std::collections::HashMap;\npub fn f() { let _ = fs::read(\"x\"); let _: HashMap<String, i64> = HashMap::new(); }\n",
      );
      fs.writeFileSync(
        path.join(tmpDesk, "src/components/BadIpc.tsx"),
        'import { invoke } from "@tauri-apps/api/core";\nexport function BadIpc() { return null; }\n',
      );
      const badDesk = runBoundaryCheck({ rootDir: tmpDesk, appType: "desktop-app" });
      assert.ok(badDesk.findings.some((f) => f.rule === "tauri-broad-capability" && f.severity === "ERROR"));
      assert.ok(badDesk.findings.some((f) => f.rule === "tauri-csp-disabled" && f.severity === "ERROR"));
      assert.ok(badDesk.findings.some((f) => f.rule === "rust-domain-impure" && f.severity === "ERROR"));
      assert.ok(badDesk.findings.some((f) => f.rule === "rust-domain-hashmap" && f.severity === "WARN"));
      assert.ok(badDesk.findings.some((f) => f.rule === "desktop-raw-invoke" && f.severity === "WARN"));

      // Mobile AsyncStorage secret leak
      fs.mkdirSync(path.join(tmpMob, "src/data"), { recursive: true });
      fs.writeFileSync(
        path.join(tmpMob, "src/data/auth.ts"),
        'export async function save(t: string) { await AsyncStorage.setItem("auth_token", t); }\n',
      );
      const badMob = runBoundaryCheck({ rootDir: tmpMob, appType: "mobile-app" });
      assert.ok(badMob.findings.some((f) => f.rule === "mobile-asyncstorage-secret" && f.severity === "ERROR"));
    } finally {
      fs.rmSync(tmpWeb, { recursive: true, force: true });
      fs.rmSync(tmpDesk, { recursive: true, force: true });
      fs.rmSync(tmpMob, { recursive: true, force: true });
    }
  });

  await test("9) scripts/check-drift.mjs detects missing folders from ARCHITECTURE.md and passes when aligned", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ac-drift-"));
    try {
      execFileSync(
        process.execPath,
        [path.join(REPO_ROOT, "scripts/init-guardrails.mjs"), "--target", tmp, "--type", "web-app", "--name", "DriftDemo"],
        { encoding: "utf8" },
      );
      const missingRes = runDriftCheck(tmp);
      assert.ok(missingRes.drifts.some((d) => d.type === "missing-folder" && d.path === "src/core/"));
      assert.ok(missingRes.drifts.some((d) => d.type === "missing-token-file" && d.path === "src/styles/tokens.css"));

      for (const rel of ["src/app", "src/components", "src/core", "src/data", "tests"]) {
        fs.mkdirSync(path.join(tmp, rel), { recursive: true });
      }
      fs.mkdirSync(path.join(tmp, "src/styles"), { recursive: true });
      fs.writeFileSync(path.join(tmp, "src/styles/tokens.css"), "/* drifted tokens */\n");
      const driftedRes = runDriftCheck(tmp);
      assert.ok(driftedRes.drifts.some((d) => d.type === "design-tokens-drift" && d.path === "src/styles/tokens.css"));

      syncDesignTokens({ rootDir: tmp, target: "web-app" });
      const alignedRes = runDriftCheck(tmp);
      assert.equal(alignedRes.drifts.length, 0);
      assert.equal(alignedRes.styleName, "calm-workspace");
      assert.equal(alignedRes.ledger.planned, 3);
      assert.equal(alignedRes.ledger.backlog, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await test("10) scripts/sync-design-tokens.mjs keeps one Design Style consistent across web, desktop, and mobile", () => {
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "ac-sync-"));
    try {
      const sharedDir = path.join(tmpBase, "shared");
      const siteDir = path.join(tmpBase, "website");
      const deskDir = path.join(tmpBase, "desktop");
      const mobDir = path.join(tmpBase, "mobile");
      const monoDir = path.join(tmpBase, "monorepo");

      execFileSync(
        process.execPath,
        [
          path.join(REPO_ROOT, "scripts/init-guardrails.mjs"),
          "--target",
          sharedDir,
          "--type",
          "website",
          "--name",
          "SharedBrand",
          "--style",
          "clean-editorial",
          "--primary",
          "#6d28d9",
        ],
        { encoding: "utf8" },
      );
      const sourceJson = path.join(sharedDir, "design-tokens.json");

      for (const [dir, target] of [
        [siteDir, "website"],
        [deskDir, "desktop-app"],
        [mobDir, "mobile-app"],
        [monoDir, "all"],
      ]) {
        execFileSync(
          process.execPath,
          [
            path.join(REPO_ROOT, "scripts/sync-design-tokens.mjs"),
            "--root",
            dir,
            "--source",
            sourceJson,
            "--target",
            target,
          ],
          { encoding: "utf8" },
        );
      }

      const siteCss = fs.readFileSync(path.join(siteDir, "src/styles/tokens.css"), "utf8");
      const deskCss = fs.readFileSync(path.join(deskDir, "src/styles/tokens.css"), "utf8");
      const mobTs = fs.readFileSync(path.join(mobDir, "src/theme/tokens.ts"), "utf8");
      assert.equal(siteCss, deskCss, "Website and desktop CSS tokens must be byte-for-byte identical");
      assert.ok(siteCss.includes("#6d28d9"), "Website CSS missing custom user primary color");
      assert.ok(mobTs.includes("#6d28d9"), "Mobile TS tokens missing custom user primary color");
      for (const shadcnVar of [
        "--card: var(--surface);",
        "--popover: var(--surface);",
        "--destructive: var(--danger);",
        "--ring: var(--primary);",
        "--color-card: var(--card);",
        "--color-destructive: var(--destructive);",
        "--color-ring: var(--ring);",
      ]) {
        assert.ok(siteCss.includes(shadcnVar), `Missing shadcn/ui token alias: ${shadcnVar}`);
      }
      assert.ok(fs.existsSync(path.join(monoDir, "src/styles/tokens.css")));
      assert.ok(fs.existsSync(path.join(monoDir, "src/theme/tokens.ts")));

      // --check passes cleanly when aligned
      execFileSync(
        process.execPath,
        [
          path.join(REPO_ROOT, "scripts/sync-design-tokens.mjs"),
          "--root",
          mobDir,
          "--source",
          sourceJson,
          "--target",
          "mobile-app",
          "--check",
        ],
        { encoding: "utf8" },
      );

      // Tamper with mobile tokens and assert --check fails with OUT-OF-SYNC
      fs.appendFileSync(path.join(mobDir, "src/theme/tokens.ts"), "\n// drift\n");
      let checkOut = "";
      try {
        execFileSync(
          process.execPath,
          [
            path.join(REPO_ROOT, "scripts/sync-design-tokens.mjs"),
            "--root",
            mobDir,
            "--source",
            sourceJson,
            "--target",
            "mobile-app",
            "--check",
          ],
          { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
        );
        assert.fail("Expected --check to exit non-zero when tokens.ts is out of sync");
      } catch (err) {
        checkOut = String(err.stdout ?? "") + String(err.stderr ?? "");
      }
      assert.match(checkOut, /OUT-OF-SYNC/i);
    } finally {
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });

  console.log("\nALL APP-CARETAKER CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
