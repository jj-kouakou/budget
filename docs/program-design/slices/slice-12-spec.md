# Slice 12 Program Design Spec — Visible phone navigation and remembered place

- **Gate:** Slice Program Design (workflow step 5).
- **Status:** program design decided 2026-12-30; built and reviewed
  2026-12-30; closed out 2026-12-30; deployed 2026-12-30.
- **Sources:** `docs/product/slices/slice-12-scope.md`,
  `docs/architecture/slices/slice-12-architecture.md`,
  `docs/agents/slice-12-architecture-handoff.md`,
  `docs/architecture/north-star.md`, `CONTEXT.md`, and the current `src/` code.
- **Endpoints:** none. The app is static files plus IndexedDB; `Ledger` is the
  whole application API. This slice adds no route, no network call, and no
  server-side validation.
- **Prototype:** none. The navigation surface is a conventional five-item bar
  plus a two-item dialog; the only layout risk is the 320px bar, covered by the
  explicit grid contract in §6.7 and the manual verification in §9. No new
  interaction state machine needed a throwaway prototype.

---

## 1. Problem Statement

The ledger is complete and live, but its phone navigation hides the main
screens behind a modal Menu and forgets where the owner was. Moving from Home
to Income, Transfers, or Accounts takes two taps through a menu that closes
after every pick; returning takes another two. Back from Income lands on
today’s month instead of the month being viewed, returning to a list loses the
place in it, and Accounts and Backup have no way back at all.

This slice changes how the owner moves between screens. It does not change
what the screens show or what the ledger holds. Every main destination becomes
visible and one tap away, the current destination is marked, Categories and
Backup live under a small More control, and returning keeps the screen, month,
and list place the owner left.

## 2. Solution

Replace slice 9’s action bar and modal Menu with:

1. A fixed bottom navigation bar on phone showing **Home · Income · Add
   expense · Transfers · Accounts**, with the active main section marked and
   announced.
2. A shared top row with **Back** on screens that have a parent and **More**
   opening a two-item dialog (**Categories**, **Backup**).
3. A navigation module that stores history depth/origin, uses real history
   Back when available, replaces with a fallback on deep links, remembers the
   Home month, and restores list scroll position.
4. Entry forms that hide the bar and More, keep a clear **Cancel**, and gain a
   top **Back**. Edit mode’s bottom **Back** becomes **Cancel**.

The `Route` union, all hash shapes, every screen’s content, all ledger data,
and backup schema 3 are unchanged.

## 3. User Stories

### See and reach the main screens directly

1. As a phone user, I want Home, Income, Add expense, Transfers, and Accounts
   visible at the bottom of every non-form screen, so that I can reach any of
   them in one tap.
2. As a phone user, I want the current main section clearly marked, so that I
   know where I am.
3. As a screen-reader user, I want the current destination announced and the
   bar named, so that location is not colour-only.
4. As a phone user, I want Add expense in the centre of the bar, so that the
   ten-second quick-add path stays one tap from every main screen.
5. As a phone user, I want tapping the tab I am already on to do nothing, so
   that repeated taps do not add history or reset my place.
6. As a phone user, I want Add expense to always start an expense, so that the
   quick-add path never becomes a chooser.

### Keep management reachable without mixing it into the bar

7. As a phone user, I want Categories and Backup under a small More control,
   so that they are reachable without crowding the five main items.
8. As a phone user, I want the More dialog to open and close predictably, with
   focus on Close, Escape/backdrop/phone Back closing it, and focus returning
   to More.
9. As a phone user, I want Categories and Backup to show More as active and
   have a clear way back, so that management screens are not dead ends.
10. As a phone user, I want the old modal Menu gone, so that main navigation is
    not hidden behind it.

### Return to the screen, month, and place I left

11. As a user, I want Back to return to the exact screen and month I came from,
    so that browsing November is not reset to today.
12. As a user, I want the phone’s Back gesture to behave the same way, so that
    it never drops me on today’s Home unexpectedly.
13. As a user, I want a list to keep my place when I open a detail and return,
    so that I do not have to find my row again.
14. As a user, I want Home to stay on the month I was viewing when I switch to
    another main section and come back in the same session.
15. As a user, I want Cancelling an add or correction to return to the screen,
    month, and place I came from.
16. As a user, I want Saving or removing an entry to return to the list I came
    from at the entry’s month, with my place kept, and to Home when a category
    list is now empty.
17. As a user, I want a deep link or reload on a detail screen to have a
    sensible Back fallback, so that I am never stuck.

### Keep entry forms focused

18. As a phone user, I want the bar and More hidden while adding or correcting
    an entry, so that the form is focused and Save is not crowded.
19. As a phone user, I want a top Back and a clear Cancel on entry forms, so
    that leaving without saving is obvious and consistent.
20. As a user, I want Cancel to leave the entry unchanged and return to my
    origin, and Save/Remove to follow the entry’s list rules.

### Keep everything else unchanged

21. As a user, I want Home’s headline, comparison, targets, and month controls
    unchanged, so that this slice changes navigation only.
22. As a user, I want Income, Transfers, Accounts, Categories, Backup, and
    category detail content unchanged apart from the navigation controls.
23. As a user, I want Income and Transfers to remain all-time lists, so that no
    new filter behavior is implied.
24. As a user, I want the ledger, balances, spending, categories, targets, and
    backup files unchanged, so that navigation cannot affect my data.
25. As a user, I want the app to keep working offline, so that navigation adds
    no network dependency.

### Accessibility, phone, and wider screens

26. As a phone user, I want all five bar items to fit at 320px with no
    horizontal scroll and targets of at least 44×44px.
27. As a keyboard user, I want visible focus on every bar/top-row/More control
    and Tab wrapping inside the More dialog.
28. As a dark-mode user, I want bar, top-row, active, and More contrast
    preserved.
29. As a reduced-motion user, I want no More transition.
30. As a wider-screen user, I want the same column to keep working with a
    static top bar and a More popover, not a second layout.

## 4. Seams and Call Stacks

### 4.1 Seams

| Module | Responsibility in this slice |
|---|---|
| `app/router.ts` | Keeps `Route`, `parseHash`, `routeToHash`; exports `NAVIGATE_EVENT`; `useHashRoute` listens to `hashchange`, `popstate`, `app:navigate` and skips same-hash updates; `navigate` is removed from this module. |
| `app/navigation.ts` (new) | Owns `navigate`, `goBack`, `returnFromForm`, Home month memory, scroll memory, route metadata (`mainSectionFor`, `isFormRoute`, `backFallbackFor`, `homeTabRoute`), `pushMoreMenuEntry`, and `resetNavigationMemory`. Only module reading/writing `history.state` for app navigation and calling `history.back()`. |
| `app/AppNavBar.tsx` (new) | Presentational five-item bar: labels, order, `aria-current`, Add action, `onSelect`. No history or route parsing. |
| `app/MoreMenu.tsx` (new) | Presentational two-item dialog: heading, Close, Categories, Backup, dialog semantics, `onClose`/`onSelect`. Replaces `app/AppMenu.tsx`, which is deleted. |
| `app/AppShell.tsx` | Renders nav bar, top row, More state/backdrop/focus/scroll lock, scroll restoration hook, Home month effect. Calls navigation helpers; does not read the ledger. |
| `app/App.tsx` | Imports `navigate` from `navigation`; route switch and zero-account gate unchanged. |
| `app/screens/*` | Import `navigate`/`goBack`/`returnFromForm` from `navigation`; remove old bottom Back buttons; entry screens use `goBack`/`returnFromForm`; edit bottom Back label becomes Cancel. |
| `app/entryEditor.tsx` | Edit-mode bottom action label changes from `Back` to `Cancel`; behavior (`onCancel(entry)`) unchanged. |
| `styles.css` | Removes `.app-bar*`/`.app-menu*`; adds `.app-nav*`, `.app-topbar*`, `.more-menu*`, active `aria-current` style; keeps phone/wide breakpoint at `48rem`. |
| `src/test/setup.ts` | Stubs `window.scrollTo`; resets navigation memory after each test. |
| `src/app/navigation.test.ts` (new) | Unit coverage for navigation module. |
| `src/app/App.test.tsx` | Rewrites shell/menu tests for bar, top row, More, remembered place. |
| Screen tests | Remove old bottom Back assertions; update entry edit Back→Cancel and navigation callbacks. |

No `data/`, `domain/`, `Ledger`, backup, Dexie, or `Settings` change. No new
dependency. `Ledger` remains the single persistence seam.

### 4.2 Navigate from the bar or a tab

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user taps a bar button | `AppNavBar.onSelect(target)` | `target` is `'home' \| 'income' \| 'transfers' \| 'accounts' \| 'add'`. |
| 2 | bar | `AppShell.selectNav(target)` | Routes selection. |
| 3 | `selectNav` | `navigate(route)` | Push history with depth/origin; dispatch `app:navigate`. |
| 4 | `navigate` | `window.history.pushState(...)` | `{ appNav: { depth: depth + 1, from: routeToHash(parseHash(window.location.hash)) } }`, URL `routeToHash(route)`. |
| 5 | `navigate` | `window.dispatchEvent(new Event(NAVIGATE_EVENT))` | `useHashRoute` parses the new hash and rerenders `App`. |
| 6 | `App` | screen switch | New screen renders; `AppShell` scroll hook restores saved place or top. |

`selectNav` exact rules:

- `add` → `navigate({ name: 'add' })`.
- `home` → `const next = homeTabRoute(route); if (next !== null) navigate(next);`
  - `route.name === 'home'` → `null` (no-op).
  - `route.name === 'category'` → `{ home, month: route.month }`.
  - anything else → `{ home, month: homeMonthForTab() }`.
- `income` / `transfers` / `accounts` → if `route.name === target`, no-op;
  otherwise `navigate({ name: target })` (use an explicit switch so TypeScript
  narrows each route shape).

Same-hash `navigate` returns before touching history or dispatching an event.

### 4.3 Top Back and screen Back

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user taps top Back | `AppShell` button | `goBack(backFallbackFor(route))`. |
| 2 | `goBack` | `readHistoryState()` | Read `appNav.depth`; missing/malformed → `0`. |
| 3a | depth > 0 | `window.history.back()` | Browser returns to previous entry, preserving hash/month and firing `popstate`/`hashchange`. |
| 3b | depth === 0 | `navigate(fallback, { replace: true })` | Deep-link/reload dead end replaced with fallback; no extra entry. |
| 4 | browser back | `useHashRoute` + `AppShell` scroll hook | Route updates; previous list scroll restored. |

Screen Cancel calls `goBack` with the screen’s fallback. Removed-entity buttons
(`Go home`, `Back to income`, `Back to transfers`) call `goBack` through
`onNotFoundBack`/`onBack`.

### 4.4 Save, cancel, and remove from an entry form

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1a | user taps Cancel / top Back | screen callback | `goBack(fallback)`: history Back when possible, else replace fallback. |
| 1b | user saves or removes | screen callback | `returnFromForm(target)`. |
| 2 | `returnFromForm` | `readHistoryState()` + `routeToHash(target)` | If `depth > 0` and `from === targetHash` → `window.history.back()`; else `navigate(target, { replace: true })`. |
| 3 | target equals origin | `history.back()` | Origin list is revealed with updated live data and restored scroll; no duplicate entry. |
| 4 | target differs | `navigate(..., { replace: true })` | Form entry becomes the target list; Back from it returns to the origin entry. |

Screen callbacks are fixed in §6.5. The top Back on `entry` uses the generic
Home fallback; normal paths use history and return to the exact list.

### 4.5 Open and close the More dialog

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user taps More | `AppShell.openMore` | Guard if already open. |
| 2 | `openMore` | `pushMoreMenuEntry()` | Save current `history.state`; `pushState({ ...base, moreMenu: true }, '')`; returns a restore closure. |
| 3 | `openMore` | state/effects | `moreOpen = true`; lock body scroll; focus Close button. |
| 4a | item selected | `AppShell.selectMore(route)` | `closeMore()` (restores base state), then `navigate(route)`. |
| 4b | Close/Escape/backdrop | `closeMore()` | Restore base state if current state still has `moreMenu: true`; unlock; focus More; closed. |
| 4c | phone Back | `popstate` listener | Browser already popped to base entry; `closeMore({ fromPopState: true })` skips replaceState; unlock; focus More; closed. |
| 4d | route changes externally | route effect | `closeMore()`; if current state no longer has `moreMenu`, restore closure does nothing; dialog closes. |

`pushMoreMenuEntry()` preserves `appNav` because it spreads the base state.
`moreMenu` is transient and never survives a navigation or a normal close.

### 4.6 Home tab month memory

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | route is `home` | `AppShell` effect | `rememberHomeMonth(route.month)` updates module memory. |
| 2 | user taps Home tab from Income/Transfers/Accounts/Categories/Backup | `homeTabRoute(route)` | Returns `{ home, month: homeMonthForTab() }` (remembered or current). |
| 3 | user taps Home tab from category detail | `homeTabRoute(route)` | Returns `{ home, month: route.month }`. |
| 4 | user taps Home tab while on Home | `homeTabRoute(route)` | `null`; no-op. |

History Back never depends on this memory: the previous hash already carries
its `m` parameter.

### 4.7 Scroll save and restore

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | `AppShell` renders | `useScrollRestoration(routeKey)` | `routeKey = routeToHash(route)`. |
| 2 | layout effect | read `scrollPositions.get(routeKey)` | First visit → `0`; returning → saved offset. |
| 3 | layout effect | `window.scrollTo(0, saved)` | Restore before paint. |
| 3a | layout effect | retry loop | If `saved` exceeds the current max scroll (content still loading), retry on rAF up to 20 attempts. |
| 4 | scroll event | listener | Record `latest = window.scrollY`; schedule one rAF to write the map. |
| 5 | route change/unmount | cleanup | Cancel pending frames; write `latest` to the old key; remove listener. |
| 6 | next route | layout effect | Restore its saved offset or top. |

`resetNavigationMemory()` clears the map and `lastHomeMonth`.

### 4.8 External hash changes and deep links

| Step | Caller | Effect |
|---|---|---|
| 1 | address bar / test sets `location.hash` | `hashchange` fires; `useHashRoute` parses; state is missing → depth 0. |
| 2 | user taps top Back | `goBack` sees depth 0 → replaces with route fallback. |
| 3 | browser Back/Forward | `popstate` fires; history state carries the target entry's depth/from; route updates. |
| 4 | More open + external hash change | `useHashRoute` updates; route effect closes More without overwriting the new entry's state. |

## 5. Data Contract

### 5.1 Route union — unchanged

```ts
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
```

`parseHash` and `routeToHash` keep their exact current behavior and hashes.
`NAVIGATE_EVENT = 'app:navigate'` is exported from `app/router.ts` so
`useHashRoute` and `navigation` share one event name without a cycle.

### 5.2 History state types and guards

```ts
export interface AppNavState {
  depth: number; // 0 for the entry the app first loaded on
  from?: string; // canonical hash of the previous app entry
}

export interface AppHistoryState {
  appNav?: AppNavState;
  moreMenu?: boolean;
}
```

`readHistoryState()` (internal):

- Non-object or null state → `{}`.
- `appNav` must be a non-null object; `depth` must be a non-negative safe
  integer, else `0`; `from` included only when a string.
- `moreMenu` included only when exactly `true`.
- Any malformed field is dropped, never thrown.

### 5.3 `app/navigation.ts` API

```ts
import { useLayoutEffect } from 'react';
import type { MonthKey } from '../domain/types';
import { monthOf, todayLocalDate } from '../domain/calendar';
import {
  NAVIGATE_EVENT,
  parseHash,
  routeToHash,
  type Route,
} from './router';

export type MainSection = 'home' | 'income' | 'transfers' | 'accounts';
export type NavTarget = MainSection | 'add';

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

export function pushMoreMenuEntry(): () => void;

export function useScrollRestoration(routeKey: string): void;
export function resetNavigationMemory(): void;
```

#### `navigate`

```ts
export function navigate(
  route: Route,
  options?: { replace?: boolean },
): void {
  const hash = routeToHash(route);
  if (hash === window.location.hash) return;
  const current = routeToHash(parseHash(window.location.hash));

  const state = readHistoryState();
  const depth = state.appNav?.depth ?? 0;

  if (options?.replace) {
    const next: AppHistoryState = {
      appNav: {
        depth,
        ...(state.appNav?.from !== undefined
          ? { from: state.appNav.from }
          : {}),
      },
    };
    window.history.replaceState(next, '', hash);
  } else {
    const next: AppHistoryState = {
      appNav: { depth: depth + 1, from: current },
    };
    window.history.pushState(next, '', hash);
  }
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}
```

- No `window.location.hash =` or `window.location.replace()` remains.
- Replace drops any transient `moreMenu` flag and preserves `depth` and `from`.
- Same raw current hash → no history entry, no event; non-canonical hashes
  such as `#/` still normalize when navigating to Home.

#### `goBack` and `returnFromForm`

```ts
export function goBack(fallback: Route): void {
  if ((readHistoryState().appNav?.depth ?? 0) > 0) {
    window.history.back();
    return;
  }
  navigate(fallback, { replace: true });
}

export function returnFromForm(target: Route): void {
  const state = readHistoryState();
  const targetHash = routeToHash(target);
  if (
    (state.appNav?.depth ?? 0) > 0 &&
    state.appNav?.from === targetHash
  ) {
    window.history.back();
    return;
  }
  navigate(target, { replace: true });
}
```

#### Home month memory

```ts
let lastHomeMonth: MonthKey | undefined;

export function rememberHomeMonth(month: MonthKey): void {
  lastHomeMonth = month;
}

export function homeMonthForTab(): MonthKey {
  return lastHomeMonth ?? monthOf(todayLocalDate());
}

export function homeTabRoute(current: Route): Route | null {
  if (current.name === 'home') return null;
  if (current.name === 'category') {
    return { name: 'home', month: current.month };
  }
  return { name: 'home', month: homeMonthForTab() };
}
```

#### Route metadata

```ts
export function isFormRoute(route: Route): boolean {
  return (
    route.name === 'add' ||
    route.name === 'add-income' ||
    route.name === 'add-transfer' ||
    route.name === 'entry'
  );
}

export function mainSectionFor(route: Route): MainSection | null {
  switch (route.name) {
    case 'home':
    case 'category':
      return 'home';
    case 'income':
      return 'income';
    case 'transfers':
      return 'transfers';
    case 'accounts':
      return 'accounts';
    default:
      return null;
  }
}

export function backFallbackFor(route: Route): Route | null {
  switch (route.name) {
    case 'category':
      return { name: 'home', month: route.month };
    case 'categories':
    case 'backup':
    case 'add':
    case 'entry':
      return { name: 'home', month: homeMonthForTab() };
    case 'add-income':
      return { name: 'income' };
    case 'add-transfer':
      return { name: 'transfers' };
    default:
      return null;
  }
}
```

Exact metadata table:

| Route | `isFormRoute` | `mainSectionFor` | `backFallbackFor` |
|---|---|---|---|
| `home` | false | `home` | `null` |
| `category` | false | `home` | `{ home, month: route.month }` |
| `income` | false | `income` | `null` |
| `transfers` | false | `transfers` | `null` |
| `accounts` | false | `accounts` | `null` |
| `categories` | false | `null` | `{ home, month: homeMonthForTab() }` |
| `backup` | false | `null` | `{ home, month: homeMonthForTab() }` |
| `add` | true | `null` | `{ home, month: homeMonthForTab() }` |
| `add-income` | true | `null` | `{ income }` |
| `add-transfer` | true | `null` | `{ transfers }` |
| `entry` | true | `null` | `{ home, month: homeMonthForTab() }` |

#### More history helper

```ts
export function pushMoreMenuEntry(): () => void {
  const baseState = window.history.state;
  const baseRecord =
    typeof baseState === 'object' && baseState !== null ? baseState : {};
  window.history.pushState({ ...baseRecord, moreMenu: true }, '');

  return () => {
    const current = window.history.state;
    if (
      typeof current === 'object' &&
      current !== null &&
      (current as { moreMenu?: unknown }).moreMenu === true
    ) {
      window.history.replaceState(baseState, '');
    }
  };
}
```

- The returned closure restores the exact base state, preserving `appNav`.
- If the current entry is no longer the pushed More entry (external hash
  change), the closure does nothing.
- `AppShell` stores the closure in a ref and calls it only on a normal close;
  a `popstate` close skips it because the browser already restored the entry.

#### Scroll memory

```ts
const scrollPositions = new Map<string, number>();

export function useScrollRestoration(routeKey: string): void {
  useLayoutEffect(() => {
    const saved = scrollPositions.get(routeKey) ?? 0;
    let latest = saved;
    let frame = 0;
    let restoreFrame = 0;
    let restoreAttempts = 0;

    const restore = () => {
      window.scrollTo(0, saved);
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (saved > maxScroll && restoreAttempts < 20) {
        restoreAttempts += 1;
        restoreFrame = window.requestAnimationFrame(restore);
      } else {
        restoreFrame = 0;
      }
    };

    restore();

    const onScroll = () => {
      latest = window.scrollY;
      if (frame !== 0) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        scrollPositions.set(routeKey, latest);
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      if (restoreFrame !== 0) window.cancelAnimationFrame(restoreFrame);
      scrollPositions.set(routeKey, latest);
      window.removeEventListener('scroll', onScroll);
    };
  }, [routeKey]);
}

export function resetNavigationMemory(): void {
  lastHomeMonth = undefined;
  scrollPositions.clear();
}
```

### 5.4 Router changes

`app/router.ts`:

- Keeps `Route`, `parseHash`, `routeToHash`.
- Exports `NAVIGATE_EVENT = 'app:navigate' as const`.
- Removes `navigate` (moved to `navigation.ts`).
- `useHashRoute`:

```ts
export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  const lastHashRef = useRef(window.location.hash);

  useEffect(() => {
    const update = () => {
      if (window.location.hash === lastHashRef.current) return;
      lastHashRef.current = window.location.hash;
      setRoute(parseHash(window.location.hash));
    };
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    window.addEventListener(NAVIGATE_EVENT, update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
      window.removeEventListener(NAVIGATE_EVENT, update);
    };
  }, []);

  return route;
}
```

`useHashRoute` ignores same-hash events, so More-menu history entries (same
URL) do not rerender the screen.

### 5.5 No data changes

- No `Ledger` method, `Settings` field, Dexie table/index/version, category,
  entry, account, target, or backup change.
- `SCHEMA_VERSION` stays `1`; `BACKUP_SCHEMA_VERSION` stays `3`.
- History state, Home month memory, and scroll memory are never serialized to
  the ledger or backup.

## 6. UI Contract

### 6.1 `AppShell` structure

```tsx
export function AppShell({
  route,
  children,
}: {
  route: Route;
  children: ReactNode;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreMoreRef = useRef<(() => void) | null>(null);

  const routeKey = routeToHash(route);
  const showNav = !isFormRoute(route);
  const showMore = !isFormRoute(route);
  const activeSection = mainSectionFor(route);
  const moreActive =
    route.name === 'categories' || route.name === 'backup';
  const backFallback = backFallbackFor(route);

  useScrollRestoration(routeKey);
  useEffect(() => {
    if (route.name === 'home') rememberHomeMonth(route.month);
  }, [route]);

  function openMore() {
    if (moreOpen) return;
    restoreMoreRef.current = pushMoreMenuEntry();
    setMoreOpen(true);
  }

  function closeMore(options?: { fromPopState?: boolean }) {
    if (!moreOpen) return;
    if (!options?.fromPopState) {
      restoreMoreRef.current?.();
    }
    restoreMoreRef.current = null;
    setMoreOpen(false);
    moreTriggerRef.current?.focus();
  }

  function selectMore(target: Route) {
    closeMore();
    navigate(target);
  }

  function selectNav(target: NavTarget) {
    if (target === 'add') {
      navigate({ name: 'add' });
      return;
    }
    if (target === 'home') {
      const next = homeTabRoute(route);
      if (next !== null) navigate(next);
      return;
    }
    if (route.name === target) return;
    if (target === 'income') navigate({ name: 'income' });
    else if (target === 'transfers') navigate({ name: 'transfers' });
    else navigate({ name: 'accounts' });
  }

  // Effects: body scroll lock + focus Close when moreOpen; popstate listener
  // closes with { fromPopState: true }; route effect calls closeMore().

  return (
    <div className={showNav ? 'app-shell app-shell--with-nav' : 'app-shell'}>
      {showNav ? (
        <AppNavBar current={activeSection} onSelect={selectNav} />
      ) : null}
      <header className="app-topbar">
        <div className="app-topbar-back">
          {backFallback !== null ? (
            <button
              type="button"
              className="app-back"
              onClick={() => goBack(backFallback)}
            >
              Back
            </button>
          ) : null}
        </div>
        <div className="app-topbar-more">
          {showMore ? (
            <button
              ref={moreTriggerRef}
              type="button"
              className="app-more"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              aria-controls="more-menu"
              aria-current={moreActive ? 'page' : undefined}
              onClick={moreOpen ? () => closeMore() : openMore}
            >
              More
            </button>
          ) : null}
        </div>
        {moreOpen ? (
          <>
            <div
              className="more-menu-backdrop"
              onClick={() => closeMore()}
              aria-hidden="true"
            />
            <MoreMenu
              onClose={() => closeMore()}
              onSelect={selectMore}
              closeRef={closeRef}
              dialogRef={dialogRef}
              onKeyDown={handleDialogKeyDown}
            />
          </>
        ) : null}
      </header>
      <main className="app-content">{children}</main>
    </div>
  );
}
```

`handleDialogKeyDown` matches slice 9: Escape calls `closeMore()`; Tab and
Shift+Tab wrap among enabled buttons in the dialog.

Effects:

- When `moreOpen`: save `document.body.style.overflow`, set `hidden`, focus
  `closeRef.current`, restore overflow on cleanup.
- When `moreOpen`: add `popstate` listener that calls
  `closeMore({ fromPopState: true })`.
- On `route.name` change: call `closeMore()` as a safety net.

### 6.2 `AppNavBar`

```tsx
export function AppNavBar({
  current,
  onSelect,
}: {
  current: MainSection | null;
  onSelect: (target: NavTarget) => void;
}) {
  return (
    <nav className="app-nav" aria-label="Main">
      <div className="app-nav-inner">
        <button
          type="button"
          aria-current={current === 'home' ? 'page' : undefined}
          onClick={() => onSelect('home')}
        >
          Home
        </button>
        <button
          type="button"
          aria-current={current === 'income' ? 'page' : undefined}
          onClick={() => onSelect('income')}
        >
          Income
        </button>
        <button
          type="button"
          className="button-primary app-nav-add"
          onClick={() => onSelect('add')}
        >
          Add expense
        </button>
        <button
          type="button"
          aria-current={current === 'transfers' ? 'page' : undefined}
          onClick={() => onSelect('transfers')}
        >
          Transfers
        </button>
        <button
          type="button"
          aria-current={current === 'accounts' ? 'page' : undefined}
          onClick={() => onSelect('accounts')}
        >
          Accounts
        </button>
      </div>
    </nav>
  );
}
```

- Order and visible labels are exact: **Home, Income, Add expense, Transfers,
  Accounts**.
- Add expense never has `aria-current`.
- `current === null` on Categories/Backup: no main tab is current.
- Each button has `type="button"` and at least 44×44px.

### 6.3 Top row

- Rendered on every route.
- Back is a button with visible text/accessible name **Back**, calling
  `goBack(backFallback)`.
- More is a button with visible text/accessible name **More** on every
  non-form route, including Categories/Backup; hidden on `add`, `add-income`,
  `add-transfer`, and `entry`.
- More attributes: `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls=
  "more-menu"`, and `aria-current="page"` only on Categories/Backup.
- Entry forms show top Back only; no More and no bar.

### 6.4 `MoreMenu`

```tsx
export function MoreMenu({
  onClose,
  onSelect,
  closeRef,
  dialogRef,
  onKeyDown,
}: {
  onClose: () => void;
  onSelect: (route: Route) => void;
  closeRef: RefObject<HTMLButtonElement | null>;
  dialogRef: RefObject<HTMLDivElement | null>;
  onKeyDown: KeyboardEventHandler<HTMLDivElement>;
}) {
  return (
    <div
      id="more-menu"
      className="more-menu"
      role="dialog"
      aria-modal="true"
      aria-labelledby="more-menu-title"
      ref={dialogRef}
      onKeyDown={onKeyDown}
    >
      <div className="more-menu-header">
        <h2 id="more-menu-title">More</h2>
        <button type="button" ref={closeRef} onClick={onClose}>
          Close
        </button>
      </div>
      <ul>
        <li>
          <button
            type="button"
            onClick={() => onSelect({ name: 'categories' })}
          >
            Categories
          </button>
        </li>
        <li>
          <button
            type="button"
            onClick={() => onSelect({ name: 'backup' })}
          >
            Backup
          </button>
        </li>
      </ul>
    </div>
  );
}
```

Focus order on open: Close → Categories → Backup; Tab wraps from Backup to
Close; Shift+Tab wraps from Close to Backup. Focus returns to More on every
close path (Close, Escape, backdrop, phone Back, item selection).

### 6.5 Screen changes

| Screen | Exact change |
|---|---|
| `IncomeScreen` | Remove the bottom `<div className="actions">…Back…</div>` block and the now-unused `monthOf`/`todayLocalDate` import. Import `navigate` from `../navigation`. |
| `TransfersScreen` | Remove the bottom Back block and unused calendar import. Import `navigate` from `../navigation`. |
| `CategoriesScreen` | Remove the bottom Back block and unused calendar import. Import `navigate` from `../navigation`. |
| `CategoryEntriesScreen` | Remove the bottom Back block. Import `navigate` from `../navigation`. |
| `BackupScreen` | Content unchanged; import `navigate` from `../navigation`. Shell adds top Back. |
| `AccountsScreen` | Content unchanged, including `Start logging` and `Restore from backup`; import `navigate` from `../navigation`. |
| `HomeScreen` | Content unchanged; import `navigate` from `../navigation`. |
| `AddExpenseScreen` | Import `goBack`, `homeMonthForTab`, `returnFromForm` from `../navigation`. `onSaved={(entry) => returnFromForm({ name: 'home', month: monthOf(entry.date) })}`; `onCancel` and `onNotFoundBack` → `goBack({ name: 'home', month: homeMonthForTab() })`. Remove unused `todayLocalDate` import. |
| `AddIncomeScreen` | `onSaved={() => returnFromForm({ name: 'income' })}`; `onCancel` and `onNotFoundBack` → `goBack({ name: 'income' })`. |
| `AddTransferScreen` | `onSaved={() => returnFromForm({ name: 'transfers' })}`; `onCancel` and `onNotFoundBack` → `goBack({ name: 'transfers' })`. |
| `EntryEditorScreen` | `const goHome = () => goBack({ name: 'home', month: homeMonthForTab() });` Missing/opening/not-found use `goHome`. Expense: `onSaved` → `returnFromForm({ name: 'category', month: monthOf(saved.date), categoryId: saved.categoryId ?? UNCATEGORIZED_CATEGORY_ID })`; `onRemoved` computes remaining rows then `returnFromForm(remaining.rows.length === 0 ? { name: 'home', month } : { name: 'category', month, categoryId })`; `onCancel(current)` → if `current === null` `goBack({ name: 'home', month: homeMonthForTab() })`, else `goBack({ name: 'category', month: monthOf(current.date), categoryId: current.categoryId ?? UNCATEGORIZED_CATEGORY_ID })`. Income: `onSaved`/`onRemoved` → `returnFromForm({ name: 'income' })`; `onCancel`/`onNotFoundBack` → `goBack({ name: 'income' })`. Transfer: `onSaved`/`onRemoved` → `returnFromForm({ name: 'transfers' })`; `onCancel`/`onNotFoundBack` → `goBack({ name: 'transfers' })`. |
| `entryEditor.tsx` | Edit-mode bottom button label changes from `Back` to `Cancel`; `onClick={() => onCancel(entry)}` unchanged. Add-mode already `Cancel`. |
| `App.tsx` | Import `navigate` from `./navigation`; `useHashRoute` stays from `./router`. Gate/route switch unchanged. |
| All screens | Import path `../router` → `../navigation` for `navigate` only. |

`EntryEditor` NotFound/EntryGone buttons keep their existing labels (`Go home`,
`Back to income`, `Back to transfers`) and call the passed callbacks, which now
use `goBack`.

### 6.6 Labels and copy

| Context | Exact copy |
|---|---|
| Bar nav accessible name | `Main` |
| Bar labels, in order | `Home`, `Income`, `Add expense`, `Transfers`, `Accounts` |
| Active main/More state | `aria-current="page"` (no extra visible text) |
| Top Back button | `Back` |
| Top More button | `More` |
| More dialog title | `More` |
| More dialog close | `Close` |
| More dialog items, in order | `Categories`, `Backup` |
| Entry edit bottom action | `Cancel` (was `Back`) |
| Existing screen copy | unchanged |

### 6.7 Styling contract

Classes:

| Class | Purpose |
|---|---|
| `.app-shell` | Wrapper |
| `.app-shell--with-nav` | Phone bottom padding `calc(4.75rem + env(safe-area-inset-bottom))`; removed at `≥48rem` |
| `.app-nav` | Fixed bottom bar on phone; static top row at `≥48rem` |
| `.app-nav-inner` | Grid of five items, max-width `32rem`, margin auto, padding |
| `.app-nav-add` | Primary Add expense button; centre column |
| `.app-topbar` | Back/More row; flex space-between; `position: relative` |
| `.app-topbar-back`, `.app-topbar-more` | Left/right slots |
| `.app-back`, `.app-more` | Top-row buttons; ≥44×44px |
| `.more-menu-backdrop` | Fixed full-screen backdrop, z-index 25 |
| `.more-menu` | Bottom sheet on phone, popover at `≥48rem`; z-index 30 |
| `.more-menu-header` | Title + Close |

Phone bar CSS contract:

```css
.app-nav {
  position: fixed;
  inset: auto 0 0 0;
  z-index: 20;
  border-top: 1px solid #cbd5e1;
  background: #f8fafc;
  padding-bottom: env(safe-area-inset-bottom);
}

.app-nav-inner {
  display: grid;
  grid-template-columns: 1fr 1fr 1.25fr 1.15fr 1fr;
  gap: 0.125rem;
  max-width: 32rem;
  margin: 0 auto;
  padding: 0.4rem 0.125rem;
}

.app-nav button {
  min-width: 0;
  min-height: 44px;
  padding: 0.35rem 0.125rem;
  font-size: 0.75rem;
  line-height: 1.15;
  text-align: center;
  overflow-wrap: anywhere;
}

.app-nav button[aria-current='page'],
.app-more[aria-current='page'] {
  background: #e2e8f0;
  border-color: #94a3b8;
  font-weight: 700;
}

@media (max-width: 22rem) {
  .app-nav button {
    font-size: 0.7rem;
  }
}
```

- Active state has a non-colour cue (`font-weight: 700`) plus `aria-current`;
  Add expense uses `.button-primary` and never gets the active selector.
- Dark mode: `.app-nav` background `#0f172a`, border `#334155`; active nav/More
  background `#334155`, border `#94a3b8`, text `#f8fafc`.
- At `≥48rem`: `.app-shell--with-nav { padding-bottom: 0; }`; `.app-nav {
  position: static; border-top: 0; border-bottom: 1px solid #cbd5e1;
  background: transparent; padding-bottom: 0; }`. DOM order is nav, topbar,
  main, so the nav is a static top row, then the Back/More row, then content.
- `.app-topbar { position: relative; display: flex; align-items: center;
  justify-content: space-between; gap: 0.5rem; min-height: 44px; }`.
- `.more-menu` mirrors slice 9's menu geometry: fixed bottom sheet on phone
  (max-height `80vh`, scrollable, rounded top corners); at `≥48rem` absolute
  `top: 100%; right: 0; width: 18rem; max-height: 70vh; border; border-radius;
  box-shadow`. The backdrop is `position: fixed`.
- Reduced motion: only transition on `.more-menu` inside
  `@media (prefers-reduced-motion: no-preference)`.
- No `#root` max-width change, no sidebar, no second column.
- 320px: the five-column grid with `min-width: 0` and wrapping labels fits
  without horizontal scroll; Add expense may wrap to two lines; all targets
  remain ≥44×44px.

## 7. Edge Cases

| Case | Result |
|---|---|
| Fresh load at `#/` | Home current month; bar shows five items with Home active; More visible; no Back; depth 0 |
| Bar on `#/category?m=2026-11&c=…` | Bar visible; Home active; Back and More visible |
| Bar on `#/income`, `#/transfers`, `#/accounts` | Bar visible; that tab active; More visible; no Back |
| Bar on `#/categories`, `#/backup` | Bar visible; no main tab active; More active/current; Back visible |
| Form routes `#/add`, `#/add/income`, `#/add/transfer`, `#/entry/:id` | Bar and More hidden; top Back visible; form Save/Cancel visible |
| Tap active main tab | No history entry, no event, no scroll reset |
| Tap Home from Income after viewing Home November | Home November; Home active |
| Tap Home from category detail at November | Home November |
| Tap Income from Home | Income; one tap; Home November remembered |
| Tap Add expense from any bar-visible route | `#/add`; origin recorded in history `from` |
| Tap Categories/Backup from More | Dialog closes; navigates once; More active/current |
| More open + phone Back | Dialog closes; current hash/screen stays; focus More; base state restored |
| More open + Escape/Close/backdrop | Dialog closes; focus More; base state restored |
| More open + item select | Closes first, then navigates; no extra history entry |
| More open + external hash change | Dialog closes; new route renders; new entry state not overwritten |
| Top Back on category detail | Returns origin if history exists; else replaces Home at route month |
| Top Back on Categories/Backup | Returns origin if history exists; else replaces Home at remembered/current month |
| Top Back on add form | Returns origin if history exists; else replaces Home/Income/Transfers fallback |
| Top Back on entry edit | Returns origin if history exists; else replaces Home at remembered/current month |
| Bottom Cancel on add form | Same as top Back for normal paths; leaves entry unchanged |
| Bottom Cancel on entry edit | Label Cancel; leaves entry unchanged; returns origin/fallback |
| Expense correction saved unchanged | `returnFromForm` sees target = `from` → history Back to category; no duplicate entry |
| Expense correction saved with new date/category | Form entry replaced by target category detail at saved month; Back returns origin category |
| Remove last entry in category | Targets Home at removed entry’s month; replaces form; existing empty-list behavior |
| Add expense from Income tab, Cancel | Returns Income; scroll restored |
| Add expense from Income tab, Save | Form replaced by Home at entry month; Back from Home returns Income |
| Add expense from Home November, backdated October | Home October; Back returns Home November |
| Add income/transfer save/cancel | Returns Income/Transfers; origin preserved on cancel |
| Home November → Income → Back gesture | Home November; scroll restored |
| Home November → category → entry → Back gesture | Category November; scroll restored |
| Scroll position after list shrinks | Restored offset clamps to new maximum; no error |
| Deep link to `#/category?m=2026-11&c=…` | Back replaces Home November |
| Deep link to `#/backup` | Back replaces Home remembered/current |
| Deep link to `#/add` | Back replaces Home remembered/current |
| Deep link to `#/add-income` / `#/add-transfer` | Back replaces Income / Transfers |
| Deep link to `#/entry/:id` | Top Back replaces Home remembered/current; bottom Cancel kind fallback |
| External hash assignment | `hashchange` updates route; missing state treated as depth 0 |
| Reload on detail route | Route parsed from hash; scroll/Home month memory reset; Back uses fallback |
| Zero accounts | Gate forces Accounts; bar visible; Home/Income/Transfers/Add expense redirect back to Accounts; Backup reachable via More/Restore |
| Restore backup | Existing Home/Accounts navigation; ledger replaced; navigation memory unchanged |
| 320px width | Five bar items fit; no horizontal scroll; labels wrap; targets ≥44px |
| `48rem` boundary | Bar becomes static top row; topbar below; More popover; no bottom padding |
| Reduced motion | No More transition |
| Dark mode | Bar/topbar/More contrast preserved |
| Offline | All behavior local; no network path |

## 8. Test Coverage Map

### 8.1 Test approach

- Test navigation through the public `app/navigation` module and rendered
  `App`, not private helpers or Dexie internals.
- Use real `BudgetDatabase` on `fake-indexeddb` with unique names and cleanup
  for App/screen tests; navigation unit tests need no database.
- Assert visible/accessible copy at the screen seam; assert history state and
  hashes at the navigation seam.
- Use known-good route literals (`#/?m=2026-11`, `#/income`, etc.); do not
  recompute expected hashes with the implementation under test.
- Keep existing ledger, domain, backup, and screen behavior tests green; update
  only shell/navigation expectations named below.

### 8.2 `src/app/router.test.ts`

Keep `parseHash` and `routeToHash` cases unchanged. Move `navigate` cases to
`navigation.test.ts`. `useHashRoute`:

1. Parses the current hash on mount.
2. Updates on `hashchange` (existing test).
3. Updates on `popstate` after the hash changes.
4. Updates on `app:navigate` after the hash changes.
5. Ignores an event when the hash is unchanged (returns the same route object /
   no rerender).
6. Direct `window.location.hash = …` plus `hashchange` still works.

### 8.3 `src/app/navigation.test.ts` (new)

`beforeEach`: `window.location.hash = ''`, `window.history.replaceState(null,
'')`, `resetNavigationMemory()`.

`navigate`:

1. Push sets the hash and state `{ appNav: { depth: 1, from: canonical initial
   hash } }`.
2. Push from depth 1 sets depth 2 and `from` to the previous canonical hash.
3. Replace sets the hash and keeps depth/from; drops `moreMenu`.
4. Same canonical hash is a no-op: no history length change, no `app:navigate`
   event.
5. Changing the hash dispatches one `app:navigate` event.
6. `window.location.replace` is not called; history `replaceState` is used.

`goBack`:

7. Depth > 0 calls `window.history.back()` and does not call `navigate`.
8. Depth 0 replaces with the fallback (hash updated; state depth 0; no push).
9. Missing/malformed history state is depth 0 and uses the fallback.

`returnFromForm`:

10. Depth > 0 and `from === routeToHash(target)` calls `history.back()`.
11. Depth > 0 and target differs replaces the current entry with target.
12. Depth 0 replaces with target (no back).

Home month memory:

13. Unset `homeMonthForTab()` returns the current month.
14. `rememberHomeMonth('2026-11')` makes `homeMonthForTab()` return `2026-11`.
15. `homeTabRoute` returns `null` on Home, category’s month on category detail,
    and remembered/current month on Income, Transfers, Accounts, Categories,
    Backup, and form routes.
16. `resetNavigationMemory()` clears the remembered month.

Route metadata:

17. `mainSectionFor` exact table for all 11 routes.
18. `isFormRoute` true only for add, add-income, add-transfer, entry.
19. `backFallbackFor` exact table for all 11 routes, including category month
    and form fallbacks.

More history:

20. `pushMoreMenuEntry()` pushes one entry with `moreMenu: true` while
    preserving `appNav`.
21. The returned closure restores the exact base state when the current entry
    still has `moreMenu: true`.
22. The closure does nothing when the current state no longer has `moreMenu`
    (external hash change).

Scroll memory:

23. First visit calls `scrollTo(0, 0)`.
24. A scroll event persists `window.scrollY` (with an immediate rAF stub);
    cleanup flushes the latest value.
25. Returning to the same key restores the saved offset; a different key
    starts at 0.
26. `resetNavigationMemory()` clears saved offsets.

### 8.4 `src/app/App.test.tsx` — shell, bar, top row, More, remembered place

Rewrite the old `App shell action bar`, `App menu`, and slice 09 menu tests as:

Bar and top row:

1. Home shows five bar buttons in order: Home, Income, Add expense, Transfers,
   Accounts; More is present; Back is absent.
2. Home and category detail mark Home `aria-current="page"`; Income, Transfers,
   and Accounts mark their own tab.
3. Categories and Backup mark no main tab current and mark More
   `aria-current="page"`.
4. The bar and More are hidden on `#/add`, `#/add/income`, `#/add/transfer`,
   and `#/entry/<id>`; top Back is present on all four.
5. The bar and More are present on category, income, transfers, accounts,
   categories, and backup.
6. Add expense navigates to `#/add` from every bar-visible route.
7. Tapping Income/Transfers/Accounts from Home navigates in one tap and updates
   the active tab.
8. Tapping the active tab does not add history and does not navigate.
9. The old Menu button and `app-menu` dialog are absent.

More dialog:

10. More opens a dialog with heading More and buttons Close, Categories, Backup
    in order; `aria-expanded="true"`; focus on Close.
11. Selecting Categories or Backup navigates once, closes the dialog, and
    shows the active More state on the destination.
12. Backdrop click closes and returns focus to More.
13. Escape closes and returns focus to More.
14. Close closes and returns focus to More.
15. Phone Back (`popstate`/`history.back()`) closes the dialog and keeps the
    current hash/screen.
16. Opening pushes one history entry with `moreMenu: true` preserving `appNav`;
    closing restores the base state with no `moreMenu`.
17. Trigger click while open closes without pushing a second entry.
18. Tab/Shift+Tab wraps between Close, Categories, and Backup.
19. External hash change closes the dialog and renders the new route without
    overwriting its state.

Remembered place and forms:

20. Home November → Income → browser Back returns Home November.
21. Home November → Income → Home tab returns Home November.
22. Home November → category November → entry → save unchanged → returns
    category November; top Back returns Home November.
23. Expense entry date changed to December → save → category December; top Back
    returns the origin category November.
24. Categories opened from Home November → top Back returns Home November.
25. Backup opened from Income → top Back returns Income.
26. Add expense from Income → Cancel returns Income.
27. Add expense from Income → Save goes Home at the entry’s month; browser Back
    returns Income (Home is a main tab with no top Back).
28. Add expense from Home November backdated October → Save goes Home October;
    browser Back returns Home November (Home is a main tab with no top Back).
29. Deep link `#/category?m=2026-11&c=…` → top Back goes Home November.
30. Deep link `#/backup` → top Back goes Home remembered/current.
31. Deep link `#/add` → top Back goes Home remembered/current.
32. Deep link `#/add-income` / `#/add-transfer` → top Back goes
    Income / Transfers.
33. Entry edit shows top Back and bottom Cancel; Cancel leaves the entry
    unchanged and returns origin.
34. Scroll restoration: with mocked `scrollTo`/`scrollY`, leaving Home and
    returning calls `scrollTo` with the saved offset; first visit uses 0.
35. Zero-account gate: Accounts renders with bar; Home/Add expense redirect back
    to Accounts; Backup remains reachable.
36. Restore backup flow still lands Home/Accounts as before.

Slice 09 acceptance tests:

37. Quick-add from the bar remembers the expense category and saves to Home.
    (When the origin hash was non-canonical such as `#/`, history Back returns
    that exact hash; the test starts at the canonical Home hash or accepts the
    origin hash.)
38. Bar remains after visiting Income; Home tab returns remembered month.
39. Add expense is reachable from `#/income`, `#/transfers`, `#/accounts`,
    `#/categories`, `#/backup`.
40. Form route hides bar/More and has no dialog.
41. Restore drops remembered categories (unchanged).

### 8.5 Screen tests

- `IncomeScreen.test.tsx`: remove the `Back` button existence and “navigates
  home on Back” tests. Existing list/empty/add tests stay green.
- `TransfersScreen.test.tsx`: remove the `Back` button existence and “returns
  home from Back” tests. Existing transfer tests stay green.
- `CategoriesScreen.test.tsx`: remove the “returns home for the current month
  from Back” test. Existing category tests stay green.
- `CategoryEntriesScreen.test.tsx`: remove the two Back-click tests; keep
  list/empty/target tests. Back is covered at App level.
- `EntryEditorScreen.test.tsx`:
  - Tests that click `Back` while editing switch to `Cancel` (the bottom action
    is now Cancel; top Back is also present in App renders).
  - Tests that click `Back` after returning to category detail still click the
    top shell Back (unique after the form closes).
  - Save/remove destination assertions stay the same hashes (now via
    `returnFromForm`).
- `AddExpenseScreen.test.tsx` / `AddIncomeScreen.test.tsx` /
  `AddTransferScreen.test.tsx`: existing save/cancel hash assertions stay
  green through `returnFromForm`/`goBack` fallbacks when rendered directly;
  add a direct-render cancel case if not already present.
- `AccountsScreen.test.tsx`, `BackupScreen.test.tsx`, `HomeScreen.test.tsx`:
  no content change; imports of `navigate` move to `navigation`; existing hash
  assertions stay green.
- `HomeScreen.test.tsx` keeps importing `useHashRoute` from `router`.

### 8.6 Existing tests that must change

| File | Change |
|---|---|
| `src/app/router.test.ts` | Move `navigate` cases to `navigation.test.ts`; add popstate/app:navigate/same-hash hook cases. |
| `src/app/navigation.test.ts` | New file per §8.3. |
| `src/app/App.test.tsx` | Replace action bar/menu/slice 09 menu tests with bar/top-row/More/remembered-place tests; update “removes the home bottom navigation” to expect the five bar items and one Add expense; update the quick-add save hash expectation when the origin hash was `#/` (history Back returns `#/`). |
| `src/app/screens/IncomeScreen.test.tsx` | Remove Back existence/navigation tests. |
| `src/app/screens/TransfersScreen.test.tsx` | Remove Back existence/navigation tests. |
| `src/app/screens/CategoriesScreen.test.tsx` | Remove Back navigation test. |
| `src/app/screens/CategoryEntriesScreen.test.tsx` | Adapt Back click tests to the top shell Back; assert one Back. |
| `src/app/screens/EntryEditorScreen.test.tsx` | Editing bottom `Back` → `Cancel`; post-save Back uses top shell Back. |
| `src/app/screens/IncomeEditor.test.tsx` | Editing bottom `Back` → `Cancel`. |
| `src/app/screens/TransferEditor.test.tsx` | Editing bottom `Back` → `Cancel`; shared topbar Back helper. |
| `src/app/screens/AddExpenseScreen.test.tsx` | Add direct-render Cancel fallback test. |
| `src/test/setup.ts` | Add `window.scrollTo` stub and afterEach `resetNavigationMemory()`. |

### 8.7 Test setup

`src/test/setup.ts` adds:

```ts
import { resetNavigationMemory } from '../app/navigation';

window.scrollTo = () => {};
afterEach(() => {
  resetNavigationMemory();
});
```

- Existing `afterEach(cleanup)` stays.
- Tests that need scroll assertions replace `window.scrollTo` with a spy and
  define `window.scrollY` with `Object.defineProperty`.
- `App.test.tsx` keeps resetting hash/history state in `beforeEach`; screen
  tests keep setting their hash.
- No test uses real ledger data or `.scratch/` fixtures.

## 9. Manual Verification

1. On a 390×844 viewport with an existing account, open the app. The bottom bar
   shows Home, Income, Add expense, Transfers, Accounts; Home is marked active;
   the More button is at the top; content is not covered at rest.
2. Tap Income, Transfers, Accounts, Home in turn. Each opens in one tap; the
   active tab updates; tapping the active tab does nothing.
3. Tap Add expense from each main screen. It opens `Add expense` in one tap;
   Cancel returns to the origin; Save follows the entry’s month and Back
   returns to the origin tab.
4. View Home November; go to Income; press the phone Back gesture; confirm Home
   November, not today. Switch to Income and tap Home; confirm Home November.
5. Scroll Home down; open a category; open an entry; press Back/Cancel; confirm
   the list is at the same place. Repeat with phone Back.
6. Correct an expense without changing month/category and save; confirm you are
   back on that category and Back returns Home November. Change its date to
   December and save; confirm category December and Back returns the origin
   category November.
7. Open Categories and Backup from More; confirm More is active, both have a
   clear Back, and Back returns the screen/month you came from. Open More,
   press phone Back; the dialog closes and the screen stays. Repeat with
   Escape, backdrop, Close; focus returns to More.
8. Open an entry edit form; confirm the bar and More are hidden, top Back and
   bottom Cancel are present, and Cancel leaves the entry unchanged. Add an
   income and a transfer; confirm their Cancel returns to Income/Transfers.
9. Open deep links to a category, Backup, Add expense, Add income, Add transfer,
   and an entry; confirm top Back goes to the expected fallback.
10. With zero accounts, confirm the Accounts gate still forces Accounts, the bar
    is visible, Home/Add expense bounce back to Accounts, and Backup is
    reachable from More/Restore.
11. At 320px, confirm all five bar items fit with no horizontal scroll, labels
    wrap if needed, and every target is at least 44×44px.
12. At 1440×900, confirm the bar is a static top row in the 32rem column, the
    top row is below it, More is a popover, and there is no sidebar.
13. Enable reduced motion and dark mode; confirm no More transition and
    readable contrast.
14. With a screen reader, confirm the bar is named Main, the active tab/More is
    announced as current, and the More dialog title/items/focus work.
15. Go offline; repeat steps 2, 3, 5, and 7.
16. Export and restore a backup; confirm schema 3 and data are unchanged and
    navigation still works.

## 10. Invariants

- The `Route` union and every existing hash shape are unchanged.
- `location.hash` remains the source of truth; history state is optional
  metadata; missing/malformed state is depth 0.
- `navigate` push increments depth and records canonical `from`; replace keeps
  depth/from and drops `moreMenu`; same-hash is a no-op.
- `goBack` uses history Back only when depth > 0; otherwise replaces with the
  fallback; never pushes a fallback.
- `returnFromForm` uses history Back only when target = `from` and depth > 0;
  otherwise replaces the form entry.
- `app/navigation` is the only module reading/writing history state for app
  navigation, calling `history.back()`, and managing scroll/Home month memory.
- The bar shows exactly Home, Income, Add expense, Transfers, Accounts in that
  order on every non-form route; hidden on the four form routes.
- Active main tab uses `aria-current="page"`; Home is active on category detail;
  no main tab is active on Categories/Backup; Add expense never has
  `aria-current`.
- More is visible on every non-form route, active/current on Categories/Backup,
  hidden on form routes; top Back is visible on parented and form routes.
- More open preserves `appNav`; normal close restores base state; phone Back
  closes without leaving the app; focus returns to More on every close path.
- Home month memory is session-only; hash month wins; fresh session defaults to
  current month.
- Scroll memory is keyed by canonical hash; first visits top; returns restore;
  memory resets between tests and on reload.
- No ledger, entry, balance, spending, category, target, account, or backup
  data changes; `SCHEMA_VERSION` stays `1`; `BACKUP_SCHEMA_VERSION` stays `3`.
- Screen content/copy is unchanged except removed bottom Back buttons and the
  edit-mode Back→Cancel label.
- No horizontal scroll at 320px; targets ≥44×44px; dark mode, reduced motion,
  and offline keep working.

## 11. Resolved Ambiguities

| Architecture/handoff question | Resolution |
|---|---|
| Exact bar markup and accessible names | `<nav aria-label="Main">` with `.app-nav-inner` and five buttons in order Home, Income, Add expense, Transfers, Accounts; `aria-current="page"` on the active main tab; Add expense has `.button-primary` and never `aria-current`. |
| Active style | `aria-current="page"` gets `background: #e2e8f0`, `border-color: #94a3b8`, `font-weight: 700` (dark: `#334155`, `#94a3b8`, `#f8fafc`); non-colour cue is weight plus aria-current. |
| 320px five-item fit | Grid `1fr 1fr 1.25fr 1.15fr 1fr`, gap `0.125rem`, inner padding `0.4rem 0.125rem`, button font `0.75rem` (`0.7rem` at `≤22rem`), `min-width: 0`, wrapping labels; manual + screen tests. |
| Top Back/More markup | `.app-topbar` with `.app-topbar-back`/`.app-topbar-more`; Back button text `Back` calls `goBack(backFallbackFor(route))`; More button text `More` with dialog attributes and `aria-current` only on Categories/Backup. |
| More dialog markup | `#more-menu`, `role="dialog"`, `aria-modal="true"`, title `More`, Close first, then Categories, Backup; same focus trap/backdrop/Escape/scroll-lock as slice 9. |
| More history helpers | `pushMoreMenuEntry()` in `navigation.ts` pushes `{ ...base, moreMenu: true }` and returns a restore closure; AppShell stores it in a ref; `popstate` close skips restore. |
| History state guards | `readHistoryState` drops malformed/non-object state and treats missing/invalid depth as 0; `from` only when string; `moreMenu` only when `true`. |
| Hash comparison and `from` | No-op compares target hash to raw `window.location.hash`; `from` stores `routeToHash(parseHash(window.location.hash))` (canonical), so `#/` still normalizes on Home navigation and existing tests stay green. |
| Event constant | `NAVIGATE_EVENT = 'app:navigate'` exported from `router.ts`; navigation dispatches it; `useHashRoute` listens to it plus `hashchange`/`popstate`. |
| Scroll rAF/flush details | `useScrollRestoration(routeKey)` layout effect restores saved/0, retries on rAF up to 20 times while content is shorter than the saved offset, tracks latest scroll synchronously, persists via rAF, flushes on cleanup, removes listener. |
| `resetNavigationMemory` | Clears `lastHomeMonth` and `scrollPositions`; test setup calls it after each test. |
| Screen callback mapping | Fixed in §6.5; AddExpense fallback uses `homeMonthForTab`; AddIncome/Transfer fallbacks use their lists; EntryEditorScreen expense/income/transfer use `returnFromForm`/`goBack` as listed. |
| Edit-mode Back label | Changes to `Cancel`; `onCancel(entry)` unchanged; tests updated. |
| Entry top Back fallback | Generic `backFallbackFor('entry')` → Home at `homeMonthForTab()`; normal paths use history; bottom Cancel keeps kind-specific fallback. |
| Screen test updates | Old Back assertions removed from Income/Transfers/Categories/CategoryEntries; EntryEditor editing Back → Cancel; App tests own shell Back/More/remembered-place coverage. |
| Test setup stubs | `window.scrollTo = () => {}` and afterEach `resetNavigationMemory()` in `src/test/setup.ts`; scroll tests use spies/defineProperty. |
| More focus order/history | Close → Categories → Backup; Tab wraps; open pushes preserving `appNav`; normal close restores base; external hash change does not overwrite new state. |
| Wide CSS order | DOM order nav, topbar, main; at `48rem` nav is static top row, topbar below, main after; More popover anchored to topbar. |
| Prototype needed? | No; conventional bar/dialog and explicit 320px grid contract; no new interaction state machine. |

## 12. Prototype Findings

No prototype was run. The slice adds a conventional five-item bottom bar, a
small top row, a two-item dialog, and browser history/session memory; no new
interaction state machine or uncertain visual direction needs a throwaway
prototype. The one width-sensitive surface is the five-item bar at 320px; §6.7
fixes the grid, font, padding, and wrapping, and §9 verifies it. If the build
finds a label still overflows at 320px, the fallback is to allow the label to
wrap to two lines and reduce bar padding, not to change the navigation surface.

## 13. Out of Scope

- No visual restyle: no typography, colour system, spacing scale, icon set,
  card style, or row redesign beyond the navigation affordances here.
- No copy/layout cleanup: duplicate account labels, verbose Home target lines,
  Categories row buttons, Accounts mixed jobs, and repeated Backup wording stay
  as they are.
- No new features or screens: no notes, merchant descriptions, searchable
  all-transactions list, cash-flow/net-worth, refund rule, statement import,
  recurring detection, splits, multi-month trends, or CSV export.
- No month filter, search, or saved filters for Income/Transfers.
- No add-type chooser from the centre action.
- No tab personalisation, reordering, or hiding.
- No ledger, balance, spending, category, target, or backup change; no schema
  or backup version change.
- No laptop/desktop layout; no sidebar; no second column.
- No sync, sharing, multi-currency, or bank connection.

## 14. Further Notes

- **History state is local and optional.** It lives in `window.history.state`,
  is never serialized, and is treated as depth 0 when missing or malformed.
  Reloading a detail route falls back cleanly; no migration is needed.
- **Home month memory is not the source of truth.** The hash carries `m=`;
  memory only decides where the Home tab goes when no hash is being restored.
- **Scroll memory is keyed by canonical route hash.** Home November and Home
  December keep separate places; first visits start at the top.
- **More history preserves `appNav`.** `pushMoreMenuEntry` spreads the base
  state and returns a restore closure; a phone Back close lets the browser
  restore the base entry itself.
- **The old Menu is deleted, not hidden.** No `AppMenu.tsx`, `.app-menu*`
  styles, or Menu tests remain after the build.
- **No ADR or `CONTEXT.md` change.** Navigation terms are UI descriptions; no
  stored shape or compatibility boundary moves.
