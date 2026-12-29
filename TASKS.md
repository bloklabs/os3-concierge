# TASKS — OS3 Concierge

Shared source of truth for lanes. PRODMGR keeps it current.
Repo: `bloklabs/os3-concierge`. Live: https://bloklabs.github.io/os3-concierge/

## FIXES

- **F0 — DONE 2026-12-29: CI audit gate green again.** PR #8 merged as
  `d999569`, live and verified. Vulnerable dev dependencies updated; gate
  unchanged. 4 moderate advisories remain below the gate (`glob`, `minimatch`,
  `workbox-build`, `vite-plugin-pwa`); npm offers only a downgrade.
  PR #7 and PR #6 can now be rebased and shipped.

- **F1 — DONE 2026-12-29: Saved card titles wrap cleanly at 390px.** PR #6
  rebased onto `main` (dropping the obsolete isolated-release workflow change
  and workflow test), merged as `f70fd99`, live and verified on
  https://bloklabs.github.io/os3-concierge/ at 390px including offline reload.

- **F2 — DONE 2026-12-29: Place names starting with request words save as
  places instead of routing to Concierge.** Reproduced on `main`:
  `isMissionPrompt` in `src/lib/mission-store.js` matched bare words (`book`,
  `find`, `check`, `call`, `reserve`, `burger`, etc.) anywhere in capture text,
  routing names such as "Book Club Bar", "Find Me Coffee", and "Check In Cafe"
  to missions instead of place capture. Tightened `isMissionPrompt` to require
  clear request phrasing (preserving URLs, multi-line lists, and venue names),
  labeled the compose button `Save` vs `Ask`, and exposed a one-tap
  `Save place` override when Concierge phrasing is detected. Covered by unit
  tests in `test/missions.test.js` and browser tests in
  `test/browser/capture-routing.spec.js`.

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
