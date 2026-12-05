import { describe, expect, it } from 'vitest';
import {
  FLIGHT_BEATS,
  beatAt,
  beatInView,
  beatCoastFractions,
  beatRate,
  beatSpan,
  beatStep,
  stopAtWindow,
  easeRateToWindow,
  flightBeats,
  flybyBeatAt,
  frameBeatAt,
  lensFovDeg,
  beatCaptionEvent,
  narrowAngleAt,
  NARROW_ANGLE_CUT,
} from './flight-beats';
import { readFileSync } from 'node:fs';
import { getEarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';

describe('flight beats', () => {
  it('every coast beat sits inside its mission coast; every beat cites a source', () => {
    for (const [id, beats] of Object.entries(FLIGHT_BEATS)) {
      for (const b of beats) {
        expect(b.source.length, id).toBeGreaterThan(20);
        expect(b.event, id).toBeGreaterThanOrEqual(-1);
        if (b.view === 'whole_earth' || b.view === 'landed' || b.view === 'liftoff') continue;
        if (b.view === 'flyby' || b.view === 'milestone' || b.view === 'separation') continue;
        const coast = getEarthOrbitCoast(id);
        expect(coast, id).toBeTruthy();
        // An L2 cruise counts from liftoff (Webb), so its insertion can be 0.
        expect(b.insertMetS, id).toBeGreaterThanOrEqual(getEarthOrbitCoast(id)?.l2 ? 0 : 1);
        const f = beatCoastFractions(b, coast!.coastDurationS);
        expect(f.fromF, id).toBeGreaterThan(0);
        expect(f.toF, id).toBeLessThan(1);
      }
    }
  });

  it('BepiColombo captions four flybys, each on its own mission event, over the slow passage', () => {
    const events = JSON.parse(readFileSync('static/data/missions/mercury/bepicolombo.json', 'utf8'))
      .flight.events as { met_days: number; type: string }[];
    const beats = flightBeats('bepicolombo');
    expect(beats.map((b) => b.metS / 86_400)).toEqual([538, 1025, 1077, 2954]);
    for (const b of beats) {
      expect(b.view).toBe('flyby');
      expect(events[b.event].met_days).toBe(b.metS / 86_400);
    }
    expect(flybyBeatAt('bepicolombo', 1025)?.event).toBe(3);
    expect(flybyBeatAt('bepicolombo', 1025 - 5)?.event).toBe(3);
    expect(flybyBeatAt('bepicolombo', 1025 + 17)?.event).toBe(3);
    expect(flybyBeatAt('bepicolombo', 1025 - 7)).toBeNull();
    // Venus 1 and the five later Mercury flybys run without a caption.
    expect(flybyBeatAt('bepicolombo', 726)).toBeNull();
    expect(flybyBeatAt('bepicolombo', 1342)).toBeNull();
    expect(flybyBeatAt('apollo11', 2)).toBeNull();
  });

  it('Voyager 1 plays five moments, each on its own event; Titan and Saturn caption their own pass', () => {
    const events = JSON.parse(readFileSync('static/data/missions/saturn/voyager-1.json', 'utf8'))
      .flight.events as { met_days: number; type: string }[];
    const beats = flightBeats('voyager-1');
    for (const b of beats) expect(events[b.event].met_days).toBeCloseTo(b.metS / 86_400, 9);
    expect(beats.filter((b) => b.view === 'milestone').map((b) => events[b.event].type)).toEqual([
      'milestone',
      'milestone',
      'milestone',
    ]);
    expect(frameBeatAt('voyager-1', 1164.3)?.event).toBe(2);
    expect(frameBeatAt('voyager-1', 1164.95)?.event).toBe(3);
    expect(frameBeatAt('voyager-1', 4545)?.event).toBe(4);
    expect(frameBeatAt('voyager-1', 4545 - 14)).toBeNull();
    expect(frameBeatAt('voyager-1', 8000)).toBeNull();
    expect(frameBeatAt('voyager-1', 17971.428)?.event).toBe(6);
  });

  it('a beat on the page is a clean frame: flybys, the Blue Marble and milestones, not coast beats', () => {
    expect(frameBeatAt('bepicolombo', 1025)?.view).toBe('flyby');
    expect(frameBeatAt('apollo17', (5 * 3600 + 6 * 60 + 24) / 86_400)?.view).toBe('whole_earth');
    expect(frameBeatAt('friendship-7', (3600 + 15 * 60 + 24) / 86_400)).toBeNull();
  });

  it('Apollo 17 frames the Blue Marble through the 80 mm lens at 005:06:24 GET', () => {
    expect(beatInView('apollo17', 'whole_earth', 18384)?.lensMm).toBe(80);
    expect(beatInView('apollo17', 'whole_earth', 18384 + 3600)).toBeNull();
    expect(beatInView('apollo17', 'window_sunrise', 18384)).toBeNull();
    expect(lensFovDeg(80)).toBeCloseTo(38.58, 1);
  });

  it('Friendship 7 stages the fireflies at 01:15:24 GET', () => {
    const [b] = flightBeats('friendship-7');
    expect(b.metS).toBe(4524);
    expect(beatAt([b], 4524)).toBe(b);
    expect(beatAt([b], beatSpan(b).to + 1)).toBeNull();
    expect(flightBeats('no-such-mission')).toEqual([]);
  });

  it('Freedom 7 stages the periscope call at 00:04:01, four minutes after liftoff', () => {
    const [b] = flightBeats('freedom-7');
    expect(b.view).toBe('caption');
    expect(beatInView('freedom-7', 'caption', 241)).toBe(b);
    // Shepard names Okeechobee at 00:04:21: inside the beat.
    expect(beatAt([b], 261)).toBe(b);
  });

  it('Apollo 11 tells the landing over the landed hold with its TOUCHDOWN event', () => {
    const [b] = flightBeats('apollo11');
    expect(b.view).toBe('landed');
    expect(b.metS).toBe(369958);
    expect(b.event).toBe(3);
  });

  it("Chang'e 3 captions the touchdown at 13:11:18 UTC, then Yutu down the ramp 7 h 24 min on", () => {
    const [land, yutu] = flightBeats('change3');
    expect(land.metS).toBe(1_107_678);
    expect(yutu.metS - land.metS).toBe(7 * 3600 + 23 * 60 + 42);
    expect([land.eventMetDays, yutu.eventMetDays]).toEqual([13, 14]);
  });

  it('Vostok 1 tells Gagarin\'s "Poyekhali!" over the first half-minute off the pad', () => {
    const [b] = flightBeats('vostok-1');
    expect(b.view).toBe('liftoff');
    expect(b.metS).toBe(0);
    expect(b.spanS).toBe(30);
  });

  it('plays the window over its screen seconds and eases back to the given rate', () => {
    const rate = 800;
    expect(easeRateToWindow(150, 100, 200, 10, 50, rate)).toBeCloseTo(10);
    expect(easeRateToWindow(0, 100, 200, 10, 50, rate)).toBeCloseTo(rate);
    expect(easeRateToWindow(300, 100, 200, 10, 50, rate)).toBeCloseTo(rate);
    const mid = easeRateToWindow(75, 100, 200, 10, 50, rate);
    expect(mid).toBeGreaterThan(10);
    expect(mid).toBeLessThan(rate);
    // A clock already slower than the window keeps its own rate.
    expect(easeRateToWindow(150, 100, 200, 10, 50, 2)).toBe(2);
  });

  it('beatRate slows the coast through the beat only', () => {
    const beats = flightBeats('friendship-7');
    const b = beats[0];
    expect(beatRate(beats, b.metS, 785)).toBeCloseTo(b.spanS / b.wallS);
    expect(beatRate(beats, b.metS - 10 * b.spanS, 785)).toBeCloseTo(785);
  });

  it('stopAtWindow stops a step that crosses the start, and lets one already there go on', () => {
    expect(stopAtWindow(0, 10, 5, 0.5)).toBe(5);
    expect(stopAtWindow(4.8, 10, 5, 0.5)).toBe(10);
    expect(stopAtWindow(0, 4, 5, 0.5)).toBe(4);
    expect(stopAtWindow(6, 10, 5, 0.5)).toBe(10);
  });

  it('a frame at cruise speed lands on the beat start, never past it', () => {
    const beats = flightBeats('apollo17');
    const { from } = beatSpan(beats[0]);
    // Apollo 17's outbound leg plays at about 0.44 days a second; a dropped frame of a second.
    expect(beatStep(beats, from - 500, 38000, 1)).toBe(from);
    expect(beatStep(beats, from + 1, 38000, 1 / 60)).toBeLessThan(from + 2);
    expect(beatStep(beats, from - 1e-6, 38000, 1 / 60)).toBeGreaterThan(from);
  });
});

describe('beat captions and the narrow-angle cut', () => {
  const events = [
    { met: 546.5035, label: 'JUPITER' },
    { met: 549, label: 'IO ERUPTING' },
    { met: 1164.237, label: 'TITAN' },
  ];
  it('a beat is captioned by its own event, then by a later one it reaches', () => {
    expect(beatCaptionEvent(events, 546.5035, 545)?.label).toBe('JUPITER');
    expect(beatCaptionEvent(events, 546.5035, 548.9)?.label).toBe('JUPITER');
    expect(beatCaptionEvent(events, 546.5035, 549.3)?.label).toBe('IO ERUPTING');
    expect(beatCaptionEvent(events, 1164.237, 1164.2)?.label).toBe('TITAN');
    expect(beatCaptionEvent([], 10, 10)).toBeNull();
  });
  it('the Pale Blue Dot cuts to the narrow-angle camera a quarter into its beat', () => {
    const beats = flightBeats('voyager-1');
    const pbd = beats.find((b) => b.narrowAngleFovDeg)!;
    expect(pbd.narrowAngleFovDeg).toBe(0.42);
    const { from, to } = beatSpan(pbd);
    const cut = from + NARROW_ANGLE_CUT * (to - from);
    expect(narrowAngleAt(beats, cut - 1)).toBeNull();
    expect(narrowAngleAt(beats, pbd.metS)).toBe(0.42);
    expect(narrowAngleAt(beats, to + 1)).toBeNull();
    expect(narrowAngleAt(flightBeats('bepicolombo'), 1025 * 86_400)).toBeNull();
  });
});
