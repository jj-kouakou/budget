# Product Backlog

## Destination

The user can use this app as their only ledger: log a purchase in seconds, see
this month's spending by category, trust the number, compare spending with
optional monthly targets where set, move between spending, income, transfers,
and accounts without losing their place, and keep the ledger safe. The app
replaces the spreadsheet that gets abandoned in week three.

## Slice list

| # | Slice | What the user can do | Status |
|---|---|---|---|
| 1 | Log spending and see this month by category | Set up the accounts they spend from; add an expense in under ten seconds; see this month's total and category breakdown; move between months; install the app on the phone and use it without a connection. | Done — deployed at https://jj-kouakou.github.io/budget/ |
| 2 | Inspect and correct entries | Tap a category to see the entries behind it; fix or remove a mistaken entry. | Done — deployed at https://jj-kouakou.github.io/budget/ |
| 3 | Keep a backup | Export the ledger to a file and restore it; see when the last backup was made and whether the phone might discard the data. | Done — deployed 2026-11-11 at https://jj-kouakou.github.io/budget/ |
| 4 | Manage categories | Add, rename, archive, and unarchive categories so the breakdown matches how they think about their money. | Done — deployed 2026-11-11 at https://jj-kouakou.github.io/budget/ |
| 5 | Compare with last month | See last month's category totals beside this month's. | Done — deployed 2026-11-11 at https://jj-kouakou.github.io/budget/ |
| 8 | Record transfers | Move money between their own accounts, including paying a credit card, without counting it as spending. | Done — deployed 2026-11-12 at https://jj-kouakou.github.io/budget/ |
| 7 | Record income | Record money coming in, categorized, and see or correct it without inflating spending. | Done — deployed 2026-12-12 at https://jj-kouakou.github.io/budget/ |
| 6 | Track account balances | Enter opening balances and see what each account holds or owes. | Done — deployed 2026-12-12 at https://jj-kouakou.github.io/budget/ |
| 9 | Faster entry and a menu | Start an expense from any screen in two or three taps; reach every screen from one menu; the app remembers the last category used for expenses and for income. | Done — deployed 2026-12-12 at https://jj-kouakou.github.io/budget/ |
| 10 | Separate expense and income categories | Keep expense and income categories apart, with a suggested starter set for each and a recent-first picker with an All categories list, so a paycheck category does not clutter the expense picker and a shopping category does not clutter income. | Done — deployed 2026-12-13 |
| 11 | Monthly category targets | Set an optional recurring monthly target for any expense or both-category and see the target, spent, and remaining or over on Home and in the category view for every month. | Done — deployed 2026-12-30 at https://jj-kouakou.github.io/budget/ |
| 12 | Visible phone navigation and remembered place | Move between Home, Income, Transfers, and Accounts in one tap from a bottom bar, start an expense from any main screen, always see where you are, and return to the screen, month, and place you left. | Done — deployed 2026-12-30 at https://jj-kouakou.github.io/budget/ |
| 13 | See every entry on an account | Open any account to see every expense, income, and transfer that affected it, newest first, and correct an entry from there. | Done — deployed 2027-01-01 at https://jj-kouakou.github.io/budget/ |

## Why this order

- **Slice 1 is the smallest complete loop that delivers the vision's headline.**
  Logging an expense and seeing this month's category totals is the product's
  reason to exist; everything else supports or extends that loop.
- **Slice 2 shipped, then slice 3 followed.** Slice 2 made the headline
  auditable, so a typo no longer bends the number for good. What remained was
  loss, not accuracy: backup protects a history that now survives correction.
  Close-out on 2026-11-04 re-checked the order and found nothing in slice 2
  that changes it.
- **Slice 3 was completed on 2026-11-10; slice 4 was pulled the same day.**
  Close-out re-checked the order. The backup file is ledger-only and the data
  model did not change (`SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` both stay
  `1`), so category management adds no backup migration. The starter list is
  usable but fixed, and the user should shape categories before the first full
  month is compared.
- **The 2026-11-10 scope gate re-checked the order again and found no shift.**
  The app was first deployed on 2026-11-02, so there is no complete prior month
  to compare and slice 5 stays premature. The starter list is the last cheap
  thing to shape before months accumulate under names that were never the
  user's. Slices 6–8 are supporting context by the vision's own wording.
  Slice 3 must be merged and deployed before slice 4 ships; that is a release
  step, not a reordering.
- **Slice 4 was completed on 2026-11-10; slice 5 remains next.** Close-out
  re-checked the order and found no reordering. Category management changed no
  stored shape — `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` both stay `1` —
  and the starter list is now user-editable, so the names the breakdown will
  use are settled before a second month accumulates. Two facts carry into
  slice 5: compare months by category id, so a rename applies to both months
  rather than looking like a removed and a new category; and keep categories
  that are archived but still hold spending, because archiving never removes
  history. Slice 5 is still the right next slice to pull, but the first
  complete month under the deployed app is still pending (the app went live on
  2026-11-02), so its comparison cannot be meaningfully validated until a
  prior month exists. Merge and deploy slices 3 and 4 before shipping it.
- **The 2026-11-10 slice-5 scope gate re-checked the order and pulled slice
  5.** No reordering. Slice 5 is the second half of the vision's headline —
  this month's spend by category with last month beside it — and slices 6–8
  are supporting context by the vision's own wording. The comparison can be
  built and checked now with prior-month entries; real-data validation waits
  for the first complete prior month, December 2026 at the earliest, because
  the app went live on 2026-11-02. Deferring it would leave the headline
  incomplete when that month arrives. The release precondition is unchanged:
  slices 3 and 4 must be merged and deployed first, since the deployed site is
  still slice 2. Two facts carry into the slice: a rename must change the
  label in both months, and archiving must not remove a category that still
  has spending.
- **Slice 5 was completed on 2026-11-10; at that close-out, slice 6 was the
  right next slice.** Close-out re-checked the order and found no reason to
  change it then.
  The comparison changed no stored shape — `SCHEMA_VERSION` and
  `BACKUP_SCHEMA_VERSION` stay `1`, and no table, index, route, or write path
  changed — so it adds no migration or cleanup before balances. Comparing by
  category id and keeping archived categories with spending were both verified
  in the build, which is exactly what slice 6 needs when it reads the same
  entries per account. Slice 6 was then next because balances are the first
  supporting concept the vision names and it depends only on accounts and
  entries, both already built. That dependency claim was incomplete — a
  balance also depends on the movements recorded — and the 2026-11-11 gate
  below corrects it. The release step is done: slices 3–5 were
  merged into `master` and deployed on 2026-11-11. The remaining fact is that
  slice 5's comparison cannot be validated against real data until December
  2026 at the earliest; that does not change the order.
- **The 2026-11-11 scope gate re-checked the order and pulled slice 8 ahead
  of slice 6.** Slice 6's promise — "see what each account holds or owes" —
  cannot be met by expenses and an opening balance alone. The app can create
  expenses only; income and transfers are not recordable, so a balance would
  omit paychecks and card payments. That is the trust failure the vision warns
  about, not a supporting-context gap. Transfers were pulled ahead of income
  because a card payment has no correct home today: recorded as an expense it
  inflates the month's spending, and omitted it leaves the ledger incomplete.
  The vision's secondary success metric requires card payments as transfers,
  and transfers need no income-category decision. Income follows, then
  balances. This is a priority shift approved at the gate; slices 1–5 are
  unchanged.
- **The last-month comparison completes the headline, but it needs a month of
  data to mean anything.** It follows the trust-and-safety slices so the user
  has a reason to keep logging until there is a last month to compare.
- **Balances, income, and transfers complete the supporting context, but
  balances are only as truthful as the movements recorded.** The vision is
  explicit that they are never the headline. A balance is the sum of an
  account's movements; with only expenses and an opening balance, a checking
  balance omits paychecks and a card balance omits payments. Transfers and
  income therefore land before balances. Transfers go first because a card
  payment recorded as an expense inflates the headline, and the vision's
  reconciliation metric explicitly requires card payments as transfers; income
  follows because it completes the ledger and needs income categories settled;
  balances come last, when the movements behind them exist.
- **Slice 8 was completed on 2026-11-12; slice 7 (income) is still the right
  next slice.** Close-out re-checked the order and found no reason to change
  it. Transfers added no stored shape — `SCHEMA_VERSION` and
  `BACKUP_SCHEMA_VERSION` stay `1`, and no table, index, backup field, or
  settings write changed — so they add no migration or cleanup before income.
  The durable naming question is settled: a transfer stores its source in
  `accountId` and its destination in `toAccountId`; the north-star table and
  prose now say so. That is the shape balances will read: `−accountId`,
  `+toAccountId`. Income is still next because a balance cannot be truthful
  until inflows are recorded; transfers completed the outflow side, but with
  expenses and transfers alone a checking balance still omits paychecks.
  Balances remain last. The release step is done: slice 8 is merged into
  `master`, pushed, and deployed. The one open validation fact is unchanged:
  slice 5's comparison cannot be checked against real data until December
  2026 at the earliest; that does not reorder anything.
- **The 2026-11-12 scope gate re-checked the order and kept slice 7 (income)
  next.** No reordering. The app can now record expenses and transfers, but
  not money arriving from outside the user's own accounts, so the ledger still
  cannot hold a paycheck. That is a completeness gap in the "only ledger"
  destination, and the primary success metric counts real transactions;
  income is one of them. Income is also the last movement balances need: a
  checking balance without paychecks is wrong. The slice adds no migration:
  the backup file already accepts income entries and categories are already
  flat and user-managed, so `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` stay
  `1` unless the architecture gate finds otherwise. Balances remain last.
  Slice 5's real-data comparison check is still pending until December 2026;
  it does not reorder anything. Scope:
  `docs/product/slices/slice-07-scope.md`.
- **The 2026-11-12 slice 7 close-out re-checked the order and kept slice 6
  (balances) next.** Income is built and reviewed; the ledger now holds
  expenses, transfers, and inflows. No reordering: balances are the remaining
  user-visible gap, and they depend on the movements now recorded. The build
  changed no stored shape, so no migration or cleanup precedes balances.
  Slice 5's real-data comparison check is still pending until December 2026;
  it does not reorder anything.
- **The remaining order is dependency order, corrected for completeness:
  transfers → income → balances.** Each slice still depends only on what is
  before it. The correction is that balances depend on the movements that make
  an account's history complete, not just on accounts and expenses existing.
- **The 2026-11-12 slice-6 scope gate re-checked the order and kept slice 6
  (balances) next.** No reordering. The ledger now records spending, income,
  and transfers, so a balance can be truthful; balances are the last
  user-visible gap and the last slice the vision names. Slice 7 is built and
  reviewed but not yet released, so merge and deploy it before shipping slice
  6: the live app must hold income before a balance can include it. Slice 5's
  real-data comparison check is still pending until December 2026; it does not
  reorder anything. Scope: `docs/product/slices/slice-06-scope.md`.

- **The 2026-11-12 slice-6 close-out marked slice 6 done; the backlog is now
  complete.** All eight slices are built and reviewed. No stored shape changed
  in this slice — `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` stay `1`, and
  no table, index, backup field, route, or settings write changed. The next
  action is release, not a new slice: `master` contains the slice 7 merge but
  is six commits ahead of `origin/master`, and slice 6 is not merged. Merge
  slice 6, push, deploy, and verify the live bundle holds income before
  balances. After that the only tracked validation is slice 5's real-data
  last-month comparison, which cannot run until December 2026 at the
  earliest. One test-suite fact carries forward: accounts created in the same
  millisecond share `createdAt`, so fixtures must select the account they
  intend by `listAccounts()` order rather than assume creation order; two
  transfer fixtures were repaired for this on the slice 6 branch. Nothing
  learned this slice adds or reorders backlog work.
- **The 2026-12-12 planning session pulled slice 9 (faster entry and a
  menu).** The ledger is complete and live; the next constraint is the
  product's own survival metric, logging at the moment of spending. Entry
  currently costs four taps plus typing and can require scrolling, and every
  screen is reached only through home. Slice 9 changes no stored shape —
  `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` stay `1`, no table, index, or
  backup field changes — and adds only two device-state settings fields. It
  does not pull the separate expense/income category work forward; the last
  category is remembered, but categories stay one shared list for now.
- **Release verified 2026-12-12:** slices 6, 7, and 8 are merged, pushed, and
  deployed. `master` equals `origin/master` at `948560a`, and the live bundle
  matches local `dist/`. The statuses above and the stale release note above
  are corrected; the remaining validation at that point was slice 5's
  real-data last-month comparison, which has since been completed.
- **The 2026-12-12 slice 9 close-out marked slice 9 done; slice 10 (separate
  expense and income categories) is still the right next slice.** No
  reordering. Slice 9 changed no stored data: the two remembered categories
  are device state, absent from the backup, and the backup format is
  unchanged. The build confirmed the bar and menu are UI only. The next
  user-facing gap is the one the feature research named: expense and income
  share one category list, so a paycheck category appears in the expense
  picker and a shopping category appears in income. Slice 9 deliberately
  deferred recent-first ordering and an "All categories" picker to this slice;
  with a larger suggested list, the picker must scale or the quick-add flow
  gets worse. Two constraints carry into slice 10: it will change the backup
  file format, so export a fresh backup of the real ledger and restore it into
  a local copy before any migration work; and it must keep existing category
  ids and history labels stable. Slice 9 is released; slice 10 can start.
  Slice 5's real-data last-month comparison was completed on 2026-12-12 and
  passes; see `docs/agents/slice-05-real-data-check-handoff.md`. It does not
  reorder the slice list.
- **Slice 9 release verified 2026-12-12:** `slice-09` was merged into `master`
  at `577c57c` with `--no-ff`, pushed, and deployed by GitHub Actions run
  `49012072689` (build and deploy green). The live site returns `200` and
  serves `assets/index-DID13wCo.js`, the same bundle as the local production
  build; the bundle contains the menu and quick-add code. The release step is
  done.
- **Slice 5 real-data comparison passed 2026-12-12:** the real ledger backup
  (4 accounts, 9 categories, 111 entries across November and December 2026)
  was restored into a throwaway profile. December's total and all eight
  comparison rows matched an independent sum of the backup's expenses;
  November showed its own total and the previous-empty note for October;
  previous-only rows showed zero and were disabled. The 390px and 320px
  layouts had no horizontal page scroll. No tracked validation remains. Full
  evidence: `docs/agents/slice-05-real-data-check-handoff.md`.
- **The 2026-12-12 slice-10 scope gate kept slice 10 next and scoped it;
  slice 10 is now in progress.** No reordering. The ledger is complete and
  live, slice 9 is released, and the remaining user-facing gap is the shared
  category list: adding Salary still puts it in the expense picker, and adding
  expense categories still pollutes income. The real ledger already has income
  entries filed under a category that expenses also use, so the inference path
  is not hypothetical. The slice also takes the picker scaling slice 9
  deferred — up to five recent categories per side plus All categories —
  because the starter list grows here. Existing categories migrate by use,
  except unused original starters, which stay on the expense side instead of
  appearing in income; no entry is rewritten, and category ids and names stay.
  The backup format moves forward: old backups
  restore with inferred sides, and an older app refuses a new backup with its
  existing newer-version message. Scope:
  `docs/product/slices/slice-10-scope.md`. Next gate: slice 10 architecture,
  with a fresh backup and a test restore before migration work.
- **The 2026-12-12 slice-10 build and review marked slice 10 done; no next
  slice is defined in this backlog.** The shared category list is now split by
  side, existing ledgers classify their categories from entry history, and the
  backup format moved to v2 with a v1 migration. No entry, name, archive flag,
  total, or report changed. `SCHEMA_VERSION` stays `1`;
  `BACKUP_SCHEMA_VERSION` is `2`, so a backup made after this change is refused
  by an older app with its existing newer-version message. The next action is
  release, not another slice: merge, deploy, and verify the live bundle holds
  the side migration and the v2 backup before taking a new backup of the real
  ledger. The pre-build backup/restore check was not run against the live
  ledger in this session; it remains a release-time step.
- **The 2026-12-13 slice-10 close-out confirmed the definition of done; the
  backlog has no next slice to pull.** All twelve tickets pass (23 test files,
  886 tests), typecheck and build are clean, the review findings are resolved,
  and the architecture, spec, and tickets match the built state. The shared
  category list is split by side; existing ledgers classify from history; the
  backup format is v2 with a v1 migration. No entry, name, archive flag,
  total, or report changed. `SCHEMA_VERSION` stays `1`;
  `BACKUP_SCHEMA_VERSION` is `2`. Nothing learned this slice adds or reorders
  backlog work: the next action is release, not another slice. The release
  still needs the real-ledger backup/restore check recorded in the build
  handoff.
- **Slice 10 release verified 2026-12-13:** `slice-10` was merged into
  `master` at `0a393b1` with `--no-ff`, tagged `slice-10-complete`, and pushed
  (`86719d9..0a393b1`). GitHub Actions run `49168881728` (build and deploy)
  completed green. The live site returns `200` and serves
  `assets/index-7SaQVQDR.js`, the same bundle as the local production build;
  the live bundle contains `cat_income_salary` and
  `category-side-mismatch`. The release-time real-ledger backup/restore check
  passed 2026-12-13; see
  `docs/agents/slice-10-real-data-check-handoff.md`.
- **The 2026-12-30 feature-planning session opened slice 11 (monthly category
  targets).** The real-ledger import and feature assessment found that the
  app records and reports well but does not support the forward “make changes
  where necessary” half of the owner's goal. The vision was narrowed to allow
  optional monthly category targets only — no rollover, enforcement, or
  forecasting — while net worth, CSV import, recurring templates, and a laptop
  view remain out of scope. Slice 11 is the smallest slice that delivers that
  change; it adds one recurring monthly target per Expense/Both category,
  visible on Home and category detail for every month. Scope:
  `docs/product/slices/slice-11-scope.md`. Next gate: slice 11 architecture.
- **The 2026-12-30 slice 11 close-out marked slice 11 done; no next slice is
  scoped.** All eight tickets pass (25 test files, 957 tests), typecheck and
  build are clean, and the review findings are resolved. The build added
  optional monthly targets to categories, target progress to Home and category
  detail, and backup schema v3 with a no-op v2 → v3 migration. No entry,
  balance, income, transfer, opening, or spending total changed;
  `SCHEMA_VERSION` stays `1` and `BACKUP_SCHEMA_VERSION` is `3`. Nothing
  learned this slice adds or reorders backlog work: no next slice is defined,
  and the feature-planning handoff remains the input for a future scope gate.
- **Slice 11 release verified 2026-12-30:** `slice-11` was merged into
  `master` at `506ec10` with `--no-ff`, tagged `slice-11-complete`, and pushed
  (`4524187..506ec10`). GitHub Actions run `52880117101` (build and deploy)
  completed green. The live site returns `200` and serves
  `assets/index-cw01_skN.js`, the same bundle as the local production build;
  the live bundle contains `monthlyTargetMinor` and `target-progress`. The
  release step is done.
- **The 2026-12-30 UI reassessment session pulled slice 12 (visible phone
  navigation and remembered place).** The owner’s complaint was that the menu
  hides the main screens and moving between them loses context: Home → Income
  → Back reset to today’s month, the place in a list was lost, Accounts and
  Backup had no Back, and the bar only exposed Add expense + Menu. Slice 12
  replaces the menu as main navigation with a visible bottom bar (Home, Income,
  Add expense, Transfers, Accounts), moves Categories and Backup under a More
  control, and makes Back return to the screen, month, and place left. It is
  UI-only: no stored data, entry, balance, target, or backup format changes;
  `SCHEMA_VERSION` stays `1` and `BACKUP_SCHEMA_VERSION` stays `3`. The audit’s
  visual restyle and copy/layout cleanups are deliberately deferred. Scope:
  `docs/product/slices/slice-12-scope.md`. Next gate: slice 12 architecture.
- **The 2026-12-30 slice 12 close-out marked slice 12 done; no next slice is
  scoped.** All six tickets pass (26 test files, 998 tests), typecheck and
  build are clean, and the review findings are resolved. The app now has a
  five-item bottom bar, a shared top Back/More row, a More dialog for
  Categories and Backup, remembered Home month, scroll restoration, and form
  returns; `SCHEMA_VERSION` stays `1` and `BACKUP_SCHEMA_VERSION` stays `3`.
  No entry, balance, income, transfer, opening, spending total, or backup
  format changed. Nothing learned this slice adds or reorders backlog work:
  no next slice is defined, and the feature-planning handoff remains the input
  for a future scope gate. The next action is release, not another slice.
- **Slice 12 release verified 2026-12-30:** `slice-12` was merged into
  `master` at `49c0685` with `--no-ff`, tagged `slice-12-complete`, and pushed
  (`b14975b..49c0685`). GitHub Actions run `52894123211` (build and deploy)
  completed green. The live site returns `200` and serves
  `assets/index-7Vh7U2kb.js` and `assets/index-M1MKkseR.css`, the same hashes
  as the local production build. The release step is done.
- **The 2027-01-01 scope gate pulled slice 13 (entries by account).** The
  backlog had no next slice defined; the feature-planning handoff named a
  searchable all-transactions list and per-account reconciliation as Tier 1/2
  gaps. Looking at one account's movements is the smallest piece of that: it
  changes no vision line, no stored shape, and no backup format, and it reuses
  the existing correction screens. It also answers the owner's direct need to
  find what was just added and compare an account with a statement without
  scanning Home by category and month plus the Income and Transfers lists.
  Search and filters, entry notes or merchant descriptions, statement import,
  and reconciliation markers stay out. Slice 6 deliberately deferred a
  per-account movement list; this slice pulls it now. Scope:
  `docs/product/slices/slice-13-scope.md`. Next gate: slice 13 architecture.
- **The 2027-01-01 slice 13 close-out marked slice 13 done; no next slice is
  scoped.** All six tickets pass (27 test files, 1051 tests), typecheck and
  build are clean, and the review findings are resolved. Accounts now open into
  a per-account list of every expense, income, and transfer with direction
  copy, shared balance wording, and correction returns to the account view;
  `SCHEMA_VERSION` stays `1` and `BACKUP_SCHEMA_VERSION` stays `3`. No entry,
  balance, income, transfer, opening, spending total, target, category, or
  backup format changed. Nothing learned this slice adds or reorders backlog
  work: no next slice is defined, and the feature-planning handoff remains the
  input for a future scope gate. The next action is release, not another slice.
- **Slice 13 release verified 2027-01-01:** `slice-13` was merged into
  `master` at `59ad04f` with `--no-ff`, tagged `slice-13-complete`, and pushed
  (`1ebe8a3..59ad04f`). GitHub Actions run `53188574244` (build and deploy)
  completed green. The live site returns `200` and serves
  `assets/index-CrGglcwp.js` and `assets/index-C297PDPu.css`, the same hashes
  as the local production build; the live bundle contains the account entries
  view. The release step is done.

## Out of scope

These are outside the product, not deferred slices:

- Bank sync or automatic import; entry stays manual.
- Envelope limits, rollover, enforced over-budget states, or forecasts.
  Optional monthly category target comparisons are in scope (slice 11).
- Investments, retirement, property, or net-worth aggregation.
- Multi-currency; one currency, one locale.
- Recurring templates, bill reminders, or auto-posting.
- Shared or household access; no sign-in, no user accounts, no second user.
- A native mobile app; the installable phone app is the product.
- A laptop view. The phone-first column stays; the menu is a popover on a wide
  screen, not a second layout.
