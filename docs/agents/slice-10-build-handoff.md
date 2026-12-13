# Handoff — Slice 10 Build and Review

## Gate

Combined build + review (workflow steps 7–8) for slice 10, Separate expense
and income categories. Close-out and release are separate passes.

**Outcome:** built and reviewed on 2026-12-12. All twelve tickets are
implemented and their tests pass. The slice is release-ready but not deployed.

## Branch and commits

Branch `slice-10`, cut from `master` at `4dde393`.

| Ref | Subject |
|---|---|
| `fd9debb` | docs: record slice 10 gate, build, and review |
| `4a673a0` | feat: separate expense and income categories |

## What was built

| Ticket | Result |
|---|---|
| 1 | `CategorySide`, `CategorizedEntryKind`, `SuggestedCategory`, the pure `domain/categories` algebra, and the 13-row `SUGGESTED_CATEGORIES` seed. |
| 2 | Idempotent boot migration classifies existing rows from entry history; no entry, name, archive flag, or setting changes. |
| 3 | `BACKUP_SCHEMA_VERSION = 2`; v1 files infer sides from their entries and keep a valid embedded side; v2 requires a side. |
| 4 | `addCategory({ name, side })`, `updateCategory(id, { name, side })`, side-overlap uniqueness, required `Category.side`; `renameCategory` removed with no alias. |
| 5 | Edit form changes side; `categoryUsage` drives a warning that names the entry count, focuses Cancel, keeps the draft, and writes once on Save anyway. |
| 6 | Categories screen groups Expenses / Income / Both plus conditional Archived; group add actions preset the side and focus the name; rows announce their side. |
| 7 | `listMissingSuggestedCategories` / `addSuggestedCategories`; additive, idempotent, recomputed inside the write transaction; polite status line. |
| 8 | Side-aware entry validation with the stored-category exemption; archive check stays first; `category-side-mismatch` maps to the category field. |
| 9 | `listRecentCategories` (max 5, date desc then id desc) and the presentational `CategoryPicker` with recent chips, selected chip, All categories disclosure, focus rules, and side-aware names. |
| 10 | Both add forms use the picker; add-mode gate is “no active category offered for this kind”; remembered ids require active and offered. |
| 11 | Corrections append the stored category, show it selected even when archived or side-mismatched, and save it unchanged; other invalid choices are refused. |
| 12 | Cross-track ledger, backup, screen, and manual acceptance evidence below. |

`SCHEMA_VERSION` stays `1`. `BACKUP_SCHEMA_VERSION` is `2`. No route, table,
index, endpoint, or dependency changed.

## Tests

| Point | Files | Tests |
|---|---|---|
| Baseline on `master` before this build | 22 | 796 (2 pre-existing failures) |
| After slice 10 | 23 | 886 |

- `npm test` — 886 passed. `vite.config.ts` now caps Vitest at
  `maxWorkers: 2`; the default on this 4-core machine ran 23 jsdom files in
  parallel and starved fake-indexeddb live queries, producing timeout flakes in
  otherwise-green tests. Two workers finish in about 39s and are stable; a
  serial run also passes.
- The two baseline failures were `AddExpenseScreen` summary (same-millisecond
  account order) and `AddTransferScreen` deleted-source mapping. The build made
  the slice-10 tests deterministic by selecting the intended account explicitly
  and by giving the transfer fixture ordered `createdAt` values. No product
  behavior changed for this; the edits are test-only.
- `npm run typecheck` — clean.
- `npm run build` — clean; PWA precache 12 entries.

New test files: `src/domain/categories.test.ts`, `src/app/categoryPicker`
coverage through the screen tests. `ledger.test.ts` gained the boot-migration,
category-side, usage, recents, suggested, entry-validation, and
report-invariance cases. `backup.test.ts` gained the v1 matrix, embedded-side,
malformed, v2-round-trip, and v3-newer-version cases.

## Review findings and fixes

- **Standards — duplicated code (fixed).** The active-group and archived-group
  branches repeated the same warning/edit JSX. Extracted `CategoryEditPanel` in
  `CategoriesScreen.tsx`; both branches render it.
- **Spec — income correction prefix (fixed).** Income corrections used
  `idPrefix="income"`; changed the mapping so every correction uses `"entry"`,
  matching §6.2.
- **Manual finding — chip accessible name (fixed).** Chromium joined the
  visually hidden side text with a space (`Bonus , Income category`). Chips now
  carry an explicit `aria-label` with the exact name; the hidden text stays for
  the visible/DOM shape. Spec §6.2 records the refinement.
- **Warning singular grammar (fixed).** A one-entry warning now says “It keeps
  its category and stays…” instead of “They keep…”.

No standards or spec finding remains open.

## Manual verification

Browser: fresh origin at `http://127.0.0.1:4174/budget/` (not the live
ledger), Chromium, 390×844 and 320×700.

1. **Fresh install.** Accounts gate first. Categories shows Expenses with the
   nine starters, Income with Salary / Freelance / Gifts / Other income, Both
   empty, and no Archived group. Each row’s accessible text includes its side.
2. **Group add.** “Add income category” preset Income and focused the name
   field. Added “Bonus”; it appeared under Income.
3. **Income picker.** Add income collapsed to All categories; expanded options
   were Bonus, Freelance, Gifts, Other income, Salary and no expense category.
   Opening focused the selected Bonus option. Selecting closed the list and
   focused the Bonus chip. Saving 100, then reopening Add income, preselected
   Bonus and showed it as a recent chip.
4. **Expense picker.** Expanded options contained only expense categories;
   income categories were absent.
5. **Side-change warning.** An expense under Groceries then changing Groceries
   to Income showed “1 expense entry”, focused Cancel, and returned to the form
   with the draft on Cancel (focus returned to Save). Save anyway moved
   Groceries to Income; Home still showed Spent CA$10.00.
6. **320px.** Categories and the expanded All categories list both measured
   `scrollWidth === clientWidth === 320`; no horizontal page scroll.
7. **Chip name.** After the aria-label fix, the rendered chip’s accessible name
   is exactly `Bonus, Income category`.

Not checked in this session: a real screen reader, the installed offline/PWA
pass, 1440×900, and restoring a genuine pre-change v1 file from the real
ledger. Those remain release-time checks.

## Divergences and decisions

- **No product divergence from the architecture.** Backup v2 is the only
  one-way boundary; v1 restore, history preservation, and report invariance are
  covered by tests.
- **Picker chip name uses `aria-label` in addition to hidden text.** This is a
  browser-realization fix, not a behavior change; spec §6.2 records it.
- **Correction prefix is `entry` for both kinds.** Cosmetic DOM ids only.
- **Test-only determinism fixes.** AddTransfer fixtures get ordered
  `createdAt`; the AddExpense summary and AddIncome stale-account tests select
  the intended account before asserting. This removes the pre-existing
  same-millisecond account-order flake from those tests without changing
  product code.
- **Test concurrency capped at two workers.** The default 4-core parallel run
  starved live queries and produced timeouts; `vite.config.ts` now sets
  `maxWorkers: 2`. `src/test/setup.ts` is unchanged from `master` (the earlier
  attempt to raise the global async ceiling was reverted).

## Docs

- `docs/product/backlog.md` marks slice 10 **Done — built and reviewed
  2026-12-12; release pending** and records that no next slice is defined.
- Slice spec, architecture, and tickets statuses now say built and reviewed;
  all ticket acceptance and close-out checkboxes are checked.
- `AGENTS.md` needs no change: no new doc path or command was added.
- No ADR: the side model and backup-version rule were already settled.

## Next

Close-out and release. Merge the branch, deploy, and verify the live bundle
holds the side migration and the v2 backup before taking a new backup of the
real ledger. The pre-build real-backup restore check was not run in this
session; it was completed at release on 2026-12-13 — see
`docs/agents/slice-10-real-data-check-handoff.md`.
