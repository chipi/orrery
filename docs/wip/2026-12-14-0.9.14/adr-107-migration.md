# ADR-107 migration plan (2026-12-16)

ADR-107 was accepted by the operator on 2026-12-16 ("2 I accept"). It asks for the readers to be
listed before the change. This note lists them, gives the pairing result, and records the
decisions taken under "decide and tell me". The operator can overturn any of them.

## What the data holds (measured 2026-12-16, `pair.mjs` in the session scratchpad)

174 missions have events. The pairing is one-to-one: time comes first, then a matching kind or a
shared label word. A pair needs a time within 0.002 d, a matching kind, or a shared word.

| Class | Count | Meaning |
| --- | --- | --- |
| exact | 527 | same MET (within 0.002 d), uncontested |
| confident | 12 | within 0.05 d, kind or words agree, uncontested |
| same MET, other words | 12 | e.g. "EDL" and "Mars approach + cruise-stage separation" at one MET: one recorded moment, paired |
| drifted twins | 2 | Apollo 17 ascent (7.8 vs 7.723), Voyager 2 Neptune (4388 vs 4387.56): paired, MET from the source |
| editorial only | 311 | no structural twin |
| structural only | 275 | no editorial twin |

The ADR's "605 pairs" came from today's merge rule (a structural event within 0.05 d of any
editorial one is dropped). That rule also merges different moments: Apollo 11's TOUCHDOWN
(4.25 d) and "LM Eagle powered descent" (4.273 d) are two events, and the merge drops the second.
One-to-one pairing keeps both.

## Decisions

1. **Text per event (overlay, keyed by id):** `label` (the short label: editorial if any, else
   the structural one), `title` (the structural label, when there is one), `note` (editorial),
   `description` (structural). This amends ADR-107's `{label, note}`: /fly's chips, cards and the
   flyby-planet logic read the structural label and description, and keeping them as `title` and
   `description` leaves /fly's scene unchanged. Logic reads the en-US `title ?? label`.
2. **Editorial-only events stay off the 3D scene.** They take `kind: "note"` (new). /fly's phase
   markers, milestone chips, cruise pacing and path length read the other kinds, as today. The
   CAPCOM wall and the mission page list every event. Adding them to the scene (one numbering on
   the play bar too) is a separate UX step with mockups.
3. **No FLIGHT tab from events alone.** The 52 Earth missions with editorial events and no
   `flight` record get `flight.events` only. `hasFlightData` and `hasFlightParams` ignore a
   `flight` that holds nothing but events.
4. **Severity** is the editorial type (nominal / info / warning). A structural-only event takes
   `warning` when its kind is `anomaly`, else `nominal`.
5. **Precision:** `minute` where the MET is written to 0.001 d or finer, else `day`; Apollo,
   Vostok and the audited Earth missions from their trail where it says. Every `day` guess is
   listed in the trail.
6. **Source:** from the 2026-12-15 audit trail for the 51 Earth missions; the rest go in
   `scripts/data/event-source-baseline.json`.
7. **Translations:** each locale's editorial `events[i]` moves to the pair's id by index (the
   arrays are index-aligned with en-US). `flight_events` entries move to their structural
   event's id by order among the structural-only events. MET is not used to match: the de MCC-2
   text sits at 1.4 d while the base record says 1.115 d.
8. **Beat indices** (`flight-beats.ts` `event:`) become event ids.

## Readers (from the 2026-12-16 inventory)

Runtime: `getMission()` (`src/lib/data/missions.ts`) builds `mission.events` (every event) and
`flight.events` (every event, `note` kind included, readers filter), so the 13 `src/` readers keep
their shapes. `mergeFlightEvents` goes. Adapt: `fly-mission-apply.ts` (merge call, beat index),
`MissionPanel.svelte` (FLIGHT tab gate, kind label), `+page.svelte` (`hasFlightParams`, markers
filter `note`), `fly-frame-runner.ts` and `fly-frame-projections` (filter `note`), `capcom.test.ts`,
`data.test.ts`, `flight-beats.test.ts`, `mission-tcm-order.test.ts`, `mission-direction.test.ts`,
`return-profile.test.ts`, `flight-maps.test.ts`, `mission-flyby-labels.test.ts`,
`fly-harness.ts`.

Scripts (raw JSON, `type` to `kind`, label from the overlay): `audit-cislunar.ts`,
`audit-fly-cameras.ts`, `cislunar/generate-*-waypoints.ts`, `data-sheet.ts`,
`fly/blueprint-fit-audit.ts`, `fly/event-date-check.ts`, `generate-fly-trajectory.ts`,
`remap-event-dates.ts`, `render-mission-thumbnails.ts`, `validate-data.ts`, and the i18n tools
that read `events` as an array: `translate-i18n-gaps.mjs`, `label-conv.mjs`, `label-harvest.mjs`,
`label-same.mjs`, `schema-caps.mjs`.

Schemas: `mission.schema.json` (events: `id`, `kind`, `severity`, `time_precision`, `source`;
`met_days` may be negative; no `label` / `description`), `mission-overlay.schema.json` (`events`
an object, `flight_events` removed).

e2e: Apollo 11 and Mariner 4 marker counts stay 8 and 4 (decision 2).

## Order

1. Migration script with the trail (pairs, METs that differ, precision guesses) committed under
   `scripts/data/adr-107/`, dry run first.
2. Schemas, types, loader, then each reader; unit suite green.
3. Run the migration; validate-data; the full unit suite; /fly e2e on three projects.
4. The CAPCOM wall's UTC column by precision (the ADR's table).

## Built (2026-12-16)

Steps 1-3 are done; ADR-107 §"As migrated" records the result and where it departs from the
decisions above. Changed from this plan: getMission's `flight.events` leaves the `note` kind out
(the scene readers need no filter); a structural-only event's severity is `info` for a `tcm`, as
the wall coloured it; precision has an `hour` step (0.01 d); 1,579 event texts no locale had were
translated, and 26 `flight_events` entries (52 fields) whose MET no longer matched were dropped for
retranslation. Step 4 (the UTC column by precision) is open.
