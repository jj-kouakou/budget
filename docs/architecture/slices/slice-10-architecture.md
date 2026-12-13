# Slice 10 Architecture — Separate expense and income categories

**Slice scope:** every category has a side — Expenses, Income, or Both — the
entry pickers offer only the categories available to that side, existing
ledgers classify their categories from use, a suggested set is offered
additively, and the picker shows up to five recent categories per side before
**All categories**.

**Status:** architecture decided 2026-12-12; built and reviewed 2026-12-12; closed out 2026-12-13; deployed 2026-12-13.

Extends `docs/architecture/north-star.md`,
`docs/architecture/slices/slice-01-architecture.md`,
`docs/architecture/slices/slice-02-architecture.md`,
`docs/architecture/slices/slice-04-architecture.md`,
`docs/architecture/slices/slice-07-architecture.md`, and
`docs/architecture/slices/slice-09-architecture.md`. It reopens nothing they
settled. It closes the north star's open "category seed list" note, which the
product scope decided, and records the category side in the north star's
domain model.

## What this slice adds

- One stored category attribute, `side: 'expense' | 'income' | 'both'`, on
  every `categories` row. The field is unindexed.
- One idempotent boot migration in `initialize()` that writes a side to
  existing rows from their entry history. No entry is rewritten and no
  category is added, renamed, archived, or unarchived.
- Two fixed suggested sets — the nine original expense starters and four
  income starters — used for fresh-install seeding and for an additive
  **Add suggested categories** action on an existing ledger.
- `Ledger` changes: `addCategory` and `updateCategory` take a side;
  `listRecentCategories`, `categoryUsage`, `listMissingSuggestedCategories`,
  and `addSuggestedCategories` are new. `renameCategory` is replaced by
  `updateCategory`; there is no alias.
- Side-aware entry validation in `requireEntryFields`, with the stored
  category exempted on correction.
- A backup format version bump to `2`, with a `1 → 2` migration that infers
  sides from the file's entries and keeps a valid embedded side.
- A reworked Categories screen: active groups **Expenses**, **Income**,
  **Both**, plus one **Archived** group; side choice on add and edit; a
  warning before a side change strands history; the suggested-categories
  action.
- One presentational category picker for the entry forms: recent chips,
  the selected category when it is not recent, and an **All categories**
  disclosure.
- **No route change.** No new hash, no new screen.
- **No Dexie version bump**: `SCHEMA_VERSION` stays `1`; no table, key, or
  index changes.
- **No report or list change**: `monthSummary`, `categoryEntries`,
  `listIncome`, balances, transfers, and the home comparison never filter by
  side.

There are **no endpoints**. The app remains static files plus IndexedDB
(ADR 0001, 0005); `Ledger` is still the whole application API.

## The durable question — checked

This slice introduces one compatibility boundary and no unilateral
hard-to-reverse decision.

- **Backup v2 is the one-way boundary.** The scope already decided that a
  backup made after this change is refused by an older app with the existing
  "newer version" message. The north star already makes the versioned JSON
  backup the only migration path, and slice 03 established the mechanism.
  This gate applies that rule; it does not choose it. **No flag is raised.**
- **`Category.side` is a new domain attribute, not a new ledger model.**
  Accounts still carry balances, entries are still one collection with a
  `kind`, spending still counts expenses only, and categories are still flat
  and archived rather than deleted.
- **The side governs offering, not history.** A category may keep expense
  history after it stops being offered for expenses. That is the scope's
  explicit rule ("No entry is rewritten"; "those entries keep their category
  name and remain in their list and in the report"). It is recorded below as
  an invariant so later features cannot mistake a side for a statement about
  the past.
- **Recent order is derived, not stored.** Recents come from entry dates.
  Changing that later would add a usage log, not rewrite entries or backups;
  it is reversible at slice cost.
- **North-star reconciliation.** The north star left the category seed list
  open and described a category without a side. The product scope fixed both.
  This gate records them in the north star's domain model and removes the
  seed list from its open list. That is documentation of a scope decision,
  not a new one.

No ADR is warranted: no surprising trade-off and no new north-star boundary.
`CONTEXT.md` already defines **Category**, **Category side**, **Expense
category**, **Income category**, **Both category**, **Suggested category**,
**Recent category**, **Active category**, and **Archived category**. The code
uses `side`, matching the glossary's deliberate avoidance of "kind".

## Inherited, not re-decided

- Single user, local-first, installable PWA; IndexedDB via Dexie (ADR 0001,
  0005). No backend, auth, sync, or server-side validation.
- One `entries` collection with a `kind` discriminator; integer minor units;
  local `YYYY-MM-DD` dates; months are `YYYY-MM` prefixes.
- Spending counts expenses only. Transfers, openings, and income never enter a
  category total. This slice does not read or write a total.
- Accounts carry balances; entries are effects; no stored balance.
- Categories are flat, user-managed, one per expense/income, archived rather
  than deleted.
- `Ledger` is the only persistence seam. Screens read through `useLiveQuery`.
- Correction is in place; removal is final.
- Restore replaces, never merges.
- Single-tab assumption; no cross-tab coordination.
- The phone-first column stays; no laptop layout.
- Slice 9's `lastExpenseCategoryId` and `lastIncomeCategoryId` are device
  state, absent from backups, and survive this slice's database migration.

## Domain model

### Side algebra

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

A `SuggestedCategory` is not a ledger row until it is added; it has no archive
state. This keeps a suggestion from being mistaken for an existing category at
the type level, matching the glossary's distinction between **Suggested
category** and **Category**.

| Side | Offered for an expense | Offered for income |
|---|---|---|
| `expense` | yes | no |
| `income` | no | yes |
| `both` | yes | yes |

Transfers and openings have no category and never consult a side.

`side` lives on the category, not on the entry, just as card type is a
property of the account, not of the entry. No entry gains a side field.

### Inference

One pure function is shared by the database migration and the backup
migration, so an existing ledger and an old backup classify identically.

| Use in the ledger/file | Original starter | Side |
|---|---|---|
| expense only | any | `expense` |
| income only | any | `income` |
| both kinds | any | `both` |
| no entries | one of the nine original starters | `expense` |
| no entries | any other category | `both` |

The "original starter" set is the nine ids the app has always seeded:
`cat_groceries`, `cat_eating_out`, `cat_transport`, `cat_housing`,
`cat_bills`, `cat_shopping`, `cat_health`, `cat_fun`, `cat_other`. The test is
by id, so a renamed starter keeps the exception and a user-created category
never gains it. The income suggestions are not part of this exception.

The scope's unused-starter rule deliberately refines the research note's
"unused → both": an unused Housing must not appear in the income picker. A
user-created unused category becomes `both` so it is not hidden.

### Offering and history are separate

- **Offered** means active and side-available for the entry kind.
- **History** is every entry already labelled with the category, regardless of
  the category's current side or archive state.

A side change or archive never rewrites an entry. Reports and lists resolve
category names by id at read time and never filter by side.

## Storage — unchanged Dexie schema v1

| Table | Key | Indexes | Row shape used by this slice |
|---|---|---|---|
| `categories` | `id` | — | `{ id, name, side, archived }` |
| `entries` | `id` | `date` | unchanged; read for inference, recents, usage |
| `accounts` | `id` | `createdAt` | unchanged |
| `settings` | `id` (`'app'`) | — | unchanged; slice 9 fields are read, never migrated |

`SCHEMA_VERSION` stays `1`. The current schema is
`categories: 'id'` — `side` is not indexed, so Dexie stores it as an ordinary
property with no version bump. A bump would make an older cached app unable to
open the database, which is the failure this slice must avoid.

The two version numbers stay independent:

| Constant | Meaning | Today |
|---|---|---|
| `SCHEMA_VERSION` (`data/db`) | IndexedDB store/index version | `1` (unchanged) |
| `BACKUP_SCHEMA_VERSION` (`domain/backup`) | data-model version in backup files | `1` → `2` |

### Boot migration

`initialize()` runs before the first render (`main.tsx` → `boot`). It grows
one branch and keeps its current first-run branch:

```ts
await db.transaction(
  'rw',
  db.settings,
  db.categories,
  db.entries,
  async () => {
    const settings = await db.settings.get('app');
    if (!settings) {
      await db.settings.add({ id: 'app', currency: 'CAD', currencyExponent: 2 });
      for (const category of SUGGESTED_CATEGORIES) {
        if (!(await db.categories.get(category.id))) {
          await db.categories.add({ ...category, archived: false });
        }
      }
      return;
    }
    await migrateCategorySides(db);
  },
);
```

`migrateCategorySides`:

1. Read every category. If every row already has a valid `side`, return
   without reading entries. This is the idempotent fast path.
2. Read every entry once.
3. Build the use map with the shared pure helper: for each `expense` or
   `income` entry with a `categoryId`, mark that id as used by that kind.
4. For each category whose `side` is missing or invalid, write
   `inferCategorySide(use.get(id), ORIGINAL_STARTER_CATEGORY_IDS.has(id))`
   with `categories.update(id, { side })`.

Properties:

- One `rw` transaction over `settings`, `categories`, and `entries`.
- No entry write, no name change, no archive change, no new category.
- Rows that already carry a valid side are untouched; a second run writes
  nothing.
- A database written by an older cached app after the migration — a category
  row with no `side` — is classified on the next boot by the same rule.
- `lastExpenseCategoryId` and `lastIncomeCategoryId` are not read or written
  by the migration.
- The migration reads categories through a local type that admits a missing
  `side`; the stored `Category` type still requires it everywhere else.

## Backup — v2 with a v1 migration

`BACKUP_SCHEMA_VERSION = 2`. A category in a v2 file carries `side`.

```ts
export interface Category {
  id: string;
  name: string;
  side: CategorySide;
  archived: boolean;
}
```

### v1 → v2

`MIGRATIONS[1]` runs before `parseData`, so v2's parser can require `side`
unconditionally:

1. If the raw data is not an object, or either `entries` or `categories` is
   not an array, return it unchanged; `parseData` reports `damaged`. The
   migration never throws its own error.
2. Build the use map from the raw `entries` array: only objects with a
   `categoryId` string and `kind` `expense` or `income` count.
3. Map each raw category: if it already has a valid `side`, keep it;
   otherwise add `inferCategorySide(use.get(id), ORIGINAL_STARTER_CATEGORY_IDS.has(id))`.
4. Return the data with the rewritten `categories` array. Entries, accounts,
   and settings are passed through untouched.

Keeping a valid embedded side matters because an older app exports a v1 file
by copying its stored rows: after this app migrates a database, an older
cached app's `readBackupData` still carries the `side` property even though
its own type does not name it. Re-inferring would silently undo a user's side
change. A genuine pre-change v1 file has no side and is inferred exactly as
the scope requires.

### Compatibility

- A v1 file without sides restores: its categories are inferred from its
  entries.
- A v2 file restores the sides exactly.
- An older app reads `schemaVersion: 2` and fails with its existing
  `newer-version` message before parsing data. No old code path can silently
  drop a side.
- `parseCategory` requires a valid `side` for v2; a missing or invalid side is
  `damaged`.
- `createBackupFile`, `readBackupData`, and `restoreBackup` need no structural
  change: the category object already carries the field. `restoreBackup`
  clears and bulk-adds the table, so a restored category is the row that was
  saved.

The parser still accepts a v1 file whose entries omit a category, as slice 07
settled. Inference simply sees no use for that category.

## Module seams

```mermaid
flowchart LR
  Screen["CategoriesScreen"] --> Ledger["createLedger(db)"]
  Form["entryEditor + categoryPicker"] --> Ledger
  Ledger --> Cats["data/ledgerCategories\nadd · update · usage · recents · suggested"]
  Ledger --> Write["data/ledgerEntryWrite\nside-aware validation"]
  Ledger --> Init["data/ledger.initialize\nside migration + seeding"]
  Cats --> Domain["domain/categories\nside algebra · inference · starter ids"]
  Init --> Domain
  Backup["domain/backup\nv2 + v1→v2 migration"] --> Domain
  Seed["data/seed\nsuggested sets"] --> Domain
  Cats --> Seed
  Ledger --> DB[("BudgetDatabase\ncategories.side")]
  Screen -. "useLiveQuery" .-> Ledger
  Form -. "useLiveQuery" .-> Ledger
```

- **`domain/types`** gains `CategorySide`, `CategorizedEntryKind`,
  `SuggestedCategory`, and the required `Category.side`.
- **`domain/categories`** is new and pure: the side type helpers,
  `sideOffers`, `sidesOverlap`, `collectCategoryUse`,
  `inferCategorySide`, and the nine original starter ids. It imports no Dexie.
- **`data/ledgerShared`** gains `CategoryInput`, `CategoryUsage`, the two new
  error codes, and the `existingCategorySide` error field.
- **`domain/backup`** gains the v2 constant and the v1 migration. It uses the
  same inference helpers as the database migration.
- **`data/seed`** exports one `SUGGESTED_CATEGORIES: readonly
  SuggestedCategory[]` list: nine expense rows built from the original
  starters plus four income rows. The old `STARTER_CATEGORIES` name is
  removed, not aliased.
- **`data/ledgerCategories`** owns category management and the category read
  models that need entries: recents, usage, and the suggested action.
- **`data/ledgerEntryWrite`** owns the side check. There is no second
  validation path.
- **`data/ledger`** wires the boot migration and seeding. It remains the only
  module that touches `initialize`.
- **`app/categoryPicker`** is new and presentational: recent chips, the
  selected category, the All categories disclosure, labels, and focus. It has
  no query and no ledger call.
- **`app/categorizedEntryForm`** keeps the field order and composes the
  picker; `app/entryEditor` keeps form lifecycle and supplies the available
  and recent lists.
- **`app/screens/CategoriesScreen`** owns grouping, the add/edit forms, the
  warning confirmation, and the suggested action.
- **`app/labels`** gains the three side labels.

No new dependency. Tests cross the same `Ledger` seam and render the screens.

### Depth and seams

Applying the deletion test: each new `Ledger` method hides a query or
transaction a screen would otherwise reimplement. Recents needs the entry
order plus the archive and side filter; usage needs the entry scan; suggested
detection needs the id and name-overlap rule. Deleting them would duplicate
those rules across the Categories screen and both entry forms, so they earn
their place. `domain/categories` is deep: a small set of pure helpers carries
the side algebra, the use map, and the inference shared by the boot migration
and the backup migration. `app/categoryPicker` is deliberately shallow and
presentational; nothing varies across it, so it is not a seam.

No new adapter is introduced. `Ledger` remains the single seam, and tests
cross it exactly as the screens do; the picker's markup is tested by rendering
the forms.

## Interfaces

```ts
export interface CategoryInput {
  name: string;
  side: CategorySide;
}

export interface CategoryUsage {
  expenseEntries: number;
  incomeEntries: number;
}

export interface Ledger {
  // changed
  addCategory(input: CategoryInput): Promise<Category>;
  updateCategory(id: string, input: CategoryInput): Promise<void>;
  // new
  listRecentCategories(kind: CategorizedEntryKind): Promise<Category[]>;
  categoryUsage(id: string): Promise<CategoryUsage>;
  listMissingSuggestedCategories(): Promise<SuggestedCategory[]>;
  addSuggestedCategories(): Promise<Category[]>;

  // unchanged: initialize, listAccounts, listAccountBalances, addAccount,
  // setOpeningBalance, renameAccount, listCategories, setCategoryArchived,
  // addExpense, updateExpense, deleteExpense, listTransfers, addTransfer,
  // updateTransfer, deleteTransfer, listIncome, addIncome, updateIncome,
  // deleteIncome, getEntry, categoryEntries, monthSummary, getSettings,
  // readBackupData, restoreBackup, markBackupSaved
}
```

`renameCategory` is removed. The Categories screen is its only caller besides
tests, and the edit form now changes the name and the side in one transaction;
keeping the old name would misdescribe the method. There is no compatibility
alias.

`listCategories()` keeps its signature and its slice-4 ordering (active first,
then name ascending, then id). The new `side` is carried on the rows; the
ledger does not sort by side because the screen groups and the picker filters.

`listRecentCategories` returns at most five active, side-available
categories, newest use first. There is no limit parameter: five is the product
rule, not a caller choice.

`categoryUsage` returns counts, not booleans, so the warning can name the
number of entries it is talking about. It counts both kinds regardless of the
category's current side, because history is what the warning is about.

`listMissingSuggestedCategories` returns the suggested rows that
`addSuggestedCategories` would insert, in seed order. The screen uses it to
decide whether to show the action; the write method re-computes inside its
transaction so a stale read cannot create a duplicate.

### Error codes

```ts
| 'invalid-category-side'   // new: not Expenses, Income, or Both
| 'category-side-mismatch'  // new: category not offered for this entry kind
```

`LedgerError` gains a fourth constructor parameter,
`existingCategorySide?: CategorySide`, beside `existingCategoryName`, so a
duplicate message can say which list holds the name. `entryFieldErrors` maps
`category-side-mismatch` to the category field.

## Write paths

### `addCategory(input)`

One `rw` transaction over `categories`:

1. `requireCategoryName(input.name)` — unchanged trim and 1–60 rule.
2. Validate the side with `isCategorySide`; otherwise
   `invalid-category-side`.
3. `requireUniqueCategoryName(trimmed, input.side)`.
4. Add `{ id: crypto.randomUUID(), name, side, archived: false }`.
5. Return the row.

### `updateCategory(id, input)`

One `rw` transaction over `categories`:

1. Read the row; missing → `unknown-category`.
2. Trim and validate the name and side as above.
3. `requireUniqueCategoryName(trimmed, input.side, id)` — the self id is
   excluded, so changing only the side or only the capitalisation is allowed.
4. `categories.update(id, { name, side })`.
5. Return `void`.

No entry is read or written. The side change is allowed even when history
uses the side being removed; the screen warns, the ledger applies. The warning
is product copy, not a write rule, so a stale screen cannot block a legitimate
change and a direct ledger call cannot bypass a confirmation the user never
saw.

### Uniqueness

```ts
function sidesOverlap(left: CategorySide, right: CategorySide): boolean {
  return left === 'both' || right === 'both' || left === right;
}
```

`requireUniqueCategoryName` scans all categories, active and archived, and
conflicts when the name key matches **and** the sides overlap:

| Existing side \ New side | expense | income | both |
|---|---|---|---|
| expense | conflict | allowed | conflict |
| income | allowed | conflict | conflict |
| both | conflict | conflict | conflict |

Consequences:

- "Salary" can exist once as an expense category and once as an income
  category. They are different rows with different ids.
- A both category counts as being in both lists, so it blocks the name on
  either side.
- An archived category still holds its name, as slice 04 settled.
- Renaming to a name used only by the non-overlapping side is allowed.

The duplicate error carries the existing name and side. The screen renders
"A category named “Salary” already exists for Income." (or "for both expenses
and income").

### Side-aware entry validation

`EntryWriteOptions.allowArchivedCategoryId` is renamed to
`allowStoredCategoryId`: the exemption now covers the category's side as well
as its archive state, and the old name would misdescribe it. Its two call
sites, `updateExpense` and `updateIncome`, change with it; no alias is kept.
`requireEntryFields` then grows the side check behind the same exemption:

```ts
const stored = category.id === options?.allowStoredCategoryId;
if (category.archived && !stored) {
  throw new LedgerError('archived-category', …);
}
if (!sideOffers(category.side, draft.kind) && !stored) {
  throw new LedgerError('category-side-mismatch', …);
}
```

- `addExpense` and `addIncome` pass no options: the category must be active
  and offered for that kind.
- `updateExpense` and `updateIncome` pass
  `{ allowStoredCategoryId: existing.categoryId }`: the entry's own category
  stays valid even if it is archived or no longer offered for that kind.
  Switching to any other category still requires active and offered.
- The archive check stays first, preserving its existing message.
- `createEntry` remains the single insert helper; the check lives before it.
- Transfers and openings never reach the category branch.

### `categoryUsage(id)`

One `r` transaction over `categories` and `entries`:

1. Read the category; missing → `unknown-category`.
2. Scan entries once, counting `kind === 'expense'` and `kind === 'income'`
   rows whose `categoryId === id`.
3. Return `{ expenseEntries, incomeEntries }`.

No side filter: the counts describe history, including entries whose category
no longer offers their side.

### `listRecentCategories(kind)`

One `r` transaction over `entries` and `categories`:

1. Read categories into a map.
2. Read entries newest first by `date` descending, then `id` descending — the
   same deterministic order the lists use.
3. Walk entries of the requested kind. For each `categoryId`, resolve the
   category and skip it when missing, archived, or not offered for `kind`.
   Keep the first occurrence of each id.
4. Stop at five.

Properties:

- Recents are per side: a both category used by an expense is recent for
  expenses, and its income use is ordered independently for income.
- A deleted entry no longer contributes; a corrected date moves the category
  in the order. The picker reflects the ledger's current history, not a
  separate log.
- Archived and side-mismatched categories are never recent, even if their
  history is newer.
- The result is at most five; if fewer categories are valid, fewer are shown.
- The read is trivial at one user's volume and needs no index beyond `date`.

### `listMissingSuggestedCategories()` and `addSuggestedCategories()`

Both share one private helper over all categories. The fixed set is the nine
original expense starters plus four income rows:

| id | name |
|---|---|
| `cat_income_salary` | Salary |
| `cat_income_freelance` | Freelance |
| `cat_income_gifts` | Gifts |
| `cat_income_other` | Other income |

A suggestion is missing when:

1. no category has its id, **and**
2. no category with an overlapping side has the same name key.

The id test is what makes a renamed or archived suggestion count as already
present, and what makes the action idempotent. The name test prevents a
duplicate name in a list when the user already created the same name with a
different id. A same-named category on the non-overlapping side does not block
the suggestion, because the uniqueness rule allows it.

`addSuggestedCategories` runs one `rw` transaction over `categories`, adds
each missing row with its suggested side and `archived: false`, and returns
the added rows. It never renames, re-sides, archives, or unarchives anything,
and it never overwrites an existing id. Running it again adds nothing.

`initialize()` seeds the same `SUGGESTED_CATEGORIES` list for a fresh install.
The migration path never calls the suggested helper, so an existing ledger
gains no category until the user asks.

## Read paths and screens

| Route | Screen | Change |
|---|---|---|
| `#/` / `#/?m=YYYY-MM` | Home | none |
| `#/categories` | Categories | reworked |
| `#/add` | Add expense | category picker |
| `#/add/income` | Add income | category picker |
| `#/entry/<id>` | Entry editor | category picker and stored-category exception |
| `#/category?m=…&c=…` | Category entries | none |
| `#/income` | Income list | none |
| `#/transfers`, `#/accounts`, `#/backup` | unchanged | none |

No route is added or renamed.

### Categories screen

Active categories are grouped by side; archived categories stay reachable in
one group:

| Group | Rows | Row actions |
|---|---|---|
| Expenses | active, side `expense` | edit name + side, archive |
| Income | active, side `income` | edit name + side, archive |
| Both | active, side `both` | edit name + side, archive |
| Archived | archived, any side | edit name + side, unarchive |

A both category appears once, under **Both**. An archived both category
appears once, under **Archived**, with its side stated; unarchiving returns it
to **Both**. The three active groups always render, so an empty group can
still be the starting point for an add; **Archived** renders only when it has
rows.

- **Add:** one form with a name field and a side `ChoiceGroup` labelled
  Expenses / Income / Both. Each active group heading has an add action that
  preselects that group's side and focuses the name field. The default on
  arrival is Expenses. After a successful add the name clears and the chosen
  side stays, so several income categories can be added in a row.
- **Edit:** the row expands to name + side + Save/Cancel. On Save the screen
  reads `categoryUsage(id)`. If the new side removes a side that has entries,
  it shows a confirmation naming the count: the entries keep their category
  and stay in their list and report, but the category stops being offered for
  new entries on that side. Cancel returns to the form; confirm calls
  `updateCategory`. A change that removes no used side saves directly.
- **Archive/unarchive:** unchanged calls; archive hides the row from its
  side's picker and moves it to **Archived**, unarchive returns it.
- **Add suggested categories:** shown only when
  `listMissingSuggestedCategories()` is non-empty, labelled with the count.
  It calls `addSuggestedCategories()` and announces the number added in a
  polite status line. The live query removes the action when nothing is
  missing.
- **Accessibility:** group headings label their lists; each row's accessible
  name includes its side (the archived rows show it visibly); the side control
  is a fieldset; the warning is a labelled group that moves focus to Cancel;
  the add result is a status, not an alert.

### Entry picker

`CategorizedEntryFields` keeps the field order amount → category → account →
date and the existing error wiring. The category field becomes
`app/categoryPicker.tsx`.

Collapsed state:

- Up to five recent chips for the entry's kind, newest first.
- The selected category as a chip when it is not already in the recent row,
  so the current choice is always visible. An archived stored category keeps
  the existing "(archived)" suffix.
- An **All categories** button when there is at least one available category
  not already shown. With no history and a fresh list, this is the only
  control, which is the intended one extra tap.
- No separate scroll container and no search box. At 320px the chips wrap; the
  collapsed control adds no horizontal scroll. It is no taller than the
  current chip wall, so it adds no scrolling before the category choice; the
  form keeps its amount → category → account → date order, and the amount
  field keeps its add-mode autofocus.
- The tap budget holds: a valid preselection costs no category tap (Add,
  Save); a recent chip costs one; **All categories** costs one more, and only
  when the wanted category is not in the recent row.

Expanded state:

- The full active list for the entry's kind, including both categories and
  excluding other archived categories. In correction, the entry's stored
  category is also present even when archived or no longer offered.
- Vertical rows, not chips, so a long list fits the single column.
- The trigger carries `aria-expanded` and `aria-controls`. Opening focuses the
  selected option if present, otherwise the first option. Escape or the
  trigger closes and returns focus to the trigger. Selecting closes, moves
  focus to the newly selected chip, and leaves the list closed.
- It is an inline disclosure, not a dialog: no history entry, no scroll lock,
  and the phone's back button keeps its form behavior.
- Each option's accessible name states its side — "Groceries, Expenses
  category", "Salary, Income category", "Other, Both category". The recent
  group has a **Recent** heading; the expanded list is labelled **All
  categories**.

### Available categories and preselection

`app/entryEditor` derives the two lists it passes to the form:

```ts
const available = categories.filter(
  (category) => !category.archived && sideOffers(category.side, kind),
);
const pickerCategories =
  mode === 'edit' && storedCategory !== undefined && !available.includes(storedCategory)
    ? [...available, storedCategory]
    : available;
```

The stored category is appended only in correction, and only when it is not
already available. `listRecentCategories(kind)` supplies the recent row; the
picker filters it against the available ids defensively.

Add-mode preconditions change from "every category is archived" to "no
category is active and offered for this kind". The empty state's copy names
the side and links to Categories.

The slice-9 preselection gains one condition:

```ts
const category = categories.find((candidate) => candidate.id === remembered);
return category !== undefined &&
  !category.archived &&
  sideOffers(category.side, kind)
  ? remembered
  : null;
```

A remembered category that is archived or no longer offered is ignored. A
valid remembered category is selected even when it is not in the recent row;
the picker renders it as the selected chip.

The remembered id is the last category *added* for the side, as slice 9
defined it; recents are ordered by entry date. A backdated add or a removed
entry can therefore make the preselection differ from the first recent chip.
The picker shows both truthfully: the selection is the remembered id, and the
recent row keeps its date order. Correction still does not write either
remembered id.

### Reports and lists — explicitly unchanged

- `monthSummary` still groups with `expenseTotals`, which filters
  `kind === 'expense'`. A category whose side changed still joins by id and
  still appears with its expense history. A category with expense history
  stays in the home report even when it is no longer offered for expenses.
- `categoryEntries` still filters `kind === 'expense'` and matches
  `categoryId`. Side is never consulted.
- `listIncome` still joins the category by id and shows its name regardless of
  side.
- `listAccountBalances`, transfers, and the home comparison are untouched.
- `categoryEntries` for a category that no longer exists still degrades to
  "Uncategorized", as before.

## Edge cases

| Case | Result |
|---|---|
| Fresh install | 13 categories: nine expense starters and Salary, Freelance, Gifts, Other income; no both categories |
| Existing ledger, category used only by expenses | `expense` |
| Existing ledger, category used only by income | `income` |
| Existing ledger, category used by both | `both` |
| Existing ledger, unused `cat_housing` | `expense` |
| Existing ledger, unused user-created category | `both` |
| Migration runs twice | Second run writes nothing; ids, names, archive flags, entries, and settings unchanged |
| Row already has a valid side | Untouched |
| Older cached app adds a category after migration | Next boot infers it by use; unused becomes `both` |
| Add expense "Salary" while income "Salary" exists | Allowed; two rows, one per list |
| Add both "Salary" while either side has "Salary" | Refused as a duplicate |
| Rename to a name used only by the other side | Allowed |
| Rename to a name used by an overlapping side | Refused; message names the existing side |
| Change a both category to expense with income history | Warning; confirm keeps the income entries labelled and in the income list; the category stops being offered for income |
| Change an expense category to income with expense history | Warning; home report and category list unchanged; the category stops being offered for expenses |
| Correct an expense whose category is now income-only | Stored category shown and selected; saving it unchanged succeeds |
| Correct an expense and choose a different income-only category | Refused with `category-side-mismatch` |
| Correct an expense whose category is archived | Stored category allowed, as before; another archived category refused |
| Archive a both category | Hidden from both pickers; still under Archived; unarchive returns it to Both |
| Add expense when only income categories are active | Side-specific empty state with a Categories link |
| Seven categories used for expenses | Five most recently used by entry date are shown; the rest are under All categories |
| Both category used by expense and income | Recent independently for each side |
| Last-used category archived or side-invalid | No preselection |
| Last-used category valid but absent from recents | Preselected and rendered as the selected chip |
| Last entry for a category removed | The category drops out of the recent row; a remembered id still selects it because the category row exists and is valid |
| All categories in correction | Includes the stored category even when archived or side-mismatched; excludes other archived rows |
| Suggested action on a ledger missing some | Adds only the missing rows; second run adds nothing |
| Suggested row renamed or archived | Counts as present by id; not re-added |
| Suggested name held by an overlapping side | Skipped; no duplicate name in the list |
| Suggested name held only by the other side | Added; the name exists once per list |
| v1 backup restore | Sides inferred from the file's entries with the same matrix; entries untouched |
| v1 backup that already carries a valid side | Side kept |
| v2 backup restore | Sides exactly as saved |
| Older app opens a v2 backup | Its existing newer-version message; no data parsed |
| Home report after a category side change | Unchanged for every entry, including the changed category |
| Income list with an expense-only category | Still lists the income and its category name |
| 320px width | Chips wrap; All categories is a vertical list; no horizontal scroll |
| Offline | No network path; everything is local |

## Invariants the program design and tests must preserve

- After `initialize()`, every category has a valid `side`; no UI or ledger
  path writes a category without one.
- The migration and the backup v1 → v2 migration classify with the same pure
  function and the same original-starter id set.
- No entry row, amount, date, account, or category id changes because of this
  slice. Side changes, migration, suggestions, and restore never rewrite
  entries.
- Side governs offering; history is never filtered by side.
- `monthSummary`, `categoryEntries`, `listIncome`, balances, and transfers are
  byte-for-byte unchanged for the same entries.
- Uniqueness is name key + side overlap, across active and archived
  categories. The same name may exist once per non-overlapping list.
- New entries require an active category offered for the entry's kind. A
  correction may keep its stored category regardless of archive or side; any
  other choice must be active and offered.
- Recents are derived per side, at most five, newest by entry date then id,
  excluding archived and side-mismatched categories.
- The last-used category is preselected only when it exists, is active, and is
  offered for the entry's kind.
- The suggested action is additive and idempotent: it never renames, changes a
  side, archives, unarchives, or overwrites, and a second run adds nothing.
- A fresh install seeds both suggested sets; an existing ledger gains no
  category except through the explicit action.
- `SCHEMA_VERSION` stays `1`; no table or index changes. `BACKUP_SCHEMA_VERSION`
  becomes `2`.
- A v1 backup restores; a v2 backup restores exactly; an older app refuses a
  v2 file with its existing message.
- Slice 9's remembered-category settings survive the database migration and
  are still absent from backups; restore still drops them.
- No new route or top-level screen; the phone layout has no horizontal scroll
  at 320px.
- The picker and Categories screen announce each category's side, the recent
  group, and the All categories control; focus follows the rules above.

## Testing

| Seam | Cases |
|---|---|
| `domain/backup` | v1 fixture without sides infers each row of the matrix; v1 with a valid embedded side keeps it; v2 without a side is damaged; v2 round-trips sides; a v3 file still reports newer-version |
| `domain/categories` | side offering, overlap, use collection, and inference for the five-row matrix |
| `data/ledger.initialize` | fresh install seeds 13; v1 database migrates by use; unused starter vs unused user category; idempotent second run; no entry/name/archive/settings change; remembered ids preserved |
| `data/ledger` category writes | side required; duplicate within overlapping side; same name across non-overlapping sides; archived name blocks; rename self allowed; side change with history allowed; usage counts |
| `data/ledger` entry writes | expense rejects income-only; income rejects expense-only; both accepted; correction keeps a side-mismatched stored category; switching to a mismatch rejected; archive rules unchanged |
| `data/ledger` recents | per-side order, five bound, archived and mismatched skipped, both category independent, deleted entry drops |
| `data/ledger` suggested | fresh install set; only missing added; second run no-op; renamed/archived by id counts present; overlap name collision skipped; non-overlap added; existing rows untouched |
| `data/ledger` reports | expense with a now-income category still in `monthSummary` and `categoryEntries`; income with an expense-only category still in `listIncome`; home totals unchanged |
| Screens | Categories groups and side control; warning confirm/cancel; suggested action visibility and status; add/income picker filtering; recent row and All categories; correction keeps the stored category; side announcements and focus |
| Backup flow | export v2, restore it; restore a real pre-change v1 file into a test copy; old-app refusal is covered by the existing version test |

No test runs against the live ledger. The scope gate's pre-build check — take
a fresh backup and restore it into a test copy before the migration reaches
the real ledger — was not run in the build session; it was run at release on
2026-12-13 against the real v1 backup and passed. See
`docs/agents/slice-10-real-data-check-handoff.md`.

## Decision log

| Decision | Choice | Reversibility |
|---|---|---|
| Category attribute | Stored `side` on `Category`: `expense`, `income`, `both` | Low after backups exist; scope-fixed |
| Naming | `side`, not `kind`, matching `CONTEXT.md` | High; code rename |
| Old rows | Boot migration writes the side; no lazy "both" fallback | High |
| Dexie | No version bump; `side` unindexed; old cached apps still open the database | High |
| Inference | One pure function; use by kind; unused original starter → expense; other unused → both | High; affects only unclassified rows and v1 files |
| Backup | v2 with a v1 → v2 migration; keep a valid embedded side | Low; one-way compatibility, scope-fixed |
| Uniqueness | Name key + side overlap, active and archived | High; validation rule |
| Entry writes | Side-aware; the stored category is exempt on correction | High |
| Recents | Derived from entry date desc, id desc; at most five; per side | High |
| Picker | Recent chips + All categories disclosure; no search, favourites, or manual order | High |
| Categories screen | Three active side groups + one Archived group; one add form with a group-preset side | High |
| Suggested sets | Fixed nine + four; additive; id presence + name-overlap detection | High |
| Side-change warning | UI confirmation; the ledger allows the change | High |
| Reports | No side filter anywhere | High |
| North star | Record `side`; close the open seed-list note | Documentation only |

## Wayfinder check

The destination is unchanged: the user can use the app as their only ledger —
log in seconds, see this month by category, trust the number, and keep the
ledger safe.

Slice 10 is the next movement on the existing map. The ledger is complete and
live; the shared category list is the remaining gap both entry flows hit, and
slice 9 deliberately deferred recent-first ordering and All categories to this
slice. The scope gate re-checked the order on 2026-12-12 and found no reason to
move it.

This gate surfaces no new fog and no decision that needs its own ticket. The
one compatibility boundary — backup v2 — is already in the scope and the north
star. The suggested list is fixed; the picker, the groups, and the warning are
slice-scoped UI. The route after this slice is unchanged.

## Domain-model check

`CONTEXT.md` already defines every term this slice uses: **Category**,
**Category side**, **Expense category**, **Income category**, **Both
category**, **Suggested category**, **Recent category**, **Active category**,
and **Archived category**. The scope gate added them; this gate adds none.

The code deliberately uses `side` rather than the scope handoff's provisional
`kind`, because the glossary defines the concept as a side and lists "kind"
under _Avoid_. Entry kind remains the entry's discriminator; category side is
a different axis.

No ADR is warranted: the side model is the product scope's, the backup
versioning rule is already in the north star, and the remaining choices are
reversible at slice cost.
