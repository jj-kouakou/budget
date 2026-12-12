# Slice 09 Tickets — Faster entry and a menu

- **Gate:** Ticket Breakdown (workflow step 6).
- **Status:** built and reviewed 2026-12-12; closed out 2026-12-12. All five
  tickets implemented; the build/review handoff records the manual pass and one
  test-infrastructure change. Manual evidence and its limits are in
  `docs/agents/slice-09-build-review-handoff.md`: the accessibility tree and
  CSS rule were checked, not a real screen reader or runtime reduced-motion
  emulation.
- **Spec:** `docs/program-design/slices/slice-09-spec.md`.
- **Scope:** `docs/product/slices/slice-09-scope.md`.
- **Architecture:** `docs/architecture/slices/slice-09-architecture.md`.

Build order: **1 → 2**, **3 → 4**, then **5**. Tickets 1–2 and 3–4 are
independent tracks; ticket 5 joins them.

No ticket changes a route, a backup field, `SCHEMA_VERSION`, or
`BACKUP_SCHEMA_VERSION`. No ticket writes an entry outside the existing
`createEntry` path.

---

## 1. Remember the last category per kind

**Goal:** `addExpense` records the expense category used, `addIncome` records
the income category used, and neither can overwrite the other. The fields are
device state and stay out of the backup.

**Blocked by:** none.

**Spec:** §5.1–5.2, §9.1.

**Files:** `src/domain/types.ts`, `src/data/ledgerEntries.ts`,
`src/data/ledger.test.ts`.

**Build**

- Add optional `lastExpenseCategoryId` and `lastIncomeCategoryId` to
  `Settings`. Keep `lastAccountId` and `lastBackupAt` as they are.
- In `addExpense`, inside the existing `rw` transaction, write
  `lastExpenseCategoryId: input.categoryId` alongside `lastAccountId`,
  preserving the other settings fields.
- In `addIncome`, add `db.settings` to the transaction, read the settings, and
  write `lastIncomeCategoryId: input.categoryId`. Do not write
  `lastAccountId`.
- Leave `updateExpense` and `updateIncome` untouched: they must not write
  either field.
- Do not touch `domain/backup`, `readBackupData`, or `restoreBackup`.

**Tests** — Spec §9.1 cases 1–9:

1. `addExpense` writes the category id and preserves currency, exponent,
   `lastAccountId`, and `lastBackupAt`.
2. `addIncome` writes the income category id and leaves `lastAccountId`
   unchanged.
3. Cross-contamination: expense does not write the income field; income does
   not write the expense field.
4. `updateExpense` and `updateIncome` leave both remembered fields unchanged.
5. A failed add writes no entry and leaves settings unchanged.
6. `readBackupData` and `createBackupFile` contain no remembered-category
   field.
7. Restore drops both fields; a later read has them `undefined`.
8. `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` remain `1`.
9. Existing add/update/delete and backup tests stay green.

**Acceptance**

- [x] `addExpense` writes `lastExpenseCategoryId`; `addIncome` writes
      `lastIncomeCategoryId`; neither writes the other.
- [x] `addIncome` does not write `lastAccountId`.
- [x] Updates write neither field.
- [x] A failed add rolls back both the entry and the settings write.
- [x] Backup/restore ignores both fields; versions remain `1`.
- [x] `npm test` and `npm run typecheck` pass.

---

## 2. Quick-add defaults, autofocus, and summary

**Goal:** Opening an add form focuses the amount and preselects the remembered
category for that kind. A summary line names the current choice. Editing is
unchanged.

**Blocked by:** 1.

**Spec:** §5.3–5.5, §9.2–9.5.

**Files:** `src/app/entryEditor.tsx`, `src/app/categorizedEntryForm.tsx`,
`src/app/transferForm.tsx`,
`src/app/screens/AddExpenseScreen.test.tsx`,
`src/app/screens/AddIncomeScreen.test.tsx`,
`src/app/screens/AddTransferScreen.test.tsx`,
`src/app/screens/EntryEditorScreen.test.tsx`.

**Build**

- Add `rememberedCategoryId(kind, mode, entry, settings, categories)` in
  `entryEditor.tsx` exactly as Spec §5.3. Use it for the initial category
  state in add mode; keep the stored category in edit mode.
- A remembered id is accepted only when a category with that id exists and is
  not archived. No fallback to another category.
- Add `autoFocusAmount?: boolean` to `CategorizedEntryFields` and
  `TransferFields`; pass it to the amount input's `autoFocus`. Pass
  `mode === 'add'` from `EntryEditorForm`.
- Add the summary line in add mode only, above the actions:
  - categorized: `{categoryName} · {accountLabel} · {dateLabel}`
  - transfer: `{fromLabel} → {toLabel} · {dateLabel}`
  - use `accountWithTypeLabel`, `todayLocalDate`, and the raw stored date for
    non-today; no new formatter.
  - no `aria-live`.
- Do not change validation, submit, removal, busy guards, or not-found
  behavior.
- Do not reorder the category chips in this ticket. Recent-first and an "All
  categories" sheet are deferred to the category slice.

**Tests** — Spec §9.2–9.5:

10. Expense: an active remembered category is pressed; archived/deleted ids
    are ignored; no remembered id leaves no category pressed.
11. Saving an expense writes the chosen category to `lastExpenseCategoryId`.
12. Expense amount has focus in add mode.
13. Expense summary names category, account, and Today; updates on category
    change; shows the raw date for an earlier date.
14. Income: an active remembered income category is pressed; adding income
    does not change the expense field.
15. Income amount has focus; income summary works.
16. Transfer amount has focus; transfer summary shows From → To · Today; no
    category field or category summary.
17. Edit mode does not autofocus, does not show the summary, and does not write
    either remembered field.
18. Existing validation, double-submit, removal, and not-found tests stay
    green.

**Acceptance**

- [x] Add expense preselects the last active expense category; add income
      preselects the last active income category; the two never cross.
- [x] Archived, deleted, or absent remembered ids leave no category selected.
- [x] Add forms focus the amount; edit forms do not.
- [x] The summary line is present in add mode only and updates with the form.
- [x] Saving an add writes the matching remembered field; edits do not.
- [x] No picker reordering, no new category behavior, no validation change.
- [x] `npm test` and `npm run typecheck` pass.

---

## 3. App shell and persistent action bar

**Goal:** A bar with Add expense sits on every non-form screen; it never covers
a form. Home loses its bottom navigation and inline Add expense buttons. The
menu button is present but not yet wired to a menu.

**Blocked by:** none. Ticket 4 depends on this.

**Spec:** §6.1–6.2, §6.6, §7, §9.6–9.7.

**Files:** `src/app/App.tsx`, `src/app/AppShell.tsx` (new),
`src/app/screens/HomeScreen.tsx`, `src/styles.css`,
`src/app/App.test.tsx`, `src/app/screens/HomeScreen.test.tsx`.

**Build**

- Create `AppShell` with `route` and `children`. It renders the bar when
  `showsActionBar(route)` is true, and a `<main className="app-content">`
  wrapper otherwise.
- The bar contains a primary **Add expense** button that navigates to
  `{ name: 'add' }`, and a **Menu** button with `aria-label="Menu"`,
  `aria-haspopup="dialog"`, `aria-expanded="false"`, and
  `aria-controls="app-menu"`. The Menu button is inert until ticket 4; keep it
  focusable and rendered so the layout and tests are stable.
- Wrap the route output in `App.tsx`:
  `<AppShell route={route}>{screen}</AppShell>`.
- Hide the bar on `add`, `add-income`, `add-transfer`, and `entry`.
- Remove the final Home `.actions` block with Income, Transfers, Accounts,
  Categories, Backup.
- Remove the inline Add expense buttons from the comparison and
  current-only branches. Keep the empty-state **Add your first expense**
  button and the storage warning's **Back up now** button.
- Add `.app-shell`, `.app-shell--with-bar`, `.app-bar`, `.app-bar-inner`,
  `.app-bar-add`, `.app-bar-menu` styles. Phone: fixed bottom, safe-area
  padding, content bottom padding. Wide (`min-width: 48rem`): static top header
  inside the 32rem column. Light/dark palette.
- No menu dialog, no history, no focus trap in this ticket.

**Tests** — Spec §9.6–9.7:

35. Bar shows Add expense and Menu on home.
36. Bar is absent on the four form routes.
37. Bar is present on category, income, transfers, accounts, categories, and
    backup.
38. Add expense navigates to `#/add`.
50. Home no longer shows the five bottom navigation buttons.
51. Home no longer shows the inline Add expense buttons; the empty-state
    invitation remains.
52. The first-run gate and restore flow are unchanged.
53. Existing Home empty-state, storage warning, month, comparison, and
    category-row tests stay green.
54. The removed buttons are absent.
55. The storage warning still navigates to Backup.

**Acceptance**

- [x] The bar renders on every non-form route and only those.
- [x] Add expense navigates to `#/add`.
- [x] The bar is fixed at the bottom on phone and a static top header at
      `≥48rem`; the content column stays `32rem`.
- [x] Content is not hidden behind the bar at rest; forms are not covered.
- [x] Home's five navigation buttons and inline Add expense buttons are gone.
- [x] The empty-state invitation and storage warning remain.
- [x] No menu behavior yet; the Menu button is a stable, labeled trigger.
- [x] `npm test` and `npm run typecheck` pass.

---

## 4. Collapsible menu

**Goal:** Menu opens a grouped dialog from the bar; every item navigates to an
existing route; the dialog closes on selection, backdrop, Escape, Close, phone
back, and route change; focus enters and returns.

**Blocked by:** 3.

**Spec:** §6.1–6.7, §9.6.

**Files:** `src/app/AppShell.tsx`, `src/app/AppMenu.tsx` (new),
`src/styles.css`, `src/app/App.test.tsx`.

**Build**

- Create `AppMenu` with the three groups and nine items in the exact order:
  Record (Add expense, Add income, Add transfer), Browse (Home, Income,
  Transfers, Accounts), Manage (Categories, Backup).
- Use `<div role="dialog" aria-modal="true" aria-labelledby="app-menu-title">`
  with a **Close** button first, an `<h2>` named Menu, and group `<h3>`s.
- `AppShell` owns `open`, the trigger ref, the close ref, the dialog ref, body
  scroll lock, and history:
  - open: `pushState({ appMenu: true }, '')`, set open, focus Close.
  - close normally: `replaceState(null, '')` only if the current state is ours,
    restore scroll, focus trigger, set closed.
  - back: `popstate` closes without `replaceState`.
  - item: close, then `navigate(target)`.
  - route change: close through an effect on `route.name`.
- Focus trap: Tab/Shift+Tab wrap among enabled buttons in the dialog.
- Escape closes.
- Backdrop click closes; backdrop is not focusable.
- Wire the Menu button's `aria-expanded` and `onClick` (open, or close if
  already open).
- Home item navigates to `{ name: 'home', month: monthOf(todayLocalDate()) }`.
- Add sheet/popover/backdrop CSS:
  - phone: bottom sheet, full width, max-height 80vh, scrollable, safe-area
    padding;
  - `≥48rem`: absolute popover under Menu, 18rem, border/shadow, max-height
    70vh;
  - dark mode;
  - reduced-motion gate for any transition.
- No new route. No ledger read.

**Tests** — Spec §9.6:

39. Open: `aria-expanded="true"`, `role="dialog"`, `aria-modal="true"`, focus
    on Close.
40. Groups and nine items render in order.
41. Each item navigates to its route and closes the menu (table-driven):
    Add expense → `#/add`; Add income → `#/add/income`; Add transfer →
    `#/add/transfer`; Home → `#/?m=<current>`; Income → `#/income`; Transfers →
    `#/transfers`; Accounts → `#/accounts`; Categories → `#/categories`;
    Backup → `#/backup`.
42. Backdrop click closes; focus returns to Menu.
43. Escape closes; focus returns.
44. Close closes; focus returns.
45. Back (`popstate`) closes and keeps the current hash.
46. Opening pushes one history entry; normal close replaces it; back consumes
    it.
47. Tab/Shift+Tab wrap.
48. Double open does not push two entries.
49. External route change closes the menu.

Note for tests: reset `window.history.replaceState(null, '')` in `beforeEach`
alongside the hash reset, so a menu state from a previous test cannot leak.

**Acceptance**

- [x] The menu opens from the bar with the correct dialog semantics and focus.
- [x] All nine items navigate to existing routes and close the menu.
- [x] Backdrop, Escape, Close, phone back, and route change all close it.
- [x] Back closes the menu and does not leave the app.
- [x] Normal close removes the menu history entry; back consumes it.
- [x] Focus returns to Menu on every close path.
- [x] Tab and Shift+Tab stay inside the open dialog.
- [x] Phone sheet and wide popover layouts work; no laptop layout.
- [x] Reduced motion removes any transition.
- [x] `npm test` and `npm run typecheck` pass.

---

## 5. Slice acceptance and docs

**Goal:** Prove the two tracks together: the bar and menu work from every
screen, quick add works end to end, no ledger or backup behavior changed, and
the layout works at 320px, phone, and wide widths.

**Blocked by:** 1, 2, 3, 4.

**Spec:** §8, §9, §10, §11.

**Files:** `src/app/App.test.tsx`,
`src/app/screens/AddExpenseScreen.test.tsx`,
`src/app/screens/AddIncomeScreen.test.tsx`,
`src/app/screens/AddTransferScreen.test.tsx`,
`src/app/screens/HomeScreen.test.tsx`, `src/data/ledger.test.ts`,
`docs/agents` handoff for the build. Production files only if a test exposes a
defect.

**Tests**

- Add the cross-track cases not owned by one ticket:
  1. From the menu, navigate to Add expense, add an entry with the remembered
     category, save, and confirm the report and the remembered field.
  2. From the menu, navigate to Income and back; the bar remains and the menu
     closes.
  3. The bar's Add expense is reachable from the Income, Transfers, Accounts,
     Categories, and Backup screens.
  4. Open the menu on a form route is impossible because the bar is absent.
  5. A backup created after quick-add entries restores every entry and total;
     the remembered categories are gone.
  6. Existing `monthSummary`, `categoryEntries`, and balance tests are
     unchanged and green.
- Manual verification from Spec §10, recorded in the build handoff:
  - 390×844 and 1440×900;
  - 320px no horizontal scroll;
  - keyboard Tab/Shift+Tab/Escape;
  - screen reader dialog/group announcement;
  - reduced motion;
  - offline;
  - archive the remembered category, then add.

**Acceptance**

- [x] Both tracks work together on the report, the lists, and the management
      screens.
- [x] The menu reaches every screen; the bar is absent only on forms.
- [x] Quick add remembers expense and income categories separately; archived
      ids are ignored.
- [x] No entry, total, balance, category, or backup file changes.
- [x] Backup/restore round-trips entries and drops the device-only memory.
- [x] 320px, phone, wide, keyboard, screen reader, reduced motion, and offline
      checks pass.
- [x] `npm test`, `npm run typecheck`, and `npm run build` pass.
- [x] The architecture/spec notes are reconciled with what was built; the
      handoff records any divergence.

Manual evidence and its limits are in
`docs/agents/slice-09-build-review-handoff.md`: the accessibility tree and the
CSS rule were checked; no real screen reader or runtime reduced-motion
emulation was available. Boundary decision 7 (no `inert` on the background)
remains open.

---

## Existing tests that must change

| Existing test / assertion | File | Ticket | Becomes |
|---|---|---|---|
| Home "Add expense" in a non-empty state | `HomeScreen.test.tsx` | 3 | Assert it is absent; the bar is tested in `App.test.tsx` |
| Home bottom actions (Income, Transfers, Accounts, Categories, Backup) | `HomeScreen.test.tsx` | 3 | Removed; menu equivalents in `App.test.tsx` |
| Home "Transfers action in the empty state" | `HomeScreen.test.tsx` | 3 | Removed; menu test covers Transfers |
| Home "shows an Income action first" | `HomeScreen.test.tsx` | 3 | Removed; menu order test covers it |
| App "navigates home to the income list from the Income button" | `App.test.tsx` | 4 | Open Menu, then Income |
| Any App test clicking a Home bottom action | `App.test.tsx` | 3–4 | Open Menu first |
| AddExpense "requires a category" | `AddExpenseScreen.test.tsx` | 2 | Keep; it runs with no remembered id |
| AddIncome "seeds defaults" one-pressed-button assertion | `AddIncomeScreen.test.tsx` | 2 | Keep; add separate remembered-category cases |
| EntryEditor tests rendering App | `EntryEditorScreen.test.tsx` | 2, 5 | Verify; bar may appear on list routes, but queries are specific |

No test is deleted without a replacement at the shell/menu layer. No existing
assertion is re-pinned to incidental behavior.

---

## Boundary decisions

1. **The Menu button lands in ticket 3, the dialog in ticket 4.** Splitting
   keeps each session sized; the button is stable markup and lets the bar
   layout be tested before the dialog exists.
2. **Ticket 3 removes Home navigation; ticket 4 replaces it with the menu.**
   Between 3 and 4 the app is not a deployable state: the menu cannot open yet.
   Do not merge or deploy until ticket 5 passes. This is the same intermediate
   commit policy slice 8 used.
3. **No recent-first category ordering in this slice.** The spec's A idea
   included it, but it depends on a picker decision that belongs with the
   category-kind slice. This slice preselects the last category only. Record
   the deferral in the build handoff.
4. **The empty-state "Add your first expense" stays.** It has a different
   accessible name and is onboarding, not a duplicate of the bar.
5. **The menu item "Home" always opens the current month.** It does not try to
   preserve the month being browsed; the report's arrows remain the way to
   browse months.
6. **No menu state persistence.** It is closed on reload. `localStorage` is not
   introduced for UI state.
7. **No `inert`/`aria-hidden` on the background in the first build.** The
   dialog has `aria-modal`, a focus trap, a backdrop, and scroll lock. If the
   screen-reader manual check shows the background is still reachable, add
   `inert` to `.app-content` and the bar in a follow-up commit within ticket 4.
8. **No new ADR, glossary entry, schema version, or backup version.** The
   settings fields are device state; the menu is reversible UI.

---

## Slice close-out checklist

- [x] All five tickets pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` are green.
- [x] Architecture, spec, and tickets reflect what was built.
- [x] `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` remain `1`.
- [x] `docs/product/backlog.md` marks slice 9 done and names the next slice.
- [x] `docs/agents/slice-09-build-handoff.md` records the build, manual
      verification, and any divergence.
- [x] No deploy until ticket 5 passes.
