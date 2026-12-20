# Mobile App Best Practices — React Native + Expo + Expo Router

Deep engineering checklist distilled from official Expo Skills (`expo/skills`: `expo-project-structure`, `expo-router`, `expo-data-fetching`, `expo-native-ui`, `eas-app-stores`), Expo & React Native docs, Vercel React Native Skills (`vercel-labs/agent-skills`), Apple HIG, and Google Play guidelines.

---

## 1. Local-First Layered Architecture
```text
app/                        # Expo Router routes & layouts ONLY (thin screens, auth/tab groups)
├── _layout.tsx             # Root providers (SafeAreaProvider, SQLiteProvider, Auth)
├── (auth)/                 # Unauthenticated flow (login, onboarding)
└── (tabs)/                 # Main app tabs / protected routes
src/
├── core/                   # Pure TypeScript domain (ZERO React Native / Expo imports!)
│   ├── entities/           # Entity Zod schemas, invariant constructors, state transitions
│   ├── ports/              # Repository & sync interfaces
│   └── use-cases/          # Pure business rules testable with fast Node/Vitest unit tests
├── data/                   # Device & network adapters
│   ├── db.ts               # expo-sqlite init (WAL mode, foreign_keys, PRAGMA user_version migrations)
│   ├── repositories/       # Parameterized SQLite queries (? placeholders only)
│   ├── outbox.ts           # Offline mutation queue with idempotency UUIDs (when syncing to cloud API)
│   ├── api.ts              # Thin HTTP client talking to your Next.js/standard API
│   └── secure-store.ts     # expo-secure-store wrapper strictly for tokens/secrets
└── components/             # Reusable touch-friendly UI components
```

- **Model entities before screens (`ac-model-entities`):** write `DOMAIN_MODEL.md` + `src/core/entities/` + unit tests *before* wiring SQLite tables, API calls, or Expo Router screens.

## 2. Local-First Data (`expo-sqlite`) & Offline Sync
- **Initialize safely once at root:** wrap the app in `<SQLiteProvider databaseName="app.db" onInit={migrateDbIfNeeded}>` so screens never race on DB setup.
- **SQLite pragmas & migrations:** run `PRAGMA journal_mode = 'wal';` and `PRAGMA foreign_keys = ON;`; track schema version with `PRAGMA user_version` and execute schema upgrades inside `BEGIN TRANSACTION ... COMMIT`.
- **Parameterized queries only:** always use `?` placeholders in `runAsync` / `getAllAsync` — never string-interpolate values into SQL.
- **Outbox pattern (for apps syncing to your Next.js API):**
  1. Write mutations to local SQLite first (`is_synced = 0`) + enqueue an `outbox` row with a unique **idempotency UUID** — UI updates instantly even offline.
  2. Background sync replays outbox rows sequentially when online and marks `is_synced = 1` on server acknowledgement.

## 3. Security, Privacy & Permissions
- **Secrets strictly in `expo-secure-store`:** store access/refresh tokens and encryption keys in OS Keychain / Android Keystore (`expo-secure-store`) — **never** in plaintext `AsyncStorage`, SQLite unencrypted tables, or hardcoded source code. Do not put large blobs/caches into `SecureStore` (size & I/O limits).
- **Treat mobile binaries as public:** any `EXPO_PUBLIC_*` variable or bundled constant can be extracted from the IPA/APK — never embed private API keys or admin secrets in the mobile app.
- **Just-in-time permissions:** ask for camera, photos, location, or notifications only at the moment the user taps that feature, with a plain-English explanation and a graceful fallback if denied.

## 4. Mobile Performance & Ergonomics (Vercel RN + Apple HIG)
- **Fast lists (CRITICAL):** virtualize long lists (`FlashList` or tuned `FlatList`), memoize row components, keep callbacks stable (`useCallback`), avoid creating inline style objects inside list item renderers, and move heavy formatting out of row render.
- **GPU-friendly animations:** animate only `transform` and `opacity` (Reanimated `useDerivedValue` / worklets) — avoid animating layout properties (`width`, `height`, `top`) on the JS thread.
- **Touch & layout safety:** minimum **44×44pt** tap targets, wrap screens with `SafeAreaView` / safe-area insets (notches, Dynamic Island, gesture bars), handle software keyboards cleanly (`KeyboardAvoidingView` / `ScrollView` with `keyboardShouldPersistTaps="handled"`), and handle **Loading**, **Empty**, **Offline**, and **Error + Retry** states on every network screen.
- **Store submission readiness (EAS / App Store / Play Store):** app icons & splash screen, semantic version + build numbers, privacy policy URL & accurate store privacy disclosures, account deletion flow (required by Apple if account creation exists), and compatibility checks for older app versions calling your API.
