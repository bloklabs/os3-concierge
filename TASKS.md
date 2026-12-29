# TASKS — OS3 Concierge

Shared source of truth for lanes. PRODMGR keeps it current.
Repo: `bloklabs/os3-concierge`. Live: https://bloklabs.github.io/os3-concierge/

## FIXES

- **F0 — DONE 2026-12-29: CI audit gate green again.** PR #8 merged as
  `d999569`, live and verified. Vulnerable dev dependencies updated; gate
  unchanged. 4 moderate advisories remain below the gate (`glob`, `minimatch`,
  `workbox-build`, `vite-plugin-pwa`); npm offers only a downgrade.
  PR #7 and PR #6 can now be rebased and shipped.

- **F1 — Saved card titles unreadable at 390px.** PR #6 open since 2026-09-12
  (`nerv/667d5990a13e-readable-titles`), 1 commit behind `main`. No lane.
  Next: rebase, green CI, merge, verify live. Or close if superseded.

- **F2 — Place names starting with a request word are sent to Concierge, not
  saved.** Reported 2026-12-29 by the F0 thread: capture text beginning with
  words such as "Book", "Find" or "Check" is treated as a Concierge request,
  so a real place with that word in its name is not saved as a place. Older
  than F0. Not reproduced by PRODMGR. No lane. Next: reproduce, then fix with
  a test.

## FEATURES

- None in flight.

## HOUSEKEEPING

- **H1 — Stale remote branches.** Merged by squash, safe to delete after check:
  `nerv/667d5990a13e`, `nerv/667d5990a13e-missions`,
  `release/concierge-readable-titles`, `codex/os3-concierge-actions-node24`,
  `codex/os3-concierge-migration-20260826`, `feat/wander-pwa`.

## NOT THIS REPO

- **X1 — Family-unit admin/primary permissions (P0, 2026-12-28).** This repo has
  no family units, roles, or admin code. That code is in
  `unitary-internal/os1-concierge` (NERV project `os1-concierge`). Must be
  routed there; PRODMGR of this project cannot work in another project.
