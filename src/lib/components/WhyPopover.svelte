<!--
  WhyPopover — click-to-open inline explanation of a value or term.
  Concept #4 in the science integrations roadmap.

  Distinct from ScienceChip:
    - ScienceChip is a small `?` next to a *concept name* and navigates
      to /science (per ADR-036, no popover modal).
    - WhyPopover wraps a *concrete value* (e.g. "3.6 km/s") with an
      inline popover that explains why this number matters here, with
      an optional "Read full →" link to /science. The user can learn
      without leaving the screen.

  Behaviour:
    - Trigger is a tiny `Why?` chip that sits next to the wrapped value.
    - Click opens an inline popover (positioned below or above the
      trigger depending on viewport space). On mobile (<= 600px) the
      popover renders as a fixed bottom sheet for one-handed reach.
    - Close on: outside click, ESC, close button, or focus leaving the
      popover.

  Props:
    - title (required): popover header
    - body (required): explanation text (1-3 sentences)
    - tab + section (optional): if provided, renders a "Read full" link
    - lab (optional): { href, label } renders a second link, into the Lab.
      into /science for users who want the full chapter.
-->
<script lang="ts">
  import Chip from '$lib/components/Chip.svelte';
  import InfoChipIcon from '$lib/components/icons/InfoChipIcon.svelte';
  import { onDestroy, onMount } from 'svelte';
  import { localHref } from '$lib/locale';
  import * as m from '$lib/paraglide/messages.js';
  import type { ScienceTabId } from '$types/science';

  type Props = {
    title: string;
    body: string;
    tab?: ScienceTabId;
    section?: string;
    /** Override the trigger label. Defaults to "Why?". */
    triggerLabel?: string;
    /** The small heading over the title. Defaults to "Why this number"; pass '' to draw none. */
    eyebrow?: string;
    /** A second link, into the Lab (the /fly flight-computer tag). */
    lab?: { href: string; label: string };
    /** Open in the bottom-right corner instead of under the trigger (a HUD over a scene: the
     *  popover must not cover the view). Phones keep the bottom sheet. */
    corner?: boolean;
    /** Draw the trigger as the ⓘ icon the HUD's science chips use, beside a label drawn as HUD
     *  text by the caller, instead of the gold `Why?` chip. */
    icon?: boolean;
  };
  let {
    title,
    body,
    tab,
    section,
    triggerLabel,
    eyebrow,
    lab,
    corner = false,
    icon = false,
  }: Props = $props();

  let open = $state(false);
  let trigger: HTMLButtonElement | null = $state(null);
  let popover: HTMLDivElement | null = $state(null);

  // A corner popover lives on <body>: a transformed HUD ancestor would otherwise make
  // `position: fixed` relative to itself instead of the viewport.
  function toBody(node: HTMLElement, on: boolean) {
    if (on) document.body.appendChild(node);
    return {
      destroy() {
        if (on) node.remove();
      },
    };
  }

  function toggle() {
    open = !open;
  }
  function close() {
    open = false;
  }

  function onDocPointerDown(ev: PointerEvent) {
    if (!open) return;
    const t = ev.target as Node | null;
    if (!t) return;
    if (trigger?.contains(t) || popover?.contains(t)) return;
    close();
  }
  function onDocKey(ev: KeyboardEvent) {
    if (open && ev.key === 'Escape') {
      close();
      trigger?.focus();
    }
  }

  onMount(() => {
    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onDocKey);
  });
  onDestroy(() => {
    document.removeEventListener('pointerdown', onDocPointerDown);
    document.removeEventListener('keydown', onDocKey);
  });
</script>

<span class="wrap">
  <button
    type="button"
    class="trigger ui-hit"
    class:open
    class:icon
    bind:this={trigger}
    aria-expanded={open}
    aria-haspopup="dialog"
    aria-label={m.why_popover_aria_open({ title })}
    onclick={toggle}
  >
    {#if icon}<span class="dot"><InfoChipIcon size={14} /></span>{:else}{triggerLabel ??
        m.why_popover_trigger()}{/if}
  </button>
  {#if open}
    <div
      class="popover"
      class:corner
      role="dialog"
      aria-label={title}
      bind:this={popover}
      use:toBody={corner}
      data-testid="why-popover"
    >
      <div class="header">
        {#if eyebrow !== ''}<span class="eyebrow">{eyebrow ?? m.why_popover_eyebrow()}</span>{/if}
        <Chip
          kind="action"
          class="close ui-chip--close"
          aria-label={m.why_popover_aria_close()}
          onclick={close}>×</Chip
        >
      </div>
      <p class="title">{title}</p>
      <p class="body">{body}</p>
      {#if tab && section}
        <a class="more" href={localHref(`/science/${tab}/${section}`)} onclick={close}>
          {m.why_popover_read_full()}
        </a>
      {/if}
      {#if lab}
        <a class="more" href={localHref(lab.href)} onclick={close} data-testid="why-popover-lab"
          >{lab.label}</a
        >
      {/if}
    </div>
  {/if}
</span>

<style>
  .wrap {
    position: relative;
    display: inline-flex;
    align-items: baseline;
  }

  /* Tiny chip-style trigger; matches the size of ScienceChip so the two
     visually rhyme without overlapping in role. ScienceChip is accent blue+arrow,
     WhyPopover is gold+text. */
  .trigger {
    display: inline-flex;
    align-items: center;
    height: 14px;
    margin-left: 4px;
    padding: 0 5px;
    background: transparent;
    border: 1px solid rgba(255, 200, 80, 0.45);
    border-radius: 7px;
    color: rgba(255, 200, 80, 0.85);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1px;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      border-color 120ms,
      color 120ms,
      background 120ms;
  }
  .trigger:hover,
  .trigger:focus-visible,
  .trigger.open {
    border-color: rgba(255, 200, 80, 0.85);
    color: #ffc850;
    background: rgba(255, 200, 80, 0.08);
    outline: none;
  }
  /* the ⓘ trigger: ScienceChip's look (24 px hit, 14 px icon in the state colour), no chip frame */
  .trigger.icon {
    justify-content: center;
    width: 24px;
    height: 24px;
    margin: 0 2px;
    padding: 0;
    border: none;
    border-radius: 50%;
    color: var(--color-state);
    background: transparent;
  }
  .trigger.icon .dot {
    display: inline-flex;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    transition: background 120ms;
  }
  .trigger.icon:hover,
  .trigger.icon.open {
    background: transparent;
  }
  .trigger.icon:hover .dot,
  .trigger.icon:focus-visible .dot,
  .trigger.icon.open .dot {
    background: color-mix(in srgb, var(--color-accent) 18%, transparent);
  }
  .trigger.icon:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }

  .popover {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 60;
    width: 280px;
    padding: 10px 12px;
    background: rgba(8, 10, 22, 0.96);
    border: 1px solid rgba(255, 200, 80, 0.55);
    border-radius: 6px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }
  .header :global(.close) {
    margin-inline-start: auto;
  }
  .eyebrow {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: #ffc850;
  }

  .title {
    font-family: var(--font-display);
    font-size: 13px;
    letter-spacing: 1.5px;
    color: rgba(255, 255, 255, 0.95);
    margin: 0 0 5px;
  }
  .body {
    font-size: var(--size-body);
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.78);
    margin: 0 0 6px;
  }
  .more + .more {
    display: block;
    margin-top: 4px;
  }
  .more {
    display: inline-block;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: rgba(255, 200, 80, 0.85);
    text-decoration: none;
  }
  .more:hover,
  .more:focus-visible {
    color: #ffc850;
    outline: none;
  }

  .popover.corner {
    position: fixed;
    top: auto;
    left: auto;
    right: 16px;
    bottom: 96px;
    /* above the full-screen /fly scenes (z-index 200) it now sits beside on <body> */
    z-index: 210;
  }

  @media (max-width: 600px) {
    /* Bottom sheet on small screens — easier reach than an absolutely-
       positioned popover that may clip to the right edge. */
    .popover {
      position: fixed;
      top: auto;
      left: 8px;
      right: 8px;
      bottom: 80px;
      width: auto;
    }
    .popover.corner {
      left: 8px;
      right: 8px;
      bottom: 80px;
    }
  }
</style>
