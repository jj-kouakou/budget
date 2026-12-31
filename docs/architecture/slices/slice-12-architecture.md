# Slice 12 Architecture — Visible phone navigation and remembered place

**Slice scope:** a visible phone bottom bar reaches Home, Income, Add expense,
Transfers, and Accounts in one tap; Categories and Backup live under a small
More control; Back returns to the screen, month, and list place the owner left;
Home keeps its month across main sections; entry forms hide the bar and keep a
clear Cancel plus top Back. Phone navigation only — no visual restyle, no
content cleanup, no ledger or backup change.

**Status:** architecture decided 2026-12-30; built and reviewed 2026-12-30;
closed out 2026-12-30; deployed 2026-12-30.

Extends `docs/architecture/north-star.md`,
`docs/architecture/slices/slice-01-architecture.md`,
`docs/architecture/slices/slice-02-architecture.md`,
`docs/architecture/slices/slice-06-architecture.md`,
`docs/architecture/slices/slice-07-architecture.md`,
`docs/architecture/slices/slice-08-architecture.md`,
`docs/architecture/slices/slice-09-architecture.md`,
`docs/architecture/slices/slice-10-architecture.md`, and
`docs/architecture/slices/slice-11-architecture.md`. It reopens nothing they
settled. It replaces slice 9's action bar and modal Menu with a bottom
navigation bar, a top More/Back row, and session navigation memory. No route is
added, renamed, or removed; no table, field, or backup version changes.

## What this slice adds

- One new navigation module, `app/navigation.ts`, that owns:
  - `navigate(route, options?)` — push/replace hash navigation with history
    depth and origin state, replacing `router.navigate`;
  - `goBack(fallback)` — real history Back when the app has somewhere to go,
    otherwise a replace navigation to the route's parent;
  - `returnFromForm(route)` — returns to the origin when the target is the
    origin, otherwise replaces the form entry with the target list;
  - Home month memory (`rememberHomeMonth`, `homeMonthForTab`,
    `homeTabRoute`);
  - route metadata (`mainSectionFor`, `isFormRoute`, `backFallbackFor`);
  - scroll memory and `useScrollRestoration(routeKey)`;
  - `resetNavigationMemory()` for test isolation.
- One presentational bottom bar, `app/AppNavBar.tsx`, with five items in the
  scope-fixed order: Home, Income, Add expense, Transfers, Accounts.
- One shared top row rendered by `AppShell`: a Back control on screens with a
  parent, and a small More control that opens Categories and Backup.
- `app/MoreMenu.tsx`, a two-item dialog (Categories, Backup) replacing
  `app/AppMenu.tsx`. The old modal Menu and its three groups are deleted.
- A rewritten `app/AppShell.tsx` that owns the bar, top row, More open state,
  More history entry, focus trap, scroll lock, and scroll restoration.
- Screen navigation changes:
  - Remove the bottom Back buttons from Income, Transfers, Categories, and
    Category detail; the shell provides the way back where one is needed.
  - Add forms and entry corrections use `goBack` / `returnFromForm` instead of
    hard-coded destinations.
  - Entry correction's bottom **Back** action becomes **Cancel** so the form
    has one Back (top) and one Cancel (bottom), matching add mode.
  - All screen imports of `navigate` move from `app/router` to
    `app/navigation`.
- Styles for the bottom bar, top row, active states, and the More dialog;
  slice 9's `.app-bar*` and `.app-menu*` styles are removed.
- New `app/navigation.test.ts`; `app/router.test.ts` keeps URL mapping and
  route-hook coverage; `App.test.tsx` shell/menu tests are rewritten for the
  bar, top row, More, and remembered place; screen tests that asserted the old
  bottom Back buttons are updated.
- **No storage change**: `SCHEMA_VERSION` stays `1`; no table, index, or
  migration.
- **No backup change**: `BACKUP_SCHEMA_VERSION` stays `3`. Home month, scroll
  position, and history depth are session/device state, never serialized.
- **No route change**: every destination already exists. No new hash, no
  renamed hash, no changed deep link.
- **No ledger read/write change**: entries, balances, spending, categories,
  targets, accounts, and reports are untouched.

There are **no endpoints**. The app remains static files plus IndexedDB
(ADR 0001); `Ledger` is still the whole application API.

## The durable question — checked, none

This slice is UI, history, and session memory. Every decision is reversible at
slice cost:

- **The bar and top row are layout.** Replacing the bar with another surface
  changes no stored data and no route.
- **History depth/origin state is local navigation state.** It lives in
  `window.history.state`, is never sent to the ledger, and can be dropped or
  reshaped without migration.
- **Home month and scroll position are session memory.** They reset on reload;
  the hash remains the source of truth for the month and screen. Losing them
  on a new session is expected and harmless.
- **The More dialog points at existing routes.** Removing it restores direct
  links without touching data.
- **The wider-screen treatment is CSS only.** The phone-first column stays; no
  second layout or sidebar.

No ADR is warranted: no hard-to-reverse decision, no surprising trade-off, and
no new domain concept. `CONTEXT.md` is unchanged. "Tab bar", "More", "top
row", and "remembered place" are UI descriptions, not ledger terms.

## Inherited, not re-decided

- Single user, local-first, installable PWA; IndexedDB via Dexie (ADR 0001,
  0005). No backend, auth, sync, or server-side validation.
- One `entries` collection with a `kind` discriminator; integer minor units;
  local `YYYY-MM-DD` dates; months are `YYYY-MM` prefixes.
- Spending counts expenses only; accounts carry balances; entries are effects.
- `Ledger` is the only persistence seam; screens read through `useLiveQuery`.
- Correction is in place; removal is final; restore replaces, never merges.
- Single-tab assumption; no cross-tab coordination.
- Hash routes with no router dependency; malformed month falls back to the
  current month; unknown routes render Home without rewriting the hash.
- The first-run gate forces Accounts while the ledger has no accounts, except
  for Backup; the gate stays unchanged.
- The phone-first column stays; the wide treatment is a CSS variant, not a
  second layout.
- Slice 9's remembered categories, slice 10's category sides, and slice 11's
  monthly targets survive unchanged.

## Route metadata — no new routes

The `Route` union in `app/router.ts` is unchanged. `app/navigation.ts` derives
everything the shell needs from the route:

| Route | Main section | Bar | Top Back | More | Back fallback |
|---|---|---|---|---|---|
| `home` | `home` | shown | no | shown | — |
| `category` | `home` | shown | yes | shown | `{ home, month: route.month }` |
| `income` | `income` | shown | no | shown | — |
| `transfers` | `transfers` | shown | no | shown | — |
| `accounts` | `accounts` | shown | no | shown | — |
| `categories` | none | shown | yes | shown (active) | `{ home, month: homeMonthForTab() }` |
| `backup` | none | shown | yes | shown (active) | `{ home, month: homeMonthForTab() }` |
| `add` | none | hidden | yes | hidden | `{ home, month: homeMonthForTab() }` |
| `add-income` | none | hidden | yes | hidden | `{ income }` |
| `add-transfer` | none | hidden | yes | hidden | `{ transfers }` |
| `entry` | none | hidden | yes | hidden | `{ home, month: homeMonthForTab() }` |

Rules:

- `isFormRoute(route)` is true for `add`, `add-income`, `add-transfer`,
  `entry`. The bar and More are hidden on those routes; the top Back remains.
- `mainSectionFor(route)` returns `home` for both `home` and `category`:
  category detail is a drill-down of Home.
- `categories` and `backup` have no active main tab; the More trigger is marked
  active/current instead.
- The Add expense bar action is an action, not a section: it never has
  `aria-current` and is never the active tab.
- `backFallbackFor(route)` returns the fallback in the table or `null` for main
  tabs. It is used only when there is no in-app history to go back to.

## History, Back, and remembered place

### History state shape

`app/navigation.ts` reads and writes one optional state shape on
`window.history.state`:

```ts
interface AppNavState {
  depth: number; // 0 for the entry the app first loaded on
  from?: string; // canonical hash of the previous app entry
}

interface AppHistoryState {
  appNav?: AppNavState;
  moreMenu?: boolean; // only while the More dialog is open
}
```

A missing or malformed state is treated as `{ appNav: { depth: 0 } }`. The app
never relies on state for parsing the route; `location.hash` remains the source
of truth.

### `navigate(route, options?)`

- `hash = routeToHash(route)`.
- If `hash` equals the current `window.location.hash`, do nothing (no history
  entry, no event). This keeps repeated tab clicks and existing same-hash
  tests no-ops while still normalizing non-canonical hashes such as `#/` when
  navigating to Home.
- Read the current state and depth.
- **Push (default):** `history.pushState({ appNav: { depth: depth + 1, from:
  routeToHash(parseHash(window.location.hash)) } }, '', hash)`.
- **Replace:** `history.replaceState({ appNav: { depth, from:
  current.appNav?.from } }, '', hash)` — keeps the entry's depth and origin,
  drops any transient `moreMenu` flag.
- Dispatch a custom `app:navigate` event after changing the hash. `pushState`
  and `replaceState` do not fire `hashchange` or `popstate`; the event lets
  `useHashRoute` update immediately.
- No `window.location.replace()` call remains; replace navigation uses
  `history.replaceState`.

### `useHashRoute()`

Listens to `hashchange`, `popstate`, and `app:navigate`. It parses
`location.hash` and updates the route only when the hash actually changed, so
More-menu history entries (same URL) do not cause a screen rerender. Direct
hash assignment (deep links, tests, browser address bar) still works through
`hashchange`.

### `goBack(fallback)`

- If the current history entry's `depth > 0`, call `window.history.back()`.
  The browser returns to the previous app entry, preserving its hash (month,
  category, entry list) and firing `popstate`/`hashchange`.
- Otherwise (deep link, reload on a detail route, external hash change), call
  `navigate(fallback, { replace: true })` so the dead-end is replaced rather
  than added to history.
- Every top Back, screen Cancel, and removed-entity Back uses `goBack` with
  the fallback from `backFallbackFor` or the screen's kind-specific fallback.

### `returnFromForm(target)`

Used after a successful save or removal from an add/correct form:

- If the current entry's `depth > 0` and `appNav.from === routeToHash(target)`,
  call `window.history.back()`. The origin list is the target, so this avoids
  pushing or duplicating an entry and restores its scroll position.
- Otherwise call `navigate(target, { replace: true })`. The form entry is
  replaced by the list the owner should see next (for example, Add expense
  saved from the Income tab replaces the form with Home at the entry's month;
  Back from that Home returns to Income).

This fixes the existing duplicate-entry case when a correction is saved
without changing month or category, and keeps add-form saves out of history.

### Home month memory

`app/navigation.ts` keeps one module-level `lastHomeMonth`. `AppShell` calls
`rememberHomeMonth(route.month)` whenever the active route is `home`.

- `homeMonthForTab()` returns `lastHomeMonth` when present, otherwise the
  current month (`monthOf(todayLocalDate())`).
- `homeTabRoute(current)`:
  - `home` → `null` (already there; tab click is a no-op);
  - `category` → `{ home, month: current.month }` (stay on the month being
    drilled into);
  - anything else → `{ home, month: homeMonthForTab() }`.
- The hash remains the source of truth: reloading on `#/?m=2026-11` opens
  November; a fresh session with no remembered month opens the current month.
- History Back returns to the exact previous hash (including its `m`), so
  Home → Income → Back stays on November even without the tab memory.

### Scroll memory

`app/navigation.ts` keeps a module-level `Map<string, number>` keyed by
canonical route hash (`routeToHash(route)`), so Home November and Home December
have separate places.

`useScrollRestoration(routeKey)` is called once by `AppShell`:

1. On route change (`routeKey` changes), read the saved scroll for the new
   key; `window.scrollTo(0, saved ?? 0)` before paint via `useLayoutEffect`.
   First visits start at the top.
2. If the document is still shorter than the saved offset (for example while a
   live query loads), retry on animation frames, up to 20 attempts, until the
   document can scroll that far.
3. Track the latest `window.scrollY` synchronously on scroll, persist it to the
   map with a `requestAnimationFrame` throttle, and flush the latest value on
   cleanup. This avoids reading scroll after the next screen's DOM has replaced
   the old one.
4. Cleanup cancels pending frames and removes the listener.

This restores place for Back, browser Back, tab switches, and returning from
entry forms. It is in-memory only; a reload starts at the top. A screen whose
content shrinks after a save may clamp the restored offset, which is
acceptable.

`resetNavigationMemory()` clears the scroll map and `lastHomeMonth`; the test
setup calls it between tests so session memory cannot leak across cases.

## App shell, nav bar, and top row

### Ownership

`App.tsx` keeps the route switch and the first-run gate and renders:

```tsx
<AppShell route={route}>{screen}</AppShell>
```

`AppShell` owns:

- whether the bar renders (`!isFormRoute(route)`);
- the active section (`mainSectionFor(route)`) and tab selection;
- the top row's Back button (`backFallbackFor(route)`) and More trigger;
- the More dialog's open state, history entry, focus trap, scroll lock, and
  focus return;
- Home month memory and scroll restoration hooks;
- the bottom padding class when the bar is shown.

`AppShell` does not read the database.

### `AppNavBar`

Presentational only. Props:

```ts
type NavTarget = MainSection | 'add';

interface AppNavBarProps {
  current: MainSection | null;
  onSelect: (target: NavTarget) => void;
}
```

- Renders `<nav className="app-nav" aria-label="Main">` with five buttons in
  order: **Home**, **Income**, **Add expense**, **Transfers**, **Accounts**.
- Each main button has `aria-current={current === section ? 'page' :
  undefined}`. Active styling includes a visible non-colour cue (weight and
  border/underline), not colour alone.
- **Add expense** is a `button-primary` action in the centre; it never has
  `aria-current`. Its accessible name is `Add expense`; the visible label may
  wrap to two lines at 320px.
- Buttons are at least 44×44 CSS pixels; the bar is fixed to the bottom on
  phone with safe-area padding and an inner max-width of `32rem`. Content gets
  bottom padding while the bar is shown.
- On `categories` and `backup`, `current` is `null`: no main tab is active and
  the bar remains visible.

Selection rules in `AppShell`:

- **Home:** `const target = homeTabRoute(route); if (target !== null)
  navigate(target);`
- **Income / Transfers / Accounts:** no-op if already on that route; otherwise
  `navigate({ name: section })`.
- **Add expense:** `navigate({ name: 'add' })` from every bar-visible screen.
- Tab navigation pushes history, so the phone's Back gesture walks back through
  visited sections. Tapping the already-active section is a no-op.

### Top row

`AppShell` renders one `<header className="app-topbar">` above `<main>` on
every route:

- **Back** on the left when `backFallbackFor(route)` is non-null. It is a
  `button` with accessible name `Back` and calls
  `goBack(fallback)`. On a normal in-app path this is a real history Back; on
  a deep link it replaces the screen with its fallback.
- **More** on the right on every non-form route, including main tabs,
  category detail, Categories, and Backup. It is hidden on `add`,
  `add-income`, `add-transfer`, and `entry`.
- The More trigger is a `button` with visible label `More`,
  `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls="more-menu"`, and
  `aria-current="page"` while the route is `categories` or `backup`. Its
  active styling is visible, not colour alone.
- On entry forms, the top row has Back only. The forms keep their own Save and
  Cancel; edit mode's bottom **Back** becomes **Cancel** so there is one Back
  (top) and one Cancel (bottom).

### More dialog

`app/MoreMenu.tsx` is presentational and mirrors the slice 9 menu mechanics
with two items:

```ts
interface MoreMenuProps {
  onClose: () => void;
  onSelect: (route: Route) => void;
  closeRef: RefObject<HTMLButtonElement | null>;
  dialogRef: RefObject<HTMLDivElement | null>;
  onKeyDown: KeyboardEventHandler<HTMLDivElement>;
}
```

- Dialog: `id="more-menu"`, `role="dialog"`, `aria-modal="true"`,
  `aria-labelledby="more-menu-title"`; heading `More`; a visible Close button
  first; then one list with `Categories` and `Backup` buttons.
- Keyboard: Escape closes; Tab/Shift+Tab wrap; Enter/Space activate; focus
  enters on Close and returns to the More trigger on every close path; backdrop
  click closes; body scroll locks while open; reduced motion removes the
  transition.
- State machine:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: More click / pushState preserving appNav + moreMenu
  Open --> Closed: item selected / close() then navigate()
  Open --> Closed: backdrop, Escape, Close / close()
  Open --> Closed: popstate / close without replaceState
  Open --> Closed: route change / close()
```

- **Open:** save the current `history.state` in a ref, then
  `history.pushState({ ...baseState, moreMenu: true }, '')`. The `appNav`
  depth/origin is preserved.
- **Close normally:** if `history.state?.moreMenu === true`, restore the saved
  base state with `history.replaceState(baseState, '')`; restore body scroll;
  focus the More trigger; set closed. If the route changed externally and the
  current state no longer carries `moreMenu`, just close without overwriting
  the new entry's state.
- **Back while open:** the browser pops the pushed entry; the `popstate`
  listener closes without another history call.
- **Item selected:** close normally, then `navigate(target)`.
- **Route changes while open:** an effect on `route` closes the dialog as a
  safety net.

### Layout

| Viewport | Nav bar | Top row | More dialog |
|---|---|---|---|
| `< 48rem` (phone) | Fixed bottom, full width, inner cap `32rem`, safe-area padding; content bottom padding while shown | Normal flow above main; Back left, More right; `position: relative` | Bottom sheet, full width, max-height `80vh`, scrollable, rounded top corners |
| `≥ 48rem` (wide) | Static top row of the `32rem` column (same CSS breakpoint as slice 9); no bottom padding | Normal flow below the nav bar | Absolute popover anchored under the More trigger, width `18rem`, max-height `70vh`, border and shadow |

DOM order is nav bar (when shown), top row, main content. On phone the nav bar
is fixed to the bottom regardless of DOM order; on wide it is a static top row
before the top row. The existing light/dark palette, borders, and focus ring
are reused. No `#root` max-width change, no sidebar, no second column.

## Screen changes

| Screen | Change |
|---|---|
| `IncomeScreen` | Remove the bottom Back button. Import `navigate` from `navigation`. |
| `TransfersScreen` | Remove the bottom Back button. Import `navigate` from `navigation`. |
| `CategoriesScreen` | Remove the bottom Back button; shell top Back handles return. Import `navigate` from `navigation`. |
| `CategoryEntriesScreen` | Remove the bottom Back button; shell top Back handles return to Home at the route month. Import `navigate` from `navigation`. |
| `BackupScreen` | Content unchanged; shell adds top Back. Import `navigate` from `navigation`. |
| `AccountsScreen` | Content unchanged (Start logging and Restore from backup stay); the bar provides Home. Import `navigate` from `navigation`. |
| `HomeScreen` | Content unchanged; import `navigate` from `navigation`. |
| `AddExpenseScreen` | `onSaved` → `returnFromForm({ home, month: monthOf(entry.date) })`; `onCancel` and `onNotFoundBack` → `goBack({ home, month: homeMonthForTab() })`. |
| `AddIncomeScreen` | `onSaved` → `returnFromForm({ income })`; `onCancel` and `onNotFoundBack` → `goBack({ income })`. |
| `AddTransferScreen` | `onSaved` → `returnFromForm({ transfers })`; `onCancel` and `onNotFoundBack` → `goBack({ transfers })`. |
| `EntryEditorScreen` | Expense save/remove targets category detail (or Home when the list becomes empty) via `returnFromForm`; cancel and not-found use `goBack` with the kind-specific fallback. Income and transfer save/remove target their list via `returnFromForm`; cancel and not-found use `goBack` with their list fallback. |
| `EntryEditor` form actions | Edit mode's bottom **Back** label becomes **Cancel**; it still calls `onCancel(entry)`. Add mode already has **Cancel**. |
| `App` | Import `navigate` from `navigation`; the zero-account gate and route switch are unchanged. |

Notes:

- The top Back on `entry` uses the generic `backFallbackFor` (Home at
  `homeMonthForTab()`). On a normal path `goBack` uses history and returns to
  the exact category/income/transfer list; the fallback only matters for a
  deep link. The bottom Cancel keeps the kind-specific fallback.
- Add expense from a non-Home tab saves to Home at the entry's month (the
  expense's list), replacing the form; Back from that Home returns to the tab
  the owner started from.
- Removing the last expense in a category targets Home at the entry's month;
  if the category list is now empty, that is the existing behavior.
- All existing screen content, headings, forms, validation, and copy other
  than the removed Back buttons and the edit-mode Cancel label are unchanged.

## Module seams

```mermaid
flowchart LR
  App["App"] --> Router["app/router\nRoute · parseHash · routeToHash · useHashRoute"]
  App --> Shell["AppShell"]
  App --> Screens["route screens"]
  Shell --> Nav["AppNavBar"]
  Shell --> Top["top row (Back + More)"]
  Shell --> More["MoreMenu"]
  Shell --> NavMod["app/navigation\nnavigate · goBack · returnFromForm\nhome month · scroll · route metadata"]
  Screens --> NavMod
  More -->|"onSelect(route)"| NavMod
  Nav -->|"onSelect(section | add)"| NavMod
  NavMod --> Router
  NavMod --> History["window.history\nstate: appNav · moreMenu"]
  NavMod --> Session["session memory\nlastHomeMonth · scroll Map"]
  Shell -->|"children"| Screens
  Screens --> Ledger["createLedger(db)"]
  Ledger --> DB[("BudgetDatabase\nunchanged")]
```

- **`app/router`** stays the URL seam: `Route`, `parseHash`, `routeToHash`,
  and `useHashRoute`. It no longer exports `navigate`; it listens to
  `hashchange`, `popstate`, and `app:navigate`, and skips updates when the hash
  did not change.
- **`app/navigation`** is the navigation/history/session seam. It imports
  `Route`, `parseHash`, and `routeToHash` from `router`; it does not import
  `data/` or `ledger`. It is the only module that reads/writes
  `history.state` for app navigation, calls `history.back()`, or reads/writes
  scroll/session memory.
- **`app/AppNavBar`** is presentational: five buttons, active `aria-current`,
  no history or route calls.
- **`app/MoreMenu`** is presentational: two items and dialog semantics; it
  receives `onSelect`/`onClose`.
- **`app/AppShell`** owns layout and More open state; it calls navigation
  helpers and renders the bar/top row/More. It does not read the database.
- **Screens** call `navigate`, `goBack`, or `returnFromForm` from
  `app/navigation`; they no longer hard-code Back destinations or render their
  own Back buttons (except the existing in-form Cancel and the NotFound/Entry
  gone actions).
- **`app/App`** keeps the route switch and zero-account gate; its only change
  is the `navigate` import path.
- **`data/ledger`**, `domain/*`, `data/seed.ts`, backup parsing, and Dexie are
  unchanged.

Applying the deletion test: deleting `app/navigation` would duplicate history
depth/origin rules, fallback tables, Home month memory, and scroll tracking in
`AppShell` and every screen; deleting `AppNavBar`/`MoreMenu` would put
navigation markup and dialog semantics into the shell. Each earns its place.
`router` remains a separate, pure URL mapper; merging navigation into it would
mix hash parsing with browser history and scroll effects.

## Interfaces

```ts
// app/router.ts — unchanged Route union
export type Route =
  | { name: 'home'; month: MonthKey }
  | { name: 'add' }
  | { name: 'add-income' }
  | { name: 'add-transfer' }
  | { name: 'accounts' }
  | { name: 'backup' }
  | { name: 'categories' }
  | { name: 'category'; month: MonthKey; categoryId: string }
  | { name: 'entry'; entryId: string }
  | { name: 'income' }
  | { name: 'transfers' };

export function parseHash(hash: string, today?: LocalDate): Route;
export function routeToHash(route: Route): string;
export function useHashRoute(): Route;

// app/navigation.ts
export type MainSection = 'home' | 'income' | 'transfers' | 'accounts';

export function navigate(
  route: Route,
  options?: { replace?: boolean },
): void;
export function goBack(fallback: Route): void;
export function returnFromForm(target: Route): void;

export function rememberHomeMonth(month: MonthKey): void;
export function homeMonthForTab(): MonthKey;
export function homeTabRoute(current: Route): Route | null;

export function mainSectionFor(route: Route): MainSection | null;
export function isFormRoute(route: Route): boolean;
export function backFallbackFor(route: Route): Route | null;

export function useScrollRestoration(routeKey: string): void;
export function resetNavigationMemory(): void;
```

`AppNavBar` and `MoreMenu` props are listed above. No `Ledger` interface
changes. No `Settings` or backup interface changes.

## Edge cases

| Case | Result |
|---|---|
| Fresh load at `#/` | Home current month; bar visible; More visible; no Back; depth 0 |
| Deep link to `#/category?m=2026-11&c=…` | Category detail at November; Back replaces with Home November; Home tab active |
| Deep link to `#/categories` or `#/backup` | Screen opens; Back replaces with Home at lastHomeMonth/current; More active |
| Deep link to `#/add` / `#/add/income` / `#/add/transfer` | Form opens; top Back replaces with Home/Income/Transfers fallback |
| Deep link to `#/entry/:id` | Entry editor opens; top Back replaces with Home; bottom Cancel uses kind-specific fallback |
| Home November → Income → Back | Returns Home November, scroll restored |
| Home November → Income → Home tab | Home November, scroll restored |
| Home November → Income → Transfers → Accounts via bar | One tap per hop; each tab active; Back walks visited sections |
| Tapping the active tab | No history entry, no navigation, no scroll reset |
| Home November → category → entry → save without changes | `returnFromForm` sees target = origin hash → history Back to category November, scroll restored |
| Home November → category → entry → change date/category → save | Replaces entry with target category at the entry's month; Back returns to the origin category November |
| Home November → category → remove last entry | Targets Home November; replaces entry; existing empty-list behavior |
| Add expense from Income tab → Cancel | Returns Income with scroll restored |
| Add expense from Income tab → Save | Form replaced by Home at the entry's month; Back from Home returns to Income |
| Add expense from Home November → backdated October save | Form replaced by Home October; Back returns Home November |
| Add income/transfer save/cancel | Returns to Income/Transfers; origin preserved on cancel |
| Categories/Backup opened from Home November → Back | Returns Home November with scroll restored |
| Categories/Backup opened from Income → Back | Returns Income with scroll restored |
| More open → phone Back | Dialog closes; current hash and screen stay; appNav depth preserved |
| More open → select Categories/Backup | Dialog closes; navigates once; no extra history entry |
| More open → Escape/Close/backdrop | Dialog closes; focus returns to More; appNav state restored |
| More open → external hash change | Dialog closes; new route renders; new entry's state is not overwritten |
| Bar hidden on `add`, `add-income`, `add-transfer`, `entry` | No bar, no More; top Back present; bottom Save/Cancel present |
| Entry edit bottom Cancel | Leaves entry unchanged; returns origin; top Back has same result on normal paths |
| Zero accounts | Gate forces Accounts; bar visible; Home/Income/Transfers/Add expense redirect back to Accounts; Backup still reachable via More/Accounts |
| Restore backup | Existing navigation to Home/Accounts; restore replaces ledger; navigation memory unchanged |
| External hash assignment / address bar | `hashchange` updates route; missing state treated as depth 0; Back uses fallback |
| Reload on a detail route | Route parsed from hash; scroll memory and lastHomeMonth reset; Back uses fallback |
| 320px width | Five bar items fit with no horizontal scroll; labels wrap; targets ≥44px |
| `48rem` boundary | Bar becomes static top row; top row below; More becomes popover; no bottom padding |
| Reduced motion | No More transition |
| Dark mode | Bar/top row/More contrast preserved |
| Offline | All behavior is local; no network path |

## Invariants the program design and tests must preserve

- The `Route` union and every existing hash shape are unchanged; no route is
  added, removed, or renamed.
- `location.hash` remains the source of truth for the current screen and
  month; history state is optional metadata only.
- The bar shows exactly Home, Income, Add expense, Transfers, Accounts, in
  that order, on every non-form route; it is hidden on the four form routes.
- The active main tab is `aria-current="page"`: Home for `home` and `category`;
  Income/Transfers/Accounts for their routes; no main tab on `categories` or
  `backup`; Add expense never has `aria-current`.
- More is visible on every non-form route, active on Categories/Backup, hidden
  on the four form routes.
- Top Back is visible on every non-form route that has a parent and on all
  four form routes; main tabs have no Back.
- `goBack` uses history Back only when `depth > 0`; otherwise it replaces with
  the fallback. It never pushes a fallback.
- `returnFromForm` uses history Back only when the target equals the current
  entry's `from` hash and `depth > 0`; otherwise it replaces the form entry.
- Home month memory is session-only; the hash month always wins when present;
  a fresh session defaults to the current month.
- Scroll memory is keyed by canonical route hash; first visits start at the
  top; returning to a previously visited route restores its saved offset;
  memory resets between tests and on reload.
- The More dialog preserves `appNav` state when opening and closing; phone Back
  closes it without leaving the app; focus returns to More on every close path.
- No ledger, entry, balance, spending, category, target, account, or backup
  data changes; `SCHEMA_VERSION` stays `1`; `BACKUP_SCHEMA_VERSION` stays `3`.
- The zero-account gate, quick-add path, live queries, form validation, and
  restore flow keep their existing behavior.
- Screen content and copy are unchanged except removing the old bottom Back
  buttons and renaming the edit-mode bottom Back to Cancel.
- The layout has no horizontal scroll at 320px; targets are ≥44×44px; dark
  mode and reduced motion keep working.

## Testing

| Seam | Cases |
|---|---|
| `app/router` | Existing `parseHash`/`routeToHash` cases unchanged; `useHashRoute` updates on `hashchange`, `popstate`, and `app:navigate`; same-hash event does not change the route object; direct hash assignment still works |
| `app/navigation` | `navigate` push/replace updates hash and `history.state` depth/from; same-hash no-op (no history entry, no event); `goBack` with depth > 0 calls history Back, depth 0 replaces fallback; `returnFromForm` backs when target = from, otherwise replaces; `homeMonthForTab`/`homeTabRoute`/`rememberHomeMonth`; `mainSectionFor`/`isFormRoute`/`backFallbackFor` table; scroll save/restore and reset; malformed/missing history state treated as depth 0 |
| `app/App` shell/nav | Bar shows five items on all non-form routes; active `aria-current` per route; bar/More hidden on four form routes; Add expense from every bar-visible route; one-tap tab navigation; active-tab no-op; Home month memory across tabs; Back from category/categories/backup/entry returns origin; scroll restoration with mocked scroll; More dialog open/focus/close/Escape/backdrop/Back/route-change/state preservation; More items navigate; old Menu gone; zero-account gate; Restore flow; quick-add from bar |
| Screens | Remove old bottom Back assertions from Income/Transfers/Categories/CategoryEntries; Category detail shell Back returns Home at route month; Accounts/Backup have shell Back; Add forms cancel/save use `goBack`/`returnFromForm`; Entry edit bottom action is Cancel; Entry save/remove targets category/list/Home as before; direct screen renders still navigate through fallbacks |
| Test setup | Stub `window.scrollTo` (jsdom has no implementation); call `resetNavigationMemory()` after each test; keep unique DB names and existing async timeout |
| Existing suites | All ledger, domain, backup, and screen behavior tests pass; no data or backup expectations change |

No test uses the real ledger or `.scratch/` data; tests use fresh in-memory
Dexie databases and synthetic values.

## Decision log

| Decision | Choice | Reversibility |
|---|---|---|
| Main navigation | Fixed bottom bar on phone; static top row on wide | High; layout only |
| Bar items | Home · Income · Add expense · Transfers · Accounts, scope-fixed order | Medium; navigation surface |
| Active section | Home for category detail; none + More active on Categories/Backup | High |
| Add action | Centre Add expense always starts an expense; no chooser | High |
| Management | Categories and Backup under a small More dialog | High |
| Old Menu | Deleted; More replaces it | High |
| History model | `pushState`/`replaceState` + `appNav.depth/from`; `app:navigate` event | High; session/history only |
| Back ownership | Shell top Back for non-main screens; screen Back buttons removed | High |
| Form returns | `goBack` for cancel; `returnFromForm` for save/remove | High |
| Home month | Module-level session memory; hash remains source of truth | High |
| Scroll memory | Module-level Map keyed by canonical hash; `useLayoutEffect` | High |
| More history | Push preserves `appNav`; close restores base state; Back closes | High |
| Entry edit bottom action | Back → Cancel | High |
| Wider screens | Same DOM; CSS static top bar + popover | High |
| Storage / backup | No schema or backup change | High |
| Visual restyle / copy cleanup | Deferred out of this slice | Scope-fixed |

## Wayfinder check

The destination is unchanged: the user can use the app as their only ledger,
record movements in seconds, see this month by category, trust the number,
compare targets, and keep it safe. Slice 12 is the next movement from the
2026-12-30 UI reassessment: the ledger is complete, and the owner's friction is
navigation and lost place, not missing data.

The scope fixed the navigation surface, the fallback rules, and the boundaries
(no visual restyle, no content cleanup, no data/backup change). This
architecture introduces no new fog or ticket-sized question beyond the
implementation decisions recorded above. The only compatibility surface is
browser history state, which is local, optional, and reset on reload; it does
not affect stored data or backups.

## Domain-model check

No new domain term. `CONTEXT.md` already defines Account, Entry, Expense,
Income, Transfer, Category, Balance, Spending, Monthly target, Target
progress, and Backup. "Tab bar", "More", "top row", "back", "scroll place",
and "remembered month" are UI descriptions, not ledger concepts. No ADR is
warranted: the scope and architecture settle a reversible navigation change,
and no stored shape or compatibility boundary moves.
