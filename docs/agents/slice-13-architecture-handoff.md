# Handoff — Slice 13 Architecture

## Gate

Slice Architecture (workflow step 4). Branch `slice-13` was cut from `master`
at the start of this gate. No application code changed.

## Inputs read

- `docs/architecture/north-star.md`
- `docs/architecture/slices/slice-12-architecture.md` (latest slice architecture)
- `docs/architecture/slices/slice-06-architecture.md` (accounts, balances,
  deferred per-account movement list)
- `docs/product/slices/slice-13-scope.md`
- `docs/product/slices/slice-06-scope.md`, `slice-12-scope.md`
- `docs/product/vision.md`
- `docs/agents/slice-13-scope-handoff.md`
- `docs/agents/slice-12-closeout-handoff.md`
- `docs/standards.md` (project conventions)
- Current `src/app/router.ts`, `navigation.ts`, `App.tsx`, `AppShell.tsx`,
  `AccountsScreen.tsx`, `EntryEditorScreen.tsx` (`AccountEntriesScreen` does not
  exist yet),
  `entryEditor.tsx`, `labels.ts`, styles, and relevant tests
- `src/data/ledger.ts`, `ledgerAccounts.ts`, `ledgerEntries.ts`,
  `ledgerReports.ts`, `ledgerShared.ts`, `src/domain/types.ts`, `db.ts`,
  `backup.ts` (version constants only)

## Architecture decisions

- **One new route:** `{ name: 'account'; accountId }` at
  `#/accounts/<encoded id>`; `#/accounts` stays the Accounts list. Invalid
  account paths fall back to `#/accounts`. Existing route variants and hashes
  are unchanged.
- **Account route metadata:** main section `accounts` (Accounts tab current),
  not a form route (bar and More visible), Back fallback `{ name: 'accounts' }`.
  Scroll memory gets a separate key per account. The zero-account gate still
  redirects to Accounts.
- **One read model:** `accountEntries(accountId): Promise<AccountEntries |
  null>` on `Ledger`, read-only transaction over accounts, entries, and
  categories. Returns name, type, ledger-signed balance, and rows with kind,
  date, positive amount, `out`/`in` direction, resolved category name or
  counterparty account. Opening entries are excluded from rows but included in
  the balance. Rows are all time, date desc then id desc.
- **One balance rule:** extract pure `accountEffects(entry)` in
  `ledgerShared.ts`; `listAccountBalances()` is refactored onto it and
  `accountEntries()` uses it, so the two balances cannot drift.
- **No storage or backup change:** no new index/table/cache; `SCHEMA_VERSION`
  stays `1`; `BACKUP_SCHEMA_VERSION` stays `3`; no settings write.
- **Accounts entry point:** the account's name/type/balance become one button
  (`View entries for <name>, <type>, <balance>`) that opens the account route;
  Rename and starting-point buttons stay siblings, not nested. No other
  Accounts behavior or copy changes.
- **Account view:** new `AccountEntriesScreen` with loading, not-found, empty,
  and list states. Header shows name, type, and balance using the shared
  `accountBalanceText` helper moved out of `AccountsScreen`. Rows show kind,
  category or `to/from <other account>`, amount direction
  (`out`/`in` for checking/savings, `more owed`/`less owed` for credit), and
  date. Accessible name is `<kind>: <label>, <amount direction>, <date>`.
  Direction is never colour alone.
- **Correction return:** add `returnFromEntryForm(fallbackTarget)` in
  `app/navigation.ts`; it goes history Back when the entry's origin is an
  account route and depth > 0, otherwise delegates to existing
  `returnFromForm`. `EntryEditorScreen` uses it for save/remove of all three
  editable kinds; cancel, top Back, and not-found keep `goBack`; add forms are
  unaffected.
- **No ADR, no `CONTEXT.md` change:** all decisions are reversible UI, route,
  or derived-read behavior; no new domain term; entries remain "entries" in
  docs, not "transactions".

Full architecture:
`docs/architecture/slices/slice-13-architecture.md`.

## Documents updated

- `docs/architecture/slices/slice-13-architecture.md` — new architecture doc.
- `docs/agents/slice-13-architecture-handoff.md` — this handoff.

No `AGENTS.md` update is needed; no new doc folder was added. No `CONTEXT.md`
change; no new domain term. `docs/product/backlog.md` already carries slice 13
as in progress from the scope gate.

## Checks

Docs-only gate. No app tests, typecheck, or build were run. The architecture
doc was checked for scope coverage, consistency with the existing router,
navigation, screen, ledger, and test seams, and `git diff --check` was run
before commit.

## Open questions for Program Design

No expensive decision is left open. The next gate should turn these into
concrete types, copy, markup, call stacks, and test changes:

- Exact `parseHash` helper for `/accounts/<id>` and its fallback cases;
  exact `routeMeta` and `homeTabRoute` test-table updates.
- Exact `accountEntries` transaction code: effect filtering, row direction,
  `bulkGet` maps, sort, null handling, and the `listAccountBalances` refactor
  onto `accountEffects`.
- Exact `returnFromEntryForm` implementation and `EntryEditorScreen` call
  sites, including the expense-removal empty-category fallback and the
  history-state assertions for account versus other origins.
- Exact markup, class names, and CSS for the Accounts open button and the
  account entry list, including 320px wrap and 44px targets.
- Exact copy helpers and examples for out/in, more/less owed, transfer
  to/from labels, empty and not-found states, and accessible names.
- Exact `App` route switch and zero-account gate behavior for `account`, plus
  which existing navigation/App/router/Accounts/EntryEditor tests need updates
  for the new route and open button.

## Next gate

Slice 13 Program Design. Prompt:

```text
Turn slice 13's architecture into a formal program design spec.

Read: docs/architecture/slices/slice-13-architecture.md,
docs/product/slices/slice-13-scope.md, and
docs/agents/slice-13-architecture-handoff.md.

Using to-spec, resolve every open question into concrete types, copy, markup,
and call stacks — nothing should be left ambiguous enough that two engineers
could implement it differently. If a UI or state model choice needs a quick
sanity check before it is locked into the spec, use prototype first and tell
me what you tried.

Write the result to docs/program-design/slices/slice-13-spec.md.
```
