<!--
  FlightComputerTag — "Flying: <computer>" as one line of HUD text, for the phone's bottom strip.

  Desktop shows the full HUD panel (FlightComputerPanel); a phone has room for the name only. Shows
  "<old> → <new>" for two seconds at a handover, in gold. Nothing to open. Draws nothing when no
  computer flies (on the pad, past SECO, an unguided entry, under the parachute).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import * as m from '$lib/paraglide/messages.js';
  import type { FlightComputer, FlightComputerId } from '$lib/fly/flight-computers';
  import { FLIGHT_COMPUTER_NAME as NAME } from '$lib/fly/flight-computer-text';

  type Props = { computer: FlightComputer | null };
  let { computer }: Props = $props();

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

  const name = $derived(computer ? NAME[computer.id]() : '');
  const label = $derived(
    from !== null && computer
      ? m.fly_computer_handover({ from: NAME[from](), to: name })
      : m.fly_computer_flying({ name }),
  );
</script>

{#if computer}
  <span
    class="fc-tag"
    class:handover={from !== null}
    data-testid="flight-computer-tag"
    data-computer={computer.id}
  >
    <span class="fc-label">{label}</span>
  </span>
{/if}

<style>
  .fc-tag {
    display: inline-flex;
    align-items: center;
  }
  .fc-label {
    white-space: nowrap;
    font-size: 11px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: #b8c6d8;
    transition: color 200ms;
  }
  .fc-tag.handover .fc-label {
    color: #ffc850;
  }
  @media (prefers-reduced-motion: reduce) {
    .fc-label {
      transition: none;
    }
  }
</style>
