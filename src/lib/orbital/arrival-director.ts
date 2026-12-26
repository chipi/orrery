/**
 * The arrival act's shots (RFC-044 step 6, decision 2): wide at true scale with the whole approach
 * and first orbit in frame, close on periapsis across the burn, wide again for the rest. Pure: the
 * scene asks it where to look at a time from periapsis; distances are in planet radii, the scene's
 * unit. A flyby's close shot is its hero at closest approach; an entry closes on the interface.
 */
import type { ArrivalPath } from '$lib/physics/transfer/arrival-path';

export type ArrivalShot = 'wide' | 'close' | 'wide-out';

export interface ArrivalFrame {
  shot: ArrivalShot;
  /** Where the camera looks, in planet radii in the periapsis frame (x toward periapsis). */
  target: { x: number; y: number };
  /** Camera distance from the target (planet radii). */
  distance: number;
}

/** The close shot spans this long either side of periapsis (s): the burn and the turn. */
export const CLOSE_WINDOW_S = 1200;

/** The extent the wide shot must hold: the first orbit, or the approach out to a few times the
 *  periapsis for a flyby or an entry (planet radii, from the centre). */
export function wideExtent(path: ArrivalPath, radiusKm: number): number {
  // A low circular orbit (a moon's 100 km) is framed with the body whole inside it.
  if (path.kind === 'capture' && path.ra) return Math.max(path.ra / radiusKm, 3);
  // A rendezvous holds a few station distances round the small body.
  if (path.kind === 'rendezvous') return Math.max(3, (path.rp / radiusKm) * 3);
  // A moon trip's host leg frames the moon's orbit with room round it.
  if (path.kind === 'meet') return (path.rp / radiusKm) * 1.4;
  // An ion spiral frames its science orbit; the shot holds the craft further out on the way in.
  if (path.kind === 'spiral') return Math.max(3, (path.rp / radiusKm) * 1.4);
  return Math.max(12, (path.rp / radiusKm) * 12);
}

export function arrivalFrame(path: ArrivalPath, t: number, radiusKm: number): ArrivalFrame {
  const extent = wideExtent(path, radiusKm);
  // A moon trip's host leg stays wide (the moon frame that follows is its close shot), and so
  // does an ion spiral: no burn to close in on.
  if (path.kind === 'meet' || path.kind === 'spiral') {
    const craftR = path.at(t).r / radiusKm;
    // An ion spiral's craft swings wide of its orbit: more margin, clear of the HUD.
    const margin = path.kind === 'spiral' ? 1.7 : 1.25;
    return { shot: 'wide', target: { x: 0, y: 0 }, distance: Math.max(extent, craftR) * margin };
  }
  const rpR = path.rp / radiusKm;
  const closeEnd = path.kind === 'entry' ? path.tEnd : CLOSE_WINDOW_S;
  const closeStart = path.kind === 'entry' ? path.tEnd - CLOSE_WINDOW_S : -CLOSE_WINDOW_S;
  if (t >= closeStart && t <= closeEnd) {
    const p = path.at(Math.min(t, path.tEnd));
    return {
      shot: 'close',
      target: { x: p.pos.x / radiusKm, y: p.pos.y / radiusKm },
      distance: Math.max(2.2, rpR * 2.4),
    };
  }
  // The wide shots centre the orbit (a capture's ellipse runs from rp to the far side, −x) or the
  // planet (a flyby or an entry), and back off to hold the extent with a margin.
  const cx = path.kind === 'capture' ? (rpR - (extent - rpR)) / 2 : 0;
  // On the way in the craft is still outside the orbit's frame (the sphere of influence is ~3
  // times the first orbit at Mars): the shot holds it too, and closes in as it falls.
  const craftR = t < closeStart ? path.at(t).r / radiusKm : 0;
  return {
    shot: t < closeStart ? 'wide' : 'wide-out',
    target: { x: cx, y: 0 },
    distance: Math.max(extent, craftR + Math.abs(cx)) * 1.25,
  };
}
