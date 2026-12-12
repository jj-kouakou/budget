# Slice 09 Program Design Spec — Faster entry and a menu

- **Gate:** Slice Program Design (workflow step 5).
- **Status:** built and reviewed 2026-12-12; closed out 2026-12-12. No product
  divergence. See `docs/agents/slice-09-build-review-handoff.md` and
  `docs/agents/slice-09-closeout-handoff.md`.
- **Sources:** `docs/product/slices/slice-09-scope.md`,
  `docs/architecture/slices/slice-09-architecture.md`,
  `docs/architecture/north-star.md`,
  `docs/architecture/slices/slice-01-architecture.md`,
  `docs/architecture/slices/slice-06-architecture.md`,
  `docs/architecture/slices/slice-08-architecture.md`, `CONTEXT.md`, and the
  current `src/` code.
- **Endpoints:** none. `Ledger` is the whole application API. This slice adds
  no ledger method and no route.
- **Prototype:** none. The only state question — menu open/closed with a
  history entry — is specified below as a state machine; it has no data model.

---

## 1. Problem Statement

The ledger is complete, but logging a purchase is slower than it should be.
From home, the user may have to scroll to find Add expense, then tap the amount
field because it is not focused, then choose a category because none is
remembered, then Save. That is four taps plus typing, and it is the flow the
product's survival metric depends on. Separately, every screen is reached from
five buttons at the bottom of home, after the report; the report is doing
navigation and reporting at once.

## 2. Solution

A persistent bar on every non-form screen carries the primary action, Add
expense, and a Menu button. The add forms focus the amount and preselect the
last category used for that kind (expense and income separately), with a
one-line summary of the current choice. The menu groups every destination and
closes on selection, backdrop, Escape, or phone back. Home loses its bottom
navigation and duplicate Add expense buttons; nothing about the ledger,
totals, balances, or backup changes.

## 3. User Stories

### Faster entry

1. As a user, I want an Add expense button on every non-form screen, so that I
   do not have to return home or scroll to start an entry.
2. As a user, I want the amount field focused when the add form opens, so that
   the keyboard is already up.
3. As a user, I want the last expense category preselected, so that the common
   case is only Save after typing.
4. As a user, I want the last income category remembered separately, so that
   adding income does not change my expense default.
5. As a user, I want an archived or removed remembered category ignored, so
   that I am never offered a category I cannot use.
6. As a user, I want a short line naming the chosen category, account, and
   date, so that a remembered value is never invisible.
7. As a user, I want the account and date defaults unchanged, so that the
   existing flow still behaves as I expect.
8. As a user, I want the add forms to keep their current validation, so that
   remembering a category cannot save an invalid entry.

### Navigation

9. As a user, I want one menu on every non-form screen, so that I can reach
   any screen without going home first.
10. As a user, I want the menu grouped into Record, Browse, and Manage, so that
    it is scannable.
11. As a user, I want the menu to close when I choose an item, so that it does
    not cover the screen I asked for.
12. As a user, I want the menu to close on a backdrop tap, Escape, or the
    phone's back button, so that every dismissal path works.
13. As a user, I want the phone's back button to close the menu rather than
    leave the app, so that I do not lose my place.
14. As a user, I want focus to move into the menu and back to the trigger, so
    that I can use it without a pointer.
15. As a user, I want the menu to stay within the phone column on a wide
    screen, so that the app does not pretend to be a laptop layout.

### A quieter home

16. As a user, I want the five bottom navigation buttons removed from home, so
    that the report is not also a navigation bar.
17. As a user, I want the duplicate Add expense buttons inside the report
    removed, so that there is one obvious place to add.
18. As a user, I want the first-run "Add your first expense" invitation, the
    storage warning, the month controls, and the comparison to remain, so that
    nothing useful is lost.

### Data safety

19. As a user, I want no entry, total, balance, category, or backup file to
    change, so that this UI work cannot damage my ledger.
20. As a user, I want the remembered categories to be device state, not backup
    data, so that restoring a backup behaves predictably.

### Accessibility

21. As a keyboard user, I want Tab to stay inside the open menu and Escape to
    close it, so that I am not trapped or lost.
22. As a screen-reader user, I want the menu announced as a dialog with named
    groups, so that its structure is clear.
23. As a user with reduced motion, I want no open/close animation, so that the
    menu does not make me ill.

## 4. Seams and Call Stacks

### 4.1 Seams

| Module | Responsibility in this slice |
|---|---|
| `domain/types` | Adds optional `lastExpenseCategoryId` and `lastIncomeCategoryId` to `Settings`. |
| `data/ledgerEntries` | `addExpense` writes `lastExpenseCategoryId`; `addIncome` writes `lastIncomeCategoryId` and adds `settings` to its transaction. Updates do not write either. |
| `data/ledgerShared` | No interface change; `Settings` comes from `domain/types`. |
| `app/entryEditor` | Resolves the remembered category by kind, passes autofocus, renders the summary line. |
| `app/categorizedEntryForm` | Adds `autoFocusAmount` to the amount input. No validation change. |
| `app/transferForm` | Adds `autoFocusAmount` to the amount input. No validation change. |
| `app/App` | Wraps the route switch in `AppShell`; first-run gate unchanged. |
| `app/AppShell` (new) | Bar, menu open state, history entry, focus, scroll lock, route visibility. |
| `app/AppMenu` (new) | Groups, buttons, Close; presentational. |
| `app/screens/HomeScreen` | Removes the bottom navigation row and inline Add expense buttons; keeps the empty-state invitation and storage warning. |
| `styles.css` | Bar, sheet, popover, backdrop, breakpoints, safe area, dark mode, reduced motion. |
| `domain/backup` | Unchanged. `readBackupData` ignores the new fields; restore drops them. |
| `app/router` | Unchanged. No new route. |

No new dependency. No endpoint. Tests cross the same `Ledger` seam; shell and
menu tests render `App`.

### 4.2 Open the menu

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user taps Menu | `AppShell.openMenu` | returns if already open |
| 2 | `openMenu` | `history.pushState({ appMenu: true }, '')` | one history entry, same hash |
| 3 | `openMenu` | `setOpen(true)` | renders backdrop and dialog |
| 4 | effect | `document.body.style.overflow = 'hidden'` | background does not scroll |
| 5 | effect | `closeButtonRef.current?.focus()` | focus enters the dialog |
| 6 | `AppShell` | `AppMenu` | renders three groups |

### 4.3 Close the menu normally

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | item, backdrop, Escape, Close, or route effect | `AppShell.closeMenu` | returns if closed |
| 2 | `closeMenu` | if `history.state?.appMenu === true`, `history.replaceState(null, '')` | removes the menu entry |
| 3 | `closeMenu` | restore previous `body.style.overflow` | background scrolls again |
| 4 | `closeMenu` | `triggerRef.current?.focus()` | focus returns to Menu |
| 5 | `closeMenu` | `setOpen(false)` | dialog and backdrop unmount |
| 6 | item selection | `navigate(target)` after close | pushes the destination hash |

### 4.4 Phone back while open

| Step | Caller | Effect |
|---|---|---|
| 1 | user presses back | browser pops the pushed state |
| 2 | `popstate` listener | `setOpen(false)`; restore scroll; focus trigger |
| 3 | listener | does **not** call `replaceState`; the entry is already gone |
| 4 | app | stays on the current route; the menu is closed |

### 4.5 Add an expense with a remembered category

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user taps bar Add expense | `navigate({ name: 'add' })` | route `#/add` |
| 2 | `AddExpenseScreen` | `EntryEditor` | loads accounts, categories, settings |
| 3 | `EntryEditorForm` | `rememberedCategoryId('expense', 'add', …)` | last expense category if active, else `null` |
| 4 | form mount | amount input `autoFocus` | keyboard opens |
| 5 | user types and taps Save | `ledger.addExpense(input)` | one entry |
| 6 | `addExpense` transaction | `settings.put({ ...settings, lastAccountId, lastExpenseCategoryId: input.categoryId })` | remembers both |
| 7 | `onSaved` | `navigate({ name: 'home', month })` | report shows the entry |

### 4.6 Add income

Same as 4.5 with `kind: 'income'`, `addIncome`, and
`lastIncomeCategoryId`. `addIncome` does not write `lastAccountId`.

## 5. Data Contract

### 5.1 Settings

```ts
export interface Settings {
  id: 'app';
  currency: string;
  currencyExponent: number;
  lastAccountId?: string;
  lastExpenseCategoryId?: string;
  lastIncomeCategoryId?: string;
  lastBackupAt?: string;
}
```

Optional, device-only, not in `BackupSettings`, not in `createBackupFile`.
`readBackupData` returns only currency and exponent from settings, unchanged.

### 5.2 Write paths

```ts
// addExpense, inside its existing rw transaction over settings
const settings = await db.settings.get('app');
if (!settings) throw new Error('Ledger not initialized');
await db.settings.put({
  ...settings,
  lastAccountId: input.accountId,
  lastExpenseCategoryId: input.categoryId,
});

// addIncome, transaction tables gain db.settings
const settings = await db.settings.get('app');
if (!settings) throw new Error('Ledger not initialized');
await db.settings.put({
  ...settings,
  lastIncomeCategoryId: input.categoryId,
});
```

Rules:

- Write only after `createEntry` succeeds, inside the same transaction.
- Preserve every other settings field with the spread.
- Do not write on update. Do not write `lastAccountId` from income.
- If settings are missing, throw the existing "Ledger not initialized" error;
  the entry insert is rolled back with the transaction.

### 5.3 Remembered category helper

Place in `app/entryEditor.tsx` (or a small local helper there):

```ts
function rememberedCategoryId(
  kind: 'expense' | 'income',
  mode: 'add' | 'edit',
  entry: Entry | null,
  settings: Settings,
  categories: Category[],
): string | null
```

Contract:

- Edit: return `entry?.categoryId ?? null` (the stored value is allowed to be
  archived; the existing option filter keeps it visible).
- Add: read `lastExpenseCategoryId` for expense, `lastIncomeCategoryId` for
  income.
- Return it only if a category with that id exists and `archived === false`.
- Otherwise return `null`.
- No write. No error. No fallback to another category.

### 5.4 Autofocus prop

```ts
// categorizedEntryForm.tsx and transferForm.tsx
autoFocusAmount?: boolean;
```

Passed to the amount `<input autoFocus={autoFocusAmount}>`. `EntryEditorForm`
passes `autoFocusAmount={mode === 'add'}`. The edit path leaves it false.

### 5.5 Summary line

Add mode only, above the actions:

```tsx
<p className="entry-summary">{summary}</p>
```

Categorized entries:

```
{categoryName} · {accountLabel} · {dateLabel}
```

Transfers:

```
{fromLabel} → {toLabel} · {dateLabel}
```

Where:

- `categoryName = selectedCategory?.name ?? 'Choose a category'`
- `accountLabel = account ? accountWithTypeLabel(account.name, account.type) : 'Choose an account'`
- `dateLabel = date === todayLocalDate() ? 'Today' : date` (the stored
  `YYYY-MM-DD`; no new formatter)
- Transfer labels use `accountWithTypeLabel`, or `Choose an account`.

The line is plain `<p>`, no `role="status"`, no `aria-live`. It is a visual
summary; the fields are the accessible source of truth.

## 6. App Shell and Menu

### 6.1 Components

```tsx
// App.tsx
<AppShell route={route}>{screen}</AppShell>

// AppShell.tsx
export function AppShell({
  route,
  children,
}: {
  route: Route;
  children: React.ReactNode;
}): React.ReactElement
```

`AppShell` renders:

```tsx
<div className={showBar ? 'app-shell app-shell--with-bar' : 'app-shell'}>
  {showBar ? (
    <header className="app-bar">
      <div className="app-bar-inner">
        <button
          type="button"
          className="button-primary app-bar-add"
          onClick={() => navigate({ name: 'add' })}
        >
          Add expense
        </button>
        <button
          ref={triggerRef}
          type="button"
          className="app-bar-menu"
          aria-label="Menu"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="app-menu"
          onClick={open ? closeMenu : openMenu}
        >
          Menu
        </button>
      </div>
    </header>
  ) : null}
  <main className="app-content">{children}</main>
</div>
```

The menu itself is rendered inside the bar's `<header>` when open, so the
desktop popover anchors to the bar:

```tsx
<header className="app-bar">
  <div className="app-bar-inner">…</div>
  {open ? (
    <>
      <div className="app-menu-backdrop" onClick={closeMenu} aria-hidden="true" />
      <AppMenu onClose={closeMenu} onSelect={selectItem} />
    </>
  ) : null}
</header>
```

The backdrop is `position: fixed`, so it covers the viewport on both layouts.
The bar does not render on form routes, so the menu cannot open there.

The bar is rendered only when `showBar`. The dialog is rendered outside
`<main>` so it is not hidden with the content. `selectItem(target)` calls
`closeMenu()` then `navigate(target)`.

### 6.2 Visibility helper

```ts
function showsActionBar(route: Route): boolean {
  return (
    route.name !== 'add' &&
    route.name !== 'add-income' &&
    route.name !== 'add-transfer' &&
    route.name !== 'entry'
  );
}
```

### 6.3 Menu structure

```tsx
<div
  id="app-menu"
  className="app-menu"
  role="dialog"
  aria-modal="true"
  aria-labelledby="app-menu-title"
  ref={dialogRef}
  onKeyDown={onKeyDown}
>
  <div className="app-menu-header">
    <h2 id="app-menu-title">Menu</h2>
    <button type="button" ref={closeRef} onClick={onClose}>
      Close
    </button>
  </div>

  <section aria-labelledby="menu-record">
    <h3 id="menu-record">Record</h3>
    <ul>
      <li><button type="button" onClick={() => onSelect({ name: 'add' })}>Add expense</button></li>
      <li><button type="button" onClick={() => onSelect({ name: 'add-income' })}>Add income</button></li>
      <li><button type="button" onClick={() => onSelect({ name: 'add-transfer' })}>Add transfer</button></li>
    </ul>
  </section>

  <section aria-labelledby="menu-browse">
    <h3 id="menu-browse">Browse</h3>
    <ul>
      <li><button type="button" onClick={() => onSelect({ name: 'home', month: currentMonth })}>Home</button></li>
      <li><button type="button" onClick={() => onSelect({ name: 'income' })}>Income</button></li>
      <li><button type="button" onClick={() => onSelect({ name: 'transfers' })}>Transfers</button></li>
      <li><button type="button" onClick={() => onSelect({ name: 'accounts' })}>Accounts</button></li>
    </ul>
  </section>

  <section aria-labelledby="menu-manage">
    <h3 id="menu-manage">Manage</h3>
    <ul>
      <li><button type="button" onClick={() => onSelect({ name: 'categories' })}>Categories</button></li>
      <li><button type="button" onClick={() => onSelect({ name: 'backup' })}>Backup</button></li>
    </ul>
  </section>
</div>
```

`currentMonth = monthOf(todayLocalDate())`. Home always opens the current
month; the menu does not try to preserve a month the user was browsing.

### 6.4 History behavior

```ts
const MENU_STATE = { appMenu: true } as const;

function openMenu() {
  if (open) return;
  window.history.pushState(MENU_STATE, '');
  setOpen(true);
}

function closeMenu({ fromPopState = false } = {}) {
  if (!open) return;
  if (!fromPopState && window.history.state?.appMenu === true) {
    window.history.replaceState(null, '');
  }
  setOpen(false);
}

useEffect(() => {
  if (!open) return;
  const onPop = () => closeMenu({ fromPopState: true });
  window.addEventListener('popstate', onPop);
  return () => window.removeEventListener('popstate', onPop);
}, [open]);
```

Notes:

- `replaceState(null, '')` preserves the current URL and hash.
- `closeMenu` must be stable enough for the effect; use a `useCallback` or a
  ref if the lint rules require it. The repo has no ESLint, so keep it simple
  and correct rather than memoized for its own sake.
- If a hash change happens while the menu is open, the `route.name` effect
  closes it. In that case `history.state` may still be the menu state; the
  normal close path replaces it. Do not leave `{ appMenu: true }` behind.

### 6.5 Focus and keyboard

- On open: focus the Close button (`closeRef`).
- Tab from the last focusable element wraps to the first; Shift+Tab from the
  first wraps to the last. Query
  `dialogRef.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')`
  and skip `disabled`.
- Escape calls `onClose` and returns focus to the trigger (the trigger ref is
  in `AppShell`; `closeMenu` focuses it).
- Enter/Space on a button is native.
- The backdrop is not in the tab order.
- Body scroll lock: save the previous inline `overflow`; set `hidden`; restore
  on close and unmount.
- The trigger keeps focus while closed.

### 6.6 Styling contract

Classes:

| Class | Purpose |
|---|---|
| `.app-shell` | Wrapper; bottom padding when the bar is shown |
| `.app-shell--with-bar` | Adds `padding-bottom: calc(4.75rem + env(safe-area-inset-bottom))` on phone |
| `.app-bar` | Fixed bottom bar on phone; static top bar at `≥48rem` |
| `.app-bar-inner` | Flex row, max-width `32rem`, margin auto, padding |
| `.app-bar-add` | Primary, flex 1 |
| `.app-bar-menu` | Secondary |
| `.app-menu-backdrop` | Fixed full-screen, semi-transparent, z-index below the dialog |
| `.app-menu` | Dialog: bottom sheet on phone, popover at `≥48rem` |
| `.app-menu-header` | Title + Close |
| `.entry-summary` | Muted one-line summary above actions |

Responsive rules:

```css
.app-bar {
  position: fixed;
  inset: auto 0 0 0;
  z-index: 20;
  border-top: 1px solid #cbd5e1;
  background: #f8fafc;
  padding-bottom: env(safe-area-inset-bottom);
}

.app-bar-inner {
  display: flex;
  gap: 0.5rem;
  max-width: 32rem;
  margin: 0 auto;
  padding: 0.5rem 1rem;
}

.app-menu {
  position: fixed;
  inset: auto 0 0 0;
  z-index: 30;
  max-height: 80vh;
  overflow-y: auto;
  border-radius: 1rem 1rem 0 0;
  background: #ffffff;
  padding: 1rem 1rem calc(1rem + env(safe-area-inset-bottom));
}

@media (min-width: 48rem) {
  .app-shell--with-bar { padding-bottom: 0; }
  .app-bar {
    position: static;
    border-top: 0;
    border-bottom: 1px solid #cbd5e1;
    background: transparent;
    padding-bottom: 0;
  }
  .app-menu {
    position: absolute;
    top: 100%;
    right: 0;
    left: auto;
    width: 18rem;
    max-height: 70vh;
    border: 1px solid #cbd5e1;
    border-radius: 0.75rem;
    box-shadow: 0 12px 32px rgb(15 23 42 / 0.18);
    padding: 1rem;
  }
  .app-bar { position: relative; }
}
```

The actual implementation must keep the existing light/dark palette and add a
dark-mode background for the bar and menu. It must not change `#root`'s
`max-width: 32rem`.

### 6.7 Reduced motion

```css
@media (prefers-reduced-motion: no-preference) {
  .app-menu { transition: transform 160ms ease, opacity 160ms ease; }
}
```

No animation is required; if one is added, gate it on `no-preference`.

## 7. Home Changes

Remove from `HomeScreen`:

- the final `.actions` block containing Income, Transfers, Accounts,
  Categories, and Backup;
- the "Add expense" button in the comparison/current-only `.actions` blocks.

Keep:

- the first-run empty-state button "Add your first expense";
- the storage warning and its "Back up now" button;
- month controls, totals, comparison, category rows, and notes.

Why keep the empty-state button: it is the first-run invitation, it has a
different accessible name, and it teaches the action before the bar is
familiar. It does not duplicate the bar's "Add expense" name.

## 8. Edge Cases

| Case | Result |
|---|---|
| No remembered category | No chip pressed; Save reports "Choose a category." |
| Remembered category archived | Ignored; no chip pressed |
| Remembered category deleted (corrupt data) | Ignored; no chip pressed |
| Remembered category renamed | Preselected by id; new name in the chip and summary |
| Expense default exists, add income | Income has no category selected; expense settings untouched |
| Income default exists, add expense | Expense has no category selected; income settings untouched |
| Edit an entry with an archived category | Stored category shown as today; autofocus off |
| Add form open | Bar and menu absent; Cancel/Back visible |
| Menu open + item selected | One navigation; menu closed; no menu history entry left |
| Menu open + backdrop/Escape/Close | Closed; focus on Menu; no menu history entry left |
| Menu open + back | Closed; app stays; no extra history entry |
| Menu open + external hash change | Closed by the route effect |
| Menu opened twice | One history entry; no duplicate |
| Trigger is focused, menu opens, focus trap | Close first; Tab cycles; Shift+Tab wraps |
| No accounts | The first-run gate redirects to Accounts and renders that screen with the bar. Bar Add expense redirects back to Accounts, so the add screen's `AccountsNeeded` gate is not reached while the ledger has zero accounts. Once an account exists, the bar opens Add expense normally. |
| Wide screen | Bar is a static top header inside the 32rem column; menu is a popover |
| 320px | Bar buttons fit; sheet scrolls; no horizontal scroll |
| Keyboard covers the form | Bar is absent on form routes; forms still scroll |
| iOS ignores autofocus | Form works; one extra tap remains; no error |
| Reduced motion | No transition |

## 9. Test Coverage Map

### 9.1 Ledger tests (`src/data/ledger.test.ts`)

1. `addExpense` writes `lastExpenseCategoryId` and preserves the other settings
   fields.
2. `addIncome` writes `lastIncomeCategoryId` and does not write
   `lastAccountId`.
3. `addExpense` does not write `lastIncomeCategoryId`; `addIncome` does not
   write `lastExpenseCategoryId`.
4. `updateExpense` and `updateIncome` leave both fields unchanged.
5. A failed add (unknown category/account) writes no entry and no settings
   change.
6. `readBackupData` and `createBackupFile` contain no category-memory fields.
7. `restoreBackup` drops the category-memory fields; a subsequent form has no
   remembered category.
8. `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` remain `1`.
9. Existing `addExpense`/`addIncome` entry assertions stay green.

### 9.2 Add expense (`src/app/screens/AddExpenseScreen.test.tsx`)

10. With `lastExpenseCategoryId` set to an active category, that chip is
    pressed on open.
11. With it set to an archived category, no category is pressed and Save
    reports "Choose a category."
12. With it set to a deleted id, no category is pressed.
13. With no remembered id, no category is pressed (existing test).
14. Saving writes the chosen category to `lastExpenseCategoryId`.
15. The amount input has focus on open in add mode.
16. The summary line names the selected category, account, and Today.
17. The summary line updates when the category changes.
18. The summary line shows the stored date instead of Today for an earlier
    date.
19. The account default is unchanged (`lastAccountId`).
20. All existing validation and double-submit tests stay green.

### 9.3 Add income (`src/app/screens/AddIncomeScreen.test.tsx`)

21. With `lastIncomeCategoryId` set, that chip is pressed.
22. Adding income does not change `lastExpenseCategoryId`.
23. Adding expense does not change `lastIncomeCategoryId` (covered in ledger
    tests; one screen-level cross-check is enough).
24. The amount input has focus on open.
25. The summary line works for income.
26. Existing "leaves lastAccountId" behavior stays green.

### 9.4 Add transfer (`src/app/screens/AddTransferScreen.test.tsx`)

27. The amount input has focus on open.
28. The summary line shows `From → To · Today` and updates.
29. No category field or category summary appears.
30. Existing defaults/validation stay green.

### 9.5 Entry editor (`src/app/screens/EntryEditorScreen.test.tsx`)

31. Edit mode does not autofocus the amount.
32. Editing an expense does not change `lastExpenseCategoryId` (the field is
    written on add only).
33. The summary line is absent in edit mode.
34. Existing seeding, validation, removal, and not-found tests stay green.

### 9.6 App shell and menu (`src/app/App.test.tsx`)

35. The bar shows Add expense and Menu on home.
36. The bar is absent on `#/add`, `#/add/income`, `#/add/transfer`, and
    `#/entry/<id>`.
37. The bar is present on `#/category`, `#/income`, `#/transfers`,
    `#/accounts`, `#/categories`, and `#/backup`.
38. Add expense navigates to `#/add`.
39. Menu opens: `aria-expanded="true"`, dialog with `aria-modal="true"`, focus
    on Close.
40. Menu groups and the nine items render in order.
41. Each item navigates to its route and closes the menu: Add expense, Add
    income, Add transfer, Home, Income, Transfers, Accounts, Categories,
    Backup.
42. Backdrop click closes; focus returns to Menu.
43. Escape closes; focus returns to Menu.
44. Close button closes; focus returns to Menu.
45. `popstate`/back closes the menu and keeps the current route.
46. Opening pushes exactly one history entry; closing replaces it.
47. Tab from the last item wraps to the first; Shift+Tab from the first wraps
    to the last.
48. Opening the menu twice does not push two entries.
49. The menu closes when the route changes externally.
50. Home no longer shows the five bottom navigation buttons.
51. Home no longer shows the inline "Add expense" buttons; the empty-state
    "Add your first expense" remains.
52. The first-run gate and restore flow are unchanged.

### 9.7 Home (`src/app/screens/HomeScreen.test.tsx`)

53. Existing empty-state invitation, storage warning, month controls,
    comparison, and category rows stay green.
54. The removed navigation and inline Add expense buttons are absent.
55. The storage warning "Back up now" still navigates to Backup.

### 9.8 Existing tests that must change

| Existing test | File | Change |
|---|---|---|
| HomeScreen "Add expense" in non-empty state | `HomeScreen.test.tsx` | Assert absent; the bar is tested in `App.test.tsx` |
| HomeScreen bottom actions (Income, Transfers, Accounts, Categories, Backup) | `HomeScreen.test.tsx` | Remove or move to menu tests in `App.test.tsx` |
| App "navigates home to the income list from the Income button" | `App.test.tsx` | Open Menu, then Income |
| Any App test clicking Home bottom actions | `App.test.tsx` | Open Menu first |
| AddIncome "seeds defaults" one-pressed-button assertion | `AddIncomeScreen.test.tsx` | Still valid when no remembered category; add separate remembered cases |
| AddExpense "requires a category" | `AddExpenseScreen.test.tsx` | Still valid with no remembered id; keep |
| EntryEditor tests rendering App | `EntryEditorScreen.test.tsx` | Bar may appear on list routes; queries are specific, so no change expected; verify |

No test is deleted without a replacement at the shell/menu layer.

## 10. Manual Verification

1. On a 390×844 viewport, open the app with an existing account. The bar shows
   Add expense and Menu at the bottom. The report is not covered at rest.
2. Tap Add expense. The keyboard opens on the amount; the last expense category
   is selected if one exists; the summary line names it. Type an amount and tap
   Save. The report shows the entry.
3. Tap Add expense again. The category just used is preselected. Change it,
   save, and confirm the next add remembers the new one.
4. Add income. Confirm the last expense category is not selected and adding
   income does not change the next expense default.
5. Archive the remembered category in Categories, then open Add expense. No
   category is selected; Save asks for one.
6. Open Menu. Check the groups and order. Choose Categories; it opens and the
   menu closes. Open Menu again; press back; the menu closes and the screen
   stays.
7. Open Menu, tap the backdrop; it closes and focus is on Menu. Repeat with
   Escape and the Close button.
8. Tab through the open menu; focus wraps. Shift+Tab wraps the other way.
9. At 1440×900, the bar is a top header in the 32rem column and the menu is a
   popover under Menu. No sidebar, no second column.
10. At 320px, no horizontal scroll; the sheet scrolls internally; bar buttons
    are at least 44px.
11. Enable reduced motion; no transition.
12. With a screen reader, open the menu, hear the dialog name and the three
    groups, activate an item, and confirm focus returns to Menu after closing.
13. Export a backup, restore it, and confirm all entries and totals are
    unchanged; the remembered category is gone after restore.
14. Go offline; repeat steps 2, 3, and 6.

## 11. Invariants

- No entry, total, balance, category, or backup file changes.
- `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` remain `1`.
- The two remembered-category fields are device state, written on add only,
  never in a backup.
- Expense and income defaults never cross.
- A remembered category is used only when active and present.
- The bar is absent on the four form routes and present elsewhere.
- Every menu item targets an existing route; no route is added.
- Menu close paths: selection, backdrop, Escape, Close, back, route change.
- Focus enters and returns correctly.
- No horizontal scroll at 320px.
- Existing first-run, restore, live-query, and form-validation behavior is
  unchanged.
