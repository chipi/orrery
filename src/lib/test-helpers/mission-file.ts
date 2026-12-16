import { existsSync, readFileSync } from 'node:fs';
import type { EventText, Mission, StoredFlightEvent } from '$types/mission';
import { missionEventViews } from '$lib/data/mission-events';

/** A mission file read from disk as getMission() hands it to the app in English (ADR-107):
 *  `events` every event with its text, `flight.events` the scene's events (no `note` kind) with
 *  `type`, `label` and `description`. A `flight` holding nothing but events stays, as it does in
 *  the app.
 *
 *  @param path static/data/missions/<dest>/<id>.json, or `<dest>/<id>` */
export function readMissionFile(path: string): Mission {
  const file = path.endsWith('.json') ? path : `static/data/missions/${path}.json`;
  const m = JSON.parse(readFileSync(file, 'utf8')) as Mission;
  const stored = m.flight?.events as unknown as StoredFlightEvent[] | undefined;
  if (!m.flight || !Array.isArray(stored)) return m;
  const overlay = file.replace(/^(.*?)static\/data\/missions\//, '$1i18n-src/en-US/missions/');
  const text = existsSync(overlay)
    ? (JSON.parse(readFileSync(overlay, 'utf8')) as { events?: Record<string, EventText> }).events
    : undefined;
  const views = missionEventViews(stored, text, text);
  return { ...m, events: views.events, flight: { ...m.flight, events: views.flight } };
}
