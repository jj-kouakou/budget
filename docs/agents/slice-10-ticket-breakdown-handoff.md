# Handoff — Slice 10 Ticket Breakdown

## Gate

Ticket Breakdown (workflow step 6) for slice 10, Separate expense and income
categories — complete and approved as written. The next gate is Build.

## Artifacts

- `docs/program-design/slices/slice-10-tickets.md` — new.
- This handoff.

No `src/` change, no test run, no build. `AGENTS.md` already lists
`docs/program-design/slices/` and `docs/agents/`; no path update needed.

## Breakdown

Twelve tickets, cut so each lands green and fits a build session:

| # | Ticket | Blocked by |
|---|---|---|
| 1 | Side vocabulary, pure algebra, suggested seed | none |
| 2 | Boot migration classifies existing categories | 1 |
| 3 | Backup v2 records and restores sides | 1 |
| 4 | Category writes with a side (contract cutover) | 1, 2, 3 |
| 5 | Change a category’s side with a warning | 4 |
| 6 | Group the Categories screen by side | 4, 5 |
| 7 | Add suggested categories on demand | 4, 6 |
| 8 | Entry writes reject side-mismatched categories | 4 |
| 9 | Recent categories and the category picker component | 4 |
| 10 | Wire the picker into expense and income add forms | 8, 9 |
| 11 | Correction with a stored category | 10 |
| 12 | Slice acceptance, manual verification, and docs | 1–11 |

Critical path: **1 → 2 → 4 → 8 → 10 → 11 → 12**, with **3** required before 4
and **9** required before 10. After 4, tickets 5–7, 8, and 9 are independent
tracks, subject to the shared-file sequencing notes in the tickets doc.

## Deviations from the spec handoff’s suggested shape

The spec handoff suggested five broad tickets. The breakdown uses twelve
because the suggested grouping puts the entire data contract and the entire
Categories screen into single sessions:

- **Tickets 1–4 are one expand–contract refactor.** `Category.side` is
  optional in 1–3 and required in 4. Backup v2 (3) lands before the contract
  because a required side forces `parseCategory` to produce one; a provisional
  parser default would defeat v1 inference.
- **Ticket 4 is the atomic API cutover.** It changes `addCategory` and
  `updateCategory`, makes the type required, adds the add-form side control,
  and updates every caller and fixture. Splitting it would require a temporary
  hardcoded side in the screen.
- **Category management is three tickets.** The warning (5), grouping (6), and
  suggested action (7) are separated; 7 is sequenced after 6 only because both
  edit `CategoriesScreen` and its tests.
- **The picker is two tickets.** Recents plus the presentational component (9)
  are verified by component tests; wiring into both add forms is 10. This is a
  deliberate exception to strict vertical slicing for session size.
- **Correction is its own ticket (11).** Ticket 10 covers add mode; 11 covers
  the edit-only stored-category path and the no-autofocus/no-summary behavior.
- **The income fixture migration belongs to ticket 8**, the ticket that turns
  on the side check. Landing it earlier would be inert; landing it later would
  break the build.
- **Ticket 12 is test/manual/docs-only by design.** If it exposes a defect,
  fix production in that ticket and record the divergence.

## Flagged decisions

These were flagged in the tickets doc and accepted with the approval:

1. Temporary optional `side` in tickets 1–3, required in 4. If ticket 4 grows
   past a session, the fallback is to merge 1–4, not to add a provisional
   parser or screen default.
2. Atomic contract cutover in ticket 4, including the add-form side control
   and mechanical test updates.
3. Picker component (9) separated from its wiring (10), despite 9 not being
   user-visible until 10.
4. `categoryUsage` in ticket 5 with its only consumer, rather than in 4.
5. Grouping (6) and suggested action (7) separated despite sharing the screen.
6. Pre-build gate: take a fresh backup of the real ledger and restore it into a
   test copy before ticket 2. The existing `.scratch/budget-backup.json` is
   from 2026-12-12; do not treat it as current.

Settled and not reopened: the side model, the backup v2 boundary, the picker
shape, the no-report-change rule, and the **Rename** row label.

## Verification

- Document-only gate. No code was edited and no test was run.
- The tickets doc has twelve sequential ticket sections, a dependency table,
  the existing-test change map, ten boundary decisions, and a slice close-out
  checklist. Structure checked with a header/row grep; line count 938.
- No claims of a build, typecheck, or test result are made.

## Next gate

Build (workflow step 7), one ticket per session, test-first with
`implement` + `tdd`. Read `AGENTS.md`, `docs/workflow.md` steps 6–9,
`docs/standards.md`, the tickets doc, the slice spec, and the slice
architecture before the first ticket. Cut `slice-10` from `master` after
committing the gate docs. Build the dependency frontier, not spec order: 1,
then 2 and 3, then 4; after 4, 5–9 can run in parallel subject to the
shared-file notes.

Do not deploy or merge mid-slice. The slice is not a release candidate until
ticket 12 passes.
