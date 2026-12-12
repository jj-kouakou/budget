# Handoff — Slice 09 Close-out

## Gate

Slice close-out (workflow step 9). Slice 9 — Faster entry and a menu.
Build and review were completed in the prior session
(`docs/agents/slice-09-build-review-handoff.md`); this session reconciled the
definition of done, corrected the two plan docs where the built first-run
behavior differed, updated the ticket checklists, and re-checked the backlog.

## Branch and state

| Ref | Commit | Meaning |
|---|---|---|
| `slice-09` | `ea7e924` plus the release record | build, review record, close-out reconciliation |
| `master` | `577c57c` | `--no-ff` merge of `slice-09`; pushed to `origin/master` |
| `origin/master` | `577c57c` | deployed; release record follows on top |

Slice 9 is built, reviewed, closed out, merged, pushed, and deployed. The
release verification is below.

## 1. All tickets pass their tests — confirmed

Commands run at close-out:

```
npm test
```

Result: **22 test files passed, 796 tests passed, 0 failures** (86.96s). This
is the full suite, including every ticket's ledger, screen, shell, menu,
accessibility, and backup tests.

```
npm run typecheck
```

Result: **clean** (no output).

```
npm run build
```

Result: **clean**; PWA precache 12 entries; production bundle
`dist/assets/index-DID13wCo.js`.

No test was skipped, removed, or weakened for this close-out.

## 2. Code review — approved, every issue linked to a resolution

Approved. The fresh reviews recorded in
`docs/agents/slice-09-build-review-handoff.md` ran on
`deepseek-ai/DeepSeek-V4-Pro` against a
`deepseek-ai/DeepSeek-V4.1-Flash-1017` build, read only
`git diff master...HEAD` plus the repo docs, and did not receive the build
transcript.

- **Axis A — standards:** approved, zero findings.
- **Axis B — spec and acceptance:** approved, zero findings.

One spec inconsistency was escalated rather than guessed: the architecture and
spec claimed the bar's Add expense reaches `AccountsNeeded` when the ledger has
no accounts, but `App`'s first-run gate redirects every non-`accounts`/`backup`
route to Accounts before the add screen can render. **Resolved at close-out**
by correcting the architecture and spec wording; no code change. The
resolution is linked from
`docs/agents/slice-09-build-review-handoff.md` § “Spec inconsistency escalated,
not guessed”.

## 3. Architecture and spec reflect what was built — confirmed

Verified against the source and the test suite, not just the plan:

- `src/app/AppShell.tsx` owns the bar visibility, menu state, one history
  entry, focus trap, focus return, body scroll lock, and the route-change
  close effect. `src/app/AppMenu.tsx` is presentational with the three groups
  and nine items in the specified order.
- `src/app/App.tsx` wraps the route switch in `AppShell`; the first-run gate
  remains outside the shell, exactly as the build handoff records.
- `src/app/entryEditor.tsx` resolves the remembered category only when it
  exists and is active, passes autofocus only in add mode, and renders the
  summary line only in add mode.
- `src/data/ledgerEntries.ts` writes `lastExpenseCategoryId` from
  `addExpense` and `lastIncomeCategoryId` from `addIncome`, writes neither on
  update, and leaves the backup paths untouched.
- `SCHEMA_VERSION` and `BACKUP_SCHEMA_VERSION` remain `1`; the new fields are
  device state and are dropped by restore.

Docs updated to the built state:

- `docs/architecture/slices/slice-09-architecture.md` — status now built,
  reviewed, and closed; the no-accounts edge case now says the first-run gate
  redirects to Accounts and the bar's Add expense redirects back there, so
  `AccountsNeeded` is not reached while zero accounts exist.
- `docs/program-design/slices/slice-09-spec.md` — status now built, reviewed,
  and closed; §8's no-accounts row corrected to the same built behavior.
- `docs/program-design/slices/slice-09-tickets.md` — status now built,
  reviewed, and closed; all 46 acceptance and close-out boxes ticked; the
  manual-evidence limits are stated next to ticket 5.

No production divergence was found. The only code-adjacent change from the
plan is the test-infrastructure timeout already recorded in the build handoff:
`src/test/setup.ts` raises Testing Library's async ceiling to 3s. It is not a
product behavior change.

## 4. AGENTS.md — no change required

This slice added no doc path. Scope, architecture, spec, tickets, build/review
handoff, and this handoff all live in folders `AGENTS.md` already lists:
`docs/product/slices/`, `docs/architecture/slices/`,
`docs/program-design/slices/`, and `docs/agents/`. No new ADR,
`docs/external/` file, or `CONTEXT.md` entry was created. `AGENTS.md` is
unchanged.

## 5. Backlog — slice 9 done; slice 10 is the right next slice

`docs/product/backlog.md` now marks slice 9 **Done — built and reviewed
2026-12-12; release pending** and adds slice 10, separate expense and income
categories, as **Next — not yet scoped**. The 2026-12-12 slice 10 scope gate
has since scoped it (`docs/product/slices/slice-10-scope.md`).

**The next slice is still the right one to pull: slice 10 — separate expense
and income categories.** Nothing learned in slice 9 reorders it:

- Slice 9 changed no stored data. The two remembered categories are device
  state, absent from the backup; the backup format and schema versions are
  unchanged. No migration or cleanup precedes slice 10.
- The next user-facing gap is the one the feature research named: expense and
  income share one category list, so a paycheck category appears in the
  expense picker and a shopping category appears in income.
- Slice 9 deliberately deferred recent-first ordering and an “All categories”
  picker to this slice. With a larger suggested list, the picker must scale or
  the quick-add flow gets worse.
- Slice 10 will change the backup file format. Export a fresh backup of the
  real ledger and restore it into a local copy before any migration work; keep
  existing category ids and history labels stable.
- Slice 5's real-data last-month comparison was completed on 2026-12-12 and
  passes; see `docs/agents/slice-05-real-data-check-handoff.md`. It does not
  reorder the slice list.

Slice 9 is released. Slice 10 can start.

## Release — verified 2026-12-12

- `git merge --no-ff slice-09` produced `577c57c` on `master`; the merge tree
  equals `slice-09` (`git diff --stat slice-09 master` empty).
- `git push origin master` updated `948560a..577c57c`.
- GitHub Actions “Deploy to GitHub Pages” run `49012072689` completed with
  build and deploy green.
- The live site at https://jj-kouakou.github.io/budget/ returns `200` and
  serves `assets/index-DID13wCo.js`, the same hash as the local production
  build. The live bundle contains `app-menu`, `Add income`, and
  `entry-summary`.

## Manual verification evidence and limits

The build session's browser pass is recorded in
`docs/agents/slice-09-build-review-handoff.md`: 390×844 bar and sheet,
1440×900 popover, 320px no horizontal scroll, menu close paths and phone back,
Tab/Shift+Tab trap, Escape, focus return, offline preview, backup round-trip,
archived remembered category, and the accessibility tree.

Close-out did not repeat that matrix. It re-ran the full suite, typecheck, and
production build.

Still not verified:

- A real screen reader (VoiceOver/TalkBack/NVDA); only the accessibility tree.
- Runtime reduced-motion emulation; only the CSS rule was confirmed.
- A physical phone install; viewport checks used headless WebKit.
- The real save-file picker; the backup round-trip used the ledger seam and
  existing Backup screen tests.
- `inert` on the background. Boundary decision 7 remains open; the background
  is still present in the accessibility tree.

## Next

1. Slice 10 — separate expense and income categories — is scoped; see
   `docs/agents/slice-10-scope-handoff.md`. The next gate is slice 10
   architecture. Export and test-restore the real ledger before any migration
   work.
2. No tracked validation remains.
