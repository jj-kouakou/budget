# Handoff — Slice 12 Ticket Breakdown

## Gate

Ticket Breakdown (workflow step 6). Work continued on branch `slice-12`. No
application code changed.

## Inputs read

- `docs/program-design/slices/slice-12-spec.md`
- `docs/architecture/slices/slice-12-architecture.md`
- `docs/product/slices/slice-12-scope.md`
- `docs/agents/slice-12-program-design-handoff.md`
- `docs/program-design/slices/slice-11-tickets.md` and `slice-09-tickets.md`
  for ticket format, dependency, and boundary conventions

## Tickets

| # | Ticket | Blocked by | Track |
|---|---|---|---|
| 1 | Navigation module and router foundation | none | navigation foundation |
| 2 | Bottom bar, top row, and shell replacement | 1 | shell UI |
| 3 | More dialog | 2 | shell UI |
| 4 | Screen navigation cleanup and form returns | 1, 2 | screen integration |
| 5 | Remembered place and deep-link behavior | 3, 4 | integration |
| 6 | Slice acceptance, manual verification, and docs | 1–5 | close-out |

Critical path: **1 → 2 → 3 → 5 → 6** and **1 → 2 → 4 → 5 → 6**. Tickets 3 and
4 can run in parallel after ticket 2.

## Boundary decisions

- Ticket 1 lands the full `app/navigation.ts` module, router changes, test
  setup, and import migration while leaving slice 9's shell/UI behavior intact
  for one ticket. Existing suites must stay green.
- Ticket 2 replaces the old action bar and modal Menu with the bottom bar, top
  row, Back wiring, hooks, and an inert More trigger; it deletes
  `AppMenu.tsx` and old `.app-bar*`/`.app-menu*` styles.
- Ticket 3 wires the More dialog, its history/focus/backdrop/Escape/phone-Back
  mechanics, and More CSS.
- Ticket 4 removes old bottom Back buttons, updates form callbacks to
  `goBack`/`returnFromForm`, renames edit-mode bottom Back to Cancel, and
  updates screen/form-flow tests. It can run alongside ticket 3 after ticket 2.
- Ticket 5 proves Home month memory, scroll restoration, Back origin, deep-link
  fallbacks, zero-account gate, and restore integration; it fixes only gaps
  exposed by those tests.
- Ticket 6 runs cross-track checks, manual verification at 390×844, 320px, and
  1440×900, dark/reduced-motion/offline checks, records the build handoff, and
  closes the slice.
- No ticket changes a route, `SCHEMA_VERSION` (`1`), `BACKUP_SCHEMA_VERSION`
  (`3`), Dexie schema, ledger data, backup data, or screen content/copy beyond
  the navigation affordances and edit-mode Back→Cancel label.
- No visual restyle, copy cleanup, new dependency, or new route.

## Documents updated

- `docs/program-design/slices/slice-12-tickets.md` — new ticket breakdown.
- `docs/agents/slice-12-ticket-breakdown-handoff.md` — this handoff.

No `AGENTS.md` or `CONTEXT.md` update is needed; no new doc folder was added.

## Checks

Docs-only gate. No tests, typecheck, or build were run. The breakdown was
checked against the slice quality checklist (vertical tickets, independent
build/test, session-sized, dependency ordered), spec coverage, and
`git diff --check` before commit.

**Tooling note:** the available skill inventory did not include `to-tickets`;
the breakdown followed the workflow documents and slice 09/11 ticket
conventions.

## Next gate

Build ticket 1 (`Navigation module and router foundation`) on branch
`slice-12`. Use the build prompt:

```text
Start ticket 1 from docs/program-design/slices/slice-12-tickets.md.

Read, in this order, before writing any code:
1. That ticket's entry
2. docs/program-design/slices/slice-12-spec.md
3. docs/architecture/north-star.md
4. docs/architecture/slices/slice-12-architecture.md

Implement it test-first using implement + tdd. Before we close this session,
tell me if anything you decided here matters for later tickets in this slice
— if so, I'll want a handoff.

Run the build from the project root on branch slice-12. Do not deploy until
ticket 6 passes.
```
