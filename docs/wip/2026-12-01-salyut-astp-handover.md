# Skylab, Salyut 7, Apollo–Soyuz: handover

For the agent that picks up after the 2026-12-01 session. The plan is
[`2026-12-01-skylab-salyut7-astp-plan.md`](2026-12-01-skylab-salyut7-astp-plan.md); this file is the
state it was left in and what comes next.

## Read first

1. `AGENTS.md`, `CLAUDE.md`, `~/.config/AGENTS.md` (truthfulness above all).
2. The memory index: `~/.claude/projects/-work-orrery-main/memory/MEMORY.md`.
3. `docs/adr/TA.md`, then the README of every folder you edit.

## State

- **Branch `tech-debt/0.9.12`, not pushed.** Every commit of the round is a checkpoint
  ("checkpoint, not pushed"). Nothing in this round has been through the ship flow or CI.
- **E2E has not been run.** The operator's standing rule: no e2e until they confirm.
- **Done (plan "Order" 1 to 4):** the Apollo–Soyuz docking; Skylab (model, `/skylab`, the Skylab 2
  docking, Skylab 1 as a mission); Soyuz 19 as a mission; Salyut 7 (model, `/salyut-7`, the
  Salyut 7 launch and Soyuz T-13 missions, the T-13 rescue docking, the T-15 second docking);
  programme and fleet links.
- **New in /fly this round: a docking mid-coast.** `static/data/docking-profiles/coast/<mission>.json`
  (one per mission, loaded by `loadCoastDockingProfile`). The playing Earth-orbit coast stops when
  a frame crosses the docking's day (`coastDockDue` in `src/lib/fly/coast-dock.ts`, called from
  `fly-frame-runner.ts`), `DeployScene` plays it, its end or Skip resumes the coast. A scrub past
  the day skips it. The master scrubber is hidden while it plays, as for the launch-act docking.
  A DEV hook, `window.__flyCoastDays(days)`, seeks the coast, paused.
- **Gates at the Salyut commit:** prettier, eslint, check, unit, build and validate-data, run locally
  with `scratchpad/gates.sh` and `vd.sh` (session scratchpad, gone with it). Re-run `npm run
  preflight:coverage` before the push.

## Open for the operator

- `soyuz-t-15/01` artist-impression waiver: "Added by the agent, not yet reviewed by the operator"
  (`static/data/license-waivers.json`).
- The estimates the profiles name (roll rate, array angles, hold ranges, the Sun positions over an
  assumed 50N 50E pass). Each profile's `estimatedFields` lists them.
- Native-speaker review of the new text in 13 locales (missions, HUD lines, alt text).

## Done: the crew work (plan "Crew, not payload", items 1 to 4)

- **Data:** `crew: [{name, surname, role}]` on 53 mission records (flown crewed missions, Apollo 1,
  Artemis III; Artemis IV and V have no announced crew). Roles are the 18 keys of `CREW_ROLES`
  (`src/types/mission.ts`, the schema enum), labelled by `crew_role_*` in 14 locales
  (`src/lib/crew-role.ts`). Overlays hold `crew: [{name, surname}]` by position, from the person
  glossary (`native-terms.json` → `person`, 26 new entries); `mergeCrew` in
  `src/lib/data/crew.ts`. `validate-data` fails an overlay without localized names when the record
  has a crew (mutation-checked on de apollo11).
- **Payload** keeps hardware only: 38 missions rewritten in the base and 14 overlays (people, "+
  crew" and "crew of N" removed).
- **UI:** CREW row on MissionPanel (`data-testid="mission-crew"`) and on `/missions/<id>`; the share
  card's crew line is surnames only (`card-crew`, full width under the stats).
- **Fleet:** `space-shuttle-orbiter.json` crews for STS-31 (5), STS-51-L (7), STS-107 (7) complete;
  the Challenger and Columbia `flight_designation` name the crews in full.
- **Gates** (2026-12-01, before the checkpoint): prettier, eslint, `test:coverage` (631 files,
  10718 tests, thresholds met), secrets, build, docs build, term gate 0 misses. No e2e.
- **Looked at** at 375 px: the STS-51-L panel and page rows, the card (7 surnames on two lines),
  the ja Soyuz 19 panel.

## Open from the crew work

- **The share-card JPGs are stale** (`static/images/cards/mission/*.jpg`, tracked): they still
  show the old payload and no crew. The card template changed, so `npm run build-cards` would
  re-render every card (about 74 MB of binary churn, per the script's note); only the 53 crewed
  cards look different. The operator's call: all, or the 53 by id.
- Native-speaker review of the 18 role labels and the new person forms in 13 locales (de uses the
  generic masculine). Some new glossary forms differ from the forms older prose uses (zh
  普雷库特 vs 普勒科特).
- Local preflight trips on `.impeccable/hook.cache.json` (untracked, excluded only in
  `.git/info/exclude`, which prettier does not read). CI never sees it.

## Seen, not fixed

- On the phone, the docking scenes' shot blend around t = 22 s cuts the craft at the left edge
  (Soyuz T-13 and T-15 to Mir alike).
- From reading the code, not checked on screen: the coast clock after a launch-act docking starts
  at 0, not at the docking's MET (`endDeploy` leaves `coastMetDays` at 0), so the coast replays
  the first two days. It predates this round; a mid-coast docking's day is on the coast's
  clock (launch to landing), so it lands on the right date.
