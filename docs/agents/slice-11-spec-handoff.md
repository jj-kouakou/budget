# Handoff — Slice 11 Program Design

## Gate

Slice Program Design (workflow step 5). Work continued on branch `slice-11`.
No application code changed.

## Inputs read

- `docs/architecture/slices/slice-11-architecture.md`
- `docs/product/slices/slice-11-scope.md`
- `docs/agents/slice-11-architecture-handoff.md`
- `docs/architecture/north-star.md`
- `CONTEXT.md`
- `docs/program-design/slices/slice-10-spec.md` for format and existing
  conventions

## Decisions resolved in the spec

- Exact target field copy and IDs: add uses visible/accessible
  **Monthly target (optional)** with `id="category-target"`; edit uses the
  same visible label with a row-specific id and unique accessible name
  **Monthly target (optional) for {category name}**.
- Target parsing/error copy: blank is no target on add / clear on edit; invalid
  input shows `Enter a positive monthly target.`; ledger codes map to exact
  messages in spec §5.3.
- Focus: no target-specific autofocus; add group action still focuses name;
  add success clears target and returns focus to name.
- Shared progress formatter `app/targetProgress`:
  `Target $500.00 · $80.00 remaining` / `Target $500.00 · $50.00 over`;
  accessible fragment `target $500.00, $80.00 remaining` / `target $500.00,
  $50.00 over`; `isOver` for optional styling only.
- Home accessible names preserve existing text without targets and append the
  target fragment when present. Targeted zero-spend rows are included and
  tappable; untargeted zero rows remain omitted/disabled.
- Category detail places target progress after `Spent` and before the entry
  list/empty state.
- Side-change warning carries the fully resolved `CategoryInput`; Income-side
  edits omit target to preserve a hidden target, Expense-side blank sends
  `null` clear, valid input sends the number.
- `updateCategory` normalizes the category row with `put`, omitting the target
  property when cleared; `setCategoryArchived` patches only `archived`.
- Backup v3 fixtures: v2 helpers have no target; v3 helpers carry optional
  targets; v3 invalid targets are `damaged`; v4 is newer-version; existing v2
  fixtures remain valid.
- No prototype was needed; target input/progress reuse existing form and list
  patterns, with 320px covered by screen tests/manual verification.

## Documents updated

- `docs/program-design/slices/slice-11-spec.md` — new program design spec.
- `docs/agents/slice-11-spec-handoff.md` — this handoff.

No `AGENTS.md` update is needed; no new doc folder was added. No `CONTEXT.md`
change beyond the architecture gate.

## Checks

Docs-only gate. No tests, typecheck, or build were run. `git diff --check`
was run before commit. No prototype file was created or retained.

## Next gate

Slice 11 Ticket Breakdown. Prompt:

```text
Break slice 11's spec into buildable tickets.

Read: docs/program-design/slices/slice-11-spec.md.

Using to-tickets: propose an ordered list of tickets, each independently
shippable and testable, sized to fit comfortably in one build session. For
each ticket, name what it depends on so ordering reflects real dependencies,
not just spec order. Flag any boundary decision you're unsure about rather
than silently picking one.

Write the result to docs/program-design/slices/slice-11-tickets.md, and
summarize the list back to me before I start building.
```
