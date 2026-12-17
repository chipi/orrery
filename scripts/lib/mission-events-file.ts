import { existsSync, readFileSync } from 'node:fs';
import type {
  EventText,
  FlightTimelineEvent,
  MissionEvent,
  StoredFlightEvent,
} from '$types/mission';
import { missionEventViews } from '../../src/lib/data/mission-events';

/**
 * A mission's events as getMission() gives them in English (ADR-107), for scripts that read the
 * catalogue from disk: `flight` is what /fly's scene reads (every kind but `note`, with `type`,
 * `label`, `label_en`, `description`), `events` the full list the CAPCOM wall shows.
 *
 * @param missionPath static/data/missions/<dest>/<id>.json
 */
export function readMissionEvents(missionPath: string): {
  events: MissionEvent[];
  flight: FlightTimelineEvent[];
} {
  const base = JSON.parse(readFileSync(missionPath, 'utf8')) as {
    flight?: { events?: StoredFlightEvent[] };
  };
  const overlayPath = missionPath.replace(
    /^(.*?)static\/data\/missions\//,
    '$1i18n-src/en-US/missions/',
  );
  const text = existsSync(overlayPath)
    ? (JSON.parse(readFileSync(overlayPath, 'utf8')) as { events?: Record<string, EventText> })
        .events
    : undefined;
  return missionEventViews(base.flight?.events ?? [], text, text);
}
