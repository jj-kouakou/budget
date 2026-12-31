# Slice 11 Architecture — Monthly category targets

**Slice scope:** one optional recurring monthly target per Expense or Both
category; targets are edited on the category form and compared with actual
spending on Home and category detail for every month. No rollover, enforcement,
forecast, overall target, or income target.

**Status:** architecture decided 2026-12-30; built and reviewed 2026-12-30;
closed out 2026-12-30; deployed 2026-12-30.

Extends `docs/architecture/north-star.md`,
`docs/architecture/slices/slice-10-architecture.md`,
`docs/architecture/slices/slice-01-architecture.md`,
`docs/architecture/slices/slice-02-architecture.md`,
`docs/architecture/slices/slice-04-architecture.md`, and
`docs/architecture/slices/slice-07-architecture.md`. It reopens nothing they
settled. It adds one optional attribute to the existing category model; it
does not add a target collection, a new route, or a new entry kind.

## What this slice adds

- One optional stored category attribute, `monthlyTargetMinor?: number`, a
  positive integer in minor units. It is absent when the category has no
  target and is never stored on an entry.
- A pure domain module, `domain/targets`, for target validity, target
  visibility, and target progress.
- `CategoryInput` gains optional `monthlyTargetMinor?: number | null` with
  explicit add/update semantics: `undefined` preserves on update, `null`
  clears, and a positive safe integer sets a target.
- Two ledger error codes: `invalid-category-target` and
  `category-target-not-allowed`.
- Read-model additions:
  - `CategorySpend` (Home month rows) gains optional `target?: TargetProgress`.
  - `CategoryEntries` (category detail) gains optional `target?: TargetProgress`.
  - A visible target on an active Expense/Both category with no current or
    previous spending is included in `monthSummary` rows so the target is not
    invisible until spending occurs.
- The category add/edit form gains an optional **Monthly target** amount field
  for Expense/Both categories.
- Home category rows and category detail show target progress using one shared
  presentational formatter. No new route or top-level screen.
- **Backup schema version 3**, with a no-op v2 → v3 migration and optional
  target validation in `parseCategory`. Existing v2 backups restore with no
  targets; v3 round-trips targets; older app copies refuse v3 with their
  existing newer-version message.
- **No Dexie version bump**: `SCHEMA_VERSION` stays `1`; no table, key, or
  index changes. No boot migration is needed because the new property is
  optional.
- **No entry, balance, income, transfer, or spending-total change**:
  targets only compare existing expense spending.

There are **no endpoints**. The app remains static files plus IndexedDB;
`Ledger` is still the whole application API.

## The durable question — checked

This slice adds one compatibility boundary and no unilateral hard-to-reverse
decision.

- **Backup v3 is the one-way boundary.** The scope fixed it: a v2 backup
  restores with no targets, a v3 backup restores targets exactly, and an older
  app refuses v3 with its existing newer-version message. The north star
  already makes the versioned JSON backup the only migration path; slice 10
  established the mechanism. **No flag is raised.**
- **The target is an optional attribute of `Category`, not a new ledger
  model.** Accounts still carry balances; entries are still effects; spending
  still counts expenses only; targets never rewrite or block entries.
- **Hidden targets are retained, not deleted.** Archiving a category or
  changing it to Income hides its target from comparisons; changing back
  restores it. This follows the scope's explicit rule and keeps a target from
  disappearing because of a temporary side or archive change.
- **Target history is not stored.** One current target applies to every month.
  Changing or clearing it changes comparisons for all months; adding
  per-month history later would be a new slice and would not rewrite entries.
- **North-star reconciliation.** The north star's settled boundaries already
  allow optional target comparisons (the vision was narrowed to permit them)
  and continue to exclude rollover, enforcement, and forecasting. No north-star
  field or boundary changes; the optional attribute is recorded here as
  slice-scoped. `CONTEXT.md` gains **Monthly target** and **Target progress**.

No ADR is warranted: the product scope fixed the target model and backup
compatibility; the remaining choices are reversible at slice cost.

## Inherited, not re-decided

- Single user, local-first, installable PWA; IndexedDB via Dexie; static
  hosting; no backend, auth, sync, or server-side validation.
- One `entries` collection with a `kind` discriminator; integer minor units;
  local `YYYY-MM-DD` dates; months are `YYYY-MM` prefixes.
- Spending counts expenses only. Transfers, openings, and income never enter a
  category total or a target comparison.
- Accounts carry balances; entries are effects; no stored balance.
- Categories are flat, user-managed, one per expense/income, archived rather
  than deleted. Every category has a side (`expense`, `income`, `both`).
- Side governs offering; history is never filtered by side.
- `Ledger` is the only persistence seam. Screens read through `useLiveQuery`.
- Correction is in place; removal is final.
- Restore replaces, never merges.
- Single-tab assumption; no cross-tab coordination.
- The phone-first column stays; no laptop layout.
- Slice 9's remembered-category settings and slice 10's category sides survive
  this slice; targets are independent of both.

## Domain model

### Target attribute

```ts
export interface Category {
  id: string;
  name: string;
  side: CategorySide;
  archived: boolean;
  monthlyTargetMinor?: number; // positive safe integer; absent when none
}

export interface TargetProgress {
  targetMinor: number;
  remainingMinor: number; // targetMinor - spentMinor; negative means over
}
```

`monthlyTargetMinor` is a **monthly** amount, not a total, not a running
balance, and not a stored snapshot. One value applies to every month until the
owner changes or clears it. It belongs to the category, just as side does; no
entry carries a target.

`TargetProgress` is a read-model value derived from the category target and
the month's expense spending. It is never stored.

### Target visibility

A target is **visible** when all of these are true:

1. the category exists;
2. the category is not archived;
3. `sideOffers(category.side, 'expense')` is true (Expense or Both);
4. `category.monthlyTargetMinor !== undefined`.

The stored value is retained when the category is archived or changed to
Income-only; it is merely hidden. Changing back restores it without a rewrite.

| Category state | Target stored | Target visible / compared |
|---|---|---|
| Active Expense or Both | yes | yes |
| Active Expense or Both | no | no |
| Active Income-only | yes (hidden) | no |
| Active Income-only | no | no |
| Archived, any side | yes | no |
| Archived, any side | no | no |

A Both category's target compares **expense spending only**; income entries
using the same category never count.

### Pure target module

`domain/targets` imports only `Category`, `sideOffers`, and `TargetProgress`.
It exports:

```ts
export function isValidMonthlyTarget(value: unknown): value is number;

export function visibleExpenseTarget(
  category: Category | undefined,
): number | undefined;

export function targetProgressFor(
  targetMinor: number | undefined,
  spentMinor: number,
): TargetProgress | undefined;
```

- `isValidMonthlyTarget` is true only for a safe integer greater than zero.
  Zero, negative numbers, fractions, NaN, and non-numbers are invalid.
- `visibleExpenseTarget` applies the visibility rule above and returns the
  stored target only when visible.
- `targetProgressFor` returns `undefined` when there is no target; otherwise
  `{ targetMinor, remainingMinor: targetMinor - spentMinor }`. A zero
  remaining amount is not over; a negative remaining amount is over.

The same validator is used by category writes, backup parsing, and tests. The
screen parses input with the existing `parseAmount` helper before calling the
ledger; the ledger never trusts the screen.

## Storage — unchanged Dexie schema v1

| Table | Key | Indexes | Row shape used by this slice |
|---|---|---|---|
| `categories` | `id` | — | `{ id, name, side, archived, monthlyTargetMinor? }` |
| `entries` | `id` | `date` | unchanged |
| `accounts` | `id` | `createdAt` | unchanged |
| `settings` | `id` (`'app'`) | — | unchanged |

`SCHEMA_VERSION` stays `1`. The target is an ordinary optional property on
the category row; it is not indexed, so no Dexie version bump is needed.
Existing category rows without the property are valid and mean “no target”.
No boot migration or backfill runs.

When a target is cleared, the stored row is normalized **without** the
`monthlyTargetMinor` property rather than keeping a zero/null sentinel.
`setCategoryArchived` continues to patch only `archived`, so archiving and
unarchiving preserve a target. Old cached app copies can still open the
database; an older app that updates a category by patching name/side leaves an
unknown target property in place, and its own backup is a v2 file that the new
app restores without targets unless the property is present.

## Backup — v3 with a v2 → v3 migration

`BACKUP_SCHEMA_VERSION = 3`. A v3 category may carry `monthlyTargetMinor`.

```ts
export interface Category {
  id: string;
  name: string;
  side: CategorySide;
  archived: boolean;
  monthlyTargetMinor?: number;
}
```

### v2 → v3

`MIGRATIONS[2]` is a no-op that returns the data unchanged. Genuine v2 files
have no target property; `parseCategory` treats its absence as no target. If a
v2 file happens to carry a valid target property, the v3 parser accepts it;
an invalid property makes the file damaged. No entry, account, side, or
settings field is rewritten.

### Category parsing

`parseCategory` keeps requiring `id`, `name`, a valid `side`, and boolean
`archived`. It additionally checks `monthlyTargetMinor` only when the property
is present:

- present and not a positive safe integer → `damaged`;
- present and valid → include it on the returned `Category`;
- absent → return a `Category` without the property.

`createBackupFile`, `readBackupData`, and `restoreBackup` need no structural
change: category rows already carry the optional property and restore copies
the saved rows.

### Compatibility

- A v2 backup restores with no targets.
- A v3 backup restores targets exactly.
- A v3 backup without a target on a category restores that category without a
  target.
- An older app reading schema version `3` fails with its existing
  `newer-version` message before parsing data.
- `SCHEMA_VERSION` stays `1`; a new app can open the same Dexie database.

## Module seams

```mermaid
flowchart LR
  CatScreen["CategoriesScreen"] --> Ledger["createLedger(db)"]
  Home["HomeScreen"] --> Ledger
  Detail["CategoryEntriesScreen"] --> Ledger
  Ledger --> Cats["data/ledgerCategories\ncategory writes + target preservation"]
  Ledger --> Reports["data/ledgerReports\nmonthSummary + categoryEntries target"]
  Cats --> Targets["domain/targets\nvalidity · visibility · progress"]
  Reports --> Targets
  Backup["domain/backup\nv3 + v2→v3"] --> Targets
  Backup --> DB[("BudgetDatabase\ncategories.monthlyTargetMinor?")]
  CatScreen -. "useLiveQuery" .-> Ledger
  Home -. "useLiveQuery" .-> Ledger
  Detail -. "useLiveQuery" .-> Ledger
  Home --> TargetText["app/targetProgress\nshared label formatting"]
  Detail --> TargetText
```

- **`domain/types`** gains the optional `Category.monthlyTargetMinor` field and
  the `TargetProgress` type.
- **`domain/targets`** is new and pure: target validity, visible-target rule,
  and progress calculation. It imports no Dexie.
- **`data/ledgerShared`** gains the target field on `CategoryInput`, the two
  error codes, and the optional `target` field on `CategorySpend` and
  `CategoryEntries`.
- **`data/ledgerCategories`** owns target validation and preservation on
  `addCategory` and `updateCategory`. `setCategoryArchived` remains a patch of
  `archived` only, preserving the target.
- **`data/ledgerReports`** owns the read-model attachment of `TargetProgress`
  for Home and category detail. No screen computes target visibility or
  progress itself.
- **`domain/backup`** bumps the version and validates the optional property. It
  uses the same target validator as the ledger.
- **`app/targetProgress`** is a small presentational formatter shared by Home
  and category detail: it turns a `TargetProgress` plus currency settings into
  target/remaining/over text. It does not query or mutate the ledger.
- **`app/screens/CategoriesScreen`** owns the optional target input, parsing,
  error copy, and preserving a hidden target when the side is Income-only.
- **`app/screens/HomeScreen`** and **`app/screens/CategoryEntriesScreen`** own
  layout and accessible names; they render the target text and never recompute
  visibility.
- **`data/ledger.ts`**, `data/seed.ts`, `data/ledgerBackup.ts`, the entry
  forms, the router, and `App.tsx` need no new route or signature beyond the
  re-exported `CategoryInput` change.

Applying the deletion test: deleting `domain/targets` would duplicate the
positive-integer rule, archived/income-only visibility, and remaining/over
arithmetic in writes, both reports, backup parsing, and screens. Deleting the
report target fields would force Home and category detail to resolve
categories and targets themselves. Both earn their place.

No new adapter is introduced. `Ledger` remains the single persistence seam;
screens cross it exactly as tests do. The target formatter is deliberately
shallow because it only centralizes copy/formatting and has no varying adapter.

## Interfaces

```ts
export interface CategoryInput {
  name: string;
  side: CategorySide;
  /**
   * undefined: add has no target; update leaves the stored target unchanged
   * null: remove the target
   * number: set a positive safe-integer target (must be expense-capable)
   */
  monthlyTargetMinor?: number | null;
}

export interface TargetProgress {
  targetMinor: number;
  remainingMinor: number; // negative when over
}

export interface CategorySpend {
  categoryId: string;
  name: string;
  amountMinor: number;
  previousAmountMinor: number;
  target?: TargetProgress;
}

export interface CategoryEntries {
  month: MonthKey;
  categoryId: string;
  categoryName: string;
  totalMinor: number;
  target?: TargetProgress;
  rows: EntryListItem[];
}
```

`Ledger` method signatures stay the same; only `CategoryInput` grows an
optional field. `addCategory` and `updateCategory` keep their existing names.

`Category` gains `monthlyTargetMinor?: number`. `listCategories` and
`listRecentCategories` return it as stored; no sorting or filtering changes.

### Error codes

```ts
| 'invalid-category-target'    // new: not a positive safe integer
| 'category-target-not-allowed' // new: explicit target on an income-only side
```

`categoryErrorMessage` in the Categories screen maps them to:

- `invalid-category-target`: “Enter a positive monthly target.”
- `category-target-not-allowed`: “Only categories available for expenses can
  have a monthly target.”

## Write paths

### `requireCategoryTarget`

A small internal helper over `isValidMonthlyTarget`:

- `undefined`/`null` means no new target value;
- any other value must satisfy `isValidMonthlyTarget`, otherwise throw
  `LedgerError('invalid-category-target', …)`.

The screen's parser also rejects zero, negative, malformed, and non-positive
input before calling the ledger; the ledger remains the authority.

### `addCategory(input)`

One `rw` transaction over `categories`:

1. `requireCategoryName(input.name)` — unchanged trim and 1–60 rule.
2. Validate the side with `isCategorySide`; otherwise
   `invalid-category-side`.
3. If `input.monthlyTargetMinor` is a non-null value:
   - validate it with `isValidMonthlyTarget`; otherwise
     `invalid-category-target`;
   - require `sideOffers(input.side, 'expense')`; otherwise
     `category-target-not-allowed`.
4. `requireUniqueCategoryName(trimmed, input.side)`.
5. Add `{ id: crypto.randomUUID(), name, side, archived: false }`, plus
   `monthlyTargetMinor` only when a valid target was supplied.
6. Return the row.

A new category with side `income` never stores a target. A new `expense` or
`both` category can omit the field or provide a positive target.

### `updateCategory(id, input)`

One `rw` transaction over `categories`:

1. Read the row; missing → `unknown-category`.
2. Trim and validate the name and side as above.
3. Resolve the next stored target:
   - `input.monthlyTargetMinor === undefined`: **preserve**
     `row.monthlyTargetMinor`, whether visible or hidden. This is what lets a
     form that hides the target field on an Income-only side save a name/side
     change without deleting the hidden target.
   - `input.monthlyTargetMinor === null`: **clear** the target.
   - a number: validate `isValidMonthlyTarget` (`invalid-category-target`);
     require `sideOffers(input.side, 'expense')`; otherwise
     `category-target-not-allowed`; use it.
4. `requireUniqueCategoryName(trimmed, input.side, id)`.
5. Write the normalized category row with the new name, side, unchanged
   archive flag, and `monthlyTargetMinor` only when the resolved target is
   defined.

No entry is read or written. Changing a target never rewrites an entry or a
month total. A side change from Expense to Income with `monthlyTargetMinor`
omitted preserves the hidden target; changing back to Expense with it omitted
makes the same target visible again. Clearing is explicit via `null`.

### `setCategoryArchived(id, archived)`

Unchanged: it patches only `archived`. Archiving hides the target through the
visibility rule; unarchiving restores the same stored target. There is no
target write on archive/unarchive.

## Read paths and screens

| Route | Screen | Change |
|---|---|---|
| `#/` / `#/?m=YYYY-MM` | Home | target progress on targeted rows; targeted zero-spend rows included |
| `#/category?m=…&c=…` | Category entries | target progress above entries |
| `#/categories` | Categories | optional target input on add/edit forms |
| All other routes | — | unchanged |

No route is added or renamed.

### `monthSummary(month)`

One `r` transaction over `entries` and `categories`, extending the existing
query:

1. Validate the month as before.
2. Read current and previous month entries and compute `expenseTotals` as
   before.
3. Read all categories once into a map (one user's category set is small; the
   existing `bulkGet` of spending categories is replaced by this map).
4. Build the category-id set as the union of:
   - current-month expense categories;
   - previous-month expense categories;
   - every active Expense/Both category with a visible
     `monthlyTargetMinor` (even when both spending amounts are zero).
   `UNCATEGORIZED_CATEGORY_ID` is never targeted.
5. For each id, build the existing row fields. When the category has a visible
   target, attach:
   ```ts
   target: { targetMinor, remainingMinor: targetMinor - currentAmountMinor }
   ```
   using `targetProgressFor`. Omit the optional `target` property entirely
   when no visible target exists.
6. Sort rows with the existing `compareSummaryRows`; compute `totalMinor` and
   `previousMonthHasSpending` exactly as before.

Consequences:

- A targeted category with zero spending appears on Home with `$0.00` spent
  and its target/remaining amount. This is necessary for “each category with a
  target shows the target”; otherwise a target would disappear before the
  first purchase.
- An untargeted category with zero current and previous spending still does not
  appear.
- An archived or Income-only category never contributes a target, even if it
  has spending or a stored target.
- A targeted Both category counts expense spending only.
- Previous-month amounts and `previousMonthHasSpending` remain actual-only;
  target progress is attached to the row for the month being viewed.
- `totalMinor` is still the sum of current expense amounts, not targets; no
  overall target is introduced.
- Existing snapshots with no targets have the same fields and values; the
  optional `target` key is absent, preserving current report equality.

### `categoryEntries(month, categoryId)`

Extends the existing query:

1. Keep the existing expense filtering, entry ordering, account lookup, and
   category-name resolution.
2. Read the category row (already read for the name).
3. If `categoryId` is not `UNCATEGORIZED_CATEGORY_ID` and the category has a
   visible target, attach
   `target: { targetMinor, remainingMinor: targetMinor - totalMinor }` using
   `targetProgressFor`; otherwise omit `target`.
4. Return the same `month`, `categoryId`, `categoryName`, `totalMinor`, and
   `rows`.

A targeted category with no entries still returns its target progress; the
screen shows the target and the existing empty-entries message. An archived
or Income-only category omits the target even when its history is listed.

### Home screen

The existing comparison and current-only list variants render the same row
information plus target progress when `row.target` is present:

- The current spent amount remains in its existing column.
- A target line shows the target and either **remaining** or **over** text
  from the shared formatter, e.g. `Target $500.00 · $80.00 remaining` or
  `Target $500.00 · $50.00 over`.
- The previous-month column remains the previous month's actual amount; no
  previous target column is added.
- A targeted row is tappable even when its current amount is zero so the
  owner can reach category detail and see the target/empty state. Untargeted
  zero rows keep the existing disabled behavior.
- Accessible names include the category name, current amount, previous amount
  where shown, target, and remaining/over text. Colour is never the only
  status signal.
- The headline `Spent` total and `homeBreakdown` logic are unchanged except
  that targeted zero-spend rows make `rows.length` non-zero. The existing
  empty state still appears only when no rows (including no visible targets)
  exist.
- No target summary/overall target is added.

### Category detail screen

If `entries.target` is present, render the same target progress above the
entry list alongside the existing `Spent` total. The entry list, empty state,
back navigation, and row actions are unchanged. Untargeted categories look
exactly as before.

### Categories screen

The add and edit forms gain one optional **Monthly target** field:

- The screen loads settings with `useLiveQuery(() => ledger.getSettings())`
  alongside categories so it can parse and format with the ledger's currency
  exponent. It waits for both before rendering the forms.
- The field is visible only when the current form side offers expenses
  (`Expense` or `Both`). It is absent for `Income`.
- In the add form, the target starts blank. Blank means no target
  (`undefined` or `null`); valid positive input is sent as
  `monthlyTargetMinor`; invalid input shows the field error and does not call
  the ledger. Switching to Income hides the field and sends no target;
  switching back shows the retained form text.
- In the edit form, a category with a stored target initializes the field with
  `formatAmountInput(category.monthlyTargetMinor, exponent)`; a category
  without one starts blank. While the edit side is Expense/Both, blank sends
  `null` (clear) and valid input sends the number. While the edit side is
  Income, the field is hidden and the form sends `undefined`, preserving any
  stored hidden target. This includes saving a name change on an Income
  category that has a hidden target.
- Changing a category from Expense/Both to Income and confirming the existing
  side-change warning keeps the stored target hidden; returning it to
  Expense/Both shows the same target again.
- Add success clears the target field along with the name and keeps the
  chosen side; the form stays ready for the next category.
- The category list rows need not display the target; the edit form and the
  two progress surfaces are the target surfaces in this slice.
- The existing side-change warning object carries the resolved `CategoryInput`
  (including target semantics), so warning confirmation and direct save use the
  same write path.

No target control is added to entry forms, quick-add, transfers, income,
accounts, or backup screens.

## Edge cases

| Case | Result |
|---|---|
| Fresh install / existing ledger without targets | No category has `monthlyTargetMinor`; all reports and screens match pre-slice behavior |
| Add Expense/Both category with valid target | Target stored; Home/category detail show it |
| Add Income category with no target | No target field; no property stored |
| Add Income category with a target supplied directly to ledger | `category-target-not-allowed` |
| Add category with zero, negative, fractional, or unsafe target | `invalid-category-target` |
| Add category with target above safe integer | `invalid-category-target` |
| Update target to a new positive amount | Stored; all months compare against the new target |
| Update target to blank from the edit form | Sends `null`; property removed; target disappears from all months |
| Update name/side without passing target | Existing target preserved (visible or hidden) |
| Change Expense/Both category to Income with target | Target hidden and preserved; comparisons stop showing it |
| Change Income category with hidden target back to Expense/Both | Same target visible again |
| Archive category with target | Target hidden; spending history remains; row has no target |
| Unarchive category with target | Same target visible again |
| Change Both category target | Compares expense spending only; income entries ignored |
| Category with target but no current/previous spending | Appears on Home with spent 0 and target progress; category detail reachable |
| Category without target and no spending | Still absent from Home, as before |
| Target exactly equal to spending | Remaining is zero; not over |
| Spending exceeds target | Remaining is negative; screen shows an explicit over amount |
| Category has target and current spending but is archived | Home row still shows history; target omitted |
| `categoryEntries` for uncategorized id | No target |
| `categoryEntries` for category with target and no entries | Target shown; existing empty message remains |
| v2 backup restore | Restores with no targets |
| v3 backup restore | Restores targets exactly; absent stays absent |
| v3 backup with invalid/zero/negative/fractional target | `damaged` |
| Older app opens v3 backup | Existing newer-version message; no data parsed |
| Old cached app opens database with target | Database still opens; patching name/side leaves target property in place; v2 export may carry it and new app restores it if valid |
| `SCHEMA_VERSION` check | Stays `1`; no Dexie version bump |
| Entry form / quick add | Unchanged; target never blocks or alters entry writes |
| 320px phone width | Target field and progress text fit without horizontal scroll |
| Offline | No network path; everything remains local |

## Invariants the program design and tests must preserve

- `monthlyTargetMinor`, when present, is a positive safe integer and is stored
  only on `Category`, never on an entry or account.
- A target is visible only when the category exists, is not archived, is
  offered for expenses, and has a target value.
- Archived and Income-only categories hide but do not delete stored targets;
  unarchiving or returning to an expense-capable side restores the same value.
- `CategoryInput` semantics: omitted target preserves on update; `null`
  clears; an explicit number is validated and requires an expense-capable
  resulting side. `addCategory` has no prior value, so omitted/null means no
  target.
- No entry, account, balance, income, transfer, opening, or spending total is
  changed by setting, changing, clearing, archiving, or side-changing a
  target.
- Target progress uses expense spending only and equals
  `targetMinor - spentMinor`; zero is remaining, negative is over.
- `monthSummary` includes active visible-target categories even with zero
  spending; it does not include untargeted zero-spend categories or hidden
  targets. Existing optional properties are omitted when absent.
- `monthSummary.totalMinor`, `previousMonthHasSpending`, and
  `categoryEntries.totalMinor` retain their existing meanings.
- `SCHEMA_VERSION` stays `1`; no Dexie schema/index/table change and no boot
  migration.
- `BACKUP_SCHEMA_VERSION` becomes `3`; v2 restores without targets, v3
  round-trips targets, v4 is newer-version, and invalid targets are damaged.
- No new route or top-level screen; the phone-first column and ten-second
  quick-add path are unchanged.
- Target progress and status are announced in text and accessible names, not
  colour alone.

## Testing

| Seam | Cases |
|---|---|
| `domain/targets` | valid/invalid target values; visibility for active Expense, Both, Income, archived, missing; progress under/equal/over and no target |
| `data/ledger` category writes | add target; clear with null; omitted target preserves; reject invalid target; reject target on Income-only; Both allowed; archive/unarchive preserves; Expense→Income preserves hidden; Income→Expense restores; name-only edit preserves; uniqueness unchanged; existing callers without target unchanged |
| `data/ledger` reports | `monthSummary` target attachment and zero-spend targeted rows; hidden archived/income targets omitted; untargeted zero rows excluded; previous amounts unchanged; total unchanged; Both counts expenses only; `categoryEntries` target progress with/without entries; uncategorized no target; exact object equality with no targets |
| `domain/backup` | v2 restore no targets; v3 roundtrip; v3 absent target valid; invalid/zero/negative/fractional target damaged; v4 newer-version; v3 older-app refusal existing behavior |
| Backup flow | export v3, restore; `readBackupData` carries target; `restoreBackup` replaces with target; existing v2 fixture restores without target |
| Screens | Categories target field visibility by side; add/edit/clear/invalid input; hidden target preservation; Home target rows in comparison and current-only; zero-spend targeted row; tappable rule; category detail progress; accessible names and non-colour status; 320px no horizontal scroll; quick-add unchanged |
| Existing suites | All existing reports, entries, categories, backup, and screen tests pass; no target property appears in pre-slice object snapshots |

No test uses the real ledger or `.scratch/` data; tests use fresh in-memory
Dexie databases and synthetic values.

## Decision log

| Decision | Choice | Reversibility |
|---|---|---|
| Target ownership | Optional `monthlyTargetMinor` on `Category` | Medium; one-way only through backups, but simple data migration later |
| Dexie | No schema version bump; unindexed optional property | High |
| Backup | Schema v3; v2 → v3 no-op; optional target validation | Low after v3 backups exist; scope-fixed |
| Hidden targets | Retain on archive/income side change; hide via visibility rule | High |
| Input semantics | `undefined` preserve, `null` clear, number set; explicit target requires expense-capable side | High |
| Read model | `TargetProgress` attached by ledger reports; optional key omitted when absent | High |
| Zero-spend targets | Included in Home rows; untargeted zero rows excluded | High |
| Target editing | Category add/edit form only; no new route | High |
| Progress display | Home rows + category detail via shared formatter; text labels not colour alone | High |
| Overall target / rollover / forecast | Excluded | Scope-fixed |
| North star | No change; optional attribute recorded in slice architecture and `CONTEXT.md` | Documentation only |

## Wayfinder check

The destination is unchanged: the user can use the app as their only ledger,
record movements in seconds, see this month by category, trust the number, and
keep it safe. The vision change explicitly adds optional target comparisons as
a supporting view, not a new planning or enforcement mode.

Slice 11 is the next movement on the map: the feature-planning handoff
identified monthly category targets as the smallest slice delivering the
“make changes where necessary” half of the owner’s goal after the vision
narrowing. The scope gate fixed the target model and excluded rollover,
enforcement, forecasting, overall targets, and income targets.

This architecture introduces no new fog or ticket-sized question beyond the
implementation decisions recorded above. The backup version bump is the only
compatibility boundary and was fixed by the scope; the target model is small
and local. The route after this slice remains the backlog’s next evaluation
(notes/transactions, refunds, or further reporting) and is not reordered here.

## Domain-model check

`CONTEXT.md` now defines **Monthly target** and **Target progress**, and
records that a **Category** may have one optional monthly target. The glossary
deliberately says “monthly target,” not “budget,” “limit,” or “envelope,”
because the feature compares spending and never enforces or rolls over a
limit.

`Category.monthlyTargetMinor` is a category attribute, not a new entry field or
a new collection. `TargetProgress` is a derived read-model value, not a stored
domain entity. No ADR is warranted: the scope already settled the product
boundary and the backup versioning rule is existing north-star policy; the
remaining choices are reversible at slice cost.
