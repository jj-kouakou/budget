# Handoff — Slice 09 planning and build

## Gate

Planning session for slice 9 (scope, architecture, program design, ticket
breakdown) plus the build handoff. No code was changed; this session wrote
docs only. The build is the next session.

## Branch and state

| Ref | Commit | Meaning |
|---|---|---|
| `master` | `948560a` | clean, equals `origin/master`; live bundle matches local `dist/` |
| working tree | docs only | new slice 9 docs plus corrections to living docs |

The ledger is complete through slice 6 (balances), and slices 6–8 are merged,
pushed, and deployed. The backlog was stale about that; it is corrected in this
session.

## What was written

- `docs/product/slices/slice-09-scope.md` — user-facing scope.
- `docs/architecture/slices/slice-09-architecture.md` — shell, menu, settings
  fields, visibility, history, styling, risks.
- `docs/program-design/slices/slice-09-spec.md` — data contract, helper
  signatures, menu state machine, exact copy, test map, manual checklist.
- `docs/program-design/slices/slice-09-tickets.md` — five buildable tickets.
- `docs/product/backlog.md` — slice 9 added; stale release statuses corrected.
- `docs/standards.md` — corrected the false "no package.json/tsconfig" claim.
- `docs/feature-ideas.md` — marked A+B chosen; recorded the two-field
  remembered-category design and the deferred picker ordering.

No `CONTEXT.md` change: "bar" and "menu" are UI descriptions, not ledger
terms. No ADR: every decision is reversible at slice cost.

## What to build

Slice 9 is **A + B** from `docs/feature-ideas.md`:

- **A. Quick-add path.** Persistent Add expense action, amount autofocus, last
  category remembered separately for expense and income, and a one-line
  summary of the current choice.
- **B. Collapsible menu / app shell.** One grouped menu on every non-form
  screen; bottom sheet on phone, popover at `≥48rem`; no laptop layout.

Home loses its five bottom navigation buttons and its duplicate Add expense
buttons. The empty-state invitation and the storage warning stay.

## Build order

| Ticket | Work | Blocked by |
|---|---|---|
| 1 | Settings fields; `addExpense`/`addIncome` write the matching remembered category; tests | none |
| 2 | Entry editor defaults, autofocus, summary line; tests | 1 |
| 3 | App shell, action bar, hide on forms, Home cleanup, bar styles/tests | none |
| 4 | Menu dialog, groups, focus, history, scroll lock, sheet/popover CSS/tests | 3 |
| 5 | Cross-track acceptance, manual pass, docs reconciliation | 1–4 |

Tickets 1–2 and 3–4 can proceed on separate branches or sequentially; ticket 5
joins them. Do not merge or deploy after ticket 3 alone: the Menu button exists
but the dialog does not, so the app is not deployable until ticket 5 passes.

## Decisions the build must not re-open

- **Two remembered fields, not one:** `lastExpenseCategoryId` and
  `lastIncomeCategoryId`. Expense and income currently share one category list;
  one field would let income overwrite the expense default.
- **Write on add only.** `updateExpense` and `updateIncome` leave the fields
  unchanged. This matches how `lastAccountId` already behaves.
- **Device state only.** The fields are not in `BackupSettings`, are not
  serialized, and are dropped by restore. No schema or backup version bump.
- **Remembered category is used only if it exists and is active.** Archived or
  missing ids are ignored; no fallback.
- **Autofocus only in add mode.** Edit mode does not force the keyboard.
- **Summary line in add mode only.** Plain text, no `aria-live`.
- **Bar visibility:** shown on `home`, `category`, `income`, `transfers`,
  `accounts`, `categories`, `backup`; hidden on `add`, `add-income`,
  `add-transfer`, `entry`.
- **Menu state:** closed by default, not persisted. Open pushes one history
  entry; normal close replaces it; back consumes it and closes the menu.
- **Menu contents and order:** Record (Add expense, Add income, Add transfer),
  Browse (Home, Income, Transfers, Accounts), Manage (Categories, Backup).
- **Home item opens the current month.** The report's arrows remain the way to
  browse months.
- **No new route, no new ledger read, no new dependency.**
- **No picker reordering.** Recent-first chips and an "All categories" sheet
  belong to the category-kind slice, not this one.
- **No laptop layout.** The phone column stays `32rem`; desktop gets a
  popover, not a sidebar.

## Tests that will change

Read `docs/program-design/slices/slice-09-tickets.md` § "Existing tests that
must change". The short version:

- `HomeScreen.test.tsx` loses the bottom-navigation and inline Add expense
  assertions; they move to the menu/bar tests in `App.test.tsx`.
- `App.test.tsx` gains the bar visibility matrix, menu open/close paths, focus
  trap, and navigation table; the old "Income button" test opens Menu first.
- `AddExpenseScreen.test.tsx` and `AddIncomeScreen.test.tsx` gain remembered
  category, autofocus, and summary cases; their no-default cases stay valid.
- `AddTransferScreen.test.tsx` gains autofocus and transfer summary cases.
- `EntryEditorScreen.test.tsx` gains "no autofocus, no summary, no settings
  write on edit".
- `ledger.test.ts` gains the settings/backup cases.
- No test is deleted without a replacement at the shell/menu layer.

Reset `window.history.replaceState(null, '')` in `beforeEach` in menu tests, in
addition to the hash reset, so a leaked menu state cannot affect the next test.

## Risks and what to watch

- **Menu history.** The back-button behavior is the easiest thing to get
  subtly wrong. Test: open → back closes and stays; open → item navigates and
  leaves one destination entry; open → Escape/backdrop/Close leaves no menu
  entry. If `history.state` is not ours, never `replaceState`.
- **Focus trap.** Focus the Close button on open; return to the trigger on
  every close path. Tab and Shift+Tab wrap. Escape closes.
- **Body scroll lock.** Save and restore the previous inline `overflow`; also
  restore on unmount.
- **Sticky bar covering content.** Add bottom padding only when the bar is
  shown; no padding on form routes. Check the last list row and the Save
  button.
- **Default category misfiling.** The summary line is the guard. Do not default
  to a category that is archived or missing. Do not default the income picker
  from an expense.
- **iOS autofocus.** It may require a user gesture; the form still works. Do
  not add a focus workaround that steals focus on edit.
- **Route change while open.** Close through an effect; do not leave a stale
  `{ appMenu: true }` state behind.
- **Dark mode and 320px.** The bar, sheet, and popover need dark colors and
  must not scroll horizontally.
- **No data migration.** There is none. If a build step proposes a Dexie
  version bump or a backup version bump, stop: it is out of scope.

## Documentation drift corrected this session

- The live app and `master` are current: slices 6–8 are merged and deployed.
  The backlog statuses for slices 6 and 7 and the stale release note are
  corrected.
- `docs/standards.md` claimed there was no `package.json` or `tsconfig.json`;
  both exist. The intro now says what is actually configured (strict,
  `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, ES2024 lib, `noEmit`)
  and that there is still no ESLint config.
- `docs/feature-ideas.md` now records that A+B was chosen, the two-field
  remembered-category design, and the deferred picker ordering.

Historical slice docs that say "not merged" were accurate at their gate and
are left as records; the backlog is the living status.

## Verification required from the build

- `npm test` — full suite.
- `npm run typecheck` — clean.
- `npm run build` — clean, PWA precache unchanged in shape.
- Browser smoke on `vite preview`:
  - 390×844: bar at the bottom, add expense with the keyboard open, remembered
    category, summary line, menu sheet, all close paths, back button.
  - 1440×900: top bar in the 32rem column, menu popover, no sidebar.
  - 320px: no horizontal scroll; sheet scrolls; 44px targets.
  - Keyboard: Tab/Shift+Tab trap, Escape, focus return.
  - Screen reader: dialog name, three groups, nine items, focus return.
  - Reduced motion: no transition.
  - Offline: repeat add and menu.
  - Backup: export after quick-add entries, restore, entries/totals unchanged,
    remembered categories gone.
  - Archive the remembered category, then open Add expense: no chip selected.
- Record any divergence in the build handoff, not in the plan docs.

## Next

1. Build ticket 1, then 2.
2. Build ticket 3, then 4.
3. Run ticket 5's acceptance and manual checklist.
4. Write `docs/agents/slice-09-build-review-handoff.md`, then run review in a
   fresh session on a different model, per `docs/workflow.md` steps 7–8.
5. Do not merge or deploy until ticket 5 and review pass.
