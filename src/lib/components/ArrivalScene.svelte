<!--
  ArrivalScene — /fly's arrival act (RFC-044 step 6): the destination at the centre at true scale,
  the approach from the sphere of influence, the capture burn at periapsis and one turn of the
  first orbit, in three shots (orbital/arrival-director). It reads like the descent act (decisions
  5, 8, 10): the same header, clock, telemetry column, dossier and flight plan (fly/act-hud.css),
  the cruise's insertion callout and beat caption. Its own renderer and clock, mounted on demand
  like the descent and winged-return acts; it plays `durationS` and fires `onComplete`.
-->
<script lang="ts">
  import '$lib/fly/act-hud.css';
  import { onDestroy, onMount } from 'svelte';
  import * as m from '$lib/paraglide/messages';
  import { bodyTextureName } from '$lib/three/body-texture-name';
  import type { ArrivalPath } from '$lib/physics/transfer/arrival-path';
  import { arrivalLegs, legAt } from '$lib/fly/arrival-legs';
  import { ENTRY_CEILING_KMS } from '$lib/physics/transfer/capture';
  import { resolveOrbitInsertion } from '$lib/physics/transfer/orbit-insertion';
  import { createArrivalScene, type ArrivalScene } from '$lib/three/arrival-scene';
  import { createAscentRenderer, type AscentRenderer } from '$lib/three/ascent-renderer';
  import { createAnimateLoop, type AnimateLoop } from '$lib/three/animate-loop';
  import { hudLabel } from '$lib/orbital/hud-labels';
  import type { PlanDestinationId } from '$lib/physics/transfer/lambert-grid.constants';
  import { destinationLabel } from '$lib/destination-label';
  import type { ArrivalSpec } from '$lib/fly/arrival-spec';
  import type { Destination } from '$types/mission';
  import { base } from '$app/paths';
  import TelemetryConsole from '$lib/components/TelemetryConsole.svelte';
  import TelemetryGroup from '$lib/components/TelemetryGroup.svelte';
  import TelemetryStrip, { stripSeries } from '$lib/components/TelemetryStrip.svelte';
  import FlightPlan from '$lib/components/FlightPlan.svelte';
  import InsertionCallout from '$lib/components/InsertionCallout.svelte';
  import BeatCaption from '$lib/components/BeatCaption.svelte';

  interface Props {
    spec: ArrivalSpec;
    missionName: string;
    /** The act's playing time (s): its warped clock fits the whole arrival in it. */
    durationS?: number;
    hudHidden?: boolean;
    /** The act's progress 0..1, bound by the page for its timeline band. */
    u?: number;
    /** Bound to /fly's play button, as the descent act's is. */
    playing?: boolean;
    /** At the act's end; a landing passes its entry speed (km/s) to the descent act. */
    onComplete?: (entrySpeedKms?: number) => void;
  }
  let {
    spec,
    missionName,
    durationS = 40,
    hudHidden = false,
    u = $bindable(0),
    playing = $bindable(true),
    onComplete,
  }: Props = $props();

  // Atmosphere rims (linear RGB) for the bodies that have one; the airless ones draw none.
  const RIM: Partial<Record<string, [number, number, number]>> = {
    venus: [0.95, 0.8, 0.5],
    mars: [0.85, 0.55, 0.4],
    jupiter: [0.75, 0.7, 0.6],
    saturn: [0.85, 0.78, 0.6],
    uranus: [0.55, 0.85, 0.95],
    neptune: [0.4, 0.55, 1],
    // Titan's orange haze
    titan: [0.9, 0.6, 0.3],
  };
  const BURN_HALF_S = 300;

  // The act's legs: a planet's one, or a moon trip's host leg then the moon's (arrival-legs).
  const legs = $derived(arrivalLegs(spec));
  const active = $derived(legAt(legs, u));
  // Two legs are a moon trip (host, then moon) unless they are one frame around a moon's pass.
  const moonTrip = $derived(legs.length > 1 && !spec.assist);
  const path = $derived(active.leg.path);
  const R = $derived(active.leg.radiusKm);
  const bodyName = $derived(destinationLabel(active.leg.body));
  const hostName = $derived(destinationLabel(legs[0].body));
  /** The arrival speed of a leg, from its approach: v∞² = v² − 2µ/r at periapsis. */
  const vInfOf = (p: ArrivalPath) => Math.sqrt(p.vPeriIn * p.vPeriIn - (2 * p.mu) / p.rp);
  // The burn the act is heading for: a moon trip's is the moon leg's, shown from the start.
  const burnLeg = $derived(legs[legs.length - 1]);
  const insertion = $derived(
    burnLeg.path.dv <= 0
      ? null
      : burnLeg.path.kind === 'rendezvous'
        ? { tag: 'RDV', label: m.fly_arrival_row_rdv() }
        : moonTrip
          ? {
              tag: `${burnLeg.body.charAt(0).toUpperCase()}OI`,
              label: m.fly_arrival_moon_oi({ body: destinationLabel(burnLeg.body).toUpperCase() }),
            }
          : resolveOrbitInsertion(spec.body.toUpperCase() as Destination, burnLeg.path.dv),
  );

  let container: HTMLDivElement;
  let ar: AscentRenderer | undefined;
  let scenes: ArrivalScene[] = [];
  let loop: AnimateLoop | undefined;
  let finished = false;
  let shot = $state<'wide' | 'close' | 'wide-out'>('wide');
  let painted = $state(false);
  let gone = false;

  const t = $derived(active.t);
  const here = $derived(path.at(t));
  const altKm = $derived(here.r - R);
  const sinceSoiDays = $derived(active.sinceStartS / 86400);
  const onBurnLeg = $derived(active.leg === burnLeg);
  const burnDone = $derived(
    onBurnLeg && burnLeg.path.dv > 0
      ? Math.min(1, Math.max(0, (t + BURN_HALF_S) / (2 * BURN_HALF_S)))
      : 0,
  );
  const stage = $derived(
    !onBurnLeg || t < -BURN_HALF_S ? 'approach' : t <= BURN_HALF_S ? 'burn' : 'captured',
  );

  const fmt = (v: number, d = 0) =>
    v.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });
  /** Days and hours since the sphere of influence, the act's clock (D+2 05:12). */
  function soiClock(s: number): string {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const mm = Math.floor((s % 3600) / 60);
    return `D+${d} ${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  /** Time to or from periapsis (T−13:24 / T+2d 04h). */
  function periClock(sec: number): string {
    const sign = sec < 0 ? '−' : '+';
    const a = Math.abs(sec);
    if (a < 86400) {
      const h = Math.floor(a / 3600);
      const mm = Math.floor((a % 3600) / 60);
      return `T${sign}${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
    return `T${sign}${Math.floor(a / 86400)}d ${String(Math.floor((a % 86400) / 3600)).padStart(2, '0')}h`;
  }

  // The telemetry strips over the whole act, sampled on its own clock.
  const series = $derived.by(() => {
    const n = 160;
    return Array.from({ length: n + 1 }, (_, i) => {
      const at = legAt(legs, i / n);
      const p = at.leg.path.at(at.t);
      return { t: (i / n) * durationS, alt: p.r - at.leg.radiusKm, v: p.speed };
    });
  });
  const altMax = $derived(Math.max(...series.map((s) => s.alt)));
  const vMax = $derived(Math.max(...series.map((s) => s.v)));
  const altPts = $derived(stripSeries(series, durationS, (s) => s.alt, altMax));
  const velPts = $derived(stripSeries(series, durationS, (s) => s.v, vMax));
  const nowIdx = $derived(Math.round(u * 160));

  /** A distance in km, compact past a million (16.1M): the dossier column is 250 px wide. */
  const km = (v: number) =>
    v >= 1e6
      ? v.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 })
      : fmt(v);
  const flyby = $derived(path.kind === 'flyby');
  const entry = $derived(burnLeg.path.kind === 'entry');
  const rdv = $derived(burnLeg.path.kind === 'rendezvous');
  const spiral = $derived(burnLeg.path.kind === 'spiral');
  const periodText = (s: number) =>
    s < 86400 ? `${fmt(s / 3600, 1)} h` : `${fmt(s / 86400, 1)} d`;
  // Bennu's station is 1.5 km up: a small distance keeps its tenths (here and in the gauge).
  const stationKm = $derived.by(() => {
    const d = burnLeg.path.rp - burnLeg.radiusKm;
    return fmt(d, d < 10 ? 1 : 0);
  });
  const lander = $derived(spec.lander);
  const turnDeg = $derived(fmt(path.turnDeg ?? 0));
  const tiltDeg = $derived(fmt(burnLeg.outOfPlaneDeg ?? 0, 1));
  const bp = $derived(burnLeg.path);
  // The pass's speed change where it happens (at the moon's distance, vis-viva on each conic), the
  // ~0.2 km/s the sources give; far from the planet (v∞) it reads larger.
  const passDropKms = $derived.by(() => {
    if (!spec.assist) return 0;
    const r = spec.assist.input.soiKm;
    const mu = legs[0].path.mu;
    const at = (v: number) => Math.sqrt(v * v + (2 * mu) / r);
    return at(vInfOf(legs[0].path)) - at(vInfOf(bp));
  });
  const passMoon = $derived(
    spec.assist ? destinationLabel(spec.assist.moon as PlanDestinationId) : '',
  );
  // A catalog orbiter's burn as flown, where sourced; the conics' impulsive Δv otherwise.
  const dvShown = $derived(spec.catalog?.flownDvKms ?? bp.dv);
  const bR = $derived(burnLeg.radiusKm);
  const dossierRows = $derived<[string, string][]>(
    spiral
      ? [
          [m.fly_arrival_row_body(), destinationLabel(burnLeg.body)],
          [m.fly_arrival_row_captured(), `${km(spec.spiral?.captureKm ?? 0)} km`],
          [m.fly_arrival_row_orbit(), `${km(bp.rp - bR)} km`],
          [m.fly_arrival_row_period(), periodText(bp.periodS ?? 0)],
        ]
      : rdv
        ? [
            [m.fly_arrival_row_body(), destinationLabel(burnLeg.body)],
            [m.fly_arrival_row_vinf(), `${vInfOf(bp).toFixed(2)} km/s`],
            ...(moonTrip ? [[m.fly_arrival_row_tilt(), `${tiltDeg}°`] as [string, string]] : []),
            [m.fly_arrival_row_rdv(), `${bp.dv.toFixed(2)} km/s`],
            [m.fly_arrival_row_station(), `${stationKm} km`],
            ...(lander ? [[m.fly_arrival_row_lander(), lander.name] as [string, string]] : []),
          ]
        : entry && lander
          ? [
              [m.fly_arrival_row_body(), destinationLabel(burnLeg.body)],
              [m.fly_arrival_row_vinf(), `${vInfOf(bp).toFixed(2)} km/s`],
              ...(moonTrip ? [[m.fly_arrival_row_tilt(), `${tiltDeg}°`] as [string, string]] : []),
              [m.fly_arrival_row_entry(), `${(bp.entrySpeed ?? 0).toFixed(2)} km/s`],
              [
                m.fly_arrival_row_fastest(),
                `${(ENTRY_CEILING_KMS[burnLeg.body] ?? 0).toFixed(2)} km/s`,
              ],
              [m.fly_arrival_row_lander(), lander.name],
            ]
          : flyby
            ? [
                [m.fly_arrival_row_body(), bodyName],
                [m.fly_arrival_row_vinf(), `${vInfOf(path).toFixed(2)} km/s`],
                [m.fly_arrival_beat_closest(), `${km(path.rp - R)} km`],
                [m.fly_arrival_row_turn(), `${turnDeg}°`],
              ]
            : [
                [m.fly_arrival_row_body(), destinationLabel(burnLeg.body)],
                [m.fly_arrival_row_vinf(), `${vInfOf(legs[0].path).toFixed(2)} km/s`],
                ...(moonTrip
                  ? [[m.fly_arrival_row_tilt(), `${tiltDeg}°`] as [string, string]]
                  : []),
                ...(spec.assist
                  ? [
                      [
                        m.fly_arrival_row_after_pass({ moon: passMoon.toUpperCase() }),
                        `${vInfOf(bp).toFixed(2)} km/s`,
                      ] as [string, string],
                    ]
                  : []),
                [m.fly_arrival_row_burn(), `${dvShown.toFixed(2)} km/s`],
                [
                  m.fly_arrival_row_orbit(),
                  bp.ra ? `${km(bp.rp - bR)} × ${km(bp.ra - bR)} km` : '—',
                ],
                [
                  m.fly_arrival_row_period(),
                  bp.periodS
                    ? bp.periodS < 86400
                      ? `${fmt(bp.periodS / 3600, 1)} h`
                      : `${fmt(bp.periodS / 86400, 1)} d`
                    : '—',
                ],
              ],
  );
  const beats = $derived(
    spiral
      ? [
          { label: m.fly_arrival_beat_capture(), t: 0 },
          { label: m.fly_arrival_cap_science_label(), t: -bp.tStart },
          { label: m.fly_arrival_beat_orbit(), t: bp.tEnd - bp.tStart },
        ]
      : spec.assist
        ? [
            { label: m.fly_arrival_beat_soi(), t: 0 },
            {
              label: m.fly_arrival_cap_pass_label({ moon: passMoon.toUpperCase() }),
              t: burnLeg.startS,
            },
            { label: m.fly_arrival_beat_burn(), t: burnLeg.startS - bp.tStart },
            { label: m.fly_arrival_beat_orbit(), t: burnLeg.startS + bp.tEnd - bp.tStart },
          ]
        : moonTrip
          ? [
              { label: m.fly_arrival_beat_soi(), t: 0 },
              {
                label: m.fly_arrival_beat_meet({
                  body: destinationLabel(burnLeg.body).toUpperCase(),
                }),
                t: burnLeg.startS,
              },
              ...(rdv
                ? [{ label: m.fly_arrival_row_rdv(), t: burnLeg.startS - bp.tStart }]
                : entry
                  ? [{ label: m.fly_arrival_beat_entry(), t: burnLeg.startS + bp.tEnd - bp.tStart }]
                  : [
                      { label: m.fly_arrival_beat_burn(), t: burnLeg.startS - bp.tStart },
                      {
                        label: m.fly_arrival_beat_orbit(),
                        t: burnLeg.startS + bp.tEnd - bp.tStart,
                      },
                    ]),
            ]
          : rdv
            ? [
                { label: m.hud_approach(), t: 0 },
                { label: m.fly_arrival_row_rdv(), t: -path.tStart },
                { label: m.fly_arrival_status_station(), t: path.tEnd - path.tStart },
              ]
            : entry
              ? [
                  { label: m.fly_arrival_beat_soi(), t: 0 },
                  { label: m.fly_arrival_beat_entry(), t: path.tEnd - path.tStart },
                ]
              : [
                  { label: m.fly_arrival_beat_soi(), t: 0 },
                  {
                    label: flyby ? m.fly_arrival_beat_closest() : m.fly_arrival_beat_burn(),
                    t: -path.tStart,
                  },
                  {
                    label: flyby ? m.fly_arrival_beat_leave() : m.fly_arrival_beat_orbit(),
                    t: path.tEnd - path.tStart,
                  },
                ],
  );

  const caption = $derived(
    path.kind === 'spiral'
      ? t < 0
        ? {
            label: m.fly_arrival_cap_spiral_label({ body: bodyName.toUpperCase() }),
            note: m.fly_arrival_cap_spiral({
              mission: missionName,
              body: bodyName,
              km: fmt(spec.spiral?.captureKm ?? 0),
            }),
          }
        : {
            label: m.fly_arrival_cap_science_label(),
            note: m.fly_arrival_cap_science({
              alt: fmt(path.rp - R),
              body: bodyName,
              period: periodText(path.periodS ?? 0),
            }),
          }
      : path.kind === 'rendezvous'
        ? shot === 'wide'
          ? {
              label: m.fly_arrival_cap_approach_label({ body: bodyName.toUpperCase() }),
              note: m.fly_arrival_cap_rdv_approach({ body: bodyName }),
            }
          : shot === 'close'
            ? {
                label: m.fly_arrival_row_rdv(),
                note: m.fly_arrival_cap_rdv({
                  body: bodyName,
                  dv: path.dv.toFixed(2),
                  dist: stationKm,
                }),
              }
            : lander?.kind === 'touch'
              ? {
                  label: m.fly_arrival_status_station(),
                  note:
                    lander.missionId === 'osiris-rex'
                      ? m.fly_arrival_cap_touch_flown({ lander: lander.name, body: bodyName })
                      : m.fly_arrival_cap_touch_next({ lander: lander.name, body: bodyName }),
                }
              : {
                  label: m.fly_arrival_status_station(),
                  note:
                    burnLeg.body === 'bennu'
                      ? m.fly_arrival_cap_station_orex({ body: bodyName, dist: stationKm })
                      : m.fly_arrival_cap_station({ body: bodyName, dist: stationKm }),
                }
        : path.kind === 'entry' && lander
          ? shot === 'close'
            ? {
                label: m.fly_arrival_cap_entry_label(),
                note: m.fly_arrival_cap_entry({
                  body: bodyName,
                  alt: fmt(spec.lander ? path.at(path.tEnd).r - R : 0),
                  lander: lander.name,
                  v: (path.entrySpeed ?? 0).toFixed(2),
                  flown: lander.flownKms.toFixed(2),
                }),
              }
            : {
                label: m.fly_arrival_cap_approach_label({ body: bodyName.toUpperCase() }),
                note: m.fly_arrival_cap_entry_approach({
                  body: bodyName,
                  deg: lander.entryAngleDeg.toFixed(1),
                  lander: lander.name,
                }),
              }
          : path.kind === 'meet' && spec.assist
            ? {
                label: m.fly_arrival_cap_pass_label({ moon: passMoon.toUpperCase() }),
                note: m.fly_arrival_cap_pass({
                  mission: missionName,
                  alt: fmt(spec.assist.altKm),
                  moon: passMoon,
                  planet: hostName,
                  near: passDropKms.toFixed(2),
                  from: vInfOf(legs[0].path).toFixed(2),
                  to: vInfOf(bp).toFixed(2),
                }),
              }
            : path.kind === 'meet'
              ? {
                  label: m.fly_arrival_cap_approach_label({ body: hostName.toUpperCase() }),
                  note: `${m.fly_arrival_cap_moon_approach({ host: hostName, moon: destinationLabel(burnLeg.body), deg: tiltDeg })} ${m.fly_arrival_cap_moon_meet({ moon: destinationLabel(burnLeg.body) })}`,
                }
              : flyby
                ? shot === 'wide'
                  ? {
                      label: m.fly_arrival_cap_approach_label({ body: bodyName.toUpperCase() }),
                      note: m.fly_arrival_cap_flyby_approach({
                        body: bodyName,
                        alt: fmt(path.rp - R),
                      }),
                    }
                  : shot === 'close'
                    ? {
                        label: m.fly_arrival_cap_flyby_label(),
                        note: m.fly_arrival_cap_flyby({ body: bodyName, deg: turnDeg }),
                      }
                    : {
                        label: m.fly_arrival_cap_leave_label({ body: bodyName.toUpperCase() }),
                        note: m.fly_arrival_cap_leave({
                          body: bodyName,
                          v: spec.input.vInf.toFixed(2),
                        }),
                      }
                : shot === 'wide'
                  ? {
                      label: m.fly_arrival_cap_approach_label({ body: bodyName.toUpperCase() }),
                      note: m.fly_arrival_cap_approach({ body: bodyName, alt: fmt(path.rp - R) }),
                    }
                  : shot === 'close'
                    ? {
                        label: m.fly_arrival_cap_burn_label(),
                        note: m.fly_arrival_cap_burn({ body: bodyName, dv: dvShown.toFixed(2) }),
                      }
                    : lander?.kind === 'powered'
                      ? lander.noLanding
                        ? {
                            label: m.fly_arrival_cap_no_landing_label(),
                            note:
                              lander.noLanding === 'thrust'
                                ? m.fly_arrival_cap_no_landing_thrust({
                                    lander: lander.name,
                                    body: bodyName,
                                  })
                                : m.fly_arrival_cap_no_landing_propellant({
                                    lander: lander.name,
                                    body: bodyName,
                                  }),
                          }
                        : {
                            label: m.fly_arrival_cap_powered_label(),
                            note: m.fly_arrival_cap_powered_next({
                              lander: lander.name,
                              body: bodyName,
                            }),
                          }
                      : spec.releases
                        ? {
                            label: m.fly_arrival_cap_release_label({ name: spec.releases.name }),
                            note: spec.releases.enteredBeforeBurn
                              ? m.fly_arrival_cap_release_before({
                                  name: spec.releases.name,
                                  mission: missionName,
                                })
                              : m.fly_arrival_cap_release({
                                  name: spec.releases.name,
                                  mission: missionName,
                                }),
                          }
                        : {
                            label: m.fly_arrival_cap_orbit_label(),
                            note:
                              (path.periodS ?? 0) < 86400
                                ? m.fly_arrival_cap_orbit_h({
                                    peri: fmt(path.rp - R),
                                    apo: fmt((path.ra ?? 0) - R),
                                    hours: fmt((path.periodS ?? 0) / 3600, 1),
                                  })
                                : m.fly_arrival_cap_orbit({
                                    peri: fmt(path.rp - R),
                                    apo: fmt((path.ra ?? 0) - R),
                                    days: fmt((path.periodS ?? 0) / 86400, 1),
                                  }),
                          },
  );

  function finish() {
    if (finished) return;
    finished = true;
    onComplete?.(burnLeg.path.entrySpeed);
  }

  const textureOf = (id: string) => `${base}/textures/2k_${bodyTextureName(id)}.jpg`;

  onMount(() => {
    scenes = legs.map((leg) =>
      createArrivalScene({
        path: leg.path,
        radiusKm: leg.radiusKm,
        textureUrl: textureOf(leg.body),
        rim: RIM[leg.body] ?? null,
        burnHalfS: BURN_HALF_S,
        ...(leg.meets
          ? {
              moon: {
                orbitRadiusKm: leg.meets.orbitRadiusKm,
                radiusKm: legs[legs.length - 1].radiusKm,
                textureUrl: textureOf(leg.meets.id),
              },
            }
          : {}),
      }),
    );
    // The renderer draws whichever leg is on: it reads the scene and camera every frame.
    const host = {
      get scene() {
        return scenes[active.index].scene;
      },
      get camera() {
        return scenes[active.index].camera;
      },
      setAspect: (a: number) => scenes.forEach((x) => x.setAspect(a)),
    };
    ar = createAscentRenderer(container, host as unknown as ArrivalScene);
    // The scene's camera starts at 16:9: fit it to the stage before the first frame.
    ar.resize();
    let lastLeg = -1;
    const draw = () => {
      const now = scenes[active.index];
      if (active.index !== lastLeg) now.snapCamera();
      lastLeg = active.index;
      now.setState({ t: active.t });
      shot = now.shot;
      ar?.render();
    };
    const dbg = import.meta.env.DEV || new URLSearchParams(location.search).get('debug') === '1';
    const w = window as unknown as Record<string, unknown>;
    if (dbg) {
      w.__flyArrivalU = (v: number) => {
        playing = false;
        u = Math.max(0, Math.min(1, v));
        scenes[active.index]?.snapCamera();
        draw();
      };
    }
    loop = createAnimateLoop({
      onFrame: ({ dt }) => {
        // A scrub back into the act's band plays it again.
        if (u < 1) finished = false;
        if (playing && !finished) {
          u = Math.min(1, u + dt / durationS);
          if (u >= 1) finish();
        }
        draw();
      },
      reducedMotion: () => false,
    });
    void ar
      .warm()
      .catch(() => undefined)
      .finally(() => {
        if (gone) return;
        painted = true;
        loop?.start();
      });
    const onResize = () => ar?.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      delete w.__flyArrivalU;
    };
  });

  onDestroy(() => {
    gone = true;
    loop?.cleanup();
    scenes.forEach((x) => x.dispose());
    ar?.dispose();
  });
</script>

<div
  class="arrival fly-act"
  class:hud-hidden={hudHidden}
  class:unpainted={!painted}
  data-testid="arrival-scene"
  data-shot={shot}
>
  <div class="stage" bind:this={container}></div>
  <div class="act-hud-scrim" aria-hidden="true"></div>

  <div class="act-header">
    <div class="act-mission" data-testid="arrival-mission">{missionName}</div>
    <div class="act-sub">
      <span class="act-live-dot"></span>{m.fly_arrival_sub({ body: bodyName.toUpperCase() })}
    </div>
  </div>

  <div class="act-clock">
    <span class="act-met" data-testid="arrival-clock">{periClock(t)}</span>
    <div class="act-status-row">
      <span class="act-status" class:hot={stage === 'burn' && !flyby} data-testid="arrival-status"
        >{spiral
          ? t < 0
            ? m.fly_arrival_status_spiral()
            : m.hud_on_orbit()
          : rdv && onBurnLeg
            ? stage === 'burn'
              ? m.fly_arrival_row_rdv()
              : stage === 'captured'
                ? m.fly_arrival_status_station()
                : m.hud_approach()
            : entry && onBurnLeg
              ? shot === 'close'
                ? m.fly_arrival_beat_entry()
                : m.hud_approach()
              : flyby
                ? stage === 'burn'
                  ? m.fly_arrival_beat_closest()
                  : stage === 'captured'
                    ? m.fly_arrival_status_departing()
                    : m.hud_approach()
                : stage === 'burn'
                  ? m.hud_capture_burn()
                  : stage === 'captured'
                    ? m.hud_on_orbit()
                    : m.hud_approach()}</span
      >
    </div>
  </div>

  {#if insertion && shot === 'close'}
    <InsertionCallout
      tag={insertion.tag}
      label={hudLabel(insertion.label)}
      firing={stage === 'burn'}
      top={100}
      status={`${stage === 'burn' ? (rdv ? m.fly_arrival_row_rdv() : m.hud_capture_burn()) : stage === 'captured' ? (rdv ? m.fly_arrival_status_station() : m.hud_on_orbit()) : m.hud_approach()} · Δv ${m.mp_flight_unit_kms({ value: (rdv ? bp.dv : dvShown).toFixed(2) })}`}
    />
  {/if}

  <div class="act-telemetry">
    <TelemetryConsole title={m.hud_telemetry()} testid="arrival-telemetry">
      <TelemetryGroup heading={m.fly_hud_trajectory()}>
        <TelemetryStrip
          label={m.earth_panel_alt()}
          pts={altPts}
          idx={nowIdx}
          color="var(--color-accent)"
          value={`${fmt(altKm, altKm < 10 ? 1 : 0)} ${m.hud_unit_km()}`}
        />
        <TelemetryStrip
          label={m.hud_velocity()}
          pts={velPts}
          idx={nowIdx}
          color="var(--color-accent-hover)"
          value={`${here.speed.toFixed(2)} km/s`}
        />
      </TelemetryGroup>
      <TelemetryGroup
        heading={spiral
          ? m.fly_arrival_status_spiral()
          : flyby
            ? m.fly_arrival_beat_closest()
            : entry
              ? m.fly_arrival_cap_entry_label()
              : rdv
                ? m.fly_arrival_row_rdv()
                : m.fly_arrival_row_burn()}
      >
        {#if spiral}
          <div class="row">
            <span>{m.fly_arrival_row_captured()}</span><b>{km(spec.spiral?.captureKm ?? 0)} km</b>
          </div>
        {:else if flyby}
          <div class="row"><span>{m.fly_arrival_row_turn()}</span><b>{turnDeg}°</b></div>
        {:else if entry}
          <div class="row">
            <span>{m.fly_arrival_row_entry()}</span><b>{(bp.entrySpeed ?? 0).toFixed(2)} km/s</b>
          </div>
        {:else}
          <div class="burn">
            <div class="bar"><div class="fill" style="width:{burnDone * 100}%"></div></div>
            <span class="bval">{(burnDone * dvShown).toFixed(2)} / {dvShown.toFixed(2)} km/s</span>
          </div>
        {/if}
        <div class="row">
          <span>{spiral ? m.fly_arrival_since_capture() : m.fly_arrival_since_soi()}</span><b
            >{fmt(sinceSoiDays, 1)} d</b
          >
        </div>
      </TelemetryGroup>
    </TelemetryConsole>
  </div>

  <div class="act-dossier">
    <div class="act-dossier-title"><span>{m.fly_arrival_dossier_title()}</span></div>
    <dl>
      {#each dossierRows as [k, v] (k)}
        <dt>{k}</dt>
        <dd>{v}</dd>
      {/each}
    </dl>
    <div class="act-plan">
      <FlightPlan {beats} t={active.sinceStartS} clock={soiClock} />
    </div>
    <p class="source">
      {spec.spiral
        ? m.fly_arrival_source_flown({ mission: missionName })
        : spec.catalog
          ? spec.catalog.predicted
            ? m.fly_arrival_source_planned({ mission: missionName })
            : m.fly_arrival_source_horizons({ mission: missionName })
          : m.fly_arrival_source()}
      {#if spec.catalog?.flownDvKms}
        {m.fly_arrival_source_flown_dv({
          dv: spec.catalog.flownDvKms.toFixed(2),
          impulsive: bp.dv.toFixed(2),
        })}
      {/if}
    </p>
  </div>

  <BeatCaption label={caption.label} note={caption.note} />
</div>

<style>
  .arrival {
    position: fixed;
    inset: 0;
    background: #03050c;
    color: #eaf2ff;
    font-family: var(--font-mono, 'Space Mono', monospace);
    z-index: 200;
  }
  .arrival.unpainted {
    opacity: 0;
  }
  .stage {
    position: absolute;
    inset: 0;
  }
  .burn {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .bar {
    flex: 1;
    height: 9px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 2px;
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: linear-gradient(90deg, #ff8a3c, #ffd36a);
  }
  .bval,
  .row b {
    font-size: 11px;
    font-weight: 400;
    color: #fff;
    font-variant-numeric: tabular-nums;
  }
  .row {
    display: flex;
    justify-content: space-between;
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: #a6bad0;
  }
  .source {
    margin: 12px 0 0;
    font-size: var(--size-label);
    line-height: 1.4;
    color: #8ea3bb;
  }
</style>
