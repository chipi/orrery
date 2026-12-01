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
- **Gates at the last commit:** prettier, eslint, check, unit, build and validate-data, run locally
  with `scratchpad/gates.sh` and `vd.sh` (session scratchpad, gone with it). Re-run `npm run
  preflight:coverage` before the push.

## Open for the operator

- `soyuz-t-15/01` artist-impression waiver: "Added by the agent, not yet reviewed by the operator"
  (`static/data/license-waivers.json`).
- The estimates the profiles name (roll rate, array angles, hold ranges, the Sun positions over an
  assumed 50N 50E pass). Each profile's `estimatedFields` lists them.
- Native-speaker review of the new text in 13 locales (missions, HUD lines, alt text).

## Next: the crew work (approved 2026-12-01)

Plan items 1 to 4 under "Crew, not payload": the `crew: [{name, role}]` field on the 59 flown crewed
missions (full names, sourced, roles in 14 locales), a CREW row on the mission panel, CREW on share
cards with **surnames only**, and the fleet Shuttle crew lists completed with full names in
`flight_designation`. The audit numbers are in the plan.

## Seen, not fixed

- On the phone, the docking scenes' shot blend around t = 22 s cuts the craft at the left edge
  (Soyuz T-13 and T-15 to Mir alike).
- From reading the code, not checked on screen: the coast clock after a launch-act docking starts
  at 0, not at the docking's MET (`endDeploy` leaves `coastMetDays` at 0), so the coast replays
  the first two days. It predates this round; a mid-coast docking's day is on the coast's
  clock (launch to landing), so it lands on the right date.
