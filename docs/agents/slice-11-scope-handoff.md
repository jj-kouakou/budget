# Handoff — Slice 11 Scope

## Gate

Slice Scoping / Backlog (workflow step 3, recurring — next slice after slice
10). No application code changed.

## Inputs read

- `docs/agents/feature-planning-handoff-2026-12-30.md`
- `docs/product/vision.md`
- `docs/product/backlog.md`
- `docs/architecture/north-star.md`
- `docs/architecture/slices/slice-10-architecture.md`

## Product direction decisions

The owner approved moving one boundary only:

- **Allowed:** optional recurring monthly category targets (planned vs actual),
  with no rollover, no envelope enforcement, and no forecasting.
- **Still out of scope:** overall monthly target, income targets, per-month
  overrides/start months, target history, alerts/reminders, statement
  import/reconciliation, recurring-bill detection, splits, notes/transaction
  list, net-worth aggregation, sync, sharing, multi-currency, and laptop view.

Slice 11 was chosen over entry notes + all-transactions, refund handling, and
multi-month trends because it is the most direct answer to the owner’s
“make changes where necessary” goal now enabled by the vision change.

## Target model decisions

| Decision | Choice |
|---|---|
| Cadence | One recurring monthly target per expense category |
| Months covered | Every month viewed; no start date or per-month override |
| Where shown | Home category rows + category detail |
| Where edited | Category add/edit form; blank field removes target |
| Eligible categories | Expenses and Both; not Income-only |
| Overall target | None; category targets only |
| Enforcement | None; remaining/over is informational text, never blocking |

Archived or Income-only categories hide their target; changing back restores
the same target. Targets are included in backups; old backups restore with no
targets, and older app copies reject the newer backup with their existing
newer-version message.

## Documents updated

- `docs/product/vision.md`
  - “What it is” now permits optional monthly category target comparisons and
    rejects rollover/enforcement/forecasting.
  - Ultimate workflow step 4 mentions target progress.
  - Out-of-scope bullet now excludes envelope limits, rollover, enforced
    over-budget states, and forecasts, while keeping optional target
    comparisons in scope.
- `docs/product/slices/slice-11-scope.md` — new user-facing scope for slice 11.
- `docs/product/backlog.md`
  - Destination mentions optional targets.
  - Slice 11 row added as **In progress — scope written 2026-12-30**.
  - Order rationale records the 2026-12-30 feature-planning decision.
  - Out-of-scope bullet updated to match the vision.

No `AGENTS.md` update is needed: no new doc folder was added.

## Checks

Docs-only gate. No app tests, typecheck, or build were run. Files were checked
for table formatting, vision wording consistency, and user-facing scope
language (no database, endpoint, or architecture prescriptions).

**Tooling note:** the available skill inventory in this session included
`grilling` and not `wayfinder`; the gate used `grilling` plus the workflow
documents and backlog rather than a missing skill.

## Open questions for slice 11 architecture

- Where target data lives and how it is validated.
- Backup version/migration shape and compatibility with v2 backups.
- How archived/income-only target hiding-and-restoring is represented.
- Home and category-detail presentation without disturbing the existing
  headline/last-month comparison.
- How the target input fits the category add/edit form and phone widths.

These are architecture decisions; the scope does not prescribe them.

## Next gate

Slice 11 architecture. Cut branch `slice-11` when starting that gate.

Prompt for the next session:

```text
Slice architecture for slice 11: monthly category targets.

Read first, in order:
1. docs/architecture/north-star.md
2. docs/architecture/slices/slice-10-architecture.md (latest slice architecture)
3. docs/product/slices/slice-11-scope.md
4. docs/product/vision.md
5. docs/agents/slice-11-scope-handoff.md

Using wayfinder, domain-modeling, and codebase-design: decide only what THIS
slice needs, extending the existing architecture rather than restarting it.
Cover target storage and validation, backup version/migration, archived and
side-change behavior, Home/category-detail presentation seams, and the
category-form input. If anything is genuinely expensive to change later, stop
and flag it back to me instead of deciding it unilaterally.

Write the result to docs/architecture/slices/slice-11-architecture.md.
```
