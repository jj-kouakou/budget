# Handoff — Slice 12 Program Design

## Gate

Slice Program Design (workflow step 5). Work continued on branch `slice-12`.
No application code changed.

## Inputs read

- `docs/architecture/slices/slice-12-architecture.md`
- `docs/product/slices/slice-12-scope.md`
- `docs/agents/slice-12-architecture-handoff.md`
- `docs/architecture/north-star.md`
- `docs/product/vision.md`
- `CONTEXT.md`
- `docs/program-design/slices/slice-11-spec.md` and `slice-09-spec.md` for spec
  format and shell conventions
- Current `src/app/router.ts`, `AppShell.tsx`, `AppMenu.tsx`, `App.tsx`,
  screens, styles, and tests

## Decisions recorded

- **Navigation module fixed.** New `app/navigation.ts` exports `navigate`,
  `goBack`, `returnFromForm`, `rememberHomeMonth`, `homeMonthForTab`,
  `homeTabRoute`, `mainSectionFor`, `isFormRoute`, `backFallbackFor`,
  `pushMoreMenuEntry`, `useScrollRestoration`, and `resetNavigationMemory`.
  It is the only module reading/writing `history.state` for app navigation,
  calling `history.back()`, and managing scroll/Home month memory.
- **Router fixed.** `Route`, `parseHash`, and `routeToHash` unchanged;
  `NAVIGATE_EVENT = 'app:navigate'` exported from `router`; `navigate` moved
  out; `useHashRoute` listens to `hashchange`, `popstate`, and `app:navigate`
  and skips same-hash events.
- **History state fixed.** `{ appNav: { depth, from } }` with malformed state
  treated as depth 0; push increments depth and records canonical `from`;
  replace keeps depth/from and drops `moreMenu`; same canonical hash is a
  no-op; `goBack` uses history Back at depth > 0 else replace fallback;
  `returnFromForm` uses history Back when target = `from` else replace.
- **More history fixed.** `pushMoreMenuEntry()` in `navigation` preserves
  `appNav`, adds `moreMenu: true`, and returns a restore closure; AppShell
  stores it in a ref; normal close restores base state; `popstate` close skips
  restore; external hash change does not overwrite the new state.
- **Home month/scroll fixed.** Module-level `lastHomeMonth` and
  `Map<string, number>` keyed by canonical hash; `useScrollRestoration` uses
  `useLayoutEffect`, synchronous latest-scroll tracking, rAF persistence, and
  cleanup flush; `resetNavigationMemory()` clears both.
- **Bar/top row/More markup fixed.** `AppNavBar` with
  `<nav aria-label="Main">`, five buttons in exact order (Home, Income, Add
  expense, Transfers, Accounts), `aria-current="page"` on the active main tab,
  Add expense never current; `.app-topbar` Back/More slots; More button has
  dialog attributes and `aria-current` only on Categories/Backup; `MoreMenu`
  has heading More, Close, Categories, Backup.
- **Styling fixed.** Phone grid `1fr 1fr 1.25fr 1.15fr 1fr`, font `0.75rem`,
  wrapping labels, ≥44px targets, active style with weight + aria-current;
  wide `48rem` static top bar + More popover; dark/reduced-motion rules;
  slice 9 `.app-bar*`/`.app-menu*` removed.
- **Screen callbacks fixed.** Exact `goBack`/`returnFromForm` mappings for
  AddExpense/AddIncome/AddTransfer/EntryEditorScreen in §6.5; old bottom Back
  buttons removed from Income/Transfers/Categories/Category detail; edit-mode
  bottom Back becomes Cancel; all `navigate` imports move to `navigation`.
- **Tests/setup fixed.** New `navigation.test.ts`; `router.test.ts` loses
  `navigate` tests and gains hook event cases; App shell/menu tests rewritten
  for bar/top row/More/remembered place; screen Back tests removed/updated;
  `src/test/setup.ts` stubs `window.scrollTo` and calls
  `resetNavigationMemory()` after each test.
- **Quick-add hash nuance recorded.** When the origin hash was non-canonical
  (for example `#/`), `returnFromForm` history Back returns that exact hash;
  tests should start at the canonical Home hash or accept the origin hash.
- **No prototype.** Conventional bar/dialog and explicit 320px grid contract;
  no new interaction state machine needed a throwaway prototype.

Full spec: `docs/program-design/slices/slice-12-spec.md`.

## Documents updated

- `docs/program-design/slices/slice-12-spec.md` — new program design spec.
- `docs/agents/slice-12-program-design-handoff.md` — this handoff.

No `AGENTS.md` update is needed; no new doc folder was added. No `CONTEXT.md`
change; no new domain term.

## Checks

Docs-only gate. No app tests, typecheck, or build were run. The spec was
checked for architecture/scope coverage, exact copy/markup/CSS consistency,
and `git diff --check` was run before commit.

**Tooling note:** the available skill inventory did not include `to-spec`;
the gate followed the workflow documents and the slice 09/11 spec conventions.

## Open items for Ticket Breakdown

- Split the work into session-sized tickets around: navigation module +
  router; AppNavBar/MoreMenu/AppShell shell; screen Back removal and form
  callbacks; remembered-place/scroll/More-history tests; test setup and
  existing test updates; manual verification and docs.
- Cite the spec section each ticket implements.
- Keep the old Menu deletion, `styles.css` replacement, and test rewrites in
  explicit tickets so no `.app-menu*` or `AppMenu.tsx` residue remains.
- Do not add visual restyle, copy cleanup, filters, new routes, or data/backup
  changes.

## Next gate

Ticket Breakdown (`to-tickets`). Prompt:

```text
Break slice 12's program design into buildable, session-sized tickets.

Read, in order:
1. docs/program-design/slices/slice-12-spec.md
2. docs/architecture/slices/slice-12-architecture.md
3. docs/product/slices/slice-12-scope.md
4. docs/agents/slice-12-program-design-handoff.md

Write the result to docs/program-design/slices/slice-12-tickets.md and close
with a handoff. Run the build on branch slice-12; do not deploy until the final
acceptance ticket passes.
```
