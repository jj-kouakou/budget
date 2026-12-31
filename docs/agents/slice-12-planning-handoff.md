# Handoff — Next Slice Planning (after Slice 11)

## Gate

Between-slices handoff. Slice 11 is closed out, merged, tagged, and deployed.
The next step is not slice architecture: no slice 12 scope exists yet. This
handoff prepares the feature-planning / slice-scoping session that will decide
what slice 12 is.

No application code changed.

## Repository state

- Branch: `master`
- HEAD: `9b23a38` — `docs: record slice 11 release`
- `master` is in sync with `origin/master`
- Working tree was clean before this handoff
- Tags: `slice-11-complete` at the slice 11 merge commit `506ec10`

## What slice 11 delivered

- Optional positive monthly target per expense-capable category, edited from
  the category add/edit form.
- Target progress on Home and category detail; target applies to every month;
  no rollover, enforcement, or forecast.
- Backup schema moved from v2 to **v3** with a no-op v2 → v3 migration.
  `SCHEMA_VERSION` remains `1`.
- `BACKUP_SCHEMA_VERSION` is `3`; older app copies reject v3 backups with the
  existing newer-version message.
- Targeted zero-spend categories appear on Home and are tappable.
- Candidates not built: notes/transaction list, cash-flow/net-worth,
  refund handling, multi-month trends, recurring detection, splits, CSV
  export/import.

## What to plan next

`docs/agents/feature-planning-handoff-2026-12-30.md` already lists the
remaining candidates. The Tier 1 items still unbuilt are:

1. **Entry notes + all-transactions list with search/filter** — closes the
   audit gap; imported statement descriptions are absent from entries today.
2. **Cash-flow and net-worth summary** — income vs spending, savings rate,
   assets minus debts; net-worth aggregation is still out of scope in the
   vision and would need an explicit boundary decision.

Tier 2/3 candidates remain: refund rule, statement reconciliation/CSV
import, splits, recurring/subscription view, multi-month trends, CSV export
or desktop layout.

Do not silently widen scope. If the next slice needs a vision or north-star
change, surface it first and update those docs before writing a scope.

## Decisions to settle in the next session

1. Which candidate is slice 12, if any should be pulled now?
2. Does the chosen feature require any vision update (notably net worth or
   statement import)?
3. What is the smallest user-facing scope with explicit acceptance criteria?
4. Does the local-only statement importer need an extension for the chosen
   feature (for example, notes/descriptions)? If so, record that separately
   and keep `.scratch/` out of tracked files.

## Docs and constraints to carry forward

- Read in order for the next session:
  1. `AGENTS.md`
  2. `docs/agents/feature-planning-handoff-2026-12-30.md`
  3. `docs/agents/slice-11-closeout-handoff.md`
  4. `docs/product/vision.md`
  5. `docs/product/backlog.md`
  6. `docs/architecture/north-star.md`
  7. `docs/architecture/slices/slice-11-architecture.md`
- Real statements, extracted data, and the real backup live only under
  gitignored `.scratch/`. Do not read, copy, or commit them into tracked
  fixtures. Feature tests must use synthetic data.
- Current test baseline: **957 tests / 25 files**, typecheck and build clean.
- Backup format is v3; any slice that changes category or entry data must
  state its backup/schema migration explicitly.
- No new doc folder has been added since `AGENTS.md` was last updated.

## Checks

Docs-only handoff. No tests, typecheck, or build were run.

## Next session prompt

```text
Plan slice 12 after slice 11's monthly targets release.

Read, in order:
1. AGENTS.md
2. docs/agents/slice-12-planning-handoff.md
3. docs/agents/feature-planning-handoff-2026-12-30.md
4. docs/product/vision.md
5. docs/product/backlog.md
6. docs/architecture/north-star.md
7. docs/architecture/slices/slice-11-architecture.md

Using grilling + wayfinder: decide whether to pull a next slice now and which
candidate is the smallest user-facing next slice. First surface any vision or
north-star line that must change; do not silently widen scope. If I approve
the direction, write docs/product/slices/slice-12-scope.md with strictly
user-facing scope (no tables, endpoints, or architecture language), update
docs/product/backlog.md, and write docs/agents/slice-12-scope-handoff.md.
Do not start slice architecture until I approve the scope.
```
