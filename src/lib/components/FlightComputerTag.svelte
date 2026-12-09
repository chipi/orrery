<!--
  FlightComputerTag — "Flying: <computer>" on the /fly launch and descent HUDs.

  The kernel says which guidance law flew each trajectory sample (`guidanceMode`, systems/);
  `$lib/fly/flight-computers` maps it onto the computer a reader meets. The HUD text names it, shows
  "<old> → <new>" for two seconds at a handover, and its ⓘ opens a popover with one line of theory, the
  /science article and the Lab goal that flies the same computer. Draws nothing when no computer
  flies (on the pad, past SECO, an unguided entry, under the parachute).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import WhyPopover from '$lib/components/WhyPopover.svelte';
  import * as m from '$lib/paraglide/messages.js';
  import type { FlightComputer, FlightComputerId } from '$lib/fly/flight-computers';

  type Props = { computer: FlightComputer | null };
  let { computer }: Props = $props();

  const NAME: Record<FlightComputerId, () => string> = {
    'pitch-table': m.fly_computer_name_pitch_table,
    'closed-loop': m.fly_computer_name_closed_loop,
    peg: m.fly_computer_name_peg,
    'entry-lift-up': m.fly_computer_name_entry_lift_up,
    'entry-range': m.fly_computer_name_entry_range,
    'cmc-constant-drag': m.fly_computer_name_cmc_constant_drag,
    'cmc-upcontrol': m.fly_computer_name_cmc_upcontrol,
    'cmc-kepler': m.fly_computer_name_cmc_kepler,
    'cmc-final': m.fly_computer_name_cmc_final,
    'landing-throttle': m.fly_computer_name_landing_throttle,
    ballistic: m.fly_computer_name_ballistic,
  };
  const LINE: Record<FlightComputerId, () => string> = {
    'pitch-table': m.fly_computer_line_pitch_table,
    'closed-loop': m.fly_computer_line_closed_loop,
    peg: m.fly_computer_line_peg,
    'entry-lift-up': m.fly_computer_line_entry_lift_up,
    'entry-range': m.fly_computer_line_entry_range,
    'cmc-constant-drag': m.fly_computer_line_cmc_constant_drag,
    'cmc-upcontrol': m.fly_computer_line_cmc_upcontrol,
    'cmc-kepler': m.fly_computer_line_cmc_kepler,
    'cmc-final': m.fly_computer_line_cmc_final,
    'landing-throttle': m.fly_computer_line_landing_throttle,
    ballistic: m.fly_computer_line_ballistic,
  };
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
    <WhyPopover
      title={name}
      body={LINE[computer.id]()}
      tab={computer.science.tab}
      section={computer.science.section}
      eyebrow={m.fly_computer_eyebrow()}
      icon
      corner
      lab={{ href: `/lab?goal=${computer.labGoal}`, label: m.fly_computer_try_lab() }}
    />
  </span>
{/if}

<style>
  /* HUD text like the phase word beside it, plus the ⓘ the science chips use; a handover lights
     it gold for two seconds */
  .fc-tag {
    display: inline-flex;
    align-items: center;
    pointer-events: auto;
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
