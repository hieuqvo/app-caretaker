---
name: ac-debug-fix
description: Plain-English root-cause debugging for App Caretaker projects. Reproduce first, find the real cause, apply the smallest safe fix, add a regression check, and log any new Landmine in DECISIONS.md.
---

# ac-debug-fix — Fix It Without Breaking Anything Else

Never patch symptoms blindly. Follow these 5 steps in order:

## 1. Reproduce & Gather Facts
- Ask the owner what they expected, what actually happened, and the exact steps (or error screenshot/message).
- Reproduce the problem (or read the failing test/log) before proposing any fix.

## 2. Find the Root Cause (Not Just the Symptom)
- Trace from the user's action/input → logic → data/API → failure line.
- Check `DECISIONS.md` Landmines in case this is a known trap.
- Explain the real cause to the owner in **2 plain-English sentences** before editing.

## 3. Apply the Smallest Safe Fix
- Fix only the root cause — no bonus refactors, style sweeps, or library swaps.
- If the fix touches a **Do-Not-Break Contract** or changes stored data, explain the impact and get a quick "yes" first.

## 4. Verify & Lock It In
- Confirm the bug no longer reproduces AND run the project's existing test/build/smoke command from `AGENTS.md`.
- Add a small regression check so future AI sessions cannot accidentally reintroduce the same bug.

## 5. Remember It
- If the bug revealed a sneaky trap, add a 1–2 line entry under **Landmines** in `DECISIONS.md`.
- Share a short plain-English summary: what broke, how it's fixed, and proof it works.
