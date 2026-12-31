# Handoff — Slice 11 Ticket Breakdown

## Gate

Ticket Breakdown (workflow step 6). Work continued on branch `slice-11`. No
application code changed.

## Inputs read

- `docs/program-design/slices/slice-11-spec.md`
- `docs/product/slices/slice-11-scope.md`
- `docs/architecture/slices/slice-11-architecture.md`
- `docs/agents/slice-11-spec-handoff.md`
- `docs/program-design/slices/slice-10-tickets.md` for ticket format and
  dependency conventions

## Tickets

| # | Ticket | Blocked by | Track |
|---|---|---|---|
| 1 | Target domain model and pure rules | none | data foundation |
| 2 | Backup v3 records and restores targets | 1 | data safety |
| 3 | Category target writes and preservation | 1, 2 | data foundation |
| 4 | Report target progress and targeted zero rows | 1, 3 | read model |
| 5 | Set and clear targets on the Categories form | 3 | category management |
| 6 | Shared progress formatter and Home target display | 4 | progress UI |
| 7 | Category detail target progress | 4, 6 | progress UI |
| 8 | Slice acceptance, manual verification, and docs | 1–7 | close-out |

Critical path: **1 → 2 → 3 → 4 → 6 → 7 → 8**, with ticket **5** able to run
after 3 alongside 4.

## Boundary decisions

- Target is an optional category property from ticket 1; no expand–contract
  cutover and no Dexie schema change.
- Backup v3 lands before target writes/UI (ticket 2 before 3–7), so no target
  can be exported in a v2 envelope.
- Report read models land before progress UI; screens do not recompute target
  visibility or progress.
- Category form target input (5) and report read model (4) are independent
  after ticket 3.
- Home formatter/display (6) and category detail (7) are split for session
  size; 7 reuses the formatter created in 6.
- No new route, dependency, table, index, or migration; `SCHEMA_VERSION` stays
  `1`, `BACKUP_SCHEMA_VERSION` becomes `3` in ticket 2.

## Documents updated

- `docs/program-design/slices/slice-11-tickets.md` — new ticket breakdown.
- `docs/agents/slice-11-ticket-breakdown-handoff.md` — this handoff.

No `AGENTS.md` or `CONTEXT.md` update is needed; no new doc folder was added.

## Checks

Docs-only gate. No tests, typecheck, or build were run. `git diff --check` was
run before commit.

**Tooling note:** the available skill inventory did not include `to-tickets`;
the breakdown followed the workflow documents and slice 10 convention.

## Next gate

Build ticket 1 (`Target domain model and pure rules`). Use the build prompt:

```text
Start ticket 1 from docs/program-design/slices/slice-11-tickets.md.

Read, in this order, before writing any code:
1. That ticket's entry
2. docs/program-design/slices/slice-11-spec.md
3. docs/architecture/north-star.md
4. docs/architecture/slices/slice-11-architecture.md

Implement it test-first using implement + tdd. Before we close this session,
tell me if anything you decided here matters for later tickets in this slice
— if so, I'll want a handoff.
```

Run the build from the project root on branch `slice-11`. Do not deploy until
ticket 8 passes.
