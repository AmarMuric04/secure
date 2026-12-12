# The `secure` namespace

The hook and export catalogue of `business-logic-secure` (`src/secure.ts`). Read before calling or adding a `secure.*` hook. Moved verbatim from CLAUDE.md.

Hooks are thin `useQuery`/`useMutation` wrappers. Flows that span several calls
(derive keys → log in → unwrap the vault key) live inside the mutation, so a
component only calls `mutate`.

- `secure.app`: `useIsOffline()` (`navigator.onLine` is false, or the last
  session, keys or vault load came from the offline copy), `useOfflineCopy()`
  (the "Keep an offline copy on this device" preference),
  `useSetOfflineCopy()` (boolean; turning it off deletes the copy at once,
  turning it on refetches so the copy is written).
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
  `useDeletePassword()` (`{ id, isPermanent }`), `useDeleteUndecryptable()`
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
