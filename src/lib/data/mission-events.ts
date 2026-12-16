import type {
  EventText,
  FlightTimelineEvent,
  MissionEvent,
  StoredFlightEvent,
} from '$types/mission';

/**
 * ADR-107: a mission's one event list (the base record's `flight.events`) with one locale's text
 * (the overlay's `events`, keyed by id) as the two views readers use:
 *
 * - `events`: every event, for the CAPCOM wall and the mission page (`MissionEvent`).
 * - `flight`: every event but the `note` kind, for /fly's scene (`FlightTimelineEvent`): the chips
 *   and cards read the structural label and description (`title`, `description`), and logic reads
 *   the English one (`label_en`).
 *
 * A locale without text for an event falls back to the English, as the base record's English
 * labels did before.
 */
export function missionEventViews(
  stored: readonly StoredFlightEvent[],
  text: Readonly<Record<string, EventText>> | undefined,
  enText: Readonly<Record<string, EventText>> | undefined,
): { events: MissionEvent[]; flight: FlightTimelineEvent[] } {
  const events: MissionEvent[] = [];
  const flight: FlightTimelineEvent[] = [];
  for (const s of [...stored].sort((a, b) => a.met_days - b.met_days)) {
    const en = enText?.[s.id];
    const t = text?.[s.id] ?? en;
    events.push({
      id: s.id,
      met: s.met_days,
      // validate-data requires English text for every event, so the empty label never shows.
      label: t?.label ?? '',
      note: t?.note ?? t?.description ?? '',
      type: s.severity,
      kind: s.kind,
      time_precision: s.time_precision,
      ...(s.source ? { source: s.source } : {}),
    });
    if (s.kind === 'note') continue;
    const label = t?.title ?? t?.label;
    const labelEn = en?.title ?? en?.label;
    // The structural description; a locale that translated only the editorial note shows it,
    // as getMission did before ADR-107.
    const description = t?.description ?? (t === en ? undefined : t?.note);
    flight.push({
      id: s.id,
      met_days: s.met_days,
      type: s.kind,
      severity: s.severity,
      time_precision: s.time_precision,
      ...(s.source ? { source: s.source } : {}),
      ...(s.dv_km_s != null ? { dv_km_s: s.dv_km_s } : {}),
      ...(label ? { label } : {}),
      ...(labelEn ? { label_en: labelEn } : {}),
      ...(description ? { description } : {}),
    });
  }
  return { events, flight };
}
