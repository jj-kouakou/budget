# Slice 09 Architecture — Faster entry and a menu

**Slice scope:** the user can start an expense from a persistent action bar on
every non-form screen, the add forms open with the amount focused and the last
category for that kind preselected, and one menu reaches every screen.

**Status:** built and reviewed 2026-12-12; closed out 2026-12-12. Built as
designed. One test-infrastructure change landed with the build:
`src/test/setup.ts` raises Testing Library's async ceiling to 3s because
fake-indexeddb live queries occasionally exceed the default 1s under the
parallel full suite. No product behavior diverged. Boundary decision 7 remains
open: the background is not `inert`; a real screen-reader check was not
available. Close-out corrected the no-accounts edge case below: the first-run
gate keeps the bar's Add expense from reaching the add screen.

Extends `docs/architecture/north-star.md`,
`docs/architecture/slices/slice-01-architecture.md`,
`docs/architecture/slices/slice-02-architecture.md`,
`docs/architecture/slices/slice-06-architecture.md`, and
`docs/architecture/slices/slice-08-architecture.md`. It reopens nothing they
settled; it decides only what this slice needs.

## What this slice adds

- One app shell, `app/AppShell.tsx`, that renders a persistent action bar and
  owns the menu's open state, history entry, focus, and scroll lock.
- One presentational menu, `app/AppMenu.tsx`, with the three item groups.
- Two device-only settings fields, `lastExpenseCategoryId` and
  `lastIncomeCategoryId`, written by the two add paths.
- Amount autofocus on the add forms.
- A one-line summary of the chosen category, account, and date above the form
  buttons in add mode.
- Removal of the five bottom navigation buttons and the duplicate Add expense
  buttons from home.
- Styles for a bottom bar on narrow screens and a top bar with a menu popover
  at `min-width: 48rem`.
- **No storage change**: `SCHEMA_VERSION` stays `1`; no table, index, or
  migration.
- **No backup change**: `BACKUP_SCHEMA_VERSION` stays `1`. The new settings
  fields are device state and are not serialized; restore drops them.
- **No route change**: every menu item targets an existing route. No new hash.
- **No ledger read change**: totals, balances, reports, and lists are
  untouched.
- **No category kind**: expense and income still share one category list.
  Only the *last used* id is remembered separately.

There are **no endpoints**. The app remains static files plus IndexedDB
(ADR 0001); `Ledger` is still the whole application API.

## The durable question — checked, none

This slice is UI and device state. Every decision is reversible at slice cost:

- **The action bar is a layout decision.** Moving it, renaming it, or replacing
  it with a floating button changes no stored data and no route.
- **The menu is a navigation surface.** It points at existing routes; removing
  it restores the old buttons without touching data.
- **The remembered categories are device state, not ledger data.** They are
  absent from the backup, exactly like `lastAccountId`. Losing them on restore
  or on a new device is expected and harmless.
- **`Settings` gains optional fields, not required ones.** A database written
  by an older app is read without them; an older app reading a newer database
  ignores them. No Dexie version bump is needed because neither field is
  indexed.

No ADR is warranted: no hard-to-reverse decision, no surprising trade-off, and
no new domain concept. `CONTEXT.md` is unchanged. "Bar" and "menu" are UI
descriptions, not ledger terms.

## Inherited, not re-decided

- Single user, local-first, installable PWA; IndexedDB via Dexie (ADR 0001,
  0005). No backend, auth, sync, or server-side validation.
- One `entries` collection with a `kind` discriminator; all amounts are integer
  minor units; dates are local `YYYY-MM-DD`; months are `YYYY-MM` prefixes.
- Spending counts expenses only. This slice does not read or write a total.
- `Ledger` remains the only persistence seam; there is no repository interface
  and no fake adapter.
- Screens read through `useLiveQuery`; Dexie invalidation drives updates.
- Correction is in place and removal is final.
- Restore replaces, never merges; the backup file is the only backup.
- Single-tab assumption; no cross-tab coordination.
- The phone-first column stays. The desktop treatment is a popover, not a
  second layout.

## Storage — unchanged Dexie schema v1

| Table | Key | Indexes | Used by this slice |
|---|---|---|---|
| `settings` | `id` (`'app'`) | — | reads `lastAccountId`, `lastExpenseCategoryId`, `lastIncomeCategoryId`; add paths write the two category ids |
| `categories` | `id` | — | validates the remembered category still exists and is active |
| `accounts` | `id` | `createdAt` | unchanged; the forms still read the account list |
| `entries` | `id` | `date` | unchanged; the add paths insert through `createEntry` |

The stored shape changes only by two optional `Settings` fields:

```ts
export interface Settings {
  id: 'app';
  currency: string;
  currencyExponent: number;
  lastAccountId?: string;
  lastExpenseCategoryId?: string; // new; device state only
  lastIncomeCategoryId?: string;  // new; device state only
  lastBackupAt?: string;          // device state, never in a backup
}
```

Write rules:

- `addExpense` writes `lastExpenseCategoryId` in the same `rw` transaction
  that already writes `lastAccountId`. It preserves every other settings field.
- `addIncome` adds `db.settings` to its transaction and writes
  `lastIncomeCategoryId`. It does **not** write `lastAccountId`; that field
  keeps its existing expense-only meaning.
- `updateExpense` and `updateIncome` do not write either field. The default is
  "last category *added*", matching how `lastAccountId` already behaves.
- `readBackupData` and `createBackupFile` ignore both fields.
- `restoreBackup` clears settings and writes only currency, exponent, and
  `lastBackupAt`; the remembered categories are lost, as device state should
  be.

No Dexie version bump: neither field is indexed, Dexie stores extra properties,
and a bump would make an older cached app unable to open the database.

Version constants remain independent and unchanged:

| Constant | Meaning | Today |
|---|---|---|
| `SCHEMA_VERSION` (`data/db`) | IndexedDB store/index version | `1` |
| `BACKUP_SCHEMA_VERSION` (`domain/backup`) | data-model version in backup files | `1` |

## Remembered category resolution

The form resolves the default once, when it seeds state:

```ts
function rememberedCategoryId(
  kind: 'expense' | 'income',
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
  return category !== undefined && !category.archived ? remembered : null;
}
```

Properties:

- A remembered category is used only if it exists and is active.
- An archived remembered category is ignored; the form starts with no category
  and the existing "Choose a category." validation still applies.
- A renamed category keeps its id, so the default survives a rename.
- Edit mode always uses the stored category, even if it is archived; the
  existing archived-category allowance is unchanged.
- Expense and income defaults are independent. Adding income cannot change the
  next expense default.
- The form still shows every active category; only the preselection changes.

## Entry form changes

### Autofocus

`CategorizedEntryFields` and `TransferFields` gain an `autoFocusAmount?: boolean`
prop, passed to the amount input's `autoFocus`. `EntryEditorForm` passes
`true` only when `mode === 'add'`. Edit mode does not autofocus, so opening a
correction does not force the keyboard over the fields.

React's `autoFocus` runs on mount. The field remains the first form control;
the change does not reorder fields.

### Summary line

In add mode only, above the actions, render one line:

```
{categoryName} · {accountLabel} · {dateLabel}
```

- `categoryName` is the selected category's name, or `Choose a category`.
- `accountLabel` is `accountWithTypeLabel(account.name, account.type)`, or
  `Choose an account`.
- `dateLabel` is `Today` when `date === todayLocalDate()`, otherwise the stored
  `YYYY-MM-DD` string.
- Transfers omit the category and show `From → To · date` instead.
- The line is plain text, not a live region. It duplicates visible selections
  for glanceability; the form fields remain the source of truth.

## App shell and menu

### Ownership

`App.tsx` keeps the route switch and the first-run gate. It wraps the active
screen in `AppShell`:

```tsx
<AppShell route={route}>{screen}</AppShell>
```

`AppShell` owns:

- whether the bar renders, from the route name;
- the menu's open state;
- the history entry used to make the phone's back button close the menu;
- body scroll lock and focus return;
- the trigger's `aria-expanded` / `aria-controls`.

`AppMenu` owns the visual groups and renders one button per item. It receives
`onSelect(route)` and `onClose`; `AppShell` performs the navigation and close.
When open, it is rendered inside the bar's `<header>` so the wide-screen
popover anchors to the bar; the backdrop is fixed and covers the viewport.

### Which routes show the bar

| Route | Bar |
|---|---|
| `home`, `category`, `income`, `transfers`, `accounts`, `categories`, `backup` | shown |
| `add`, `add-income`, `add-transfer`, `entry` | hidden |

The forms keep their own Cancel/Back actions. Hiding the bar on `entry`
prevents it from covering Save on the expense, income, and transfer editors.

### Menu state machine

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: trigger click / pushState
  Open --> Closed: item selected / close() + navigate()
  Open --> Closed: backdrop, Escape, Close button / close()
  Open --> Closed: popstate / close without replaceState
  Open --> Closed: route change / close()
```

- **Open:** `history.pushState({ appMenu: true }, '')`, set open, lock body
  scroll, focus the Close button, render the backdrop and dialog.
- **Close normally:** if `history.state?.appMenu === true`, call
  `history.replaceState(null, '')` so the menu does not leave an extra entry;
  restore body scroll; return focus to the trigger; set closed.
- **Back while open:** the browser pops the pushed state and fires `popstate`;
  close without another history call. This makes back close the menu instead of
  leaving the app.
- **Item selected:** close normally, then `navigate(target)`. The close
  replaces the menu state; navigation pushes the destination.
- **Route changes while open:** an effect on `route.name` closes the menu as a
  safety net.
- **Unmount:** restore body scroll.

The menu is closed by default. It is not remembered across reloads.

### Accessibility

- Trigger: `<button type="button" aria-label="Menu" aria-haspopup="dialog"
  aria-expanded={open} aria-controls="app-menu">`.
- Dialog: `<div id="app-menu" role="dialog" aria-modal="true"
  aria-labelledby="app-menu-title">`; title `Menu`; a visible Close button
  first.
- Groups: `Record`, `Browse`, `Manage`, each as a heading plus a list of
  buttons.
- Keyboard: Escape closes; Tab and Shift+Tab wrap inside the dialog; Enter or
  Space activates the focused item.
- Focus returns to the Menu trigger on every close path.
- The backdrop is not focusable; it closes on click.
- `prefers-reduced-motion` removes the sheet/popover transition.
- Rows are at least 44×44 CSS pixels.

### Layout

| Viewport | Bar | Menu |
|---|---|---|
| `< 48rem` (phone) | Fixed to the bottom, full width, inner content capped at `32rem`; safe-area padding; content gets bottom padding so nothing hides behind it | Bottom sheet, full width, max-height `80vh`, scrollable, rounded top corners |
| `≥ 48rem` (wide) | Static header at the top of the `32rem` column, `position: relative` | Absolute popover under the Menu button, width `18rem`, max-height `70vh`, border and shadow |

The bar uses the existing light/dark palette. It has a top border on mobile, a
bottom border on wide screens, and never paints over the keyboard: on form
routes it is not rendered at all. The menu groups are visible in the same order
on both layouts; only the container changes.

No `#root` max-width change, no sidebar, no second column. The desktop
treatment is CSS only.

## Module seams

```mermaid
flowchart LR
  App["App"] --> Shell["AppShell"]
  Shell --> Bar["action bar"]
  Shell --> Menu["AppMenu"]
  Shell -->|"children"| Screen["route screen"]
  Menu -->|"navigate(route)"| Router["app/router"]
  Screen -->|"addExpense/addIncome"| Ledger["createLedger(db)"]
  Ledger -->|"settings + entries"| DB[("BudgetDatabase\nsettings · categories · entries")]
  Screen -. "useLiveQuery" .-> Ledger
  Shell --> History["window.history"]
```

- **`app/AppShell`** is the only place that owns menu open state, history, and
  scroll lock. It does not read the database.
- **`app/AppMenu`** is presentational: groups, buttons, labels. It has no query
  and no ledger call.
- **`app/entryEditor`** gains the remembered-category resolution and the
  autofocus/summary wiring. It still owns all form lifecycle.
- **`app/categorizedEntryForm`** and **`app/transferForm`** remain field
  renderers; they gain one autofocus prop and no validation.
- **`data/ledgerEntries`** writes the two settings fields; the entry rows are
  unchanged.
- **`data/ledgerShared`** and **`domain/types`** gain the two optional settings
  fields.
- **`app/router`** is unchanged. No route is added or renamed.
- **`domain/backup`** is unchanged.

No new dependency. Tests cross the same `Ledger` seam and render `App` for
shell/menu behavior.

## Edge cases

| Case | Result |
|---|---|
| No remembered category | No category selected; existing "Choose a category." error on Save |
| Remembered category archived or deleted | Ignored; no preselection; no error until Save |
| Remembered category renamed | Preselected by id; the new name shows |
| Last expense category set, add income | Income starts with no category; the expense default is untouched |
| Last income category set, add expense | Expense starts with no category; the income default is untouched |
| Edit an expense with an archived category | Stored category remains selected, as today |
| Form route | Bar and menu are not rendered; Cancel/Back remain |
| Menu open, item selected | Navigates once; menu closes; no extra history entry remains |
| Menu open, backdrop/Escape/Close | Closes; focus returns to the trigger; no history entry remains |
| Menu open, phone back | Closes; the app stays on the current screen |
| Menu open, route changes elsewhere | Closes through the route effect |
| Menu opened twice quickly | One history entry; the second click is a no-op while open |
| No accounts | The first-run gate redirects to Accounts and renders that screen with the bar. Bar Add expense redirects back to Accounts, so the add screen's `AccountsNeeded` gate is not reached while the ledger has zero accounts. Once an account exists, the bar opens Add expense normally. |
| One category archived | It is absent from the picker; a remembered archived id is ignored |
| 320px width | Bar buttons fit; no horizontal scroll; menu sheet scrolls internally |
| 48rem boundary | Bar switches from fixed bottom to static top; menu from sheet to popover |
| Reduced motion | No open/close transition |
| Offline | All behavior is local; no network path |

## Invariants the program design and tests must preserve

- No entry row, total, balance, category, or backup file changes.
- `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` remain `1`.
- `lastExpenseCategoryId` and `lastIncomeCategoryId` are written only by the
  corresponding add path, only after a successful insert, and are never in a
  backup.
- The remembered category is used only when it exists and is not archived.
- Expense and income defaults never cross-contaminate.
- The bar is rendered on every route except `add`, `add-income`,
  `add-transfer`, and `entry`.
- Every menu item targets an existing route; no route is added.
- The menu closes on selection, backdrop, Escape, phone back, and external
  route change.
- Focus enters the menu on open and returns to the trigger on close.
- The phone's back button closes the menu and does not leave the app.
- The layout has no horizontal scroll at 320px.
- The existing first-run gate, restore flow, live queries, and form validation
  are unchanged.

## Decision log

| Decision | Choice | Reversibility |
|---|---|---|
| Entry point | Persistent bar with Add expense + Menu; not a floating button | High; layout only |
| Bar placement | Bottom on phone, top of the column on wide screens | High; CSS only |
| Bar visibility | Hidden on add/edit form routes | High |
| Menu surface | Bottom sheet on phone, popover on wide screens | High; CSS only |
| Menu state | Closed by default; not persisted | High |
| Back button | Pushes one history state; back closes the menu | High |
| Remembered categories | Two settings fields, one per kind; written on add only | High; device state |
| Category picker | Unchanged; no recent-first reorder in this slice | High; deferred to the category slice |
| Summary line | Plain text in add mode; not a live region | High |
| Autofocus | Add mode only | High |
| Storage | No schema or backup change | High |
| Desktop | Phone-first column; popover only | High |

## Wayfinder check

The destination is unchanged: the user can use the app as their only ledger.
Slice 9 is the next movement on the existing map because the ledger is complete
and the product's survival metric now depends on friction, not on missing data.
It does not reorder the remaining category work; it makes the entry point and
navigation ready for it.

No new decision needs its own ticket and no fog changes the route. The one
choice that could have grown — a real laptop layout — is explicitly deferred by
the 2026-12-12 decision. A desktop popover is not a laptop view.

## Domain-model check

No new domain term. `CONTEXT.md` already defines Account, Entry, Expense,
Income, Transfer, Category, Balance, and Backup. "Action bar", "menu", and
"remembered category" are UI descriptions, not ledger concepts. No ADR is
warranted.
