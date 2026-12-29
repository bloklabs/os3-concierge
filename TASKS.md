# TASKS — OS3 Concierge

Shared source of truth for lanes. PRODMGR keeps it current.
Repo: `bloklabs/os3-concierge`. Live: https://bloklabs.github.io/os3-concierge/

## FIXES

- **F0 — CI red on every PR: `npm audit --audit-level=high` gate fails.**
  Seen 2026-12-29 on docs-only PR #7: 15 advisories (5 high, 2 critical) in
  `vite` 8.2.x, `terser` and others. Blocks every merge and deploy. Thread
  "Fix red CI: dependency audit gate" requested 2026-12-29.

- **F1 — Saved card titles unreadable at 390px.** PR #6 open since 2026-09-12
  (`nerv/667d5990a13e-readable-titles`), 1 commit behind `main`. No lane.
  Next: rebase, green CI, merge, verify live. Or close if superseded.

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
