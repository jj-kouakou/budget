# Handoff — Slice 12 Build

## Gate

Combined Build + Review (workflow steps 7–8), Phase 1 — Build. Branch
`slice-12`; no deploy. Review runs fresh in Phase 2.

## Baseline

Before any code change:

- `npm test`: **25 files, 957 tests passed**.
- `npm run typecheck`: clean.

Final:

- `npm test`: **26 files, 997 tests passed**.
- `npm run typecheck`: clean.
- `npm run build`: clean; PWA precache 12 entries; bundle
  `dist/assets/index-BFT3q6SB.js`, CSS `dist/assets/index-M1MKkseR.css`.

One full-suite run during ticket 6 showed a single transient failure that did
not reproduce on two subsequent full runs (997/997 both times); no failing test
was identified. The known rapid-remove/not-found race in
`EntryEditorScreen.test.tsx` was stabilized in ticket 4 by waiting for the
removal navigation.

## Ticket commits

| # | Ticket | Commit |
|---|---|---|
| 1 | Navigation module and router foundation | `0827024` |
| 2 | Bottom bar, top row, and shell replacement | `c03043f` |
| 3 | More dialog | `65abcd6` |
| 4 | Screen navigation cleanup and form returns | `73e86bc` |
| 5 | Remembered place and deep-link behavior | `c0df850` |
| 6 | Slice acceptance, manual verification, and docs | this commit |

Each ticket was built test-first at its named seam and committed only after
its targeted tests, full `npm test`, and `npm run typecheck` were green.

## Build summary

- **Ticket 1:** Added `app/navigation.ts` (history depth/origin, `goBack`,
  `returnFromForm`, Home month memory, scroll memory, route metadata,
  `pushMoreMenuEntry`, `resetNavigationMemory`); moved `navigate` out of
  `router.ts`; `useHashRoute` listens to `hashchange`, `popstate`, and
  `app:navigate`; test setup stubs `window.scrollTo` and resets memory.
- **Ticket 2:** Added `AppNavBar`; rewrote `AppShell` with the five-item bar,
  top Back/More row, active `aria-current`, and inert More trigger; deleted
  `AppMenu.tsx` and old `.app-bar*`/`.app-menu*` styles.
- **Ticket 3:** Added `MoreMenu`; wired open/close/history/focus/backdrop/
  Escape/phone Back/route-change behavior; More dialog styles.
- **Ticket 4:** Removed old bottom Back buttons from Income, Transfers,
  Categories, and Category detail; moved add/correct screens to
  `goBack`/`returnFromForm`; edit bottom Back became Cancel; updated screen
  and form-flow tests.
- **Ticket 5:** Added App tests for Home month memory, Back origin, scroll
  restoration, deep-link fallbacks, quick-add from the bar, and retained
  zero-account/restore coverage.
- **Ticket 6:** Cross-track checks, browser verification, scroll-retry fix,
  docs reconciliation, and this handoff.

## Spec/architecture divergences fixed during build

1. **Same-hash no-op uses the raw current hash, not the canonical hash.**
   `navigate` compares `routeToHash(route)` to `window.location.hash`; `from`
   still stores the canonical current hash. This keeps `#/` normalization and
   existing behavior. Spec §5.3/§11 and architecture updated in ticket 1.
2. **320px bar fit needed tighter padding and a smaller font at ≤22rem.**
   Inner/button horizontal padding changed to `0.125rem`; font `0.7rem` at
   `≤22rem` so all five labels fit without mid-word splits. Spec §6.7/§11
   updated in ticket 2.
3. **Home is a main tab with no top Back.** After saving Add expense from
   Income or a backdated Home month, returning to the origin uses browser Back,
   not a top Back. Spec §8.4 cases 27–28 updated in ticket 4.
4. **Scroll restoration retries while content loads.** `useScrollRestoration`
   retries `scrollTo` on rAF (up to 20 attempts) when the document is shorter
   than the saved offset (live-query loading). Browser verification confirmed
   Home December restored 200px after category → Back. Architecture scroll
   section and spec §4.7/§5.3/§11 updated in ticket 6.
5. **New scroll-retry regression test** added to `navigation.test.ts`.

## Browser manual verification

Dev server at 390×844 with the synthetic ledger restored in a throwaway
profile, plus 320px and 1440×900 viewports; production preview at
`http://127.0.0.1:5201/budget/` for the offline check.

| Check | Observed |
|---|---|
| 390×844 Home | Five bar items in order Home, Income, Add expense, Transfers, Accounts; Home active; More top-right; no top Back; content not covered |
| One-tap tabs | Income/Transfers/Accounts switch in one tap; active tab updates |
| Add expense from Income → Cancel | Returned to `#/income` |
| Home November → Income → Home tab | Returned `#/?m=2026-11`; Home active |
| Home December scroll 200px → category → Back | Scroll restored to 200px |
| Category → entry → Cancel | Bar hidden on entry edit; top Back present; bottom Cancel present; one Back total; returned to category November; top Back returned Home November |
| More dialog | Opens with More, Close, Categories, Backup; focus Close; Categories/Backup navigate and mark More current; top Back returns origin Home December |
| Dark mode | Nav `rgb(15, 23, 42)`, active `rgb(51, 65, 85)` / text `rgb(248, 250, 252)`, More `rgb(30, 41, 59)` |
| Reduced motion | More dialog `transitionDuration: 0s` |
| 320px | `scrollWidth 320 = innerWidth 320`; buttons 57/57/71/66/57px wide × 44px high; labels fit |
| 1440×900 | Nav `position: static`, top 16px, within 32rem column; More below; no sidebar |
| Offline (preview + service worker) | Reloaded offline and rendered Accounts with the five-item bar |
| Zero accounts | Accounts gate held; Home and Add expense redirected back to `#/accounts`; Backup reachable from More |

## Manual limits

- No real screen reader (VoiceOver/TalkBack/NVDA) was available; accessible
  names/roles/current state were verified through Testing Library and DOM
  inspection.
- No physical phone or installed-PWA check; offline was verified in a desktop
  Chromium preview with the generated service worker.
- Manual backup export/restore was not repeated in the browser; automated
  App/backup tests cover v3 restore, empty-account restore, and unchanged
  schema/version (`SCHEMA_VERSION` 1, `BACKUP_SCHEMA_VERSION` 3).
- Dark mode and reduced motion were emulated via media features in Chromium.

## Data and compatibility

- No route added, renamed, or removed.
- No Dexie schema/table/index change; `SCHEMA_VERSION` stays `1`.
- No backup change; `BACKUP_SCHEMA_VERSION` stays `3`.
- No ledger, entry, balance, spending, category, target, or account behavior
  changed.
- No visual restyle or copy cleanup beyond the navigation affordances and the
  edit-mode Back→Cancel label.

## Review status

Phase 2 review is next: fresh reviewer subagents get only the diff from
`master`, `docs/standards.md`, the slice spec/architecture/tickets, and prior
slice close-out. Findings and resolutions will be recorded in
`docs/agents/slice-12-build-review-handoff.md`. Close-out (backlog, final
status, handoff) remains for its own pass.
