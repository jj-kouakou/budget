# Handoff — Slice 10 Close-out

## Gate

Slice close-out (workflow step 9). Slice 10 — Separate expense and income
categories. Build and review were completed in the prior session
(`docs/agents/slice-10-build-handoff.md`). This session confirmed the five
definition-of-done items, reconciled the plan docs with the built state, and
updated the backlog.

## Branch and state

| Ref | Commit | Meaning |
|---|---|---|
| `slice-10` | `e1c70b8` | build, review record, close-out reconciliation |
| `master` | `0a393b1` | `--no-ff` merge of `slice-10`; pushed |
| `slice-10-complete` | `0a393b1` | release tag |

Slice 10 is built, reviewed, closed out, merged, pushed, tagged, and
deployed. Release verification is below.

## 1. All tickets pass their tests — confirmed

Commands run at close-out:

```
npm test
```

Result: **23 test files passed, 886 tests passed, 0 failures** in three
consecutive full-suite runs.

**Suite stability note:** one close-out run (16:38:53) exposed a real flake:
`AddIncomeScreen > falls back to the first account when lastAccountId is
stale` assumed the first account was Checking, but two accounts created in the
same millisecond are ordered by id. Fixed in
`src/app/screens/AddIncomeScreen.test.tsx` to assert the first account returned
by `ledger.listAccounts()`, matching the existing `AddTransferScreen` test.
The file then passed 10 consecutive runs and the full suite passed 3
consecutive runs. This is a test-only fix; no product behavior changed.

```
npm run typecheck
```

Result: **clean** (no output).

```
npm run build
```

Result: **clean**; PWA precache 12 entries; production bundle
`dist/assets/index-7SaQVQDR.js`.

No test was skipped, removed, or weakened for this close-out. The suite covers
every ticket: domain side algebra and inference, boot migration, backup v1/v2,
category writes, entry validation, recents, suggested categories, both pickers,
correction, and the screen/accessibility cases.

## 2. Code review — approved, every finding resolved

Approved. The review recorded in `docs/agents/slice-10-build-handoff.md` found
no open standards or spec issue. Its four findings are all resolved in the
built code:

| Finding | Resolution | Evidence |
|---|---|---|
| Standards — duplicated group/edit JSX | Extracted `CategoryEditPanel`; both active and archived branches render it | `src/app/screens/CategoriesScreen.tsx:108`, used at `:524` and `:595` |
| Spec — income correction used `income` prefix | Correction now uses `entry` for both kinds | `src/app/entryEditor.tsx:579-580` |
| Manual — chip accessible name had a stray space | Chip carries an exact `aria-label` with the side; spec §6.2 records the refinement | `src/app/categoryPicker.tsx:98`, `:120` |
| Warning singular grammar | One-entry warning says “It keeps its category and stays…” | `src/app/screens/CategoriesScreen.tsx:87-94` |

No review issue remains open.

## 3. Architecture, spec, and tickets reflect what was built — confirmed

Verified against the source, not just the plan:

- `SCHEMA_VERSION` is `1` (`src/data/db.ts:4`); `BACKUP_SCHEMA_VERSION` is `2`
  (`src/domain/backup.ts:11`); no table or index changed.
- `SUGGESTED_CATEGORIES` is the nine expense starters plus four income rows
  (`src/data/seed.ts`).
- `Ledger` exposes `addCategory({ name, side })`,
  `updateCategory(id, { name, side })`, `listRecentCategories`,
  `categoryUsage`, `listMissingSuggestedCategories`, and
  `addSuggestedCategories`; `renameCategory` is gone
  (`src/data/ledgerShared.ts:153-159`).
- `CategoryPicker` is presentational: it imports only React and types, and
  makes no ledger call (`src/app/categoryPicker.tsx`).
- The boot migration, backup v1 → v2 migration, side-aware entry validation,
  recents, suggested action, grouping, and warning are covered by the suite.
- Reports and lists never filter by side; the report-invariance cases pass.

Docs updated at close-out:

- `docs/architecture/slices/slice-10-architecture.md` — status now says closed
  out 2026-12-13; the testing note records that the scope gate's real-backup
  restore check was not run in the build session; it passed at release on
  2026-12-13.
- `docs/program-design/slices/slice-10-spec.md` — status now says closed out;
  §6.1 records the singular warning copy; §9 records the build session's manual
  evidence and its limits; the resolved-ambiguity row now says chips carry an
  exact `aria-label` as well as hidden text.
- `docs/program-design/slices/slice-10-tickets.md` — status now says closed
  out; ticket 9 no longer claims a nonexistent `categoryPicker.test.tsx` and
  says picker behavior is covered through the form screen tests; ticket 12's
  acceptance now distinguishes automated coverage from the browser checks and
  states the screen-reader and genuine-v1-restore limits.

No product divergence was found. The only implementation-adjacent changes are
test-only determinism fixes and `maxWorkers: 2` in `vite.config.ts`, both
recorded in the build handoff; neither changes product behavior.

## 4. AGENTS.md — no change required

This slice added no new doc path. `docs/agents/` is already listed in
`AGENTS.md`, and every new file this slice lives under an existing folder:
`docs/product/slices/`, `docs/architecture/slices/`,
`docs/program-design/slices/`, and `docs/agents/`. `AGENTS.md` is unchanged.

## 5. Backlog — slice 10 done; no next slice is defined

`docs/product/backlog.md` now marks slice 10 **Done — built, reviewed, and
closed 2026-12-13; release pending** and records the close-out in the order
rationale.

**Next slice: none.** All ten slices in the backlog are done. Nothing learned
this slice adds or reorders backlog work: the category model changed, but no
entry, name, archive flag, total, or report changed, and the existing
out-of-scope list is unchanged. The next action is release, not another slice.
If a new slice is wanted, it needs to be scoped; the backlog does not contain
one to pull.

## Manual evidence and limits

The build session's browser pass is recorded in
`docs/agents/slice-10-build-handoff.md`: fresh install, group add, income and
expense pickers, the side-change warning, 320px no horizontal scroll, and the
chip's exact accessible name, all in Chromium against a fresh origin.

Close-out did not repeat that matrix. Still not verified:

- A real screen reader (VoiceOver/TalkBack/NVDA); only the accessibility tree
  and the keyboard focus rules were checked.
- 1440×900.
- The installed offline/PWA pass.
- A physical phone install.

The genuine pre-change v1 restore was verified at release on 2026-12-13; see
`docs/agents/slice-10-real-data-check-handoff.md`.

## Release — verified 2026-12-13

- `git merge --no-ff slice-10` produced `0a393b1` on `master`; the merge tree
  equals `slice-10`.
- Pushed `86719d9..0a393b1` to `origin/master`; pushed tag
  `slice-10-complete`.
- GitHub Actions “Deploy to GitHub Pages” run `49168881728` completed with
  build and deploy green.
- The live site at https://jj-kouakou.github.io/budget/ returns `200` and
  serves `assets/index-7SaQVQDR.js`, the same hash as the local production
  build. The live bundle contains `cat_income_salary` and
  `category-side-mismatch`.
- Real-ledger restore check — **passed 2026-12-13.** The pre-change v1 backup
  was parsed and restored into a throwaway test copy; sides, entries, totals,
  income, balances, recents, and the v2 re-export all matched independent
  recomputation. Full evidence:
  `docs/agents/slice-10-real-data-check-handoff.md`.
