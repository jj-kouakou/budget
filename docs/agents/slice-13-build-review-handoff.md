# Handoff — Slice 13 Build + Review

## Scope reviewed

- Fixed point: `master` (`ec70c91`, `docs: scope slice 13 entries by account`).
- Diff command: `git diff master...HEAD` (three-dot).
- Commits reviewed:
  - `cadcfda` — `docs: architecture for slice 13 entries by account`
  - `95c598e` — `docs: program design for slice 13 entries by account`
  - `bee244c` — `docs: ticket breakdown for slice 13 entries by account`
  - `d8e53be` — `ticket 1: account entries read model and shared balance effects`
  - `b784e8d` — `ticket 2: account route, navigation metadata, and entry-form return helper`
  - `58aa4d6` — `ticket 3: account entries screen, shared copy helpers, and App route`
  - `7757a41` — `ticket 4: Accounts open button and Accounts-to-account flow`
  - `eb92466` — `ticket 5: entry correction returns to an account-origin list`
  - `c4173bd` — `ticket 6: slice acceptance and cross-track tests`
  - `7b6a1df` — `review fixes: deduplicate segment parsing, align copy, and strengthen tests`
- Review run in fresh reviewer subagents with only the diff, standards, spec,
  architecture, tickets, and prior close-out. No build transcript was passed.

Model-independence limitation: build and reviewer subagents ran on the same
model family (`DeepSeek-V4.1-Flash-1214`, reviewer low effort); the reviewers
were fresh contexts, not a different model family.

## Review findings and resolutions

### Standards axis

No P0–P2 findings; three P3 maintainability findings:

1. **Test unmount bug in `AccountEntriesScreen.test.tsx`** — `renderScreen(overdrawn.id)`
   result was discarded and the already-unmounted first view was unmounted
   twice. Fixed by capturing `overdrawnView` and unmounting it.
2. **Duplicated route segment parsing** — `parseAccountId` duplicated
   `parseEntryId`. Fixed by one shared `parsePathSegment(path, prefix)` used by
   both `/accounts/` and `/entry/` parsing; spec/tickets updated.
3. **`accountEntryKindLabel` one-expression wrapper** — replaced with exported
   `ACCOUNT_ENTRY_KIND_LABELS` record used by the screen and accessible-name
   helper; architecture/spec/tickets updated.

Explicit no-finding axes: test conventions (other than isolation bug), domain
modeling, codebase design, remaining `ts-*` rules, `pj-*` conventions, and
cross-boundary route dispatch.

### Spec and acceptance axis

1. **P2 — account summary separator conflict:** copy contract/architecture
   specified `type · balance` while the spec JSX sample used a space only.
   Resolved to the dot: implementation renders `{' · '}`, spec JSX updated, and
   the screen test asserts the summary text.
2. **P2 — build/manual handoff missing:** resolved by
   `docs/agents/slice-13-build-handoff.md` and this review handoff.
3. **P3 — existing App route tables lacked account route:** added
   `#/accounts/missing` rows to the active-tab, bar/More/Back, and Add expense
   reachability tables (`Account not found` heading), preserving exhaustive
   route coverage.
4. **P3 — save-path/editor restore and balance assertions:** added Rename and
   starting-point save cases asserting the open button reappears with updated
   name/balance; added header-balance assertion in the account-origin expense
   save test.
5. **P3 — same test unmount bug as Standards #1:** fixed.
6. **Minor coverage notes:** added type-label assertions for savings/credit in
   the header test and a destination-side transfer save case before removal.

No open review findings remain.

## Re-verification

After review fixes and the stabilized App test:

- `npm test`: **27 files, 1051 tests passed**.
- `npm run typecheck`: clean.
- `npm run build`: clean; PWA precache 12 entries; bundle
  `dist/assets/index-CrGglcwp.js`, CSS `dist/assets/index-C297PDPu.css`.
- Scoped App account-view re-run after stabilizing the async save assertion:
  9 passed.

Manual evidence and limits are recorded in
`docs/agents/slice-13-build-handoff.md`. Close-out (workflow step 9) remains a
separate pass.
