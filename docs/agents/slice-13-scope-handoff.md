# Handoff — Slice 13 Scope

## Gate

Slice Scoping / Backlog (workflow step 3, recurring — next slice after slice
12). No application code changed.

## Inputs read

- `AGENTS.md`
- `docs/product/vision.md`
- `docs/product/backlog.md`
- `docs/architecture/north-star.md`
- `docs/product/slices/slice-06-scope.md` (deferred the per-account list)
- `docs/product/slices/slice-12-scope.md`
- `docs/architecture/slices/slice-06-architecture.md`
- `docs/architecture/slices/slice-12-architecture.md`
- `docs/agents/feature-planning-handoff-2026-12-30.md`
- `docs/agents/slice-12-closeout-handoff.md`
- `docs/agents/slice-12-scope-handoff.md`
- `CONTEXT.md`
- `docs/workflow.md` (slice scoping, reusable prompts, git conventions)
- `src/app/screens/AccountsScreen.tsx`, `IncomeScreen.tsx`,
  `TransfersScreen.tsx`, `CategoryEntriesScreen.tsx`, `src/app/router.ts`,
  `src/data/ledgerReports.ts`, `src/data/ledgerShared.ts`

## Decision — next slice is slice 13, entries by account

No slice was defined on the backlog after slice 12. The owner asked for a way
to see every entry on an account so the latest addition can be found and an
account compared with a statement.

This is the right next slice:

- It needs no change to `docs/product/vision.md` or
  `docs/architecture/north-star.md`. Entries and balances are already settled;
  a per-account movement list is a view over existing entries, not a new
  domain concept.
- It needs no stored-shape or backup change. No entry kind, field, table, or
  backup version is added; the starting point remains separate.
- It is smaller than the other candidate gaps: search/filters, entry notes or
  merchant descriptions, statement import/reconciliation markers, cash-flow
  or net-worth reporting all remain out.
- It reuses the existing correction screens for expenses, income, and
  transfers instead of adding edit flows.
- Slice 6 deliberately deferred a per-account movement list; the balance and
  entry model it needs is now live.

Scope boundary decisions:

| Decision | Choice |
|---|---|
| What the list contains | Every entry affecting the account: expenses, income, and transfers on either side; all time |
| Ordering | Newest date first; same-date tie-break is an architecture detail (entries store date, not added time) |
| Starting point | Not listed as a movement; remains on Accounts and in the balance |
| Credit card direction | Rows show whether what is owed went up or down; balance wording matches Accounts |
| Filters/search | Out of this slice |
| Notes/descriptions | Out; entries have none today |
| Statement comparison | Visual scanning only; no import, matching, or reconciled marking |
| Corrections | Existing correction screen; save, cancel, remove return to the account list with place kept |
| Accounts screen | Keeps balance, rename, and starting-point controls; gains a way into each account's entries |
| Data/backup | Unchanged; existing backups restore as before |
| Device | Phone first; wider screens keep working without redesign |

## Documents updated

- `docs/product/slices/slice-13-scope.md` — new user-facing scope.
- `docs/product/backlog.md`
  - Slice 13 row added as **In progress — scope written 2027-01-01**.
  - Order rationale records the 2027-01-01 scope gate and boundary decisions.

No `AGENTS.md` update is needed: no new doc folder was added. No `CONTEXT.md`
change: no new domain term was introduced; the docs use **entry** and
**movement**, not "transaction".

## Checks

Docs-only gate. No app tests, typecheck, or build were run. Files were checked
for table formatting, user-facing scope language (no database, endpoint, or
architecture prescriptions), and consistency with the backlog, vision, and
north star. No real-ledger or `.scratch/` data was read or copied; future
tests and fixtures must use synthetic data.

**Tooling note:** the available skill inventory in this session did not
include `wayfinder`; the gate used the workflow documents, the existing
product/architecture docs, the source files, and the owner's request.

## Open questions for slice 13 architecture

- How to read one account's entries across all four kinds: a new read model
  that joins accounts and categories and derives direction, or composing the
  existing reads; whether the opening entry is filtered out by the read.
- How the account view is reached and navigated: a new account-detail route
  or an inline expansion on Accounts; how it integrates with slice 12's
  history, Back fallback, active Accounts tab, and scroll memory; what a
  stale or unknown account id does.
- How Accounts rows expose both opening the account and the existing rename
  and starting-point actions at 320 pixels without ambiguous taps.
- Row presentation and ordering: category/transfer direction copy, credit
  versus checking/savings sign display, and a stable same-date order given
  entries store a date but not a creation timestamp.
- How correction forms return to the account list after save, cancel, and
  removal, including when a correction moves the entry to another account.
- Empty states for an account with no entries and an account with only a
  starting point.
- Screen-reader semantics for rows, direction, and balance; live updates
  through the existing query pattern.
- Whether any new index or table is needed (likely none; entries are small and
  already read in full for balances and lists).

These are architecture decisions; the scope does not prescribe them.

## Next gate

Slice 13 architecture. Cut branch `slice-13` when starting that gate.

Prompt for the next session:

```text
Slice architecture for slice 13: see every entry on an account.

Read first, in order:
1. docs/architecture/north-star.md
2. docs/architecture/slices/slice-12-architecture.md (latest slice architecture)
3. docs/product/slices/slice-13-scope.md
4. docs/product/vision.md
5. docs/agents/slice-13-scope-handoff.md

Using wayfinder, domain-modeling, and codebase-design: decide only what THIS
slice needs, extending the existing architecture rather than restarting it.
Cover the per-account entries read, the account view's route/navigation and
integration with slice 12's history and remembered place, how Accounts
exposes opening an account alongside rename and starting-point actions, row
direction and ordering for all entry kinds, correction return paths, and
empty states. If anything is genuinely expensive to change later, stop and
flag it back to me instead of deciding it unilaterally.

Write the result to docs/architecture/slices/slice-13-architecture.md.
```
