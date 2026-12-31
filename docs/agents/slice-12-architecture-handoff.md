# Handoff — Slice 12 Architecture

## Gate

Slice Architecture (workflow step 4). Branch `slice-12` was cut from `master`
at the start of this gate. No application code changed.

## Inputs read

- `docs/architecture/north-star.md`
- `docs/architecture/slices/slice-11-architecture.md` (latest slice architecture)
- `docs/architecture/slices/slice-09-architecture.md` (existing shell/menu)
- `docs/architecture/slices/slice-01-architecture.md`,
  `slice-02-architecture.md`, `slice-06-architecture.md`,
  `slice-07-architecture.md`, `slice-08-architecture.md`,
  `slice-10-architecture.md`, and `slice-11-architecture.md` for screen,
  route, and data seams
- `docs/product/slices/slice-12-scope.md`
- `docs/product/vision.md`
- `docs/agents/slice-12-scope-handoff.md`
- `docs/standards.md` (project conventions)
- Current `src/app/router.ts`, `AppShell.tsx`, `AppMenu.tsx`, `App.tsx`,
  screens, styles, and relevant tests

## Architecture decisions

- **No new routes.** The `Route` union and every hash shape stay unchanged.
  `app/navigation.ts` derives main sections, form routes, and Back fallbacks
  from the existing route.
- **Bar:** five items in scope order — Home, Income, Add expense, Transfers,
  Accounts — on every non-form route. Active main tab is `aria-current="page"`;
  Add expense is an action, never a tab; category detail keeps Home active.
- **Management:** Categories and Backup live in a small More dialog opened from
  a top row; More is active/current on those routes. The old modal Menu and
  its three groups are deleted.
- **Top row:** shared Back control on screens with a parent and all four form
  routes; More on every non-form route. Entry edit's bottom Back becomes
  Cancel so there is one Back (top) and one Cancel (bottom).
- **History model:** `navigate` uses `history.pushState`/`replaceState` with
  `{ appNav: { depth, from } }` and dispatches an `app:navigate` event;
  `useHashRoute` listens to `hashchange`, `popstate`, and `app:navigate`.
  `location.hash` remains the source of truth.
- **Back:** `goBack(fallback)` uses real history Back when `depth > 0`,
  otherwise replaces with the route's fallback. No fallback is pushed.
- **Form returns:** `returnFromForm(target)` uses history Back when the target
  equals the current entry's `from` hash; otherwise it replaces the form entry
  with the target. This removes duplicate entries when a correction is saved
  without changing month/category and keeps add-form saves out of history.
- **Home month memory:** module-level `lastHomeMonth` updated from `home`;
  Home tab uses the category's month from category detail, otherwise the
  remembered month, otherwise the current month. Hash remains authoritative.
- **Scroll memory:** module-level `Map<string, number>` keyed by canonical
  route hash, restored via `useLayoutEffect`; first visits start at top;
  memory resets on reload and between tests via `resetNavigationMemory()`.
- **More history:** opening pushes a state preserving `appNav` plus
  `moreMenu: true`; normal close restores the saved base state; phone Back
  closes without leaving the app; focus returns to More.
- **Screens:** remove bottom Back buttons from Income, Transfers, Categories,
  and Category detail; Accounts/Backup get the shell top Back; add/correct
  screens use `goBack`/`returnFromForm`; imports move from `router.navigate`
  to `navigation.navigate`.
- **No storage/backup change:** `SCHEMA_VERSION` stays `1`;
  `BACKUP_SCHEMA_VERSION` stays `3`; no table, field, route, or backup change.
- **Wide screens:** same DOM; CSS turns the fixed phone bar into a static top
  row at `48rem` and the More sheet into a popover. No second layout.
- **No ADR, no `CONTEXT.md` change:** all decisions are reversible UI/session
  behavior; no new domain term.

Full architecture:
`docs/architecture/slices/slice-12-architecture.md`.

## Documents updated

- `docs/architecture/slices/slice-12-architecture.md` — new architecture doc.
- `docs/agents/slice-12-architecture-handoff.md` — this handoff.

No `AGENTS.md` update is needed; no new doc folder was added. No `CONTEXT.md`
change; no new domain term. `docs/product/backlog.md` already carries slice 12
as in progress from the scope gate.

## Checks

Docs-only gate. No app tests, typecheck, or build were run. The architecture
doc was checked for scope coverage, consistency with the existing router,
shell, screen, and test seams, and `git diff --check` was run before commit.

## Open questions for Program Design

No expensive decision is left open. The next gate should turn these into
concrete types, copy, markup, and call stacks:

- Exact markup and accessible names for the five bar items, the active style,
  the top Back/More buttons, and the More dialog; confirm the 320px layout
  rules for five items and the visible Add expense label.
- Exact `navigation.ts` implementation shape: history state guards, canonical
  hash comparison, `app:navigate` event constant, scroll rAF/flush details,
  and what `resetNavigationMemory()` clears.
- Exact screen-by-screen test updates: which existing Back assertions move to
  App-level shell tests, and how direct screen renders exercise fallbacks.
- Test setup stubs for `window.scrollTo` and scroll position, and where
  `resetNavigationMemory()` runs.
- The edit-mode button label change (Back → Cancel) and its test updates.
- The More dialog focus order, history state assertion, and interaction with
  an external hash change while open.
- The wide-screen CSS order of nav bar, top row, and main content.

## Next gate

Slice 12 Program Design. Prompt:

```text
Turn slice 12's architecture into a formal program design spec.

Read: docs/architecture/slices/slice-12-architecture.md,
docs/product/slices/slice-12-scope.md, and
docs/agents/slice-12-architecture-handoff.md.

Using to-spec, resolve every open question into concrete types, copy, markup,
and call stacks — nothing should be left ambiguous enough that two engineers
could implement it differently. If a UI or state model choice needs a quick
sanity check before it is locked into the spec, use prototype first and tell
me what you tried.

Write the result to docs/program-design/slices/slice-12-spec.md.
```
