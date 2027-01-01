# Handoff — Slice 13 Build

## Gate

Combined Build + Review (workflow steps 7–8), Phase 1 — Build. Branch
`slice-13`; no deploy. Review runs fresh in Phase 2.

## Baseline

Before any code change:

- `npm test`: **26 files, 998 tests passed**.
- `npm run typecheck`: clean.

Final after review fixes:

- `npm test`: **27 files, 1051 tests passed**.
- `npm run typecheck`: clean.
- `npm run build`: clean; PWA precache 12 entries; bundle
  `dist/assets/index-CrGglcwp.js`, CSS `dist/assets/index-C297PDPu.css`.

## Ticket commits

| # | Ticket | Commit |
|---|---|---|
| 1 | Account entries read model and shared balance effects | `d8e53be` |
| 2 | Account route, navigation metadata, and entry-form return helper | `b784e8d` |
| 3 | Account entries screen, shared copy helpers, and App route | `58aa4d6` |
| 4 | Accounts open button and Accounts→account flow | `7757a41` |
| 5 | Entry correction returns to an account-origin list | `eb92466` |
| 6 | Slice acceptance and cross-track tests | `c4173bd` |
| — | Review fixes and spec/architecture/ticket reconciliation | `7b6a1df` |

Tickets 1 and 2 were independent; tickets 4 and 5 were built after ticket 3.
Every ticket's tests and typecheck were green before its commit.

## Manual verification

Environment: Vite dev server at `http://127.0.0.1:4173/budget/`, managed
headless Chromium at 390×844, then 320×640. The shared headless browser
profile had an old service worker/precache and old local data on this dev
origin; the service worker, caches, and `budget` IndexedDB were cleared for
`http://127.0.0.1:4173` before verification. A synthetic backup
(`/tmp/slice13-verify-backup.json`, 3 accounts, 3 categories including an
archived one, 9 entries including openings, expense, income, transfers both
ways, credit-card expense/payment) was restored through the Backup screen. No
real ledger or `.scratch/` data was used.

Observed:

1. **Restore and Accounts:** restore landed on Home at January 2027 with
   December 2026 totals; Accounts showed Checking `CA$2,912.66`, Savings
   `CA$530.00`, Visa `CA$15.00 in credit`; each row had an open button named
   `View entries for <name>, <type>, <balance>` plus Rename and starting-point
   controls.
2. **Checking account view:** header `Checking · CA$2,912.66`; rows newest
   first: `Income: Salary, CA$2,000.00 in, 2026-12-15`;
   `Transfer: to Visa · Credit card, CA$40.00 out, 2026-12-12`;
   `Transfer: to Savings · Savings, CA$50.00 out, 2026-12-10`;
   `Transfer: from Savings · Savings, CA$20.00 in, 2026-12-05`;
   `Expense: Entertainment, CA$5.00 out, 2026-12-02` (archived label kept);
   `Expense: Groceries, CA$12.34 out, 2026-12-01`. No opening row appeared;
   the opening remained in the balance.
3. **Correction return:** tapped Groceries, changed amount to `20.00`, saved →
   returned to `#/accounts/acct-checking` with the row and balance updated to
   `CA$2,905.00`.
4. **Move to another account:** tapped Groceries, chose `Savings · Savings`,
   saved → returned to Checking with the row gone; Accounts then showed
   Checking `CA$2,925.00` and Savings `CA$510.00`.
5. **Credit card view:** Visa showed `Visa · Credit card · CA$15.00 in credit`;
   rows `Transfer: from Checking · Checking, CA$40.00 less owed, 2026-12-12`
   and `Expense: Groceries, CA$25.00 more owed, 2026-12-03`.
6. **320px:** account view and Accounts list had `scrollWidth === innerWidth
   === 320`; every button measured at least 44×44; Accounts tab had
   `aria-current="page"`; Back and More were present.
7. **Dark mode / reduced motion:** emulated dark + reduced-motion media; body
   text computed `rgb(226, 232, 240)`, open button transparent with inherited
   text colour, account row had no transition. Global focus ring and safe-area
   rules are unchanged and covered by CSS/tests.
8. **Offline:** with page offline mode enabled on the Accounts list, opening
   Checking rendered the account view with 5 rows from IndexedDB; network mode
   restored after.

Manual limits:

- Headless Chromium, not a physical phone or installed PWA.
- No live screen reader (VoiceOver/TalkBack/NVDA); accessible names were
  checked through the DOM and tests.
- No manual keyboard Tab/Shift+Tab walkthrough or real safe-area notch check;
  global focus/safe-area CSS is unchanged.
- Manual pass was on the dev server, not the production bundle; production
  build was run separately (`npm run build`).
- Backup restore used a synthetic file; real-ledger backup/restore was not
  re-run.

## Test stability note

One scoped combined run showed a transient failure in
`App.test.tsx` > "saves Add expense from the account view to Home at the entry
month" because the hash assertion ran before the async save finished; the test
now waits with `waitFor` (review-fix commit). One earlier full run also showed
one unidentified failure; subsequent full runs passed 1051/1051, including the
final run after stabilization. No test was skipped or weakened.

## Docs reconciled

Review fixes updated the spec, architecture, and tickets to match the built
state:

- shared `parsePathSegment(path, prefix)` replaces duplicated account/entry
  segment parsers;
- `ACCOUNT_ENTRY_KIND_LABELS` record replaces the `accountEntryKindLabel`
  wrapper;
- account summary uses the `·` separator specified by the copy contract.

`docs/product/backlog.md` remains slice 13 in progress; close-out owns marking
it done.
