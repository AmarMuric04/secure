# Packages

What each workspace package holds. Read before adding a package, an API call, a crypto function or touching the PWA setup. Moved verbatim from CLAUDE.md.

- `secure-api` — the backend. A Hono app (`src/app.ts`, base path `/api`) with
  `routes/auth`, `routes/vault`, `routes/user`, Mongoose models in `src/db`,
  and the security primitives in `src/security` (bcrypt, tokens, TOTP, rate
  limits) and `src/http` (sessions, request parsing, errors, audit log).
  `apps/web`'s `build:api` bundles it into `api/_lib/server.js` (gitignored);
  `api/index.ts` re-exports its `handle` as the HTTP methods. Vercel functions
  can't load workspace packages, so the function only imports the bundle.
- `secure-service` — every browser → API call, one folder per call
  (`src/service/<group>/<callName>/`: `index.ts`, `queryFunction.ts`,
  `schema.ts`). `src/client.ts` holds `requestApi` (sends the
  `x-secure-client: web` header the API requires on writes, parses errors into
  `Error` with `cause: { status, code }`) and `readErrorCause`. A fetch that
  never reaches the server becomes `cause: { status: 0, code: "OFFLINE" }`
  (`isOfflineError`); non-GET requests are refused with that error while
  `navigator.onLine` is false (`assertOnline`).
- `crypto-service` — browser crypto, one folder per function:
  `deriveMasterKeys`, `createVaultKey`, `unlockVaultKey`, `sealLegacyVaultKey`,
  `encryptEntry`, `decryptEntry`, `createSalt`, `generatePassword`,
  `generatePassphrase` (EFF large wordlist).
- `formatting-service` — `formatDate`, `formatRelativeTime`.
- `business-logic-secure` — the layer the app consumes: the `secure`
  namespace of hooks (`src/secure.ts`), query options (`src/query/<group>/`),
  the in-memory vault session (`src/vaultSession.ts`), the offline copy
  (`src/offlineStore.ts` for IndexedDB, `src/offlineCopy.ts` for the device
  preference and offline state, `src/query/offline/savedCopy.ts` for the
  loaders), and derivations (`src/service/`).
- `apps/web` is an installable PWA (`vite-plugin-pwa`, `generateSW`, prompt
  mode, registered from `AppUpdatePrompt` in `AppLayout`, no inline script).
  The service worker precaches the built app shell and falls back to
  `index.html` for navigations outside `/api`; it never caches `/api`. A new
  version shows a "A new version is ready" toast with Reload, never an
  automatic reload (a reload locks the vault). Icons in `public/` are rendered
  from `favicon.svg` with `rsvg-convert`.
