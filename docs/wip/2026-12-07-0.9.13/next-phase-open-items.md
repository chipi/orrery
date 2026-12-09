# Next phase: Lab ↔ /fly sync — open items

Recorded 2026-12-09 while showing the flight computers (the "who's flying" tag, the three-way
links, the hub). These are decided for the next phase, not this one.

## B. Closed-loop entry guidance (operator, 2026-12-09: "for realism and teaching")

Today the entry computer (`systems/entry-guidance.ts`) solves one constant bank before entry and
flies it, with a lunar-return lift-up hold. Real entry guidance re-commanded the bank in flight.

- **What it would add:** the bank changing during the entry, roll reversals, and a computer that
  manages deceleration itself. The model has no winds or navigation errors, so accuracy would barely
  change; the gain is realism and teaching (a Lab card comparing the constant bank with closed loop).
- **Design options:** a predictor-corrector that re-solves every few seconds, or a reference
  trajectory with feedback gains. The guided solve already costs ~100 ms; re-solving in flight
  needs care on phones.
- **Source first:** the Apollo entry guidance documents (NASA) for the phases and the g handling,
  before any rule is written. Found 2026-12-09, NASA TN D-5399 (Hillje 1969, Apollo 4 at lunar
  return conditions, https://ntrs.nasa.gov/api/citations/19690029435/downloads/19690029435.pdf):
  the CM "entered the atmosphere in the planned full-positive lift attitude and maintained this
  condition until the altitude rate was reduced to less than -700 ft/sec"; above 0.2 g "steering
  was performed by a constant-drag routine" (HUNTEST), then UPCONTROL, KEPLER and FINAL ENTRY;
  Apollo 4 flew "lift vector down for approximately 22 seconds" just after peak g. Today's hold
  (lift up until the first pulse is past) is a simplification of this; the /fly tag, the hub
  article and the kernel comments were corrected to say so.
- Needs an ADR, tests, and the before/after table for every lunar return.

### The lift-up hold question (decided: leave it for B)

The hold is not latched: when a second deceleration pulse climbs within 10 % of the peak, lift goes
back up. Measured on the 7 lunar returns (Apollo 8, 11, 12, 14–17):

| | Today (hold can return) | Latched after the first pulse (tried, reverted) |
|---|---|---|
| Apollo 11 peak | 6.64 g | 7.52 g |
| Second pulse, all 7 | 6.27–6.66 g | 7.52–9.02 g |
| Landing on target | all 7 | all 7 |

Apollo 11 flew a 6.56 g peak (Mission Report, section 7). Today's re-engaging hold acts as a crude
g-limiter and is the closer match, so it stays until B replaces it with real g management.
Pinned in `src/lib/physics/systems/flight-computer-modes.test.ts`.

## D. "How it flew" replay in /fly

The computer's own trace (bank, throttle, pitch command against time) replayed beside the flight,
from the `guidanceMode` every trajectory sample now carries.

## Returns that have no Earth-entry profile yet

Survey of 2026-12-09: 13 missions in /fly come home in a capsule without an Earth-entry profile.

- **Guided lifting capsules — added this phase:** Apollo 10, Apollo 13, Shenzhou 5, Soyuz T-13.
- **Artemis II (Orion) — next phase, with Artemis I:** a sourced draft exists
  (`artemis2-entry-draft.json` beside this file: NASA entry range 3,148 km, chute altitudes, planned
  3.9 g), but its splashdown point is unsourced (Artemis I's was used as a placeholder), its entry
  angle was fitted to the planned 3.9 g, its L/D is the Apollo value, and /fly has no Orion capsule
  model. Needs: a NASA splashdown point, the Orion model (builder, mains and drogues), then the
  profile.
- **Skip entries — next phase, with B:** Artemis I (Orion), Chang'e 5, Chang'e 6. The kernel can
  loft and skip (ADR-089), but a skip entry needs guidance that plans both passes.
- **Ballistic capsules, nothing to steer — next phase, as the "no computer" contrast:** Luna 16,
  Luna 24, Hayabusa 1, Hayabusa 2, OSIRIS-REx (the only one with an entry speed in the data,
  12.4 km/s).
- Not in /fly at all yet: Zond 6/7, Chang'e 5-T1, Stardust, Genesis, Luna 20, Starliner, Soyuz MS.
