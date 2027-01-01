# Handoff — Slice 13 Program Design

## Gate

Slice Program Design (workflow step 5). Branch `slice-13` continues from the
architecture gate. No application code changed.

## Inputs read

- `docs/architecture/slices/slice-13-architecture.md`
- `docs/product/slices/slice-13-scope.md`
- `docs/agents/slice-13-architecture-handoff.md`
- `docs/architecture/north-star.md`
- `docs/program-design/slices/slice-12-spec.md` (format reference)
- `docs/standards.md` (project conventions)
- Current `src/app/router.ts`, `navigation.ts`, `App.tsx`, `AppShell.tsx`,
  `AccountsScreen.tsx`, `EntryEditorScreen.tsx`, `entryEditor.tsx`,
  `labels.ts`, styles, `src/test/appShell.ts`, and relevant tests
- `src/data/ledger.ts`, `ledgerAccounts.ts`, `ledgerEntries.ts`,
  `ledgerReports.ts`, `ledgerShared.ts`, `src/domain/types.ts`, `db.ts`,
  `backup.ts` (version constants only)

## Program design decisions

- **Route:** `{ name: 'account'; accountId }` at `#/accounts/<encoded id>`;
  `parseAccountId` rejects empty, multi-segment, and bad-encoding paths,
  falling back to `{ name: 'accounts' }`; query ignored. `routeToHash` encodes
  the id. Existing route shapes unchanged.
- **Navigation:** `account` metadata is section `accounts`, not form, Back
  `{ name: 'accounts' }`; `homeTabRoute` falls through to remembered/current
  Home; Accounts tab from the account view navigates to `#/accounts`.
  `returnFromEntryForm` backs only when depth > 0 and `from` parses to
  `account`; otherwise delegates to `returnFromForm`.
- **Read model:** `accountEffects(entry)` in `ledgerShared`; `listAccountBalances`
  refactored onto it; `accountEntries(accountId)` read transaction over
  accounts/entries/categories returns `null` for missing account or
  `{ accountId, accountName, accountType, balanceMinor, rows }`. Rows exclude
  openings, include expense/income/transfer affecting the account, direction
  out/in, date desc then id desc, resolved category/counterparty names.
- **UI:** `accountBalanceText` moved out of `AccountsScreen`; new
  `accountEntryCopy` helpers with exact out/in and more/less owed copy;
  Accounts row summary becomes one open button with exact accessible name
  while Rename/starting point stay sibling buttons; new `AccountEntriesScreen`
  with loading, not-found, empty, and list states.
- **Entry correction:** `EntryEditorScreen` uses `returnFromEntryForm` for
  save/remove of all three editable kinds; expense removal keeps its
  category-empty fallback computation; cancel/top Back/not-found and add
  forms unchanged.
- **App/gate:** `App` adds the `account` switch case; zero-account gate
  redirects account routes to `#/accounts` unchanged.
- **CSS:** `.account-open`, `.account-view-summary`, `.account-entry-list*`
  exact rules; reuse global 44px button, focus ring, palette, dark-mode
  border/date colors; no new breakpoint or motion.
- **Tests:** router parse/format cases; navigation metadata and
  `returnFromEntryForm`; ledger `account entries` describe; Accounts open
  button; new AccountEntriesScreen tests; EntryEditorScreen account-origin
  save/cancel/remove/move tests; App route tables, deep link, not-found, gate,
  scroll tests. No test-setup or schema/backup test changes.
- **No ADR, no `CONTEXT.md` change, no schema/backup change.**

Full spec: `docs/program-design/slices/slice-13-spec.md`.

## Documents updated

- `docs/program-design/slices/slice-13-spec.md` — new spec.
- `docs/agents/slice-13-spec-handoff.md` — this handoff.

No `AGENTS.md` update is needed; no new doc folder was added. No `CONTEXT.md`
change; no new domain term. `docs/product/backlog.md` already carries slice 13
as in progress.

## Checks

Docs-only gate. No app tests, typecheck, or build were run. The spec was
checked for scope and architecture coverage, consistency with current router,
navigation, ledger, screen, and test code, exact copy/types/markup/call stacks,
and `git diff --check` before commit.

## Open questions for Ticket Breakdown

No product or interface decision is left open. The next gate should split the
spec into buildable tickets, preserving dependency order:

- Ledger seam first: `accountEffects`, `listAccountBalances` refactor, and
  `accountEntries` with ledger tests.
- Router/navigation seam: `account` route parse/format, metadata, and
  `returnFromEntryForm` with unit tests.
- Presentation helpers: `accountBalanceText` and `accountEntryCopy` with tests,
  and the Accounts open button update.
- New `AccountEntriesScreen` and `App` route switch with screen tests.
- Entry correction return wiring in `EntryEditorScreen` with account-origin
  tests.
- Final App shell/navigation/accessibility/320px verification and spec/doc
  reconciliation.

Flag any ticket boundary that would make a single session too large or couple
the ledger/read-model tests to UI work.

## Next gate

Slice 13 Ticket Breakdown. Prompt:

```text
Break slice 13's spec into buildable tickets.

Read: docs/program-design/slices/slice-13-spec.md and
docs/agents/slice-13-spec-handoff.md.

Using to-tickets: propose an ordered list of tickets, each independently
shippable and testable, sized to fit comfortably in one build session. For
each ticket, name what it depends on so ordering reflects real dependencies,
not just spec order. Flag any boundary decision you're unsure about rather
than silently picking one.

Write the result to docs/program-design/slices/slice-13-tickets.md, and
summarize the list back to me before I start building.
```
