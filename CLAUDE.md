# CLAUDE.md

Tessera: a zero-knowledge password manager. The browser derives keys from the
master password and encrypts every entry before it leaves the device; the
server stores ciphertext, a bcrypt hash of a derived auth hash, the vault key
wrapped by a key only the master password can produce, and a little plain
metadata (category ids, timestamps, entry count and sizes). Code still says
`secure`, `sealed` (crypto labels, offline store) and `securevault` (backup
files); those are stored formats, not the product name.

@~/.claude/stacks/react-ts.md

## Stack

React 19, TypeScript (strict), Vite, TanStack Router (file-based routes),
TanStack Query, Zod, Tailwind v4, shadcn-style Radix components, motion,
next-themes, vite-plugin-pwa. Backend: Hono on Vercel Node functions, Mongoose
(MongoDB). Package manager: bun (Turborepo monorepo; see `MONOREPO.md`). Node
per `.nvmrc`.

## Commands

```bash
bun run typecheck   # turbo typecheck, every workspace
bun run lint        # turbo lint, every workspace
bun run lint:fix    # turbo lint:fix
bun run test        # turbo test: business-logic-secure and secure-api
bun run format      # prettier --write
bun run sync:check  # syncpack version mismatches
bun run dev         # (owner runs it) http://localhost:5173 from apps/web
```

- In dev, Vite also serves the API under `/api`.
- After every change `bun run typecheck` and `bun run lint` must both pass
  with zero problems (warnings count).
- `bun run check-format` in `packages/secure-api` counts records still on the
  old vault format.
- Env vars live in `apps/web/.env.local` (see `apps/web/.env.example`).

## Layout

- `apps/web`: Vite SPA and PWA; its Vercel function (`api/`) imports only the
  bundled `api/_lib/server.js` (Vercel functions can't load workspace packages).
- `packages/`: `secure-api` (Hono backend, base path `/api`), `secure-service`
  (every browser → API call), `crypto-service` (browser crypto),
  `formatting-service` (dates), `business-logic-secure` (the `secure` hooks,
  vault session, offline copy, derivations).

Dependency direction: `apps/web` → `business-logic-secure` →
`secure-service`, `crypto-service`. The app never imports `secure-service`,
`crypto-service` or `secure-api` (ESLint `no-restricted-imports`); it may
import `formatting-service` directly. Packages are TS source (`main`/`exports`
point at `src`), linted and typechecked on their own through turbo.

- `secure.*` hooks are thin `useQuery`/`useMutation` wrappers. Flows that span
  several calls (derive keys → log in → unwrap the vault key) live inside the
  mutation, so a component only calls `mutate`.
- Derivations (filtering, sorting, security reports, chart data, stats) go in
  `business-logic-secure/src/service/<topic>.ts` as pure functions exported
  from `src/service/index.ts`, never in components or `apps/web/src/lib`.
- `apps/web/src/lib` keeps only web concerns (`cn`, `useAutoLock`, clipboard).
- The PWA never caches `/api`. A new version shows a "A new version is ready"
  toast with Reload, never an automatic reload (a reload locks the vault).
- Before revealing or copying a secret, await `useIdentityGate()`
  (`@/components/shared/IdentityGate`) from the click.

## Docs map

Read the doc before touching its area (pointers, not imports):

- Calling or adding a `secure.*` hook: `docs/secure-namespace.md`.
- Adding a package, API call or crypto function, or the PWA:
  `docs/packages.md`.
- Building or changing a form: `docs/forms.md`.
- Any loading, pending or error state: `docs/loading-states.md`.
- Workspace layout and local setup: `MONOREPO.md`.

## Security model (do not regress)

- The vault key is a non-extractable `CryptoKey` held only in
  `vaultSession.ts` memory. Never write keys, master passwords, derived hashes
  or decrypted entries to `localStorage`, `sessionStorage`, IndexedDB, cookies,
  URLs or logs.
- A reload locks the vault; `VaultLayout` shows `UnlockScreen`. Locking
  (`useVaultLock().lock`, auto-lock after `autoLockMinutes` idle, logout)
  removes the decrypted queries from the cache.
- The master password never leaves the browser. Re-authentication for
  dangerous actions (delete account, add or remove a passkey, enable or
  disable the authenticator app, key upgrade) sends the derived auth hash,
  which the API checks with bcrypt under a rate limit.
- Two-factor offers passkeys first (recommended, phishing-resistant) and the
  authenticator app as an equal alternative. Backup codes come with the first
  second factor and are cleared when the last one goes.
- The server stores only passkey public keys. Passkeys are bound to the host
  they were made on (RP ID from the request URL).
- Sessions are opaque random tokens in an `HttpOnly; Secure; SameSite=Strict`
  `__Host-session` cookie, stored hashed server-side and revocable.
- Every non-GET API request must carry `x-secure-client: web` and must not be
  cross-site (enforced in `app.ts`); `requestApi` adds the header.
- Every entry and category write on the server bumps its `revision`; edits
  send the revision they started from. `requestApi` sends
  `x-secure-client-version`; vault routes refuse clients older than the
  account's `minClientVersion` with `CLIENT_OUTDATED`.
- Vault format v2 (`encryptionVersion` 2): an entry's payload holds its
  secrets plus `tags`, `favorite`, `isCompromised`, `lastUsedAt` and
  `passwordChangedAt`; a category's holds `name`, `icon` and `color`.
- v2 payloads are sealed with AES-GCM additional data `sealed:entry:v2:<id>`
  or `sealed:category:v2:<id>`, so the server can't move ciphertext between
  records. Ids are made in the browser (`createRecordId`). Only `categoryId`,
  `order`, `deletedAt`, timestamps and sizes stay readable to the server.
- Unlocking claims the format (`POST /api/vault/format/claim` raises
  `minClientVersion` to 2, blocking old tabs), then `useFormatUpgrade`
  re-seals v1 entries (trashed too) and categories through
  `POST /api/vault/format/migrate`, a per-record compare-and-swap on
  `revision`.
- The server only creates v1 default categories, which the first unlock
  re-seals. v1 entries the key can't open stay v1 until recovered or deleted
  (`useDeleteUndecryptable`).
- Write routes accept only v2 bodies and only once the account is claimed;
  new accounts start claimed. Mark-used and breach flags re-seal the payload
  (`PATCH /api/vault/passwords/payload`) and are dropped if the entry changed.
- Changing the master password makes a new vault key (`rotateVaultKey`): the
  account's `keyEpoch` goes up by one, and every older key is kept in
  `previousKeys`, sealed under the new key (additional data
  `sealed:previous-key:v1:<epoch>`).
- `PATCH /api/vault/keys` swaps all of it in one compare-and-swap, raises
  `minClientVersion` to 3 and signs out other sessions.
- The vault session is a keyring (`vaultKey`, `keyEpoch`, `previousKeys`);
  records open with the key of their own `keyEpoch` and are always sealed
  under the current one.
- `useFormatUpgrade` re-seals records on an older epoch through
  `/format/migrate`, then retires old keys (`POST /api/vault/keys/retire`,
  refused while any record is still on an older epoch). Writes on an epoch
  the account no longer holds get `KEY_CHANGED`, which locks the tab.
- Every query filters by the session's `userId`. Category ids in entry writes
  and `moveTo` are checked for ownership.
- Rate limits are keyed by account (email or user id) as well as by IP
  (`x-real-ip`, which Vercel sets), so rotating IPs does not bypass them.
- Legacy accounts (`keyVersion` 1) encrypted entries directly with the
  PBKDF2-derived key. On first unlock the client wraps that key as the vault
  key and uploads it (`PUT /api/vault/keys`, requires the auth hash), making
  the account `keyVersion` 2. Keep `deriveMasterKeys` byte-compatible.
- What a malicious server can still do, and the landing page says so
  (`LimitsSection`): see category ids, timestamps, entry count and ciphertext
  sizes; hide or trash entries; move them between categories; roll one back
  to an older copy of itself. Keep public copy in line with this list.
- Offline copy: with the per-device preference on (localStorage
  `secure:offline-copy`; default on when installed, off in a browser tab),
  the raw `GET /api/auth/session`, `GET /api/vault/keys` and both
  `GET /api/vault` variants are saved to IndexedDB (`sealed-offline`), tagged
  with the user id.
- The offline copy holds only those server responses (ciphertext, wrapped
  vault key, salts, plain metadata); never decrypted entries, keys, master
  passwords or derived hashes.
- The session, vault and keys queries (`networkMode: "always"`) try the
  network first and read the saved copy only on an `OFFLINE` error; 401, 403
  and 5xx propagate as before.
- The copy is deleted on sign-out (every tab), on a 401 session check, on
  account deletion, when another account signs in, and when the preference is
  turned off. Locking keeps it.
- Offline, unlock opens the saved wrapped key (a stale copy fails as a wrong
  password) and skips the format claim; `useFormatUpgrade`, the passkey list
  and mark-used don't start, the breach check refuses, and `VaultShell` shows
  `OfflineBanner`. Legacy (`keyVersion` 1) accounts can't unlock offline.
- The offline copy lets someone holding the device guess master passwords
  without the server's rate limit; the Data settings toggle says so.
- Render user content as text only. No `dangerouslySetInnerHTML`.
- The CSP in `apps/web/vercel.json` allows scripts from `'self'` only; no
  inline scripts.

## Web app

- `src/routes/`: `_auth` is the pathless auth layout (login, register);
  `vault/route.tsx` is the signed-in layout (session check → unlock gate →
  sidebar). Pages read route data only via `Route.useSearch()` /
  `Route.useParams()` (ESLint `nima/restrict-imports`).
- `src/components/layout/`: `AppLayout` (theme, toasts, `AppUpdatePrompt`),
  `AuthLayout`, `SettingsLayout`, `VaultLayout` (`AppSidebar`, `NavUser`,
  `UnlockScreen`, `VaultShell`, `OfflineBanner`).
- `src/components/shared/`: components used by more than one page
  (`FormError`, `CodeInput`, `GoogleButton`, `AuthDivider`, …).
- Components the extension also uses live in `packages/components-secure`;
  their `src/components/shared/<Name>/index.ts` only re-exports them.
- Unlike the stack file's shadcn/ui rules, the kit (`packages/ui`, re-exported
  by `src/components/ui`) is custom, not CLI output. Import from `@/components/ui`. Not linted;
  keep edits minimal. If a component lacks a style you need, extend it with a
  prop.
- Kit pieces with their own API: Button with `isLoading`,
  `Input`/`PasswordInput` with `label`, `Modal`, `ConfirmDialog`,
  `EmptyState`, `Spinner` (buttons and inline actions only), `useToast` with
  `addToast({ type, title, message })`. The rest wrap Radix as shadcn does.
- Unlike the stack file's "theme set before first paint" (usually an inline
  script): the CSP forbids inline scripts, so theme bootstrapping lives in
  `apps/web/public/theme-init.js`.

## Code

- File order: imports → module constants → private child components and
  helpers → the exported component.
