# Handoff — Feature Planning after Real-Ledger Import

## Gate

Between-gates handoff, not a workflow gate. This closes the statement-import /
feature-assessment work and prepares the next session to decide what product
features to add. It does not change the product vision, the backlog, or any
application code.

## Repository state at handoff

- `master` is at `4524187` (`docs: record slice 10 real-ledger restore check`).
- Slice 10 is merged, tagged `slice-10-complete`, and deployed.
- No tracked source or docs changed during the import work; this handoff is the
  first tracked change from the session.
- The working tree was clean before this handoff.

## Real-ledger import — ready, local only

A local-only converter in `.scratch/import/` parsed 40 BMO PDF statements
(2025–2026) and produced a v2 restore file:

- Backup: `.scratch/import/out/budget-backup-2026-12-27.json`
- Final build: **5 accounts, 22 categories, 1,293 entries**
  (998 expenses, 88 income, 202 transfers, 5 openings)
- **0 warnings; all 40 statements reconciled**
- Date range: 2025-11-13 through 2026-12-23
- Two documented balance adjustments in `.scratch/import/config.json`:
  - opening adjustment for the checking account to cover a pre-statement
    transfer source
  - closing adjustment for the credit account for three post-statement
    transfers from the checking account
- The FHSA placeholder account exists with a zero balance; no FHSA transfers
  were found in the statements.
- A real browser restore was not recorded in this session; the backup was
  verified statically and with the app's parser/balance rules only.

**Privacy:** `.scratch/` is gitignored and contains the real statements,
extracted CSV data, and backup. Do not commit, paste, or copy any of those
into tracked docs, tests, or fixtures. Use synthetic data for feature work.

The importer is a one-off tool, not part of the app. If a future feature adds
fields to entries (notes, descriptions, refund links), the importer would need
to be extended locally to populate them for future imports.

## What the app does today

Slices 1–10 are complete and live:

- Manual expense, income, and transfer entry; category sides and recent-first
  pickers; corrections and removals
- Account balances derived from entries; opening balances; credit accounts
- Current month spending by category with the previous month beside it
- JSON backup/restore (schema v2), category management, PWA/offline support
- Home, category drill-down, income list, accounts, categories, backup screens

The app is a local-first ledger built on one `entries` collection with
`expense`, `income`, `transfer`, and `opening` kinds (see
`docs/architecture/north-star.md`). Spending counts expenses only; transfers
and income never enter category totals.

## Feature assessment — the gap

The stated goal is: **know where my money is and make changes where
necessary.** The app currently covers recording and retrospective reporting,
but not planning or forward-looking change.

Benchmark patterns reviewed: YNAB, Actual Budget, Monarch Money, Tiller
Foundation Template, and Aspire Budgeting. The common feature set is:

1. A searchable/filterable transaction list with notes/memos
2. Planned-vs-actual targets (budget per category)
3. Cash-flow, income-vs-spending, savings-rate, and net-worth views
4. Multi-month trends and year-to-date averages
5. Statement reconciliation/import and deduplication
6. First-class refund handling
7. Recurring/subscription detection and bill visibility
8. Split transactions
9. CSV export and/or a desktop review layout

### Recommendation ranking from the assessment

**Tier 1 — highest leverage**

1. **Budget targets / planned vs actual** — the direct answer to “make changes
   where necessary”; shows target, spent, remaining or over on Home.
2. **Entry notes + all-transactions list with search/filter** — closes the
   audit gap; imported statements currently lose merchant/description details
   because `Entry` has no note/description field.
3. **Cash-flow and net-worth summary** — monthly income vs spending, amount
   saved/savings rate, assets minus debts; account balances already exist.

**Tier 2 — accuracy and trust**

4. **Statement reconciliation / CSV import** — at minimum a per-account
   reconcile-to-closing-balance view; a full CSV importer with preview,
   category rules, and deduplication is the sustainable replacement for the
   local script.
5. **First-class refund rule** — decide whether a refund reduces an expense
   or is linked/reversed; current model cannot reduce spending with a refund.
6. **Split transactions** — only if mixed-category receipts are common; this is
   a data-model change.

**Tier 3 — behavior change and convenience**

7. **Recurring/subscription view** — start read-only detection before any
   templates/reminders.
8. **Multi-month trends / YTD averages / months-over-target** — follows once
   targets exist.
9. **CSV export and/or desktop review layout** — useful for annual review, but
   conflicts with the phone-only scope decision if treated as a second layout.

### Vision conflicts to resolve before scoping

`docs/product/vision.md` and the north star explicitly rule out parts of the
Tier 1 work:

- Vision says the app “does not plan, forecast, or enforce limits”; planned
  budgets, rollover, and over-budget states are explicitly out of scope.
- Net-worth aggregation, investments, retirement, and property are explicitly
  out of scope.
- North-star settled boundaries say no CSV import (no bank sync, CSV import,
  or OCR).
- Recurring templates and bill reminders/auto-posting are out of scope.
- A desktop/laptop view is out of scope; the phone-first column stays.
- Refund handling is explicitly left open in the north star.

**Decision needed in the next session:** which of these out-of-scope lines are
we willing to change, and which features stay excluded? Do not silently widen
scope in a slice; update `docs/product/vision.md` and/or the north star first
if the product direction changes.

## What the real data showed

- The real ledger has a high share of transfers (202 of 1,293 entries), so
  transfer visibility and correct transfer/edit flows matter.
- The entries have no description/note field: statement descriptions were used
  only locally to map categories and are not present in the backup. Any
  future transaction-list/notes feature cannot recover them from the current
  backup unless the importer is extended and the backup is regenerated.
- Real statements contain refunds, interest adjustments, and cashback credits.
  The absence of a domain refund rule forced manual local reductions; this is a
  real data need, not hypothetical.
- The ledger uses 22 categories, so budget-target UI should handle a larger
  category set without turning Home into a dense table.
- A synthetic FHSA account has a zero balance; if FHSA tracking matters, the
  account model and transfer flow need a deliberate decision (it currently has
  no market-value tracking).

## Open decisions for the next session

1. **Product direction:** are planned budgets, cash-flow/net-worth reporting,
   CSV import/reconciliation, and/or recurring visibility now in scope, or
   only some of them?
2. **First slice:** what is the smallest user-facing slice that delivers real
   value against “know where my money is and make changes where necessary”?
   Keep it one vertical slice, independently shippable, with explicit
   acceptance criteria.
3. **Entry metadata:** do we add notes/merchant descriptions? If yes, what is
   the backup/schema migration (`schemaVersion` bump) and how does the local
   importer populate it?
4. **Refunds:** negative expense vs linked reversal vs income — settle the
   domain rule and its effect on reports/backup validation.
5. **Targets vs envelope budgeting:** plain category targets/labels are a
   smaller change than rollover/envelope semantics; decide before building.
6. **Statement reconciliation/import:** keep CSV/statement import out of the
   app and treat the local script as a one-off, or promote a manual import
   flow into the product? Bank sync remains excluded either way.
7. **Data privacy:** feature tests and fixtures must use synthetic ledgers; do
   not read or copy `.scratch/` into tracked files.

## Next session prompt

Start a new session at the project root with a fresh context. Paste:

```text
Feature planning after the real-ledger import.

Read, in order:
1. AGENTS.md
2. docs/agents/feature-planning-handoff-2026-12-30.md
3. docs/product/vision.md
4. docs/product/backlog.md
5. docs/architecture/north-star.md
6. docs/architecture/slices/slice-10-architecture.md

Using grilling + wayfinder: evaluate the candidate features in the handoff
against the product vision and the goal “know where my money is and make
changes where necessary.” First identify any out-of-scope lines in the vision
or north star that would need to change, and tell me explicitly before
proceeding.

Then recommend the smallest next user-facing slice. If I approve the vision
changes and the direction, write docs/product/slices/slice-11-scope.md with
strictly user-facing scope (no tables, endpoints, or architecture language)
and update docs/product/backlog.md to move slice 11 in progress. Do not start
slice architecture until I approve the scope.
```

## Next gate

Feature direction decision → Slice Scoping / Backlog for slice 11. The backlog
currently has no next slice defined; no slice should be built until its scope
and any required vision changes are written.
