---
name: ac-create-mobile-app
description: Guide non-technical builders through planning, structuring, and launching a mobile app (iOS and Android) with best practices for navigation, touch UX, offline states, secure storage, permissions, and app-store readiness.
---

# ac-create-mobile-app — Build a Smooth Mobile App

Use for iOS and/or Android apps. If users only need a simple mobile-friendly site or quick home-screen web app, recommend `ac-create-website` or `ac-create-web-app` first to avoid App Store overhead. For deep Expo Router, `expo-sqlite` WAL/Outbox offline sync, `expo-secure-store`, React Native list/animation performance, and store-readiness rules, read [best-practices.md](./references/best-practices.md).

## 1. Quick Plain-English Interview
Ask 4–5 short questions (via `ac-plan` rules):
1. **iOS, Android, or both?**
2. **What is the #1 job someone opens the app for (in under 30 seconds)?**
3. **Does it need login, cloud sync, or offline mode when signal drops?**
4. **Does it need phone hardware?** (camera, photos, GPS/location, push notifications, Face ID)
5. **Goal:** personal/internal testing (TestFlight / APK) or public App Store & Google Play launch?

## 2. Recommended Boring Stack
- **Default mobile framework & UI layer:** **React Native** (with **Expo** + **Expo Router** and typed `src/theme/tokens.ts` + native-first `src/components/ui/` primitives, plus optional **React Native Reusables** `@rn-primitives` for complex dialogs/tabs/selects) — one TypeScript/React codebase for iOS & Android sharing the same `design-tokens.json` with web and desktop.
- **Local & backend data (low vendor lock-in):** local **SQLite** on-device for offline-first data; when cloud sync or accounts are needed, connect to your own **Next.js / standard HTTP API** (from `ac-create-web-app`) with standard Postgres, avoiding third-party BaaS lock-in unless the owner explicitly asks for it.
- **Only switch away if explicitly requested** (e.g., Flutter or native Swift/Kotlin) and record why in `DECISIONS.md`.

## 3. Mobile App Best Practices (Bake In From Day 1)
- **Clean folder map:** `src/screens/` or `app/` (navigation routes), `src/components/` (reusable buttons/cards/inputs), `src/features/` (feature logic), `src/data/` (API, cache, secure storage), `tests/`.
- **Touch & layout ergonomics:** tap targets ≥ 44pt, respect **safe areas** (notches, home indicators), handle the on-screen keyboard (`KeyboardAvoidingView` / scroll-to-input), support light/dark mode and system font scaling where practical.
- **Offline & flaky-network resilience:** handle **Loading**, **Empty**, **Offline**, and **Error + Retry** states on every network screen; never freeze or drop unsaved user input.
- **Security & privacy:**
  - Store login tokens/secrets in OS secure storage (`SecureStore` / iOS Keychain / Android Keystore) — **never** in plaintext AsyncStorage or bundled source code.
  - Never hardcode server secret keys in the app binary (mobile apps can be inspected).
  - Request sensitive permissions (camera, location, notifications) **just-in-time** with a clear plain-English explanation of why.
- **Release & store readiness:** app icon + splash screen, version/build numbers, crash reporting, privacy policy & store privacy-label answers, graceful handling of older app versions talking to the backend.

## 4. Boilerplate Setup & Build Order
1. Run **`ac-plan`** to confirm the recap and scaffold the living docs (`APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md`, `DESIGN.md`, `DECISIONS.md`, `AGENTS.md` — or run `node <plugin-root>/scripts/init-guardrails.mjs --type mobile-app --name "<App Name>"`).
2. Run **`ac-model-entities`** (entities, offline sync/outbox fields, safe DTOs, pure `src/core/`) and **`ac-design-ui`** (`DESIGN.md`, locked `design-tokens.json`, generated typed `src/theme/tokens.ts` light/dark tokens, `expo-font`, >= 44pt/48dp tap targets, and starter `src/components/ui/` primitives) *before* building feature screens. Sync via `node <plugin-root>/scripts/sync-design-tokens.mjs --root <dir> --target mobile-app` (pass `--source <path/to/design-tokens.json>` to match web/desktop companions).
3. **Initialize from the official Expo / React Native boilerplate + default UI tokens** (see `ac-plan/references/boilerplates.md`):
   - Scaffold: `npx create-expo-app@latest <app-name> --template tabs` (or `--template blank-typescript` for a single-screen utility), generate `src/theme/tokens.ts` via `sync-design-tokens.mjs`, and optionally initialize React Native Reusables (`npx @react-native-reusables/cli@latest init`) for accessible overlays/tabs/selects.
   - Add official modules with `npx expo install` only as needed (`expo-sqlite` wrapped in root `<SQLiteProvider>` with WAL mode & `PRAGMA user_version` migrations; `expo-secure-store` strictly for tokens/secrets).
   - Keep `src/core/` pure (zero React Native/Expo imports), `src/data/` for SQLite/outbox/API/SecureStore, and `app/` thin Expo Router screens. Verify `npx tsc --noEmit` passes before Milestone 1.
4. Build Milestone 1 working on a simulator or real phone, then add each feature via **`ac-build-feature`** (and optionally `ac-pi-helper` when enabled for repetitive screens, form validation, or unit tests).
5. **Pre-release check:** run **`ac-architecture-check`** (`scripts/check-boundaries.mjs --type mobile-app`), test small + large phone screens, offline/retry flow, keyboard overlap, denied-permission fallback, secure storage check, and store build check.
