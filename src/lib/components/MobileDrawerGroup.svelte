<!--
  MobileDrawerGroup — three-tab bottom accordion for mobile (/explore redesign).

  Single open tab at a time: tapping a closed tab opens it (closing any other);
  tapping the open tab closes it (all-closed = just the tab row visible).

  Content panel renders ABOVE the tab row, full-width (left:8px right:8px).
  Tab row stays visible so the user can switch without reopening. Same visual
  language as MobileControlsDrawer (bg, blur, border, radius, 46vh cap, scroll).

  Desktop (≥768px) renders nothing — routes keep their inline controls.

  Behaviours: Esc-to-close, tap-dim-to-close, swipe-down-to-close (parity with
  MobileControlsDrawer). Position above the route's primary bar via --mcd-bottom.
-->
<script lang="ts">
  import Chip from '$lib/components/Chip.svelte';
  import type { Snippet } from 'svelte';
  import * as m from '$lib/paraglide/messages';
  import { viewport } from '$lib/viewport.svelte';

  // content receives a `close` callback so a selection inside a drawer
  // (pick a mission / orbit zone / toggle) can auto-collapse the drawer,
  // revealing the scene change it triggered (2026-07 user direction).
  type Tab = {
    id: string;
    label: string;
    /** Distinct per-content glyph (falls back to the generic tile). */
    icon?: string;
    content?: Snippet<[close: () => void]>;
    /** If set: onclick fires action() without opening a panel (direct toggle). */
    action?: () => void;
    /** Drives active styling + aria-pressed for action tabs. */
    active?: boolean;
    /** Portrait: the panel is as wide as its rows (at least 60 %), not the full width. */
    compact?: boolean;
  };

  type Props = {
    tabs: Tab[];
    /** Fires when the open tab changes (id, or null when all closed).
        /explore uses it to enable the iconic-missions layer on open. */
    onOpen?: (id: string | null) => void;
    /** Landscape-only: right-align the tab row to content-width pills so it
        shares ONE bottom row with a route's left-anchored strip (scale bar /
        scrubber). Opt-in — routes without a bottom strip (surface, iss,
        tiangong) keep the full-width single row. */
    bottomInline?: boolean;
    /** No × on the panel (operator 2026-11-23, the Worlds): the open tab closes it, as do Esc,
        a tap on the dimmed scene and a swipe down. The panel's content starts at its top edge. */
    tabCloses?: boolean;
  };

  let { tabs, onOpen, bottomInline = false, tabCloses = false }: Props = $props();

  let openId = $state<string | null>(null);

  // Notify the host whenever the open tab changes (used to sync a scene layer).
  $effect(() => {
    onOpen?.(openId);
  });

  function toggleTab(id: string) {
    openId = openId === id ? null : id;
  }

  const openTab = $derived(tabs.find((t) => t.id === openId) ?? null);

  // ─── Panel placement (touch-landscape) ──────────────────────────────
  // In landscape the panel is a constrained-width floating card (not the
  // full-width portrait sheet), so centre it above the tab that opened it,
  // clamped to the viewport — a left tab reads left, centre centres, right
  // reads right. `--panel-left` is measured relative to the .mdg left edge.
  // Portrait leaves panelLeft null → the panel stays a full-width flex child.
  let mdgEl = $state<HTMLDivElement | null>(null);
  let tabRowEl = $state<HTMLDivElement | null>(null);
  let panelLeft = $state<number | null>(null);

  function positionPanel() {
    if (
      typeof window === 'undefined' ||
      !openId ||
      !viewport.isTouch ||
      !viewport.isLandscape ||
      !mdgEl ||
      !tabRowEl
    ) {
      panelLeft = null;
      return;
    }
    const btn = tabRowEl.querySelector(`[data-tab-id="${openId}"]`);
    if (!btn) {
      panelLeft = null;
      return;
    }
    const b = btn.getBoundingClientRect();
    const container = mdgEl.getBoundingClientRect();
    const panelW = Math.min(400, container.width);
    const centre = b.left + b.width / 2;
    const leftVp = Math.max(
      container.left,
      Math.min(centre - panelW / 2, container.right - panelW),
    );
    panelLeft = Math.round(leftVp - container.left);
  }

  // Re-measure when the open tab changes or the viewport flips (positionPanel
  // reads viewport.isLandscape / isTouch, so those are tracked here too).
  $effect(() => {
    void openId;
    void viewport.isLandscape;
    void viewport.isTouch;
    positionPanel();
  });

  // Re-measure on resize (width feeds the clamp + the container origin), and when the row's own
  // width changes because a detail drawer opened or closed beside it.
  $effect(() => {
    if (typeof window === 'undefined') return;
    const h = () => positionPanel();
    window.addEventListener('resize', h);
    const ro = mdgEl && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(h) : null;
    if (mdgEl) ro?.observe(mdgEl);
    return () => {
      window.removeEventListener('resize', h);
      ro?.disconnect();
    };
  });

  // Swipe-down on the panel body collapses it.
  let startY = $state(0);
  let deltaY = $state(0);
  function onTouchStart(e: TouchEvent) {
    startY = e.touches[0]?.clientY ?? 0;
    deltaY = 0;
  }
  function onTouchMove(e: TouchEvent) {
    deltaY = Math.max(0, (e.touches[0]?.clientY ?? 0) - startY);
  }
  function onTouchEnd() {
    if (deltaY > 60) openId = null;
    deltaY = 0;
  }

  // Esc closes the open panel (parity with MobileControlsDrawer + other overlays).
  $effect(() => {
    if (!openId) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') openId = null;
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
</script>

{#if openId !== null}
  <!-- Light dim — scene stays live and interactive behind it. -->
  <button
    type="button"
    class="mdg-dim"
    aria-label={m.drawer_close_panel_aria()}
    tabindex="-1"
    onclick={() => (openId = null)}
  ></button>
{/if}

<div
  class="mdg"
  class:bottom-inline={bottomInline}
  bind:this={mdgEl}
  style:transform={deltaY > 0 && openId ? `translateY(${deltaY}px)` : ''}
>
  {#if openTab && openTab.content}
    <!-- --panel-left (landscape only) centres this above the open tab; portrait
         leaves it unset and the panel stays a full-width flex child. -->
    <div
      class="mdg-panel"
      class:compact={openTab.compact}
      class:tab-closes={tabCloses}
      style:--panel-left={panelLeft != null ? `${panelLeft}px` : null}
    >
      {#if !tabCloses}
        <Chip
          kind="action"
          class="mdg-close ui-chip--close"
          aria-label={m.panel_close()}
          onclick={() => (openId = null)}
        >
          ×
        </Chip>
      {/if}
      <!-- swipe-down-to-close is a supplementary gesture; Esc + tap-dim are the
           accessible closes, so the body needs no interactive role. -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="mdg-body"
        ontouchstart={onTouchStart}
        ontouchmove={onTouchMove}
        ontouchend={onTouchEnd}
      >
        {@render openTab.content(() => (openId = null))}
      </div>
    </div>
  {/if}
  <!-- This is a disclosure/accordion (one panel opens ABOVE the row, all-closed
       is valid), NOT an ARIA tablist: content tabs are aria-expanded disclosure
       buttons, action tabs are aria-pressed toggles. A role="tablist" here
       tripped axe aria-required-children on routes that pass action tabs
       (/iss, /tiangong) because the action buttons aren't role="tab". -->
  <div class="mdg-tabs" bind:this={tabRowEl}>
    {#each tabs as tab (tab.id)}
      <button
        type="button"
        class="mdg-tab"
        data-tab-id={tab.id}
        class:active={tab.action ? (tab.active ?? false) : openId === tab.id}
        aria-expanded={tab.action ? undefined : openId === tab.id}
        aria-pressed={tab.action ? (tab.active ?? false) : undefined}
        onclick={() => (tab.action ? tab.action() : toggleTab(tab.id))}
      >
        <span class="mdg-icon" aria-hidden="true">{tab.icon ?? '◫'}</span>
        <span class="mdg-label">{tab.label.toUpperCase()}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  /* Desktop: render nothing. */
  .mdg,
  .mdg-dim {
    display: none;
  }

  @media (hover: none), (pointer: coarse) {
    .mdg {
      display: flex;
      flex-direction: column;
      /* Gap so an open panel — especially a tall, scroll-clipped one like
         the surface Scan tab — separates cleanly from the tab-row buttons
         instead of butting against them. */
      gap: 8px;
      position: fixed;
      left: 8px;
      right: 8px;
      bottom: var(--mcd-bottom, calc(52px + env(safe-area-inset-bottom, 0px)));
      z-index: 38;
    }
    /* Wraps the × + body so both move together when the panel is offset
       above its tab in landscape; the × anchors to this box (portrait: static
       full-width; landscape: absolute, positioned via --panel-left). */
    .mdg-panel {
      position: relative;
      width: 100%;
    }
    /* Discoverable close on the expanded panel (tap-away + Esc still work). */
    /* Plan D14: a 30 px box in the body's top strip (no row under it); the ::before keeps the
       44 px touch target. */
    :global(.mdg-close) {
      position: absolute;
      top: 4px;
      right: 4px;
      z-index: 2;
      min-block-size: 30px;
      min-inline-size: 30px;
      padding: 0;
    }
    :global(.mdg-close)::before {
      content: '';
      position: absolute;
      inset: -7px;
    }

    .mdg-body {
      background: rgba(8, 10, 22, 0.92);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      border: 1px solid var(--color-border);
      border-radius: 12px 12px 0 0;
      max-height: 46vh;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 36px 12px 12px;
      box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.35);
      color: var(--color-text);
    }
    .mdg-panel.compact {
      width: max-content;
      min-width: 60%;
      max-width: 100%;
    }
    .mdg-panel.tab-closes .mdg-body {
      padding: 8px 10px;
    }
    .mdg-body::-webkit-scrollbar {
      width: 4px;
    }
    .mdg-body::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.18);
      border-radius: 2px;
    }

    .mdg-tabs {
      display: flex;
      gap: 6px;
    }

    /* Each tab is a rounded pill matching the time-scrubber below it (same
       border / blur / accent-active), icon inline beside a short label. */
    .mdg-tab {
      flex: 1;
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-height: 40px;
      padding: 8px 6px;
      background: rgba(15, 18, 35, 0.62);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      border: 1px solid var(--color-accent-edge);
      border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      font-family: var(--font-mono, 'Space Mono', monospace);
      font-size: var(--size-label);
      letter-spacing: 0.6px;
      color: rgba(207, 224, 255, 0.75);
      cursor: pointer;
      white-space: nowrap;
    }
    /* The pill stays 40 px; a strip above and below it makes the tap target the 44 px minimum
       (the chip--sub manner), so the stack above it does not move. */
    .mdg-tab {
      position: relative;
    }
    .mdg-tab::before {
      content: '';
      position: absolute;
      inset: -2px 0;
    }
    .mdg-tab.active {
      color: var(--color-state);
      border-color: var(--color-accent-strong);
      background: rgba(20, 26, 50, 0.85);
    }
    .mdg-icon {
      font-size: 15px;
      line-height: 1;
      color: #cfe0ff;
    }
    .mdg-tab.active .mdg-icon {
      color: var(--color-state);
    }
    .mdg-tab:focus-visible {
      outline: 2px solid var(--color-accent, var(--color-focus));
      outline-offset: -2px;
      border-radius: 2px;
    }

    .mdg-dim {
      display: block;
      position: fixed;
      inset: 0;
      margin: 0;
      padding: 0;
      border: none;
      background: rgba(2, 2, 8, 0.28);
      cursor: pointer;
      z-index: 37;
    }
  }

  /* ── Landscape inline mode (opt-in via bottomInline) ────────────────
     A landscape phone is short; with the footer gone, the tab row shares the
     bottom line with the route's left-anchored strip (scale bar / scrubber)
     instead of stacking above it. The row drops to the strip's level and its
     pills right-align to content-width, leaving the left free for the strip.
     The row + empty area are click-transparent (pointer-events:none) so the
     strip stays tappable underneath; only the pills / open panel hit-test.
     The panel still opens full-width above the row. */
  :global(html[data-touch][data-orientation='landscape']) .mdg.bottom-inline {
    bottom: max(8px, env(safe-area-inset-bottom, 0px));
    pointer-events: none;
  }
  :global(html[data-touch][data-orientation='landscape']) .mdg.bottom-inline .mdg-tabs {
    justify-content: flex-end;
    pointer-events: none;
  }
  :global(html[data-touch][data-orientation='landscape']) .mdg.bottom-inline .mdg-tab {
    flex: 0 0 auto;
    min-height: 34px;
    padding: 6px 12px;
    pointer-events: auto;
  }
  :global(html[data-touch][data-orientation='landscape']) .mdg.bottom-inline .mdg-tab::before {
    inset: -5px 0;
  }
  :global(html[data-touch][data-orientation='landscape']) .mdg.bottom-inline .mdg-panel {
    pointer-events: auto;
  }
  /* A 667 px landscape phone (iPhone SE) fits the route's 385 px strip and the three tabs on one
     line only with tighter tabs. */
  @media (max-width: 719px) {
    :global(html[data-touch][data-orientation='landscape']) .mdg.bottom-inline .mdg-tabs {
      gap: 4px;
    }
    :global(html[data-touch][data-orientation='landscape']) .mdg.bottom-inline .mdg-tab {
      padding: 6px 7px;
    }
  }
  /* All landscape drawers (inline or not): the opened panel is a constrained
     floating card CENTRED ABOVE the tab that opened it, not a full-width sheet.
     --panel-left is measured + clamped in JS so a left tab reads left, centre
     centres, right reads right. `bottom: 100% + gap` floats it just above the
     (out-of-flow) tab row. Fallback left before the first measure = 8px. */
  :global(html[data-touch][data-orientation='landscape']) .mdg-panel {
    position: absolute;
    bottom: calc(100% + 8px);
    left: var(--panel-left, 8px);
    width: min(400px, 100%);
  }
  /* An open detail panel is a side drawer in landscape (Panel.svelte, z 30): the tab row and the
     card it opens end at the drawer's edge, so they never cross the drawer's actions and stay
     usable for the scene beside it (the Worlds). */
  :global(html[data-touch][data-orientation='landscape']:has(aside.panel:not(.covered))) .mdg {
    right: calc(var(--panel-width) + 12px);
  }
  /* An inline row shares the bottom line with the route's strip (/explore: the time dock is most of
     the width left beside the drawer, and the scale strip and level card fill the rest), so there
     is no room to narrow it. Its part left of the drawer would still take a tap and open a card
     under the drawer, so the route hides the row while a drawer is open (HudControls
     `drawerUnderPanel`, from the page's panel width; a `:has()` rule here was not re-evaluated in
     time under reduced motion); closing the panel brings it back. */
  :global(html[data-touch][data-orientation='landscape']:has(aside.panel:not(.covered)))
    .mdg.bottom-inline {
    right: 8px;
    z-index: 25;
  }
  :global(html[data-touch][data-orientation='landscape']) .mdg-body {
    max-height: min(46vh, 240px);
    /* A landscape phone's card is 130 to 180 px: the close box sits in the top-right corner beside
       the content (right padding), not on a strip of its own, so 2 to 3 rows show (UXD-026
       decision 13; the D14 strip cost one row). */
    padding: 8px 44px 6px 12px;
    /* The floating card sits over the level card and the scale chips: opaque enough that their
       text does not show through it. */
    background: rgba(8, 10, 22, 0.98);
  }
  :global(html[data-touch][data-orientation='landscape']) .mdg-panel.tab-closes .mdg-body {
    padding-right: 12px;
  }
</style>
