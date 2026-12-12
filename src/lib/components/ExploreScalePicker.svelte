<!--
  #258 / #45 — the /explore scale picker: a quick-jump between the eight nested
  scale shells (Solar System → Stellar Neighbourhood → Milky Way → Local Group →
  … → Cosmic Web) that the scene already crosses via wheel/pinch. Each rung drives
  the host's `contextDeepLinkFn`, which walks OUT or IN the shell ladder (see
  `scale-shell-controller` · `planShellJump`).

  #45 promoted this into the top scale-navigator: on EVERY viewport it renders as
  one chip (`<level glyph> <current shell> ▾`) that opens the ladder as a popover
  DOWNWARD and auto-closes on pick. It replaced the old always-on desktop rail
  (the breadcrumb was retired earlier) — the chip is the single "where am I + jump to
  any scale" control, flanked by the host's back/reset affordances. The parent
  positions it (this component is layout-neutral: `position: relative`).

  C8 (UXD-027): the levels come from `SCALE_SHELLS`; the chip and every rung lead with the
  level's glyph (`ScaleGlyphIcon`, the one the home grid and hub draw), and a rung adds the
  home-grid line under its name where there is a pointer to read it with.

  The caller hides this entirely during full-screen sub-views (body-scene /
  black-hole / deep-sky) — `contextDeepLinkFn` only knows the shells, not those
  takeovers, so the ladder is only meaningful in a shell context.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import * as m from '$lib/paraglide/messages';
  import Chip from './Chip.svelte';
  import ScaleGlyphIcon from './ScaleGlyphIcon.svelte';
  import type { ShellId } from '$lib/explore/scale-shell-controller';
  import { SCALE_SHELLS, SCALE_SHELL_LIST } from '$lib/explore/scale-shells';

  let {
    activeShell,
    onJump,
    disabled = false,
    compact = false,
    footer,
  }: {
    activeShell: ShellId;
    /** Jump to a shell; a no-op walk (same shell) is handled upstream. */
    onJump: (shell: ShellId) => void;
    /** True until the host has wired `contextDeepLinkFn` (scene not ready). */
    disabled?: boolean;
    /** The HUD chips share the row (the solar system): on a phone the chip is the glyph alone. */
    compact?: boolean;
    /** Under the rungs (the level's short summary); given the ladder's close. */
    footer?: Snippet<[() => void]>;
  } = $props();

  // Top-to-bottom the rail reads outermost → innermost, so "zoom out" is "up".
  const rungs = [...SCALE_SHELL_LIST].reverse();
  const uid = $props.id();

  // Mobile popover open state; ignored on desktop (the rail is always shown).
  let open = $state(false);

  function pick(shell: ShellId) {
    open = false;
    if (shell === activeShell) return;
    onJump(shell);
  }

  // Roving arrow-key nav between rungs; Escape closes the mobile popover.
  function onRungKeydown(e: KeyboardEvent, index: number) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = e.key === 'ArrowUp' ? index - 1 : index + 1;
      const target = rungButtons[(next + rungs.length) % rungs.length];
      target?.focus();
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      open = false;
      toggleButton?.focus();
    }
  }

  let rungButtons: HTMLElement[] = $state([]);
  let toggleButton = $state<HTMLElement | undefined>();

  // The ladder's position is clamped to [8, viewport - 8], not only its width: its natural edge
  // (the chip's left) can lie within a long label's width of
  // the screen edge in any language or direction. Offsets are relative to the picker, so the
  // clamp holds wherever the navigator sits.
  const EDGE_GAP = 8;
  let pickerEl = $state<HTMLElement | undefined>();
  let railEl = $state<HTMLElement | undefined>();
  let railLeft = $state<number | null>(null);
  function placeRail() {
    if (!pickerEl || !railEl) return;
    const p = pickerEl.getBoundingClientRect();
    const w = railEl.getBoundingClientRect().width;
    const vw = document.documentElement.clientWidth;
    const want = p.left;
    const left = Math.min(Math.max(want, EDGE_GAP), Math.max(EDGE_GAP, vw - EDGE_GAP - w));
    railLeft = left - p.left;
  }
  $effect(() => {
    // A closed ladder keeps no offset: the last one belongs to where the chip was then (flush
    // right at the solar system), and a reopen after a jump drew the ladder there, 103 px past
    // the left edge, before this placed it again (docker-e2e, explore-hud "at the Milky Way").
    if (!open) {
      railLeft = null;
      return;
    }
    // Every frame while open, not once on open plus resize: the HUD row reflows as a scene finishes
    // loading and carries the navigator (with the open ladder) past the edge, and a late web font
    // widens the rungs; neither fires a resize (docker-e2e 0.9.12, ar Milky Way: right edge 412 at
    // 393 px). Assigning the same offset is a no-op, so a still ladder costs one measure a frame.
    let raf = 0;
    const tick = () => {
      placeRail();
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  });
</script>

<div
  bind:this={pickerEl}
  class="scale-picker"
  class:open
  class:compact
  data-testid="explore-scale-picker"
>
  <!-- The trigger: the current level's glyph + name + a caret; opens the ladder. -->
  <Chip
    bind:ref={toggleButton}
    kind="action"
    active={open}
    data-testid="explore-scale-toggle"
    aria-haspopup="true"
    aria-expanded={open}
    aria-label={m.explore_scale_change()}
    title={SCALE_SHELLS[activeShell].name()}
    {disabled}
    onclick={() => (open = !open)}
  >
    {#snippet icon()}<ScaleGlyphIcon glyph={SCALE_SHELLS[activeShell].glyph} size={20} />{/snippet}
    <span class="toggle-label">{SCALE_SHELLS[activeShell].name()}</span>
    <span class="caret" aria-hidden="true">{open ? '▴' : '▾'}</span>
  </Chip>

  <nav
    bind:this={railEl}
    class="rail"
    style:left={railLeft === null ? undefined : `${railLeft}px`}
    style:right={railLeft === null ? undefined : 'auto'}
    aria-label={m.explore_scale_jump_aria()}
  >
    {#each rungs as s, i (s.id)}
      <Chip
        bind:ref={rungButtons[i]}
        kind="action"
        active={s.id === activeShell}
        class="rung"
        data-testid="explore-scale-rung-{s.id}"
        aria-current={s.id === activeShell ? 'true' : undefined}
        aria-describedby="{uid}-desc-{s.id}"
        {disabled}
        onclick={() => pick(s.id)}
        onkeydown={(e: KeyboardEvent) => onRungKeydown(e, i)}
      >
        {#snippet icon()}<ScaleGlyphIcon glyph={s.glyph} size={24} />{/snippet}
        <span class="rung-text">
          <span class="rung-label">{s.name()}</span>
          <span class="rung-desc" id="{uid}-desc-{s.id}">{s.desc()}</span>
        </span>
      </Chip>
    {/each}
    {#if footer}<div class="rail-foot">{@render footer(() => (open = false))}</div>{/if}
  </nav>
</div>

<style>
  /* #45 — one chip on every viewport; the parent (the top scale-navigator)
     positions it, so this stays layout-neutral. `position: relative` anchors the
     popover ladder, which drops DOWNWARD from the chip. */
  .scale-picker {
    position: relative;
    display: inline-flex;
    flex-direction: column;
    align-items: stretch;
    font-family: var(--font-mono, 'Space Mono', monospace);
  }
  .caret {
    opacity: 0.7;
  }
  /* A phone: one row in every language (operator 2026-12-07). A long level name takes two lines
     inside the 44 px chip (МЕСТНОЕ / СВЕРХСКОПЛЕНИЕ); where the HUD chips share the row (`compact`,
     the solar system) the chip is the level's glyph alone, the name being in the ladder and the
     chip's accessible name: SONNENSYSTEM or СОЛНЕЧНАЯ СИСТЕМА beside 2D, ↺ and SKY ran past 360 px. */
  @media ((hover: none) or (pointer: coarse)) and (max-width: 480px) {
    .toggle-label {
      white-space: normal;
      max-inline-size: 11em;
      line-height: 1.15;
      text-align: start;
    }
    .scale-picker.compact .toggle-label {
      display: none;
    }
  }

  /* Popover ladder: hidden until open, then drops down below the chip. */
  .rail {
    display: none;
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    max-inline-size: calc(100vw - 16px);
    /* Eight rungs are taller than a landscape phone: the ladder scrolls inside. */
    max-block-size: calc(100dvh - 130px);
    overflow-y: auto;
    overscroll-behavior: contain;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    background: rgba(8, 18, 26, 0.95);
    border: 1px solid var(--color-accent-edge);
    border-radius: 10px;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.55);
    z-index: 2;
  }
  .scale-picker.open .rail {
    display: flex;
  }
  /* The footer reads at the ladder's width and never sets it: the rungs size the ladder. */
  .rail-foot {
    inline-size: 0;
    min-inline-size: 100%;
    padding-block-start: 6px;
    margin-block-start: 2px;
    border-block-start: 1px solid rgba(255, 255, 255, 0.1);
  }
  .rail :global(.ui-chip) {
    justify-content: flex-start;
  }
  /* A rung: the level's glyph, its name, and (with a pointer) the home-grid line under it, cut
     to one line. Phones and coarse pointers get the glyph and name only: the card under the
     row carries the full text. */
  .rail :global(.ui-chip.rung) {
    padding-block: 4px;
    text-align: start;
  }
  .rung-text {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-inline-size: 0;
  }
  .rung-desc {
    display: none;
    inline-size: 15rem;
    max-inline-size: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    color: var(--color-text-label);
  }
  @media (hover: hover) and (pointer: fine) and (min-width: 700px) {
    .rung-desc {
      display: block;
    }
  }
  /* Touch: the ladder lists the levels as compact rows in the orbit ruler's look, as the Worlds'
     Layers and Nations drawers do (UXD-015 amendment 2026-11-23), not as 44 px chips. */
  @media (hover: none), (pointer: coarse) {
    .rail {
      gap: 2px;
      padding: 6px;
      border-radius: 6px;
    }
    .rail :global(.ui-chip.rung) {
      min-block-size: 32px;
      padding: 4px 10px 4px 8px;
      gap: 8px;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 4px;
      color: rgba(255, 255, 255, 0.55);
      font-weight: 700;
      letter-spacing: 0.04em;
      box-shadow: none;
    }
    .rail :global(.ui-chip.rung[aria-current='true']) {
      background: rgba(136, 159, 231, 0.14);
      border-color: var(--color-state);
      color: #fff;
    }
    .rail :global(.ui-chip.rung svg) {
      inline-size: 16px;
      block-size: 16px;
    }
  }
</style>
