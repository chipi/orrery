<!--
  CapcomWall — the /fly CAPCOM wall (plan 0.9.14 §7): an LED clock (MET, UTC, the next event's
  number and countdown), the flight map with numbered events, LAST / NEXT on a desktop, and the
  whole flight plan. Its text runs on one clock at 4 Hz; the map redraws on that clock, on a
  resize and on a mission change. Loaded lazily by the /fly page.
-->
<script lang="ts">
  import * as m from '$lib/paraglide/messages';
  import { localizeHref } from '$lib/paraglide/runtime';
  import { base } from '$app/paths';
  import { onMount } from 'svelte';
  import type { MissionEvent } from '$types/mission';
  import { createPlan2dState } from '$lib/fly/fly-2d-draw';
  import { drawWallMap, type WallMapInput } from '$lib/fly/capcom-wall-map';
  import {
    eventUtcMs,
    formatClock,
    formatTMinus,
    formatTPlus,
    formatUtc,
    metStyle,
    wallState,
  } from '$lib/fly/capcom';

  let {
    missionId,
    events,
    getMet,
    filmDays,
    reachDays,
    launchUtcMs,
    trajectoryLabel,
    labGoal,
    labTitle,
    getMapInput,
  }: {
    missionId: string;
    /** The merged, MET-sorted list (`mergeFlightEvents`): its index is each event's number. */
    events: readonly MissionEvent[];
    /** The page's MET (days), read 4 times a second. */
    getMet: () => number;
    /** The MET the film spans: it sets the clock's format. */
    filmDays: number;
    /** The last MET the film reaches; an event after it is listed as after the film. */
    reachDays: number;
    launchUtcMs: number | null;
    trajectoryLabel: string;
    labGoal: string | null;
    labTitle: string | null;
    getMapInput: () => WallMapInput;
  } = $props();

  let met = $state(0);
  onMount(() => {
    met = getMet();
    const id = setInterval(() => (met = getMet()), 250);
    return () => clearInterval(id);
  });

  const style = $derived(metStyle(filmDays));
  const wall = $derived(wallState(events, met, reachDays));
  const utcNow = $derived(launchUtcMs == null ? '—' : formatUtc(launchUtcMs + met * 86_400_000));

  /** Each row's UTC: the date when the day changes from the row above, else the time alone. */
  const rowUtc = $derived.by(() => {
    let prevDay = '';
    return wall.rows.map((r) => {
      const ms = eventUtcMs(launchUtcMs, r.event.met);
      if (ms == null) return '—';
      const s = formatUtc(ms);
      const day = s.slice(5, 10);
      const out = day === prevDay ? s.slice(11) : `${day} ${s.slice(11)}`;
      prevDay = day;
      return out;
    });
  });

  // The status line changes only when NEXT does: a countdown read aloud every minute is noise.
  const statusText = $derived(
    wall.next
      ? m.fly_capcom_status({ n: String(wall.next.n), label: wall.next.event.label })
      : m.fly_capcom_all_flown(),
  );
  const mapLabel = $derived(
    wall.next
      ? m.fly_capcom_map_label({
          trajectory: trajectoryLabel,
          n: String(wall.next.n),
          label: wall.next.event.label,
        })
      : m.fly_capcom_map_label_done({ trajectory: trajectoryLabel }),
  );

  let canvas = $state<HTMLCanvasElement | null>(null);
  let planEl = $state<HTMLOListElement | null>(null);
  let size = $state({ w: 0, h: 0 });
  let marks = $state('');
  let planState = createPlan2dState();
  let drawnFor = '';

  $effect(() => {
    const c = canvas;
    if (!c) return;
    const ro = new ResizeObserver(() => {
      size = { w: c.clientWidth, h: c.clientHeight };
    });
    ro.observe(c);
    return () => ro.disconnect();
  });

  $effect(() => {
    const c = canvas;
    const { w, h } = size;
    const rows = wall.rows;
    void met;
    if (!c || w === 0 || h === 0) return;
    if (drawnFor !== missionId) {
      planState = createPlan2dState();
      drawnFor = missionId;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    marks = drawWallMap(ctx, w, h, getMapInput(), rows, planState);
  });

  // A plan that scrolls on its own (desktop, landscape phone) keeps the next event in view: each
  // time NEXT changes, not on every tick, so a reader's own scroll holds in between. A phone's
  // sheet scrolls as a whole and opens on the LED and the map; it is left where the reader put it.
  let scrolledTo = '';
  $effect(() => {
    const list = planEl;
    const n = wall.next?.n ?? wall.last?.n;
    const key = `${missionId}#${n}`;
    if (!list || n == null || scrolledTo === key) return;
    scrolledTo = key;
    const row = list.querySelector<HTMLElement>(`[data-n="${n}"]`);
    let scroller: HTMLElement | null = list;
    while (
      scroller &&
      !(
        scroller.scrollHeight > scroller.clientHeight + 2 &&
        /auto|scroll/.test(getComputedStyle(scroller).overflowY)
      )
    )
      scroller = scroller.parentElement;
    if (row && scroller && list.contains(scroller)) {
      const top = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scroller.scrollTop += top - scroller.clientHeight / 3;
    }
  });
</script>

<div class="wall" data-testid="capcom-wall" data-next={wall.next?.n ?? ''}>
  <div class="led" data-testid="capcom-led">
    <span class="k">{m.fly_hud_met()}</span>
    <span class="k">{m.fly_capcom_utc()}</span>
    <bdi class="v" data-testid="capcom-met">{formatClock(met, style)}</bdi>
    <bdi class="v" data-testid="capcom-utc">{utcNow}</bdi>
    <span class="k">{m.fly_hud_next_event()}</span>
    <span class="k" aria-hidden="true"></span>
    <bdi class="v" data-testid="capcom-next-n">{wall.next ? wall.next.n : '—'}</bdi>
    <bdi class="v" data-testid="capcom-next-t">
      {wall.next ? formatTMinus(wall.next.event.met - met, style) : m.fly_capcom_all_flown()}
    </bdi>
  </div>
  <p class="sr" role="status">{statusText}</p>

  <figure class="map">
    <figcaption>{trajectoryLabel}</figcaption>
    <div role="img" aria-label={mapLabel}>
      <canvas bind:this={canvas} aria-hidden="true" data-testid="capcom-map" data-marks={marks}
      ></canvas>
    </div>
    <ul class="legend" aria-hidden="true">
      <li><span class="sw flown"></span>{m.fly_capcom_legend_flown()}</li>
      <li><span class="sw planned"></span>{m.fly_capcom_legend_planned()}</li>
      <li><span class="sw craft"></span>{m.fly_capcom_legend_craft()}</li>
      <li><span class="sw next"></span>{m.fly_capcom_legend_next()}</li>
    </ul>
    <p class="foot">
      <span>{m.lab_fig_not_to_scale()}</span>
      {#if labGoal && labTitle}
        <a href={`${base}${localizeHref(`/lab?goal=${labGoal}`)}`}
          >{m.fly_capcom_lab_link({ title: labTitle })}</a
        >
      {/if}
    </p>
  </figure>

  <div class="sides">
    <div class="side">
      <span class="k">{m.fly_capcom_last()}{wall.last ? ` · ${wall.last.n}` : ''}</span>
      {#if wall.last}
        <bdi class="t">{formatTPlus(wall.last.event.met, style)}</bdi>
        <span class="l">{wall.last.event.label}</span>
      {:else}
        <span class="l">—</span>
      {/if}
    </div>
    <div class="side next">
      <span class="k">{m.fly_hud_next_event()}{wall.next ? ` · ${wall.next.n}` : ''}</span>
      {#if wall.next}
        <bdi class="t">{formatTPlus(wall.next.event.met, style)}</bdi>
        <span class="l">{wall.next.event.label}</span>
      {:else}
        <span class="l">{m.fly_capcom_all_flown()}</span>
      {/if}
    </div>
  </div>

  <section class="plan">
    <h3>{m.hud_flight_plan()}</h3>
    <ol bind:this={planEl} data-testid="capcom-plan">
      {#each wall.rows as r, i (r.n)}
        <li
          data-n={r.n}
          data-state={r.state}
          class:warn={r.event.type === 'warning'}
          aria-current={r.state === 'next' ? 'step' : undefined}
        >
          <span class="n">{r.n}</span>
          <bdi class="t">{formatTPlus(r.event.met, style)}</bdi>
          <bdi class="u">{rowUtc[i]}</bdi>
          <span class="l"
            >{r.event.label}{#if r.state === 'after'}
              <span class="badge">{m.fly_capcom_after_film()}</span>{/if}</span
          >
        </li>
      {/each}
    </ol>
  </section>
</div>

<style>
  .wall {
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    color: rgba(255, 255, 255, 0.85);
  }
  .led {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    column-gap: 16px;
    row-gap: 2px;
    padding: 10px 12px;
    background: #000;
    border: 1px solid rgba(255, 200, 80, 0.35);
    border-radius: 3px;
  }
  .led .k {
    font-size: 11px;
    letter-spacing: 0.14em;
    color: rgba(255, 200, 80, 0.72);
  }
  .led .v {
    font-size: 13px;
    color: #ffc850;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    margin-bottom: 6px;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    margin: 0;
  }
  .map {
    margin: 0;
    border: 1px solid var(--color-accent-edge);
    border-radius: 3px;
    padding: 8px 10px;
  }
  figcaption {
    font-size: 11px;
    letter-spacing: 0.1em;
    color: var(--color-state);
    margin-bottom: 4px;
  }
  canvas {
    display: block;
    width: 100%;
    height: 150px;
    /* The map is a drawing: it never mirrors for a right-to-left page. */
    direction: ltr;
  }
  .legend {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    padding: 0;
    margin: 6px 0 0;
    font-size: 11px;
    color: rgba(220, 232, 248, 0.75);
  }
  .sw {
    display: inline-block;
    width: 12px;
    height: 8px;
    margin-inline-end: 6px;
    vertical-align: middle;
  }
  .sw.flown {
    border-top: 2px solid #7fbfff;
  }
  .sw.planned {
    border-top: 2px dashed rgba(127, 191, 255, 0.55);
  }
  .sw.craft {
    width: 8px;
    border-radius: 50%;
    background: #ff3a4c;
  }
  .sw.next {
    width: 8px;
    border-radius: 50%;
    border: 1.5px solid #ffc850;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px 12px;
    margin: 6px 0 0;
    font-size: 11px;
    color: rgba(220, 232, 248, 0.6);
  }
  .foot a {
    color: var(--color-state);
  }
  .sides {
    display: none;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px;
    border: 1px solid var(--color-accent-edge);
    border-radius: 3px;
    font-size: 12px;
    min-width: 0;
  }
  .side.next {
    border-color: rgba(255, 200, 80, 0.55);
  }
  .side .k {
    font-size: 11px;
    letter-spacing: 0.12em;
    color: var(--color-state);
  }
  .side.next .k,
  .side.next .t {
    color: #ffc850;
  }
  .plan h3 {
    font-size: 11px;
    letter-spacing: 2px;
    color: var(--color-state);
    margin: 0 0 6px;
  }
  .plan ol {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .plan li {
    display: grid;
    grid-template-columns: 24px auto 1fr;
    column-gap: 10px;
    padding: 5px 8px;
    border-inline-start: 2px solid transparent;
    font-size: 12px;
  }
  .plan li .u {
    font-size: 11px;
    text-align: end;
    white-space: nowrap;
  }
  .plan li .l {
    grid-column: 2 / -1;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .plan li[data-state='past'],
  .plan li[data-state='after'] {
    color: rgba(255, 255, 255, 0.58);
  }
  .plan li[data-state='future'] {
    color: rgba(255, 255, 255, 0.85);
  }
  .plan li[data-state='next'] {
    color: #ffc850;
    border-inline-start-color: #ffc850;
    background: rgba(255, 200, 80, 0.08);
  }
  .plan li.warn {
    border-inline-start-color: #ff8a80;
  }
  .badge {
    margin-inline-start: 6px;
    padding: 0 4px;
    font-size: 11px;
    border: 1px solid rgba(220, 228, 240, 0.4);
    border-radius: 2px;
    white-space: nowrap;
  }

  /* Phone: the sheet is one scroller; the LED stays at its top. */
  .led {
    position: sticky;
    top: -14px;
    z-index: 1;
    box-shadow: 0 8px 12px rgba(8, 10, 22, 0.95);
  }

  /* Desktop: LED, map and LAST / NEXT stay; only the plan scrolls. */
  @media (hover: hover) and (pointer: fine) {
    .wall {
      height: 100%;
      min-height: 0;
    }
    .led {
      position: static;
      box-shadow: none;
    }
    .sides {
      display: grid;
    }
    .plan {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }
    .plan ol {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
    }
  }

  /* Landscape phone: the LED (still sticky) and the plan side by side; no map: stacked, about two
     plan rows fit under the LED. */
  :global(html[data-touch][data-orientation='landscape']) .wall {
    display: grid;
    grid-template-columns: minmax(220px, 0.8fr) 1.2fr;
    align-items: start;
    column-gap: 14px;
    height: 100%;
    min-height: 0;
  }
  :global(html[data-touch][data-orientation='landscape']) .map,
  :global(html[data-touch][data-orientation='landscape']) .sides {
    display: none;
  }
  :global(html[data-touch][data-orientation='landscape']) .plan {
    grid-column: 2;
    grid-row: 1 / span 3;
  }
  /* The sheet's 44vh less its padding and the heading. */
  :global(html[data-touch][data-orientation='landscape']) .plan ol {
    max-height: calc(44vh - 60px);
    overflow-y: auto;
  }
</style>
