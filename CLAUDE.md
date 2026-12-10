# CLAUDE.md

Guidance for Claude Code when working in this repository. Following this file
is enough to produce code that matches the repo's bar. Write code
indistinguishable from the best code already here.

## Repository Overview

SecureVault: a zero-knowledge password manager. The browser derives keys from
the master password and encrypts every entry before it leaves the device; the
server stores ciphertext, a bcrypt hash of a derived auth hash, the vault key
wrapped by a key only the master password can produce, and a little plain
metadata (category ids, timestamps, entry count and sizes).

Tech: React 19, TypeScript (strict), Vite, TanStack Router (file-based routes),
TanStack Query, Zod, Tailwind v4, shadcn-style Radix components. Backend: Hono
on Vercel Node functions, Mongoose (MongoDB). Package manager: bun (Turborepo
monorepo, layout copied from Ledger; see `MONOREPO.md`). Node per `.nvmrc`.

## Development Commands

```bash
bun run typecheck   # turbo typecheck, every workspace
bun run lint        # turbo lint, every workspace
bun run lint:fix    # turbo lint:fix
bun run format      # prettier --write
bun run sync:check  # syncpack version mismatches
```

- Never run `dev` — assume it's already running on http://localhost:5173
  (from `apps/web`; Vite also serves the API under `/api` in dev).
- After every change: `bun run typecheck` and `bun run lint` must both pass
  with zero problems.
- Env vars live in `apps/web/.env.local` (see `apps/web/.env.example`).

## Architecture

Bun + Turborepo monorepo. App: `apps/web` (Vite SPA, plus the Vercel function
in `apps/web/api`).

Packages:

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
  `generatePassphrase` (EFF large wordlist), `deriveOfflineLockKey`
  (HKDF-SHA-256 from a passkey PRF output), `hashSha256`.
- `formatting-service` — `formatDate`, `formatRelativeTime`.
- `business-logic-secure` — the layer the app consumes: the `secure`
  namespace of hooks (`src/secure.ts`), query options (`src/query/<group>/`),
  the in-memory vault session (`src/vaultSession.ts`), the offline copy
  (`src/offlineStore.ts` for IndexedDB, `src/offlineCopy.ts` for the device
  preference and offline state, `src/query/offline/savedCopy.ts` for the
  loaders), the offline outbox (`src/query/offline/outbox.ts` queues,
  `outboxSync.ts` replays, rules in `src/service/offlineOutbox.ts`), and
  derivations (`src/service/`).
- `apps/web` is an installable PWA (`vite-plugin-pwa`, `generateSW`, prompt
  mode, registered from `AppUpdatePrompt` in `AppLayout`, no inline script).
  The service worker precaches the built app shell and falls back to
  `index.html` for navigations outside `/api`; it never caches `/api`. A new
  version shows a "A new version is ready" toast with Reload, never an
  automatic reload (a reload locks the vault). Icons in `public/` are rendered
  from `favicon.svg` with `rsvg-convert`.

Dependency direction: `apps/web` → `business-logic-secure` →
`secure-service`, `crypto-service`. The app never imports `secure-service`,
`crypto-service` or `secure-api` (ESLint `no-restricted-imports`); it may
import `formatting-service` directly. Packages are TS source (`main`/`exports`
point at `src`), linted and typechecked on their own through turbo.

### The `secure` namespace

Hooks are thin `useQuery`/`useMutation` wrappers. Flows that span several calls
(derive keys → log in → unwrap the vault key) live inside the mutation, so a
component only calls `mutate`.

- `secure.app`: `useIsOffline()` (`navigator.onLine` is false, or the last
  session, keys or vault load came from the offline copy), `useOfflineCopy()`
  (`{ isEnabled, needsRefresh, isInstalledApp }` for the "Keep an offline
  copy on this device" preference), `useSetOfflineCopy()` (boolean; turning
  it off deletes the copy at once; turning it on, or on again to refresh,
  runs the passkey PRF prompt inside `mutate`, so call it from a click, then
  locks the keys and refetches so the copy is written).
  `useOutbox()` (`{ pendingCount, isSyncing }`: queued offline changes for
  the signed-in account, readable while locked), `useOutboxSync({ onSynced,
  onError })` (mounted once in `VaultShell` by `OutboxSync`; replays the
  outbox while unlocked and online and calls `onSynced({ syncedCount,
  notices })`, each notice `{ reason: "changed" | "deleted" |
  "trashSkipped", title, copyTitle }`).
- `secure.auth`: `useSession()` (user or `null`), `useLogin()`
  (`{ email, password }` → `{ status: "authenticated", user }` or
  `{ status: "mfa", mfaToken }`; unlocks the vault on success),
  `useMfaOptions({ mfaToken? })` (`{ methods, passkeyOptions }`, passkey
  first when the account has one), `useVerifyMfa()`
  (`{ method: "totp" | "backup", code, mfaToken? }` or
  `{ method: "passkey", passkeyOptions, mfaToken? }`; the browser's passkey
  prompt opens inside `mutate`, so call it straight from a click),
  `useRegister()` (`{ email, name?, password }` → `{ token, email }`),
  `useConfirmRegistration()` (`{ token, code }`), `useLogout()`.
- `secure.vault`: `useVault({ includeDeleted, includePrivate? })` →
  `{ passwords, categories }`; unless `includePrivate` (Analytics, export,
  the audit) or private categories are open, entries filed in a category
  with `isPrivate` are left out of `passwords`. `usePrivateCategories()`
  (`{ isOpen, closesAt, openDurationMs, open, close }`; open only after
  `usePrivateAccess` in the app confirms identity; they close by themselves
  5 minutes after the last `open`, which viewing a private category repeats
  through `useRestartPrivateTimer`, or when the vault locks). Not extra encryption.
  with every entry decrypted (`id`, `title`, `username`, `password`, `url`,
  `notes`, `customFields`, `categoryId`, `tags`, `favorite`,
  `requiresPasskey` (sealed with the entry), `passwordStrength` 0–4, `isCompromised`, `isReused` (computed across active
  entries), `createdAt`, `updatedAt`, `lastUsedAt`, `passwordChangedAt`,
  `deletedAt`; dates are ISO strings). Disabled while locked.
  `useVaultKeys({ enabled })`, `useVaultLock()` (`{ isUnlocked, lock }`),
  `useUnlockVault()` (password), `useCreateMasterPassword()` (password),
  `useCreatePassword()` / `useUpdatePassword()` (the full entry: `title`,
  `username?`, `password`, `url?`, `notes?`, `customFields?`, `categoryId`
  (string or null), `tags`, `favorite`, `isCompromised`, `requiresPasskey`;
  update also takes
  `id`, `revision`, `lastUsedAt` and `passwordChangedAt` — spread the
  existing entry and override what changed; a stale `revision` fails with
  `REVISION_CONFLICT` and the vault refetches),
  `useDeletePassword()` (`{ id, isPermanent }`; with the offline copy on,
  create, update and a non-permanent delete queue in the outbox instead of
  failing while offline or while the outbox is non-empty, and resolve once
  queued), `useDeleteUndecryptable()`
  (the vault's `undecryptable` list; deletes them permanently),
  `useRestorePassword()` (id),
  `useCreateCategory()` (`{ name, icon, color, isAutoNamed, isPrivate }`),
  `useUpdateCategory()` (the full category: `{ id, revision, name, icon,
  color, isAutoNamed, isPrivate }`),
  `useDeleteCategory()` (`{ id, moveTo? }`), `useMoveEntries()`
  (`[{ id, categoryId, from }]` → `{ previous, deletedIds }`; renames folders
  whose name was never chosen by hand and deletes them once empty),
  `useCreateFolder()` (`{ moves: [{ id, from }], rootIds, replaceId }` →
  `{ name, previous, deletedIds }`; the folder takes `replaceId`'s place),
  `useRenameFolder()` (`{ id, name, isAutoNamed }`), `useArrangeHome()`
  (`{ containerId: "root" | folder id, ids }`), `useFileSuggestions()`
  (`[{ existingId, name, icon, color, entryIds }]` from
  `suggestCategories({ entries, categories })` → `{ filedCount,
  createdCount }`; creates the missing categories, then one bulk move);
  these five update the cache before the server answers and refetch only
  on an error, `useFormatUpgrade()` (called
  once in the unlocked vault layout). Every vault mutation invalidates the
  vault queries.
- `secure.user`: `useUpdateProfile()` (`{ name?, settings? }`),
  `useDeleteAccount()` (master password), `useMfaSetup({ enabled })`,
  `useEnableMfa()` (`{ secret, code, password }` →
  `{ user, backupCodes }`), `useDisableMfa()` (`{ password, code }`),
  `usePasskeys({ enabled })`, `usePreparePasskey()` (master password →
  `{ options }`), `useAddPasskey()` (`{ name, options }` →
  `{ passkey, backupCodes }`; call from a click), `useRemovePasskey()`
  (`{ id, password }`), `useConfirmMasterPassword()` (password; checks it
  with the server and counts as a confirmation). The user carries `mfaEnabled` (any second factor) and
  `hasAuthenticatorApp`.
- Passkey before showing or copying: `secure.vault.usePasskeyGate()` →
  `{ hasPasskey, isGuarded(entry?), needsConfirmation(entry?), confirm() }`.
  An entry is guarded when `settings.requirePasskeyToReveal` is on or the
  entry has `requiresPasskey`; one confirmation lasts
  `settings.passkeyGraceMinutes` (at least 15 seconds) and every lock resets
  it. In the app, call `useIdentityGate()` (`@/components/shared/IdentityGate`)
  and await it from the click before revealing or copying a secret: it runs
  the passkey prompt and falls back to a master password modal. It only stops
  someone at an unlocked screen, not code running in the page.
- Password strength: `secure.vault.usePasswordStrength(password)` →
  `{ strength, isError, retry }`, where `strength` is
  `{ score, label, entropy, crackTime, feedback, isWeak }` (zxcvbn-ts, loaded
  on first use, so `null` until then or for an empty password). New master
  passwords must be 12+ characters, Strong (score 3+) and in no data breach:
  `useRegister`, `useCreateMasterPassword` and `useChangeMasterPassword`
  reject anything else. Forms show
  `readMasterPasswordChecks({ password, confirmation, strength,
  currentPassword? })` in a `FieldChecklist`. The breach check runs
  only on submit, against Have I Been Pwned with k-anonymity (only the first 5
  hex characters of the SHA-1 leave the browser); the submit button says
  "Check & …" and `BreachCheckNote` explains it. zxcvbn rates words missing
  from its lists as random letters, so the breach check is what catches
  leaked passwords like `Kolosseum123`.
- Plain exports: `STRENGTH_LABELS`, `MIN_MASTER_PASSWORD_LENGTH`,
  `areChecksMet(checks)`, `isEmailAddress(value)`,
  `generatePassword(options)`, `generatePassphrase(options)`,
  `toFaviconUrls(url)`, `readErrorCause(error)`, and `type decryptVault` for
  typing props: `Awaited<ReturnType<typeof decryptVault>>["passwords"][number]`.

The user's settings come from `secure.auth.useSession().data.settings`
(`theme`, `autoLockMinutes`, `clearClipboardSeconds`, `showPasswordStrength`,
`defaultView`, `defaultSort`, `showFavicons`, `requirePasskeyToReveal`,
`passkeyGraceMinutes`, `vaultLayout` (`"list"` or `"home"`, the opt-in
home-screen grid), email preferences). Categories carry `isAutoNamed` (sealed):
true while the name came from `suggestFolder`, false once the user names it.
`useVault` also returns `layout` (`{ root?: ids, [folderId]?: ids }`, plain
ids stored on the user and saved by `PUT /api/vault/layout`): the hand-made
tile order of the Home view, applied by `buildHomeGrid`.

Derivations (filtering, sorting, security reports, chart data, stats) go in
`business-logic-secure/src/service/<topic>.ts` as pure functions exported from
`src/service/index.ts`, never in components and never in `apps/web/src/lib`,
which keeps only web concerns (`cn`, `useAutoLock`, clipboard).

### Security model (do not regress)

- The vault key is a non-extractable `CryptoKey` held only in
  `vaultSession.ts` memory. Never write keys, master passwords, derived hashes
  or decrypted entries to `localStorage`, `sessionStorage`, IndexedDB, cookies,
  URLs or logs. A reload locks the vault; `VaultLayout` shows `UnlockScreen`.
  Locking (`useVaultLock().lock`, auto-lock after `autoLockMinutes` idle,
  logout) removes the decrypted queries from the cache.
- The master password never leaves the browser. Re-authentication for
  dangerous actions (delete account, add or remove a passkey, enable or
  disable the authenticator app, key upgrade) sends the derived auth hash,
  which the API checks with bcrypt under a rate limit.
- Two-factor offers passkeys first (recommended, phishing-resistant) and the
  authenticator app as an equal alternative. Backup codes come with the first
  second factor and are cleared when the last one goes. The server stores only
  passkey public keys. Passkeys are bound to the host they were made on (RP ID
  from the request URL).
- Sessions are opaque random tokens in an `HttpOnly; Secure; SameSite=Strict`
  `__Host-session` cookie, stored hashed server-side and revocable. Every
  non-GET API request must carry `x-secure-client: web` and must not be
  cross-site (enforced in `app.ts`); `requestApi` adds the header.
- Every entry and category write on the server bumps its `revision`; edits
  send the revision they started from. `requestApi` sends
  `x-secure-client-version`; vault routes refuse clients older than the
  account's `minClientVersion` with `CLIENT_OUTDATED`.
- Vault format v2 (`encryptionVersion` 2): an entry's payload holds its
  secrets plus `tags`, `favorite`, `isCompromised`, `lastUsedAt` and
  `passwordChangedAt`; a category's holds `name`, `icon` and `color`. Each is
  sealed with AES-GCM additional data `sealed:entry:v2:<id>` or
  `sealed:category:v2:<id>`, so the server can't move ciphertext between
  records. Ids are made in the browser (`createRecordId`). Only `categoryId`,
  `order`, `deletedAt`, timestamps and sizes stay readable to the server.
- Unlocking claims the format (`POST /api/vault/format/claim` raises
  `minClientVersion` to 2, blocking old tabs), then `useFormatUpgrade`
  re-seals any v1 entries (trashed too) and categories through
  `POST /api/vault/format/migrate`, a per-record compare-and-swap on
  `revision`. The server only creates v1 default categories, which the first
  unlock re-seals. v1 entries the key can't open stay v1 until recovered
  or deleted (`useDeleteUndecryptable`). Write routes accept only v2 bodies
  and only once the account is claimed; new accounts start claimed.
  `bun run check-format` in `secure-api` counts what is still on the old
  format. Mark-used and breach flags re-seal the payload
  (`PATCH /api/vault/passwords/payload`) and are dropped if the entry changed
  meanwhile.
- Changing the master password makes a new vault key (`rotateVaultKey`):
  the account's `keyEpoch` goes up by one, and every older key is kept in
  `previousKeys`, sealed under the new key (AES-GCM, additional data
  `sealed:previous-key:v1:<epoch>`). `PATCH /api/vault/keys` swaps all of it
  in one compare-and-swap, raises `minClientVersion` to 3 and signs out other
  sessions. The vault session is a keyring (`vaultKey`, `keyEpoch`,
  `previousKeys`); records open with the key of their own `keyEpoch` and are
  always sealed under the current one. `useFormatUpgrade` re-seals records on
  an older epoch through `/format/migrate`, then retires the old keys
  (`POST /api/vault/keys/retire`, refused while any sealed record is still on
  an older epoch). Writes on an epoch the account no longer holds get
  `KEY_CHANGED`, which locks the tab.
- Every query filters by the session's `userId`. Category ids in entry writes
  and `moveTo` are checked for ownership.
- Rate limits are keyed by account (email or user id) as well as by IP
  (`x-real-ip`, which Vercel sets), so rotating IPs does not bypass them.
- Legacy accounts (`keyVersion` 1) encrypted entries directly with the
  PBKDF2-derived key. On first unlock the client wraps that key as the vault
  key and uploads it (`PUT /api/vault/keys`, requires the auth hash), after
  which the account is `keyVersion` 2. Keep `deriveMasterKeys`
  byte-compatible with this scheme.
- What a malicious server can still do, and the landing page says so
  (`LimitsSection`): see category ids, timestamps, entry count and ciphertext
  sizes; hide or trash entries; move them between categories; roll one back
  to an older copy of itself. Keep public copy in line with this list.
- Offline copy: off by default on every device; the per-device preference
  (localStorage `secure:offline-copy`) can only be turned on online, from a
  click, by an account with a passkey ("Add a passkey in Security first."
  otherwise; the installed app shows a one-line nudge). It is protected by
  the passkey's WebAuthn PRF output and the master password together:
  - Enrolment runs `navigator.credentials.get` limited to the account's
    passkeys, with a local random challenge (the assertion never goes to the
    server) and `extensions.prf.eval.first` set to 32 random bytes (the PRF
    salt). No PRF result refuses with "This passkey can't protect an offline
    copy…" and leaves the preference off. HKDF-SHA-256 (info
    `sealed:offline-keys:v1`) turns the PRF output into a non-extractable
    AES-GCM key held only for that call, which seals the
    `GET /api/vault/keys` response with additional data
    `sealed:offline-keys:v1:<userId>`. IndexedDB (`sealed-offline`, key
    `vaultKeys`) stores only `{ userId, credentialId, prfSalt, iv,
    ciphertext, digest }`, where `digest` is the SHA-256 of the keys JSON.
    Never the PRF output or the derived key.
  - The raw `GET /api/auth/session` and both `GET /api/vault` variants are
    saved as before (`{ userId, response }`): ciphertext and plain metadata
    only, never decrypted entries, keys, master passwords or derived hashes.
  - Online, the keys query never prompts: it compares the server's keys with
    `digest` and, when they differ (master password changed, keys rotated),
    deletes the locked record. The preference stays on and Data settings
    shows "Offline unlock needs a refresh" with a Refresh button that reruns
    the passkey step. Session and vault records keep saving without prompts.
  - The session, vault and keys queries (`networkMode: "always"`) try the
    network first and read the saved copy only on an `OFFLINE` error; 401,
    403 and 5xx propagate as before. Offline, the keys query returns the
    locked record (`isSavedCopy: true`, `lockedKeys`), or fails with "Offline
    unlock needs a refresh…" when there is none. Unlocking (and the backup
    export's password check) then runs the PRF prompt for the stored
    `credentialId` and `prfSalt` first ("Confirm with your passkey to unlock
    offline." if it fails), opens the keys, then the master password works
    as online. A wrong master password shows the normal error. Offline
    unlock skips the format claim; `useFormatUpgrade`, the passkey list and
    mark-used don't start, the breach check refuses, and `VaultShell` shows
    `OfflineBanner`. Legacy (`keyVersion` 1) accounts can't unlock offline.
  - A keys record without the locked shape (plaintext from before the
    passkey lock, or another account's) is deleted unread; a device that
    had the old installed-app default keeps the preference on, needing a
    refresh.
  - The copy is deleted on sign-out (every tab), when the session check
    answers 401, on account deletion, when another account signs in, and
    when the preference is turned off. Locking keeps it.
  - Offline edits (only with the copy on): adding an entry, editing one
    (favourites included), moving one to Trash, and settings changes
    (`useUpdateProfile` with `settings` only; a name change stays online).
    Everything else stays online-only with the `OFFLINE` error; a permanent
    delete is never queued. The `outbox` object store (database version 2)
    holds one record per user, `{ userId, operations, settings? }`.
    `settings` is the merged partial of queued settings changes (later
    values win), shown over the session's settings until synced, sent as
    one `PUT /api/user/profile` after the entry operations, and counted as
    one change. Each operation `{ id, userId, kind:
    "create" | "update" | "trash", entryId, baseRevision, payload,
    createdAt }`, where `payload` is the sealed body exactly as the API
    receives it (`encryptionVersion`, `keyEpoch`, `encryptedData`, `iv`,
    `categoryId`) or `null` for trash. An update also carries
    `conflictCopyId` (made at queue time, the earliest kept through
    coalescing): the id of its "(edited offline)" copy, so a repeated sync
    hits `ID_TAKEN` instead of making a second copy. Sealed at queue time with the
    in-memory vault key; never plaintext. Coalescing: an edit of a queued
    create folds into it, repeated edits keep the earliest `baseRevision`
    and the latest payload, a trash of a queued create drops both.
  - The vault query replays the outbox's payloads over whichever response
    it loaded (network or saved copy) before decrypting, so queued changes
    show at once and survive a reload. The saved copy itself stays the raw
    server response.
  - Sync runs while unlocked and online: on unlock, on app start, when the
    saved copy stops being used (a request reached the server), and when the
    outbox changes. A `navigator.locks` lock (`secure:outbox-sync`) keeps
    one run at a time across tabs; each step holds `secure:outbox-write`
    (which queueing also takes), sends the oldest operation with its
    revision check, and removes it only after the server accepted or
    resolved it. A stale edit (`REVISION_CONFLICT`) or an edit of an entry
    deleted on the server (404) keeps the server untouched and creates a new
    entry from the offline version titled "<title> (edited offline)"; a
    trash sends `DELETE …?expectedRevision=` and is skipped on 409. The
    vault refetches after a run, `OfflineBanner` shows "N changes waiting
    to sync" / "Syncing N changes…", and `OutboxSync` toasts the result.
  - The outbox is wiped with the rest of the copy; signing out and turning
    the preference off ask first ("N changes haven't synced and will be
    lost") through `UnsyncedChangesDialog`. A 401 or account deletion wipes
    without asking.
- Render user content as text only. No `dangerouslySetInnerHTML`.
- The CSP in `apps/web/vercel.json` allows scripts from `'self'` only; no
  inline scripts (theme bootstrapping lives in `public/theme-init.js`).

### Web app layout

- `src/routes/` — TanStack file routes. A route file only wires a page
  component (plus `validateSearch`); no markup or logic. `routeTree.gen.ts` is
  generated — never edit it. `_auth` is the pathless auth layout (login,
  register); `vault/route.tsx` is the signed-in layout (session check →
  unlock gate → sidebar).
- `src/components/pages/<Name>Page/` — one folder per page; child components
  in sub-folders of the page. Pages read route data only via
  `Route.useSearch()` / `Route.useParams()` imported from the route file
  (ESLint `nima/restrict-imports`).
- `src/components/layout/` — `AppLayout` (theme + toasts), `AuthLayout`,
  `VaultLayout` (`AppSidebar`, `NavUser`, `UnlockScreen`).
- `src/components/shared/` — components used by more than one page
  (`FormError`, `CodeInput`, `GoogleButton`, `AuthDivider`, …).
- `src/components/ui/` — the shadcn-style kit (Button with `isLoading`,
  `Input`/`PasswordInput` with `label`, Card family, `Modal`,
  `ConfirmDialog`, `EmptyState`, `Spinner` (buttons and inline actions only), `Select`, `DropdownMenu`, `ContextMenu`,
  `Checkbox`, `Tooltip`, `Sheet`, `Sidebar`, `DashboardPageHeader`,
  `DashboardContent`, `useToast` with `addToast({ type, title, message })`).
  Import from `@/components/ui`. Not linted; keep edits minimal.
- Loading states:
  - Gate page content on `isPending` and render a skeleton built from the
    kit's `Skeleton`, wrapped in `PendingState` (`@/components/shared/PendingState`,
    `label` required). Never a bare centered spinner, pulsing block or
    "Loading…" text for page content.
  - A skeleton mirrors the real layout: same containers, paddings, gaps and
    each element's exact height, width and radius, so nothing moves when data
    lands. Put the skeleton where the content goes, not a stand-in page.
  - `PendingState` stays invisible for 180ms then fades in, so a fast answer
    shows nothing and then the content. Never add a timer for this.
  - The content that replaces a skeleton gets `animate-reveal` on its root
    (soft rise; a plain fade under reduced motion). Transform and opacity
    only: never animate height or layout.
  - `PendingState` is a `role="status"` region whose sr-only label labels
    the region for assistive technology; it mounts together with its text,
    so it is not reliably announced. Never put `aria-busy` on it. The
    `Skeleton` blocks are `aria-hidden`.
  - Reduced motion: the skeleton sheen and spinner rotation stop, reveal is a
    plain fade. Every new loading animation honours
    `prefers-reduced-motion`.
  - `Spinner` is only for buttons and inline actions (an input's submit, a
    row action), never page content. Buttons show it through
    `isLoading`, which keeps the button's width; never prepend a spinner to
    a label.
  - Signed-out visitors never see a session-check loader: while
    `useSession` is pending, render the signed-out UI (or nothing in that
    slot, at its final size). The one exception is `readSessionHint()`, a
    boolean the session query keeps in `localStorage`: while pending,
    `AuthLayout` sends a browser that was last signed in straight to
    `/vault`, whose unlock screen is the waiting state.
  - `isError` renders the error with a retry (`QueryErrorState`).

### Forms

Every form behaves the same:

- Simple checks (required fields, email shape, length, strength, match) run
  as you type. Show them as a `FieldChecklist` (neutral, then ticked; never
  red while typing) or, where a list doesn't fit, as the `hint` of
  `FormError`. The submit button stays disabled until they pass, and
  `handleSubmit` returns early when they don't (Enter and ⌘S still submit).
- Server errors (wrong password, breached, wrong code) render in
  `FormError` placed directly above the submit row. `FormError` always
  reserves two lines, so nothing shifts when an error appears. No toasts for
  form errors.
- Never clear an input after a failed submit. Editing any field clears the
  error (`mutation.reset()`). A wrong unlock password is selected
  (`isSelectedOnInvalid`) so retyping replaces it.

## Components

- `React.FC` with inline prop types. Never a separate `type XyzProps` alias.

```tsx
const MyComponent: React.FC<{ title: string; className?: string }> = ({
	title,
	className,
}) => {
	return <p className={cn("text-lg", className)}>{title}</p>;
};

export { MyComponent };
```

- `const` arrow functions, never `function` declarations.
- Named exports only, collected in one `export { … }` at the bottom of the
  file. No `export default`. The one exception is `export const Route` in
  `src/routes/*`, which the TanStack router plugin requires.
- Every component lives in its own folder with an `index.ts` that re-exports
  it (`Foo/Foo.tsx` + `Foo/index.ts`).
- Functions with more than one parameter take a single object
  (`nima/params-naming-convention`). Framework callbacks that can't (Hono
  `(context, next)`) prefix every parameter with `$`.
- Event handlers are prefixed `handle` (`handleClick`, `handleSubmit`).
- Early returns over nested conditionals. One responsibility per component.
- No abbreviated identifiers — spell the full word: `event` not `e`,
  `previous` not `prev`, `index` not `i`. `id` is a word.
- Reuse components from `@/components/shared` and `@/components/ui`. Never
  hand-roll an equivalent. If one lacks a style you need, extend it with a
  prop.
- NEVER write a comment. No `//`, no `/* */`, no JSDoc, no TODO, no
  `eslint-disable`. Code documents itself.
- No dead, commented-out, or speculative code.

## Code Layout

- File order: imports → module constants → private child components and
  helpers → the exported component → one `export { … }` statement.
- Imports in three groups separated by one blank line: external packages,
  then `@/` aliases, then relative imports. Type-only imports use
  `import type` / inline `type` (`verbatimModuleSyntax`).
- Component body order, one blank line between groups: router/context hooks
  and `secure.*` hooks → local state → derived values → effects → handlers →
  early returns → JSX.
- JSX: one blank line between sibling sections. No ternary nested more than
  one level. An inline JSX arrow does exactly one call; anything more becomes
  a `handle…` function.
- A component over ~150 lines, or with 3+ levels of JSX conditionals, is
  split.

## TypeScript

- Strict mode with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`. No
  `any` — use `unknown` and narrow.
- Never create a named type/interface alias unless the compiler literally
  cannot infer without it. Inline type expressions at the call site; derive
  shapes with `typeof`, `ReturnType`, `Awaited`, `Parameters`.
- Never annotate function/component return types.
