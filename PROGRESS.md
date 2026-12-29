# PROGRESS — OS3 Concierge

Newest first. One entry per real state change.

## 2026-12-29

- GitHub push works again. Draft PR #7 opened for `TASKS.md` and `PROGRESS.md`.
- CI on PR #7 failed in the `npm audit --audit-level=high` step: 15 advisories
  (5 high, 2 critical) in dev toolchain. Not caused by PR #7. Blocks all merges.
- Thread requested to update dependencies and get CI green.
- FIX: F0 done. PR #8 merged as `d999569`; CI and Pages deploy green. Exact
  `fast-uri` and `brace-expansion` override pins had held vulnerable versions;
  now caret ranges. `vite` 8.4.6, `vitest` 4.1.12.
  Live https://bloklabs.github.io/os3-concierge/ serves that commit; offline
  capture works and survives an offline reload.
- FIX: F1 done. PR #6 rebased onto `main` (dropped obsolete isolated-release
  workflow change) and merged as `f70fd99`; CI and Pages deploy green.
  `.card h3` now wraps (`white-space: normal; overflow-wrap: anywhere`) with
  `test/browser/card-titles.spec.js` regression. Live
  https://bloklabs.github.io/os3-concierge/ verified at 390px and offline.
- FIX: F2 done. Reproduced `isMissionPrompt` routing place names like "Book Club
  Bar" and "Find Me Coffee" to Concierge missions. Narrowed `isMissionPrompt`
  in `src/lib/mission-store.js` to clear request phrasing, labeled the compose
  button `Save` vs `Ask`, and added a one-tap `Save place` button when
  Concierge phrasing matches. Added unit tests in `test/missions.test.js` and
  browser tests in `test/browser/capture-routing.spec.js`.

## 2026-12-28

- PRODMGR lane started. `TASKS.md` and `PROGRESS.md` created (were missing).
- State: `main` = `fb41f46` (2026-09-10, normal-prompt restaurant missions, PR #4).
  Live site answers HTTP 200. No active lanes or chats.
- One open PR: #6 card-title wrap fix, stale since 2026-09-12.
- P0 "family units: anyone can change owner/admin" received. Code is not in
  this repo; it is in project `os1-concierge`. Not started here. Needs reroute.

## Shipped earlier (from git history)

- 2026-09-10 — FEATURE: normal Concierge prompt runs durable restaurant missions (#4).
- 2026-09-07 — FEATURE: restaurant voice handoff, offline OS3 reports (#3).
- 2026-08-26 — FIX: GitHub Actions runtimes updated (#2).
- 2026-08-26 — FEATURE: CC77 Wander migrated to OS3 Concierge (#1).
