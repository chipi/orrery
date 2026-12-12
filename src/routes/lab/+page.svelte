<!--
  /lab — Physics Lab, Notebook view (S3b · the v1 home).

  A goal picker selects one Goal; the keyed <Notebook> renders it as a narrated
  ladder of formula cards with live index-order recompute (a wired step consumes
  an earlier step's output). The equation-HTML map is built at prerender time in
  +page.server.ts so KaTeX never ships to the browser (ADR-034). `t` resolves the
  registry's dotted keys (`lab.f.tsiolkovsky.title`) against the flat snake_case
  paraglide bundle (`lab_f_tsiolkovsky_title`) — S3d, dot/hyphen → underscore.
-->
<script lang="ts">
  import 'katex/dist/katex.min.css';
  import { metaDescription } from '$lib/seo';
  import { localHref } from '$lib/locale';
  import { untrack } from 'svelte';
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { t } from '$lib/lab/t';
  import { landing_card_lab_desc } from '$lib/paraglide/messages';
  import { GOALS } from '$lib/physics/registry/goals';
  import Notebook from '$lib/lab/Notebook.svelte';
  import Canvas from '$lib/lab/Canvas.svelte';
  import Ask from '$lib/lab/ask/Ask.svelte';
  import { askSwitch, initAskSwitch } from '$lib/lab/ask/ask-switch.svelte';
  import { createLabState } from '$lib/lab/lab-state.svelte';
  import { createAskState } from '$lib/lab/ask/ask-state.svelte';
  import type { PageData } from './$types';

  type Props = { data: PageData };
  let { data }: Props = $props();

  // Goal picker — default to the M1 launch-a-rocket ladder.
  let selectedGoalId = $state('launch-a-rocket');
  // `?goal=<id>` (the Science "Try it in the Lab" links) opens that goal. Applied after
  // hydration so the client's first render matches the prerendered launch-a-rocket HTML;
  // an unknown id keeps the default.
  let goalParamApplied = false;
  $effect(() => {
    if (!browser || goalParamApplied) return;
    goalParamApplied = true;
    const id = page.url.searchParams.get('goal');
    if (id && GOALS.has(id)) selectedGoalId = id;
  });
  const goal = $derived(GOALS.get(selectedGoalId) ?? [...GOALS.values()][0]);

  // ONE card-state owner for all lab views (S5 step 4): Notebook (and Canvas,
  // S5) are projections of this instance — switching views can't lose an edit.
  // Seeded from the INITIAL goal deliberately (untrack): later goal switches
  // re-seed through Notebook's goal-change effect, not by re-creating state.
  const labState = createLabState(untrack(() => goal));

  // View switch (S5): Notebook is the default home; Canvas is the T2 workspace.
  // Touch devices get the read-only graph (UXS-015 §Responsive — never a wiring
  // surface on mobile; a stated limitation).
  let view = $state<'notebook' | 'canvas' | 'ask'>('notebook');
  const isTouch = browser ? matchMedia('(hover: none)').matches : false;

  // Ask state (F · #535): instance-per-page like labState; the transcript
  // survives view switches. Silent session resume happens once, in browser.
  const askState = createAskState();
  $effect(() => {
    if (!browser) return;
    initAskSwitch();
    askState.init();
  });

  // Goal switch re-seeds HERE, at the owner's level (holistic M1): the effect
  // used to live in Notebook, which is unmounted in canvas view — switching
  // goals there left the old goal's cells under the new goal's title forever.
  let lastGoalId = untrack(() => goal.id);
  $effect(() => {
    const gid = goal.id;
    if (gid !== lastGoalId) {
      lastGoalId = gid;
      labState.seedFromGoal(goal);
      if (browser && page.url.searchParams.has('nb')) {
        void goto(localHref(`/lab`), { replaceState: true, keepFocus: true, noScroll: true });
      }
    }
  });

  // Dotted-key resolver — shared module since F (#535) so the OAuth callback
  // page resolves through the SAME map (see src/lib/lab/t.ts).

  // Grouped, tier-ordered goal picker (W1 · Fable-5): surface the curriculum's
  // shape instead of a flat insertion-order list. Foundations first so "Move a
  // mass" (the from-zero start) leads; each family sorted by tier.
  const FAMILY_ORDER = ['cross-cutting', 'spaceflight', 'systems', 'observe'] as const;
  const FAMILY_LABEL: Record<string, string> = {
    'cross-cutting': 'lab.ui.family.cross-cutting',
    spaceflight: 'lab.ui.family.spaceflight',
    systems: 'lab.ui.family.systems',
    observe: 'lab.ui.family.observe',
  };
  const goalGroups = $derived(
    FAMILY_ORDER.map((family) => ({
      family,
      labelKey: FAMILY_LABEL[family],
      goals: [...GOALS.values()].filter((g) => g.family === family).sort((a, b) => a.tier - b.tier),
    })).filter((grp) => grp.goals.length > 0),
  );
</script>

<svelte:head>
  <title>{t('lab.ui.doc-title')}</title>
  <meta name="description" content={metaDescription(landing_card_lab_desc())} />
</svelte:head>

<div class="lab">
  <!-- Accent blue grid lab background (station-blueprint, UXS-015) -->
  <div class="lab__bg" aria-hidden="true"></div>

  <main class="lab__main">
    <header class="lab__header">
      <h1 class="lab__title">{t('lab.ui.title')}</h1>
      <p class="lab__subtitle">{t('lab.ui.subtitle')}</p>
    </header>

    <!-- Goal picker + view switch -->
    <div class="lab__picker">
      <label for="goal-select" class="lab__picker-label">{t('lab.ui.goal-picker')}</label>
      <select
        id="goal-select"
        class="lab__picker-select"
        bind:value={selectedGoalId}
        aria-label={t('lab.ui.aria-select-goal')}
      >
        {#each goalGroups as grp (grp.family)}
          <optgroup label={t(grp.labelKey)}>
            {#each grp.goals as g (g.id)}
              <option value={g.id}>{t(g.titleKey)}</option>
            {/each}
          </optgroup>
        {/each}
      </select>
      <div class="lab__views" role="tablist" aria-label={t('lab.ui.view-switch-aria')}>
        <button
          role="tab"
          aria-selected={view === 'notebook'}
          class="lab__view-btn"
          class:lab__view-btn--on={view === 'notebook'}
          onclick={() => (view = 'notebook')}>{t('lab.ui.view-notebook')}</button
        >
        <button
          role="tab"
          aria-selected={view === 'canvas'}
          class="lab__view-btn"
          class:lab__view-btn--on={view === 'canvas'}
          onclick={() => (view = 'canvas')}>{t('lab.ui.view-canvas')}</button
        >
        <!-- Ask is the author's private test (allowlist = one email): shown only after
             ?ask=on so visitors never meet a sign-in. The allowlist is the lock. -->
        {#if askSwitch.on}
          <button
            role="tab"
            aria-selected={view === 'ask'}
            class="lab__view-btn"
            class:lab__view-btn--on={view === 'ask'}
            onclick={() => (view = 'ask')}>{t('lab.ui.view-ask')}</button
          >
        {/if}
      </div>
    </div>

    <!-- Both views project the ONE shared labState — switching can't lose an edit. -->
    <div class="lab__card-wrapper">
      {#if view === 'canvas'}
        <Canvas
          equationHtml={data.equationHtml}
          {t}
          {labState}
          readonly={isTouch}
          onPromoted={(cells) => {
            labState.adopt(cells);
            view = 'notebook';
          }}
          onFocusCard={(i) => {
            view = 'notebook';
            void goto(localHref(`/lab?focus=${i}`), { replaceState: true, noScroll: true });
          }}
        />
        {#if isTouch}
          <p class="lab__canvas-note">{t('lab.canvas.readonly-note')}</p>
        {/if}
      {:else if view === 'ask' && askSwitch.on}
        <Ask ask={askState} {t} />
      {:else}
        <Notebook {goal} equationHtml={data.equationHtml} {t} {labState} />
      {/if}
    </div>
  </main>
</div>

<style>
  /* Full-viewport lab surface on the station-blueprint accent blue grid */
  .lab {
    position: relative;
    min-height: 100dvh;
    background: #04040c;
    color: #e8e8e8;
    overflow-x: hidden;
  }

  .lab__views {
    display: inline-flex;
    gap: 4px;
    margin-left: 12px;
  }
  .lab__view-btn {
    font-size: 11px;
    letter-spacing: 1px;
    padding: 6px 12px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 4px;
    background: transparent;
    color: rgba(255, 255, 255, 0.6);
    cursor: pointer;
  }
  /* Touch: the 26 px tab keeps its look; a ::before strip makes the tap area 44 px tall (the tabs sit
     4 px apart side by side, so the strip is vertical only). */
  :global(html[data-touch]) .lab__view-btn {
    position: relative;
  }
  :global(html[data-touch]) .lab__view-btn::before {
    content: '';
    position: absolute;
    inset-block: -10px;
    inset-inline: 0;
  }
  .lab__view-btn--on {
    color: #fff;
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 8%, transparent);
  }
  .lab__canvas-note {
    margin-top: 8px;
    font-size: 11px;
    color: var(--color-text-label);
  }

  /* Graph-paper background grid (32px major, 8px minor — figure-style.ts tokens) */
  .lab__bg {
    position: fixed;
    inset: 0;
    background-image:
      linear-gradient(color-mix(in srgb, var(--color-accent) 3%, transparent) 1px, transparent 1px),
      linear-gradient(
        90deg,
        color-mix(in srgb, var(--color-accent) 3%, transparent) 1px,
        transparent 1px
      ),
      linear-gradient(color-mix(in srgb, var(--color-accent) 9%, transparent) 1px, transparent 1px),
      linear-gradient(
        90deg,
        color-mix(in srgb, var(--color-accent) 9%, transparent) 1px,
        transparent 1px
      );
    background-size:
      8px 8px,
      8px 8px,
      32px 32px,
      32px 32px;
    pointer-events: none;
    z-index: 0;
  }

  .lab__main {
    position: relative;
    z-index: 1;
    max-width: 660px;
    margin: 0 auto;
    padding: 2rem 1rem 4rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  /* ─── Header ────────────────────────────────────────────────────────────── */
  .lab__header {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .lab__title {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 2.5rem;
    letter-spacing: 4px;
    color: var(--color-accent);
    margin: 0;
    line-height: 1;
  }

  .lab__subtitle {
    font-family: 'Space Mono', monospace;
    font-size: 0.7rem;
    letter-spacing: 1px;
    color: var(--color-state);
    margin: 0;
    text-transform: uppercase;
  }

  /* ─── Formula picker ────────────────────────────────────────────────────── */
  .lab__picker {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .lab__picker-label {
    font-family: 'Space Mono', monospace;
    font-size: var(--size-label);
    letter-spacing: 0.5px;
    color: var(--color-state);
    text-transform: uppercase;
    white-space: nowrap;
  }

  .lab__picker-select {
    font-family: 'Space Mono', monospace;
    font-size: 0.75rem;
    background: color-mix(in srgb, var(--color-accent) 6%, transparent);
    border: 1px solid color-mix(in srgb, var(--color-accent) 25%, transparent);
    border-radius: 2px;
    color: #e8e8e8;
    padding: 0.35rem 0.5rem;
    min-height: 44px;
    cursor: pointer;
    flex: 1;
    max-width: 320px;
  }

  .lab__picker-select:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }

  /* ─── Card wrapper ──────────────────────────────────────────────────────── */
  .lab__card-wrapper {
    width: 100%;
  }

  /* ─── Responsive ────────────────────────────────────────────────────────── */
  @media (max-width: 480px) {
    .lab__main {
      padding: 1.25rem 0.75rem 3rem;
    }

    .lab__title {
      font-size: 2rem;
    }

    .lab__picker {
      flex-direction: column;
      align-items: flex-start;
    }

    .lab__picker-select {
      max-width: 100%;
      width: 100%;
    }
  }

  /* Lab report print (G holistic MINOR-4): the page-level chrome — goal
     picker + view tablist — must not print either. */
  @media print {
    .lab__picker,
    .lab__views {
      display: none !important;
    }
  }
</style>
