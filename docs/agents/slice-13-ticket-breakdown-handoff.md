# Handoff — Slice 13 Ticket Breakdown

## Gate

Ticket Breakdown (workflow step 6). Branch `slice-13` continues from the
program-design gate. No application code changed.

## Inputs read

- `docs/program-design/slices/slice-13-spec.md`
- `docs/agents/slice-13-spec-handoff.md`
- `docs/architecture/slices/slice-13-architecture.md`
- `docs/product/slices/slice-13-scope.md`
- `docs/program-design/slices/slice-12-tickets.md` (format reference)
- Current source/test seams named in the spec (`router`, `navigation`,
  `ledgerShared`, `ledgerAccounts`, `AccountsScreen`, `EntryEditorScreen`,
  `App`, and their tests)

## Tickets and dependency order

| # | Ticket | Blocked by | Track |
|---|---|---|---|
| 1 | Account entries read model and shared balance effects | none | ledger |
| 2 | Account route, navigation metadata, and entry-form return helper | none | routing/navigation |
| 3 | Account entries screen, shared copy helpers, and App route | 1, 2 | account view |
| 4 | Accounts open button and Accounts→account flow | 2, 3 | accounts entry |
| 5 | Entry correction returns to an account-origin list | 2, 3 | correction return |
| 6 | Slice acceptance, manual verification, and docs | 1–5 | close-out |

Critical path: **1 → 3 → 4 → 6** and **2 → 3 → 5 → 6**. Tickets 1 and 2 run in
parallel; tickets 4 and 5 run in parallel after ticket 3.

## Boundary decisions recorded

1. Ledger read model (ticket 1) lands first with no UI; `accountEffects`
   refactor keeps `listAccountBalances` output identical.
2. Router/navigation seam (ticket 2) is independent and parallel to ticket 1.
3. Account view, shared balance/copy helpers, App route switch, and list CSS
   land together (ticket 3) as one vertical account-view step; deep link is the
   test entry point before the Accounts button exists.
4. Accounts open button (ticket 4) and EntryEditor return wiring (ticket 5)
   split for session size and parallel work; ticket 5 starts tests from the
   account deep link, so it does not depend on ticket 4.
5. Cross-track scroll, Add expense from account view, restore/live updates,
   full flow, manual verification, build, and handoff land in ticket 6.
6. No data/backup/existing-route change: `SCHEMA_VERSION` 1,
   `BACKUP_SCHEMA_VERSION` 3, no new index/table/cache/settings write.
7. No visual restyle or scope creep beyond the specified classes/copy.
8. No new dependency.

## Documents updated

- `docs/program-design/slices/slice-13-tickets.md` — new ticket breakdown.
- `docs/agents/slice-13-ticket-breakdown-handoff.md` — this handoff.

No `AGENTS.md` update is needed; no new doc folder was added. No `CONTEXT.md`
change; no new domain term. `docs/product/backlog.md` remains slice 13 in
progress until close-out.

## Checks

Docs-only gate. No app tests, typecheck, or build were run. The ticket doc was
checked for dependency ordering, vertical slices, spec coverage, exact file
boundaries, existing-test-change mapping, and `git diff --check` before commit.

**Tooling note:** the available skill inventory did not include `to-tickets`;
the breakdown followed the workflow documents and prior ticket conventions.

## Open questions for Build

No product or interface decision is left open. The build should follow the
spec exactly; stop and report if any ticket hits a contradiction, needs a
schema/backup change, or an acceptance criterion cannot be verified. The one
implementation judgment left to build is whether `App.test.tsx` account-route
coverage uses dedicated tests or fixed-id table rows; either is acceptable as
long as the cases in ticket 3/4/6 are covered.

## Next gate

Build ticket 1 (`Account entries read model and shared balance effects`) on
branch `slice-13`. Use the build prompt:

```text
Start ticket 1 from docs/program-design/slices/slice-13-tickets.md.

Read, in this order, before writing any code:
1. That ticket's entry
2. docs/program-design/slices/slice-13-spec.md
3. docs/architecture/north-star.md
4. docs/architecture/slices/slice-13-architecture.md

Implement it test-first using implement + tdd. Before we close this session,
tell me if anything you decided here matters for later tickets in this slice —
if so, I'll want a handoff.

Run the build from the project root on branch slice-13. Do not deploy until
ticket 6 passes.
```
