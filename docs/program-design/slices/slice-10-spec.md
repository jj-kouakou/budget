# Slice 10 Program Design Spec — Separate expense and income categories

- **Gate:** Slice Program Design (workflow step 5).
- **Status:** built, reviewed, and closed 2026-12-13; deployed 2026-12-13.
- **Sources:** `docs/product/slices/slice-10-scope.md`,
  `docs/architecture/slices/slice-10-architecture.md`,
  `docs/architecture/north-star.md`, `CONTEXT.md`, and the current `src/`
  code.
- **Endpoints:** none. The app is static files plus IndexedDB (ADR 0001,
  0005); `Ledger` is the whole application API. This slice adds no route, no
  network call, and no server-side validation.
- **Prototype:** one throwaway UI prototype,
  `prototype/category-picker.html`, rendered at a 320px phone column (318px
  of content) in a 360px viewport. It is deleted; nothing from it ships. What
  it settled is recorded in §6.2 and §12.

---

## 1. Problem Statement

The ledger has one flat category list shared by expenses and income. Adding
“Salary” puts it in the expense picker; adding another shopping category puts
it in the income picker. Slice 9 remembered the last category used for each
kind, but deliberately left the list shared — and deferred recent-first
ordering and an “All categories” choice because the list was about to grow.

The user gets paid, opens **Add income**, and has to scan expense categories
to find Salary. Later, at the store, **Add expense** offers Salary. The
category list no longer reflects what the user is recording, and the picker
gets slower as the list grows.

## 2. Solution

Every category carries a side — **Expenses**, **Income**, or **Both**. Entry
forms offer only the active categories available to their kind, with up to
five recent categories for that side, the current selection when it is not
recent, and an **All categories** disclosure for the rest. The Categories
screen groups active categories by side, adds a side choice to add and edit,
warns before a side change strands history, and offers the fixed suggested
sets additively. Existing ledgers classify their categories from entry
history at boot; no entry is rewritten, no category is renamed or archived,
and the home report is unchanged. A backup records each side; an old backup
still restores by inferring sides from its entries.

## 3. User Stories

### Separate the lists

1. As a user, I want every category to be for Expenses, Income, or Both, so
   that the list reflects how I use it.
2. As a user, I want the expense form to offer only expense and both
   categories, so that I never file an expense under Salary.
3. As a user, I want the income form to offer only income and both
   categories, so that I never file income under Groceries.
4. As a user, I want a transfer to keep asking for no category, so that
   moving money is not treated as spending or income.
5. As a user, I want a both-category to appear once under Both, so that the
   Categories screen does not show duplicates.
6. As a user, I want a both-category offered in both pickers, so that shared
   categories such as Other are one row, not two.

### Add, rename, archive

7. As a user, I want adding a category to ask where it can be used, so that
   it starts in the right list.
8. As a user, I want adding from a group to start on that group’s answer, so
   that I do not have to choose the side twice.
9. As a user, I want the add form to keep the chosen side after a successful
   add, so that I can add several income categories in a row.
10. As a user, I want the same name to exist once on each side, so that
    “Salary” can be an expense category and an income category at the same
    time.
11. As a user, I want a both-category to block its name on either side, so
    that it cannot create a duplicate inside a list.
12. As a user, I want two categories to be unable to share a name within the
    same list, so that the picker is unambiguous.
13. As a user, I want renaming to follow the same side-aware uniqueness rule,
    so that editing cannot create a duplicate.
14. As a user, I want an archived category to keep its name, so that
    unarchiving restores it without a conflict.
15. As a user, I want to change a category’s side later, so that my list can
    follow my life.
16. As a user, I want a warning before a side change stops offering a
    category that history uses, so that I understand what will happen.
17. As a user, I want the warning to name the number of entries, so that I
    can judge the change.
18. As a user, I want the warning’s Cancel to return to the form, so that I
    can adjust the change without losing it.
19. As a user, I want the entries to keep their category after a side change,
    so that past totals and lists do not change.
20. As a user, I want archiving to hide a category from the lists it belongs
    to but keep its history, so that I can retire a category safely.
21. As a user, I want an archived both-category hidden from both pickers, so
    that archiving means hidden everywhere.
22. As a user, I want unarchiving to return a category to its side’s group,
    so that the list is predictable.

### Keep existing history

23. As a user updating the app, I want categories used only by expenses to
    become Expenses, so that my spending list stays where it was.
24. As a user updating the app, I want categories used only by income to
    become Income, so that my income list is correct.
25. As a user updating the app, I want categories used by both to become
    Both, so that shared history stays available on both sides.
26. As a user updating the app, I want an unused original starter such as
    Housing to become Expenses, so that expense-shaped starters do not appear
    in income.
27. As a user updating the app, I want another unused category I created to
    become Both, so that it is not hidden from either picker.
28. As a user updating the app, I want no entry, name, archive flag, total, or
    setting to change, so that the update is safe.
29. As a user, I want the home report to stay exactly the same after the
    update, so that I can trust the number.
30. As a user, I want a category with expense history to stay in the home
    report after it stops being offered for expenses, so that history is not
    filtered by side.

### Start with sensible categories

31. As a new user, I want the nine expense starters I already know, so that
    the first expense is quick.
32. As a new user, I want Salary, Freelance, Gifts, and Other income, so that
    the first income is quick.
33. As an existing user, I want the app not to add categories silently, so
    that my list stays mine.
34. As an existing user, I want an **Add suggested categories** action when
    some are missing, so that I can opt in.
35. As an existing user, I want the action to add only missing suggestions, so
    that running it twice is safe.
36. As an existing user, I want a renamed or archived suggestion to count as
    present, so that the app does not recreate it.
37. As an existing user, I want a suggestion whose name is already held on an
    overlapping side to be skipped, so that no duplicate name appears.
38. As an existing user, I want the action never to rename, re-side, archive,
    or unarchive my categories, so that it cannot undo my work.

### Pick quickly

39. As a user, I want up to five recent categories for the side, newest
    first, so that the common choice is one tap away.
40. As a user, I want the last category used for that side preselected when
    it is still active and available, so that the common case is Add, Save.
41. As a user, I want an archived or side-invalid remembered category
    ignored, so that I am never offered a category I cannot use.
42. As a user, I want the selected category shown even when it is not recent,
    so that the current choice is never invisible.
43. As a user, I want **All categories** to open the full active list for the
    side, so that a category outside the recent five is still reachable.
44. As a user, I want **All categories** to include both-categories and
    exclude archived ones, so that the list matches what I can use.
45. As a user correcting an entry, I want the saved category shown even when
    it is archived or no longer offered for that side, so that I can keep it.
46. As a user correcting an entry, I want another archived or side-mismatched
    category refused, so that I cannot create an invalid new choice.
47. As a user, I want the picker to add no horizontal scroll at 320px, so
    that the phone layout stays usable.
48. As a user, I want the picker no taller than the old chip wall, so that
    the category choice does not add scrolling before it.

### Accessibility

49. As a screen-reader user, I want each category’s side announced, so that
    “Salary, Income category” is distinguishable from “Salary, Expenses
    category”.
50. As a screen-reader user, I want the recent group and the All categories
    control labelled, so that the picker structure is clear.
51. As a keyboard user, I want opening All categories to focus the selected
    option or the first option, so that I can continue without a pointer.
52. As a keyboard user, I want Escape to close All categories and return
    focus to its trigger, so that I am not trapped.
53. As a keyboard user, I want selecting an option to close the list and focus
    the new chip, so that my place is preserved.
54. As a screen-reader user, I want the Categories groups labelled and the
    side control a fieldset, so that the form is understandable.
55. As a screen-reader user, I want the side-change warning to move focus to
    Cancel, so that I can back out safely.
56. As a screen-reader user, I want the suggested-categories result announced
    politely, so that it does not interrupt me.

### Data safety

57. As a user, I want a backup to include each category’s side, so that a
    restore is exact.
58. As a user, I want an old backup to restore with sides inferred from its
    entries, so that my existing files are not stranded.
59. As a user, I want an older app to refuse a new backup with its existing
    “newer version” message, so that it cannot silently lose the sides.
60. As a user, I want the remembered expense and income categories to survive
    the database migration, so that the quick path still works.
61. As a user, I want the remembered categories to stay out of backups, so
    that restoring does not carry device state.
62. As a user, I want the app to work offline, so that nothing about this
    change introduces a network dependency.

## 4. Seams and Call Stacks

### 4.1 Seams

| Module | Responsibility in this slice |
|---|---|
| `domain/types` | Adds `CategorySide`, `CategorizedEntryKind`, `SuggestedCategory`; `Category.side` becomes required. |
| `domain/categories` (new) | Pure side algebra, use map, inference, original-starter ids. Imports no Dexie. |
| `data/seed` | Exports `SUGGESTED_CATEGORIES` (nine expense + four income). `STARTER_CATEGORIES` is removed, not aliased. |
| `data/ledgerShared` | Adds `CategoryInput`, `CategoryUsage`, two error codes, `existingCategorySide`; updates the `Ledger` interface. |
| `data/ledgerCategories` | Owns category writes, uniqueness, usage, recents, and the suggested action. |
| `data/ledgerEntryWrite` | Owns side-aware entry validation and the stored-category exemption. |
| `data/ledger` | Wires the boot migration and fresh-install seeding. |
| `data/ledgerBackup` | No structural change; carries `side` through read and restore. |
| `domain/backup` | Adds `BACKUP_SCHEMA_VERSION = 2` and the v1 → v2 migration. |
| `app/categoryPicker` (new) | Presentational picker: recent chips, selected chip, All categories disclosure, labels, focus. No query and no ledger call. |
| `app/categorizedEntryForm` | Composes the picker; keeps amount → category → account → date and the error wiring. |
| `app/entryEditor` | Supplies available and recent lists, resolves preselection, appends the stored category in correction. |
| `app/screens/CategoriesScreen` | Owns grouping, add/edit forms, the warning confirmation, and the suggested action. |
| `app/labels` | Adds the three side labels and the side-option list. |
| `styles.css` | Picker, group, warning, and utility styles; no change to `#root`’s 32rem column. |

No new dependency. No new adapter. `Ledger` remains the single seam. Tests
cross it exactly as the screens do.

### 4.2 Boot and migration

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | `main.tsx` boot | `createLedger(db)` | Builds the ledger API. |
| 2 | boot | `ledger.initialize()` | Runs before the first render. |
| 3 | `initialize` | `db.transaction('rw', settings, categories, entries, …)` | One transaction covers the first-run branch and the migration. |
| 4 | transaction | `db.settings.get('app')` | Missing settings means a fresh install. |
| 5 | first-run branch | `db.settings.add({ id: 'app', currency: 'CAD', currencyExponent: 2 })` | Existing defaults. |
| 6 | first-run branch | `SUGGESTED_CATEGORIES` loop | Adds each missing id as `{ ...suggested, archived: false }`; 13 rows on a clean install. |
| 7 | existing branch | `migrateCategorySides(db)` | Classifies rows that lack a valid side. |
| 8 | migration | `db.categories.toArray()` | Reads through `StoredCategoryRow[]` (side optional/unknown). |
| 9 | migration | fast path | If every row has a valid side, return without reading entries. |
| 10 | migration | `db.entries.toArray()` | One read, only when at least one row needs a side. |
| 11 | migration | `collectCategoryUse(entries)` | Shared pure use map. |
| 12 | migration | `db.categories.update(id, { side })` | Writes only the side; no entry, name, or archive write. |

The transaction includes `entries` even in the first-run branch. The first-run
branch returns before the migration; an existing ledger never seeds
suggestions implicitly.

### 4.3 Add a category

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user fills name, picks a side, submits | `CategoriesScreen.addCategory` | Form submit. |
| 2 | screen | `ledger.addCategory({ name, side })` | One call. |
| 3 | ledger | `db.transaction('rw', db.categories, …)` | Category-only write. |
| 4 | transaction | `requireCategoryName(name)` | Trim and 1–60 check. |
| 5 | transaction | `isCategorySide(input.side)` | Invalid → `invalid-category-side`. |
| 6 | transaction | `requireUniqueCategoryName(name, side)` | Name key + side overlap across all rows, active and archived. |
| 7 | transaction | `db.categories.add(row)` | New id, `archived: false`. |
| 8 | ledger | return row | Screen clears the name, keeps the side, focuses the name field. |

### 4.4 Edit a category, with the side-change warning

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user edits name/side, presses Save | `CategoriesScreen.saveEdit` | Form submit. |
| 2 | screen | `ledger.categoryUsage(id)` | Counts both kinds from history. |
| 3 | screen | `removedUsedSide(currentSide, nextSide, usage)` | Pure local decision; `null` means no warning. |
| 4a | no warning | `ledger.updateCategory(id, input)` | Writes name and side. |
| 4b | warning | `setWarning({ id, name, input, usage, removedKind })` | Renders the confirmation and focuses Cancel. |
| 5b | user confirms | `ledger.updateCategory(id, input)` | The ledger does not re-check history; the screen owns the warning. |
| 6b | user cancels | `setWarning(null)` | Returns to the edit form with its draft intact. |
| 7 | ledger | `db.transaction('rw', db.categories, …)` | Read row, validate, uniqueness excluding self, update `{ name, side }`. |

The ledger deliberately does **not** enforce the warning. A stale screen or a
direct ledger call may change a side with history; the warning is product
copy, not a write rule. This keeps a stale confirmation from blocking a
legitimate change.

### 4.5 Add suggested categories

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | screen render | `useLiveQuery(() => ledger.listMissingSuggestedCategories())` | Returns the missing suggestions in seed order. |
| 2 | user presses the action | `ledger.addSuggestedCategories()` | One call. |
| 3 | ledger | `db.transaction('rw', db.categories, …)` | Re-reads inside the transaction. |
| 4 | transaction | `missingSuggestedCategories(categories)` | Id presence + name overlap. |
| 5 | transaction | `db.categories.bulkAdd(rows)` | Only the missing rows; each `archived: false`. |
| 6 | ledger | return added rows | Screen announces the count; the live query removes the action. |

### 4.6 Add an expense with the side-aware picker

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | route `#/add` | `AddExpenseScreen` → `EntryEditor(kind='expense', mode='add')` | Existing route. |
| 2 | editor | `listAccounts`, `listCategories`, `getSettings`, `listRecentCategories('expense')` | Live queries. |
| 3 | editor | `rememberedCategoryId('expense', 'add', …)` | Last expense category only if active and offered. |
| 4 | form | `CategorizedEntryFields` → `CategoryPicker` | Recents, selected chip, All categories. |
| 5 | user selects a chip or an option | `onCategoryChange(id)` | Clears the category error. |
| 6 | user saves | `ledger.addExpense(input)` | One call. |
| 7 | ledger | transaction `rw` accounts, categories, entries, settings | Existing transaction shape. |
| 8 | transaction | `createEntry` → `requireEntryFields` | Amount, date, account, category, archive, side. |
| 9 | transaction | `db.entries.add(entry)` | One entry. |
| 10 | transaction | `db.settings.put({ ...settings, lastAccountId, lastExpenseCategoryId })` | Slice 9 behavior preserved. |
| 11 | screen | `onSaved` → home month | Existing navigation. |

### 4.7 Correct an entry with a stored category

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | route `#/entry/<id>` | `EntryEditor(kind='expense', mode='edit')` | Existing route. |
| 2 | editor | `getEntry`, `listCategories`, `listRecentCategories('expense')` | Live queries. |
| 3 | editor | append the stored category | Only when it is not in the available list. |
| 4 | picker | selected chip | Shows the stored category, with “(archived)” when archived. |
| 5 | user saves unchanged | `ledger.updateExpense(id, input)` | One call. |
| 6 | ledger | `requireEntryFields(…, { allowStoredCategoryId: existing.categoryId })` | The stored category is exempt from archive and side checks. |
| 7 | user switches to another side-mismatched category | same call | `category-side-mismatch`; the field error appears. |
| 8 | user switches to another archived category | same call | `archived-category`; the archive check stays first. |

`updateIncome` is identical with `kind='income'`. Transfers and openings never
reach the category branch.

### 4.8 Backup export and restore

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | Backup screen | `ledger.readBackupData()` | Categories include `side`. |
| 2 | screen | `createBackupFile(data, now)` | `schemaVersion: 2`; categories sorted by id. |
| 3 | screen | `serializeBackup(file)` | JSON text. |
| 4 | restore | `parseBackupFile(text)` | Version check first. |
| 5 | parser | `MIGRATIONS[1]` when the file is v1 | Infers sides from raw entries; keeps a valid embedded side. |
| 6 | parser | `parseData` → `parseCategory` | v2 requires a valid side; missing/invalid is `damaged`. |
| 7 | screen | `ledger.restoreBackup(data)` | Clears and bulk-adds; restored categories keep their side. |

### 4.9 Recent categories read

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | editor | `ledger.listRecentCategories(kind)` | One read per kind. |
| 2 | ledger | transaction `r` entries, categories | No write. |
| 3 | ledger | sort entries by date desc, id desc | Same deterministic order as the lists. |
| 4 | ledger | walk entries of the kind | Resolve, skip missing/archived/side-mismatched, first occurrence wins. |
| 5 | ledger | stop at five | Product rule, not a caller parameter. |
| 6 | picker | filter against available ids, slice five | Defensive; the ledger already did it. |

## 5. Data Contract

### 5.1 Domain types

```ts
export type CategorySide = 'expense' | 'income' | 'both';
export type CategorizedEntryKind = 'expense' | 'income';

export interface Category {
  id: string;
  name: string;
  side: CategorySide;
  archived: boolean;
}

export interface SuggestedCategory {
  id: string;
  name: string;
  side: CategorySide;
}
```

`Category.side` is required everywhere except the boot migration’s local read
type. `SuggestedCategory` has no `archived` field; it is not a ledger row
until it is added.

### 5.2 Pure category module

`src/domain/categories.ts`:

```ts
export interface CategoryUse {
  expense: boolean;
  income: boolean;
}

export interface CategoryUseSource {
  kind?: unknown;
  categoryId?: unknown;
}

export function isCategorySide(value: unknown): value is CategorySide;
export function sideOffers(
  side: CategorySide,
  kind: CategorizedEntryKind,
): boolean;
export function sidesOverlap(
  left: CategorySide,
  right: CategorySide,
): boolean;
export function collectCategoryUse(
  entries: readonly CategoryUseSource[],
): Map<string, CategoryUse>;
export function inferCategorySide(
  use: CategoryUse | undefined,
  originalStarter: boolean,
): CategorySide;
export function isOriginalStarterCategory(id: string): boolean;
export const ORIGINAL_STARTER_CATEGORY_IDS: Readonly<Record<string, true>>;
```

Semantics:

- `isCategorySide` is true for exactly `'expense'`, `'income'`, `'both'`.
- `sideOffers(side, kind)` is `side === 'both' || side === kind`.
- `sidesOverlap(left, right)` is
  `left === 'both' || right === 'both' || left === right`.
- `collectCategoryUse` walks the supplied rows once. It counts only rows
  whose `kind` is `'expense'` or `'income'` and whose `categoryId` is a
  non-empty string. It marks the corresponding flag and returns a
  `Map<categoryId, CategoryUse>`. It ignores transfers, openings, and rows
  without a category. It accepts both stored `Entry[]` and raw backup objects,
  which is why `CategoryUseSource` is structural.
- `inferCategorySide(use, originalStarter)`:
  - both flags true → `'both'`;
  - expense only → `'expense'`;
  - income only → `'income'`;
  - no use → `originalStarter ? 'expense' : 'both'`.
- `ORIGINAL_STARTER_CATEGORY_IDS` is a frozen record keyed by the nine ids,
  not a `Set`. Membership is `=== true`. This is a representation refinement
  of the architecture’s `.has(id)` pseudocode; the classification is
  identical. The nine ids are `cat_groceries`, `cat_eating_out`,
  `cat_transport`, `cat_housing`, `cat_bills`, `cat_shopping`, `cat_health`,
  `cat_fun`, `cat_other`.
- `isOriginalStarterCategory(id)` is
  `ORIGINAL_STARTER_CATEGORY_IDS[id] === true`. The income suggestions are not
  starters.

### 5.3 Suggested sets

`src/data/seed.ts` exports exactly this order:

```ts
export const SUGGESTED_CATEGORIES: readonly SuggestedCategory[] = [
  { id: 'cat_groceries', name: 'Groceries', side: 'expense' },
  { id: 'cat_eating_out', name: 'Eating out', side: 'expense' },
  { id: 'cat_transport', name: 'Transport', side: 'expense' },
  { id: 'cat_housing', name: 'Housing', side: 'expense' },
  { id: 'cat_bills', name: 'Bills', side: 'expense' },
  { id: 'cat_shopping', name: 'Shopping', side: 'expense' },
  { id: 'cat_health', name: 'Health', side: 'expense' },
  { id: 'cat_fun', name: 'Fun', side: 'expense' },
  { id: 'cat_other', name: 'Other', side: 'expense' },
  { id: 'cat_income_salary', name: 'Salary', side: 'income' },
  { id: 'cat_income_freelance', name: 'Freelance', side: 'income' },
  { id: 'cat_income_gifts', name: 'Gifts', side: 'income' },
  { id: 'cat_income_other', name: 'Other income', side: 'income' },
];
```

The old `STARTER_CATEGORIES` name is removed, not aliased. Seed order is the
order used by `listMissingSuggestedCategories` and by the fresh-install loop.

### 5.4 Ledger shared types and errors

```ts
export interface CategoryInput {
  name: string;
  side: CategorySide;
}

export interface CategoryUsage {
  expenseEntries: number;
  incomeEntries: number;
}
```

`LedgerErrorCode` gains:

```ts
| 'invalid-category-side'   // not Expenses, Income, or Both
| 'category-side-mismatch'  // category not offered for this entry kind
```

`LedgerError` gains a fourth constructor parameter beside
`existingCategoryName`:

```ts
constructor(
  readonly code: LedgerErrorCode,
  message: string,
  readonly existingCategoryName?: string,
  readonly existingCategorySide?: CategorySide,
)
```

Exact messages:

| Code | Message |
|---|---|
| `invalid-category-side` | `Choose Expenses, Income, or Both.` |
| `category-side-mismatch` | `That category is not available for expenses. Choose another.` / `… for income. …` |
| `duplicate-category-name` (existing expense) | `A category named “Salary” already exists for Expenses.` |
| `duplicate-category-name` (existing income) | `A category named “Salary” already exists for Income.` |
| `duplicate-category-name` (existing both) | `A category named “Salary” already exists for both expenses and income.` |

The duplicate message names the **existing** row’s side, not the new input’s
side. `entryFieldErrors('category-side-mismatch')` returns
`{ category: 'That category is not available for this entry. Choose another.' }`.

### 5.5 Ledger interface

```ts
export interface Ledger {
  initialize(): Promise<void>;
  listAccounts(): Promise<Account[]>;
  listAccountBalances(): Promise<AccountBalanceListItem[]>;
  addAccount(input: AddAccountInput): Promise<Account>;
  setOpeningBalance(accountId: string, amountMinor: number | null): Promise<void>;
  renameAccount(id: string, name: string): Promise<void>;
  listCategories(): Promise<Category[]>;
  addCategory(input: CategoryInput): Promise<Category>;
  updateCategory(id: string, input: CategoryInput): Promise<void>;
  setCategoryArchived(id: string, archived: boolean): Promise<void>;
  listRecentCategories(kind: CategorizedEntryKind): Promise<Category[]>;
  categoryUsage(id: string): Promise<CategoryUsage>;
  listMissingSuggestedCategories(): Promise<SuggestedCategory[]>;
  addSuggestedCategories(): Promise<Category[]>;
  addExpense(input: CategorizedEntryInput): Promise<Entry>;
  updateExpense(id: string, input: CategorizedEntryInput): Promise<Entry>;
  deleteExpense(id: string): Promise<Entry>;
  listTransfers(): Promise<TransferListItem[]>;
  addTransfer(input: TransferInput): Promise<Entry>;
  updateTransfer(id: string, input: TransferInput): Promise<Entry>;
  deleteTransfer(id: string): Promise<Entry>;
  listIncome(): Promise<IncomeListItem[]>;
  addIncome(input: CategorizedEntryInput): Promise<Entry>;
  updateIncome(id: string, input: CategorizedEntryInput): Promise<Entry>;
  deleteIncome(id: string): Promise<Entry>;
  getEntry(id: string): Promise<Entry | null>;
  categoryEntries(month: MonthKey, categoryId: string): Promise<CategoryEntries>;
  monthSummary(month: MonthKey): Promise<MonthSummary>;
  getSettings(): Promise<Settings>;
  readBackupData(): Promise<BackupData>;
  restoreBackup(data: BackupData): Promise<void>;
  markBackupSaved(at: string): Promise<void>;
}
```

`renameCategory` is removed. Its only production caller is the Categories
screen, which now changes name and side in one call. There is no alias.

`listCategories()` keeps its signature and its slice-4 ordering: active first,
then name ascending, then id ascending. The ledger does not sort by side; the
screen groups and the picker filters.

`data/ledger.ts` re-exports `CategoryInput` and `CategoryUsage` beside the
existing public types, so UI modules keep importing only `data/ledger`
(`pj-ledger-seam`). `CategorySide` and `CategorizedEntryKind` stay in
`domain/types`.

### 5.6 Category writes

`requireUniqueCategoryName(name, side, exceptId?)` is private to
`data/ledgerCategories`:

1. Read all categories, active and archived.
2. Compute `key = categoryNameKey(name)`.
3. Find the first row where `row.id !== exceptId`,
   `categoryNameKey(row.name) === key`, and
   `sidesOverlap(row.side, side)`.
4. If found, throw `duplicate-category-name` with the row’s name and side.

`addCategory(input)` runs one `rw` transaction over `categories`:

1. `requireCategoryName(input.name)`.
2. `if (!isCategorySide(input.side))` → `invalid-category-side`.
3. `requireUniqueCategoryName(trimmed, input.side)`.
4. Add `{ id: crypto.randomUUID(), name: trimmed, side: input.side, archived: false }`.
5. Return the row.

`updateCategory(id, input)` runs one `rw` transaction over `categories`:

1. Read the row; missing → `unknown-category`.
2. `requireCategoryName` and `isCategorySide` as above.
3. `requireUniqueCategoryName(trimmed, input.side, id)`.
4. `db.categories.update(id, { name: trimmed, side: input.side })`.
5. Return `void`.

No entry is read or written. A side change with history is allowed at the
ledger layer; the warning is a screen concern.

`setCategoryArchived(id, archived)` is unchanged. It reads the row, returns
early when the flag already matches, and otherwise updates only `archived`.

### 5.7 Category reads

`categoryUsage(id)` runs one `r` transaction over `categories` and `entries`:

1. Read the category; missing → `unknown-category`.
2. Scan entries once. For each entry with `categoryId === id`, increment
   `expenseEntries` for `kind === 'expense'` and `incomeEntries` for
   `kind === 'income'`. Ignore transfers and openings.
3. Return both counts. No side filter; the counts describe history.

`listRecentCategories(kind)` runs one `r` transaction over `entries` and
`categories`:

1. Read categories into a `Map<id, Category>`.
2. Read entries, then sort by `date` descending, then `id` descending
   (lexicographic; `YYYY-MM-DD` and UUID/string ids).
3. Walk the sorted entries. Skip entries whose `kind` is not `kind`; skip
   entries without a `categoryId`; resolve the category; skip when missing,
   archived, or `!sideOffers(category.side, kind)`; keep the first occurrence
   of each id.
4. Stop when five categories have been collected.
5. Return them in recency order.

Properties:

- Recents are per side. A both-category used by an expense is recent for
  expenses; its income use is ordered independently.
- A deleted entry no longer contributes. A corrected date moves the category.
- Archived and side-mismatched categories are never recent, even when their
  history is newer.
- The result is at most five; fewer are returned when fewer are valid.
- No limit parameter. Five is the product rule.

`listMissingSuggestedCategories()` runs one `r` transaction over
`categories`, reads all rows, and returns
`missingSuggestedCategories(rows).map((suggested) => ({ ...suggested }))` in
seed order.

`missingSuggestedCategories(categories)` is the shared private helper:

1. Build the set of existing ids.
2. For each suggested row, it is missing when:
   - no category has its id, **and**
   - no category with `sidesOverlap(category.side, suggested.side)` has the
     same `categoryNameKey`.
3. Return the missing rows in seed order.

`addSuggestedCategories()` runs one `rw` transaction over `categories`:

1. Read all categories inside the transaction.
2. Compute the missing rows with the same helper.
3. If none, return `[]`.
4. `bulkAdd` each as `{ ...suggested, archived: false }`.
5. Return the added `Category[]` in seed order.

It never renames, re-sides, archives, unarchives, or overwrites an existing
id. Running it again adds nothing.

### 5.8 Entry validation

```ts
export interface EntryWriteOptions {
  allowStoredCategoryId?: string;
}
```

`requireEntryFields` keeps its existing order and grows the side check behind
the same exemption:

```ts
const category = await db.categories.get(draft.categoryId);
if (!category) {
  throw new LedgerError(
    'unknown-category',
    'That category no longer exists. Choose another.',
  );
}
const stored = category.id === options?.allowStoredCategoryId;
if (category.archived && !stored) {
  throw new LedgerError(
    'archived-category',
    'That category is archived. Choose another.',
  );
}
if (!sideOffers(category.side, draft.kind) && !stored) {
  throw new LedgerError(
    'category-side-mismatch',
    `That category is not available for ${
      draft.kind === 'expense' ? 'expenses' : 'income'
    }. Choose another.`,
  );
}
```

- The archive check stays first, preserving its existing message.
- `draft.kind` is narrowed to `'expense' | 'income'` at this point; transfers
  and openings return earlier.
- `addExpense` and `addIncome` pass no options: the category must be active
  and offered.
- `updateExpense` and `updateIncome` pass
  `{ allowStoredCategoryId: existing.categoryId }`. The entry’s own category
  stays valid even when archived or no longer offered. Switching to any other
  category still requires active and offered.
- `createEntry` remains the single insert helper; the check lives before it.
- Transfers and openings never reach the category branch.

### 5.9 Boot migration

`src/data/ledger.ts`:

```ts
await db.transaction(
  'rw',
  db.settings,
  db.categories,
  db.entries,
  async () => {
    const settings = await db.settings.get('app');
    if (!settings) {
      await db.settings.add({
        id: 'app',
        currency: 'CAD',
        currencyExponent: 2,
      });
      for (const suggested of SUGGESTED_CATEGORIES) {
        if (!(await db.categories.get(suggested.id))) {
          await db.categories.add({ ...suggested, archived: false });
        }
      }
      return;
    }
    await migrateCategorySides(db);
  },
);
```

`migrateCategorySides(db)`:

```ts
type StoredCategoryRow = {
  id: string;
  name: string;
  archived: boolean;
  side?: unknown;
};

async function migrateCategorySides(db: BudgetDatabase): Promise<void> {
  const rows: StoredCategoryRow[] = await db.categories.toArray();
  if (rows.every((row) => isCategorySide(row.side))) {
    return;
  }
  const entries = await db.entries.toArray();
  const use = collectCategoryUse(entries);
  for (const row of rows) {
    if (isCategorySide(row.side)) {
      continue;
    }
    const side = inferCategorySide(
      use.get(row.id),
      isOriginalStarterCategory(row.id),
    );
    await db.categories.update(row.id, { side });
  }
}
```

Properties:

- One `rw` transaction over `settings`, `categories`, and `entries`.
- No entry write, name change, archive change, or new category.
- Rows with a valid side are untouched; a second run writes nothing.
- A database written by an older cached app after the migration — a category
  row with no `side` — is classified on the next boot by the same rule.
- `lastExpenseCategoryId` and `lastIncomeCategoryId` are not read or written.
- The migration reads categories through `StoredCategoryRow`; the stored
  `Category` type still requires `side` everywhere else.
- If `db.categories.update` returns 0 (row removed concurrently), ignore it.
  The single-tab assumption makes this a corruption edge, not a flow.

### 5.10 Backup v2

`BACKUP_SCHEMA_VERSION = 2`.

`parseCategory` requires a valid side:

```ts
const { id, name, side, archived } = value;
if (!isNonEmptyString(id) || !isNonEmptyString(name)) {
  fail('damaged');
}
if (!isCategorySide(side)) {
  fail('damaged');
}
if (typeof archived !== 'boolean') {
  fail('damaged');
}
return { id, name, side, archived };
```

`MIGRATIONS[1] = migrateV1ToV2`:

```ts
function migrateV1ToV2(data: unknown): unknown {
  if (!isObject(data)) {
    return data;
  }
  if (!Array.isArray(data.entries) || !Array.isArray(data.categories)) {
    return data;
  }
  const use = collectCategoryUse(data.entries.filter(isObject));
  const categories = data.categories.map((value) => {
    if (!isObject(value)) {
      return value;
    }
    if (isCategorySide(value.side)) {
      return value;
    }
    if (typeof value.id !== 'string') {
      return value;
    }
    return {
      ...value,
      side: inferCategorySide(
        use.get(value.id),
        isOriginalStarterCategory(value.id),
      ),
    };
  });
  return { ...data, categories };
}
```

Rules:

- If the raw data is not an object, or `entries` or `categories` is not an
  array, return it unchanged. `parseData` reports `damaged`; the migration
  never throws its own error.
- Only raw entries that are objects with a non-empty string `categoryId` and
  `kind` `'expense'` or `'income'` contribute to the use map.
- A raw category with a valid embedded side is kept exactly. This matters
  because an older app exports a v1 file by copying its stored rows: after
  this app migrates a database, an older cached app’s `readBackupData` still
  carries `side` even though its type does not name it. Re-inferring would
  silently undo a user’s side change.
- A raw category without a valid side gets
  `inferCategorySide(use.get(id), isOriginalStarterCategory(id))`.
- Entries, accounts, and settings pass through untouched.
- `createBackupFile`, `readBackupData`, and `restoreBackup` need no structural
  change; the category object already carries the field. `restoreBackup`
  clears and bulk-adds, so a restored category is the row that was saved.

Compatibility:

- A v1 file without sides restores: categories are inferred from its entries.
- A v2 file restores the sides exactly.
- An older app reads `schemaVersion: 2` and fails with its existing
  `newer-version` message before parsing data.
- A v2 file missing or carrying an invalid side is `damaged`.
- A v3 file reports `newer-version`.

## 6. UI Contract

### 6.1 Categories screen

#### State model

```ts
const categories = useLiveQuery(() => ledger.listCategories(), [ledger]);
const missing = useLiveQuery(
  () => ledger.listMissingSuggestedCategories(),
  [ledger],
);

const [addName, setAddName] = useState('');
const [addSide, setAddSide] = useState<CategorySide>('expense');
const [adding, setAdding] = useState(false);
const [addError, setAddError] = useState<string | null>(null);
const [addStatus, setAddStatus] = useState<string | null>(null);
const addNameRef = useRef<HTMLInputElement>(null);

const [editingId, setEditingId] = useState<string | null>(null);
const [editName, setEditName] = useState('');
const [editSide, setEditSide] = useState<CategorySide>('expense');
const [savingEdit, setSavingEdit] = useState(false);
const [editError, setEditError] = useState<string | null>(null);
const [warning, setWarning] = useState<{
  id: string;
  name: string;
  input: CategoryInput;
  usage: CategoryUsage;
  removedKind: CategorizedEntryKind;
} | null>(null);
const editSaveRef = useRef<HTMLButtonElement>(null);
const warningCancelRef = useRef<HTMLButtonElement>(null);

const [archivingId, setArchivingId] = useState<string | null>(null);
const [archiveError, setArchiveError] = useState<string | null>(null);
const [suggesting, setSuggesting] = useState(false);
```

`categories === undefined` renders the existing `Loading…`. `missing` being
`undefined` simply hides the suggested action; it does not block the screen.

#### Grouping

```ts
const active = categories.filter((category) => !category.archived);
const archived = categories.filter((category) => category.archived);
const groups = [
  { key: 'expense', title: 'Expenses', rows: active.filter((c) => c.side === 'expense') },
  { key: 'income', title: 'Income', rows: active.filter((c) => c.side === 'income') },
  { key: 'both', title: 'Both', rows: active.filter((c) => c.side === 'both') },
];
```

- The three active groups always render, even when empty.
- **Archived** renders only when `archived.length > 0`.
- A both-category appears once, under **Both**.
- An archived both-category appears once, under **Archived**.
- Within a group, rows keep `listCategories` order (name ascending, then id).
- Each group is a `<section aria-labelledby={headingId}>` with an `<h2
  id={headingId}>` and a `<ul aria-labelledby={headingId}>`.

#### Add

- The add form stays at the bottom of the screen, as today.
- Fields: **Category name** input, **Available for** `ChoiceGroup` with
  options Expenses / Income / Both, submit **Add category**.
- Default `addSide` is `'expense'` on arrival.
- Each active group heading has an add action:
  - visible text **Add**;
  - accessible name **Add expense category**, **Add income category**, or
    **Add both category**;
  - click sets `addSide` to that group’s side, clears `addError`, and focuses
    `addNameRef.current`.
- On submit:
  1. guard `adding`;
  2. `setAdding(true)`, clear `addError`;
  3. `await ledger.addCategory({ name: addName, side: addSide })`;
  4. on success: `setAddName('')`, keep `addSide`, focus the name field;
  5. on `LedgerError`: map the code to copy, keep the draft;
  6. finally clear `adding`.
- A successful add does not clear `addSide`, so several income categories can
  be added in a row.
- The add form’s error is a `role="alert"` paragraph.

#### Edit

- Clicking **Rename** on a row sets `editingId`, `editName` to the row’s name,
  `editSide` to the row’s side, and clears `editError`.
- The row action keeps the label **Rename**, even though the expanded form now
  also changes the side. The scope says renaming and archiving work as they do
  now; **Rename** is the user’s naming action, and changing it to **Edit**
  would churn existing copy and tests without adding a behavior. The form’s
  save button stays **Save**.
- The row expands to a form with:
  - name input `aria-label={`Rename ${category.name}`}`, maxLength 60;
  - **Available for** `ChoiceGroup` selected to `editSide`;
  - **Save** and **Cancel**;
  - Escape cancels.
- On Save:
  1. guard `savingEdit` and `editingId`;
  2. `const usage = await ledger.categoryUsage(editingId)`; a missing row
     throws `unknown-category`, shown as the existing stale-row message;
  3. find the current row in `categories`; if missing, let the error path
     handle it;
  4. `const removedKind = removedUsedSide(current.side, editSide, usage)`;
  5. if `removedKind === null`, call `ledger.updateCategory(editingId, {
     name: editName, side: editSide })` and close the form;
  6. otherwise set `warning` and focus `warningCancelRef.current`.
- `removedUsedSide`:

```ts
function removedUsedSide(
  current: CategorySide,
  next: CategorySide,
  usage: CategoryUsage,
): CategorizedEntryKind | null {
  if (
    sideOffers(current, 'expense') &&
    !sideOffers(next, 'expense') &&
    usage.expenseEntries > 0
  ) {
    return 'expense';
  }
  if (
    sideOffers(current, 'income') &&
    !sideOffers(next, 'income') &&
    usage.incomeEntries > 0
  ) {
    return 'income';
  }
  return null;
}
```

At most one kind can be removed by a valid side change. A change that only
adds a side, or renames without changing the side, never warns.

#### Warning

- Rendered inside the editing row, as a `role="group"` with
  `aria-label="Confirm category side change"`.
- Copy, for a removed expense side:

  > “Groceries” has 3 expense entries. They keep their category and stay in
  > your list and report, but “Groceries” will no longer be offered for new
  > expenses.

  For income, replace `expense entries` with `income entries` and `expenses`
  with `income`. Singular uses `1 expense entry` and `It keeps its category
  and stays…`.
- Buttons: **Cancel** (focused, ref `warningCancelRef`) and **Save anyway**.
- Cancel: `setWarning(null)`, focus `editSaveRef.current`; the edit draft is
  unchanged.
- Save anyway: call `ledger.updateCategory(warning.id, warning.input)`. On
  success close the warning and the edit form. On `LedgerError`, close the
  warning, keep the edit form, and set `editError`.
- The warning is not a `window.confirm`, not a dialog, and has no history
  entry.

#### Archive / unarchive

- Unchanged calls to `ledger.setCategoryArchived(id, archived)`.
- Archive hides the row from its side’s picker and moves it to **Archived**.
- Unarchive returns it to its side’s active group.
- An archived both-category is hidden from both pickers.
- Errors remain a `role="alert"` paragraph.

#### Suggested action

- Visible only when `missing !== undefined && missing.length > 0`.
- Label: `Add suggested categories (${missing.length})`.
- Disabled while `suggesting`.
- Click:
  1. `setSuggesting(true)`, clear `addStatus`;
  2. `const added = await ledger.addSuggestedCategories()`;
  3. `setAddStatus(added.length === 0 ? 'No suggested categories to add.' :
     `Added ${added.length} suggested ${added.length === 1 ? 'category' :
     'categories'}.`)`;
  4. on error: `setAddStatus('Could not add suggested categories. Try again.')`;
  5. finally clear `suggesting`.
- The status line is `<p role="status">`, not an alert.
- The live query removes the action after a successful add.

#### Rows and accessibility

- Active row: `<span className="category-name">{name}</span>` plus a visually
  hidden `<span>{sideLabel} category</span>`, then **Rename** and **Archive**
  buttons. The hidden span makes the row’s accessible text include the side.
- Archived row: name, visible `<span className="category-state">Archived</span>`,
  visible `<span className="category-side">{sideLabel}</span>`, then
  **Rename** and **Unarchive**.
- **Rename** and **Archive/Unarchive** keep their existing accessible names
  (`Rename`, `Archive`, `Unarchive`); the row context carries the category
  name and side.
- The side control is a `ChoiceGroup` fieldset with legend **Available for**.
- The warning moves focus to Cancel.
- The suggested result is a polite status.

### 6.2 Category picker

#### Props

```ts
export interface CategoryPickerProps {
  idPrefix: 'expense' | 'entry' | 'income';
  kind: CategorizedEntryKind;
  categories: Category[];
  recentCategories: Category[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  errorId?: string;
  error?: string;
}
```

- `categories` is the available list for the kind, plus the stored category
  in correction when it is not already available. It is already ordered:
  available rows in `listCategories` order, stored row appended last.
- `recentCategories` is the ledger’s recent list for the kind, newest first.
- The picker has no query, no ledger call, and no persistence.

#### Derived display lists

```ts
const byId = new Map(categories.map((category) => [category.id, category]));
const recent = recentCategories
  .filter((category) => byId.has(category.id))
  .slice(0, 5);
const selected =
  selectedId === null ? null : (byId.get(selectedId) ?? null);
const selectedIsRecent =
  selected !== null && recent.some((category) => category.id === selected.id);
const selectedChip = selected !== null && !selectedIsRecent ? selected : null;
const shownIds = new Set([
  ...recent.map((category) => category.id),
  ...(selectedChip === null ? [] : [selectedChip.id]),
]);
const hasMore = categories.some((category) => !shownIds.has(category.id));
```

- A selected category that is already in the recent row is not rendered
  twice.
- A selected category that is not recent renders once, above the **Recent**
  group, as a pressed chip.
- `hasMore` controls the **All categories** trigger. Once expanded, the
  trigger stays rendered so it can close even if every category is shown.

#### Collapsed markup

```tsx
<fieldset className="field category-picker" aria-describedby={errorId}>
  <legend>Category</legend>

  {selectedChip ? (
    <div className="category-picker-chips">
      {chip(selectedChip)}
    </div>
  ) : null}

  {recent.length > 0 ? (
    <div
      role="group"
      aria-labelledby={`${idPrefix}-category-recent`}
    >
      <h3 id={`${idPrefix}-category-recent`} className="category-picker-heading">
        Recent
      </h3>
      <div className="category-picker-chips">
        {recent.map(chip)}
      </div>
    </div>
  ) : null}

  {hasMore || expanded ? (
    <button
      ref={triggerRef}
      type="button"
      className="category-picker-all"
      aria-expanded={expanded}
      aria-controls={`${idPrefix}-category-list`}
      onClick={() => setExpanded((value) => !value)}
    >
      All categories
    </button>
  ) : null}

  {expanded ? (
    <div
      id={`${idPrefix}-category-list`}
      ref={listRef}
      role="group"
      aria-label="All categories"
      className="category-picker-list"
      onKeyDown={onListKeyDown}
    >
      {categories.map(option)}
    </div>
  ) : null}

  {error ? (
    <p id={errorId} className="field-error">
      {error}
    </p>
  ) : null}
</fieldset>
```

`chip(category)`:

```tsx
<button
  type="button"
  data-category-id={category.id}
  ref={(node) => {
    if (node === null) {
      chipRefs.current.delete(category.id);
    } else {
      chipRefs.current.set(category.id, node);
    }
  }}
  aria-pressed={selectedId === category.id}
  className="category-chip"
  onClick={() => select(category.id)}
>
  {category.name}
  {category.archived ? ' (archived)' : ''}
  <span className="visually-hidden">
    , {CATEGORY_SIDE_LABELS[category.side]} category
  </span>
</button>
```

`option(category)`:

```tsx
<button
  type="button"
  data-category-id={category.id}
  aria-pressed={selectedId === category.id}
  aria-label={`${category.name}${category.archived ? ' (archived)' : ''}, ${
    CATEGORY_SIDE_LABELS[category.side]
  } category`}
  className="category-option"
  onClick={() => select(category.id)}
>
  <span>
    {category.name}
    {category.archived ? ' (archived)' : ''}
  </span>
  <span className="category-side">
    {CATEGORY_SIDE_LABELS[category.side]}
  </span>
</button>
```

- Chips carry the side in visually hidden text, so their accessible name is
  exactly `Groceries, Expenses category`. The chip also carries an explicit
  `aria-label` with the same text: Chromium joins the hidden text node with a
  space, so a hidden-text-only name rendered as `Groceries , Expenses
  category`. The label keeps the accessible name exact without changing the
  visible chip.
- Options show the side visibly and override the accessible name with
  `aria-label`, so it is exactly `Groceries, Expenses category` without the
  visible side being read twice.
- The selected chip and the recent chips use `aria-pressed`.
- The archived suffix appears only on the stored archived category, because
  every other archived row is excluded from `categories`.
- `select(id)` is the one selection path:

```ts
function select(id: string) {
  onSelect(id);
  setExpanded(false);
  setPendingFocusId(id);
}
```

- `onListKeyDown` is the one keyboard path:

```ts
function onListKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Escape') {
    return;
  }
  event.preventDefault();
  setExpanded(false);
  triggerRef.current?.focus();
}
```

#### State machine

```ts
const [expanded, setExpanded] = useState(false);
const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
```

| Event | Guard | Action | Next state |
|---|---|---|---|
| Trigger click, closed | `hasMore` or already expanded | `setExpanded(true)` | `expanded = true`; effect focuses the selected option, else the first option |
| Trigger click, open | — | `setExpanded(false)` | `expanded = false`; focus stays on the trigger |
| Option click | — | `onSelect(id)`, `setExpanded(false)`, `setPendingFocusId(id)` | collapsed; effect focuses the chip with that id |
| Escape in list | `expanded` | `preventDefault`, `setExpanded(false)`, focus trigger | collapsed; focus on **All categories** |
| Outside click | — | no handler | stays open |
| Route/form unmount | — | React unmount | no cleanup needed |

- Opening focus effect:

```ts
useEffect(() => {
  if (!expanded) {
    return;
  }
  const list = listRef.current;
  const target =
    list?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
    list?.querySelector<HTMLButtonElement>('button');
  target?.focus();
}, [expanded]);
```

- Post-selection focus effect:

```ts
useEffect(() => {
  if (expanded || pendingFocusId === null) {
    return;
  }
  chipRefs.current.get(pendingFocusId)?.focus();
  setPendingFocusId(null);
}, [expanded, pendingFocusId]);
```

- There is no focus trap. It is an inline disclosure, not a dialog.
- There is no history entry, no scroll lock, and no phone-back behavior.
- There is no outside-click close; the user closes with the trigger, Escape, or
  a selection. This avoids a document listener and keeps the disclosure
  predictable.

#### Accessibility summary

- Fieldset legend **Category**; error described by `aria-describedby`.
- Recent group: `role="group"` labelled by a visible **Recent** heading.
- All categories trigger: **All categories**, `aria-expanded`,
  `aria-controls`.
- Expanded list: `role="group"` labelled **All categories**.
- Each chip/option accessible name includes the side.
- Focus rules above.

### 6.3 Entry editor

#### Live queries

```ts
const recentCategories = useLiveQuery(
  () =>
    kind === 'transfer'
      ? Promise.resolve([] as Category[])
      : ledger.listRecentCategories(kind),
  [ledger, kind],
);
```

The loading gate includes `recentCategories === undefined`.

#### Available and picker lists

```ts
const available = categories.filter(
  (category) => !category.archived && sideOffers(category.side, kind),
);
const storedCategory =
  entry?.categoryId === undefined
    ? undefined
    : categories.find((category) => category.id === entry.categoryId);
const pickerCategories =
  mode === 'edit' &&
  storedCategory !== undefined &&
  !available.some((category) => category.id === storedCategory.id)
    ? [...available, storedCategory]
    : available;
```

- The stored category is appended only in correction, and only when it is not
  already available.
- In add mode, `pickerCategories` is exactly the available list.
- The picker receives `pickerCategories` and `recentCategories`.

#### Add-mode gate

Replace “every category is archived” with “no category is active and offered
for this kind”:

```ts
if (
  kind !== 'transfer' &&
  !categories.some(
    (category) => !category.archived && sideOffers(category.side, kind),
  )
) {
  return <CategoriesEmpty kind={kind} />;
}
```

The gate stays inside `if (mode === 'add')`. A correction with no available
category still renders the form with its stored category.

Empty-state copy:

- Expense: `There is no category available for expenses. Add an expense
  category, or change a category's side, in Categories.`
- Income: `There is no category available for income. Add an income category,
  or change a category's side, in Categories.`

The button remains **Categories** and navigates to `#/categories`.

#### Preselection

```ts
function rememberedCategoryId(
  kind: CategorizedEntryKind,
  mode: 'add' | 'edit',
  entry: Entry | null,
  settings: Settings,
  categories: Category[],
): string | null {
  if (mode === 'edit') {
    return entry?.categoryId ?? null;
  }
  const remembered =
    kind === 'expense'
      ? settings.lastExpenseCategoryId
      : settings.lastIncomeCategoryId;
  if (remembered === undefined) {
    return null;
  }
  const category = categories.find((candidate) => candidate.id === remembered);
  return category !== undefined &&
    !category.archived &&
    sideOffers(category.side, kind)
    ? remembered
    : null;
}
```

- A valid remembered category is selected even when it is not in the recent
  row; the picker renders it as the selected chip.
- The remembered id is the last category **added** for the side, as slice 9
  defined it. Recents are ordered by entry date. A backdated add or a removed
  entry can make the preselection differ from the first recent chip; the
  picker shows both truthfully.
- Correction does not write either remembered id.

#### Form composition

`CategorizedEntryFields` keeps amount → category → account → date and the
existing error wiring. Its category field becomes `CategoryPicker`.

New/changed props:

```ts
kind: CategorizedEntryKind;
recentCategories: Category[];
```

`archivedCategoryId` is removed; the picker uses `category.archived` for the
suffix. `categories` is the picker list, not the full list. `onSelect` calls
`onCategoryChange(id)` and `onClearError('category')`.

### 6.4 Labels and copy

`app/labels.ts`:

```ts
export const CATEGORY_SIDE_LABELS: Record<CategorySide, string> = {
  expense: 'Expenses',
  income: 'Income',
  both: 'Both',
};

export const CATEGORY_SIDE_OPTIONS: readonly {
  id: CategorySide;
  label: string;
}[] = [
  { id: 'expense', label: 'Expenses' },
  { id: 'income', label: 'Income' },
  { id: 'both', label: 'Both' },
];
```

The duplicate-message phrase for **Both** is the lowercase
`both expenses and income`; the other two use the labels above.

`ChoiceGroup`’s `options` prop widens from a mutable array to
`readonly { id: string; label: string }[]`, so `CATEGORY_SIDE_OPTIONS` can be
passed directly. Its `onSelect` still receives a `string`; the add and edit
handlers guard with `isCategorySide(id)` before setting `CategorySide` state,
so no cast is needed.

### 6.5 Styling contract

Classes:

| Class | Purpose |
|---|---|
| `.category-picker` | Fieldset spacing; no horizontal overflow |
| `.category-picker-chips` | Flex wrap, 0.5rem gap |
| `.category-picker-heading` | Small uppercase muted **Recent** heading |
| `.category-picker-all` | Full-width, rounded, left-aligned trigger, min-height 44px |
| `.category-picker-list` | Vertical flex column, 0.35rem gap |
| `.category-option` | Full-width rounded row, min-height 44px, name + side |
| `.category-side` | Muted small side label |
| `.category-warning` | Warning group spacing and emphasis |
| `.category-group-add` | Small group-heading add action |
| `.visually-hidden` | Standard visually-hidden utility (add if absent) |

Rules:

- `.category-picker-chips` wraps; no chip is wider than the column.
- `.category-picker-all`, `.category-option`, and `.category-chip` keep a
  minimum 44px tap target.
- The picker has no separate scroll container and no search box.
- At 320px the chips wrap to multiple rows, the expanded list is vertical,
  and there is no horizontal scroll.
- The picker is no taller than the old chip wall; it removes the full active
  list from the collapsed state.
- `#root` keeps its 32rem maximum width; no laptop layout.
- Dark mode follows the existing palette; no new color system.

## 7. Edge Cases

| Case | Result |
|---|---|
| Fresh install | 13 categories: nine expense starters and Salary, Freelance, Gifts, Other income; no both categories |
| Existing ledger, category used only by expenses | `expense` |
| Existing ledger, category used only by income | `income` |
| Existing ledger, category used by both | `both` |
| Existing ledger, unused `cat_housing` | `expense` |
| Existing ledger, unused user-created category | `both` |
| Migration runs twice | Second run writes nothing; ids, names, archive flags, entries, and settings unchanged |
| Row already has a valid side | Untouched, even when history disagrees |
| Older cached app adds a category after migration | Next boot infers it by use; unused becomes `both` |
| Existing ledger with no settings row | Fresh-install branch seeds 13; no migration |
| Existing ledger with settings but no categories | Migration fast-path returns; no seeding |
| Add expense “Salary” while income “Salary” exists | Allowed; two rows, one per list |
| Add both “Salary” while either side has “Salary” | Refused; message names the existing side |
| Add “Salary” while an archived income “Salary” exists | Refused; archived rows hold their name |
| Rename to a name used only by the other side | Allowed |
| Rename to a name used by an overlapping side | Refused; message names the existing side |
| Rename only the capitalisation of its own name | Allowed; self id excluded |
| Change a both category to expense with income history | Warning; confirm keeps the income entries labelled and in the income list; the category stops being offered for income |
| Change an expense category to income with expense history | Warning; home report and category list unchanged; the category stops being offered for expenses |
| Change a side that has no entries | Saves directly; no warning |
| Rename without changing the side | Saves directly; no warning |
| Warning Cancel | No write; edit draft intact; focus returns to Save |
| Warning Save anyway | One `updateCategory`; entries untouched |
| Correct an expense whose category is now income-only | Stored category shown and selected; saving it unchanged succeeds |
| Correct an expense and choose a different income-only category | Refused with `category-side-mismatch` |
| Correct an expense whose category is archived | Stored category allowed; another archived category refused |
| Archive a both category | Hidden from both pickers; still under Archived; unarchive returns it to Both |
| Add expense when only income categories are active | Side-specific empty state with a Categories link |
| Add income when only expense categories are active | Side-specific empty state with a Categories link |
| Seven categories used for expenses | Five most recently used by entry date are shown; the rest are under All categories |
| Both category used by expense and income | Recent independently for each side |
| Last-used category archived or side-invalid | No preselection |
| Last-used category valid but absent from recents | Preselected and rendered as the selected chip |
| Last entry for a category removed | The category drops out of the recent row; a remembered id still selects it because the row exists and is valid |
| Selected category is already in recents | One chip, in its recency position; no duplicate selected chip |
| Selected category is not in recents | Selected chip above Recent; recents follow |
| All categories in correction | Includes the stored category even when archived or side-mismatched; excludes other archived rows |
| One available category, already shown | No All categories trigger; the selected or recent chip is the only control |
| No recents and no selection | All categories is the only control |
| All categories open, then an option selected | List closes; focus moves to the new chip |
| Escape in All categories | List closes; focus returns to the trigger |
| Outside click while All categories is open | Stays open; no document listener |
| The category list becomes empty while All categories is open | The trigger remains rendered so it can close; the list renders no options; the form still shows the category error if the selection is missing |
| The category list is empty in add mode | The add gate prevents the form; no picker is rendered |
| The category list is empty in correction | The picker renders the fieldset with the stored-category or missing-category error; no All categories trigger unless an option exists |
| Suggested action on a ledger missing some | Adds only the missing rows; second run adds nothing |
| Suggested row renamed or archived | Counts as present by id; not re-added |
| Suggested name held by an overlapping side | Skipped; no duplicate name in the list |
| Suggested name held only by the other side | Added; the name exists once per list |
| Suggested action clicked with a stale count | Adds only what is still missing; status names the actual count |
| Suggested action clicked twice | First adds; second returns `[]` and the live query removes the action |
| v1 backup restore | Sides inferred from the file’s entries with the same matrix; entries untouched |
| v1 backup that already carries a valid side | Side kept |
| v1 backup with malformed `entries`/`categories` | Returned unchanged; `parseData` reports `damaged`; the migration does not throw |
| v2 backup restore | Sides exactly as saved |
| v2 backup missing or invalid side | `damaged` |
| Older app opens a v2 backup | Its existing newer-version message; no data parsed |
| Home report after a category side change | Unchanged for every entry, including the changed category |
| Income list with an expense-only category | Still lists the income and its category name |
| 320px width | Chips wrap; All categories is a vertical list; no horizontal scroll |
| Offline | No network path; everything is local |

## 8. Test Coverage Map

### 8.1 What makes a good test

- Test external behavior through `Ledger` and rendered screens, not private
  helpers or Dexie internals.
- Use a real `BudgetDatabase` on `fake-indexeddb` with a unique name, deleted
  in `afterEach`, matching `pj-real-indexeddb-tests`.
- At the ledger seam, assert error **codes** and the extra error fields, not
  message text. At the screen seam, assert the user-visible copy.
- Do not mock the ledger or Dexie. Do not assert call counts or order.
- Use known-good literals for inference and totals; do not recompute them the
  way the implementation does.
- Keep existing slice tests green except where the category contract changed;
  update those in the same change.

### 8.2 `domain/categories` (new `src/domain/categories.test.ts`)

1. `sideOffers` for all three sides × two kinds.
2. `sidesOverlap` for all nine pairs.
3. `collectCategoryUse` marks expense-only, income-only, and both; ignores
   transfers, openings, and rows without a category.
4. `inferCategorySide` for the five-row matrix: expense only, income only,
   both, no use + original starter, no use + user category.
5. `isOriginalStarterCategory` true for the nine ids, false for the income
   suggestion ids and a user id.
6. `isCategorySide` accepts the three values and rejects everything else.

### 8.3 `domain/backup`

1. A v1 fixture without sides infers every row of the matrix.
2. A v1 fixture with a valid embedded side keeps it.
3. A v1 fixture with an invalid embedded side infers it.
4. A v1 fixture whose `entries` or `categories` is not an array reports
   `damaged`; the migration does not throw.
5. A v2 file without a side reports `damaged`.
6. A v2 file with an invalid side reports `damaged`.
7. A v2 file round-trips sides through `createBackupFile` / `serializeBackup`
   / `parseBackupFile`.
8. A v3 file reports `newer-version`.
9. `createBackupFile` writes `schemaVersion: 2` and sorts categories by id.
10. Extra category fields are stripped by the parser; `side` is kept.
11. Existing v1 backup tests are updated to the new version envelope, not
    deleted.

### 8.4 `data/ledger.initialize`

1. Fresh install seeds exactly 13 rows with the expected ids, names, and
   sides; no both rows.
2. An existing database with categories lacking `side` migrates by use for
   all five matrix rows.
3. A row that already has a valid side is untouched, even when its history
   disagrees.
4. A second `initialize()` writes nothing: categories, entries, and settings
   are unchanged.
5. Migration changes no entry, name, archive flag, or setting.
6. `lastExpenseCategoryId` and `lastIncomeCategoryId` survive.
7. A no-side row added after migration is classified on the next boot; an
   unused one becomes `both`.
8. An existing ledger gains no suggested category from `initialize`.
9. `SCHEMA_VERSION` stays `1`.

### 8.5 `data/ledger` category writes

1. `addCategory({ name, side })` trims, stores the side, and sets
   `archived: false`.
2. Invalid name, invalid side, and missing side each produce the expected
   code.
3. Duplicate within the same side produces `duplicate-category-name` with
   `existingCategoryName` and `existingCategorySide`.
4. Duplicate against a both category produces the both message fields.
5. The same name on non-overlapping sides creates two rows with different
   ids.
6. An archived category still blocks its name on an overlapping side.
7. `updateCategory` renames, re-sides, and allows changing only
   capitalisation of its own name.
8. `updateCategory` refuses a duplicate on an overlapping side and names the
   existing side.
9. `updateCategory` refuses an unknown id.
10. A side change with history succeeds at the ledger layer; no entry changes.
11. `setCategoryArchived` behavior and unknown-id error stay green.
12. `listCategories` ordering is unchanged and each row carries `side`.
13. `categoryUsage` counts expense and income entries separately, ignores
    transfers/openings, returns zeros for unused, and throws `unknown-category`
    for a missing row.

### 8.6 `data/ledger` entry writes

1. `addExpense` rejects an income-only category with
   `category-side-mismatch`.
2. `addIncome` rejects an expense-only category.
3. Both kinds accept a both-category.
4. `addExpense` still rejects an archived category with `archived-category`
   (archive check first).
5. `addExpense` still rejects a missing category with `unknown-category`.
6. `updateExpense` keeps a side-mismatched stored category when the input
   uses the same id.
7. `updateExpense` switching to another side-mismatched category is refused.
8. `updateIncome` has the symmetric cases.
9. `updateExpense` keeps an archived stored category; another archived
   category is still refused.
10. Transfers and openings are unaffected; no category check runs.
11. `entryFieldErrors` maps `category-side-mismatch` to the category field.

### 8.7 `data/ledger` recents

1. Returns at most five, newest by date then id.
2. Per-side order; a both category is independent for expense and income.
3. Skips archived categories.
4. Skips side-mismatched categories.
5. Skips missing category ids.
6. A deleted entry drops its category; a corrected date reorders it.
7. A category used by several entries appears once, at its newest position.
8. Transfers and openings contribute nothing.
9. No history returns `[]`.

### 8.8 `data/ledger` suggested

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
10. A stale missing-list read cannot create a duplicate, because the write
    recomputes inside its transaction.

### 8.9 `data/ledger` reports

1. An expense entry whose category is now income-only still appears in
   `monthSummary` and `categoryEntries`.
2. An income entry whose category is now expense-only still appears in
   `listIncome` with its category name.
3. Home totals are unchanged after a side change.
4. `categoryEntries` for a missing category still degrades to “Uncategorized”.
5. Balances and transfers are unchanged.

### 8.10 Screens

`CategoriesScreen.test.tsx`:

1. Three active groups render, including empty ones; Archived renders only
   when non-empty.
2. A both category appears once under Both; an archived both category appears
   once under Archived with its side.
3. The add form defaults to Expenses; a group add action presets that side
   and focuses the name field.
4. Adding with a side stores it; the name clears, the side stays, and focus
   returns to the name field.
5. Duplicate copy names the existing side; the same name on the other side is
   allowed.
6. Editing name and side saves directly when no used side is removed.
7. Editing a side that removes a used side shows the warning with the count.
8. Cancel returns to the form with the draft; Save anyway updates.
9. A side change that removes no used side does not warn.
10. Archiving/unarchiving moves the row between groups and leaves history.
11. The suggested action shows the count, adds, announces the result, and
    disappears; a stale second click announces zero.
12. Stale row errors and Escape cancel keep their existing behavior.
13. Group headings, the side fieldset, the warning focus, and the status role
    are present.

`AddExpenseScreen.test.tsx`:

1. The picker offers expense and both categories, never income-only.
2. Recents are at most five, newest first.
3. All categories shows the full active expense+both list, excluding archived.
4. A selected remembered category is pressed; an archived or side-invalid one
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

`AddIncomeScreen.test.tsx`:

1. The picker offers income and both categories, never expense-only.
2. A fresh install’s income list is Salary, Freelance, Gifts, Other income
   (plus any both category the user adds).
3. The remembered income category is used only when active and offered.
4. The empty state names income.
5. The summary line and slice-9 behavior stay green.

`EntryEditorScreen.test.tsx`:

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

Existing screens that must stay green: Home, Income list, Category entries,
Transfers, Accounts, Backup, App shell/menu. No side filter is added to any
read.

### 8.11 Existing tests that must change

Income fixtures are the largest mechanical change. Every call that goes
through `ledger.addIncome` or `ledger.updateIncome` must use an income
category (`cat_income_other`, `cat_income_salary`, or a both category);
`cat_other` is now expense-only and will throw `category-side-mismatch`.
Direct `db.entries.add` fixtures may keep `cat_other` only where the test is
about history or list joining, not write validation. Screen tests that click
a category by name must use the new side-aware accessible name or a regex.

| File | Change |
|---|---|
| `src/data/ledger.test.ts` | Every `addCategory(name)` becomes `addCategory({ name, side })`; every `renameCategory(id, name)` becomes `updateCategory(id, { name, side })`; seed count 9 → 13; `STARTER_CATEGORIES` import becomes `SUGGESTED_CATEGORIES`; duplicate messages include the side; category row assertions include `side`; backup version assertions 1 → 2; v1 backup fixtures without sides still restore; the `addIncome` helper’s default category becomes `cat_income_other`; income write tests use an income category. |
| `src/domain/backup.test.ts` | Default envelope becomes v2; category fixtures gain `side`; v1 fixtures without sides test inference; `schemaVersion: 2` is no longer “newer”; the newer-version case uses 3; `validCategory` gains a side. |
| `src/app/screens/CategoriesScreen.test.tsx` | Group headings change from Active to Expenses/Income/Both; add form gains the side control; rename becomes edit with side; duplicate copy includes the side; archived rows show their side; suggested action and warning tests are added. |
| `src/app/screens/AddExpenseScreen.test.tsx` | Category button names now include the side (`Groceries, Expenses category`); the `selectCategory` helper uses a regex or exact new name; the seeded list is the nine expense rows; empty-state copy changes; archived/side-invalid remembered cases are added. |
| `src/app/screens/AddIncomeScreen.test.tsx` | The income picker no longer contains the expense `Other`; use `Other income` or add an income category; the seeded income list is the four income rows; expected `categoryId` values and archived/remembered fixtures move from `cat_other` to `cat_income_other`; empty-state copy changes; side-aware remembered cases are added. |
| `src/app/screens/EntryEditorScreen.test.tsx` | Category button names include the side; add the stored side-mismatch case and the picker focus/Escape cases; existing archived-category cases stay. |
| `src/app/screens/IncomeEditor.test.tsx` | The add helper, archived-category fixture, update input, and category button names move from the expense `Other` to `Other income`; the “switch to an active category” case uses an income or both category; direct `db.entries.add` history fixtures may keep `cat_other`. |
| `src/app/screens/HomeScreen.test.tsx` | `renameCategory` call becomes `updateCategory`; income fixtures that call `addIncome` use an income category instead of `cat_other`/`cat_groceries`; no report behavior change. |
| `src/app/screens/IncomeScreen.test.tsx` | `renameCategory` call becomes `updateCategory`; the `addIncome` helper default and update inputs use `cat_income_other`; direct history fixtures may keep `cat_other`; no list behavior change. |
| `src/app/App.test.tsx` | Income deep-link and restore fixtures that call `addIncome` use `cat_income_other`; no route behavior change. |
| `src/app/screens/BackupScreen.test.tsx` | Fixtures use v2 with sides; the damaged/newer-version cases use the new constant; the “restore a pre-change file” case is added. |

No test is deleted without a replacement at the same seam.

### 8.12 Backup flow

1. Export a v2 file; assert every category has a side and `schemaVersion` is
   2.
2. Restore that file; assert the sides are exactly the saved sides.
3. Restore a real pre-change v1 file into a test copy; assert the sides are
   inferred from its entries and the entries are untouched.
4. Restore a v1 file that already carries a valid side; assert it is kept.
5. Assert an older app’s `newer-version` path is covered by the existing
   version test with a v3 file.

No test runs against the live ledger. The scope’s open item stands: take a
fresh backup and restore it into a test copy before the migration work.

## 9. Manual Verification

1. On a fresh install, open Categories. The Expenses group has the nine
   starters, Income has Salary, Freelance, Gifts, Other income, and Both is
   empty. No category is duplicated.
2. Open Add expense. Only expense and both categories appear; Salary does not.
   Open Add income. Only income and both categories appear; Groceries does not.
3. Add an expense. Then open Add expense again: the category just used is
   preselected if it is active and offered. Add income; the expense default is
   unchanged.
4. Add a category from the Income group’s **Add** action. The form starts on
   Income and the name field is focused. Add two income categories in a row;
   the side stays Income.
5. Add “Salary” as an expense category while an income “Salary” exists. It is
   allowed. Add a both “Salary”; it is refused and the message names the
   existing side.
6. Edit an expense category with expense history and change it to Income. The
   warning names the number of expense entries. Cancel returns to the form.
   Save anyway succeeds; the entries still show the category on Home and in
   the category list.
7. Edit a category with no history and change its side. No warning appears.
8. Archive a both category. It disappears from both pickers and appears under
   Archived with its side. Unarchive it; it returns to Both.
9. Correct an expense whose category is now income-only. The saved category
   is shown and selected; Save succeeds unchanged. Choose another income-only
   category; the category field reports the mismatch.
10. Open Add expense on a ledger with seven expense categories used. The
    recent row shows five, newest first. Open All categories; the full active
    list appears, including both categories and excluding archived ones.
11. With a keyboard, open All categories; focus lands on the selected option
    or the first option. Press Escape; focus returns to All categories. Open
    again, choose an option; the list closes and focus lands on the new chip.
12. With a screen reader, hear “Groceries, Expenses category” in the expense
    picker and “Salary, Income category” in the income picker. Hear the
    Recent group and the All categories control.
13. At 320px, no horizontal scroll; chips wrap; the expanded list is a single
    vertical column. At 390px, the same layout with more room.
14. On an existing ledger missing the income suggestions, open Categories.
    The **Add suggested categories (4)** action appears. Press it; the status
    says four were added and the action disappears. Press it again via a stale
    render if possible; it adds nothing.
15. Rename a suggested category and archive another. The action does not
    recreate either by name; it counts them as present by id.
16. Export a backup. Confirm the file has `schemaVersion: 2` and each
    category has a side. Restore it; confirm the sides are exact and the
    entries and totals are unchanged.
17. Restore a pre-change v1 backup. Confirm the sides are inferred from its
    entries and the home report matches the old totals.
18. Open the app offline and repeat steps 2, 3, 10, and 11.

The build session's evidence and limits are recorded in
`docs/agents/slice-10-build-handoff.md`. It checked fresh install, both
pickers, group add, the side-change warning, and 320px in Chromium. It did not
run a real screen reader, 1440×900, or the installed offline pass. The genuine
pre-change v1 restore was run at release on 2026-12-13 and passed; see
`docs/agents/slice-10-real-data-check-handoff.md`.

## 10. Invariants

- After `initialize()`, every category has a valid `side`; no UI or ledger
  path writes a category without one.
- The boot migration and the backup v1 → v2 migration classify with
  `collectCategoryUse` and `inferCategorySide`, and with the same original
  starter id set.
- No entry row, amount, date, account, or category id changes because of this
  slice. Side changes, migration, suggestions, and restore never rewrite
  entries.
- Side governs offering; history is never filtered by side.
- `monthSummary`, `categoryEntries`, `listIncome`, balances, and transfers are
  byte-for-byte unchanged for the same entries.
- Uniqueness is name key + side overlap, across active and archived
  categories. The same name may exist once per non-overlapping list.
- New entries require an active category offered for the entry’s kind. A
  correction may keep its stored category regardless of archive or side; any
  other choice must be active and offered.
- Recents are derived per side, at most five, newest by entry date then id,
  excluding archived and side-mismatched categories.
- The last-used category is preselected only when it exists, is active, and is
  offered for the entry’s kind.
- The suggested action is additive and idempotent: it never renames, changes a
  side, archives, unarchives, or overwrites, and a second run adds nothing.
- A fresh install seeds both suggested sets; an existing ledger gains no
  category except through the explicit action.
- `SCHEMA_VERSION` stays `1`; no table or index changes.
  `BACKUP_SCHEMA_VERSION` becomes `2`.
- A v1 backup restores; a v2 backup restores exactly; an older app refuses a
  v2 file with its existing message.
- Slice 9’s remembered-category settings survive the database migration and
  are still absent from backups; restore still drops them.
- No new route or top-level screen; the phone layout has no horizontal scroll
  at 320px.
- The picker and Categories screen announce each category’s side, the recent
  group, and the All categories control; focus follows §6.2 and §6.1.

## 11. Resolved Ambiguities

| Question left by the architecture | Resolution in this spec |
|---|---|
| How is the original-starter id set represented? | A frozen `Record<string, true>` plus `isOriginalStarterCategory(id)`, not a `Set`; membership is `=== true`. Same behavior, one less collection. |
| What exactly does the boot migration read and write? | `StoredCategoryRow[]` (`side?: unknown`); fast path on all-valid; one entries read; `update(id, { side })` per invalid row; ignore a 0-row update. |
| How does the backup migration treat malformed data? | Returns non-objects and non-array `entries`/`categories` unchanged so `parseData` reports `damaged`; never throws its own error. |
| How is a use map shared by boot and backup? | `collectCategoryUse` accepts a structural `CategoryUseSource` (raw objects or `Entry[]`), so both callers use one function. |
| Where does `existingCategorySide` live? | Fourth `LedgerError` constructor parameter, after `existingCategoryName`. |
| What exact copy do the new errors use? | Table in §5.4; duplicate names the existing row’s side; mismatch is kind-specific at the ledger and generic at the field. |
| Does `categoryUsage` filter by side? | No. It counts both kinds, because it describes history for the warning. |
| What is the recents tie-break? | Date descending, then id descending, same as the lists; first occurrence per category; stop at five. |
| What is the suggested missing rule and order? | No id and no name overlap with the suggested side; seed order; write recomputes inside its transaction. |
| Where does the selected-but-not-recent chip go? | Above the Recent group, with no extra heading; no duplicate when it is already recent. |
| When is All categories shown? | When at least one available category is not already shown; once expanded, it stays rendered so it can close. |
| How does focus move in the picker? | Open → selected option or first option; Escape → trigger; select → new chip; no focus trap; no outside-click close. |
| How are sides announced? | Chips use an exact `aria-label` plus visually hidden `, {Side} category`; options use an exact `aria-label` and a visible side label. |
| What is the Categories screen state model? | §6.1: separate add/edit/warning/archive/suggested state; warning computed from `categoryUsage` and `removedUsedSide`. |
| Does the row action stay “Rename” or become “Edit”? | Stays **Rename**; the expanded form now includes the side, and the scope says renaming works as it does now. |
| When does the side-change warning appear? | Only when the new side stops offering a side that has entries; at most one kind is removed; cancel keeps the draft; confirm writes. |
| Does the ledger enforce the warning? | No. The ledger allows the side change; the warning is product copy in the screen. |
| Where is the add form and how does a group action work? | Bottom of the screen, as today; a group action presets the side, clears the error, and focuses the name field. |
| How is the stored category included in correction? | `pickerCategories = available + stored` only when the stored row is not already available; it is appended last and shown as the selected chip. |
| What changes in the add-mode empty gate? | “No active category offered for this kind” replaces “every category archived”; copy names the side. |
| What is the backup v2 contract? | `BACKUP_SCHEMA_VERSION = 2`; v1 migration infers and keeps valid sides; v2 `parseCategory` requires a valid side; v3 is newer-version. |
| Which existing tests change? | §8.11, by file; no test is deleted without a replacement at the same seam. |

## 12. Prototype Findings

The only choice that needed a sanity check was the collapsed picker: five
recent chips, a selected chip that may not be recent, and the All categories
control all share one 320px column. A throwaway static prototype
(`prototype/category-picker.html`, deleted) rendered the real markup and CSS
contract at a 320px phone column with four scenarios: selected in recents,
selected not recent, nothing selected, and an archived stored category.

What it showed:

- At 318px of content width, the selected chip plus five recent chips plus
  All categories wrap to three chip rows. `scrollWidth === clientWidth ===
  318`; no horizontal scroll.
- The selected-not-recent chip reads clearly above the **Recent** heading;
  no “Selected” heading is needed.
- The archived stored chip reads `Old stuff (archived)` and stays visible.
- The expanded list is a single vertical column and fits the column width.
- Opening All categories focuses the selected option; Escape collapses and
  returns focus to the trigger; choosing an option collapses and focuses the
  new chip.
- The collapsed control occupied three chip rows plus the trigger. The old
  nine-category chip wall would occupy at least five rows at the same width,
  so the new control does not add scrolling before the category choice.

These findings are locked into §6.2. The prototype is not part of the build.

## 13. Out of Scope

- No merging, deleting, or splitting categories.
- No automatic reclassification of past entries.
- No nested categories, subcategories, tags, or labels.
- No editable suggested list, custom starter packs, or bulk import.
- No search, favourites, pinning, or manual ordering in All categories.
- No frequency-based or “most used” ordering.
- No category picker on transfers.
- No change to the home headline, comparison, income totals, balances, or
  transfer totals.
- No new top-level screen, route, endpoint, or Dexie version.
- No budgets, envelopes, multi-currency, sync, sharing, or laptop layout.

## 14. Further Notes

- **Backup v2 is the one-way boundary.** A backup made after this change is
  refused by an older app with the existing “newer version” message. The north
  star already makes the versioned JSON backup the only migration path, and
  slice 03 established the mechanism. This spec applies that rule; it does not
  choose it.
- **The side governs offering, not history.** A category may keep expense
  history after it stops being offered for expenses. That is the scope’s
  explicit rule and is recorded as an invariant so later features cannot
  mistake a side for a statement about the past.
- **Recent order is derived, not stored.** Recents come from entry dates.
  Changing that later would add a usage log, not rewrite entries or backups.
- **`CONTEXT.md` already defines every term this slice uses** — Category,
  Category side, Expense category, Income category, Both category, Suggested
  category, Recent category, Active category, and Archived category. This spec
  adds no term. The code uses `side`, matching the glossary’s avoidance of
  “kind”.
- **No ADR is warranted.** The side model is the product scope’s, the backup
  versioning rule is already in the north star, and the remaining choices are
  reversible at slice cost.
- **The scope’s open item stands:** take a fresh backup and restore it into a
  test copy before the migration work. This is a manual pre-build step, not a
  test that runs against the live ledger.
