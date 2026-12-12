# Handoff — Slice 09 Build and Review

## Gate

Combined build + review (workflow steps 7–8) for slice 9, Faster entry and a
menu. Close-out (step 9) is a separate pass.

## Branch and commits

Branch `slice-09`, cut from `master` at the slice gate commit `d1878fc`.

| Ref | Subject |
|---|---|
| `d1878fc` | docs: slice 09 gate docs (scope, architecture, spec, tickets) |
| `135b5f6` | ticket 1: remember the last category per kind |
| `2d6046d` | ticket 2: quick-add defaults, autofocus, and summary |
| `6b9ae5f` | ticket 3: app shell and persistent action bar |
| `1e9ae20` | test: raise async query ceiling for parallel live-query tests |
| `239f07e` | ticket 4: collapsible menu |
| `3f43c3f` | ticket 5: slice acceptance tests, docs reconciliation, this handoff |

## Tests

| Point | Files | Tests |
|---|---|---|
| Baseline on `master` (pre-build) | 22 | 741 |
| After ticket 1 | 22 | 749 |
| After ticket 2 | 22 | 763 |
| After ticket 3 | 22 | 768 |
| After ticket 4 | 22 | 787 |
| After ticket 5 | 22 | 796 |

Commands: `npm test` (green at every committed point), `npm run typecheck`
(clean), `npm run build` (clean; PWA precache 12 entries).

`SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` remain `1`. No Dexie version,
table, index, route, or backup field changed. The two remembered-category
fields are device state and are absent from `readBackupData` and
`createBackupFile`; restore drops them.

## Build order

1 → 2 → 3 → 4 → 5, matching the tickets' dependency frontier. Tickets 1–2 and
3–4 are independent tracks; ticket 5 joins them. No ticket was skipped.

## Divergences and decisions

- **Test infrastructure:** `src/test/setup.ts` now sets Testing Library's
  `asyncUtilTimeout` to 3000ms. Under the parallel full suite, fake-indexeddb
  live queries intermittently exceeded the 1s default in two pre-existing
  tests (`CategoryEntriesScreen` and `EntryEditorScreen`); assertions are
  unchanged. Committed separately as `1e9ae20`.
- **No `inert` on the background.** Boundary decision 7 left this conditional
  on a screen-reader manual check. The WebKit accessibility tree still lists
  `main` while the modal dialog is open; no real screen reader was available,
  so the follow-up was not added.
- **No recent-first category ordering.** Deferred to the category-kind slice,
  as decided.
- **Home tests moved, not weakened.** The five bottom-navigation assertions
  and the inline Add expense assertions were removed from
  `HomeScreen.test.tsx`; their replacements are the menu navigation table and
  bar tests in `App.test.tsx`.
- **One extra assertion in `App.test.tsx` beforeEach:**
  `window.history.replaceState(null, '')` alongside the hash reset, as the
  tickets require, so a menu state cannot leak between tests.

## Manual verification (Spec §10)

Browser: `npm run dev` (Vite, WebKit headless) and `npm run preview` for the
service-worker pass. Steps and observed results:

1. **390×844.** Bar fixed at the bottom (`position: fixed`, top 783 of 844),
   content bottom padding 76px, last category row clear of the bar. Add
   expense focuses `expense-amount`; remembered Groceries is pressed; summary
   reads `Groceries · Checking · Checking · Today`. Saving 12.34 updates the
   report and the next add preselects Groceries.
2. **Menu.** Dialog `role="dialog"`, `aria-modal="true"`, accessible name
   Menu, focus on Close. Groups Record/Browse/Manage and the nine items render
   in order. Categories navigates to `#/categories` and closes the menu.
3. **Close paths.** Backdrop click (top area, outside the sheet), Escape, and
   Close all close and return focus to Menu. Phone back closes the menu, keeps
   `#/income`, and returns focus. External hash change closes it.
4. **Keyboard.** Tab from the last item wraps to Close; Shift+Tab from Close
   wraps to Backup. Escape closes.
5. **1440×900.** Bar is `position: relative` at the top of the 32rem column;
   menu is an absolute 18rem popover under the Menu button, right-aligned to
   the column, not a second layout.
6. **320px.** `scrollWidth === innerWidth === 320`; sheet is full width;
   every menu row is 44px high.
7. **Archive the remembered category.** Archived Groceries in Categories,
   then opened Add expense: no category pressed, summary
   `Choose a category · Checking · Checking · Today`, Save asks for one.
8. **Income isolation.** Add income from `#/add/income` starts with no
   category; saving income leaves the expense default Groceries pressed.
9. **Offline.** With the preview service worker active, stopped the preview
   server, reloaded: the app shell loaded from cache, a new account and a
   9.99 expense were recorded, and the menu navigated to Backup. All local.
10. **Accessibility tree.** Dialog "Menu" with Close active; regions Record,
    Browse, Manage; nine buttons. Background `main` is still present in the
    tree (aria-modal only); no real screen reader was run.
11. **Reduced motion.** Runtime emulation is unavailable in the headless
    WebKit harness. CSSOM confirms the transition is gated on
    `(prefers-reduced-motion: no-preference)`.

## Review

Fresh reviewers ran on `deepseek-ai/DeepSeek-V4-Pro` (the build model was
`deepseek-ai/DeepSeek-V4.1-Flash-1017`), with only `git diff master...HEAD`,
`docs/standards.md`, the slice spec, the slice architecture, the tickets, and
the slice 8 close-out. Neither received the build transcript.

- **Axis A — standards:** approved, zero findings. Every applicable section
  of `docs/standards.md`, including all `pj-*` rules, the Fowler smells, the
  test/domain/design prose conventions, and the OMP `ts-*` corpus was checked.
- **Axis B — spec and acceptance:** approved, zero findings. Every ticket
  acceptance criterion, every cited spec section, the §9 test-coverage map,
  the copy strings, the schema/backup invariants, the write boundaries, the
  bar visibility matrix, and the menu close/focus/history behavior were
  checked against the diff.

No review-fixes commit was needed for a code defect. This handoff update is
the review record.

### Spec inconsistency escalated, not guessed

The architecture's route table lists `accounts` as a bar route, and Spec §8
says “No accounts → bar Add expense opens the add screen's AccountsNeeded
gate.” The existing first-run gate returns before the route switch and
redirects every non-`accounts`/`backup` route to `accounts` when there are
zero accounts, so `AccountsNeeded` is unreachable in that state. The build
keeps the gate outside `AppShell`, preserving ticket 3's “first-run gate and
restore flow are unchanged” criterion; the bar appears on the normal accounts
screen once an account exists. Making the bar work on the gate would require
changing the first-run redirect, which no ticket authorizes. Close-out should
either correct the architecture/spec wording or authorize that behavior
change.

**Resolved at close-out:** `docs/agents/slice-09-closeout-handoff.md` corrected
the architecture and spec wording to match the built first-run behavior. No
code change; the first-run gate stays outside `AppShell`.

## Not verified

- A real screen reader (VoiceOver/TalkBack/NVDA); only the accessibility tree.
- Runtime reduced-motion emulation; only the CSS rule was confirmed.
- A physical phone install; the viewport checks used headless WebKit.
- The real save-file picker; the backup round-trip was exercised through the
  ledger seam and existing Backup screen tests.
- The first-run accounts gate with the bar; see the escalated spec
  inconsistency above.
