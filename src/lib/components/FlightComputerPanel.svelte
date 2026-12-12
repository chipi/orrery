<!--
  FlightComputerPanel — the "flight computer" block of the /fly HUD, under the flight plan in the right-hand column (desktop).

  Part of the HUD like the dossier and the readouts: it is there whenever a computer flies and
  gone when none does, with nothing to open. It names the computer, gives its one line of theory,
  flashes the new name gold for two seconds at a handover, and links its /science article through
  the ⓘ beside the name, as the dossier does. An optional child (the entry computer's trace) sits under the line.
  Phones keep the compact tag (FlightComputerTag) in the bottom strip instead.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { untrack } from 'svelte';
  import * as m from '$lib/paraglide/messages.js';
  import ScienceChip from '$lib/components/ScienceChip.svelte';
  import type { FlightComputer, FlightComputerId } from '$lib/fly/flight-computers';
  import { FLIGHT_COMPUTER_LINE, FLIGHT_COMPUTER_NAME } from '$lib/fly/flight-computer-text';

  type Props = { computer: FlightComputer | null; children?: Snippet };
  let { computer, children }: Props = $props();

  const HANDOVER_MS = 2000;
  let shown = $state<FlightComputerId | null>(null);
  let from = $state<FlightComputerId | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    const id = computer?.id ?? null;
    const was = untrack(() => shown);
    if (id === was) return;
    clearTimeout(timer);
    from = was !== null && id !== null ? was : null;
    shown = id;
    if (from !== null) timer = setTimeout(() => (from = null), HANDOVER_MS);
  });
  $effect(() => () => clearTimeout(timer));
</script>

{#if computer}
  <section
    class="fc-panel"
    class:handover={from !== null}
    data-testid="flight-computer-panel"
    data-computer={computer.id}
  >
    <div class="eyebrow">{m.fly_computer_eyebrow()}</div>
    <div class="name">
      {FLIGHT_COMPUTER_NAME[computer.id]()}<ScienceChip
        tab={computer.science.tab}
        section={computer.science.section}
        label={FLIGHT_COMPUTER_NAME[computer.id]()}
      />
    </div>
    <p class="line">{FLIGHT_COMPUTER_LINE[computer.id]()}</p>
    {#if children}{@render children()}{/if}
  </section>
{/if}

<style>
  .fc-panel {
    margin-top: 12px;
    display: grid;
    gap: 5px;
    pointer-events: auto;
    text-align: left;
    transition: opacity 0.3s ease;
  }
  .eyebrow {
    font-size: 11px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: #a9bdd3;
  }
  .name {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 18px;
    letter-spacing: 1.5px;
    line-height: 1.1;
    color: #fff;
    transition: color 200ms;
  }
  .handover .name {
    color: #ffc850;
  }
  .line {
    margin: 0;
    font-size: 12px;
    line-height: 1.45;
    color: #d3deeb;
  }
  @media (prefers-reduced-motion: reduce) {
    .name {
      transition: none;
    }
  }
</style>
