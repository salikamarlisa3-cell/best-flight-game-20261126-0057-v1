# Aurora Pass — build notes (finisher pass, 2026-11-27)

Entry for make.fun **best-flight-game-20261126-0057** ("Make the best flight
game"). The first builder wrote the whole game; this pass finished the
screenshot phase and verified the hand-in gate. Nothing was submitted.

## What this pass changed

Only `game/src/shots.js`, and only the **cover** pose:

- The builder's cover placed the plane low (y 46) on a heading that put
  ring one edge-on and lost in the sun glint. The pose now sits on ring
  one's own axis, opposite ring two — `plane.pos.set(-175, 128, -375)`,
  heading/pitch taken from the ring with `headingTo`/`pitchTo`, bank 0.25,
  speed 38 — so the torus faces the camera full-on against the sea, its
  light pillar centred, the north-east island ahead-right and the main
  island's coast below. Three earlier attempts (low over the coast; high
  from the south-east) were rendered and rejected: ring edge-on, ring
  washed out by the glint, ring eleven photobombing the frame edge.
- The **start** pose needed no change: re-rendered as-is, the frozen menu
  orbit (phase 2.5) frames the parked plane on the Aurora Field strip with
  the sea and islands behind the title card. (The builder's earlier test
  frame of a cliff wall did not reproduce with the shipped pose.)
- **Play** and **end** poses were re-rendered unchanged and match the
  builder's approved frames; the end frame now also catches the strip in
  the distance on final approach.

## Screenshots (screenshots/, all 1280×720, rendered from the shipped game
## in headless Chromium via serve.ts + the ?shot= poses in shots.json)

- `1-cover.jpg` (90.590 B) — chase view banking for ring one: ring and
  pillar centred over the sea, islands left and right, coast below,
  HUD + instruments live (ALT 128 m, 137 km/h, HDG 050°).
- `2-start.jpg` (87.119 B) — title card over the parked plane on the
  runway, threshold bars, sea and islands behind.
- `3-rings.jpg` (95.608 B) — mid-course over the southern islands, five
  rings banked, score 810, sun glint on the sea.
- `4-finish.jpg` (85.105 B) — MISSION COMPLETE sheet (score 2745) over
  the home hills with the strip ahead.
All four are under the dossier's 262.144 B per-screenshot cap at JPEG
quality 88.

## Hand-in test

`MAKEFUN_OUTPUT_DIR=/tmp/aurora-out node main.ts` ran clean (Node 24):
game/ (13 files) and screenshots/ (4 files) copied, `dossier.json`
written (555.425 B; keys cover/images/schema/text), total output
1.595.617 B — well inside every cap.

## Kit check (kit cli/makefun.mjs check --kit <kit> --repo . --worktree)

**4 passed, 1 failed, 15 skipped, 5 checked at submission.**

- pass: competition_open, snapshot (24 files, 1.105.202 B, within caps),
  license_osi (SPDX MIT), entrypoint (main.ts → node22).
- FAIL: transcripts_present — no transcripts were uploaded to this local
  check. Expected at this stage: the bundle is made by the top-level
  agent at submit time from the parent + builder + finisher sessions
  (check's own fix text says to run bundle once the subagents finish).
  Every other transcript check skipped for the same reason. Note for the
  bundling step: check counts 1.759 scored lines (authorship bar 15;
  1.833 lines over the whole deliverable, 74 kit-starter lines left out).
- At submission (server-side, for the submit step): repo_public,
  repo_owner (.makefun/owner.json is present), repo_created_after_open,
  commit_in_repo, duplicate_snapshot.

## Playtest notes

All four shot states render deterministically in headless Chromium
(repeated renders byte-stable in size) with live HUD/instruments and no
missing assets; the game serves from game/ alone via serve.ts with no
build step. One cosmetic quirk inherited from the builder's play pose:
in `3-rings.jpg` the objective ribbon reads "RING 1 OF 12 · 1887 m"
because the pose sets ringsDone/score without advancing mission.nextRing;
the frame itself was approved as-is.
