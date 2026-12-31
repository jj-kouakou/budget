# Handoff — Slice 12 Build + Review

## Scope reviewed

- Fixed point: `master` (`beccd29`, `docs: scope slice 12 phone navigation`).
- Diff command: `git diff master...HEAD` (three-dot).
- Commits reviewed:
  - `d78b5ac` — `docs: architect slice 12 phone navigation`
  - `c03193d` — `docs: spec slice 12 phone navigation`
  - `58bd1b2` — `docs: break slice 12 into tickets`
  - `0827024` — `ticket 1: navigation module and router foundation`
  - `c03043f` — `ticket 2: bottom bar, top row, and shell replacement`
  - `65abcd6` — `ticket 3: More dialog`
  - `73e86bc` — `ticket 4: screen navigation cleanup and form returns`
  - `c0df850` — `ticket 5: remembered place and deep-link behavior`
  - `10ad4cf` — `ticket 6: slice acceptance, manual verification, and docs`
- Review run in fresh reviewer subagents with only the diff, standards, spec,
  architecture, tickets, and prior close-out. No build transcript was passed.

## Review findings and resolutions

### Standards axis

All findings were P3 maintainability judgement calls; no hard documented
standard violations, no `any`, no deprecated leftovers, no dynamic imports,
no UI importing `data/db`, and no domain `Date.parse`.

1. **`ts-no-tiny-functions` — `canonicalCurrentHash` one-expression wrapper.**
   Inlined `routeToHash(parseHash(window.location.hash))` into `navigate`;
   spec §4.2/§5.3 and architecture wording updated.
2. **`ts-no-inline-cast-access` — `within(topbar as HTMLElement)` in
   `App.test.tsx`.** Replaced with shared test helpers using
   `querySelector<HTMLElement>`.
3. **Duplicated More-route list in `AppShell` and `MoreMenu`.** Exported
   `MORE_MENU_ITEMS` and `isMoreRoute` from `MoreMenu`; the dialog maps the
   list and `AppShell` derives `aria-current` from `isMoreRoute`.
4. **Duplicated test Back lookup helpers.** Added `src/test/appShell.ts` with
   `queryTopbarBack`/`topbarBack`; App, CategoryEntries, EntryEditor, and
   TransferEditor tests use it; removed the unused helper.
5. **Repeated route switches in `navigation.ts`.** Added one private
   `routeMeta` switch returning `{ section, form, back }`;
   `mainSectionFor`, `isFormRoute`, and `backFallbackFor` delegate to it.

### Spec and acceptance axis

1. **P3 — AddExpense direct-render Cancel fallback untested.**
   Added a test in `AddExpenseScreen.test.tsx`: Cancel navigates to the
   current Home month and writes no entry.
2. **P3 — Existing-test change tables were stale.**
   Updated spec §8.6 and the tickets table to list `IncomeEditor.test.tsx`,
   `TransferEditor.test.tsx`, and the AddExpense Cancel test; CategoryEntries
   is described as adapted to the top shell Back with one Back asserted.
3. **P3 — Replace-vs-push assertions missing.**
   Added `history.replaceState`/history-length assertions for replace
   navigation, depth-zero `goBack`, and depth-zero `returnFromForm` in
   `navigation.test.ts`.

No missing production requirement, scope creep, or wrong behavior was found.
Route/`SCHEMA_VERSION`/`BACKUP_SCHEMA_VERSION`/ledger/backup invariants held.

## Verification

- Baseline before build: `npm test` **957 passed / 25 files**; typecheck clean.
- Final after review fixes: `npm test` **998 passed / 26 files**;
  `npm run typecheck` clean; `npm run build` clean; PWA precache 12 entries;
  bundle `dist/assets/index-7Vh7U2kb.js`, CSS `dist/assets/index-M1MkseR.css`.
- Browser verification recorded in `docs/agents/slice-12-build-handoff.md`:
  390×844 bar/tabs/More/form/remembered place/scroll, 320px fit, 1440×900
  static top row, dark mode, reduced motion, offline preview, zero-account
  gate.
- Re-ran affected browser checks after review fixes? Review fixes were code
  refactors in navigation metadata/More list plus test helpers; no visual or
  interaction behavior changed. Full test/typecheck/build were re-run.

## Limitations

- Reviewer subagents were fresh but the harness reported the same model family
  as the build (`DeepSeek-V4.1-Flash-1214:low`); model-independence is not
  guaranteed in this environment.
- No real screen reader, physical phone, installed-PWA check, or manual
  backup export/restore in the browser; those remain covered by automated
  tests or recorded as limits in the build handoff.
- One full-suite run during ticket 6 had a single transient failure that did
  not reproduce on two subsequent full runs; no failing test was identified.
- Deploy was not run.

## Review fixes commit

The commit containing this handoff: `review fixes: deduplicate navigation metadata and test helpers`.

## Next gate

Step 9 slice close-out. Leave `docs/product/backlog.md` completion and the
final slice close-out handoff for that pass.
