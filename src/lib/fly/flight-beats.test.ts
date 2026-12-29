import { describe, expect, it } from 'vitest';
import {
  FLIGHT_BEATS,
  beatAt,
  beatInView,
  beatCoastFractions,
  beatRate,
  beatSpan,
  beatWindow,
  beatStep,
  stopAtWindow,
  easeRateToWindow,
  flightBeats,
  flybyBeatAt,
  frameBeatAt,
  lensFovDeg,
  beatCaptionEvent,
  beatEventFor,
  narrowAngleAt,
  NARROW_ANGLE_CUT,
} from './flight-beats';
import { readFileSync } from 'node:fs';
import { BALLOON_TERMINATOR_F } from '$lib/three/fly-balloon-view';
import { getEarthOrbitCoast } from '$lib/orbital/earth-orbit-registry';

describe('flight beats', () => {
  it('every coast beat sits inside its mission coast; every beat cites a source', () => {
    for (const [id, beats] of Object.entries(FLIGHT_BEATS)) {
      for (const b of beats) {
        expect(b.source.length, id).toBeGreaterThan(20);
        if (b.event !== null) expect(b.event, id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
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

  it('BepiColombo captions three flybys, each on its own mission event, over the slow passage', () => {
    const events = JSON.parse(readFileSync('static/data/missions/mercury/bepicolombo.json', 'utf8'))
      .flight.events as { id: string; met_days: number; kind: string }[];
    const beats = flightBeats('bepicolombo');
    const at = (b: { event: string | null }) => events.find((e) => e.id === b.event)!;
    expect(beats.map((b) => b.metS / 86_400)).toEqual([538, 1025, 1077]);
    for (const b of beats) {
      expect(b.view).toBe('flyby');
      expect(at(b).met_days).toBe(b.metS / 86_400);
    }
    expect(flybyBeatAt('bepicolombo', 1025)?.event).toBe('flyby-3');
    expect(flybyBeatAt('bepicolombo', 1025 - 5)?.event).toBe('flyby-3');
    expect(flybyBeatAt('bepicolombo', 1025 + 17)?.event).toBe('flyby-3');
    expect(flybyBeatAt('bepicolombo', 1025 - 7)).toBeNull();
    // Venus 1 and the five later Mercury flybys run without a caption.
    expect(flybyBeatAt('bepicolombo', 726)).toBeNull();
    expect(flybyBeatAt('bepicolombo', 1342)).toBeNull();
    expect(flybyBeatAt('apollo11', 2)).toBeNull();
  });

  it('Voyager 1 plays five moments, each on its own event; Titan and Saturn caption their own pass', () => {
    const events = JSON.parse(readFileSync('static/data/missions/saturn/voyager-1.json', 'utf8'))
      .flight.events as { id: string; met_days: number; kind: string }[];
    const beats = flightBeats('voyager-1');
    const at = (b: { event: string | null }) => events.find((e) => e.id === b.event)!;
    for (const b of beats) expect(at(b).met_days).toBeCloseTo(b.metS / 86_400, 9);
    expect(beats.filter((b) => b.view === 'milestone').map((b) => at(b).kind)).toEqual([
      'milestone',
      'milestone',
      'milestone',
    ]);
    expect(frameBeatAt('voyager-1', 1164.3)?.event).toBe('flyby-2');
    expect(frameBeatAt('voyager-1', 1164.95)?.event).toBe('flyby-3');
    expect(frameBeatAt('voyager-1', 4545)?.event).toBe('milestone-1');
    expect(frameBeatAt('voyager-1', 4545 - 14)).toBeNull();
    expect(frameBeatAt('voyager-1', 8000)).toBeNull();
    expect(frameBeatAt('voyager-1', 17971.428)?.event).toBe('milestone-3');
  });

  it('the iconic outer-planet missions caption each beat with its own event, within a day', () => {
    const files: Record<string, string> = {
      'pioneer-10': 'jupiter/pioneer-10',
      'pioneer-11': 'saturn/pioneer-11',
      'voyager-2': 'neptune/voyager-2',
      ulysses: 'sun/ulysses',
      'venera-13': 'venus/venera-13',
      'vega-1': 'venus/vega-1',
      'vega-2': 'venus/vega-2',
      giotto: 'comet/giotto',
      galileo: 'jupiter/galileo',
      cassini: 'saturn/cassini',
      juno: 'jupiter/juno',
      juice: 'jupiter/juice',
    };
    for (const [id, file] of Object.entries(files)) {
      const events = JSON.parse(readFileSync(`static/data/missions/${file}.json`, 'utf8')).flight
        .events as { id: string; met_days: number }[];
      const asListed = events.map((e) => ({ id: e.id, met: e.met_days }));
      for (const b of flightBeats(id)) {
        const e = beatEventFor(b, asListed);
        expect(e, `${id} ${b.metS / 86_400}`).toBe(asListed.find((x) => x.id === b.event));
        // A polar pass is captioned from the pass's start; every other beat is on its event's day.
        if (b.eventMetDays == null || Math.abs(b.eventMetDays - b.metS / 86_400) < 1)
          expect(Math.abs(e!.met - b.metS / 86_400), id).toBeLessThan(1);
      }
    }
    expect(flightBeats('pioneer-10').map((b) => b.view)).toEqual([
      'milestone',
      'flyby',
      'milestone',
    ]);
    expect(flightBeats('ulysses').filter((b) => b.view === 'milestone')).toHaveLength(3);
  });

  it("Galileo's Io pass, seven hours before orbit insertion, plays in its own scene", () => {
    const io = frameBeatAt('galileo', 2241.04)!;
    expect(io.sight).toBe('moon_pass');
    expect(io.moon).toBe('io');
    // Past the pass the insertion's flyby beat holds the frame.
    expect(frameBeatAt('galileo', 2241.32)?.view).toBe('flyby');
    // Every in-orbit beat names its planet; the plunges are the last beats.
    for (const id of ['galileo', 'cassini', 'juno'])
      for (const b of flightBeats(id))
        if (b.sight === 'moon_pass' || b.sight === 'plunge') expect(b.planet, id).toBeTruthy();
    expect(flightBeats('galileo').at(-1)?.sight).toBe('plunge');
    expect(flightBeats('cassini').at(-1)?.sight).toBe('plunge');
  });

  it("Vega 1's balloon spans entry to last signal and crosses into day before its end", () => {
    const b = frameBeatAt('vega-1', 178)!;
    expect(b.sight).toBe('balloon');
    const { from, to } = beatSpan(b);
    expect(from / 86_400).toBeCloseTo(177.6973, 4);
    expect(to / 86_400).toBeCloseTo(179.636, 4);
    expect(frameBeatAt('vega-1', 177.69)).toBeNull();
    expect(BALLOON_TERMINATOR_F).toBeGreaterThan(0.7);
    expect(BALLOON_TERMINATOR_F).toBeLessThan(0.75);
  });

  it('Voyager 2 captions Neptune and Triton, five hours apart, each with its own event', () => {
    const events = [
      { met: 4387.5599, label: 'Neptune — flyby + Triton probe' },
      { met: 4387.7682, label: 'Triton — flyby' },
    ];
    const neptune = frameBeatAt('voyager-2', 4387.56)!;
    const triton = frameBeatAt('voyager-2', 4387.77)!;
    expect(neptune.event).toBe('flyby-4');
    expect(triton.event).toBe('flyby-5');
    // Each names its day, so the caption is its own event.
    expect(beatEventFor(triton, events)?.label).toBe('Triton — flyby');
    // Neptune does too: its event is NASA's 03:56 UT closest approach, before Triton.
    expect(beatEventFor(neptune, events)?.label).toMatch(/^Neptune/);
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
    expect(b.event).toBe('touchdown');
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

describe('beatWindow', () => {
  const ACT = {
    flyby: 'cruise',
    milestone: 'cruise',
    whole_earth: 'cruise',
    liftoff: 'ascent',
    separation: 'ascent',
    landed: 'descent',
    caption: 'coast',
    craft_beam: 'coast',
    window_sunrise: 'coast',
    craft_close: 'coast',
  } as const;
  it('places every beat in its act, its moment inside its window', () => {
    let n = 0;
    for (const beats of Object.values(FLIGHT_BEATS))
      for (const b of beats) {
        const w = beatWindow(b);
        expect(w.act, `${b.view} ${b.event}`).toBe(ACT[b.view]);
        expect(w.fromS).toBeLessThanOrEqual(w.atS);
        expect(w.atS).toBeLessThanOrEqual(w.toS);
        if (w.act === 'coast') expect(w.fromS).toBeGreaterThanOrEqual(b.insertMetS ?? 0);
        n++;
      }
    expect(n).toBe(109);
  });
  it("is the flyby's slow passage for a flyby, the beat's span otherwise", () => {
    const fly = Object.values(FLIGHT_BEATS)
      .flat()
      .find((b) => b.view === 'flyby')!;
    expect(beatWindow(fly)).toEqual({
      act: 'cruise',
      fromS: fly.metS - 6 * 86_400,
      atS: fly.metS,
      toS: fly.metS + 18 * 86_400,
    });
    const ms = Object.values(FLIGHT_BEATS)
      .flat()
      .find((b) => b.view === 'milestone')!;
    const { from, to } = beatSpan(ms);
    expect(beatWindow(ms)).toMatchObject({ fromS: from, toS: to });
  });
});
