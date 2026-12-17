// Its own module: MissionPanel (/explore) reads it without the event label tables.

/** True when a mission has a flight record of its own: flight parameters, or an event the scene
 *  stages. A `flight` that holds only `note` events (ADR-107: the 52 Earth missions whose
 *  editorial events moved in) is none: no FLIGHT tab, no flight parameters. Takes the stored list
 *  (`kind`) or getMission's scene view (`type`, notes already left out). */
export function flightHasParams(flight: object | undefined | null): boolean {
  if (!flight) return false;
  if (Object.keys(flight).some((k) => k !== 'events')) return true;
  const events = (flight as { events?: Array<{ kind?: string; type?: string }> }).events ?? [];
  return events.some((e) => (e.kind ?? e.type) !== 'note');
}
