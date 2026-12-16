import { describe, it, expect } from 'vitest';
import {
  composeShot,
  approachShot,
  establishShot,
  departShot,
  heroShot,
  heroVariant,
  horizonShot,
  type FlybyShotContext,
} from './flyby-shots';
import { projectToCameraFrame } from './flyby-camera-plan';

// Ship approaches the planet (origin) along +x at 1 unit/day, peak at 100.
// At MET 98 the ship is at x = −2 (just outside the radius-2.5 planet),
// bearing in toward closest approach.
function ctx(overrides?: Partial<FlybyShotContext>): FlybyShotContext {
  return {
    planetId: 'jupiter',
    planetPos: { x: 0, z: 0 },
    planetRadius: 2.5,
    shipPosAtMet: (met) => ({ x: met - 100, y: 0, z: 0 }),
    peakMet: 100,
    met: 98,
    ...overrides,
  };
}

type V3 = { x: number; y: number; z: number };
function depthOf(frame: { position: V3; lookAt: V3 }, pt: V3, r = 0.4) {
  return projectToCameraFrame(pt, r, frame.position, frame.lookAt);
}

describe('flyby-shots — null guards', () => {
  it('every shot returns null when the ship cannot be sampled', () => {
    const c = ctx({ shipPosAtMet: () => null });
    expect(approachShot(c)).toBeNull();
    expect(establishShot(c)).toBeNull();
    expect(departShot(c)).toBeNull();
    expect(heroShot(c)).toBeNull();
  });

  it('moving shots return null when the ship has no velocity', () => {
    const c = ctx({ shipPosAtMet: () => ({ x: 5, y: 0, z: 0 }) });
    expect(approachShot(c)).toBeNull();
    expect(establishShot(c)).toBeNull();
  });
});

describe('approach (chase) shot — ship can never be occluded', () => {
  it('places the ship in FRONT of the planet (closer to camera)', () => {
    const frame = approachShot(ctx())!;
    const ship = depthOf(frame, { x: -2, y: 0, z: 0 });
    const planet = depthOf(frame, { x: 0, y: 0, z: 0 }, 2.5);
    expect(ship).not.toBeNull();
    expect(planet).not.toBeNull();
    // Ship nearer the camera than the planet → never behind it.
    expect(ship!.depth).toBeLessThan(planet!.depth);
  });

  it('sits behind the ship along its approach direction', () => {
    const frame = approachShot(ctx())!;
    // Camera is on the −approach side of the ship (ship.x = −2, approach +x).
    expect(frame.position.x).toBeLessThan(-2);
  });
});

describe('establish shot — wide', () => {
  it('frames the planet smaller than the approach shot does', () => {
    const est = establishShot(ctx())!;
    const app = approachShot(ctx())!;
    const estPlanet = depthOf(est, { x: 0, y: 0, z: 0 }, 2.5)!;
    const appPlanet = depthOf(app, { x: 0, y: 0, z: 0 }, 2.5)!;
    expect(estPlanet.apparentRadius).toBeLessThan(appPlanet.apparentRadius);
  });
});

describe('depart shot — catapult wide', () => {
  it('keeps BOTH the planet and the departing ship inside the frame', () => {
    // Post-peak: ship well past the planet (x = +8), the two separated.
    const frame = departShot(ctx({ met: 108 }))!;
    const tanHalf = Math.tan((frame.fovDeg * Math.PI) / 360);
    const shipP = projectToCameraFrame(
      { x: 8, y: 0, z: 0 },
      0.4,
      frame.position,
      frame.lookAt,
      frame.fovDeg,
    );
    const planetP = projectToCameraFrame(
      { x: 0, y: 0, z: 0 },
      2.5,
      frame.position,
      frame.lookAt,
      frame.fovDeg,
    );
    expect(shipP).not.toBeNull();
    expect(planetP).not.toBeNull();
    expect(Math.abs(shipP!.y)).toBeLessThan(tanHalf);
    expect(Math.abs(planetP!.y)).toBeLessThan(tanHalf);
  });

  it('pulls farther back as the ship slingshots away', () => {
    const near = departShot(ctx({ met: 104 }))!;
    const far = departShot(ctx({ met: 120 }))!;
    const dist = (f: typeof near) =>
      Math.hypot(f.position.x - f.lookAt.x, f.position.y - f.lookAt.y, f.position.z - f.lookAt.z);
    expect(dist(far)).toBeGreaterThan(dist(near));
  });
});

describe('composeShot dispatch', () => {
  it('routes each kind to its rig', () => {
    expect(composeShot('approach', ctx())).toEqual(approachShot(ctx()));
    expect(composeShot('establish', ctx())).toEqual(establishShot(ctx()));
    expect(composeShot('depart', ctx())).toEqual(departShot(ctx()));
    expect(composeShot('hero', ctx())).toEqual(heroShot(ctx()));
  });
});

describe('flyby-shots — depart looks from the Sun side', () => {
  // The Sun is the scene origin; the body sits 500 units out on +x.
  const away = { x: 500, z: 0 };
  const sunward = (f: { position: V3 }) => Math.hypot(f.position.x, f.position.z) < 500;

  it('views the ship and the body across their line from the side nearer the Sun', () => {
    for (const dz of [30, -30]) {
      const f = departShot(
        ctx({
          planetPos: away,
          shipPosAtMet: (met) => ({ x: 500, y: 0, z: (met - 100) * dz }),
          met: 101,
        }),
      )!;
      expect(sunward(f)).toBe(true);
    }
  });

  it('looks from the Sun side when the ship is at the body (a beat after arrival)', () => {
    const f = departShot(
      ctx({
        planetPos: away,
        shipPosAtMet: (met) => ({ x: 500, y: 0, z: met >= 105 ? 0 : met - 105 }),
        met: 110,
      }),
    )!;
    expect(sunward(f)).toBe(true);
  });
});

describe('flyby-shots — depart after the trajectory ends', () => {
  it('holds the ship at its peak position and still looks from the Sun side', () => {
    const f = departShot(
      ctx({
        planetPos: { x: 500, z: 0 },
        shipPosAtMet: (met) => (met > 100 ? null : { x: 500, y: 0, z: 6 + (met - 100) }),
        met: 110,
      }),
    );
    expect(f).not.toBeNull();
    expect(Math.hypot(f!.position.x, f!.position.z)).toBeLessThan(500);
  });
});

describe('flyby-shots — repeat passes vary the hero', () => {
  it('six passes of one body hold six hero angles, then repeat', () => {
    const six = [0, 1, 2, 3, 4, 5].map((i) => heroVariant(i));
    expect(new Set(six).size).toBe(6);
    expect(six[0]).toBe('composed');
    expect(heroVariant(6)).toBe('composed');
    expect(heroVariant()).toBe('composed');
  });

  it('horizon skims a ship 0.04 R over the pole: ship just above the horizon, past the near plane', () => {
    // The /fly scene's BepiColombo Mercury 4 (MET 2146): ship 1.04 R above Mercury's north pole.
    const f = horizonShot({
      planetId: 'mercury',
      planetPos: { x: 17.64, z: 18.06 },
      planetRadius: 1,
      shipPosAtMet: () => ({ x: 17.67, y: 1.04, z: 17.95 }),
      peakMet: 2146,
      met: 2146,
    })!;
    expect(f).not.toBeNull();
    const c = f.position;
    const alt = Math.hypot(c.x - 17.64, c.y, c.z - 18.06);
    // The ground in view lies beyond the helio camera's 0.5-unit near plane.
    expect(Math.sqrt(alt * alt - 1)).toBeGreaterThan(0.5);
    // The ship sits above the camera's horizon: its depression is less than the horizon's dip.
    const toShip = { x: 17.67 - c.x, y: 1.04 - c.y, z: 17.95 - c.z };
    const down = { x: (17.64 - c.x) / alt, y: -c.y / alt, z: (18.06 - c.z) / alt };
    const ds = Math.hypot(toShip.x, toShip.y, toShip.z);
    const depression = Math.asin((toShip.x * down.x + toShip.y * down.y + toShip.z * down.z) / ds);
    const dip = Math.acos(1 / alt);
    expect(depression).toBeLessThan(dip);
    // Within the long lens's half-field, so the horizon is in frame with the ship.
    expect(dip - depression).toBeLessThan(((f.fovDeg / 2) * Math.PI) / 180);
    expect(f.fovDeg).toBeLessThan(30);
  });

  it('a day-side pass frames the full disc whatever the repeat cycle picks (Rosetta, Earth #3)', () => {
    const earth = (daySide: boolean) =>
      heroShot({
        planetId: 'earth',
        planetPos: { x: 80, z: 0 },
        planetRadius: 1,
        shipPosAtMet: (met) => ({ x: 81.5, y: 0, z: (met - 100) * 0.4 }),
        peakMet: 100,
        met: 100,
        repeatIndex: 2,
        daySide,
      })!;
    const phase = (f: { position: V3 }) => {
      const cx = f.position.x - 80;
      const d = Math.hypot(cx, f.position.y, f.position.z);
      return (Math.acos(-cx / d) * 180) / Math.PI;
    };
    // The third pass's cycle is the low Sun, most of the disc dark.
    expect(phase(earth(false))).toBeGreaterThan(90);
    // Full disc at 22°, raised off the plane until the ship clears the limb: 53° here, most of it lit.
    expect(phase(earth(true))).toBeLessThan(60);
  });

  it('BepiColombo-like: six Mercury passes read apart by sunlight or size, not only by position', () => {
    // Mercury 0.39 AU sunward of the origin Sun; the ship skims its day side at 1.4 R.
    const mercury = (repeatIndex: number) =>
      heroShot({
        planetId: 'mercury',
        planetPos: { x: 31, z: 0 },
        planetRadius: 1,
        shipPosAtMet: (met) => ({ x: 29.6, y: 0, z: (met - 100) * 0.4 }),
        peakMet: 100,
        met: 100,
        repeatIndex,
      })!;
    const read = (f: { position: V3; fovDeg: number }) => {
      const cx = f.position.x - 31;
      const cy = f.position.y;
      const cz = f.position.z;
      const d = Math.hypot(cx, cy, cz);
      // Phase angle at Mercury between the Sun (origin) and the camera.
      const phase = (Math.acos(-cx / d) * 180) / Math.PI;
      // How much of the frame the planet fills: its angular radius over the half-field.
      return { phase, size: Math.atan(1 / d) / Math.tan(((f.fovDeg / 2) * Math.PI) / 180) };
    };
    const reads = [0, 1, 2, 3, 4, 5].map((i) => read(mercury(i)));
    for (let i = 0; i < reads.length; i++)
      for (let j = i + 1; j < reads.length; j++) {
        const dp = Math.abs(reads[i].phase - reads[j].phase);
        const ds = Math.max(reads[i].size, reads[j].size) / Math.min(reads[i].size, reads[j].size);
        expect(
          dp > 30 || ds > 1.8,
          `passes ${i} and ${j}: ${JSON.stringify([reads[i], reads[j]])}`,
        ).toBe(true);
      }
  });
});
