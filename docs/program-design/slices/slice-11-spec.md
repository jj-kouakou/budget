# Slice 11 Program Design Spec — Monthly category targets

- **Gate:** Slice Program Design (workflow step 5).
- **Status:** program design decided 2026-12-30; built and reviewed
  2026-12-30; closed out 2026-12-30; deployed 2026-12-30.
- **Sources:** `docs/product/slices/slice-11-scope.md`,
  `docs/architecture/slices/slice-11-architecture.md`,
  `docs/agents/slice-11-architecture-handoff.md`,
  `docs/architecture/north-star.md`, `CONTEXT.md`, and the current `src/`
  code.
- **Endpoints:** none. The app is static files plus IndexedDB; `Ledger` is the
  whole application API. This slice adds no route, no network call, and no
  server-side validation.
- **Prototype:** none. The target field reuses the existing category-form field
  pattern and the progress text reuses existing list/detail layouts; no new
  interaction or state machine needed a prototype. The 320px layout is covered
  by the manual verification and screen tests in §8 and §9.

---

## 1. Problem Statement

The app records spending and compares this month with last month, but it does
not show whether spending is tracking against a plan. The owner’s goal has a
second half — “make changes where necessary” — that needs a reference amount
for each category.

The scope permits optional recurring monthly category targets: one positive
monthly amount per Expense/Both category, compared with that month’s expense
spending. Targets are not envelopes, never roll over, never block an entry, and
never forecast.

## 2. Solution

A category can carry one optional monthly target. The owner enters or clears it
on the category add/edit form. Home and category detail show target, spent, and
remaining/over for every month using the same recurring target. Categories
without a target keep their current display. Targets are stored on the category
row, included in backup v3, and hidden—but retained—when a category is archived
or changed to Income-only.

## 3. User Stories

### Set, change, and clear a target

1. As a user, I want to set one monthly target on an Expense or Both category,
   so that I can compare spending with a plan.
2. As a user, I want to leave the target blank, so that categories without a
   target stay unchanged.
3. As a user, I want to change a target later, so that my plan can follow my
   life.
4. As a user, I want to clear a target, so that a category returns to
   actual-only reporting.
5. As a user, I want an Income-only category to have no target field, so that
   income is never treated as expense spending.
6. As a user, I want a positive-amount error when I type zero, a negative
   number, or malformed text, so that invalid targets are not saved.
7. As a user, I want one target to apply to every month, so that I do not have
   to re-enter it each month.
8. As a user, I want changing a target not to change any entry, category name,
   side, or history, so that my ledger stays trustworthy.

### See progress

9. As a user, I want Home category rows with targets to show the target,
   spent, and remaining or over, so that I can see where I stand at a glance.
10. As a user, I want untargeted categories on Home to look as they do now, so
    that the headline is not cluttered.
11. As a user, I want a targeted category with no spending yet to appear on
    Home with zero spent and its target, so that the target is visible before
    the first purchase.
12. As a user, I want a targeted category to be tappable even at zero
    spending, so that I can open its detail and see the target/empty state.
13. As a user, I want category detail to show the same target progress above
    its entries, so that the drill-down explains the Home row.
14. As a user, I want the previous-month column to remain actual spending, so
    that the comparison is not confused by a second target column.
15. As a user, I want the spending headline and month total to remain actual
    spending, so that no overall target is implied.
16. As a user, I want spending at exactly the target to show zero remaining,
    so that “on target” is not called over.
17. As a user, I want spending above the target to show an explicit over
    amount, so that I can see the size of the gap.
18. As a user, I want over-target to be informational only, so that entries
    are never blocked or warned outside the progress display.
19. As a user, I want a Both category’s target to count expenses only, so that
    income using the same category does not reduce spending.

### Archive and side changes

20. As a user, I want archiving a targeted category to hide its target from
    comparisons, so that archived categories are not presented as active plans.
21. As a user, I want unarchiving to restore the same target, so that archiving
    is not destructive.
22. As a user, I want changing a targeted category to Income to hide the
    target, so that it is never compared with income.
23. As a user, I want changing that category back to Expense/Both to restore
    the same target, so that a temporary side change does not lose my setup.
24. As a user, I want saving a name or side change on an Income category to
    preserve its hidden target, so that editing a name cannot delete it.
25. As a user, I want archived categories with spending history to keep their
    history rows without showing a target, so that history is not hidden.

### Accessibility and phone use

26. As a screen-reader user, I want target progress announced as text,
    including target, spent, and remaining/over, so that colour is not the only
    signal.
27. As a screen-reader user, I want the target field labelled and its error
    announced, so that I know what to correct.
28. As a keyboard user, I want the target field to follow the category name and
    side in the form, so that the form is predictable.
29. As a phone user, I want the target field and progress text to fit at 320px
    with no horizontal scroll, so that the single-column layout stays usable.
30. As a phone user, I want the quick-add entry flow unchanged, so that adding
    an expense still fits the ten-second path.

### Backup and offline

31. As a user, I want targets included in backups and restored exactly, so
    that my plan survives a restore.
32. As a user, I want an old backup to restore with no targets, so that
    existing files are not stranded.
33. As a user, I want an older app to refuse a new backup with its existing
    “newer version” message, so that it cannot silently lose targets.
34. As a user, I want the app to work offline, so that targets add no network
    dependency.

## 4. Seams and Call Stacks

### 4.1 Seams

| Module | Responsibility in this slice |
|---|---|
| `domain/types` | Adds `Category.monthlyTargetMinor?: number` and `TargetProgress`. |
| `domain/targets` (new) | Pure target validity, visibility, and progress. Imports no Dexie. |
| `data/ledgerShared` | Adds `CategoryInput.monthlyTargetMinor`, two error codes, and optional `target` fields on `CategorySpend` and `CategoryEntries`. |
| `data/ledgerCategories` | Validates and preserves targets on `addCategory`/`updateCategory`; archive path unchanged. |
| `data/ledgerReports` | Attaches `TargetProgress` to `monthSummary` rows and `categoryEntries`; includes targeted zero-spend rows. |
| `domain/backup` | `BACKUP_SCHEMA_VERSION = 3`; no-op v2 → v3 migration; validates optional target in `parseCategory`. |
| `data/ledgerBackup` | No structural change; carries `monthlyTargetMinor` through read/restore. |
| `data/ledger.ts` | Re-exports `CategoryInput`; no boot migration and no initialize change. |
| `app/targetProgress` (new) | Shared target progress formatter for Home and category detail; no query or mutation. |
| `app/screens/CategoriesScreen` | Adds target input, parsing/error copy, target state, and hidden-target preservation. |
| `app/screens/HomeScreen` | Renders target progress on both list variants; includes targeted zero rows. |
| `app/screens/CategoryEntriesScreen` | Renders target progress above entries. |
| `styles.css` | Target field uses existing field styles; adds `.target-progress` wrapping and grid placement. |

No new dependency, no new adapter, no new route. `Ledger` remains the single
persistence seam; screens and tests cross it exactly as before.

### 4.2 Add a category with a target

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user fills name, side, optional target and submits | `CategoriesScreen.addCategory` | Form submit. |
| 2 | screen | `parseTargetInput(addTarget, exponent)` when side offers expenses | Blank → no target; positive → number; invalid → form error, no ledger call. |
| 3 | screen | `ledger.addCategory({ name, side, monthlyTargetMinor })` | One call; `undefined`/`null` means no target. |
| 4 | ledger | `db.transaction('rw', db.categories, …)` | Category-only write. |
| 5 | transaction | `requireCategoryName`, `isCategorySide` | Existing validation. |
| 6 | transaction | target validation + `sideOffers(side, 'expense')` when a target is supplied | `invalid-category-target` / `category-target-not-allowed`. |
| 7 | transaction | `requireUniqueCategoryName` | Existing side-aware uniqueness. |
| 8 | transaction | `db.categories.add(row)` | Row includes `monthlyTargetMinor` only when valid target supplied. |
| 9 | screen | success | Clears name and target, keeps side, focuses name. |

### 4.3 Edit a category, including hidden target preservation

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user presses Rename on a row | `startEdit(category)` | Sets `editName`, `editSide`, and `editTarget` from stored target formatted with `formatAmountInput`, or blank. |
| 2 | user edits fields and submits | `saveEdit` | Form submit. |
| 3 | screen | resolve target input | If `editSide` offers expenses: blank → `null` (clear), valid → number, invalid → error. If `editSide` is Income: omit target (`undefined`) to preserve any hidden target. |
| 4 | screen | `ledger.categoryUsage(id)` and `removedUsedSide` | Existing side-change warning decision. |
| 5a | no warning | `ledger.updateCategory(id, input)` | Writes name, side, and target semantics. |
| 5b | warning | `setWarning({ id, name, input, usage, removedKind })` | Warning input already carries target semantics; focuses Cancel. |
| 6b | confirm | `ledger.updateCategory(warning.id, warning.input)` | Same write path. |
| 7 | ledger | transaction read row | Missing → `unknown-category`. |
| 8 | ledger | resolve next target | `undefined` input preserves stored target; `null` clears; number validates and requires expense-capable resulting side. |
| 9 | ledger | `requireUniqueCategoryName` | Existing uniqueness excluding self. |
| 10 | ledger | `db.categories.put(normalizedRow)` | Row carries target only when defined; archive flag unchanged. |

### 4.4 Home month summary read

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | route `#/` / `#/?m=YYYY-MM` | `HomeScreen` | Existing screen. |
| 2 | screen | `useLiveQuery(() => ledger.monthSummary(month))` | Reads current/previous month rows and visible targets. |
| 3 | ledger | transaction `r` entries, categories | Existing query shape. |
| 4 | ledger | `expenseTotals` current/previous | Unchanged expense-only totals. |
| 5 | ledger | `db.categories.toArray()` | One category map, including target-bearing rows. |
| 6 | ledger | category-id union | Current spending + previous spending + active visible targets. |
| 7 | ledger | `visibleExpenseTarget` + `targetProgressFor` | Attaches `target` only when visible; zero-spend targets appear. |
| 8 | ledger | `compareSummaryRows` | Existing ordering; totals unchanged. |
| 9 | screen | `targetProgressCopy(row.target, currency, exponent)` | Shared visible/accessible text for target rows. |

### 4.5 Category detail read

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | route `#/category?m=…&c=…` | `CategoryEntriesScreen` | Existing screen. |
| 2 | screen | `useLiveQuery(() => ledger.categoryEntries(month, categoryId))` | Existing read. |
| 3 | ledger | existing expense filter/order/account lookup | Unchanged. |
| 4 | ledger | read category row | Existing name lookup reused. |
| 5 | ledger | `visibleExpenseTarget` + `targetProgressFor(target, totalMinor)` | Optional `target` attached; omitted for uncategorized/hidden/absent. |
| 6 | screen | `targetProgressCopy(entries.target, …)` | Render above entries when present. |

### 4.6 Backup export and restore

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | Backup screen export | `ledger.readBackupData()` | Categories include optional `monthlyTargetMinor` as stored. |
| 2 | backup helper | `createBackupFile(data, now)` | Writes `schemaVersion: 3`; category rows carry target when present. |
| 3 | Backup screen restore | `parseBackupFile(text)` | v2 → v3 no-op migration; v3 `parseCategory` validates optional target. |
| 4 | screen | `ledger.restoreBackup(parsed.data)` | Replaces categories with target property intact. |

## 5. Data Contract

### 5.1 Domain types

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

`monthlyTargetMinor` is optional everywhere; existing fixtures and rows without
it remain valid. No entry type changes.

### 5.2 Pure target module

`src/domain/targets.ts`:

```ts
import type { Category, TargetProgress } from './types';
import { sideOffers } from './categories';

export function isValidMonthlyTarget(value: unknown): value is number;
export function visibleExpenseTarget(
  category: Category | undefined,
): number | undefined;
export function targetProgressFor(
  targetMinor: number | undefined,
  spentMinor: number,
): TargetProgress | undefined;
```

Semantics:

- `isValidMonthlyTarget(value)` is `typeof value === 'number' &&
  Number.isSafeInteger(value) && value > 0`. Zero, negative, fractional, NaN,
  Infinity, and non-numbers are invalid.
- `visibleExpenseTarget(category)` returns `undefined` when the category is
  missing, archived, or `!sideOffers(category.side, 'expense')`; otherwise it
  returns `category.monthlyTargetMinor` (which may be `undefined`).
- `targetProgressFor(targetMinor, spentMinor)` returns `undefined` when
  `targetMinor === undefined`; otherwise returns
  `{ targetMinor, remainingMinor: targetMinor - spentMinor }`. Zero remaining
  is not over; negative is over.
- No function mutates its inputs.

### 5.3 Ledger shared types and errors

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

`LedgerErrorCode` gains:

```ts
| 'invalid-category-target'      // not a positive safe integer
| 'category-target-not-allowed'  // explicit target on an income-only side
```

Exact messages:

| Code | Message |
|---|---|
| `invalid-category-target` | `Enter a positive monthly target.` |
| `category-target-not-allowed` | `Only categories available for expenses can have a monthly target.` |

`data/ledger.ts` continues re-exporting `CategoryInput`; no other interface
changes. `Category` rows carry the optional target through `listCategories`
and `listRecentCategories` without sorting/filtering changes.

### 5.4 Category writes

`data/ledgerCategories.ts` imports `isValidMonthlyTarget` and uses this private
validation helper:

```ts
function requireCategoryTarget(value: number): number {
  if (!isValidMonthlyTarget(value)) {
    throw new LedgerError(
      'invalid-category-target',
      'Enter a positive monthly target.',
    );
  }
  return value;
}
```

`addCategory(input)`:

1. `requireCategoryName(input.name)`.
2. `isCategorySide(input.side)`; invalid → `invalid-category-side`.
3. Resolve target:
   - `undefined` or `null` → no target;
   - any other value → `requireCategoryTarget`; then require
     `sideOffers(input.side, 'expense')`, otherwise
     `category-target-not-allowed`.
4. `requireUniqueCategoryName(trimmed, input.side)`.
5. Build `{ id: crypto.randomUUID(), name: trimmed, side: input.side,
   archived: false }`; attach `monthlyTargetMinor` only when a target was
   supplied.
6. `db.categories.add(category)` and return it.

`updateCategory(id, input)`:

1. Read row; missing → `unknown-category`.
2. Validate trimmed name and side as above.
3. Resolve next target:
   - `input.monthlyTargetMinor === undefined` → `row.monthlyTargetMinor`
     (preserve visible or hidden target);
   - `input.monthlyTargetMinor === null` → `undefined` (clear);
   - a number → `requireCategoryTarget`, then require
     `sideOffers(input.side, 'expense')`, otherwise
     `category-target-not-allowed`; use it.
4. `requireUniqueCategoryName(trimmed, input.side, id)`.
5. Build a normalized row:
   ```ts
   const next: Category = {
     id: row.id,
     name: trimmed,
     side: input.side,
     archived: row.archived,
   };
   if (nextTarget !== undefined) {
     next.monthlyTargetMinor = nextTarget;
   }
   await db.categories.put(next);
   ```
6. Return `void`.

`db.categories.put` replaces the category row so clearing removes the optional
property rather than storing `null`/zero. `setCategoryArchived` remains an
update of `archived` only, preserving the target. No entry is read or written
by category writes.

### 5.5 Reports

`monthSummary(month)`:

1. Validate month as existing.
2. Read current and previous entries; compute `expenseTotals` as existing.
3. Read all categories once:
   ```ts
   const categories = await db.categories.toArray();
   const categoryById = new Map(categories.map((category) => [category.id, category]));
   ```
4. Build the id set from current totals, previous totals, and every category
   with `visibleExpenseTarget(category) !== undefined`.
5. For each id:
   - name is `UNCATEGORIZED_LABEL` for uncategorized, otherwise the category
     name or `UNCATEGORIZED_LABEL` if missing;
   - `amountMinor` / `previousAmountMinor` are the existing totals;
   - build the row without a `target` key by default;
   - if `targetProgressFor(visibleExpenseTarget(category), amountMinor)` is
     defined, attach it as `row.target`.
6. Sort with `compareSummaryRows`; return existing `month`, `totalMinor`,
   `previousMonth`, `previousMonthHasSpending`, `rows`.

Properties:

- Targeted active Expense/Both rows appear even with zero current and previous
  spending.
- Untargeted zero-spend categories remain omitted.
- Archived/Income-only targets are omitted even if history exists.
- `totalMinor` remains current expense spending only.
- Rows without targets have exactly the old property set (no `target:
  undefined`), preserving existing equality tests.

`categoryEntries(month, categoryId)`:

1. Existing validation, expense filter, sorting, account lookup, and total
   computation.
2. Resolve `category` once:
   - `UNCATEGORIZED_CATEGORY_ID` → `undefined` category, name
     `UNCATEGORIZED_LABEL`;
   - otherwise `await db.categories.get(categoryId)`; name falls back to
     `UNCATEGORIZED_LABEL` when missing.
3. `const totalMinor = rows.reduce(...)`; if
   `targetProgressFor(visibleExpenseTarget(category), totalMinor)` is defined,
   attach it as `target`; otherwise omit the key.
4. Return existing `month`, `categoryId`, `categoryName`, `totalMinor`, `rows`
   plus optional `target`.

### 5.6 Backup v3

`BACKUP_SCHEMA_VERSION = 3`.

`parseCategory`:

```ts
const { id, name, side, archived, monthlyTargetMinor } = value;
if (!isNonEmptyString(id) || !isNonEmptyString(name)) fail('damaged');
if (!isCategorySide(side)) fail('damaged');
if (typeof archived !== 'boolean') fail('damaged');
const category: Category = { id, name, side, archived };
if (monthlyTargetMinor !== undefined) {
  if (!isValidMonthlyTarget(monthlyTargetMinor)) fail('damaged');
  category.monthlyTargetMinor = monthlyTargetMinor;
}
return category;
```

`MIGRATIONS[2] = migrateV2ToV3`, where `migrateV2ToV3(data)` returns `data`
unchanged. A v2 file without targets restores without target properties; a
v2 file carrying a valid target property is accepted by the v3 parser; an
invalid target is `damaged`. A v4 file reports `newer-version`.

No changes are required in `createBackupFile`, `readBackupData`, or
`restoreBackup`: the category row carries the optional property and restore
copies it. Existing v2 fixtures remain valid after the schema constant bump.

### 5.7 Boot and database

- `SCHEMA_VERSION` stays `1`.
- No Dexie table/index change; no `initialize`/boot migration change.
- `migrateCategorySides` continues to classify rows lacking side; target
  properties are ignored and preserved.
- Old category rows without `monthlyTargetMinor` mean no target.
- `listCategories`/`listRecentCategories` return the optional property as
  stored; no sort or filter changes.

## 6. UI Contract

### 6.1 Shared target progress formatter

`src/app/targetProgress.ts`:

```ts
import type { TargetProgress } from '../domain/types';
import { formatAmount } from '../domain/money';

export interface TargetProgressCopy {
  visible: string;
  accessible: string;
  isOver: boolean;
}

export function targetProgressCopy(
  target: TargetProgress,
  currency: string,
  exponent: number,
): TargetProgressCopy;
```

Exact output:

- `isOver = target.remainingMinor < 0`.
- `remainingText = formatAmount(Math.abs(target.remainingMinor), currency, exponent)`.
- `status = isOver ? `${remainingText} over` : `${remainingText} remaining``.
- `visible = `Target ${formatAmount(target.targetMinor, currency, exponent)} · ${status}``.
- `accessible = `target ${formatAmount(target.targetMinor, currency, exponent)}, ${status}``.

Examples: `Target $500.00 · $80.00 remaining`; `Target $500.00 · $50.00 over`;
`Target $500.00 · $0.00 remaining`. No colour is required to understand the
status.

### 6.2 Categories screen

#### Live queries and state

```ts
const categories = useLiveQuery(() => ledger.listCategories(), [ledger]);
const settings = useLiveQuery(() => ledger.getSettings(), [ledger]);
const missing = useLiveQuery(
  () => ledger.listMissingSuggestedCategories(),
  [ledger],
);
```

The loading gate waits for `categories` and `settings`; `missing === undefined`
only hides the suggested action, as before.

New state beside the existing add/edit state:

```ts
const [addTarget, setAddTarget] = useState('');
const [editTarget, setEditTarget] = useState('');
```

`startEdit(category)` additionally sets `editTarget` to
`formatAmountInput(category.monthlyTargetMinor, settings.currencyExponent)` when
the category has a target, otherwise `''`. `cancelEdit` clears the target
draft with the rest of the edit state. `startAddFor(side)` keeps the existing
target text; it only presets side, clears error, and focuses name.

#### Target input parsing

A local helper in `CategoriesScreen.tsx`:

```ts
function parseTargetInput(
  value: string,
  exponent: number,
): { ok: true; value: number | null } | { ok: false } {
  const trimmed = value.trim();
  if (trimmed === '') return { ok: true, value: null };
  const amount = parseAmount(trimmed, exponent);
  if (amount === null || amount <= 0) return { ok: false };
  return { ok: true, value: amount };
}
```

- Blank returns `null`; the caller treats it as no target on add and clear on
  edit when the side offers expenses.
- Zero, negative (parseAmount rejects a leading sign), malformed, fractional
  beyond the currency exponent, or unsafe values return `{ ok: false }`.
- The ledger still validates every value; the screen only produces friendly
  copy before calling it.

#### Add form

- Fields in order: **Category name**, **Available for** `ChoiceGroup`, then
  **Monthly target (optional)** when `sideOffers(addSide, 'expense')`, then the
  existing error and **Add category** button.
- Add target markup:
  ```tsx
  {sideOffers(addSide, 'expense') ? (
    <div className="field">
      <label htmlFor="category-target">Monthly target (optional)</label>
      <input
        id="category-target"
        inputMode="decimal"
        autoComplete="off"
        value={addTarget}
        onChange={(event) => {
          setAddTarget(event.target.value);
          setAddError(null);
        }}
      />
    </div>
  ) : null}
  ```
- `startAddFor('income')` hides the field; any retained target text is not
  sent. Switching back to Expense/Both shows the retained text.
- On submit:
  1. guard `adding`;
  2. set `adding`, clear `addError`;
  3. if `sideOffers(addSide, 'expense')`, parse `addTarget`; on `{ ok: false }`
     set `addError('Enter a positive monthly target.')` and return without a
     ledger call;
  4. build input `{ name: addName, side: addSide }`; when the side offers
     expenses, include `monthlyTargetMinor: parsed.value` (number or `null`);
     for Income omit the property;
  5. `await ledger.addCategory(input)`;
  6. on success clear `addName` and `addTarget`, keep `addSide`, focus
     `addNameRef.current`;
  7. on `LedgerError`, map code to copy, keep drafts; finally clear `adding`.
- The add error remains a `role="alert"` paragraph. No new focus behavior
  beyond existing name focus; the target field is reached in normal tab order.

#### Edit form

`CategoryEditPanel` gains `editTarget`, `onTargetChange`, and renders the
target field only when `sideOffers(editSide, 'expense')`:

```tsx
{sideOffers(editSide, 'expense') ? (
  <div className="field">
    <label htmlFor={`edit-category-target-${category.id}`}>
      Monthly target (optional)
    </label>
    <input
      id={`edit-category-target-${category.id}`}
      aria-label={`Monthly target (optional) for ${category.name}`}
      inputMode="decimal"
      autoComplete="off"
      value={editTarget}
      onChange={(event) => onTargetChange(event.target.value)}
    />
  </div>
) : null}
```

- Field order in edit: name input, **Available for** side choice, optional
  target field, actions.
- `saveEdit` resolves `CategoryInput` once:
  - if `sideOffers(editSide, 'expense')`: parse `editTarget`; invalid sets
    `editError('Enter a positive monthly target.')` and returns; blank →
    `monthlyTargetMinor: null`; number → that number;
  - if `editSide` is Income: omit `monthlyTargetMinor` (preserve hidden
    target).
- The resolved `input` is passed directly to `updateCategory` when no warning
  applies, or stored in `warning.input` when the side-change warning applies.
  Cancel warning keeps the draft; Save anyway calls
  `updateCategory(warning.id, warning.input)`. The warning copy stays the
  existing entry-count copy; it does not gain a target-specific sentence.
- Switching the edit side from Expense to Income hides the target field and
  sends no target, preserving the stored target; switching back shows the
  retained `editTarget` text.
- An archived category is still editable as today; its target field follows
  the same side rule, while comparisons keep the target hidden until
  unarchived.
- New error mapping in `categoryErrorMessage`:
  - `invalid-category-target` → `Enter a positive monthly target.`
  - `category-target-not-allowed` → `Only categories available for expenses can have a monthly target.`

The category list rows do not display the target; no row action/label changes.

### 6.3 Home screen

- Both comparison and current-only row buttons render target progress when
  `row.target` exists:
  ```tsx
  const targetCopy = row.target
    ? targetProgressCopy(row.target, settings.currency, settings.currencyExponent)
    : null;
  ```
  Add `<span className="target-progress">{targetCopy.visible}</span>` as the
  last child of the row button when present.
- Comparison accessible name with target:
  `${row.name}, ${formatMonth(month)}: ${current}, ${formatMonth(previousMonth)}: ${previous}, ${targetCopy.accessible}`
  Without target, keep the existing name exactly.
- Current-only accessible name with target:
  `${row.name}, ${formattedAmount}, ${targetCopy.accessible}`
  Without target, keep the existing name exactly.
- `tappable = row.amountMinor > 0 || row.target !== undefined`; targeted rows
  navigate to category detail even when current spending is zero; untargeted
  zero rows stay disabled.
- `homeBreakdown`, `Spent` headline, previous-month column, month controls,
  storage warning, and empty state logic remain otherwise unchanged. Targeted
  zero rows make `summary.rows.length > 0`, so the existing empty state is not
  shown when a visible target exists.
- Target text wraps; no horizontal overflow at 320px; no colour-only status.

### 6.4 Category detail screen

- After the existing `Spent` line and before the empty state/list:
  ```tsx
  {entries.target ? (
    <p className="target-progress">
      {targetProgressCopy(
        entries.target,
        settings.currency,
        settings.currencyExponent,
      ).visible}
    </p>
  ) : null}
  ```
- Entries, empty state, back button, and row accessible names stay unchanged.
  Untargeted category detail is byte-for-byte visually the same.

### 6.5 Labels and copy

| Context | Exact copy |
|---|---|
| Add target accessible name | `Monthly target (optional)` |
| Edit target accessible name | `Monthly target (optional) for {category name}` |
| Target invalid error | `Enter a positive monthly target.` |
| Target not allowed error | `Only categories available for expenses can have a monthly target.` |
| Visible progress | `Target {target} · {amount} remaining` / `Target {target} · {amount} over` |
| Accessible progress fragment | `target {target}, {amount} remaining` / `target {target}, {amount} over` |
| Existing side-change warning | unchanged |

`formatAmount` supplies the currency symbol and decimals; no hard-coded `$`
in the implementation.

### 6.6 Styling contract

| Class | Purpose |
|---|---|
| `.target-progress` | Small muted target status text; `font-variant-numeric: tabular-nums`; wraps; no horizontal overflow |
| `.field` | Existing form field spacing for target inputs |
| `.home-comparison .target-progress` | `grid-column: 1 / -1`; sits under the three comparison columns |
| `.category-list li button` | Allow target span to take a full second row in current-only lists (`flex-wrap: wrap` or equivalent) |

- The add target input has accessible name **Monthly target (optional)**; the
  edit target input carries the unique accessible name **Monthly target
  (optional) for {category name}** so the always-present add form and the
  open edit form do not expose two identical controls.
- The target input uses the existing full-width input style and min-height
  44px; no new control type.
- At 320px, the target input and progress text fit in the single column; no
  horizontal scroll.
- No new color system; dark mode uses existing palette; status is text, not
  colour alone.

## 7. Edge Cases

| Case | Result |
|---|---|
| Fresh install / existing ledger without targets | No `monthlyTargetMinor`; all existing reports and screens unchanged |
| Add Expense/Both category with positive target | Target stored; Home and category detail show progress |
| Add category with blank target | No target property stored |
| Add Income category | Target field hidden; no target stored |
| Add Income category with target supplied to ledger directly | `category-target-not-allowed` |
| Add target zero / negative / malformed / unsafe | Screen shows `Enter a positive monthly target.`; ledger would throw `invalid-category-target` |
| Update target to new positive amount | Stored; every month uses the new target |
| Update target to blank while side offers expenses | `monthlyTargetMinor: null`; property removed; all months lose target |
| Update name only with target | Target preserved |
| Update side Expense→Income with target | Target preserved hidden; comparisons omit it |
| Update side Income→Expense with hidden target | Target visible again without re-entering |
| Update name on Income category with hidden target | Input omits target; hidden target preserved |
| Archive targeted category | Target hidden from Home/detail; history rows remain without target |
| Unarchive targeted category | Same target visible again |
| Both category target | Only expense entries count; income entries ignored |
| Targeted category with zero current/previous spending | Home includes row with 0 spent and full remaining; row is tappable; category detail shows target and empty message |
| Untargeted zero-spend category | Still absent from Home |
| Target exactly equals spending | Remaining `$0.00`; not over |
| Spending exceeds target | Remaining negative; UI shows absolute over amount and over status |
| Archived targeted category with current spending | Home row shows spending; target omitted |
| `categoryEntries` for uncategorized | No target property |
| `categoryEntries` for missing category | Existing “Uncategorized” degradation; no target |
| `monthSummary` no targets | Exact pre-slice row shape; no `target` key |
| v2 backup | Restores with no targets |
| v3 backup with targets | Round-trips targets exactly |
| v3 backup invalid/zero/negative/fractional target | `damaged` |
| v4 backup | `newer-version` |
| Older app opens v3 backup | Existing newer-version message; no parsing |
| `SCHEMA_VERSION` | Stays `1`; no Dexie version bump |
| Entry form / quick add | Unchanged; targets never block entries |
| 320px width | Target field and progress text fit; no horizontal scroll |
| Offline | No network path |

## 8. Test Coverage Map

### 8.1 Test approach

- Test through `Ledger` and rendered screens, not private helpers or Dexie
  internals.
- Use real `BudgetDatabase` on `fake-indexeddb` with unique names and cleanup.
- At ledger seam assert error codes and fields, not messages; at screen seam
  assert visible/accessible copy.
- Use known-good literals for target progress and backup fixtures; do not
  recompute using the same helpers under test.
- Keep existing suites green; update backup version expectations and any
  category form expectations that gain the target field.

### 8.2 `domain/targets` (new `src/domain/targets.test.ts`)

1. `isValidMonthlyTarget`: positive integers true; zero, negative, fractional,
   NaN, Infinity, strings, null, undefined false.
2. `visibleExpenseTarget`: active expense/both returns target; income-only,
   archived, missing category, and category without target return undefined.
3. `targetProgressFor`: undefined target returns undefined; remaining positive,
   zero, negative are exact literals; no mutation.

### 8.3 `data/ledger` category writes

1. `addCategory` with target stores exact positive integer and returns it.
2. `addCategory` without target returns row with no target property.
3. `addCategory` on income with a target rejects `category-target-not-allowed`.
4. Invalid target values reject `invalid-category-target`.
5. `updateCategory` with target sets it; with `null` clears and removes the
   property; with `undefined` preserves visible and hidden targets.
6. `updateCategory` to Income with `monthlyTargetMinor` omitted preserves
   hidden target; back to Expense with omitted restores visibility.
7. `updateCategory` with explicit target and Income side rejects
   `category-target-not-allowed`.
8. Name-only edit preserves target; uniqueness and existing error codes remain.
9. `setCategoryArchived` preserves target; `listCategories` ordering and
   fields unchanged.

### 8.4 `data/ledger` reports

1. `monthSummary` attaches exact `TargetProgress` for active expense and both
   categories; both counts expenses only.
2. Targeted zero-spend category appears with amount 0, previous 0, target
   progress; untargeted zero-spend category does not appear.
3. Archived and Income-only categories omit `target` even with stored target
   and history.
4. Previous-month amounts, `totalMinor`, `previousMonthHasSpending`, ordering,
   and untargeted row shape unchanged; no target key on untargeted rows.
5. Under/equal/over remaining values exact; target property omitted when no
   target.
6. `categoryEntries` attaches target with/without entries; uncategorized and
   hidden categories omit it; existing entries/total unchanged.
7. All pre-slice report tests remain green with exact object equality.

### 8.5 `domain/backup` and backup flow

1. Existing v1 → v2 tests remain; v1 → v3 final version is 3 with no targets.
2. v2 fixture without target parses to v3 with no target property.
3. v3 fixture with targets round-trips through `createBackupFile`/serialize/
   parse with exact values.
4. v3 with absent target valid; with zero/negative/fractional/non-number
   target is `damaged`.
5. v4 file reports `newer-version`; existing older-version test updates.
6. `readBackupData` carries target; `restoreBackup` replaces categories with
   exact target values; `BackupScreen` preview/count unchanged.
7. Existing backup tests update schema expectations from 2 to 3; v2 fixtures
   remain valid.

### 8.6 Screens

`CategoriesScreen.test.tsx`:

1. Add form target field appears for Expenses and Both, not Income; switching
   sides hides/shows it while retaining text.
2. Add valid target stores it and clears target/name; blank adds no target;
   invalid target shows error and does not call ledger.
3. Edit initializes target from stored value formatted with exponent; blank
   sends null clear; valid sends number; invalid shows error.
4. Editing name/side on Income with hidden target omits target and preserves
   it; switching back shows it.
5. Side-change warning carries target semantics; Cancel keeps draft; Save
   anyway applies; existing warning copy unchanged.
6. Existing grouping, side, archive, suggested action, stale-row tests stay
   green.

`HomeScreen.test.tsx`:

1. Targeted rows in comparison and current-only variants show exact visible
   target text and accessible name fragment.
2. Targeted zero-spend row appears, is tappable, and navigates to category
   detail; untargeted zero row remains omitted/disabled as before.
3. Untargeted rows and headline/previous comparison unchanged.
4. Over/remaining/zero exact copy from formatter.
5. Existing Home tests stay green with no target properties in fixtures.

`CategoryEntriesScreen.test.tsx`:

1. Targeted category shows target progress above entries; exact copy.
2. Untargeted/archived/income-hidden category shows no target.
3. Target with no entries shows target plus existing empty message.
4. Existing entry list/back behavior unchanged.

`App.test.tsx` / `BackupScreen.test.tsx` / existing suites:

1. Add/edit category through app navigation works with target field.
2. Backup version assertions update to 3; v2 restore fixtures still work.
3. Quick-add, entry editor, income, transfers, accounts, offline tests remain
   green; no target control appears in entry forms.

### 8.7 Existing tests that must change

| File | Change |
|---|---|
| `src/domain/backup.test.ts` | Backup version 2 → 3; newer-version fixture uses 4; add v2→v3 and target validation cases; v2 fixtures remain. |
| `src/data/ledger.test.ts` | Backup version assertions 2 → 3; add target write/report cases; existing category fixture expectations remain because optional target is absent. |
| `src/app/screens/CategoriesScreen.test.tsx` | Add target field tests and loading settings fixture where needed; existing group/side/warning tests stay. |
| `src/app/screens/HomeScreen.test.tsx` | Add target progress/zero-spend tests; existing fixtures without targets remain unchanged. |
| `src/app/screens/CategoryEntriesScreen.test.tsx` | Add target progress/no-target tests. |
| `src/app/screens/BackupScreen.test.tsx` | Fixture/envelope version updates to 3; v2 restore case retained. |
| Other screen tests | No target UI expected; keep green; update only if a shared helper signature changes. |

## 9. Manual Verification

1. Fresh install: open Categories. No target fields are visible in any row;
   the add form shows **Monthly target (optional)** for default Expenses.
2. Add a new Expense category with a target. Home shows it with target and
   remaining; open it and see the target above its empty state.
3. Add a Both category with a target; add an expense and an income to it. Only
   the expense amount counts toward the target.
4. Add an Income category: the target field is hidden and no target is stored.
5. Edit an existing targeted category: target is prefilled; clear it and save;
   target disappears from Home and category detail. Set it again and confirm
   both screens update.
6. Type zero, negative, or malformed target input; submit shows the positive
   target error and does not save.
7. Archive a targeted category; its target disappears from Home/detail while
   its spending history stays. Unarchive; target returns.
8. Change a targeted category to Income; warning appears if history exists;
   save anyway; target disappears. Change back to Expense; same target returns
   without retyping. Save a name change while Income-only and confirm hidden
   target survives.
9. Set a target on a category with no spending; Home shows the row with zero
   spent and full remaining; tapping it opens detail with target and empty
   state.
10. Set spending equal to target; observe zero remaining (not over). Add more
    spending; observe explicit over amount; no entry is blocked.
11. Move between months; target is the same recurring amount and comparisons
    use each month's spending; previous-month column stays actual.
12. At 320px, check Categories form, Home comparison/current-only rows, and
    category detail: no horizontal scroll; target text wraps.
13. With a screen reader, hear target progress text and target field/error
    announcements; status is not colour-only.
14. Export backup: confirm `schemaVersion` is 3 and target values are present.
    Restore; confirm targets return. Restore a pre-change v2 backup; confirm
    categories restore with no targets and entries/totals unchanged.
15. Open the app offline and repeat setting/clearing a target and viewing Home
    and category detail.

## 10. Invariants

- `monthlyTargetMinor` is present only as a positive safe integer and only on
  `Category`; no entry/account carries it.
- Target visibility requires existing, non-archived, expense-capable category
  with a target value; archived/Income-only hide but retain it.
- `CategoryInput` target semantics: omitted preserves on update; `null`
  clears; explicit number validates and requires expense-capable side; add
  omitted/null means no target.
- No entry, account, balance, income, transfer, opening, or spending total
  changes because of any target operation.
- Target progress is `targetMinor - spentMinor`; zero is remaining, negative is
  over; only expenses count.
- `monthSummary` includes active visible-target categories even at zero
  spending; excludes untargeted zero-spend and hidden targets; omits optional
  target key otherwise.
- `monthSummary.totalMinor`, `previousMonthHasSpending`, and
  `categoryEntries.totalMinor` retain existing meanings.
- `SCHEMA_VERSION` stays `1`; no Dexie schema/table/index/boot migration
  change.
- `BACKUP_SCHEMA_VERSION` is `3`; v2 restores without targets, v3 round-trips
  targets, v4 is newer-version, invalid targets are damaged.
- No new route or top-level screen; phone-first column and quick-add path
  unchanged.
- Target progress is text and accessible-name content, never colour alone.

## 11. Resolved Ambiguities

| Architecture question | Resolution |
|---|---|
| Target field labels and IDs | Add: visible label/accessible name `Monthly target (optional)` with `id="category-target"`; edit: visible label `Monthly target (optional)` with `id={`edit-category-target-${category.id}`}` and unique `aria-label` `Monthly target (optional) for {category.name}`. |
| Target input error copy | Invalid input uses `Enter a positive monthly target.` in existing add/edit error alert; ledger codes map to exact messages in §5.3. |
| Target field focus | Add group action still focuses name; target field is ordinary tab order; add success clears target and returns focus to name; no target-specific autofocus. |
| Exact progress copy | Shared formatter returns visible `Target {target} · {amount} remaining|over`, accessible `target {target}, {amount} remaining|over`, and `isOver`. |
| Home accessible names | Existing names preserved without targets; with target append `, ${accessible}` after current/previous amounts. |
| Zero-spend target rows | Included in `monthSummary`; Home rows are tappable when target present; untargeted zero rows remain omitted/disabled. |
| Category detail placement | Target progress `<p className="target-progress">` after `Spent`, before empty state/list. |
| Form warning target semantics | `CategoryWarning.input` is the resolved `CategoryInput`; income-side edits omit target (preserve hidden); expense-side blank is `null` clear; valid input is number. |
| `updateCategory` storage normalization | Build normalized `Category` and `db.categories.put`; clearing omits property; `setCategoryArchived` patches archive only. |
| Backup test fixtures | v2 helper has no target; v3 helper carries optional targets; v3 invalid target tests; v4 newer-version; existing v2 fixtures stay valid. |
| Prototype needed? | No; target field and progress text reuse existing form/list patterns; 320px covered by screen tests/manual verification. |

## 12. Prototype Findings

No prototype was run. The slice adds one standard amount input to an existing
form and one text line to existing list/detail rows; no new interaction state
machine or layout pattern is introduced. The only width-sensitive surface is
the existing phone column, covered by the 320px checks in §8 and §9. If the
build finds target progress does not fit at 320px, the fallback is a stacked
target line using the existing column layout, not a new screen or control.

## 13. Out of Scope

- No envelope limits, rollover, borrowing, or carried balances.
- No enforcement, alerts, reminders, or blocking entries over target.
- No forecasting, pace indicators, or suggested target amounts.
- No overall monthly target.
- No income targets.
- No per-month overrides or target start dates.
- No target history or change log.
- No new target-specific screen or route.
- No notes, descriptions, transaction search, refund rule, statement import,
  reconciliation, recurring bills, splits, multi-currency, sync, sharing, or
  laptop layout.

## 14. Further Notes

- **Backup v3 is the one-way boundary.** The scope and north-star versioning
  rule fixed it; this spec only names the no-op v2 → v3 migration and optional
  target validation.
- **The target is a category attribute.** No new collection, entry field, or
  adapter is introduced; `Ledger` remains the single persistence seam.
- **Hidden targets survive archive/side changes.** The normalized row and
  `CategoryInput` semantics in §5.4 are the mechanism; tests must cover
  name-only edits on Income categories with hidden targets.
- **Target progress is derived, not stored.** `TargetProgress` is calculated
  from the current category target and the viewed month’s expense total; no
  target snapshot is saved per month.
- **No ADR is warranted.** The product scope fixed the boundary, backup
  versioning is existing north-star policy, and remaining choices are
  reversible at slice cost.
