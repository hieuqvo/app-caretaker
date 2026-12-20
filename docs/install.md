# Installing App Caretaker

`app-caretaker` works with **zero dependencies** out of the box (the optional Pi helper stays **OFF** until you turn it on).

## Antigravity

Install directly from GitHub:

```bash
agy plugin install https://github.com/hieuqvo/app-caretaker
```

Or register a local clone in your workspace `.agents/plugins.json`:

```json
{
  "entries": [
    {
      "path": ".",
      "include_only": ["app-caretaker"]
    }
  ]
}
```

## Claude Code

```text
/plugin marketplace add hieuqvo/app-caretaker
/plugin install app-caretaker@app-caretaker
```

Or copy/symlink `skills/ac-*` into `~/.claude/skills/` and `agents/app-caretaker.md` into `~/.claude/agents/`.

## Codex CLI / Codex App

Register or symlink `skills/ac-*` into `~/.agents/skills/` (or your project's `.agents/skills/`). This repo also ships `.codex-plugin/plugin.json` pointing to `./skills/`.

```bash
# macOS / Linux
mkdir -p ~/.agents/skills
ln -s /path/to/app-caretaker/skills/ac-* ~/.agents/skills/
```

```powershell
# Windows (PowerShell)
New-Item -ItemType Directory -Force "$HOME\.agents\skills" | Out-Null
Get-ChildItem "C:\dev\app-caretaker\skills\ac-*" -Directory | ForEach-Object {
  Copy-Item -Recurse -Force $_.FullName (Join-Path "$HOME\.agents\skills" $_.Name)
}
```

## Cursor

This repo ships `.cursor-plugin/plugin.json` pointing to `./skills/`.

## Gemini CLI

```bash
gemini extensions install https://github.com/hieuqvo/app-caretaker
```

---

## Optional: Toggle the Pi Coding-Agent Helper

Requires **Node.js `>= 22.19.0`**. Off by default — turn it on only if you want `app-caretaker` to offload easy, repeating tasks to [`@earendil-works/pi-coding-agent`](https://github.com/earendil-works/pi/tree/main/packages/coding-agent):

```bash
node pi-helper/toggle.mjs status          # Check ON/OFF
node pi-helper/toggle.mjs on              # Install Pi deps & turn ON (default profile: local)
node pi-helper/toggle.mjs on --profile cloud-openai
node pi-helper/toggle.mjs off             # Turn OFF immediately
```

For cloud profiles, copy `pi-helper/.env.example` to `pi-helper/.env` (gitignored) and add only the key you use. Never commit `.env` or `config.local.json`.
