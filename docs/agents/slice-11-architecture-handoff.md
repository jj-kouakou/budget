# Handoff — Slice 11 Architecture

## Gate

Slice Architecture (workflow step 4). Branch `slice-11` was cut from `master`
at the start of this gate. No application code changed.

## Inputs read

- `docs/architecture/north-star.md`
- `docs/architecture/slices/slice-10-architecture.md`
- `docs/product/slices/slice-11-scope.md`
- `docs/product/vision.md`
- `docs/agents/slice-11-scope-handoff.md`
- Existing category, report, backup, and screen code needed to extend the
  established seams

## Architecture decisions

- Target data lives as one optional positive safe-integer
  `Category.monthlyTargetMinor`; no target collection, no entry change.
- `CategoryInput.monthlyTargetMinor?: number | null`: `undefined` preserves on
  update, `null` clears, a number sets; an explicit target requires an
  Expense-capable resulting side.
- Targets are hidden, not deleted, when a category is archived or changed to
  Income-only; changing back restores the same target.
- `domain/targets` owns target validity, visibility, and progress. Ledger
  reports attach `TargetProgress` to `CategorySpend` and `CategoryEntries`;
  screens do not recompute visibility.
- Home includes active visible-target categories even with zero spending so a
  target is visible before the first purchase. Untargeted zero-spend categories
  keep their existing omission.
- `CategoriesScreen` gains the optional target field; Home and category detail
  use one shared formatter (`app/targetProgress`) for target and
  remaining/over text.
- `SCHEMA_VERSION` stays `1`; no Dexie schema or boot migration change.
  `BACKUP_SCHEMA_VERSION` becomes `3`, with a no-op v2 → v3 migration and
  optional target validation in `parseCategory`.
- No new route, dependency, or north-star change. `CONTEXT.md` gains
  **Monthly target** and **Target progress**.

Full architecture:
`docs/architecture/slices/slice-11-architecture.md`.

## Documents updated

- `CONTEXT.md` — **Category** mentions the optional monthly target; new terms
  **Monthly target** and **Target progress**.
- `docs/architecture/slices/slice-11-architecture.md` — new architecture doc.
- `docs/agents/slice-11-architecture-handoff.md` — this handoff.

No `AGENTS.md` update is needed; no new doc folder was added.

## Checks

Docs-only gate. No app tests, typecheck, or build were run. The architecture
doc was checked for scope coverage, consistency with slice 10 seams, and
`git diff --check` was run before commit.

## Open questions for Program Design

No expensive decision is left open. The next gate should turn these into
concrete types, copy, and call stacks:

- exact target input labels, helper/error copy, and focus/announcement behavior
  on the category form;
- exact target progress markup and accessible names on Home and category
  detail;
- test fixtures for v2/v3 backups and targeted zero-spend rows;
- how the category form warning object carries target semantics for both
  direct save and side-change confirmation.

## Next gate

Slice 11 Program Design. Prompt:

```text
Turn slice 11's architecture into a formal program design spec.

Read: docs/architecture/slices/slice-11-architecture.md,
docs/product/slices/slice-11-scope.md, and
docs/agents/slice-11-architecture-handoff.md.

Using to-spec, resolve every open question into concrete types, copy, and call
stacks — nothing should be left ambiguous enough that two engineers could
implement it differently. If a UI or state model choice needs a quick sanity
check before it is locked into the spec, use prototype first and tell me what
you tried.

Write the result to docs/program-design/slices/slice-11-spec.md.
```
