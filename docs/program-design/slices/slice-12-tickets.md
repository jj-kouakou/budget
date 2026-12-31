# Slice 12 Tickets — Visible phone navigation and remembered place

- **Gate:** Ticket Breakdown (workflow step 6).
- **Status:** tickets defined 2026-12-30; built, reviewed, and closed out
  2026-12-30; deployed 2026-12-30.
- **Spec:** `docs/program-design/slices/slice-12-spec.md`.
- **Scope:** `docs/product/slices/slice-12-scope.md`.
- **Architecture:** `docs/architecture/slices/slice-12-architecture.md`.

Build order is dependency order, not spec order. Ticket 1 establishes the
navigation module, history state, route metadata, scroll/Home-month memory,
test setup, and import migration while keeping slice 9's UI working. Ticket 2
replaces the old action bar and modal Menu with the new bottom bar, top row,
and an inert More trigger; ticket 3 wires the More dialog. Ticket 4 removes the
old screen Back buttons and moves entry forms to `goBack`/`returnFromForm`.
Ticket 5 proves remembered place, scroll restoration, deep-link fallbacks, and
zero-account/restore integration. Ticket 6 proves the whole slice and records
manual evidence.

| # | Ticket | Blocked by | Track |
|---|---|---|---|
| 1 | Navigation module and router foundation | none | navigation foundation |
| 2 | Bottom bar, top row, and shell replacement | 1 | shell UI |
| 3 | More dialog | 2 | shell UI |
| 4 | Screen navigation cleanup and form returns | 1, 2 | screen integration |
| 5 | Remembered place and deep-link behavior | 3, 4 | integration |
| 6 | Slice acceptance, manual verification, and docs | 1–5 | close-out |

Critical path: **1 → 2 → 3 → 5 → 6** and **1 → 2 → 4 → 5 → 6**. Tickets **3**
and **4** can run in parallel after ticket 2. Ticket 4 tests screen-level
Back/cancel changes and form flows from main tabs; Categories/Backup navigation
through More is proven in ticket 5 once ticket 3 exists.

No ticket changes a route, `SCHEMA_VERSION`, `BACKUP_SCHEMA_VERSION`, a Dexie
table/index, ledger data, backup data, or screen content/copy beyond the
navigation affordances in the spec. Ticket 2 deletes `AppMenu.tsx` and the old
`.app-bar*`/`.app-menu*` styles; ticket 4 removes the old bottom Back buttons
and renames the edit-mode bottom Back to Cancel.

---

## 1. Navigation module and router foundation

**Goal:** One navigation module owns `navigate`, history depth/origin, Back,
form returns, Home month memory, scroll memory, route metadata, More history
helpers, and test reset. `useHashRoute` listens to `hashchange`, `popstate`,
and `app:navigate`. Existing screens and the slice 9 shell keep working after
only their `navigate` import path changes.

**Blocked by:** none — can start immediately.

**Spec:** §4.2–4.4, §4.5 (history helper), §4.7–4.8, §5.1–5.5, §8.1–8.3,
§8.7, §11 navigation/history/test-setup rows.

**Files:** `src/app/router.ts`, `src/app/navigation.ts` (new),
`src/app/router.test.ts`, `src/app/navigation.test.ts` (new),
`src/test/setup.ts`; import-only updates in `src/app/App.tsx`,
`src/app/AppShell.tsx`, and every screen currently importing `navigate` from
`../router` (`AccountsScreen`, `AddExpenseScreen`, `AddIncomeScreen`,
`AddTransferScreen`, `BackupScreen`, `CategoriesScreen`,
`CategoryEntriesScreen`, `EntryEditorScreen`, `HomeScreen`, `IncomeScreen`,
`TransfersScreen`).

**Build**

- `app/router.ts`:
  - keep `Route`, `parseHash`, `routeToHash` unchanged;
  - export `NAVIGATE_EVENT = 'app:navigate' as const`;
  - remove `navigate` from this module;
  - `useHashRoute` listens to `hashchange`, `popstate`, and `app:navigate`,
    parses the current hash, and ignores same-hash events using a
    `lastHashRef`.
- `app/navigation.ts`:
  - add `AppNavState`, `AppHistoryState`, `MainSection`, `NavTarget`;
  - implement the exact §5.3 surface: `navigate`, `goBack`,
    `returnFromForm`, `rememberHomeMonth`, `homeMonthForTab`, `homeTabRoute`,
    `mainSectionFor`, `isFormRoute`, `backFallbackFor`, `pushMoreMenuEntry`,
    `useScrollRestoration`, `resetNavigationMemory`;
  - `readHistoryState` drops malformed state and treats missing/invalid depth
    as `0`;
  - `navigate` compares the target hash to the raw current hash, stores the
    canonical current hash as `from`, uses `history.pushState` /
    `history.replaceState`, dispatches `NAVIGATE_EVENT`, and never calls
    `window.location.replace`;
  - push stores `{ appNav: { depth: depth + 1, from: canonical current hash } }`;
    replace preserves depth/from and drops `moreMenu`;
  - `goBack` and `returnFromForm` follow §5.3 exactly;
  - `pushMoreMenuEntry` preserves base `appNav` and returns a restore closure
    that no-ops when the current state is no longer the More entry;
  - `useScrollRestoration` follows §5.3 (layout effect, saved/0 restore,
    rAF-persisted latest scroll, cleanup flush);
  - `resetNavigationMemory` clears `lastHomeMonth` and the scroll map.
- `src/test/setup.ts`:
  - import `resetNavigationMemory` from `../app/navigation`;
  - stub `window.scrollTo = () => {}`;
  - add `afterEach(() => { resetNavigationMemory(); });`.
- Import migration only: change `navigate` imports from `../router` to
  `../navigation` in `App`, `AppShell`, and the screens listed above. Do not
  change screen behavior, the slice 9 action bar, or `AppMenu.tsx` yet.
- Temporary coexistence with slice 9's `AppMenu` is acceptable for this
  ticket; ticket 2 deletes it. Existing old-menu tests may still assert
  `history.state` `{ appMenu: true }` and `null`.

**Tests** — Spec §8.2, §8.3, §8.7:

1. `router.test.ts` keeps all `parseHash`/`routeToHash` cases; `useHashRoute`
   updates on `hashchange`, `popstate`, and `app:navigate`; same-hash events
   do not change the route.
2. `navigate` push sets hash and depth/from; second push increments depth and
   records previous canonical hash.
3. `navigate` replace keeps depth/from and drops `moreMenu`.
4. Same canonical hash is a no-op (no history entry, no `app:navigate`).
5. Hash change dispatches one `app:navigate`; `location.replace` is not used.
6. `goBack`: depth > 0 calls `history.back()`; depth 0 replaces fallback;
   malformed/missing state is depth 0.
7. `returnFromForm`: target = `from` backs; target differs replaces; depth 0
   replaces.
8. Home month memory: unset returns current month; remembered value wins;
   `homeTabRoute` for home/category/every other route; reset clears it.
9. Route metadata: exact `mainSectionFor`, `isFormRoute`, `backFallbackFor`
   tables for all 11 routes.
10. `pushMoreMenuEntry`: pushes once preserving `appNav`; closure restores base
    state; closure no-ops when `moreMenu` is no longer current.
11. Scroll memory: first visit scrolls to 0; scroll persists via rAF; cleanup
    flushes latest; returning restores saved offset; reset clears.
12. Test setup resets memory after each test; all existing suites stay green.

**Acceptance**

- [x] `app/navigation.ts` matches §5.3 and is the only module reading/writing
      history state for app navigation, calling `history.back()`, and managing
      scroll/Home month memory.
- [x] `app/router.ts` keeps the `Route` union and URL mapping unchanged;
      `navigate` is gone from it; `NAVIGATE_EVENT` is exported.
- [x] Existing screens/shell compile after the import migration and their
      behavior is unchanged.
- [x] `npm test` and `npm run typecheck` pass.

---

## 2. Bottom bar, top row, and shell replacement

**Goal:** Replace slice 9's action bar and modal Menu with the five-item bottom
bar and shared top row (Back + a stable, inert More trigger). Active sections
and visibility match the spec. The old Menu, `AppMenu.tsx`, and old bar/menu
styles are gone. More dialog behavior lands in ticket 3.

**Blocked by:** 1.

**Spec:** §4.2, §4.6–4.7, §6.1 (shell structure without the More dialog),
§6.2–6.3, §6.7 (nav/topbar styles), §8.4 cases 1–9, §11 bar/top-row rows.

**Files:** `src/app/AppShell.tsx`, `src/app/AppNavBar.tsx` (new),
`src/app/AppMenu.tsx` (delete), `src/styles.css`, `src/app/App.test.tsx`.

**Build**

- Create `AppNavBar` exactly as §6.2: `<nav aria-label="Main">`, five buttons
  in order Home, Income, Add expense, Transfers, Accounts; `aria-current="page"`
  on the active main tab; Add expense uses `.button-primary app-nav-add` and
  never `aria-current`.
- Rewrite `AppShell` to the §6.1 structure minus `MoreMenu`:
  - `showNav = !isFormRoute(route)`; `activeSection = mainSectionFor(route)`;
    `backFallback = backFallbackFor(route)`;
  - call `useScrollRestoration(routeToHash(route))` and remember Home month
    when `route.name === 'home'`;
  - `selectNav` exact rules from §6.1 (Home uses `homeTabRoute`; active tab
    no-op; Add expense navigates `{ name: 'add' }`);
  - render `<header className="app-topbar">` with `.app-topbar-back` (Back
    button calling `goBack(backFallback)`) and `.app-topbar-more` (More button
    with `aria-haspopup="dialog"`, `aria-expanded="false"`,
    `aria-controls="more-menu"`, `aria-current="page"` on Categories/Backup);
  - More button is present and focusable but does nothing in this ticket; no
    dialog, no More history, no focus trap yet;
  - no old `AppMenu`/`appMenu` state, no `showsActionBar`, no old `app-bar`
    markup.
- Delete `src/app/AppMenu.tsx`.
- `styles.css`:
  - remove `.app-shell--with-bar`, `.app-bar`, `.app-bar-inner`,
    `.app-bar-add`, `.app-bar-menu`, `.app-menu-backdrop`, `.app-menu`,
    `.app-menu-header`, `.app-menu section h3`, `.app-menu ul`,
    `.app-menu li button`;
  - add `.app-shell--with-nav`, `.app-nav`, `.app-nav-inner`, `.app-nav-add`,
    `.app-topbar`, `.app-topbar-back`, `.app-topbar-more`, `.app-back`,
    `.app-more`, active `aria-current` style, dark-mode and `48rem` rules from
    §6.7.
- Keep the old bottom Back buttons in screens until ticket 4; the shell top
  Back is now functional on parented/form routes. On `#/add` and `#/backup`
  the top Back is the only Back; category/categories/entry have the old bottom
  Back until ticket 4.
- Keep the More button inert; More dialog CSS and behavior belong to ticket 3.

**Tests** — Spec §8.4 cases 1–9:

1. Home shows five bar buttons in exact order; More present; no Back.
2. Home and category detail mark Home `aria-current="page"`; Income, Transfers,
   Accounts mark their own tab.
3. Categories and Backup mark no main tab current and mark More
   `aria-current="page"`.
4. Bar and More are hidden on `#/add`, `#/add/income`, `#/add/transfer`, and
   `#/entry/<id>`; top Back is present on all four.
5. Bar and More are present on category, income, transfers, accounts,
   categories, and backup.
6. Add expense navigates to `#/add` from every bar-visible route.
7. Tapping Income/Transfers/Accounts from Home navigates in one tap and updates
   the active tab.
8. Tapping the active tab adds no history and does not navigate.
9. The old Menu button and `app-menu` dialog are absent.
10. Top Back on `#/add` replaces with Home fallback (unique Back there) and on
    `#/backup` replaces with Home fallback.
11. Zero-account gate/restore tests stay green; bar is present on Accounts.
12. Existing screen tests stay green; no screen behavior changed yet.

**Acceptance**

- [x] Bottom bar order, visibility, and `aria-current` match §6.2; Add expense
      never has `aria-current`.
- [x] Top row Back works through `goBack(backFallbackFor(route))`; More is a
      stable labeled dialog trigger but does not open yet.
- [x] Old action bar, modal Menu, `AppMenu.tsx`, and `.app-bar*`/`.app-menu*`
      styles are gone.
- [x] Bar width/targets fit at 320px; wide `48rem` turns the bar into a static
      top row.
- [x] `npm test` and `npm run typecheck` pass.

---

## 3. More dialog

**Goal:** More opens a two-item dialog (Categories, Backup) with the slice 9
dialog mechanics: focus on Close, Tab wrap, Escape/backdrop/Close/phone Back
close, focus returns to More, opening preserves `appNav`, and every close path
leaves no transient `moreMenu` state behind.

**Blocked by:** 2.

**Spec:** §4.5, §6.1 (More state/effects), §6.3–6.4, §6.6, §6.7 More-menu
styles, §8.4 cases 10–19, §11 More rows.

**Files:** `src/app/MoreMenu.tsx` (new), `src/app/AppShell.tsx`,
`src/styles.css`, `src/app/App.test.tsx`.

**Build**

- Create `MoreMenu` exactly as §6.4: `id="more-menu"`, `role="dialog"`,
  `aria-modal="true"`, `aria-labelledby="more-menu-title"`, heading `More`,
  Close first, then Categories and Backup.
- `AppShell`:
  - add `moreOpen`, `moreTriggerRef`, `closeRef`, `dialogRef`,
    `restoreMoreRef`;
  - `openMore`: guard open; `restoreMoreRef.current = pushMoreMenuEntry()`;
    set open;
  - `closeMore({ fromPopState? })`: call restore closure unless fromPopState;
    clear ref; set closed; focus More;
  - `selectMore`: close, then `navigate(target)`;
  - effects: body scroll lock + focus Close while open; `popstate` listener
    closes with `{ fromPopState: true }`; `route.name` effect closes as a
    safety net;
  - `handleDialogKeyDown`: Escape closes; Tab/Shift+Tab wrap among enabled
    dialog buttons; backdrop click closes; backdrop not focusable;
  - wire More button's `onClick` (open, or close if open) and
    `aria-expanded={moreOpen}`.
- Add `.more-menu-backdrop`, `.more-menu`, `.more-menu-header`, and list/button
  styles from §6.7 (bottom sheet on phone, popover at `≥48rem`, dark mode,
  reduced-motion gate).
- No new route, no ledger read.

**Tests** — Spec §8.4 cases 10–19:

1. More opens a dialog with heading More and buttons Close, Categories, Backup
   in order; `aria-expanded="true"`; focus on Close.
2. Selecting Categories or Backup navigates once, closes the dialog, and
   shows More active/current on the destination.
3. Backdrop click closes and returns focus to More.
4. Escape closes and returns focus to More.
5. Close closes and returns focus to More.
6. Phone Back (`history.back()`) closes and keeps the current hash/screen.
7. Opening pushes one history entry with `moreMenu: true` preserving `appNav`;
   normal close restores the base state with no `moreMenu`.
8. Trigger click while open closes without pushing a second entry.
9. Tab/Shift+Tab wraps between Close, Categories, and Backup.
10. External hash change closes the dialog and renders the new route without
    overwriting its state.
11. More button is absent on all four form routes; no dialog can open there.

**Acceptance**

- [x] More dialog markup, copy, focus order, and close paths match §6.4.
- [x] Categories and Backup open from More; More is active/current on them.
- [x] `appNav` survives open/close/selection; phone Back closes without leaving
      the app.
- [x] More dialog looks/behaves as a bottom sheet on phone and a popover at
      `≥48rem`; no transition under reduced motion.
- [x] `npm test` and `npm run typecheck` pass.

---

## 4. Screen navigation cleanup and form returns

**Goal:** Remove the old bottom Back buttons from Income, Transfers,
Categories, and Category detail; move Add/Correct screens to
`goBack`/`returnFromForm`; edit-mode bottom Back becomes Cancel. Cancelling a
form returns to its origin; saving/removing returns to the entry’s list or its
parent when empty.

**Blocked by:** 1, 2. Can run alongside ticket 3 after ticket 2.

**Spec:** §4.4, §6.5–6.6, §7 form rows, §8.4 cases 26–28 and 33, §8.5–8.6,
§11 screen/test rows.

**Files:** `src/app/screens/IncomeScreen.tsx`,
`TransfersScreen.tsx`, `CategoriesScreen.tsx`, `CategoryEntriesScreen.tsx`,
`AddExpenseScreen.tsx`, `AddIncomeScreen.tsx`, `AddTransferScreen.tsx`,
`EntryEditorScreen.tsx`, `src/app/entryEditor.tsx`, screen test files
(`IncomeScreen.test.tsx`, `TransfersScreen.test.tsx`,
`CategoriesScreen.test.tsx`, `CategoryEntriesScreen.test.tsx`,
`EntryEditorScreen.test.tsx`, `AddExpenseScreen.test.tsx`,
`AddIncomeScreen.test.tsx`, `AddTransferScreen.test.tsx`), `src/app/App.test.tsx`
(form-flow cases only).

**Build**

- Remove bottom Back blocks from `IncomeScreen`, `TransfersScreen`,
  `CategoriesScreen`, and `CategoryEntriesScreen`; remove now-unused calendar
  imports in Income/Transfers/Categories; keep existing `navigate` imports from
  `../navigation`.
- Update form callbacks exactly as §6.5:
  - `AddExpenseScreen`: `onSaved` → `returnFromForm({ home, month:
    monthOf(entry.date) })`; `onCancel`/`onNotFoundBack` → `goBack({ home,
    month: homeMonthForTab() })`; remove unused `todayLocalDate` import.
  - `AddIncomeScreen`: `onSaved` → `returnFromForm({ income })`; cancel/not
    found → `goBack({ income })`.
  - `AddTransferScreen`: `onSaved` → `returnFromForm({ transfers })`;
    cancel/not found → `goBack({ transfers })`.
  - `EntryEditorScreen`: exact expense/income/transfer mappings in §6.5;
    `goHome` becomes `goBack({ home, month: homeMonthForTab() })`; expense
    save/remove target category detail or Home when empty; cancel uses
    kind-specific fallback.
- `entryEditor.tsx`: edit-mode bottom action label `Back` → `Cancel`; same
  `onCancel(entry)` behavior. Add mode already has Cancel.
- Do not change `EntryEditor` NotFound/EntryGone labels or screen content.
- Update screen tests per §8.5/§8.6:
  - remove old Back existence/navigation assertions from Income, Transfers,
    Categories, CategoryEntries;
  - EntryEditorScreen editing tests use Cancel; post-save Back uses top shell
    Back;
  - Add screens direct-render save/cancel hash assertions stay green through
    `returnFromForm`/`goBack` fallbacks; add a direct cancel case if missing.
- App tests for form flows from main tabs (ticket 4 scope):
  - Add expense from Income → Cancel returns Income.
  - Add expense from Income → Save goes Home at entry month; top Back returns
    Income.
  - Add expense from Home November backdated October → Save goes Home October;
    top Back returns Home November.
  - Entry edit shows top Back and bottom Cancel; Cancel leaves the entry
    unchanged and returns origin.

**Tests** — Spec §8.4 cases 26–28, 33; §8.5–8.6:

1. Screen tests updated as above; no old bottom Back assertion remains.
2. AddExpense/AddIncome/AddTransfer direct-render save/cancel hashes match
   existing expectations (fallback path when depth 0).
3. Add expense from Income Cancel/Save/Back flow.
4. Add expense from Home November backdated October flow.
5. Entry edit has one Back (top shell) and one Cancel (bottom); Cancel leaves
   the entry unchanged.
6. Correction save unchanged returns category detail without duplicate history;
   correction date/category change targets the new category detail; removal
   targets category detail or Home when empty (screen/App assertions).
7. Existing validation, double-submit, removal-confirmation, and not-found
   tests stay green.

**Acceptance**

- [x] No old bottom Back buttons remain in Income, Transfers, Categories, or
      Category detail.
- [x] Add/correct callbacks match §6.5; edit bottom label is Cancel.
- [x] Cancel returns origin when history exists, fallback otherwise; save and
      remove use `returnFromForm` target rules.
- [x] Entry edit has exactly one top Back and one bottom Cancel.
- [x] Screen tests and form-flow App tests pass; no unrelated copy changes.
- [x] `npm test` and `npm run typecheck` pass.

---

## 5. Remembered place and deep-link behavior

**Goal:** Prove and complete the remembered-place behavior across tabs,
Back, scroll, deep links, zero-account gate, and backup/restore: Home keeps its
month across sections, Back returns the exact origin screen/month/place,
direct detail links fall back sensibly, and saved forms return to the right
list.

**Blocked by:** 3, 4.

**Spec:** §4.3, §4.6–4.8, §7 edge cases, §8.4 cases 20–25 and 29–32, 34–36,
§10 invariants, §11 remembered-place rows.

**Files:** `src/app/App.test.tsx`; production files in `app/navigation.ts`,
`AppShell.tsx`, or screens only if a test exposes a defect. No new feature
surface.

**Build**

- Add App-level tests for:
  - Home November → Income → browser Back → Home November.
  - Home November → Income → Home tab → Home November.
  - Home November → category November → entry → save unchanged → category
    November; top Back → Home November.
  - Expense entry date changed to December → save → category December; top
    Back returns the origin category November.
  - Categories from Home November → top Back → Home November.
  - Backup from Income → top Back → Income.
  - Deep links: `#/category?m=2026-11&c=…` → Back Home November;
    `#/backup` → Back Home remembered/current; `#/add` → Back Home
    remembered/current; `#/add-income`/`#/add-transfer` → Back
    Income/Transfers; `#/entry/:id` top Back Home remembered/current.
  - Scroll restoration with mocked `scrollTo`/`scrollY`: leaving Home and
    returning calls `scrollTo` with saved offset; first visit uses 0; route
    change flushes latest scroll.
  - Zero-account gate: Accounts renders with bar; Home/Add expense redirect
    back to Accounts; Backup remains reachable via More/Restore.
  - Restore backup flow still lands Home/Accounts and leaves navigation
    working.
  - Quick-add test starts at canonical Home hash or accepts `#/` when the
    origin hash was non-canonical (spec §8.4 note).
- Fix only integration gaps exposed by these tests; do not add visual/copy
  changes or new routes.
- Keep ticket 3/4 behavior intact; no duplicate More dialog tests.

**Tests** — Spec §8.4 cases 20–25, 29–32, 34–36:

1. All remembered-place cases listed above pass.
2. Scroll restoration is asserted at the `App` seam with `window.scrollTo`
   spy and `scrollY` defineProperty.
3. Deep-link fallbacks work with depth 0; no history entry is pushed by a
   fallback.
4. Zero-account and restore flows stay green.
5. `router.test.ts`, `navigation.test.ts`, and App shell/More/form tests stay
   green.

**Acceptance**

- [x] Home month, scroll place, and Back origin work across tabs, categories,
      entries, Categories, and Backup.
- [x] Deep links never dead-end; fallbacks replace, not push.
- [x] Zero-account and restore flows are unchanged and covered.
- [x] No new routes, data changes, visual restyle, or copy cleanup.
- [x] `npm test` and `npm run typecheck` pass.

---

## 6. Slice acceptance, manual verification, and docs

**Goal:** Prove the slice end to end: five-item bar, active state, top
Back/More, More dialog, remembered place, form returns, deep links, zero-account
gate, backup/restore, 320px/phone/wide layouts, dark mode, reduced motion, and
offline. Record manual evidence and limits; reconcile docs with what was built.

**Blocked by:** 1–5.

**Spec:** §8–§10, §13–§14; `docs/product/slices/slice-12-scope.md`.

**Files:** cross-track test files as needed,
`docs/agents/slice-12-build-handoff.md` (new), `docs/product/backlog.md`, and
spec/architecture only if a divergence is found.

**Build**

- Add/check cross-track cases not fully covered by one ticket:
  1. From Home November, use bar to visit Income/Transfers/Accounts, open
     Categories/Backup from More, use top Back, return Home November, and scroll
     place preserved.
  2. Add expense from a non-Home tab, cancel returns origin; save goes Home at
     entry month; Back returns origin tab.
  3. Correct an expense unchanged and changed; remove last entry in a category;
     confirm list/parent targets.
  4. More dialog: open/close via all paths, focus return, phone Back, state
     preservation; Categories/Backup More active.
  5. Deep links to category/backup/add/add-income/add-transfer/entry; Back
     fallbacks.
  6. Zero-account gate and backup/restore flow unchanged.
  7. Ledger/backup invariants: `SCHEMA_VERSION` stays `1`,
     `BACKUP_SCHEMA_VERSION` stays `3`, no data change from navigation.
- Run Spec §9 manual verification at 390×844, 320px, and 1440×900:
  - check bar/labels/targets, active state, top Back/More, More dialog,
    remembered month/scroll, form cancel/save, deep-link fallbacks, zero-account
    gate, backup/restore, dark mode, reduced motion, offline;
  - check keyboard Tab/Shift+Tab/Escape and accessible names; a real screen
    reader check only if available, otherwise record the limit.
- Record manual evidence, limits, and any divergence in
  `docs/agents/slice-12-build-handoff.md`.
- Update `docs/product/backlog.md` only at close-out; leave slice 12 in
  progress until ticket 6 passes.
- Update spec/architecture only where the build actually diverged; do not
  rewrite for incidental choices.
- Delete no tests without replacement at the same seam; remove only the old
  Menu tests replaced by bar/More tests.

**Tests / checks**

1. `npm test`, `npm run typecheck`, `npm run build`.
2. All ticket tests and existing suites green.
3. Cross-track navigation/form/deep-link/zero-account/restore cases above.
4. Browser manual verification of bar, top row, More, forms, 320px and wide
   layouts, dark/reduced-motion/offline.

**Acceptance**

- [x] Tickets 1–5 pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` pass.
- [x] Bar/top row/More/remembered place/form returns/deep links are covered by
      tests and manual verification.
- [x] 320px has no horizontal scroll; `48rem` wide row/popover works; dark
      mode, reduced motion, and offline work.
- [x] `docs/agents/slice-12-build-handoff.md` records manual evidence and
      limits.
- [x] `SCHEMA_VERSION` is `1`; `BACKUP_SCHEMA_VERSION` is `3`; no ledger or
      backup change.
- [x] No deploy until ticket 6 passes.

---

## Existing tests that must change

| Existing test / assertion | File | Ticket | Becomes |
|---|---|---|---|
| `navigate` describe block | `src/app/router.test.ts` | 1 | Moved to `navigation.test.ts`; router hook gains `popstate`/`app:navigate`/same-hash cases |
| `navigate` imports from `./router` | `App.tsx`, `AppShell.tsx`, screens | 1 | Import `navigate` from `navigation`; behavior unchanged in this ticket |
| Old `App shell action bar` tests (Add expense + Menu) | `src/app/App.test.tsx` | 2 | Five-item bar, active states, visibility, Add expense, top row, old Menu absent |
| Old `App menu` tests (groups, nine items, menu history) | `src/app/App.test.tsx` | 2–3 | Old menu deleted in ticket 2; More dialog tests in ticket 3 |
| “removes the home bottom navigation but keeps one Add expense” | `src/app/App.test.tsx` | 2 | Expect five bar items and one Add expense |
| Slice 09 acceptance menu flows | `src/app/App.test.tsx` | 2–5 | Quick-add via bar; tab/Home month/Back/More flows |
| Quick-add save hash when origin was `#/` | `src/app/App.test.tsx` | 5 | Start at canonical Home hash or accept `#/` returned by history Back |
| Income Back existence/navigation tests | `src/app/screens/IncomeScreen.test.tsx` | 4 | Removed; shell/bar tests cover navigation |
| Transfers Back existence/navigation tests | `src/app/screens/TransfersScreen.test.tsx` | 4 | Removed; shell/bar tests cover navigation |
| Categories Back navigation test | `src/app/screens/CategoriesScreen.test.tsx` | 4 | Removed; top Back covered at App level |
| CategoryEntries Back click tests | `src/app/screens/CategoryEntriesScreen.test.tsx` | 4 | Adapted to top shell Back; one Back asserted |
| EntryEditor editing `Back` clicks | `src/app/screens/EntryEditorScreen.test.tsx` | 4 | Editing uses `Cancel`; post-save Back uses top shell Back |
| IncomeEditor editing `Back` click | `src/app/screens/IncomeEditor.test.tsx` | 4 | Editing uses `Cancel` |
| TransferEditor editing `Back` click | `src/app/screens/TransferEditor.test.tsx` | 4 | Editing uses `Cancel`; shared topbar Back helper |
| AddExpense direct-render Cancel | `src/app/screens/AddExpenseScreen.test.tsx` | 4 | Added Cancel fallback test |
| `window.scrollTo` unimplemented / memory leakage | `src/test/setup.ts` | 1 | Stub `scrollTo`; afterEach `resetNavigationMemory()` |
| Old `AppMenu.tsx` and `.app-bar*`/`.app-menu*` styles | source/styles | 2 | Deleted/replaced; no residual Menu code or tests |

No test is deleted without a replacement at the same seam. No existing
assertion is re-pinned to incidental behavior.

---

## Boundary decisions

1. **Navigation module lands first (ticket 1) with no visible UI change.** It
   moves `navigate`, adds history/back/form-return/month/scroll/route metadata,
   updates imports, and stubs test setup. Slice 9's shell keeps working for one
   ticket; its old menu is replaced in ticket 2. This keeps every ticket
   compiling and tests green without shims.
2. **Shell rewrite (ticket 2) and More dialog (ticket 3) are split for session
   size.** Ticket 2 lands the bottom bar, top row, Back wiring, hooks, and an
   inert More trigger; ticket 3 adds the dialog, history, and focus mechanics.
   This mirrors slice 09's bar-then-menu sequence.
3. **Old Menu is deleted in ticket 2, not hidden.** `AppMenu.tsx` and the old
   `.app-bar*`/`.app-menu*` styles are removed there; More dialog tests land in
   ticket 3. No residual `Menu` button or tests remain.
4. **Screen Back removal and form callbacks land in ticket 4 after the shell.**
   Ticket 2's top Back may coexist briefly with old bottom Back buttons on
   Categories/Category detail/entry forms; ticket 4 removes them and makes
   top Back/Cancel/return behavior testable without duplicate labels. Ticket 4
   can run alongside ticket 3 after ticket 2.
5. **Remembered place/deep links are proven in ticket 5 after More + screens.**
   The hooks and helpers are implemented in tickets 1–2 and used by ticket 4;
   ticket 5 owns the end-to-end App tests for month, scroll, Back origin, deep
   links, zero-account, and restore. It fixes only integration gaps.
6. **No data/backup/route/ledger change.** `SCHEMA_VERSION` stays `1`,
   `BACKUP_SCHEMA_VERSION` stays `3`; no route is added or renamed; history and
   session memory are never serialized. If a build finds a need to change
   stored data or backup parsing, stop and revisit the architecture.
7. **No visual restyle or copy cleanup.** Only navigation affordances and the
   edit-mode Back→Cancel label change. Duplicate account labels, Home target
   copy, Categories row buttons, Accounts mixed jobs, and repeated Backup
   wording stay out.
8. **No new dependency.** Everything uses React, the existing DOM history/scroll
   APIs, and current styles; no router library.

## Slice close-out checklist

- [x] All six tickets pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` are green.
- [x] Architecture, spec, and tickets reflect what was built.
- [x] `SCHEMA_VERSION` is `1`; `BACKUP_SCHEMA_VERSION` is `3`.
- [x] `docs/product/backlog.md` marks slice 12 done and records the next step.
- [x] `docs/agents/slice-12-build-handoff.md` records build/manual evidence
      and limits.
- [x] No deploy until ticket 6 passes.
