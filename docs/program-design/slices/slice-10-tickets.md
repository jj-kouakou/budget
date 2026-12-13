# Slice 10 Tickets — Separate expense and income categories

- **Gate:** Ticket Breakdown (workflow step 6).
- **Status:** built, reviewed, and closed 2026-12-13; deployed 2026-12-13.
- **Spec:** `docs/program-design/slices/slice-10-spec.md`.
- **Scope:** `docs/product/slices/slice-10-scope.md`.
- **Architecture:** `docs/architecture/slices/slice-10-architecture.md`.

Build order is dependency order, not spec order. Tickets 1–4 are one
expand–contract refactor of the shared `Category` type: 1–3 expand, 4 makes
`side` required and migrates every producer and caller. Tickets 5–7, 8, and 9
are three independent tracks after ticket 4. Ticket 10 joins the entry-write
track and the picker track; ticket 11 adds correction; ticket 12 proves the
slice.

| # | Ticket | Blocked by | Track |
|---|---|---|---|
| 1 | Side vocabulary, pure algebra, suggested seed | none | data foundation |
| 2 | Boot migration classifies existing categories | 1 | data foundation |
| 3 | Backup v2 records and restores sides | 1 | data safety |
| 4 | Category writes with a side (contract cutover) | 1, 2, 3 | data foundation |
| 5 | Change a category’s side with a warning | 4 | category management |
| 6 | Group the Categories screen by side | 4, 5 | category management |
| 7 | Add suggested categories on demand | 4, 6 | category management |
| 8 | Entry writes reject side-mismatched categories | 4 | entry writes |
| 9 | Recent categories and the category picker component | 4 | entry picker |
| 10 | Wire the picker into expense and income add forms | 8, 9 | entry picker |
| 11 | Correction with a stored category | 10 | entry picker |
| 12 | Slice acceptance, manual verification, and docs | 1–11 | close-out |

Critical path: **1 → 2 → 4 → 8 → 10 → 11 → 12**, with **3** required before 4
and **9** required before 10. Tickets 5, 6, 7, 8, and 9 can run in parallel
after 4, subject to the shared-file notes below.

**Before ticket 2:** take a fresh backup from the current app and restore it
into a test copy. This is the scope’s open item; the migration work must not
be the first time a real file is exercised.

No ticket changes a route, `SCHEMA_VERSION`, or a Dexie table/index. Ticket 3
is the only ticket that changes `BACKUP_SCHEMA_VERSION`. No ticket writes an
entry outside the existing `createEntry` path.

---

## 1. Side vocabulary, pure algebra, and suggested seed

**Goal:** A fresh install seeds thirteen side-tagged categories instead of
nine; the classification rules used by the boot migration and the backup
migration exist as a pure module. Existing ledgers are untouched and still
work, because no screen reads a side yet.

**Blocked by:** none — can start immediately.

**Spec:** §5.1–5.3, §4.2 steps 5–6, §5.9 first-run branch, §7 fresh install,
§8.2, §8.4.1, §8.4.8.

**Files:** `src/domain/types.ts`, `src/domain/categories.ts` (new),
`src/domain/categories.test.ts` (new), `src/data/seed.ts`,
`src/data/ledger.ts`, `src/data/ledger.test.ts`.

**Build**

- Add `CategorySide`, `CategorizedEntryKind`, and `SuggestedCategory` to
  `domain/types`.
- Add `side` to `Category` as **optional for now**. This is the expand half of
  the contract; ticket 4 makes it required. Record the temporary shape in the
  build handoff if ticket 4 slips.
- Create `domain/categories.ts` with exactly the §5.2 surface:
  `isCategorySide`, `sideOffers`, `sidesOverlap`, `collectCategoryUse`,
  `inferCategorySide`, `isOriginalStarterCategory`, and the frozen
  `ORIGINAL_STARTER_CATEGORY_IDS` record.
- Keep `CategoryUseSource` structural so stored `Entry[]` and raw backup
  objects both fit.
- Replace `STARTER_CATEGORIES` with `SUGGESTED_CATEGORIES` in `data/seed.ts`,
  exactly the thirteen rows and order in §5.3. Remove the old export; do not
  alias it.
- In `ledger.initialize`’s first-run branch, loop `SUGGESTED_CATEGORIES` and
  add each missing id as `{ ...suggested, archived: false }`. Keep the
  existing settings defaults. Do not add migration code yet; ticket 2 owns it.
- Do not change `addCategory`, `renameCategory`, `listCategories`, backup
  parsing, or any screen.

**Tests** — Spec §8.2 cases 1–6 and §8.4 cases 1 and 8:

1. `sideOffers` for all three sides × two kinds.
2. `sidesOverlap` for all nine pairs.
3. `collectCategoryUse` marks expense-only, income-only, and both; ignores
   transfers, openings, and rows without a category.
4. `inferCategorySide` for the five-row matrix: expense only, income only,
   both, no use + original starter, no use + user category.
5. `isOriginalStarterCategory` true for the nine ids, false for the four
   income suggestion ids and a user id.
6. `isCategorySide` accepts the three values and rejects everything else.
7. A fresh install seeds exactly thirteen rows with the expected ids, names,
   and sides; no row has `side: 'both'`; ids are unique.
8. An existing ledger with settings and categories gains no category from
   `initialize`.
9. `SUGGESTED_CATEGORIES` is in seed order and `STARTER_CATEGORIES` no longer
   exists.
10. Existing category, entry, and screen tests stay green with the optional
    type.

**Acceptance**

- [x] A fresh install has thirteen categories: nine Expenses, four Income.
- [x] An existing ledger gains no category and no side is written yet.
- [x] The pure module matches §5.2 and has no Dexie import.
- [x] `npm test` and `npm run typecheck` pass.

---

## 2. Boot migration classifies existing categories

**Goal:** An existing ledger’s categories gain a side from entry history at
boot. No entry, name, archive flag, total, or setting changes. A second boot
writes nothing.

**Blocked by:** 1.

**Spec:** §4.2 steps 7–12, §5.9, §7 migration rows, §8.4.2–8.4.7, §8.4.9.

**Files:** `src/data/ledger.ts`, `src/data/ledger.test.ts`.

**Build**

- Add `migrateCategorySides(db)` in `data/ledger.ts`, reading through a local
  `StoredCategoryRow` (`side?: unknown`).
- Run it from `initialize`’s existing-ledger branch, inside one `rw`
  transaction over `settings`, `categories`, and `entries`.
- Fast path: if every row has a valid side, return without reading entries.
- Otherwise read entries once, build the use map with `collectCategoryUse`,
  and `update(id, { side })` only for rows without a valid side.
- Classify with `inferCategorySide(use.get(id), isOriginalStarterCategory(id))`.
- Ignore a zero-row update; it is a corruption edge under the single-tab
  assumption.
- Do not read or write `lastExpenseCategoryId` or `lastIncomeCategoryId`.
- Do not seed, rename, archive, unarchive, or write an entry.

**Tests** — Spec §8.4 cases 2–7 and 9:

1. An existing database with no-side categories migrates all five matrix rows:
   expense-only, income-only, both, unused `cat_housing`, unused user category.
2. A row with a valid side is untouched even when its history disagrees.
3. A second `initialize()` writes nothing: categories, entries, and settings
   are unchanged.
4. Migration changes no entry, name, archive flag, or setting.
5. Both remembered category ids survive.
6. A no-side row added after migration is classified on the next boot; an
   unused one becomes `both`.
7. An existing ledger gains no suggested category from `initialize`.
8. `SCHEMA_VERSION` stays `1`.
9. Use known-good literals for inference and totals; do not recompute them the
   way the implementation does.

**Acceptance**

- [x] Upgrading users’ categories have valid sides after one boot.
- [x] A second boot is a no-op.
- [x] No entry, name, archive flag, total, or setting changes.
- [x] Remembered category ids survive.
- [x] `npm test` and `npm run typecheck` pass.

---

## 3. Backup v2 records and restores sides

**Goal:** A backup written after this ticket carries each category’s side and
restores exactly. A pre-change v1 file still restores, with sides inferred
from its entries. An older app refuses a v2 file with its existing
newer-version message.

**Blocked by:** 1.

**Spec:** §4.8, §5.10, §7 backup rows, §8.3, §8.12, §10.

**Files:** `src/domain/backup.ts`, `src/domain/backup.test.ts`,
`src/app/screens/BackupScreen.test.tsx`.

**Build**

- Set `BACKUP_SCHEMA_VERSION = 2`.
- Add `MIGRATIONS[1] = migrateV1ToV2` exactly as §5.10:
  - non-object data, or non-array `entries`/`categories`, passes through
    unchanged so `parseData` reports `damaged`; the migration never throws its
    own error;
  - only raw entry objects with a non-empty string `categoryId` and kind
    `expense` or `income` contribute to the use map;
  - a raw category with a valid embedded side is kept exactly;
  - a raw category without a valid side is inferred with the same pure
    functions and original-starter set.
- Update `parseCategory` to require a valid side; missing or invalid is
  `damaged`.
- Leave `createBackupFile`, `readBackupData`, `restoreBackup`, and
  `ledgerBackup` structurally unchanged; the category object already carries
  the field.
- Keep `createBackupFile` sorting categories by id.

**Tests** — Spec §8.3 cases 1–11 and §8.12 cases 1–5:

1. A v1 fixture without sides infers every row of the matrix.
2. A v1 fixture with a valid embedded side keeps it.
3. A v1 fixture with an invalid embedded side infers it.
4. A v1 fixture whose `entries` or `categories` is not an array reports
   `damaged`; the migration does not throw.
5. A v2 file without a side reports `damaged`.
6. A v2 file with an invalid side reports `damaged`.
7. A v2 file round-trips sides through `createBackupFile` /
   `serializeBackup` / `parseBackupFile`.
8. A v3 file reports `newer-version`.
9. `createBackupFile` writes `schemaVersion: 2` and sorts categories by id.
10. Extra category fields are stripped by the parser; `side` is kept.
11. Existing v1 backup tests are updated to the new version envelope, not
    deleted.
12. Export a v2 file and assert every category has a side; restore it and
    assert the sides are exact and entries/totals unchanged.
13. Restore a real pre-change v1 file into a test copy; assert sides are
    inferred and entries are untouched.

**Acceptance**

- [x] A v2 backup round-trips sides exactly.
- [x] A v1 backup restores with inferred sides.
- [x] A v1 backup with an embedded side keeps it.
- [x] A malformed v1 file still reports `damaged` and never throws from the
      migration.
- [x] A v2 file missing a side is `damaged`; a v3 file is `newer-version`.
- [x] `SCHEMA_VERSION` remains `1`.
- [x] `npm test` and `npm run typecheck` pass.

---

## 4. Category writes with a side (contract cutover)

**Goal:** Adding a category asks where it can be used; renaming and re-siding
use one `updateCategory` call; duplicate names are scoped by side overlap. In
the same change, `Category.side` becomes required everywhere, so every
producer and caller is migrated and no later ticket works against an optional
field.

**Blocked by:** 1, 2, 3. This is the atomic cutover: the type cannot become
required until seed, boot migration, and backup parsing all produce a side,
and the ledger API cannot take a side until the add form can supply one.

**Spec:** §4.3, §5.4–5.6, §5.5 interface, §6.1 Add, §6.4, §7 uniqueness rows,
§8.5.1–8.5.12, §8.10 Categories 3–5 and 12, §8.11.

**Files:** `src/domain/types.ts`, `src/data/ledgerShared.ts`,
`src/data/ledgerCategories.ts`, `src/data/ledger.ts`,
`src/app/labels.ts`, `src/app/choiceGroup.tsx`,
`src/app/screens/CategoriesScreen.tsx`,
`src/app/screens/CategoriesScreen.test.tsx`, `src/data/ledger.test.ts`,
`src/app/screens/HomeScreen.test.tsx`,
`src/app/screens/IncomeScreen.test.tsx`, `src/app/App.test.tsx`.

**Build**

- Add `CategoryInput { name; side }`.
- Add `invalid-category-side` and `category-side-mismatch` to
  `LedgerErrorCode`; add `existingCategorySide?: CategorySide` as the fourth
  `LedgerError` constructor parameter. Ticket 8 wires the mismatch check and
  its field-error copy; the code exists here so the shared error contract
  lands in one place.
- Implement `requireUniqueCategoryName(name, side, exceptId?)` with the name
  key + `sidesOverlap` rule across active and archived rows. The duplicate
  message names the **existing** row’s side:
  - Expenses: `A category named “X” already exists for Expenses.`
  - Income: `… for Income.`
  - Both: `… for both expenses and income.`
- Implement `addCategory(input)` as §5.6: validate name, validate side,
  uniqueness, add `{ id: crypto.randomUUID(), name: trimmed, side, archived:
  false }`.
- Replace `renameCategory` with `updateCategory(id, input)`: read row, validate
  name and side, uniqueness excluding self, update `{ name, side }`. Remove
  `renameCategory` from `Ledger` and from `data/ledger` re-exports; there is no
  alias.
- Keep `listCategories` ordering unchanged: active first, name ascending, id
  ascending. Each row now carries a required side.
- Make `Category.side` required in `domain/types`. Update every remaining
  producer and fixture: seed (already), boot migration (already), backup
  parser (already), `addCategory`, and direct test fixtures. Ticket 3 already
  added sides to the backup fixtures; update any remaining `Category` literal
  in `App.test.tsx` and elsewhere.
- Add `CATEGORY_SIDE_LABELS` and `CATEGORY_SIDE_OPTIONS` to `app/labels.ts`.
  Widen `ChoiceGroup.options` to `readonly { id: string; label: string }[]`.
- Categories screen add form:
  - add an **Available for** `ChoiceGroup` fieldset, default Expenses;
  - submit `ledger.addCategory({ name, side })`;
  - on success clear the name, keep the side, focus the name field;
  - map `invalid-category-side` and side-aware duplicate copy.
- Categories screen edit form: call `ledger.updateCategory(id, { name:
  draftName, side: category.side })`. Do not add a side control yet; ticket 5
  owns that. The **Rename** label and **Save** button stay.
- Update the mechanical test call sites listed in §8.11: every
  `addCategory(name)` becomes `addCategory({ name, side })`; every
  `renameCategory(id, name)` becomes `updateCategory(id, { name, side })`;
  category row assertions include `side`; direct `db.categories.add` /
  `bulkAdd` fixtures gain a side.

**Tests** — Spec §8.5 cases 1–12 and §8.10 Categories 3–5 and 12:

1. `addCategory` trims, stores the side, and sets `archived: false`.
2. Invalid name, invalid side, and missing side produce the expected code.
3. Duplicate within the same side produces `duplicate-category-name` with
   `existingCategoryName` and `existingCategorySide`.
4. Duplicate against a both category produces the both message fields.
5. The same name on non-overlapping sides creates two rows with different ids.
6. An archived category still blocks its name on an overlapping side.
7. `updateCategory` renames, re-sides, and allows changing only the
   capitalisation of its own name.
8. `updateCategory` refuses a duplicate on an overlapping side and names the
   existing side.
9. `updateCategory` refuses an unknown id.
10. A side change with history succeeds at the ledger layer; no entry changes.
11. `setCategoryArchived` behavior and unknown-id error stay green.
12. `listCategories` ordering is unchanged and each row carries a side.
13. The add form defaults to Expenses; a group action is not required yet.
14. Adding with a side stores it; the name clears, the side stays, and focus
    returns to the name field.
15. Duplicate copy names the existing side; the same name on the other side is
    allowed.
16. Stale-row errors and Escape cancel keep their existing behavior.
17. All existing ledger and screen tests that call the old category API are
    updated, not deleted.

**Acceptance**

- [x] Every category has a required side in the type and in storage.
- [x] `addCategory` takes a side; the add form asks for it.
- [x] Duplicate names are scoped by side overlap and the message names the
      existing side.
- [x] `renameCategory` is gone; every caller uses `updateCategory`.
- [x] No temporary hardcoded side remains in the screen.
- [x] `npm test` and `npm run typecheck` pass.

---

## 5. Change a category’s side with a warning

**Goal:** Editing a category can change its side. If the change stops offering
a side that history uses, the screen names the entry count and asks for
confirmation; Cancel returns to the form with its draft; Save anyway writes
once and leaves entries untouched.

**Blocked by:** 4.

**Spec:** §4.4, §5.7 `categoryUsage`, §6.1 Edit and Warning, §7 warning rows,
§8.5.13, §8.10 Categories 6–9 and 13.

**Files:** `src/data/ledgerCategories.ts`, `src/data/ledgerShared.ts`,
`src/data/ledger.ts`, `src/app/screens/CategoriesScreen.tsx`,
`src/app/screens/CategoriesScreen.test.tsx`, `src/styles.css`.

**Build**

- Add `CategoryUsage { expenseEntries; incomeEntries }`; re-export it from
  `data/ledger`.
- Implement `categoryUsage(id)`: one `r` transaction over categories and
  entries; missing row is `unknown-category`; count both kinds by
  `categoryId`; ignore transfers and openings; no side filter.
- Edit form gains the **Available for** `ChoiceGroup` selected to the row’s
  side.
- On Save, read usage, then compute `removedUsedSide(current, next, usage)`
  exactly as §6.1. `null` writes directly; otherwise show the warning.
- Warning is a `role="group"` with `aria-label="Confirm category side change"`
  inside the editing row. Copy names the count and the singular/plural
  correctly. **Cancel** is focused, returns to the form, and keeps the draft.
  **Save anyway** calls `updateCategory`; on `LedgerError`, close the warning,
  keep the form, and set the edit error.
- The ledger does not enforce the warning. A direct `updateCategory` side
  change is allowed.
- A rename-only change and a change that only adds a side never warn.

**Tests** — Spec §8.5.13 and §8.10 Categories 6–9 and 13:

1. `categoryUsage` counts expense and income entries separately, ignores
   transfers/openings, returns zeros for unused, and throws `unknown-category`
   for a missing row.
2. Editing name and side saves directly when no used side is removed.
3. Editing a side that removes a used side shows the warning with the count.
4. Cancel returns to the form with the draft; Save anyway updates.
5. A side change that removes no used side does not warn.
6. A rename without a side change does not warn.
7. The warning moves focus to Cancel.
8. The ledger still allows a side change with history when called directly.

**Acceptance**

- [x] The edit form can change the side.
- [x] The warning appears only when a used side stops being offered.
- [x] The warning names the entry count and moves focus to Cancel.
- [x] Cancel keeps the draft; Save anyway writes once.
- [x] Entries and reports are unchanged after a side change.
- [x] `npm test` and `npm run typecheck` pass.

---

## 6. Group the Categories screen by side

**Goal:** The Categories screen groups active categories under Expenses,
Income, and Both, and archived categories under Archived. A both-category
appears once. Each group has an add action that starts the form on that side.
Rows announce their side.

**Blocked by:** 4. Sequence after 5 because both tickets edit the same screen
and its tests; the semantic gate is 4.

**Spec:** §6.1 Grouping, Rows and accessibility, Add group actions; §7
grouping rows; §8.10 Categories 1–2, 10, 13.

**Files:** `src/app/screens/CategoriesScreen.tsx`,
`src/app/screens/CategoriesScreen.test.tsx`, `src/styles.css`.

**Build**

- Build the three active groups from `!archived` filtered by exact side, plus
  Archived when non-empty.
- Always render the three active groups, even when empty. Render Archived only
  when `archived.length > 0`.
- A both-category appears once under Both; an archived both-category appears
  once under Archived.
- Within a group, keep `listCategories` order.
- Each group is a `<section aria-labelledby>` with an `<h2>` and a
  `<ul aria-labelledby>`.
- Group add action: visible **Add**, accessible name **Add expense category**,
  **Add income category**, or **Add both category**; click sets the add side,
  clears the add error, and focuses the name field.
- Active row: name plus a visually hidden `{sideLabel} category`, then
  **Rename** and **Archive**. Archived row: name, visible **Archived**,
  visible side label, then **Rename** and **Unarchive**.
- Archive/unarchive moves the row between groups and leaves history.
- Add `.visually-hidden` if it is still absent.

**Tests** — Spec §8.10 Categories 1–2, 10, 13:

1. Three active groups render, including empty ones; Archived renders only
   when non-empty.
2. A both-category appears once under Both; an archived both-category appears
   once under Archived with its side.
3. A group add action presets that side and focuses the name field.
4. Archiving/unarchiving moves the row between groups and leaves history.
5. Group headings, the side fieldset, and the row side announcement are
   present.
6. Existing add, edit, warning, and archive tests stay green.

**Acceptance**

- [x] Active categories are grouped by side; Both is one group, not a
      duplicate.
- [x] Archived renders only when non-empty and shows the side.
- [x] Group add actions preset the side and focus the name field.
- [x] Rows announce their side.
- [x] `npm test` and `npm run typecheck` pass.

---

## 7. Add suggested categories on demand

**Goal:** An existing ledger missing some suggested categories shows an
**Add suggested categories (N)** action. Pressing it adds only the missing
rows, announces the result politely, and disappears. Running it twice adds
nothing.

**Blocked by:** 4. Sequence after 6 because both tickets edit the same screen
and its tests; the semantic gate is 4.

**Spec:** §4.5, §5.7 suggested reads and writes, §6.1 Suggested action, §7
suggested rows, §8.8, §8.10 Categories 11.

**Files:** `src/data/ledgerCategories.ts`, `src/data/ledgerShared.ts`,
`src/data/ledger.ts`, `src/app/screens/CategoriesScreen.tsx`,
`src/app/screens/CategoriesScreen.test.tsx`, `src/styles.css`.

**Build**

- Add `listMissingSuggestedCategories()`: one `r` transaction over categories;
  return missing rows in seed order as copies.
- Add `addSuggestedCategories()`: one `rw` transaction; re-read inside;
  recompute missing; `bulkAdd` only missing rows with `archived: false`; return
  the added rows in seed order; return `[]` when none.
- Shared private `missingSuggestedCategories(categories)`: a row is missing
  when no category has its id **and** no category with an overlapping side has
  the same name key. Never rename, re-side, archive, unarchive, or overwrite.
- Screen: live query for missing; action visible only when the list is defined
  and non-empty; label with the count; disabled while running; on success
  announce `Added N suggested category/categories.` in a `<p role="status">`;
  on zero announce `No suggested categories to add.`; on error announce the
  retry copy. The live query removes the action.

**Tests** — Spec §8.8 cases 1–10 and §8.10 Categories 11:

1. A fresh install has no missing suggestions.
2. An existing ledger missing the income set returns the four rows in seed
   order.
3. `addSuggestedCategories` adds only the missing rows and returns them.
4. A second run returns `[]` and adds nothing.
5. A renamed or archived suggestion counts as present by id.
6. A suggestion whose name is held by an overlapping side is skipped.
7. A suggestion whose name is held only by the non-overlapping side is added.
8. Existing rows are not renamed, re-sided, archived, or unarchived.
9. An id collision with a user category counts as present.
10. A stale missing-list read cannot create a duplicate; the write recomputes
    inside its transaction.
11. The screen shows the count, adds, announces the result, and removes the
    action; a stale second click announces zero.

**Acceptance**

- [x] Missing suggestions are listed in seed order.
- [x] The action adds only missing rows and is idempotent.
- [x] Renamed, archived, and overlapping-name suggestions are not recreated.
- [x] The result is a polite status, not an alert.
- [x] `npm test` and `npm run typecheck` pass.

---

## 8. Entry writes reject side-mismatched categories

**Goal:** A new expense cannot use an income-only category, a new income
cannot use an expense-only category, and both kinds accept a both-category.
Correcting an entry may keep its stored category even when it is archived or
no longer offered; any other choice must be active and offered.

**Blocked by:** 4.

**Spec:** §4.6 steps 8–9, §4.7, §5.4 `category-side-mismatch`, §5.8, §7 entry
rows, §8.6, §8.9, §8.11 income fixtures.

**Files:** `src/data/ledgerEntryWrite.ts`, `src/data/ledgerEntries.ts`,
`src/data/ledgerShared.ts`, `src/app/entryFieldErrors.ts`,
`src/data/ledger.test.ts`, `src/app/screens/HomeScreen.test.tsx`,
`src/app/screens/IncomeScreen.test.tsx`, `src/app/screens/IncomeEditor.test.tsx`,
`src/app/screens/AddIncomeScreen.test.tsx`,
`src/app/screens/AddExpenseScreen.test.tsx`, `src/app/App.test.tsx`.

**Build**

- Rename `EntryWriteOptions.allowArchivedCategoryId` to
  `allowStoredCategoryId`.
- In `requireEntryFields`, after the existing category lookup:
  - compute `stored = category.id === options?.allowStoredCategoryId`;
  - keep the archive check first and unchanged;
  - then reject `!sideOffers(category.side, draft.kind)` unless `stored`, with
    `category-side-mismatch` and the kind-specific message.
- `addExpense` and `addIncome` pass no options.
- `updateExpense` and `updateIncome` pass
  `{ allowStoredCategoryId: existing.categoryId }`.
- Add `entryFieldErrors('category-side-mismatch')` →
  `{ category: 'That category is not available for this entry. Choose another.' }`.
  The code itself is declared in ticket 4.
- Transfers and openings return before the category branch; no check runs.
- Update income fixtures per §8.11: every `addIncome`/`updateIncome` call uses
  an income category (`cat_income_other`, `cat_income_salary`, or a both
  category). `cat_other` is now expense-only. Direct `db.entries.add`
  history/list fixtures may keep `cat_other`.
- No report, list, balance, or transfer behavior changes.

**Tests** — Spec §8.6 cases 1–11 and §8.9 cases 1–5:

1. `addExpense` rejects an income-only category with
   `category-side-mismatch`.
2. `addIncome` rejects an expense-only category.
3. Both kinds accept a both-category.
4. `addExpense` still rejects an archived category with `archived-category`
   (archive check first).
5. `addExpense` still rejects a missing category with `unknown-category`.
6. `updateExpense` keeps a side-mismatched stored category when the input uses
   the same id.
7. `updateExpense` switching to another side-mismatched category is refused.
8. `updateIncome` has the symmetric cases.
9. `updateExpense` keeps an archived stored category; another archived
   category is still refused.
10. Transfers and openings are unaffected; no category check runs.
11. `entryFieldErrors` maps `category-side-mismatch` to the category field.
12. An expense whose category is now income-only still appears in
    `monthSummary` and `categoryEntries`; an income whose category is now
    expense-only still appears in `listIncome`.
13. Home totals are unchanged after a side change; balances and transfers are
    unchanged.
14. All income fixture call sites are updated; no test is deleted without a
    replacement.

**Acceptance**

- [x] New entries require an active category offered for their kind.
- [x] Both categories work for both kinds.
- [x] Corrections keep their stored category regardless of archive or side.
- [x] Any other archived or side-mismatched choice is refused.
- [x] Reports, lists, balances, and transfers are unchanged.
- [x] `npm test` and `npm run typecheck` pass.

---

## 9. Recent categories and the category picker component

**Goal:** The ledger returns up to five recent categories per kind, newest by
entry date. A presentational `CategoryPicker` renders recent chips, the
selected chip when it is not recent, and an **All categories** disclosure with
the specified labels and focus behavior. It does not call the ledger.

**Blocked by:** 4.

**Spec:** §4.9, §5.7 `listRecentCategories`, §6.2, §6.5 picker styles, §7
picker rows, §8.7, §10.

**Files:** `src/data/ledgerCategories.ts`, `src/data/ledgerShared.ts`,
`src/data/ledger.ts`, `src/app/categoryPicker.tsx` (new), `src/app/labels.ts`,
`src/styles.css`. The picker has no dedicated test file; its behavior is
covered through the form screen tests added in tickets 10 and 11.

**Build**

- Implement `listRecentCategories(kind)`: one `r` transaction over entries and
  categories; sort by date desc, id desc; walk entries of the kind; skip
  missing/archived/side-mismatched; first occurrence per id; stop at five; no
  limit parameter.
- Add the picker props from §6.2. It receives already-ordered `categories`
  (available rows, stored row appended in correction) and `recentCategories`.
- Implement the derived lists exactly: `byId`, `recent` filtered and sliced,
  `selected`, `selectedIsRecent`, `selectedChip`, `shownIds`, `hasMore`.
- Implement the collapsed markup, chip, and option from §6.2. Chips carry an
  exact `aria-label` with the side plus visually hidden side text; options use
  an exact `aria-label` and a visible side label.
- Implement the `expanded` / `pendingFocusId` state machine, the open-focus
  effect, the post-selection focus effect, and Escape handling. No focus trap,
  no history entry, no scroll lock, no outside-click close.
- Add the picker CSS from §6.5, including 44px targets and wrapping at 320px.
- Add `.visually-hidden` if ticket 6 has not already added it.

**Tests** — Spec §8.7 cases 1–9; picker behavior is exercised through the
form screen tests in tickets 10–11:

1. Recents return at most five, newest by date then id.
2. Per-side order; a both-category is independent for expense and income.
3. Recents skip archived categories.
4. Recents skip side-mismatched categories.
5. Recents skip missing category ids.
6. A deleted entry drops its category; a corrected date reorders it.
7. A category used by several entries appears once, at its newest position.
8. Transfers and openings contribute nothing.
9. No history returns `[]`.
10. Selected-in-recents renders one chip, not two.
11. Selected-not-recent renders once above **Recent**.
12. **All categories** is hidden when every available category is already
    shown; it stays rendered while expanded.
13. The recent group and the All categories control are labelled; each
    chip/option accessible name includes the side.
14. Opening focuses the selected option or the first option; Escape closes and
    returns focus to the trigger; selecting closes and focuses the new chip.
15. An archived stored category renders `(archived)`.
16. The picker makes no ledger call and persists nothing.

**Acceptance**

- [x] Recents are per side, at most five, newest first, and exclude archived
      and side-mismatched rows.
- [x] The picker renders recent, selected-not-recent, and All categories
      without duplicates.
- [x] Focus and Escape follow §6.2.
- [x] Each category’s side is announced.
- [x] No horizontal overflow at 320px in the CSS contract.
- [x] `npm test` and `npm run typecheck` pass.

---

## 10. Wire the picker into expense and income add forms

**Goal:** Add expense offers only expense and both categories; add income
offers only income and both categories. Up to five recents are one tap away,
the remembered category is preselected only when it is active and offered, and
the side-specific empty state appears when nothing is available.

**Blocked by:** 8, 9.

**Spec:** §4.6, §6.3 Live queries, Available and picker lists, Add-mode gate,
Preselection, Form composition; §7 picker screen rows; §8.10 AddExpense 1–10
and AddIncome 1–5; §8.11 screen fixture changes.

**Files:** `src/app/entryEditor.tsx`, `src/app/categorizedEntryForm.tsx`,
`src/app/screens/AddExpenseScreen.test.tsx`,
`src/app/screens/AddIncomeScreen.test.tsx`, `src/styles.css`.

**Build**

- Add a `recentCategories` live query in `EntryEditor`; transfers resolve to
  `[]`. Include it in the loading gate.
- Compute `available` as active and `sideOffers(category.side, kind)`.
- In add mode, `pickerCategories` is exactly `available`.
- Replace the “every category is archived” gate with “no active category
  offered for this kind”. Keep it inside add mode. Use the side-specific copy
  from §6.3; the button remains **Categories**.
- `rememberedCategoryId` accepts the remembered id only when the category
  exists, is active, and is offered for the kind.
- `CategorizedEntryFields` takes `kind` and `recentCategories`, renders
  `CategoryPicker`, removes `archivedCategoryId`, and wires `onSelect` to
  `onCategoryChange` plus `onClearError('category')`.
- Keep amount → category → account → date order and the existing error
  wiring.
- Add any remaining picker spacing styles; do not change `#root`’s 32rem
  column.

**Tests** — Spec §8.10 AddExpense 1–10 and AddIncome 1–5:

1. Expense picker offers expense and both categories, never income-only.
2. Recents are at most five, newest first.
3. All categories shows the full active expense+both list, excluding
   archived.
4. A remembered expense category is pressed; an archived or side-invalid one
   is ignored.
5. A selected category that is not recent renders as the selected chip.
6. All categories is hidden when every available category is already shown.
7. Selecting a recent chip and selecting an All categories option both save
   the right id.
8. Opening All categories focuses the selected option or the first option;
   Escape returns focus to the trigger; selecting closes and focuses the chip.
9. The empty state names expenses and links to Categories; the zero-account
   gate still comes first.
10. The summary line and slice-9 remembering behavior stay green.
11. Income picker offers income and both categories, never expense-only.
12. A fresh install’s income list is Salary, Freelance, Gifts, Other income
    (plus any both category the user adds).
13. The remembered income category is used only when active and offered.
14. The income empty state names income.
15. Income summary and slice-9 behavior stay green.

**Acceptance**

- [x] Expense and income add forms offer only their side plus Both.
- [x] Recents and All categories work and save the chosen id.
- [x] Preselection ignores archived and side-invalid remembered ids.
- [x] The side-specific empty state appears only when no category is
      available.
- [x] Transfers still show no category picker.
- [x] `npm test` and `npm run typecheck` pass.

---

## 11. Correction with a stored category

**Goal:** Correcting an entry shows its saved category even when that category
is archived or no longer offered for the side. Saving it unchanged succeeds;
choosing another archived or side-mismatched category is refused with the
category field error.

**Blocked by:** 10.

**Spec:** §4.7, §6.3 Available and picker lists, Preselection, §7 correction
rows, §8.10 EntryEditor 1–7, §8.11 `IncomeEditor.test.tsx`.

**Files:** `src/app/entryEditor.tsx`, `src/app/categoryPicker.tsx` (only if
the archived suffix needs a wiring fix),
`src/app/screens/EntryEditorScreen.test.tsx`,
`src/app/screens/IncomeEditor.test.tsx`.

**Build**

- In edit mode, find the stored category; append it to the picker list only
  when it is not already available. It is appended last.
- The picker shows it as the selected chip, with `(archived)` when archived.
- Add mode is unchanged: `pickerCategories` is exactly `available`.
- A correction with no available category still renders the form with its
  stored category.
- Edit mode does not autofocus the amount, does not show the summary, and does
  not write either remembered id.
- The ledger exemption from ticket 8 makes saving the stored category
  unchanged succeed. Switching to another archived or side-mismatched
  category shows the category field error.
- Update `IncomeEditor.test.tsx` fixtures from the expense `Other` to
  `Other income`; direct `db.entries.add` history fixtures may keep
  `cat_other`.

**Tests** — Spec §8.10 EntryEditor 1–7:

1. A stored category that is now income-only is shown and selected in an
   expense correction; saving it unchanged succeeds.
2. All categories includes that stored category; other archived rows are
   excluded.
3. Switching to another side-mismatched category shows the category error.
4. A stored archived category is still shown and saved; another archived
   category is refused.
5. Recents are per kind in correction.
6. Edit mode still does not autofocus, summarize, or write a remembered id.
7. Picker focus and Escape behavior work in the correction form.
8. Existing archived-category and not-found tests stay green.

**Acceptance**

- [x] A correction always shows its stored category.
- [x] Saving the stored category unchanged succeeds even when archived or
      side-mismatched.
- [x] Any other archived or side-mismatched choice is refused in the form.
- [x] Edit mode still does not autofocus, summarize, or write a remembered id.
- [x] `npm test` and `npm run typecheck` pass.

---

## 12. Slice acceptance, manual verification, and docs

**Goal:** Prove the slice end to end: fresh install, upgrade, category
management, both pickers, correction, backup v2, and v1 restore. Record manual
evidence and its limits. Reconcile the spec and architecture notes with what
was built.

**Blocked by:** 1–11.

**Spec:** §8.12, §9, §10, §11; `docs/product/slices/slice-10-scope.md`.

**Files:** `src/data/ledger.test.ts`, `src/domain/backup.test.ts`,
`src/app/App.test.tsx`, `src/app/screens/AddExpenseScreen.test.tsx`,
`src/app/screens/AddIncomeScreen.test.tsx`,
`src/app/screens/EntryEditorScreen.test.tsx`,
`src/app/screens/CategoriesScreen.test.tsx`,
`src/app/screens/BackupScreen.test.tsx`,
`docs/agents/slice-10-build-handoff.md` (new),
`docs/product/backlog.md`, and the slice spec/architecture if a divergence is
found.

**Build**

- Add the cross-track cases not owned by one ticket:
  1. Fresh install → add an expense and an income on the correct sides →
     backup → restore → sides, entries, and totals match.
  2. Upgrade an existing ledger with expense-only, income-only, both, unused
     starter, and unused user categories → open both pickers → correct
     categories appear on the correct sides and home totals are unchanged.
  3. Change a category’s side with history → home, category entries, and the
     income list keep the entry and its category name.
  4. Archive a both category → it disappears from both pickers and appears
     once under Archived; unarchive returns it to Both.
  5. Suggested action on a ledger missing the income set → add → status →
     second run adds nothing.
  6. v1 backup restore → inferred sides → home report matches the old totals.
- Run the manual verification from Spec §9 at 390×844 and 1440×900, plus
  320px for no horizontal scroll. Check keyboard focus, screen-reader group
  and side announcements, and offline behavior.
- Record in `docs/agents/slice-10-build-handoff.md` what was checked, what was
  not, and any divergence. Update `docs/product/backlog.md`.
- Update the slice spec/architecture only where the build diverged; do not
  rewrite them to match incidental implementation choices.

**Acceptance**

- [x] All tickets 1–11 pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` pass.
- [x] Fresh install, upgrade, picker, correction, and backup/restore are
      covered by the suite; fresh install, both pickers, the side-change
      warning, and 320px were also checked in a browser.
- [x] Home totals and every existing report/list are unchanged for the same
      entries.
- [x] 320px has no horizontal scroll; keyboard focus and the accessibility
      tree pass. A real screen reader was not run in this session.
- [x] v1 and v2 backups restore as specified in tests; the genuine pre-change
      v1 file was restored at release on 2026-12-13 and passed.
- [x] `docs/agents/slice-10-build-handoff.md` records the manual evidence and
      its limits.
- [x] `docs/product/backlog.md` marks slice 10 done and records that no next
      slice is defined.
- [x] No deploy until ticket 12 passes.

---

## Existing tests that must change

| Existing test / assertion | File | Ticket | Becomes |
|---|---|---|---|
| `STARTER_CATEGORIES` import and nine-category seed count | `src/data/ledger.test.ts` | 1 | `SUGGESTED_CATEGORIES`, thirteen rows |
| Fresh-install category list | `src/data/ledger.test.ts`, `CategoriesScreen.test.tsx` | 1, 4 | Thirteen rows with sides; grouped later |
| `addCategory(name)` call sites | `src/data/ledger.test.ts` | 4 | `addCategory({ name, side })` |
| `renameCategory(id, name)` call sites | `ledger.test.ts`, `HomeScreen.test.tsx`, `IncomeScreen.test.tsx`, `App.test.tsx` | 4 | `updateCategory(id, { name, side })` |
| Duplicate-category message without a side | `ledger.test.ts`, `CategoriesScreen.test.tsx` | 4 | Message names the existing side |
| Category row equality assertions without `side` | `ledger.test.ts`, `backup.test.ts`, `CategoriesScreen.test.tsx` | 3, 4 | Include `side` |
| Direct `db.categories.add` / `bulkAdd` fixtures without `side` | `ledger.test.ts` | 4 | Add a side |
| Backup envelope version 1 | `backup.test.ts`, `BackupScreen.test.tsx` | 3 | Version 2; v1 fixtures test inference |
| `schemaVersion: 2` newer-version case | `backup.test.ts` | 3 | Use version 3 |
| Income helpers defaulting to `cat_other` | `ledger.test.ts`, `IncomeEditor.test.tsx`, `IncomeScreen.test.tsx`, `AddIncomeScreen.test.tsx`, `App.test.tsx` | 8, 11 | Use `cat_income_other` or another income/both category |
| Category button names without a side | `AddExpenseScreen.test.tsx`, `AddIncomeScreen.test.tsx`, `EntryEditorScreen.test.tsx`, `IncomeEditor.test.tsx` | 10, 11 | Side-aware accessible name or regex |
| Categories screen `Active` group | `CategoriesScreen.test.tsx` | 6 | Expenses / Income / Both / Archived |
| Rename-only edit form | `CategoriesScreen.test.tsx` | 5 | Edit form with side and warning |
| “Every category archived” empty state | `AddExpenseScreen.test.tsx`, `AddIncomeScreen.test.tsx` | 10 | “No category available for this side” copy |

No test is deleted without a replacement at the same seam. No existing
assertion is re-pinned to incidental behavior.

---

## Boundary decisions

1. **`Category.side` is optional in tickets 1–3 and required in ticket 4.**
   This is a deliberate expand–contract for a shared type. The alternative is
   one wide-refactor ticket that changes the type, seed, boot migration, backup
   v2, category writes, the Categories screen, and every fixture at once. I
   chose the split because ticket 4 would otherwise be the whole data layer.
   The intermediate commits are behavior-safe: no screen reads a side until
   ticket 4, and every row that exists after ticket 2 has a side. If you prefer
   one contract ticket, merge 1–4 and accept the larger session.
2. **Ticket 4 is the atomic API cutover.** `addCategory` cannot take a side
   before the add form can supply one, and the type cannot become required
   before backup parsing produces a side. I did not introduce a temporary
   hardcoded side in the screen. This is why ticket 4 also touches the add
   form and the mechanical test call sites.
3. **`categoryUsage` lands in ticket 5, not 4.** It exists only for the
   side-change warning; keeping it with its consumer avoids an unused ledger
   method between tickets. If you want the whole category read API in one
   ticket, move §8.5.13 into 4.
4. **Grouping (6) and the suggested action (7) are separate.** Both edit
   `CategoriesScreen` and its tests, so 7 is sequenced after 6 even though the
   suggested action does not semantically need grouping. Merging them is
   possible but makes one screen session noticeably larger.
5. **The picker component (9) is separate from its wiring (10).** Ticket 9 is
   not user-visible until 10; it is verified by component tests. This is a
   deliberate exception to “every ticket is a vertical slice” for session
   size. If you prefer strict vertical slices, merge 9 and 10 and expect a
   long session.
6. **Correction (11) is separate from add-form wiring (10).** Ticket 10 covers
   both add forms; ticket 11 covers the edit-only stored-category path. They
   share `entryEditor`, so 11 is blocked by 10.
7. **Income fixture migration belongs in ticket 8.** Once the side check is
   active, every `addIncome` test using `cat_other` fails. Landing the fixture
   change earlier would be inert; landing it later would break ticket 8. The
   mechanical change is listed in §8.11 and belongs to the ticket that turns
   the check on.
8. **Backup v2 lands before the contract cutover.** A required
   `Category.side` forces `parseCategory` to produce a side. A provisional
   parser default would silently defeat v1 inference, so ticket 3 must precede
   ticket 4.
9. **`renameCategory` is removed in ticket 4, not aliased.** The Categories
   screen’s row action stays **Rename**; the expanded form now changes name
   and side in one call. This is the spec’s resolved choice, not a new
   decision.
10. **No new ADR, route, Dexie version, or table.** `SCHEMA_VERSION` stays 1;
    `BACKUP_SCHEMA_VERSION` becomes 2 in ticket 3. If the build finds a reason
    to change a table or index, stop and revisit the architecture before
    writing code.

## Slice close-out checklist

- [x] All twelve tickets pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` are green.
- [x] Architecture, spec, and tickets reflect what was built.
- [x] `SCHEMA_VERSION` is `1`; `BACKUP_SCHEMA_VERSION` is `2`.
- [x] `docs/product/backlog.md` marks slice 10 done and records that no next
      slice is defined.
- [x] `docs/agents/slice-10-build-handoff.md` records the build, manual
      verification, and any divergence.
- [x] No deploy until ticket 12 passes.
