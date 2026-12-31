# Handoff — Slice 12 Close-out

## Gate

Slice close-out (workflow step 9). Slice 12 — Visible phone navigation and
remembered place. Build and review were completed in the prior combined
session (`docs/agents/slice-12-build-handoff.md` and
`docs/agents/slice-12-build-review-handoff.md`). This session confirmed the
five definition-of-done items, reconciled the plan docs with the built state,
and updated the backlog.

## Branch and state

| Ref | Commit | Meaning |
|---|---|---|
| `slice-12` | `c2f7207` | build, review record, and close-out docs |
| `master` | `49c0685` | `--no-ff` merge of `slice-12`; pushed |
| `slice-12-complete` | `49c0685` | release tag |

Slice 12 is built, reviewed, closed out, merged, pushed, tagged, and
deployed. Release verification is below.

## 1. All tickets pass their tests — confirmed

Commands run at close-out:

```
npm test
```

Result: **26 test files passed, 998 tests passed, 0 failures**.

```
npm run typecheck
```

Result: **clean**.

```
npm run build
```

Result: **clean**; Vite production build succeeded and PWA precache generated
12 entries. Local production bundle: `dist/assets/index-7Vh7U2kb.js`, CSS
`dist/assets/index-M1MkseR.css`.

All six tickets' acceptance criteria are checked in
`docs/program-design/slices/slice-12-tickets.md`; no test was skipped,
removed, or weakened. The review-fix commit added one AddExpense Cancel test
and replace-history assertions (997 → 998 tests).

## 2. Code review — approved, every finding resolved

Approved. The fresh review recorded in
`docs/agents/slice-12-build-review-handoff.md` found no open standards or
spec issue. Its findings are resolved in commit `bd57ce4`:

| Finding | Resolution |
|---|---|
| Standards — one-expression `canonicalCurrentHash` wrapper | Inlined into `navigate`; spec/architecture wording updated |
| Standards — `topbar as HTMLElement` cast in App tests | Shared `src/test/appShell.ts` helpers with `querySelector<HTMLElement>` |
| Standards — duplicated More-route list in shell/dialog | `MORE_MENU_ITEMS` and `isMoreRoute` exported from `MoreMenu`; shell uses them |
| Standards — duplicated test Back helpers | Shared `queryTopbarBack`/`topbarBack` helper; unused helper removed |
| Standards — repeated route switches | One `routeMeta` switch; `mainSectionFor`, `isFormRoute`, `backFallbackFor` delegate |
| Spec — AddExpense direct-render Cancel fallback untested | Added Cancel test (current Home hash, no entry) |
| Spec — existing-test change tables stale | Updated spec §8.6 and tickets table for IncomeEditor, TransferEditor, AddExpense, CategoryEntries |
| Spec — replace-vs-push assertions missing | Added replaceState/history-length assertions for replace navigation, depth-zero `goBack`/`returnFromForm` |

No review issue remains open. The model-independence limitation is recorded in
the build-review handoff: reviewer subagents were fresh but reported the same
model family as the build.

## 3. Architecture, spec, and tickets reflect what was built — confirmed

Verified against the source and build/review evidence:

- `SCHEMA_VERSION` is `1` (`src/data/db.ts`); `BACKUP_SCHEMA_VERSION` is `3`
  (`src/domain/backup.ts`).
- No route was added, renamed, or removed; the `Route` union and hash shapes
  are unchanged.
- The bottom bar has Home, Income, Add expense, Transfers, Accounts; active
  state uses `aria-current`; Categories/Backup live under More; top Back and
  More match the shell contract.
- Navigation history uses `{ appNav: { depth, from } }`; `goBack` uses history
  Back at depth > 0 else replaces fallback; `returnFromForm` backs when target
  equals origin else replaces; Home month and scroll memory are session-only.
- Scroll restoration retries while live-query content loads; browser
  verification confirmed Home December restored 200px after category → Back.
- Add/correct forms use `goBack`/`returnFromForm`; edit bottom action is
  Cancel; old bottom Back buttons are gone.
- No ledger, entry, balance, spending, category, target, account, or backup
  data changed; no visual restyle or copy cleanup beyond navigation.
- Build-time divergences were reconciled in spec/architecture:
  raw-hash no-op with canonical `from`, 320px bar padding/font, Home main tab
  uses browser Back rather than top Back, and scroll restore retry.

Docs updated at close-out:

- `docs/architecture/slices/slice-12-architecture.md` — status closed out
  2026-12-30.
- `docs/program-design/slices/slice-12-spec.md` — status closed out
  2026-12-30.
- `docs/program-design/slices/slice-12-tickets.md` — status closed out and
  close-out checklist checked.

No product divergence remains open.

## 4. AGENTS.md — no change required

This slice added no new doc path. `docs/agents/` is already listed in
`AGENTS.md`, and every new file lives under existing folders:
`docs/product/slices/`, `docs/architecture/slices/`,
`docs/program-design/slices/`, and `docs/agents/`. `src/test/appShell.ts` is a
test helper, not a doc path.

## 5. Backlog — slice 12 done; no next slice is scoped

`docs/product/backlog.md` marks slice 12 **Done — built, reviewed, and closed
2026-12-30; release pending** and records the close-out in the order
rationale.

**Next slice: none scoped.** Nothing learned this slice adds or reorders
backlog work. The feature-planning handoff
(`docs/agents/feature-planning-handoff-2026-12-30.md`) remains the input for
a future scope gate; no candidate feature was promoted here. The next action
is release, not another slice.

## Manual evidence and limits

The build session's browser pass is recorded in
`docs/agents/slice-12-build-handoff.md`: 390×844 bar/tabs/More/form
returns/remembered place/scroll, 320px fit, 1440×900 static top row, dark
mode, reduced motion, offline preview, and zero-account gate.

Still not verified:

- A real screen reader (VoiceOver/TalkBack/NVDA); automated accessibility
  names/roles and DOM inspection cover the copy and semantics, not a live
  reader.
- A physical phone or installed-PWA pass; offline was verified in desktop
  Chromium preview with the generated service worker.
- Manual backup export/restore in the browser; automated App/backup tests
  cover v3 restore and unchanged schema/version.
- A fresh reviewer on a different model family; the harness reported the same
  model family as the build.

## Release — verified 2026-12-30

- `git merge --no-ff slice-12` produced `49c0685` on `master`; the merge tree
  equals `slice-12`.
- Pushed `b14975b..49c0685` to `origin/master`; pushed tag
  `slice-12-complete`.
- GitHub Actions “Deploy to GitHub Pages” run `52894123211` completed with
  build and deploy green.
- The live site at https://jj-kouakou.github.io/budget/ returns `200` and
  serves `assets/index-7Vh7U2kb.js` and `assets/index-M1MKkseR.css`, the same
  hashes as the local production build. The live bundle contains the new
  navigation code.
- The release step is done.

## Next gate

No slice is scoped. The next session should either scope a new slice from the
feature-planning handoff or leave the product at slice 12 until a new scope
gate is requested.
