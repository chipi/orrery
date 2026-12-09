<!--
  ComputerTrace — the entry computer's record, a small strip at the side of the /fly descent HUD.

  Three rows on one time axis over the guided part of the entry: which program flew (coloured
  bands), the roll it commanded (−180°…+180°, 0 = lift up, with the reversals ticked) and the
  deceleration (g). A cursor follows the playback. Draws nothing unless the kernel recorded a
  commanded roll (the Apollo CMC's closed loop, ADR-104). Kept to the side and translucent so the
  view stays clear.
-->
<script lang="ts">
  import * as m from '$lib/paraglide/messages.js';
  import type { DescentState } from '$lib/physics/descent/descent-physics';

  // inline: inside the HUD's flight-computer panel (desktop); otherwise the phone's side strip
  type Props = { states: DescentState[]; t: number; inline?: boolean };
  let { states, t, inline = false }: Props = $props();

  const W = 200;
  const BAND_H = 6;
  // each row leaves ~11 px above it for its caption
  const ROLL_Y = 21;
  const ROLL_H = 30;
  const G_Y = 64;
  const G_H = 20;
  const H = G_Y + G_H;

  const MODE_COLOR: Record<string, string> = {
    'lift-up': '#7fb0ff',
    'constant-drag': '#ffcf8a',
    upcontrol: '#c8a2ff',
    kepler: '#8fd3c1',
    final: '#ff9f7a',
  };

  const trace = $derived.by(() => {
    // the guided entry only: the roll is still recorded under the parachutes, where nothing steers
    const flown = states.filter(
      (s) => s.entryRollDeg !== undefined && s.phaseKind === 'ballistic_entry',
    );
    if (flown.length < 2) return null;
    const t0 = flown[0].t;
    const t1 = flown[flown.length - 1].t;
    const x = (tt: number) => ((tt - t0) / Math.max(1, t1 - t0)) * W;
    const gMax = Math.max(1, ...flown.map((s) => s.decelG));
    const bands: { x0: number; x1: number; color: string }[] = [];
    for (const s of flown) {
      const c = MODE_COLOR[s.guidanceMode ?? ''] ?? '#5a6b82';
      const last = bands[bands.length - 1];
      if (last && last.color === c) last.x1 = x(s.t);
      else bands.push({ x0: last ? last.x1 : x(s.t), x1: x(s.t), color: c });
    }
    // roll: break the line where it wraps through ±180 (both are lift down)
    const rollY = (r: number) => ROLL_Y + ((180 - r) / 360) * ROLL_H;
    const rollPaths: string[] = [];
    let d = '';
    let prev: number | null = null;
    const reversals: number[] = [];
    let lastSign = 0;
    for (const s of flown) {
      const r = s.entryRollDeg!;
      const p = `${x(s.t).toFixed(1)},${rollY(r).toFixed(1)}`;
      d =
        prev !== null && Math.abs(r - prev) > 180
          ? (rollPaths.push(d), `M${p}`)
          : d
            ? `${d}L${p}`
            : `M${p}`;
      prev = r;
      const sg = Math.abs(r) > 5 && Math.abs(r) < 175 ? Math.sign(r) : 0;
      if (sg && lastSign && sg !== lastSign) reversals.push(x(s.t));
      if (sg) lastSign = sg;
    }
    if (d) rollPaths.push(d);
    const gY = (g: number) => G_Y + G_H - (g / gMax) * G_H;
    const gPath = flown
      .map((s, i) => `${i ? 'L' : 'M'}${x(s.t).toFixed(1)},${gY(s.decelG).toFixed(1)}`)
      .join('');
    return { t0, t1, x, bands, rollPaths, reversals, gPath, gY, gMax };
  });

  const cursorX = $derived(trace ? Math.max(0, Math.min(W, trace.x(Math.min(t, trace.t1)))) : 0);
</script>

{#if trace}
  <div class="trace" class:inline data-testid="computer-trace" aria-hidden="true">
    <svg viewBox="-1 -1 {W + 2} {H + 2}" preserveAspectRatio="none">
      {#each trace.bands as b, i (i)}
        <rect x={b.x0} y="0" width={Math.max(0.5, b.x1 - b.x0)} height={BAND_H} fill={b.color} />
      {/each}
      <line class="axis" x1="0" x2={W} y1={ROLL_Y + ROLL_H / 2} y2={ROLL_Y + ROLL_H / 2} />
      {#each trace.reversals as rx, i (i)}
        <line class="rev" x1={rx} x2={rx} y1={ROLL_Y} y2={ROLL_Y + ROLL_H} />
      {/each}
      {#each trace.rollPaths as p, i (i)}
        <path class="roll" d={p} />
      {/each}
      {#if trace.gMax > 4}
        <line class="guide" x1="0" x2={W} y1={trace.gY(4)} y2={trace.gY(4)} />
      {/if}
      <path class="g" d={trace.gPath} />
      <line class="cursor" x1={cursorX} x2={cursorX} y1="0" y2={H} />
    </svg>
    <div class="labels">
      <span style="top:{ROLL_Y - 11}px">{m.hud_guided_bank()}</span>
      <span style="top:{G_Y - 11}px">G</span>
    </div>
  </div>
{/if}

<style>
  .trace {
    position: absolute;
    left: 22px;
    top: 50%;
    transform: translateY(-50%);
    width: 200px;
    height: 86px;
    opacity: 0.72;
    pointer-events: none;
    transition: opacity 0.3s ease;
  }
  .trace.inline {
    position: relative;
    left: auto;
    top: auto;
    transform: none;
    width: 100%;
    opacity: 0.9;
  }
  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .axis {
    stroke: rgba(125, 153, 181, 0.35);
    stroke-width: 0.6;
    stroke-dasharray: 2 2;
  }
  .rev {
    stroke: rgba(255, 207, 138, 0.35);
    stroke-width: 0.8;
  }
  .roll {
    fill: none;
    stroke: #cfe0f5;
    stroke-width: 1.1;
  }
  .guide {
    stroke: rgba(255, 207, 138, 0.4);
    stroke-width: 0.6;
    stroke-dasharray: 3 2;
  }
  .g {
    fill: none;
    stroke: #ffcf8a;
    stroke-width: 1.1;
  }
  .cursor {
    stroke: #fff;
    stroke-width: 1;
  }
  .labels span {
    position: absolute;
    left: 0;
    font-size: 9px;
    letter-spacing: 1.5px;
    color: #7d99b5;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .labels {
    position: absolute;
    inset: 0;
  }
  /* Phones: a narrower strip at the top-left edge, without labels. */
  @media (hover: none), (pointer: coarse) {
    .trace {
      top: 64px;
      left: 8px;
      transform: none;
      width: 112px;
      height: 52px;
      opacity: 0.6;
    }
    .labels {
      display: none;
    }
  }
</style>
