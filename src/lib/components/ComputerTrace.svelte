<!--
  ComputerTrace — the flight computer's record, under its panel in the /fly HUD (desktop) and as a
  strip at the side on phones.

  A band of the computers that flew, coloured by computer with a legend of their short names, then
  two rows on the same time axis. On an entry: the roll the computer commanded (−180°…+180°, 0 =
  lift up, reversals ticked) and the deceleration in g. On an ascent: the pitch it held (90° =
  straight up) and the acceleration in g. A cursor follows the playback. Draws nothing unless the
  kernel recorded the computer: an entry needs a commanded roll (the Apollo CMC and its kin,
  ADR-104/105), an ascent a guidance mode.
-->
<script lang="ts">
  import * as m from '$lib/paraglide/messages.js';
  import type { DescentState } from '$lib/physics/descent/descent-physics';
  import type { AscentState } from '$lib/physics/ascent/ascent-physics';
  import { G0 } from '$lib/physics/util/constants';
  import { ascentComputer, descentComputer } from '$lib/fly/flight-computers';
  import type { FlightComputerId } from '$lib/fly/flight-computers';
  import { FLIGHT_COMPUTER_SHORT } from '$lib/fly/flight-computer-text';

  type Props = {
    t: number;
    // inline: inside the HUD's flight-computer panel (desktop); otherwise the phone's side strip
    inline?: boolean;
  } & (
    | { kind?: 'entry'; states: DescentState[]; names?: 'orion' | 'change' }
    | { kind: 'ascent'; states: AscentState[]; names?: undefined }
  );
  let props: Props = $props();

  const W = 200;
  const ROW1_H = 30;
  const ROW2_H = 20;
  const PALETTE = ['#7fb0ff', '#ffcf8a', '#c8a2ff', '#8fd3c1', '#ff9f7a', '#e6e98a'];

  type Sample = { t: number; id: FlightComputerId; row1: number; row2: number };

  const samples = $derived.by((): Sample[] => {
    if (props.kind === 'ascent') {
      const out: Sample[] = [];
      for (const s of props.states) {
        const c = ascentComputer(s);
        if (!c) continue;
        const accel = Math.max(0, (s.thrustN - s.dragN) / Math.max(1, s.massKg) / G0);
        out.push({ t: s.t, id: c.id, row1: (s.pitchRad * 180) / Math.PI, row2: accel });
      }
      return out;
    }
    const names = props.names;
    const out: Sample[] = [];
    // the guided entry only: the roll is still recorded under the parachutes, where nothing steers
    for (const s of props.states) {
      if (s.entryRollDeg === undefined || s.phaseKind !== 'ballistic_entry') continue;
      const c = descentComputer(s, names);
      if (!c) continue;
      out.push({ t: s.t, id: c.id, row1: s.entryRollDeg, row2: s.decelG });
    }
    return out;
  });

  const trace = $derived.by(() => {
    const flown = samples;
    if (flown.length < 2) return null;
    const ascent = props.kind === 'ascent';
    const t0 = flown[0].t;
    const t1 = flown[flown.length - 1].t;
    const x = (tt: number) => ((tt - t0) / Math.max(1, t1 - t0)) * W;
    const colour = new Map<FlightComputerId, string>();
    const bands: { x0: number; x1: number; color: string }[] = [];
    for (const s of flown) {
      if (!colour.has(s.id)) colour.set(s.id, PALETTE[colour.size % PALETTE.length]);
      const c = colour.get(s.id)!;
      const last = bands[bands.length - 1];
      if (last && last.color === c) last.x1 = x(s.t);
      else bands.push({ x0: last ? last.x1 : x(s.t), x1: x(s.t), color: c });
    }
    const legend = [...colour].map(([id, color]) => ({ id, color }));
    // row 1: the entry's roll (break the line where it wraps through ±180, both lift down) or the
    // ascent's pitch above the horizon
    const y1 = ascent
      ? (p: number) => (1 - Math.max(0, Math.min(90, p)) / 90) * ROW1_H
      : (r: number) => ((180 - r) / 360) * ROW1_H;
    const row1: string[] = [];
    const reversals: number[] = [];
    let d = '';
    let prev: number | null = null;
    let lastSign = 0;
    for (const s of flown) {
      const p = `${x(s.t).toFixed(1)},${y1(s.row1).toFixed(1)}`;
      const wraps = !ascent && prev !== null && Math.abs(s.row1 - prev) > 180;
      d = wraps ? (row1.push(d), `M${p}`) : d ? `${d}L${p}` : `M${p}`;
      prev = s.row1;
      if (!ascent) {
        const r = s.row1;
        const sg = Math.abs(r) > 5 && Math.abs(r) < 175 ? Math.sign(r) : 0;
        if (sg && lastSign && sg !== lastSign) reversals.push(x(s.t));
        if (sg) lastSign = sg;
      }
    }
    if (d) row1.push(d);
    const gMax = Math.max(1, ...flown.map((s) => s.row2));
    const y2 = (g: number) => ROW2_H - (g / gMax) * ROW2_H;
    const row2 = flown
      .map((s, i) => `${i ? 'L' : 'M'}${x(s.t).toFixed(1)},${y2(s.row2).toFixed(1)}`)
      .join('');
    return { t0, t1, x, bands, legend, row1, reversals, row2, y2, gMax, ascent };
  });

  const cursorX = $derived(
    trace ? Math.max(0, Math.min(W, trace.x(Math.min(props.t, trace.t1)))) : 0,
  );
  const activeId = $derived.by(() => {
    let id: FlightComputerId | null = null;
    for (const s of samples) {
      if (s.t > props.t) break;
      id = s.id;
    }
    return id;
  });
</script>

{#if trace}
  <div
    class="trace"
    class:inline={props.inline}
    data-testid="computer-trace"
    data-kind={trace.ascent ? 'ascent' : 'entry'}
    aria-hidden="true"
  >
    <svg class="band" viewBox="0 0 {W} 6" preserveAspectRatio="none">
      {#each trace.bands as b, i (i)}
        <rect x={b.x0} y="0" width={Math.max(0.5, b.x1 - b.x0)} height="6" fill={b.color} />
      {/each}
      <line class="cursor" x1={cursorX} x2={cursorX} y1="0" y2="6" />
    </svg>
    <ul class="legend">
      {#each trace.legend as l (l.id)}
        <li class:active={l.id === activeId}>
          <i style="background:{l.color}"></i>{FLIGHT_COMPUTER_SHORT[l.id]?.() ?? ''}
        </li>
      {/each}
    </ul>
    <div class="cap">{trace.ascent ? m.fly_trace_pitch() : m.hud_guided_bank()}</div>
    <svg class="row" viewBox="-1 -1 {W + 2} {ROW1_H + 2}" preserveAspectRatio="none">
      {#if !trace.ascent}
        <line class="axis" x1="0" x2={W} y1={ROW1_H / 2} y2={ROW1_H / 2} />
      {/if}
      {#each trace.reversals as rx, i (i)}
        <line class="rev" x1={rx} x2={rx} y1="0" y2={ROW1_H} />
      {/each}
      {#each trace.row1 as p, i (i)}
        <path class="r1" d={p} />
      {/each}
      <line class="cursor" x1={cursorX} x2={cursorX} y1="0" y2={ROW1_H} />
    </svg>
    <div class="cap">{trace.ascent ? m.fly_trace_accel() : m.fly_trace_decel()}</div>
    <svg class="row g" viewBox="-1 -1 {W + 2} {ROW2_H + 2}" preserveAspectRatio="none">
      {#if trace.gMax > 4}
        <line class="guide" x1="0" x2={W} y1={trace.y2(4)} y2={trace.y2(4)} />
      {/if}
      <path class="r2" d={trace.row2} />
      <line class="cursor" x1={cursorX} x2={cursorX} y1="0" y2={ROW2_H} />
    </svg>
  </div>
{/if}

<style>
  .trace {
    display: grid;
    gap: 2px;
    pointer-events: none;
    text-align: left;
    /* no panel: a soft dark halo on the letters and lines, as on the rest of the HUD */
    text-shadow:
      0 0 2px rgba(0, 0, 0, 0.95),
      0 0 8px rgba(0, 0, 0, 0.75),
      0 0 18px rgba(0, 0, 0, 0.45);
  }
  svg {
    filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.85));
  }
  .trace.inline {
    width: 100%;
  }
  svg {
    display: block;
    width: 100%;
    overflow: visible;
  }
  .band {
    height: 5px;
  }
  .row {
    height: 22px;
  }
  .row.g {
    height: 14px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    margin: 1px 0 2px;
    padding: 0;
    list-style: none;
    font-size: 10px;
    line-height: 1.3;
    color: #b6c7da;
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .legend li.active {
    color: #fff;
    font-weight: 600;
  }
  .legend i {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 2px;
  }
  .cap {
    margin-top: 1px;
    font-size: 10px;
    letter-spacing: 1.5px;
    color: #a9bdd3;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .axis {
    stroke: rgba(125, 153, 181, 0.45);
    stroke-width: 0.6;
    stroke-dasharray: 2 2;
  }
  .rev {
    stroke: rgba(255, 207, 138, 0.45);
    stroke-width: 0.8;
  }
  .r1 {
    fill: none;
    stroke: #e2edfa;
    stroke-width: 1.2;
  }
  .guide {
    stroke: rgba(255, 207, 138, 0.5);
    stroke-width: 0.6;
    stroke-dasharray: 3 2;
  }
  .r2 {
    fill: none;
    stroke: #ffcf8a;
    stroke-width: 1.2;
  }
  .cursor {
    stroke: #fff;
    stroke-width: 1;
  }
  /* Phones: a strip at the side, the legend cut to the computer flying now. */
  .trace:not(.inline) {
    width: 156px;
  }
  .trace:not(.inline) .legend li:not(.active) {
    display: none;
  }
  .trace:not(.inline) .row {
    height: 24px;
  }
  .trace:not(.inline) .row.g {
    height: 16px;
  }
</style>
