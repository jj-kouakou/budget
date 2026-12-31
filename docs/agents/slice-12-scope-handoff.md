# Handoff — Slice 12 Scope

## Gate

Slice Scoping / Backlog (workflow step 3, recurring — next slice after slice
11, initiated by a UI/navigation reassessment). No application code changed.

## Inputs read

- `AGENTS.md`
- `docs/agents/slice-12-planning-handoff.md`
- `docs/agents/feature-planning-handoff-2026-12-30.md`
- `docs/product/vision.md`
- `docs/product/backlog.md`
- `docs/architecture/north-star.md`
- `docs/architecture/slices/slice-11-architecture.md`
- `docs/product/slices/slice-11-scope.md`
- `CONTEXT.md`
- `docs/workflow.md` (slice scoping, reusable prompts, git conventions)

## Reassessment evidence

Ran the app at 390×844 with a synthetic ledger (3 accounts, 12 categories, 28
entries) and walked every screen. Confirmed in the browser:

- Home at November → Menu → Income → Back landed on December (today’s month).
- Home scroll 232px → Groceries → scroll 0 → Back → scroll 0.
- Accounts and Backup had no Back control; Categories, Income, and Transfers
  put Back below their content.
- The modal Menu held 10 destinations in three groups (Record / Browse /
  Manage), closed after every pick, and had no active-location state.
- The bottom bar exposed only Add expense + Menu.

The `ui-ux-pro-max` guidelines were consulted for mobile navigation, back
behaviour, active state, and sticky-bar padding.

## Product direction decisions

The owner chose **Option A — bottom tab bar + centre Add** from three proposed
directions (A: bottom bar; B: single ledger shell with segmented tabs + FAB;
C: menu as a real hub).

| Decision | Choice |
|---|---|
| Main navigation | Visible bottom bar: Home · Income · Add expense · Transfers · Accounts |
| Current location | Clearly marked and announced; not colour alone |
| Centre Add | Always starts Add expense; no chooser |
| Add income / transfer | Stay on their own screens |
| Categories / Backup | Under a small More control, with a clear way back |
| Old Menu | Removed as main navigation |
| Back behaviour | Returns to the screen, month, and place left; phone Back does the same |
| Home month | Survives switching to another main section and back in the same session |
| Entry forms | Hide the bar; keep Cancel and top Back; return to origin |
| Scope boundary | Phone navigation only; no visual restyle, content cleanup, or ledger/backup change |
| Device | Phone only; wider screens keep working without redesign |

Options B and C were not chosen. The audit’s separate visual findings
(duplicate account labels, verbose target copy, Categories row buttons, mixed
jobs on Accounts, repeated Backup wording) are deliberately deferred.

## Documents updated

- `docs/product/slices/slice-12-scope.md` — new user-facing scope for slice 12.
- `docs/product/backlog.md`
  - Destination mentions moving between sections without losing place.
  - Slice 12 row added as **In progress — scope written 2026-12-30**.
  - Order rationale records the 2026-12-30 UI reassessment and owner choice.

No `AGENTS.md` update is needed: no new doc folder was added. No `CONTEXT.md`
change: no new domain term was introduced.

## Checks

Docs-only gate. No app tests, typecheck, or build were run. Files were checked
for table formatting, user-facing scope language (no database, endpoint, or
architecture prescriptions), and consistency with the backlog and vision.

Browser audit only: synthetic ledger in a gitignored `.scratch/ui-audit/`
fixture; no tracked fixture, statement, or real ledger data was copied. Dev
servers and audit tabs were closed after the audit; the scratch seed was
removed.

**Tooling note:** the available skill inventory in this session included
`ui-ux-pro-max` and `grilling`, not `wayfinder`; the gate used the workflow
documents, the browser audit, and the owner’s choice rather than a missing
skill.

## Open questions for slice 12 architecture

- How the bottom bar and top More/Back header are structured and shared across
  screens without duplicating navigation markup.
- How the app remembers the origin screen, Home month, and list place: browser
  history state, a return-route convention, scroll restoration, or a small
  navigation module. Must work with the phone Back gesture and deep links.
- Which tab is marked active on category detail, Categories, and Backup.
- How the More control opens, closes, traps focus if modal, and returns to its
  origin.
- How entry forms hide the bar while preserving the origin for cancel/save.
- How existing route parsing and tests change, including the forced Accounts
  gate with zero accounts.
- How the wider-screen breakpoint treats the bottom bar and More/Back controls.
- What accessibility semantics announce the current tab and back control.

These are architecture decisions; the scope does not prescribe them.

## Next gate

Slice 12 architecture. Cut branch `slice-12` when starting that gate.

Prompt for the next session:

```text
Slice architecture for slice 12: visible phone navigation and remembered place.

Read first, in order:
1. docs/architecture/north-star.md
2. docs/architecture/slices/slice-11-architecture.md (latest slice architecture)
3. docs/product/slices/slice-12-scope.md
4. docs/product/vision.md
5. docs/agents/slice-12-scope-handoff.md

Using wayfinder, domain-modeling, and codebase-design: decide only what THIS
slice needs, extending the existing architecture rather than restarting it.
Cover the shared bottom bar and top header, More/Back controls, remembering
origin/month/scroll across navigation, active-tab semantics, entry-form focus
mode, the zero-account gate, and wider-screen behaviour. If anything is
genuinely expensive to change later, stop and flag it back to me instead of
deciding it unilaterally.

Write the result to docs/architecture/slices/slice-12-architecture.md.
```
