/**
 * The launch-window timeline (lab-visuals proposals v2 §2.8): where two planets really are, day by
 * day, and the days when the target is the required angle ahead of the departure planet. Positions
 * are JPL's Keplerian elements projected onto the ecliptic (`helio-state`), so the windows drift
 * from the circular model's even spacing as the real orbits' eccentricity says they should.
 */
import { bodyHelioXY } from './helio-state';

export interface PhaseTimeline {
  /** Days from 2000-01-01 of the first sample. */
  startDay: number;
  stepDays: number;
  /** AU, ecliptic plane, one per step. */
  depart: [number, number][];
  arrive: [number, number][];
  /** One revolution of each orbit (AU), for drawing the real ellipses. */
  departOrbit: [number, number][];
  arriveOrbit: [number, number][];
  /** Days (from 2000-01-01) when the target leads the departure planet by the required angle. */
  alignDays: number[];
}

/** Degrees the target is ahead of the departure planet, counter-clockwise, 0 to 360. */
export function phaseDeg(dep: [number, number], arr: [number, number]): number {
  const d = ((Math.atan2(arr[1], arr[0]) - Math.atan2(dep[1], dep[0])) * 180) / Math.PI;
  return ((d % 360) + 360) % 360;
}

/** `a − b` wrapped to (−180, 180]. */
function wrap180(d: number): number {
  const x = ((((d + 180) % 360) + 360) % 360) - 180;
  return x === -180 ? 180 : x;
}

export function phaseTimeline(
  departId: string,
  arriveId: string,
  requiredPhaseDeg: number,
  startDay: number,
  spanDays: number,
  periodsDays: [number, number],
  samples = 720,
): PhaseTimeline {
  const stepDays = spanDays / samples;
  const depart: [number, number][] = [];
  const arrive: [number, number][] = [];
  for (let i = 0; i <= samples; i += 1) {
    const day = startDay + i * stepDays;
    depart.push(bodyHelioXY(day, { id: departId }));
    arrive.push(bodyHelioXY(day, { id: arriveId }));
  }
  const orbit = (id: string, periodDays: number): [number, number][] =>
    Array.from({ length: 181 }, (_, i) => bodyHelioXY(startDay + (periodDays * i) / 180, { id }));

  // a window opens where the wrapped difference crosses zero (not where it jumps across ±180)
  const alignDays: number[] = [];
  let prev = wrap180(phaseDeg(depart[0], arrive[0]) - requiredPhaseDeg);
  for (let i = 1; i <= samples; i += 1) {
    const cur = wrap180(phaseDeg(depart[i], arrive[i]) - requiredPhaseDeg);
    if (Math.sign(prev) !== Math.sign(cur) && Math.abs(cur - prev) < 180) {
      const f = prev / (prev - cur);
      alignDays.push(startDay + (i - 1 + f) * stepDays);
    }
    prev = cur;
  }
  return {
    startDay,
    stepDays,
    depart,
    arrive,
    departOrbit: orbit(departId, periodsDays[0]),
    arriveOrbit: orbit(arriveId, periodsDays[1]),
    alignDays,
  };
}
