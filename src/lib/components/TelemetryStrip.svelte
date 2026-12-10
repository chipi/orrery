<!--
  TelemetryStrip — one strip chart of the /fly telemetry column (launch and descent alike): the
  label with its live value in white, the whole act as a ghost, the part flown drawn bright with
  a dot at now. Series come from stripSeries, in the strip's own 214×30 box.
-->
<script module lang="ts">
  export const STRIP_W = 214;
  export const STRIP_H = 30;
  export type StripPt = [number, number];

  /** A state series over the act, scaled into the strip: x by time, y by value / maxV. */
  export function stripSeries<S extends { t: number }>(
    states: readonly S[],
    duration: number,
    acc: (s: S) => number,
    maxV: number,
  ): StripPt[] {
    const t0 = states[0]?.t ?? 0;
    const span = Math.max(1e-6, duration - t0);
    const top = Math.max(1e-9, maxV);
    return states.map((s) => [
      ((s.t - t0) / span) * STRIP_W,
      STRIP_H - Math.min(1, Math.max(0, acc(s)) / top) * STRIP_H,
    ]);
  }
</script>

<script lang="ts">
  type Props = {
    label: string;
    value: string;
    color: string;
    pts: StripPt[];
    /** Index of the sample at now. */
    idx: number;
  };
  let { label, value, color, pts, idx }: Props = $props();

  const poly = (p: StripPt[]): string =>
    p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
  const n = $derived(Math.max(0, Math.min(pts.length - 1, idx)));
  const flown = $derived(pts.slice(0, n + 1));
  const area = $derived(
    flown.length
      ? `M ${flown[0][0].toFixed(1)},${STRIP_H} L ${poly(flown)} L ${flown[flown.length - 1][0].toFixed(1)},${STRIP_H} Z`
      : '',
  );
</script>

<div class="strip">
  <div class="head"><span class="lbl">{label}</span><b class="val">{value}</b></div>
  {#if pts.length}
    <svg class="chart" viewBox="0 0 {STRIP_W} {STRIP_H}" preserveAspectRatio="none">
      <line class="grid" x1="0" y1={STRIP_H * 0.5} x2={STRIP_W} y2={STRIP_H * 0.5} />
      <polyline class="ghost" points={poly(pts)} />
      <path class="carea" d={area} style="fill:{color}" />
      <polyline class="cline" points={poly(flown)} style="stroke:{color}" />
      <circle cx={pts[n][0]} cy={pts[n][1]} r="1.8" style="fill:{color}" />
    </svg>
  {/if}
</div>

<style>
  .strip {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .lbl {
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: #a6bad0;
  }
  .val {
    font-weight: 400;
    font-size: 12px;
    color: #fff;
    font-variant-numeric: tabular-nums;
  }
  .chart {
    width: 100%;
    height: 30px;
    display: block;
    background: rgba(255, 255, 255, 0.03);
    border-left: 1px solid rgba(255, 255, 255, 0.12);
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  }
  .chart .grid {
    stroke: rgba(255, 255, 255, 0.08);
    stroke-width: 0.5;
    stroke-dasharray: 2 2;
  }
  .chart .ghost {
    fill: none;
    stroke: rgba(180, 210, 240, 0.22);
    stroke-width: 0.8;
  }
  .chart .carea {
    opacity: 0.16;
    stroke: none;
  }
  .chart .cline {
    fill: none;
    stroke-width: 1.4;
    filter: drop-shadow(0 0 2px currentColor);
  }
</style>
