# 0.9.13: what is really open (2026-12-10)

One list, consolidated from the 0.9.13 wip notes (mobile-feedback, lab-visuals, explore-scale-panel,
science-lab-links, next-phase-open-items), which were deleted once this file held what they left
open; they stay in git history. Everything those notes listed as open and the code shows shipped is
not repeated here. New missions are out of scope (`candidate-missions.md`).

## Decided 2026-12-10 (operator)

- /science navigation: direction C shipped in 0a16364e617 (topic banner, tab strip, icon rail).
- /explore comparison lines: the five with published sources ship (sources in `ScaleStrip.svelte`);
  the Cosmic Web line (our own lookback integration) is dropped, as are the three design ideas.
- Lab entry heights for Venus and Jupiter: kept as labelled model settings.
- Lab figure pieces never built (speed arrows, Mars 2020's flown transfer, drag handles, the
  launch-window play control and the rest of the 2026-12-07 list): dropped.
- The launch-window and cislunar caveats: a sentence each in the card text.
- Lab constants: all labelled model settings on their figures or sourced; the descent footer now
  also names the 1 m/s target. The 6 g hold, 400 m/s hand-off and 4.5–6.0° corridor are no longer
  in the code.

## Open

- /explore scale panel on a phone: the comparison line makes the panel up to 279 px tall (Virgo,
  393 px wide; 166 px without it). Keep, shorten, or hide the line on phones.
- /gallery/deep-sky on a phone: the observatory chips wrap to 3 rows (about 140 px). Keep, or a
  one-row scrolling chip bar (a new ChipGroup variant).
- Review the topic icons of the new /science navigation again (the phone's topic banner and
  sheet, the desktop icon rail).

## Release (when 0.9.13 is cut)

- Linux visual baselines (dev engine); `preflight:coverage` and a cold-cache lint; the full e2e on
  desktop, mobile and landscape; version bump, deploy, `validate-prod`, then tag and Release.
