<script lang="ts">
  import { moonState } from '$lib/physics/ephemeris/moon-horizons';
  import { porkchopReferences } from '$lib/physics/porkchop-references';
  import { julianDay } from '$lib/physics/ephemeris/time';
  import {
    DEFAULT_MOON_SITE,
    MOON_SITE_IDS,
    parseMoonSite,
    type MoonSiteId,
  } from '$lib/physics/transfer/moon-launch-sites';
  import { siteName, siteOption } from '$lib/plan/site-label';
  import { ensureMoon } from '$lib/data/moon';
  import { EPOCH_JD as MOON_GRID_EPOCH_JD } from '$lib/physics/transfer/lambert-geocentric-grid.constants';
  import Chip from '$lib/components/Chip.svelte';
  import ChipGroup from '$lib/components/ChipGroup.svelte';
  import { onMount, onDestroy, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { metaDescription } from '$lib/seo';
  import {
    dvToRGB,
    dvToCss,
    dvLegend,
    dayToDate,
    dayToLongDate,
    dayToShortDate,
  } from '$lib/porkchop';
  import {
    ENTRY_CEILING_KMS,
    missionDv,
    missionDvAll,
    type MissionDv,
  } from '$lib/physics/transfer/mission-dv';
  import { ESCAPE_CURVES, canLift, liftAt } from '$lib/physics/ascent/escape-curves';
  import { rocketName } from '$lib/plan/rocket-name';
  import { defaultPayload } from '$lib/plan/default-payloads';
  import PlanBurns from '$lib/components/PlanBurns.svelte';
  import PlanRocketCheck from '$lib/components/PlanRocketCheck.svelte';
  import { trackFilterChange, trackPlanRun, trackPlanWindowSelect } from '$lib/analytics';
  import { getRockets } from '$lib/data/bodies';
  import { getPorkchopGrid } from '$lib/data/plan';
  import { getMission } from '$lib/data/missions';
  import { localeFromPage, localHref } from '$lib/locale';
  import { localizeHref } from '$lib/paraglide/runtime';
  import type { Rocket } from '$types/rocket';
  import type { PorkchopGrid, MissionType } from '$types/porkchop-grid';
  import {
    isMoonMissionDest,
    type DestinationId,
    type PlanDestinationId,
  } from '$lib/physics/transfer/lambert-grid.constants';
  import * as m from '$lib/paraglide/messages';
  import { destinationLabel } from '$lib/destination-label';
  import ScienceChip from '$lib/components/ScienceChip.svelte';
  import { TrajectoryArrowIcon } from '$lib/components/icons';
  import ScienceLayersPanel from '$lib/components/ScienceLayersPanel.svelte';
  import VisuallyHiddenH1 from '$lib/components/VisuallyHiddenH1.svelte';
  import {
    type RemoteData,
    loading,
    success,
    error as rdError,
    isSuccess,
    isError,
    isLoading,
  } from '$lib/types/remote-data';
  import { dataLoadFailed } from '$lib/data/core';
  import { createBitmapSlot } from '$lib/plan/bitmap-slot';
  import { PLAN_DESTINATION_GROUPS, PLAN_DESTINATION_IDS } from '$lib/plan/destinations';
  import { ROCKET_FLEET_ID } from '$lib/plan/rocket-handoff';
  import PanelTabRow from '$lib/components/PanelTabRow.svelte';
  import PlanReferences from '$lib/components/PlanReferences.svelte';
  import {
    formatDelta,
    formatRefValue,
    planReferences,
    referenceRows,
    type PlanReference,
    type ReferenceGroupId,
  } from '$lib/plan/references';
  import { formatNumber } from '$lib/format';
  import { referenceTitle } from '$lib/plan/reference-label';
  import {
    c3ColourRange,
    c3Field,
    chartBody,
    chartTypeBoundary,
    gridFamily,
    needsHorizons,
  } from '$lib/plan/chart';
  import { PLOT_MARGIN } from '$lib/plan/plot-margin';
  import { familyLabel, typeLabels } from '$lib/plan/loop-label';
  import {
    LOOP_FAMILIES,
    NO_LOOPS,
    familyKey,
    hasLoops,
    parseFamily,
    setFamilyParams,
    type LoopFamily,
  } from '$lib/physics/transfer/loops';
  import { ensureHorizonsOrbits } from '$lib/data/horizons-orbits';
  import { getLocale } from '$lib/paraglide/runtime';
  import type { LocaleCode } from '$lib/locale';

  // v0.8 (#312 / ADR-076 / RFC-026): /plan ships the full twelve-destination
  // set. Every destination now has a committed porkchop grid at
  // static/data/porkchop/earth-to-<dest>.json — Lambert (landing) shape for the
  // inner planets + main-belt asteroids, V∞-vs-ToF (flyby) shape for the giants
  // + Pluto. GRAVITY_ASSIST_CAVEAT_DESTINATIONS flags those whose realistic
  // trajectory needs a gravity assist.
  // The list itself is shared with the body panels' "Plan mission" chip.
  const DESTINATION_IDS = PLAN_DESTINATION_IDS;
  /** Every destination opens on Orbit: it exists everywhere (RFC-044 decision 21). */
  const DEFAULT_TYPE: MissionType = 'ORBIT';
  const GRAVITY_ASSIST_CAVEAT_DESTINATIONS: DestinationId[] = [
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
    'pluto',
  ];
  let invalidDestWarned = false;

  // rocket id → fleet entry id lives with the /fly handoff table ($lib/plan/rocket-handoff).

  const GROUP_LABEL: Record<(typeof PLAN_DESTINATION_GROUPS)[number]['id'], () => string> = {
    inner: m.plan_group_inner,
    asteroids: m.plan_group_asteroids,
    jupiter: m.plan_group_jupiter,
    saturn: m.plan_group_saturn,
    outer: m.plan_group_outer,
  };

  // ─── Grid state — driven by loaded JSON (v0.1.6 / ADR-026) ───────
  // The pre-computed grid file declares its own dep_range / tof_range
  // / steps / mission_types / dv_orbit_insertion / tof_axis_unit. The
  // /plan UI is now a pure consumer of those values per destination.
  // RemoteData migration (#8). gridRD is the source of truth — the
  // legacy {activeGrid, computing, loadFailed} fields stay as $derived
  // shims so the rest of the file's read sites don't need to be
  // rewritten. `progress` stays separate since it's a load-progress
  // signal (0..1), not a load-state.
  let gridRD = $state<RemoteData<Error, PorkchopGrid>>(loading());
  const activeGrid = $derived(isSuccess(gridRD) ? gridRD.data : null);
  const computing = $derived(isLoading(gridRD));
  const loadFailed = $derived(isError(gridRD));
  let destinationId = $state<PlanDestinationId>('mars');
  let missionType = $state<MissionType>('ORBIT');
  /** The loop family picked (RFC-045): no loops by default, only the loop destinations offer one. */
  let family = $state.raw<LoopFamily>(NO_LOOPS);
  // The Moon chart's launch site (RFC-046): Kennedy by default; `site=` in the URL otherwise.
  let site = $state<MoonSiteId>(DEFAULT_MOON_SITE);
  /** The family of the grid on screen: every number on the page is computed for it. */
  const gFamily = $derived(activeGrid ? gridFamily(activeGrid) : NO_LOOPS);
  /** The site of the grid on screen: every cost on the chart is from it. */
  const gSite = $derived<MoonSiteId>(activeGrid?.site ?? DEFAULT_MOON_SITE);
  let loadId = 0;

  // Analytics: what people configure on /plan (destination + mission type).
  // Seed with the same literal defaults the state above uses (reading the
  // $state here would only capture its initial value — svelte lint).
  let _prevPlanDest = 'mars';
  let _prevPlanType = 'LANDING';
  $effect(() => {
    if (destinationId !== _prevPlanDest) {
      trackFilterChange('plan', 'dest', destinationId);
      _prevPlanDest = destinationId;
    }
    if (missionType !== _prevPlanType) {
      trackFilterChange('plan', 'type', missionType);
      _prevPlanType = missionType;
    }
  });
  let progress = $state(0);

  // ─── References, the C3 view, exact dates (RFC-043 §6.1) ────────
  type PanelTab = 'window' | 'refs';
  let panelTab = $state<PanelTab>('window');
  /** What the chart is coloured by: the ∆v /plan budgets against the rocket, or the launch energy
   *  C3 the published porkchops plot. Remembered per reader and carried in the URL (?view=c3). */
  let view = $state<'dv' | 'c3'>('dv');
  const VIEW_KEY = 'orrery.plan.view';
  /** Whose numbers sit beside ours, in the chart's credit line (names are never translated). */
  const CREDIT_NAME: Record<ReferenceGroupId, string> = {
    handbook: 'NASA Glenn',
    tool: 'JPL Small-Body Mission Design',
    flown: 'ULA',
    loop: 'NASA PDS · JPL',
    lunar: 'NASA',
  };
  /** Pluto and the small bodies need the Horizons orbits before anything is computed for them. */
  let horizonsReady = $state(false);
  // The Moon chart's exact-date cost and references need the Moon (RFC-046): 2026–2030.
  let moonReady = $state(false);
  /** The picked reference row: its marker and callout on the chart. */
  let pickedKey = $state<string | null>(null);
  /** Dates off the grid (a reference row, a URL or a Lab link): the readout and Fly use them. */
  let exact = $state<{ dep: number; tof: number; label: string | null } | null>(null);

  let canvas: HTMLCanvasElement | undefined = $state();
  let selected = $state<{ i: number; j: number } | null>(null);
  let hoverCell = $state<{ i: number; j: number } | null>(null);

  // Reactive grid view: rows + cols + cell counts come from the loaded
  // file. Fall back to safe defaults when the grid is still loading
  // so derived expressions don't crash.
  let GRID_W = $derived(activeGrid?.steps[0] ?? 112);
  let GRID_H = $derived(activeGrid?.steps[1] ?? 100);
  let DEP_RANGE = $derived(activeGrid?.dep_range_days ?? [0, 1460]);
  let TOF_RANGE = $derived(activeGrid?.tof_range_days ?? [80, 520]);
  let TOF_AXIS_UNIT = $derived(activeGrid?.tof_axis_unit ?? 'days');
  let MISSION_TYPES = $derived(
    // Until the grid loads every type is valid, so a URL's type survives to be checked against it.
    activeGrid?.mission_types ?? (['ORBIT', 'LANDING', 'FLYBY'] as MissionType[]),
  );
  /** Optional per-grid heatmap colour window (geo Moon has a narrow range,
   *  ADR-085). `null` → dvToRGB/dvToCss use their heliocentric defaults. */
  let DV_COLOR_RANGE = $derived(activeGrid?.dv_color_range[missionType] ?? null);
  // The legend reads the plot's own colour stops over the same window, so they never disagree.
  let dvKey = $derived(dvLegend(DV_COLOR_RANGE?.[0], DV_COLOR_RANGE?.[1]));
  /** True for a geocentric destination (the Moon): different ∆v semantics
   *  (TLI+LOI from LEO), narrow colour range, cislunar /fly handoff. ADR-085. */
  let isGeoDestination = $derived(destinationId === 'moon');
  /** True for a multi-leg planetary-moon mission (ADR-086): the readout shows a
   *  departure + moon-orbit-insertion split (not TLI/LOI), and the axes are the
   *  host planet's heliocentric departure/TOF (integer-scale, like any planet). */
  let isMoonMissionDestination = $derived(isMoonMissionDest(destinationId));
  let grid: (number | null)[][] | null = $derived(activeGrid?.grids[missionType] ?? null);
  let depDays: number[] = $derived.by(() => {
    if (!activeGrid) return [];
    const [w] = activeGrid.steps;
    const [a, b] = activeGrid.dep_range_days;
    return Array.from({ length: w }, (_, i) => a + (i / (w - 1)) * (b - a));
  });
  let arrDays: number[] = $derived.by(() => {
    if (!activeGrid) return [];
    const [, h] = activeGrid.steps;
    const [a, b] = activeGrid.tof_range_days;
    return Array.from({ length: h }, (_, j) => a + (j / (h - 1)) * (b - a));
  });

  /** The grid on screen belongs to the selected destination and its orbits are ready. */
  let chartReady = $derived(
    activeGrid !== null &&
      activeGrid.destination === destinationId &&
      (horizonsReady || !needsHorizons(destinationId)) &&
      (moonReady || destinationId !== 'moon'),
  );
  let refGroups = $derived(
    chartReady && activeGrid
      ? planReferences(
          destinationId,
          activeGrid.dep_range_days,
          activeGrid.tof_range_days,
          gFamily,
          gSite,
        )
      : [],
  );
  let refRows = $derived(referenceRows(refGroups));
  let pickedRef = $derived(refRows.find((r) => r.key === pickedKey) ?? null);
  let hasC3View = $derived(chartBody(destinationId) !== null);
  let boundary = $derived(
    chartReady && activeGrid ? chartTypeBoundary(destinationId, activeGrid) : [],
  );
  let c3 = $derived(
    view === 'c3' && hasC3View && chartReady && activeGrid
      ? c3Field(destinationId, activeGrid)
      : null,
  );
  let c3Range = $derived(c3 ? c3ColourRange(c3) : null);
  /** The colour window and legend of what is on screen. */
  let colourRange = $derived<[number, number] | null>(c3Range ?? DV_COLOR_RANGE);
  let legend = $derived(dvLegend(colourRange?.[0], colourRange?.[1]));
  /** Cells a landing cannot use though a transfer exists: it would enter too fast (decision 18). */
  let tooFast = $derived.by(() => {
    const fly = activeGrid?.grids.FLYBY;
    if (missionType !== 'LANDING' || !grid || !fly) return null;
    const mask = grid.map((row, j) => row.map((v, i) => v === null && fly[j][i] !== null));
    return mask.some((r) => r.some(Boolean)) ? mask : null;
  });
  let hasNoTransfer = $derived(
    !!grid && grid.some((row, j) => row.some((v, i) => v === null && !tooFast?.[j][i])),
  );
  const locale = $derived(getLocale() as LocaleCode);

  let isOrbitAvailable = $derived(MISSION_TYPES.includes('ORBIT'));
  let isLandingAvailable = $derived(MISSION_TYPES.includes('LANDING'));
  let isFlybyAvailable = $derived(MISSION_TYPES.includes('FLYBY'));

  // RFC-006 Option C magnifier (mobile)
  let mag = $state<{ x: number; y: number; i: number; j: number } | null>(null);
  const MAG_RADIUS = 70; // px
  const MAG_GRID = 5; // 5×5 cell region

  let rocketList: Rocket[] = $state([]);
  /** The rocket check's chosen row (an escape-curve key, RFC-044); /fly flies its rocket. */
  let chosenKey = $state<string | null>(null);
  // A pick holds while that rocket can still lift the payload; otherwise the rule picks again.
  let userPickedRocket = $state(false);
  // ?rocket= deep-link target, stashed at applyUrl time (rocketList is async).
  let pendingRocketDeepLink = $state<string | null>(null);
  /** A ?rocket= that is not in the check (the Lab links any launcher): named, never dropped. */
  let askedOtherRocket = $state<string | null>(null);

  // ─── The rocket check's payload (RFC-044 round 2, decisions 2 and 7) ─────────
  /** Typed by the reader (or ?mass=); otherwise the destination's default mission. */
  let typedMass = $state<number | null>(null);
  let defaultMass = $state<{ kg: number; note: string; vehicle: string } | null>(null);
  let payloadMass = $derived(typedMass ?? defaultMass?.kg ?? null);
  $effect(() => {
    const p = defaultPayload(destinationId, missionType);
    // The locale without reading the page (this effect would re-run on every URL write).
    const locale = untrack(() => localeFromPage(page));
    let alive = true;
    // Never pick a rocket on the previous destination's mass while this one loads.
    defaultMass = null;
    if (!p) return;
    void getMission(p.missionId, p.missionDest, locale)
      .then((mi) => {
        if (!alive) return;
        const kg = mi?.flight?.launch?.mass_at_tli_kg;
        if (!mi || !kg) {
          defaultMass = null;
          return;
        }
        const mission = mi.name ?? p.missionId;
        const note =
          p.as === 'stack'
            ? m.plan_rocket_mass_stack({ mission })
            : p.secondary
              ? m.plan_rocket_mass_secondary({ mission })
              : p.as === 'orbiter'
                ? m.plan_rocket_mass_orbiter({ mission })
                : p.as === 'flyby'
                  ? m.plan_rocket_mass_flyby({ mission })
                  : m.plan_rocket_mass_default({ mission });
        defaultMass = { kg, note, vehicle: mi.vehicle ?? '' };
      })
      .catch(() => {
        if (alive) defaultMass = null;
      });
    return () => {
      alive = false;
    };
  });

  /** The row /fly would fly: the default mission's own rocket when it is a row that can, else the
   *  one that can with the smallest margin. Null when none can. */
  function chooseRocket(c3: number, mass: number, vehicle: string): string | null {
    const can = ESCAPE_CURVES.filter((c) => canLift(c, c3, mass) === 'can');
    const own = can.find((c) => c.label.toLowerCase() === vehicle.trim().toLowerCase());
    if (own) return own.key;
    const ratio = (key: string) =>
      liftAt(
        ESCAPE_CURVES.find((c) => c.key === key)!,
        c3,
      )!.kg / mass;
    return can.map((c) => c.key).sort((a, b) => ratio(a) - ratio(b))[0] ?? null;
  }
  $effect(() => {
    const c3 = pickedLeg?.feasible ? pickedLeg.c3 : null;
    const mass = payloadMass;
    void chosenKey;
    if (c3 == null || !mass) return;
    untrack(() => {
      const picked = chosenKey ? ESCAPE_CURVES.find((c) => c.key === chosenKey) : null;
      if (userPickedRocket && picked && canLift(picked, c3, mass) === 'can') return;
      userPickedRocket = false;
      chosenKey = chooseRocket(c3, mass, defaultMass?.vehicle ?? '');
    });
  });
  let chosenCurve = $derived(ESCAPE_CURVES.find((c) => c.key === chosenKey) ?? null);
  /** Rockets with no published escape performance: named under the check. */
  let otherRockets = $derived(
    rocketList
      .filter((r) => !ESCAPE_CURVES.some((c) => c.rocketId === r.id))
      .map((r) => ({ id: r.id, name: r.name ?? r.id })),
  );

  // Educational primer collapse. Open by default so the porkchop is
  // interpretable on first load; auto-collapses the moment the user
  // selects a cell (readout becomes truthy) so the rocket / mission
  // detail rows fit the panel without vertical scroll. The user can
  // re-open it manually via the disclosure triangle — that stays
  // open until the next selection.
  let explainerOpen = $state(true);
  $effect(() => {
    if (readout || refusal) explainerOpen = false;
  });

  // Phone: the panel is a bottom sheet over the porkchop (operator 2026-11-23, option A). Closed,
  // it peeks: the picked window, the chosen rocket, the total and FLY (RFC-044 round 2, E2); its
  // handle opens the rest. The chart keeps the screen above the closed sheet (--plan-sheet-peek).
  let sheetOpen = $state(false);
  let sheetPeek = $state(0);
  let sheetEl: HTMLElement | undefined = $state();
  $effect(() => {
    const el = sheetEl;
    if (!el || sheetOpen) return;
    const ro = new ResizeObserver(() => (sheetPeek = el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  });

  // ─── Plot geometry ───────────────────────────────────────────────
  const { left: ML, right: MR, top: MT, bottom: MB } = PLOT_MARGIN;

  // ─── URL ↔ filter sync (mirrors /missions pattern) ───────────────
  // ?dest=jupiter&type=flyby pre-applies on first load; selector
  // changes write back via replaceState (no history pollution).
  // Pending deeplink target for ?dep + ?tof. The selected cell can only
  // be resolved once `depDays` and `arrDays` are populated by the loaded
  // grid; we stash the requested day values here at applyUrl time and
  // an $effect (further down) consumes them once the grid lands.
  let pendingSelectedDeepLink = $state<{ dep: number; tof: number } | null>(null);

  /** Set once the URL's filters have been applied: from then on the reader's choices win over it. */
  let urlApplied = false;

  function applyUrlFilters(url: URL) {
    const dest = (url.searchParams.get('dest') ?? '').toLowerCase();
    if (dest && !(DESTINATION_IDS as string[]).includes(dest)) {
      if (!invalidDestWarned) {
        console.warn(`[plan] Unknown ?dest=${dest} — coerced to mars (ADR-028).`);
        invalidDestWarned = true;
      }
    }
    if ((DESTINATION_IDS as string[]).includes(dest)) {
      destinationId = dest as DestinationId;
    } else {
      destinationId = 'mars';
    }
    const type = (url.searchParams.get('type') ?? '').toUpperCase();
    if (type === 'ORBIT' || type === 'LANDING' || type === 'FLYBY') {
      missionType = type as MissionType;
    } else {
      missionType = DEFAULT_TYPE;
    }
    coerceMissionType();
    // Only a different family is assigned: this effect re-runs whenever the grid starts loading (it
    // reads the mission types), and a new object here would start the load again, for ever.
    const urlFamily = hasLoops(destinationId)
      ? parseFamily(url.searchParams.get('loops'), url.searchParams.get('branch'))
      : NO_LOOPS;
    if (urlFamily.loops !== family.loops || urlFamily.branch !== family.branch) family = urlFamily;
    const urlSite =
      (destinationId as PlanDestinationId) === 'moon'
        ? parseMoonSite(url.searchParams.get('site'))
        : DEFAULT_MOON_SITE;
    if (urlSite !== site) site = urlSite;
    // Deep-link: ?dep=<dep_days_from_grid_epoch>&tof=<transit_days>.
    // Both must be present and finite numbers; otherwise no
    // pre-selection. The grid is async — store the request and let
    // the resolution $effect pick it up once depDays/arrDays exist.
    const depParam = Number(url.searchParams.get('dep'));
    const tofParam = Number(url.searchParams.get('tof'));
    if (
      url.searchParams.has('dep') &&
      url.searchParams.has('tof') &&
      Number.isFinite(depParam) &&
      Number.isFinite(tofParam)
    ) {
      pendingSelectedDeepLink = { dep: depParam, tof: tofParam };
    } else {
      pendingSelectedDeepLink = null;
    }
    const viewParam = url.searchParams.get('view');
    if (viewParam === 'c3' || viewParam === 'dv') view = viewParam;
    // Deep-link: ?rocket=<rockets.json id> pre-selects a launcher (the Lab's
    // real-rocket stat rows land here, FB3). Sticky like a manual pick; an
    // unknown id is ignored and auto-suggest proceeds as usual.
    const massParam = Number(url.searchParams.get('mass'));
    if (url.searchParams.has('mass') && Number.isFinite(massParam) && massParam > 0)
      typedMass = massParam;
    const rocketParam = (url.searchParams.get('rocket') ?? '').toLowerCase();
    if (rocketParam) {
      pendingRocketDeepLink = rocketParam;
    }
    urlApplied = true;
  }

  /** Coerce missionType to the first valid type for the active grid
   *  if the current selection is invalid (e.g. LANDING on Jupiter). */
  function coerceMissionType() {
    if (!MISSION_TYPES.includes(missionType)) {
      missionType = MISSION_TYPES[0];
      pushFiltersToUrl();
    }
  }

  function pushFiltersToUrl() {
    const params = new URLSearchParams();
    if (destinationId !== 'mars') {
      params.set('dest', destinationId);
    } else {
      // Preserve an incoming ?dest deep-link that applyUrlFilters hasn't
      // applied yet: the initial-render push (via the `selected` effect)
      // fires before the URL effect, while destinationId is still the
      // default 'mars'. Without this, loading /plan?dest=jupiter would
      // strip ?dest before it takes effect. Same three-tier guard as the
      // dep/tof preservation below. (#312 — dormant under the Mars-only cut.)
      // Only before the URL is applied: after that, Mars here is the reader's choice (choosing
      // Mars after /plan?dest=saturn snapped back to Saturn).
      const urlDest = urlApplied ? '' : (page.url.searchParams.get('dest') ?? '').toLowerCase();
      if ((DESTINATION_IDS as string[]).includes(urlDest) && urlDest !== 'mars') {
        params.set('dest', urlDest);
      }
    }
    if (!urlApplied) {
      // The first push runs before the URL is read: keep the ?type it brings, as ?dest above.
      const urlType = (page.url.searchParams.get('type') ?? '').toLowerCase();
      if (['orbit', 'landing', 'flyby'].includes(urlType)) params.set('type', urlType);
    } else if (missionType !== DEFAULT_TYPE) {
      params.set('type', missionType.toLowerCase());
    }
    if (!urlApplied) {
      // The first push runs before the URL is read: keep the loops it brings, as ?type above.
      setFamilyParams(
        params,
        parseFamily(page.url.searchParams.get('loops'), page.url.searchParams.get('branch')),
      );
    } else setFamilyParams(params, family);
    // The Moon's launch site, Kennedy left out (RFC-046). The first push runs before the URL is read
    // (the destination still the default): it keeps the URL's, as it does ?loops.
    if (!urlApplied) {
      const urlSite = parseMoonSite(page.url.searchParams.get('site'));
      if (urlSite !== DEFAULT_MOON_SITE) params.set('site', urlSite);
    } else if (destinationId === 'moon' && site !== DEFAULT_MOON_SITE) params.set('site', site);
    // The rocket the user picked stays in the URL, so a reload or a shared link keeps it.
    // Before the rocket list has loaded, an incoming ?rocket= is carried through unchanged.
    if (!urlApplied) {
      // The first push runs before the URL is read: keep the ?mass it brings, as ?dest and ?type.
      const urlMass = page.url.searchParams.get('mass');
      if (urlMass) params.set('mass', urlMass);
    } else if (typedMass) params.set('mass', String(Math.round(typedMass)));
    if (userPickedRocket && chosenKey) {
      params.set('rocket', chosenKey);
    } else if (rocketList.length === 0 && pendingRocketDeepLink) {
      params.set('rocket', pendingRocketDeepLink);
    }
    // Porkchop point selection (#337 gap 4). Rounded to integer days
    // so the URL stays human-readable; the resolver finds the closest
    // grid cell, which round-trips cleanly because grid cells are
    // typically spaced ~10 days apart.
    //
    // Three-tier preservation so the initial-render push doesn't wipe
    // a deep-link request before the grid has loaded and the resolver
    // has had a chance to consume it:
    //   1. selected (post-grid) → write resolved depDays[i]/arrDays[j]
    //   2. pendingSelectedDeepLink (pre-resolve)  → write its target
    //   3. fallback: copy whatever dep/tof the current URL carries
    if (view === 'c3' || (!urlApplied && page.url.searchParams.get('view') === 'c3'))
      params.set('view', 'c3');
    if (exact) {
      params.set('dep', planCoord(exact.dep));
      params.set('tof', planCoord(exact.tof));
    } else if (selected && depDays.length > 0 && arrDays.length > 0) {
      params.set('dep', planCoord(depDays[selected.i]));
      params.set('tof', planCoord(arrDays[selected.j]));
    } else if (pendingSelectedDeepLink) {
      params.set('dep', planCoord(pendingSelectedDeepLink.dep));
      params.set('tof', planCoord(pendingSelectedDeepLink.tof));
    } else {
      const urlDep = page.url.searchParams.get('dep');
      const urlTof = page.url.searchParams.get('tof');
      if (urlDep != null && urlTof != null) {
        params.set('dep', urlDep);
        params.set('tof', urlTof);
      }
    }
    const qs = params.toString();
    // Localise the /plan path so the goto() preserves the current locale
    // prefix — without this, on /es/plan or /de/plan the goto strips the
    // locale prefix, the URL becomes /plan (baseLocale), and the
    // +layout.svelte $effect's syncDocumentLocaleAttributes resets
    // <html lang> to en-US. Caught by docker-e2e's "/plan loads in
    // Spanish" smoke after the 2026-06-09 Mars-only-/plan regression
    // (commit 47b35a024).
    const target = `${localizeHref(localHref(`/plan`))}${qs ? `?${qs}` : ''}`;
    if (target !== page.url.pathname + page.url.search) {
      goto(target, { replaceState: true, keepFocus: true, noScroll: true });
    }
  }

  // Resolve any pending ?dep + ?tof deep-link once the grid is loaded.
  // Find the cell whose depDay + tofDay are closest to the requested
  // values. Clears the pending request after consumption.
  $effect(() => {
    if (!pendingSelectedDeepLink) return;
    if (depDays.length === 0 || arrDays.length === 0) return;
    const target = pendingSelectedDeepLink;
    untrack(() => {
      let bestI = 0;
      let bestIDist = Infinity;
      for (let k = 0; k < depDays.length; k++) {
        const d = Math.abs(depDays[k] - target.dep);
        if (d < bestIDist) {
          bestIDist = d;
          bestI = k;
        }
      }
      let bestJ = 0;
      let bestJDist = Infinity;
      for (let k = 0; k < arrDays.length; k++) {
        const d = Math.abs(arrDays[k] - target.tof);
        if (d < bestJDist) {
          bestJDist = d;
          bestJ = k;
        }
      }
      selected = { i: bestI, j: bestJ };
      // Dates the URL rounds a cell to resolve to that cell; anything further off is exact.
      const tol = isGeoDestination ? 0.005 : 0.5;
      const offGrid = bestIDist > tol || bestJDist > tol;
      const same = exact && exact.dep === target.dep && exact.tof === target.tof;
      exact = offGrid ? (same ? exact : { dep: target.dep, tof: target.tof, label: null }) : null;
      pendingSelectedDeepLink = null;
      drawPlot();
    });
  });

  // Push selection changes to the URL so deep-links round-trip and a
  // user can share their picked cell.
  $effect(() => {
    void selected;
    void exact;
    void view;
    untrack(() => pushFiltersToUrl());
  });
  $effect(() => {
    void chosenKey;
    void userPickedRocket;
    void typedMass;
    untrack(() => pushFiltersToUrl());
  });

  function setDestination(value: PlanDestinationId) {
    destinationId = value;
    missionType = DEFAULT_TYPE;
    if (!hasLoops(value)) family = NO_LOOPS;
    if (value !== 'moon') site = DEFAULT_MOON_SITE;
    // Different destination = different ∆v regime; let the auto-suggester
    // pick a fitting rocket again instead of holding onto the prior pick.
    userPickedRocket = false;
    pushFiltersToUrl();
  }

  /** A loop family (RFC-045): its grid loads in place of the single-revolution one. */
  function setFamily(f: LoopFamily) {
    family = f;
    pushFiltersToUrl();
  }

  /** The full title, or its short form when the full one is wider than the room (a phone). */
  function fitTitle(ctx: CanvasRenderingContext2D, full: string, short: string, room: number) {
    return ctx.measureText(full).width <= room ? full : short;
  }

  function setSite(s: MoonSiteId) {
    site = s;
    pushFiltersToUrl();
  }

  function setMissionType(value: MissionType) {
    if (!MISSION_TYPES.includes(value)) return; // disabled pill
    missionType = value;
    userPickedRocket = false;
    pushFiltersToUrl();
  }

  // ─── Grid loading — pre-computed JSONs per ADR-026 ───────────────
  // Each destination's grid is committed at static/data/porkchop/.
  // Race-guarded by monotonic loadId — if the user switches destination
  // while a load is in flight, the older promise resolves into a no-op.
  async function loadGrid(
    id: PlanDestinationId,
    fam: LoopFamily = NO_LOOPS,
    moonSite: MoonSiteId = DEFAULT_MOON_SITE,
  ) {
    const myId = ++loadId;
    // Another launch site's grid has the same dates on the same axes: the picked cell stays, so
    // sites can be compared at one cell. The references are the site's own: the picked one goes.
    const siteOnly =
      lastLoad !== null &&
      lastLoad.id === id &&
      lastLoad.fam === familyKey(fam) &&
      lastLoad.site !== moonSite;
    lastLoad = { id, fam: familyKey(fam), site: moonSite };
    progress = 0;
    gridRD = loading();
    if (!siteOnly) {
      selected = null;
      pinned = null;
      exact = null;
    }
    pickedKey = null;
    const [result] = await Promise.all([
      getPorkchopGrid(id, fam, moonSite),
      needsHorizons(id)
        ? ensureHorizonsOrbits().then(
            () => (horizonsReady = true),
            () => {},
          )
        : null,
      id === 'moon'
        ? Promise.all([
            ensureMoon(MOON_GRID_EPOCH_JD, MOON_GRID_EPOCH_JD + 1500),
            // the flown transfers the References tab compares (Apollo 11: 1969)
            ...porkchopReferences('moon').map((r) =>
              ensureMoon(julianDay(new Date(r.dep)), julianDay(new Date(r.arr))),
            ),
          ]).then(() => (moonReady = true), dataLoadFailed)
        : null,
    ]);
    if (myId !== loadId) return; // superseded by a newer load
    if (!result) {
      gridRD = rdError(new Error(`porkchop grid for '${id}' ${familyKey(fam)} not found`));
      return;
    }
    gridRD = success(result);
    progress = 1;
    coerceMissionType();
    // The planner was actually RUN for this destination, not merely opened.
    // `trigger` separates the landing default from a deliberate switch, so both
    // "did they engage at all" and "did they compare destinations" are
    // answerable. Deduped per destination+type+trigger for this page-load.
    trackPlanRun(id, missionType, planRunTrigger);
    planRunTrigger = 'destination-change';
  }

  let lastLoad: { id: PlanDestinationId; fam: string; site: MoonSiteId } | null = null;

  // First grid of a visit is the landing default; everything after is a choice.
  let planRunTrigger: 'initial' | 'destination-change' = 'initial';

  // ─── Heatmap rendering ───────────────────────────────────────────
  // Swaps only once the new bitmap exists — a redraw mid-rebuild never sees a closed one (#564).
  const heatBitmap = createBitmapSlot<ImageBitmap>();

  async function buildHeatmapBitmap(field: (number | null)[][], range: [number, number] | null) {
    const img = new ImageData(GRID_W, GRID_H);
    for (let j = 0; j < GRID_H; j++) {
      const srcRow = field[GRID_H - 1 - j];
      for (let i = 0; i < GRID_W; i++) {
        const v = srcRow[i];
        const idx = (j * GRID_W + i) * 4;
        // No transfer: transparent, so the hatch drawn under the heat map shows through.
        if (v === null || !Number.isFinite(v)) continue;
        const [r, g, b] = dvToRGB(v, range?.[0], range?.[1]);
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = 255;
      }
    }
    await heatBitmap.replace(() => createImageBitmap(img));
  }

  /** Canvas position of a departure day and time of flight, matched to the heat map's cells. */
  function plotPoint(dep: number, tof: number, PW: number, PH: number): [number, number] {
    const fi = ((dep - DEP_RANGE[0]) / (DEP_RANGE[1] - DEP_RANGE[0])) * (GRID_W - 1);
    const fj = ((tof - TOF_RANGE[0]) / (TOF_RANGE[1] - TOF_RANGE[0])) * (GRID_H - 1);
    return [ML + (fi + 0.5) * (PW / GRID_W), MT + (GRID_H - 1 - fj + 0.5) * (PH / GRID_H)];
  }

  /** Where the picked reference's callout sits, in the plot area's CSS pixels. */
  let callout = $state<{ x: number; y: number; left: boolean } | null>(null);

  function drawHatch(ctx: CanvasRenderingContext2D, PW: number, PH: number) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ML, MT, PW, PH);
    ctx.clip();
    ctx.fillStyle = '#14141e';
    ctx.fillRect(ML, MT, PW, PH);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    for (let d = -PH; d < PW; d += 8) {
      ctx.beginPath();
      ctx.moveTo(ML + d, MT + PH);
      ctx.lineTo(ML + d + PH, MT);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Too fast to land: an amber cross-hatch over those cells, a pattern unlike the grey one. */
  function drawTooFast(ctx: CanvasRenderingContext2D, PW: number, PH: number, mask: boolean[][]) {
    const cw = PW / GRID_W;
    const ch = PH / GRID_H;
    ctx.save();
    ctx.beginPath();
    mask.forEach((row, j) =>
      row.forEach((on, i) => {
        if (on) ctx.rect(ML + i * cw, MT + (GRID_H - 1 - j) * ch, cw + 0.5, ch + 0.5);
      }),
    );
    ctx.clip();
    ctx.fillStyle = '#0b0a10';
    ctx.fillRect(ML, MT, PW, PH);
    ctx.strokeStyle = 'rgba(255, 200, 80, 0.34)';
    ctx.lineWidth = 1;
    for (let d = -PH; d < PW; d += 9) {
      ctx.beginPath();
      ctx.moveTo(ML + d, MT + PH);
      ctx.lineTo(ML + d + PH, MT);
      ctx.moveTo(ML + d, MT);
      ctx.lineTo(ML + d + PH, MT + PH);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The 180° line, dashed with a dark halo so it reads on blue and on red, and its Type labels. */
  function drawTypeLine(ctx: CanvasRenderingContext2D, PW: number, PH: number) {
    if (boundary.length === 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ML, MT, PW, PH);
    ctx.clip();
    const pts = boundary.map((seg) => seg.map(([d, t]) => plotPoint(d, t, PW, PH)));
    for (const [width, colour, dash] of [
      [4, 'rgba(4,4,12,0.55)', []],
      [1.5, 'rgba(255,255,255,0.85)', [5, 4]],
    ] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = colour;
      ctx.setLineDash(dash as unknown as number[]);
      for (const seg of pts) {
        ctx.beginPath();
        seg.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
    }
    ctx.restore();
    // Label the longest segment once, at about a third of its length: Type II above, Type I below.
    const longest = pts.reduce((a, b) => (b.length > a.length ? b : a));
    const inside = longest.filter(
      ([x, y]) => x > ML + 40 && x < ML + PW - 40 && y > MT + 30 && y < MT + PH - 30,
    );
    if (inside.length < 4) return;
    const [x, y] = inside[Math.floor(inside.length / 3)];
    const small = PW < 480;
    ctx.font = `${small ? 10 : 11}px 'Space Mono', monospace`;
    ctx.textBaseline = 'middle';
    const chip = (text: string, cx: number, cy: number, alignRight: boolean) => {
      const w = ctx.measureText(text).width + 12;
      const h = small ? 18 : 20;
      const left = Math.min(Math.max(alignRight ? cx - w : cx, ML + 2), ML + PW - w - 2);
      const top = alignRight ? cy - h : cy;
      ctx.fillStyle = 'rgba(4,4,12,0.85)';
      ctx.fillRect(left, top, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(left + 0.5, top + 0.5, w - 1, h - 1);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.textAlign = 'left';
      ctx.fillText(text, left + 6, top + h / 2 + 0.5);
    };
    const [under, over] = typeLabels(gFamily.loops);
    chip(over, x - 6, y - 6, true);
    chip(under, x + 6, y + 6, false);
  }

  /** A reference marker: a diamond for a published optimum, a triangle for a tool's, gold for flown. */
  function drawMarker(ctx: CanvasRenderingContext2D, ref: PlanReference, x: number, y: number) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.strokeStyle = '#5070ff';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(80,112,255,0.6)';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    const s = 7;
    ctx.beginPath();
    if (ref.ref.kind === 'published-optimum') {
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
    } else if (ref.ref.kind === 'tool-optimum') {
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y + s * 0.8);
      ctx.lineTo(x - s, y + s * 0.8);
    } else {
      ctx.arc(x, y, s - 1, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fillStyle = ref.ref.kind === 'flown' ? '#ffc850' : '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#04040c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawPlot() {
    if (!canvas || !grid) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio, 2);
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#04040c';
    ctx.fillRect(0, 0, cssW, cssH);

    const PW = cssW - ML - MR;
    const PH = cssH - MT - MB;
    if (PW <= 0 || PH <= 0) return;

    if (hasNoTransfer || tooFast) drawHatch(ctx, PW, PH);
    if (tooFast) drawTooFast(ctx, PW, PH, tooFast);
    if (heatBitmap.current) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(heatBitmap.current, ML, MT, PW, PH);
    }
    drawTypeLine(ctx, PW, PH);

    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ML + 0.5, MT + 0.5, PW - 1, PH - 1);

    const cellW = PW / GRID_W;
    const cellH = PH / GRID_H;
    const drawCellHighlight = (
      cell: { i: number; j: number },
      stroke: string,
      lineWidth: number,
    ) => {
      const cx = ML + cell.i * cellW;
      const cy = MT + (GRID_H - 1 - cell.j) * cellH;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.strokeRect(cx, cy, cellW, cellH);
    };
    if (hoverCell && (!selected || hoverCell.i !== selected.i || hoverCell.j !== selected.j)) {
      drawCellHighlight(hoverCell, 'rgba(255,255,255,0.45)', 1);
    }
    // Pin marker — gold ring, drawn under the selection so the white
    // selection ring wins when the user re-selects the pinned cell.
    if (pinned && (!selected || pinned.i !== selected.i || pinned.j !== selected.j)) {
      drawCellHighlight(pinned, '#ffc850', 2);
    }
    if (exact) {
      // Exact dates sit between cells: a ring with a cross, never the cell square.
      const [ex, ey] = plotPoint(exact.dep, exact.tof, PW, PH);
      ctx.save();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex - 13, ey);
      ctx.lineTo(ex - 4, ey);
      ctx.moveTo(ex + 4, ey);
      ctx.lineTo(ex + 13, ey);
      ctx.moveTo(ex, ey - 13);
      ctx.lineTo(ex, ey - 4);
      ctx.moveTo(ex, ey + 4);
      ctx.lineTo(ex, ey + 13);
      ctx.stroke();
      ctx.restore();
    } else if (selected) drawCellHighlight(selected, '#fff', 2);
    if (pickedRef?.onChart) {
      const [rx, ry] = plotPoint(pickedRef.depDay, pickedRef.tofDays, PW, PH);
      drawMarker(ctx, pickedRef, rx, ry);
      callout = { x: rx, y: ry + canvas.offsetTop, left: rx > ML + PW * 0.55 };
    } else callout = null;

    // Axes
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = "11px 'Space Mono', monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // Six dates need about 50 px each: a phone-width plot (308 px) takes five.
    const xTicks = PW < 360 ? 4 : 5;
    for (let i = 0; i <= xTicks; i++) {
      const t = i / xTicks;
      const x = ML + t * PW;
      const d = DEP_RANGE[0] + t * (DEP_RANGE[1] - DEP_RANGE[0]);
      ctx.beginPath();
      ctx.moveTo(x, MT + PH);
      ctx.lineTo(x, MT + PH + 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.stroke();
      // The last date ends at the plot's edge: centred, half of it ran past the 18 px right margin.
      ctx.textAlign = i === xTicks ? 'right' : 'center';
      ctx.fillText(dayToShortDate(d), i === xTicks ? x + 4 : x, MT + PH + 8);
    }
    ctx.textAlign = 'center';
    ctx.font = "11px 'Space Mono', monospace";
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillText(m.plan_axis_departure_window(), ML + PW / 2, MT + PH + 26);

    // Y-axis ticks. Outer-planet grids (Jupiter, Saturn) render TOF
    // in years (per ADR-026 §Y-axis units, auto-switch threshold = 730d).
    ctx.font = "11px 'Space Mono', monospace";
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yTicks = 4;
    for (let i = 0; i <= yTicks; i++) {
      const t = i / yTicks;
      const y = MT + t * PH;
      const tof = TOF_RANGE[1] - t * (TOF_RANGE[1] - TOF_RANGE[0]);
      ctx.beginPath();
      ctx.moveTo(ML, y);
      ctx.lineTo(ML - 4, y);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.stroke();
      const label =
        TOF_AXIS_UNIT === 'years' ? `${(tof / 365.25).toFixed(0)}y` : `${tof.toFixed(0)} d`;
      ctx.fillText(label, ML - 7, y);
    }
    ctx.save();
    ctx.translate(14, MT + PH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = "11px 'Space Mono', monospace";
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      TOF_AXIS_UNIT === 'years' ? m.plan_axis_tof_label_years() : m.plan_axis_tof_label(),
      0,
      0,
    );
    ctx.restore();

    ctx.font = "11px 'Space Mono', monospace";
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const titleDest = { dest: destinationLabel(destinationId).toUpperCase() };
    const loopsTitle = { ...titleDest, family: familyLabel(gFamily).toUpperCase() };
    ctx.fillText(
      gFamily.loops > 0
        ? c3
          ? m.plan_plot_title_loops_c3(loopsTitle)
          : m.plan_plot_title_loops(loopsTitle)
        : c3
          ? m.plan_plot_title_c3(titleDest)
          : destinationId === 'moon'
            ? fitTitle(
                ctx,
                m.plan_plot_title_site({ ...titleDest, site: siteName(gSite).toUpperCase() }),
                m.plan_plot_title_site_short({ ...titleDest, site: siteName(gSite).toUpperCase() }),
                cssW - ML,
              )
            : m.plan_plot_title(titleDest),
      ML,
      6,
    );
  }

  // ─── Pointer hit-test → grid cell ────────────────────────────────
  function cellFromCanvas(clientX: number, clientY: number): { i: number; j: number } | null {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    const PW = cssW - ML - MR;
    const PH = cssH - MT - MB;
    const x = clientX - rect.left - ML;
    const y = clientY - rect.top - MT;
    if (x < 0 || y < 0 || x > PW || y > PH) return null;
    const i = Math.min(GRID_W - 1, Math.max(0, Math.floor((x / PW) * GRID_W)));
    const jVisual = Math.floor((y / PH) * GRID_H);
    const j = Math.min(GRID_H - 1, Math.max(0, GRID_H - 1 - jVisual));
    return { i, j };
  }

  // ─── Desktop pointer events ──────────────────────────────────────
  function onPointerMove(e: PointerEvent) {
    if (!grid) return;
    if (e.pointerType === 'touch') return; // Touch handled separately
    hoverCell = cellFromCanvas(e.clientX, e.clientY);
    drawPlot();
  }
  function onPointerLeave() {
    hoverCell = null;
    drawPlot();
  }
  function onClick(e: MouseEvent) {
    if (!grid) return;
    const cell = cellFromCanvas(e.clientX, e.clientY);
    if (cell) {
      selected = cell;
      exact = null;
      reportWindowSelect(cell.i);
      drawPlot();
    }
  }

  /** A DELIBERATE launch-window pick (pointer or touch). The auto-selected
   *  "cheapest viable" default and the ?dep/?tof deep-link restore deliberately
   *  do NOT call this — they aren't visitor engagement, and counting them would
   *  make plan-window-select/plan-run meaningless. */
  function reportWindowSelect(i: number): void {
    const day = depDays[i];
    const year = Number.isFinite(day) ? dayToDate(day).getFullYear() : null;
    trackPlanWindowSelect(destinationId, year);
  }

  // ─── Touch events — RFC-006 Option C magnifier ────────────────────
  // Touch & hold opens a magnifier bubble showing 5×5 cells centred on
  // the touch point at large scale. Slide to navigate, lift to select
  // the centre cell.
  function updateMagFromTouch(t: Touch) {
    if (!canvas || !grid) return;
    const rect = canvas.getBoundingClientRect();
    const cell = cellFromCanvas(t.clientX, t.clientY);
    if (!cell) {
      mag = null;
      return;
    }
    mag = {
      x: t.clientX - rect.left,
      y: t.clientY - rect.top,
      i: cell.i,
      j: cell.j,
    };
  }
  function onTouchStart(e: TouchEvent) {
    if (e.touches.length !== 1 || !grid) return;
    e.preventDefault();
    updateMagFromTouch(e.touches[0]);
  }
  function onTouchMove(e: TouchEvent) {
    if (e.touches.length !== 1 || !grid) return;
    e.preventDefault();
    updateMagFromTouch(e.touches[0]);
  }
  function onTouchEnd(e: TouchEvent) {
    if (!grid) return;
    e.preventDefault();
    if (mag) {
      selected = { i: mag.i, j: mag.j };
      exact = null;
      reportWindowSelect(mag.i);
      mag = null;
      drawPlot();
    }
  }

  // ─── Selected cell readout ───────────────────────────────────────
  // dv = what the mission burns after the parking orbit for this type (RFC-044), the cell's value.
  type Readout = { dep: string; tof: number; arr: string; dv: number };
  /** The picked dates: exact ones when set, else the selected cell's. */
  let pickedDates = $derived.by(() => {
    if (exact) return { dep: exact.dep, tof: exact.tof };
    if (!selected || depDays.length === 0) return null;
    return { dep: depDays[selected.i], tof: arrDays[selected.j] };
  });
  // Exact dates off the Moon chart's years (a deep link, a Lab link) load their own Moon decades
  // first (RFC-046): costed before, they would throw MoonNotLoaded.
  let moonTick = $state(0);
  $effect(() => {
    if (destinationId !== 'moon' || !exact) return;
    const jd0 = MOON_GRID_EPOCH_JD + exact.dep;
    void ensureMoon(jd0, jd0 + exact.tof).then(() => moonTick++, dataLoadFailed);
  });
  const moonCovers = (dep: number, tof: number): boolean => {
    void moonTick;
    return (
      moonState(MOON_GRID_EPOCH_JD + dep) !== null &&
      moonState(MOON_GRID_EPOCH_JD + dep + tof) !== null
    );
  };
  /** The mission at the picked dates: its burns, launch energy and arrival speed (RFC-044). */
  let pickedLeg = $derived(
    pickedDates &&
      chartReady &&
      (destinationId !== 'moon' || moonCovers(pickedDates.dep, pickedDates.tof))
      ? missionDv(destinationId, missionType, pickedDates.dep, pickedDates.tof, gFamily, gSite)
      : null,
  );
  /** The picked dates have no transfer (a cell or exact dates the solver cannot join). */
  let noTransfer = $derived.by(() => {
    if (pickedLeg?.limit === 'entry-speed') return false;
    if (exact) return pickedLeg !== null && !pickedLeg.feasible;
    return !!selected && !!grid && grid[selected.j][selected.i] === null;
  });
  let readout: Readout | null = $derived.by(() => {
    if (!pickedDates || !grid) return null;
    const cellDv = exact
      ? pickedLeg?.feasible
        ? pickedLeg.total
        : null
      : grid[selected!.j][selected!.i];
    if (cellDv === null) return null;
    return {
      dep: dayToLongDate(pickedDates.dep),
      tof: pickedDates.tof,
      arr: dayToLongDate(pickedDates.dep + pickedDates.tof),
      dv: cellDv,
    };
  });

  // ─── Mission Sandbox (C.7 / Concept #5) ──────────────────────────
  // Pin one cell, then click another to see the deltas. Layered onto
  // the existing porkchop UX: the pin draws as a gold ring on the
  // canvas and a compare panel surfaces ΔDEP / ΔTOF / ΔΔv vs. the
  // currently selected cell.
  let pinned = $state<{ i: number; j: number } | null>(null);

  let pinnedReadout: Readout | null = $derived.by(() => {
    if (!pinned || !grid) return null;
    const cellDv = grid[pinned.j][pinned.i];
    if (cellDv === null) return null;
    return {
      dep: dayToLongDate(depDays[pinned.i]),
      tof: arrDays[pinned.j],
      arr: dayToLongDate(depDays[pinned.i] + arrDays[pinned.j]),
      dv: cellDv,
    };
  });

  let compareDelta: { ddep: number; dtof: number; ddv: number } | null = $derived.by(() => {
    if (!pinned || !pickedDates || !readout || !pinnedReadout) return null;
    if (!exact && selected && pinned.i === selected.i && pinned.j === selected.j) return null;
    return {
      ddep: pickedDates.dep - depDays[pinned.i],
      dtof: pickedDates.tof - arrDays[pinned.j],
      ddv: readout.dv - pinnedReadout.dv,
    };
  });

  function pinSelectedCell() {
    if (selected) {
      pinned = { i: selected.i, j: selected.j };
      drawPlot();
    }
  }
  function clearPin() {
    pinned = null;
    drawPlot();
  }
  /** Format a signed number with explicit + on positives. Used by the
   * sandbox compare panel so users see direction at a glance. */
  function signed(n: number, fractionDigits = 0): string {
    const rounded = Math.abs(n) < Math.pow(10, -fractionDigits) / 2 ? 0 : n;
    const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '±';
    return `${sign}${Math.abs(rounded).toFixed(fractionDigits)}`;
  }

  /** The picked cell or dates can be flown: a transfer exists and, for a landing, it is not too fast. */
  let flyable = $derived(readout !== null && !!pickedLeg?.feasible);

  /** Who flew the fastest atmospheric entry at each body (RFC-044 decision 18). */
  const ENTRY_RECORD: Record<string, { craft: string; year: number; source: string; only?: true }> =
    {
      mars: { craft: 'Mars Pathfinder', year: 1997, source: 'Braun et al., AIAA 97-3663' },
      venus: {
        craft: 'Venera 8',
        year: 1972,
        source: 'Girija, Planetary Entry Probe Dataset (arXiv 2308.07005)',
      },
      titan: { craft: 'Huygens', year: 2005, source: 'ESA, Huygens descent timeline', only: true },
    };
  /** A landing on these dates would enter faster than any entry flown (round 2, decision 3). */
  let refusal = $derived.by(() => {
    if (!pickedDates || pickedLeg?.limit !== 'entry-speed') return null;
    const all = missionDvAll(destinationId, pickedDates.dep, pickedDates.tof, gFamily, gSite);
    const cheapest = cheapestLanding;
    return {
      dep: dayToLongDate(pickedDates.dep),
      arr: dayToLongDate(pickedDates.dep + pickedDates.tof),
      tof: pickedDates.tof,
      speed: pickedLeg.entrySpeed ?? 0,
      ceiling: ENTRY_CEILING_KMS[destinationId] ?? 0,
      record: ENTRY_RECORD[destinationId],
      flyby: all.FLYBY?.feasible ? all.FLYBY.total : null,
      orbit: all.ORBIT?.feasible ? all.ORBIT.total : null,
      cheapest,
    };
  });
  /** The cheapest landing on this chart, its cell and what it burns. */
  let cheapestLanding = $derived.by(() => {
    if (missionType !== 'LANDING' || !grid || depDays.length === 0) return null;
    let best: { i: number; j: number; v: number } | null = null;
    grid.forEach((row, j) =>
      row.forEach((v, i) => {
        if (v !== null && (!best || v < best.v)) best = { i, j, v };
      }),
    );
    if (!best) return null;
    const b = best as { i: number; j: number; v: number };
    const leg: MissionDv = missionDv(
      destinationId,
      'LANDING',
      depDays[b.i],
      arrDays[b.j],
      gFamily,
      gSite,
    );
    const orbit = missionDv(destinationId, 'ORBIT', depDays[b.i], arrDays[b.j], gFamily, gSite);
    return {
      i: b.i,
      j: b.j,
      date: dayToLongDate(depDays[b.i]),
      days: Math.round(arrDays[b.j]),
      dv: b.v,
      entry: leg.entrySpeed ?? null,
      belowOrbit: orbit.feasible && b.v < orbit.total,
    };
  });
  function goToCheapestLanding() {
    const c = cheapestLanding;
    if (!c) return;
    exact = null;
    selected = { i: c.i, j: c.j };
    drawPlot();
  }

  /** How a real mission reached a giant or Pluto: shown with the check (round 2, decision 4). */
  const STORIES: Record<
    string,
    { title: () => string; body: () => string; mission: string; name: string }
  > = {
    jupiter: {
      title: m.plan_story_juno_title,
      body: m.plan_story_juno_body,
      mission: 'juno',
      name: 'Juno',
    },
    saturn: {
      title: m.plan_story_cassini_title,
      body: m.plan_story_cassini_body,
      mission: 'cassini',
      name: 'Cassini',
    },
    uranus: {
      title: m.plan_story_voyager2_title,
      body: m.plan_story_voyager2_body,
      mission: 'voyager-2',
      name: 'Voyager 2',
    },
    neptune: {
      title: m.plan_story_voyager2_title,
      body: m.plan_story_voyager2_body,
      mission: 'voyager-2',
      name: 'Voyager 2',
    },
    pluto: {
      title: m.plan_story_newhorizons_title,
      body: m.plan_story_newhorizons_body,
      mission: 'new-horizons',
      name: 'New Horizons',
    },
  };
  let story = $derived(STORIES[destinationId] ?? null);

  /** URL-encode a dep/tof day value. The geocentric Moon grid's rows are ~0.1 d
   *  apart on the [3, 14] d band, so integer rounding would snap a selected
   *  cell to a different transfer on reload / on the /fly handoff (review fix).
   *  Heliocentric grids are ~10 d/row, so integers are lossless there. */
  function planCoord(v: number): string {
    return isGeoDestination ? v.toFixed(2) : String(Math.round(v));
  }

  function flyMission() {
    if (!flyable || !pickedDates) return;
    goto(flyHref(pickedDates, chosenKey, payloadMass));
  }

  /** /fly for these dates, with the destination and mission type so /fly builds the right outbound
   *  arc. Mars stays the default destination if omitted; dep/tof are required for other
   *  destinations (ADR-026 §FLY-button experience). */
  function flyHref(
    dates: { dep: number; tof: number },
    rocketKey: string | null,
    mass: number | null,
    fam: LoopFamily = gFamily,
  ): string {
    const params = new URLSearchParams();
    if (destinationId !== 'mars') params.set('dest', destinationId);
    params.set('type', missionType.toLowerCase());
    // The rocket the check chose: /fly flies that launcher, named with this payload.
    const rocketId = ESCAPE_CURVES.find((c) => c.key === rocketKey)?.rocketId;
    if (rocketId) params.set('rocket', rocketId);
    if (mass) params.set('mass', String(Math.round(mass)));
    params.set('dep', String(Math.round(dates.dep)));
    params.set('tof', String(Math.round(dates.tof)));
    setFamilyParams(params, fam);
    if (destinationId === 'moon' && gSite !== DEFAULT_MOON_SITE) params.set('site', gSite);
    return localHref(`/fly?${params.toString()}`);
  }

  // ─── Reference rows (the References tab) ─────────────────────────
  function pickReference(row: PlanReference) {
    pickedKey = pickedKey === row.key ? null : row.key;
    drawPlot();
  }
  function useReference(row: PlanReference) {
    exact = { dep: row.depDay, tof: row.tofDays, label: referenceTitle(row) };
    selected = nearestCell(row.depDay, row.tofDays);
    pickedKey = row.key;
    panelTab = 'window';
    reportWindowSelect(selected.i);
    drawPlot();
  }
  function flyReference(row: PlanReference) {
    // Straight to /fly: changing the selection here would queue /plan's own URL update after it.
    const rowFamily: LoopFamily = row.ref.loops
      ? { loops: row.ref.loops, branch: row.ref.branch ?? 'lower' }
      : NO_LOOPS;
    const t = missionDv(destinationId, missionType, row.depDay, row.tofDays, rowFamily, gSite);
    if (!t.feasible) return;
    const mass = payloadMass;
    const rocketKey =
      t.c3 != null && mass
        ? userPickedRocket && chosenCurve && canLift(chosenCurve, t.c3, mass) === 'can'
          ? chosenKey
          : chooseRocket(t.c3, mass, defaultMass?.vehicle ?? '')
        : null;
    goto(flyHref({ dep: row.depDay, tof: row.tofDays }, rocketKey, mass, rowFamily));
  }
  function nearestCell(dep: number, tof: number): { i: number; j: number } {
    const fi = ((dep - DEP_RANGE[0]) / (DEP_RANGE[1] - DEP_RANGE[0])) * (GRID_W - 1);
    const fj = ((tof - TOF_RANGE[0]) / (TOF_RANGE[1] - TOF_RANGE[0])) * (GRID_H - 1);
    return {
      i: Math.min(GRID_W - 1, Math.max(0, Math.round(fi))),
      j: Math.min(GRID_H - 1, Math.max(0, Math.round(fj))),
    };
  }
  function snapToGrid() {
    exact = null;
    drawPlot();
  }
  function setView(v: 'dv' | 'c3') {
    view = v;
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      // Private mode or blocked storage: the URL still carries the view.
    }
  }

  // ─── Magnifier render (separate canvas overlay) ──────────────────
  let magCanvas: HTMLCanvasElement | undefined = $state();

  function drawMag() {
    if (!magCanvas || !mag || !grid) return;
    const ctx = magCanvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio, 2);
    const sz = MAG_RADIUS * 2;
    magCanvas.width = Math.floor(sz * dpr);
    magCanvas.height = Math.floor(sz * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, sz, sz);

    // Circular clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(MAG_RADIUS, MAG_RADIUS, MAG_RADIUS, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#04040c';
    ctx.fillRect(0, 0, sz, sz);

    const halfWindow = Math.floor(MAG_GRID / 2);
    const cellSize = sz / MAG_GRID;
    for (let dy = -halfWindow; dy <= halfWindow; dy++) {
      for (let dx = -halfWindow; dx <= halfWindow; dx++) {
        const i = mag.i + dx;
        const j = mag.j - dy; // Flip so dy positive = visually up
        if (i < 0 || i >= GRID_W || j < 0 || j >= GRID_H) continue;
        const dv = grid[j][i];
        ctx.fillStyle =
          dv === null ? '#14141e' : dvToCss(dv, DV_COLOR_RANGE?.[0], DV_COLOR_RANGE?.[1]);
        ctx.fillRect(
          (dx + halfWindow) * cellSize,
          (dy + halfWindow) * cellSize,
          cellSize + 1,
          cellSize + 1,
        );
      }
    }

    // Centre crosshair (the cell that will be selected on lift)
    const cx = MAG_RADIUS;
    const cy = MAG_RADIUS;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - cellSize / 2, cy - cellSize / 2, cellSize, cellSize);

    ctx.restore();

    // Outer ring
    ctx.strokeStyle = 'rgba(80,112,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(MAG_RADIUS, MAG_RADIUS, MAG_RADIUS - 1, 0, Math.PI * 2);
    ctx.stroke();

    // Δv label inside the magnifier
    const dv = grid[mag.j][mag.i];
    ctx.font = "bold 11px 'Space Mono', monospace";
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 4;
    ctx.fillText(
      dv === null ? '—' : m.mp_flight_unit_kms({ value: dv.toFixed(1) }),
      MAG_RADIUS,
      sz - 10,
    );
  }

  $effect(() => {
    if (mag) drawMag();
  });

  // Rebuild the heatmap bitmap whenever the active grid swaps.
  // Reading `activeGrid` here makes the effect react to destination changes.
  $effect(() => {
    const field = c3 ?? grid;
    const range = colourRange;
    if (field) void buildHeatmapBitmap(field, range).then(() => drawPlot());
  });
  // The overlays (180° line, picked reference) arrive after the grid: redraw when they change.
  $effect(() => {
    void boundary;
    void pickedRef;
    void exact;
    untrack(() => drawPlot());
  });

  // Re-load the grid whenever destinationId changes (post-mount + on
  // URL changes via applyUrlFilters). $effect handles the initial load
  // too — destinationId is initialised from the URL at script setup.
  $effect(() => {
    void loadGrid(
      destinationId,
      hasLoops(destinationId) ? family : NO_LOOPS,
      destinationId === 'moon' ? site : DEFAULT_MOON_SITE,
    );
  });

  // Re-sync from URL on back/forward navigation per the /missions pattern.
  $effect(() => {
    applyUrlFilters(page.url);
  });

  onMount(() => {
    if (!page.url.searchParams.has('view')) {
      try {
        if (localStorage.getItem(VIEW_KEY) === 'c3') view = 'c3';
      } catch {
        // Storage unavailable: ∆v stays the default.
      }
    }
    applyUrlFilters(page.url);

    getRockets(localeFromPage(page))
      .then((list) => {
        rocketList = list;
        const asked = pendingRocketDeepLink;
        pendingRocketDeepLink = null;
        if (!asked) return;
        // A row key, or a fleet rocket with a row: chosen. A rocket not in the check: named.
        const row =
          ESCAPE_CURVES.find((c) => c.key === asked) ??
          ESCAPE_CURVES.find((c) => c.rocketId === asked);
        if (row) {
          chosenKey = row.key;
          userPickedRocket = true;
        } else if (list.some((r) => r.id === asked)) askedOtherRocket = asked;
      })
      .catch(dataLoadFailed);

    const onResize = () => drawPlot();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
    };
  });

  onDestroy(() => {
    heatBitmap.dispose();
  });
</script>

<svelte:head>
  <title>{m.plan_page_title()}</title>
  <meta name="description" content={metaDescription(m.landing_card_plan_desc())} />
</svelte:head>
<VisuallyHiddenH1 title={m.plan_page_title()} />

<div class="plan" class:sheet-open={sheetOpen} style:--plan-sheet-peek="{sheetPeek}px">
  <div class="plot-area">
    <!-- Destination + mission-type selectors (v0.1.6 / ADR-026 §URL contract).
         Sits between the nav bar and the porkchop canvas. Mobile collapses
         the row below 768px (see CSS) so the canvas stays the focal point. -->
    <div class="selector-bar" data-audio-stage="plan-selector-bar">
      <label class="dest-label">
        <span class="selector-key">{m.plan_label_destination()}</span>
        <select
          bind:value={destinationId}
          onchange={() => setDestination(destinationId)}
          class="plan-select dest-select"
        >
          {#each PLAN_DESTINATION_GROUPS as grp (grp.id)}
            <optgroup label={GROUP_LABEL[grp.id]()}>
              {#each grp.members as destOpt (destOpt)}
                <option value={destOpt}>{destinationLabel(destOpt)}</option>
              {/each}
            </optgroup>
          {/each}
        </select>
      </label>
      <ChipGroup role="radiogroup" label={m.plan_label_mission_type()}>
        <Chip
          kind="choice"
          active={missionType === 'ORBIT' && isOrbitAvailable}
          disabled={!isOrbitAvailable}
          onclick={() => setMissionType('ORBIT')}
        >
          {m.plan_mission_type_orbit()}
        </Chip>
        <Chip
          kind="choice"
          active={missionType === 'LANDING' && isLandingAvailable}
          disabled={!isLandingAvailable}
          title={!isLandingAvailable ? m.plan_mission_type_disabled_flyby_only() : ''}
          onclick={() => setMissionType('LANDING')}
        >
          {m.plan_mission_type_landing()}
        </Chip>
        <Chip
          kind="choice"
          active={missionType === 'FLYBY' && isFlybyAvailable}
          disabled={!isFlybyAvailable}
          onclick={() => setMissionType('FLYBY')}
        >
          {m.plan_mission_type_flyby()}
        </Chip>
      </ChipGroup>
      {#if hasLoops(destinationId)}
        <!-- Loops round the Sun first (RFC-045, decision 8): the single-revolution chart by default. -->
        <div class="loops-row" data-testid="plan-loops">
          <span class="selector-key" aria-hidden="true">{m.plan_loops_label()}</span>
          <ChipGroup role="radiogroup" label={m.plan_loops_aria()}>
            {#each [0, 1, 2] as const as n (n)}
              <Chip
                kind="choice"
                active={family.loops === n}
                data-testid="plan-loops-{n}"
                onclick={() => setFamily(n === 0 ? NO_LOOPS : { loops: n, branch: family.branch })}
                >{n}</Chip
              >
            {/each}
          </ChipGroup>
          {#if family.loops > 0}
            <ChipGroup role="radiogroup" label={m.plan_loops_branch_aria()}>
              <Chip
                kind="choice"
                active={family.branch === 'lower'}
                data-testid="plan-branch-lower"
                onclick={() => setFamily({ loops: family.loops, branch: 'lower' })}
                >{m.plan_loops_lower()}</Chip
              >
              <Chip
                kind="choice"
                active={family.branch === 'higher'}
                data-testid="plan-branch-higher"
                onclick={() => setFamily({ loops: family.loops, branch: 'higher' })}
                >{m.plan_loops_higher()}</Chip
              >
            </ChipGroup>
          {/if}
        </div>
      {/if}
      {#if destinationId === 'moon'}
        <!-- The Moon chart's launch site (RFC-046 round 1): its own row on a phone; on a short
             landscape phone in this row after FLYBY, unlabelled. -->
        <div class="site-row" data-testid="plan-site">
          <span class="selector-key" aria-hidden="true">{m.plan_site_label()}</span>
          <select
            class="plan-select site-select"
            aria-label={m.plan_site_label()}
            data-testid="plan-site-select"
            value={site}
            onchange={(e) => setSite(parseMoonSite((e.currentTarget as HTMLSelectElement).value))}
          >
            {#each MOON_SITE_IDS as id (id)}
              <option value={id}>{siteOption(id, locale)}</option>
            {/each}
          </select>
        </div>
      {/if}
    </div>
    <div class="chart-bar" data-testid="plan-chart-bar">
      {#if hasC3View}
        <ChipGroup role="radiogroup" label={m.plan_colour_by()}>
          <Chip
            kind="choice"
            active={view === 'dv'}
            data-testid="plan-view-dv"
            onclick={() => setView('dv')}>{m.plan_view_dv()}</Chip
          >
          <Chip
            kind="choice"
            active={view === 'c3'}
            data-testid="plan-view-c3"
            onclick={() => setView('c3')}>{m.plan_view_c3()}</Chip
          >
        </ChipGroup>
      {/if}
      {#if hasLoops(destinationId)}
        <!-- A short landscape phone has no room for five chips: one select (round 1, decision 8). -->
        <select
          class="plan-select family-select"
          aria-label={m.plan_loops_aria()}
          data-testid="plan-family-select"
          value={familyKey(family)}
          onchange={(e) => {
            const key = (e.currentTarget as HTMLSelectElement).value;
            setFamily(LOOP_FAMILIES.find((f) => familyKey(f) === key) ?? NO_LOOPS);
          }}
        >
          {#each [NO_LOOPS, ...LOOP_FAMILIES] as f (familyKey(f))}
            <option value={familyKey(f)}>{familyLabel(f)}</option>
          {/each}
        </select>
      {/if}
      <div class="chart-legend">
        <!-- a3-keep: data colour (the heat map's own ramp, src/lib/porkchop.ts) -->
        <span class="legend-ramp" aria-hidden="true" style="background: {legend.gradient}"></span>
        <span class="legend-text" dir="ltr">{legend.ticks[0]}–{legend.ticks.at(-1)}</span>
        <span class="legend-text legend-desc">{c3 ? m.plan_legend_c3() : m.plan_legend_dv()}</span>
        {#if hasNoTransfer}
          <span class="legend-hatch" aria-hidden="true"></span>
          <span class="legend-text"
            >{gFamily.loops > 0
              ? m.plan_legend_no_loops({ loops: gFamily.loops })
              : m.plan_legend_no_transfer()}</span
          >
        {/if}
        {#if tooFast}
          <span class="legend-hatch too-fast" aria-hidden="true"></span>
          <span class="legend-text" data-testid="plan-legend-too-fast"
            >{m.plan_legend_too_fast()}</span
          >
        {/if}
      </div>
      <p class="chart-credit" data-testid="plan-credit">
        {m.plan_credit_orbits()}
        <a href={localHref('/credits#src-data-catalogues')}>NASA JPL</a>
        {#if refGroups.length}
          <span aria-hidden="true">·</span>
          {m.plan_credit_references()}
          {#each refGroups as g, k (g.id)}
            {#if k > 0}<span aria-hidden="true">·</span>{/if}
            <a href={localHref('/credits#src-data-catalogues')}>{CREDIT_NAME[g.id]}</a>
          {/each}
        {/if}
      </p>
    </div>
    <canvas
      class="porkchop"
      data-audio-stage="porkchop-plot"
      bind:this={canvas}
      onpointermove={onPointerMove}
      onpointerleave={onPointerLeave}
      onclick={onClick}
      ontouchstart={onTouchStart}
      ontouchmove={onTouchMove}
      ontouchend={onTouchEnd}
      ontouchcancel={onTouchEnd}
      aria-label={m.plan_canvas_label({ dest: destinationLabel(destinationId) })}
    ></canvas>
    <!-- Phase 36 (#342) — touch affordance hint. The magnifier opens
         on touch+hold but the gesture is invisible; surface a small
         hint badge on touch devices when no cell is selected (mag is
         null). Auto-fades once the user has held — the hint stays out
         of the visual the moment it's been understood. Visible only
         on (hover: none) devices via CSS. -->
    {#if !mag}
      <p class="touch-hint" aria-hidden="true">{m.plan_touch_hint()}</p>
    {/if}

    {#if callout && pickedRef}
      {@const c = pickedRef.compared[0]}
      <div
        class="ref-callout"
        class:left={callout.left}
        style:left="{callout.x}px"
        style:top="{callout.y}px"
        aria-live="polite"
        data-testid="plan-ref-callout"
      >
        <span class="callout-title">{referenceTitle(pickedRef)}</span>
        {#if c}
          <span class="callout-value" dir="ltr"
            >{c.quantity === 'c3' ? 'C3' : 'v∞'}
            {formatRefValue(c.theirs, locale)} · {m.plan_refs_col_orrery()}
            {formatRefValue(c.ours, locale)} ({formatDelta(c.deltaPct, locale)})</span
          >
        {/if}
        <button
          type="button"
          class="callout-close"
          aria-label={m.plan_refs_close()}
          onclick={() => pickReference(pickedRef!)}>×</button
        >
      </div>
    {/if}

    {#if mag}
      <canvas
        class="magnifier"
        bind:this={magCanvas}
        style:left="{mag.x - MAG_RADIUS}px"
        style:top="{mag.y - MAG_RADIUS - 90}px"
        style:width="{MAG_RADIUS * 2}px"
        style:height="{MAG_RADIUS * 2}px"
        aria-hidden="true"
      ></canvas>
    {/if}

    {#if computing}
      <div class="loading" role="status" aria-live="polite">
        <div class="loading-title">{m.plan_loading_title()}</div>
        <div class="loading-bar">
          <div class="loading-fill" style:width="{progress * 100}%"></div>
        </div>
        <div class="loading-pct">{Math.round(progress * 100)}%</div>
      </div>
    {:else if loadFailed}
      <div class="load-banner" role="alert">{m.plan_load_failed()}</div>
    {/if}
  </div>

  <aside
    class="right-panel"
    class:collapsed={!sheetOpen}
    bind:this={sheetEl}
    aria-label={m.plan_panel_label()}
  >
    <!-- Phone only: the sheet's handle; the picked window when there is one. -->
    <button
      type="button"
      class="sheet-handle"
      aria-expanded={sheetOpen}
      aria-label={m.plan_panel_label()}
      data-testid="plan-sheet-handle"
      onclick={() => (sheetOpen = !sheetOpen)}
    >
      <span class="sheet-grip" aria-hidden="true"></span>
      {#if readout}
        <span class="sheet-summary">
          <span>{readout.dep} → {readout.arr}</span>
          <span>{m.plan_transit_days({ count: readout.tof.toFixed(0) })}</span>
          {#if chosenCurve}<span class="sheet-rocket"
              ><span class="sheet-ok" aria-hidden="true">✓</span> {rocketName(chosenCurve)}</span
            >{/if}
          <span class="sheet-dv">{m.mp_flight_unit_kms({ value: readout.dv.toFixed(2) })}</span>
        </span>
      {:else}
        <span class="sheet-summary">
          <span class="sheet-empty-title">{m.plan_empty_title()}</span>
          <span class="sheet-empty-hint">{m.plan_empty_hint_mobile()}</span>
        </span>
      {/if}
      <span class="sheet-caret" aria-hidden="true">{sheetOpen ? '▾' : '▴'}</span>
    </button>
    <PanelTabRow
      tabs={[
        { id: 'window', label: m.plan_tab_window(), testid: 'plan-tab-window' },
        {
          id: 'refs',
          label: `${m.plan_tab_references()} · ${refRows.length}`,
          testid: 'plan-tab-refs',
        },
      ]}
      bind:active={panelTab}
      rowClass="plan-tabs"
      buttonClass="plan-tab"
      idPrefix="plan"
    />
    <div
      id="plan-tabpanel"
      class="plan-tabpanel"
      role="tabpanel"
      aria-labelledby="plan-tab-{panelTab}"
    >
      {#if panelTab === 'refs'}
        <div class="refs-panel">
          <PlanReferences
            groups={refGroups}
            dest={destinationLabel(destinationId)}
            {locale}
            {pickedKey}
            onPick={pickReference}
            onUse={useReference}
            onFly={flyReference}
            onShowMars={() => goto(localizeHref(localHref('/plan')))}
            emptyBody={isGeoDestination
              ? m.plan_refs_empty_body_moon()
              : isMoonMissionDestination
                ? m.plan_refs_empty_body_moons({
                    host: destinationLabel(chartBody(destinationId)?.id as PlanDestinationId),
                  })
                : undefined}
          />
        </div>
      {:else}
        <!-- Educational primer. Collapsible <details> so the porkchop is
         interpretable on first paint (open by default) but auto-folds
         on cell-selection to free vertical space for rocket + mission
         details. User can manually expand at any time. -->
        <details class="explainer" bind:open={explainerOpen}>
          <summary>
            <span class="explainer-title">{m.plan_explainer_title()}</span>
          </summary>
          <p class="explainer-intro">
            {m.plan_explainer_intro()}<ScienceChip
              tab="porkchop"
              section="what-is-a-porkchop"
              label={m.chip_label_what_is_a_porkchop()}
            />
          </p>
          <dl class="explainer-list">
            <dt>
              {m.plan_explainer_x_axis()}<ScienceChip
                tab="porkchop"
                section="departure-axis"
                label={m.chip_label_departure_axis()}
              />
            </dt>
            <dd>{m.plan_explainer_x_desc()}</dd>
            <dt>
              {m.plan_explainer_y_axis()}<ScienceChip
                tab="porkchop"
                section="tof-axis"
                label={m.chip_label_tof_axis()}
              />
            </dt>
            <dd>
              {TOF_AXIS_UNIT === 'years'
                ? m.plan_explainer_y_desc_years()
                : m.plan_explainer_y_desc()}
            </dd>
            <dt>
              {m.plan_explainer_color()}<ScienceChip
                tab="porkchop"
                section="dv-heatmap"
                label={m.chip_label_dv_heatmap()}
              /><ScienceChip tab="porkchop" section="contour-reading" />
            </dt>
            <dd>
              {m.plan_explainer_color_desc()}
              <!-- a3-keep: data colour (the porkchop heat map's own ramp, src/lib/porkchop.ts) -->
              <div class="color-bar" aria-hidden="true" style="background: {dvKey.gradient}"></div>
              <div class="color-bar-labels" aria-hidden="true">
                {#each dvKey.ticks as tick, i (i)}
                  <span
                    >{i === dvKey.ticks.length - 1
                      ? m.mp_flight_unit_kms({ value: tick })
                      : tick}</span
                  >
                {/each}
              </div>
            </dd>
            {#if isMoonMissionDestination}
              <dt>{m.plan_explainer_moon_title()}</dt>
              <dd>{m.plan_explainer_moon()}</dd>
            {/if}
            {#if boundary.length > 0}
              <dt>
                {m.plan_type_ii()} / {m.plan_type_i()}<ScienceChip
                  tab="porkchop"
                  section="contour-reading"
                  label={m.chip_label_contour_reading()}
                />
              </dt>
              <dd>{m.plan_explainer_ridge()}</dd>
            {/if}
            <dt>
              {m.plan_explainer_how_to()}<ScienceChip tab="porkchop" section="viability" />
            </dt>
            <dd>{m.plan_explainer_how_to_desc()}</dd>
          </dl>
        </details>
        <hr class="panel-divider" aria-hidden="true" />

        {#if refusal}
          <div class="readout-grid">
            <div class="cell">
              <span class="label">{m.plan_label_departure()}</span>
              <span class="value">{refusal.dep}</span>
            </div>
            <div class="cell">
              <span class="label">{m.plan_label_arrival()}</span>
              <span class="value">{refusal.arr}</span>
            </div>
            <div class="cell">
              <span class="label">{m.plan_label_transit()}</span>
              <span class="value">{m.plan_transit_days({ count: refusal.tof.toFixed(0) })}</span>
            </div>
          </div>
          <div class="refuse" role="note" data-testid="plan-refuse-entry">
            <span class="refuse-title">{m.plan_refuse_entry_title()}</span>
            <span class="refuse-body"
              >{(refusal.record?.only ? m.plan_refuse_entry_body_only : m.plan_refuse_entry_body)({
                body: destinationLabel(destinationId),
                speed: formatNumber(refusal.speed, locale, 2),
                ceiling: formatNumber(refusal.ceiling, locale, 2),
                craft: refusal.record?.craft ?? '',
                year: refusal.record?.year ?? '',
              })}</span
            >
            {#if refusal.record}
              <span class="refuse-source"
                >{m.plan_refuse_entry_source({ source: refusal.record.source })}</span
              >
            {/if}
          </div>
          <div class="refuse-same">
            <span class="refuse-label">{m.plan_refuse_same_dates()}</span>
            {#if refusal.flyby != null}
              <div class="refuse-row">
                <span>{m.plan_mission_type_flyby()}</span>
                <span class="refuse-dv"
                  >{m.mp_flight_unit_kms({ value: refusal.flyby.toFixed(2) })}</span
                >
                <button type="button" class="refuse-show" onclick={() => setMissionType('FLYBY')}
                  >{m.plan_refuse_show()}</button
                >
              </div>
            {/if}
            {#if refusal.orbit != null}
              <div class="refuse-row">
                <span>{m.plan_mission_type_orbit()}</span>
                <span class="refuse-dv"
                  >{m.mp_flight_unit_kms({ value: refusal.orbit.toFixed(2) })}</span
                >
                <button type="button" class="refuse-show" onclick={() => setMissionType('ORBIT')}
                  >{m.plan_refuse_show()}</button
                >
              </div>
            {/if}
          </div>
          {#if refusal.cheapest}
            <div class="refuse-same">
              <span class="refuse-label">{m.plan_refuse_cheapest_title()}</span>
              <p class="refuse-text">
                {m.plan_refuse_cheapest_body({
                  date: refusal.cheapest.date,
                  days: refusal.cheapest.days,
                  dv: formatNumber(refusal.cheapest.dv, locale, 2),
                  entry: formatNumber(refusal.cheapest.entry ?? 0, locale, 1),
                })}{#if refusal.cheapest.belowOrbit}
                  {` ${m.plan_refuse_air_note()}`}{/if}
              </p>
            </div>
            <Chip kind="action" class="plan-fly" onclick={goToCheapestLanding}>
              {m.plan_refuse_cta({ date: refusal.cheapest.date })}
            </Chip>
          {/if}
        {:else if !readout}
          <div class="empty">
            {#if noTransfer}
              <p class="empty-hint" data-testid="plan-no-transfer">{m.plan_no_transfer()}</p>
            {/if}
            <div class="empty-title">{m.plan_empty_title()}</div>
            <p class="empty-hint">{m.plan_empty_hint_desktop()}</p>
            <p class="empty-hint">{m.plan_empty_hint_mobile()}</p>
          </div>
        {:else}
          <!-- Readout 4-up grid (J.5): DEP / ARR / TRANSIT / ∆V REQUIRED
           in a 2×2 layout so the panel doesn't spill below the
           viewport on small screens — keeps FLY MISSION button in
           reach without scroll once a vehicle's selected. -->
          {#if exact}
            <div class="exact-banner" data-testid="plan-exact">
              <span class="exact-title"
                >{exact.label
                  ? m.plan_exact_banner({ label: exact.label })
                  : m.plan_exact_banner_url()}</span
              >
              <span class="exact-note">{m.plan_exact_note()}</span>
              <button type="button" class="exact-snap" onclick={snapToGrid}
                >{m.plan_exact_snap()}</button
              >
            </div>
          {/if}
          <div class="readout-grid">
            <div class="cell">
              <span class="label">{m.plan_label_departure()}</span>
              <span class="value">{readout.dep}</span>
            </div>
            <div class="cell">
              <span class="label">{m.plan_label_arrival()}</span>
              <span class="value">{readout.arr}</span>
            </div>
            <div class="cell">
              <span class="label">{m.plan_label_transit()}</span>
              <span class="value">{m.plan_transit_days({ count: readout.tof.toFixed(0) })}</span>
            </div>
          </div>

          {#if pickedLeg?.feasible}
            <PlanBurns
              mission={pickedLeg}
              destId={destinationId}
              destName={destinationLabel(destinationId)}
              {locale}
              sameBurns={pickedLeg.burns.some((b) => b.kind === 'rendezvous')}
            />
          {/if}

          {#if pickedLeg?.feasible && pickedLeg.c3 != null}
            <PlanRocketCheck
              c3={pickedLeg.c3}
              {locale}
              mass={payloadMass}
              massNote={typedMass || !defaultMass
                ? typedMass
                  ? ''
                  : m.plan_rocket_mass_none()
                : defaultMass.note}
              chosen={chosenKey}
              others={otherRockets}
              askedOther={askedOtherRocket}
              onmass={(kg) => {
                typedMass = kg;
                pushFiltersToUrl();
              }}
              onchoose={(key) => {
                chosenKey = key;
                userPickedRocket = true;
                pushFiltersToUrl();
              }}
            />
          {/if}

          {#if chosenCurve && ROCKET_FLEET_ID[chosenCurve.rocketId]}
            <a
              class="rocket-link fleet-link"
              href={localHref(`/fleet?id=${ROCKET_FLEET_ID[chosenCurve.rocketId]}`)}
              >{m.plan_view_in_fleet({ label: rocketName(chosenCurve) })} →</a
            >
          {/if}

          {#if story}
            <div class="story" data-testid="plan-story">
              <span class="story-title">{story.title()}</span>
              <p class="story-body">
                {story.body()}
                <a href={localHref(`/fly?mission=${story.mission}`)}
                  >{m.plan_story_link({ mission: story.name })}</a
                >
              </p>
            </div>
          {:else if (GRAVITY_ASSIST_CAVEAT_DESTINATIONS as readonly string[]).includes(destinationId)}
            <p class="gravity-caveat">{m.plan_gravity_assist_caveat()}</p>
          {/if}
          <!-- Mission Sandbox (C.7): pin a cell, then click another to see
           the deltas. The pin draws as a gold ring on the canvas. -->
          <div class="sandbox" data-testid="plan-sandbox">
            {#if pinned && pinnedReadout}
              <div class="sandbox-pinned">
                <span class="sandbox-eyebrow">{m.plan_sandbox_pinned()}</span>
                <span class="sandbox-pin-summary">
                  {pinnedReadout.dep} · {m.plan_transit_days({
                    count: pinnedReadout.tof.toFixed(0),
                  })} · {m.mp_flight_unit_kms({ value: pinnedReadout.dv.toFixed(2) })}
                </span>
                <Chip kind="action" quiet onclick={clearPin}>{m.plan_sandbox_clear()}</Chip>
              </div>
              {#if compareDelta}
                <dl class="sandbox-compare" data-testid="plan-sandbox-compare">
                  <div class="sandbox-row">
                    <dt>{m.plan_sandbox_d_dep()}</dt>
                    <dd>{m.plan_sandbox_days({ value: signed(compareDelta.ddep) })}</dd>
                  </div>
                  <div class="sandbox-row">
                    <dt>{m.plan_sandbox_d_tof()}</dt>
                    <dd>{m.plan_sandbox_days({ value: signed(compareDelta.dtof) })}</dd>
                  </div>
                  <div class="sandbox-row strong" class:cheaper={compareDelta.ddv < 0}>
                    <dt>{m.plan_sandbox_d_dv()}</dt>
                    <dd>
                      {m.plan_sandbox_kms({ value: signed(compareDelta.ddv, 2) })}
                      <span class="sandbox-tag">
                        {compareDelta.ddv < 0
                          ? m.plan_sandbox_cheaper()
                          : compareDelta.ddv > 0
                            ? m.plan_sandbox_costlier()
                            : ''}
                      </span>
                    </dd>
                  </div>
                </dl>
              {/if}
            {:else}
              <Chip kind="action" data-testid="plan-sandbox-pin" onclick={pinSelectedCell}>
                {m.plan_sandbox_pin_button()}
              </Chip>
              <p class="sandbox-hint">{m.plan_sandbox_pin_hint()}</p>
            {/if}
          </div>

          <!-- The one chip (UXD-014, plan L30/L31): the same action chip and trajectory-arc glyph as
           the mission panel's Fly. Full width in the summary column. -->
          <Chip
            kind="action"
            class={chosenCurve ? 'plan-fly' : 'plan-fly secondary'}
            disabled={!flyable}
            onclick={flyMission}
          >
            {#snippet icon()}<TrajectoryArrowIcon />{/snippet}
            {chosenCurve
              ? m.plan_fly_on({ rocket: rocketName(chosenCurve) })
              : m.plan_fly_no_rocket()}
          </Chip>
        {/if}
      {/if}
    </div>
  </aside>
</div>

<!-- Unified Science Lens panel — lens story only on /plan (no layer
     toggles meaningful for the porkchop view). -->
<ScienceLayersPanel
  body={m.plan_lens_body()}
  title={m.plan_porkchop_title()}
  tab="porkchop"
  section="what-is-a-porkchop"
/>

<style>
  .plan {
    position: absolute;
    inset: var(--nav-height) 0 0 0;
    display: grid;
    overflow: hidden;
  }
  @media (min-width: 768px) {
    .plan {
      grid-template-columns: 1fr 314px;
    }
  }
  @media (max-width: 767px) {
    .plan {
      grid-template-rows: 1fr auto;
    }
  }

  .plot-area {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .selector-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    padding: 10px 14px;
    background: rgba(8, 10, 22, 0.6);
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    flex: 0 0 auto;
  }
  .dest-label {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
  }
  .selector-key {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: var(--color-text-label);
    font-weight: 700;
  }
  /* Sized with the chips beside it, as the /fleet and /missions toolbar select (BrowseToolbar). */
  .plan-select {
    min-block-size: 30px;
    padding: 0 12px;
    background: var(--color-chip-glass);
    color: var(--color-chip-text);
    border: 1px solid var(--color-chip-edge);
    border-radius: 4px;
    font-family: var(--font-mono);
    font-size: var(--size-label);
    font-weight: 700;
    letter-spacing: 1px;
    text-transform: uppercase;
    cursor: pointer;
  }
  @media (pointer: coarse) {
    .plan-select {
      min-block-size: 44px;
    }
  }
  .plan-select:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 1px;
  }
  @media (max-width: 767px) {
    .selector-bar {
      gap: 8px;
      padding: 8px 12px;
    }
  }

  .porkchop {
    width: 100%;
    height: 100%;
    display: block;
    cursor: crosshair;
    touch-action: none;
    flex: 1 1 auto;
    min-height: 0;
  }
  /* When the science lens is on, its top-anchored strip (mobile) overlays the
     top of the porkchop canvas — which draws its "PORKCHOP · EARTH → MARS"
     title there. Push the canvas below the collapsed strip so the title clears
     it. Fixed offset (not the dynamic --science-lens-height) so expanding the
     lens overlays the plot rather than resizing / redrawing the canvas.
     Desktop lens is centered + narrow and doesn't sit on the plot. */
  @media (max-width: 600px) {
    :global([data-science-lens='on']) .porkchop {
      margin-top: 60px;
    }
  }
  /* ─── Chart bar: colour switch, legend, credit (RFC-043 §6.1) ─── */
  .chart-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    padding: 6px 14px;
    flex: 0 0 auto;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: var(--color-text-label);
  }
  .chart-legend {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .legend-ramp {
    width: 96px;
    height: 8px;
    border-radius: 1px;
  }
  .legend-hatch {
    width: 14px;
    height: 10px;
    background: repeating-linear-gradient(-45deg, #14141e 0 3px, rgba(255, 255, 255, 0.3) 3px 4px);
  }
  .chart-credit {
    margin: 0 0 0 auto;
    color: rgba(255, 255, 255, 0.85);
    line-height: 1.6;
  }
  .chart-credit span {
    margin: 0 0.4em;
  }
  .chart-credit a {
    color: var(--color-state);
    text-underline-offset: 3px;
  }

  /* ─── The picked reference's callout ─── */
  .ref-callout {
    position: absolute;
    z-index: 4;
    transform: translate(20px, -50%);
    display: flex;
    flex-direction: column;
    gap: 3px;
    max-width: min(320px, 70vw);
    padding: 8px 34px 8px 10px;
    background: rgba(4, 4, 12, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: rgba(255, 255, 255, 0.85);
    pointer-events: auto;
  }
  .ref-callout.left {
    transform: translate(calc(-100% - 20px), -50%);
  }
  .callout-title {
    color: #fff;
  }
  .callout-close {
    position: absolute;
    top: 0;
    right: 0;
    width: 32px;
    height: 32px;
    font-size: 16px;
    color: var(--color-text-label);
    background: none;
    border: 0;
    cursor: pointer;
  }
  .callout-close:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }

  /* ─── Window / References tabs ─── */
  .right-panel :global(.plan-tabs) {
    display: flex;
    flex-shrink: 0;
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 4px;
    overflow: hidden;
  }
  .right-panel :global(.plan-tab) {
    flex: 1 1 0;
    min-height: 40px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--color-text-label);
    background: none;
    border: 0;
    cursor: pointer;
  }
  .right-panel :global(.plan-tab.active) {
    color: #fff;
    background: rgba(80, 112, 255, 0.18);
    box-shadow: inset 0 -2px 0 var(--color-accent, #5070ff);
  }
  .right-panel :global(.plan-tab:focus-visible) {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }
  /* The tab panel lays its children out as the panel's own, so the phone sheet's rules reach them. */
  .plan-tabpanel {
    display: contents;
  }

  .exact-banner {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 10px;
    background: rgba(255, 200, 80, 0.08);
    border: 1px solid rgba(255, 200, 80, 0.45);
    border-radius: 4px;
  }
  .exact-title {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    color: var(--color-gold, #ffc850);
  }
  .exact-note {
    font-size: 12px;
    line-height: 1.45;
    color: var(--color-text-dim, rgba(255, 255, 255, 0.72));
  }
  .exact-snap {
    align-self: flex-start;
    min-height: 44px;
    padding: 4px 12px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
    color: var(--color-text);
    background: none;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 4px;
    cursor: pointer;
  }
  .exact-snap:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
  .load-banner {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    padding: 10px 18px;
    background: rgba(193, 68, 14, 0.18);
    border: 1px solid rgba(193, 68, 14, 0.55);
    color: #ffc850;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1px;
    border-radius: 4px;
  }

  /* Phase 36 (#342) — touch affordance hint for the magnifier gesture.
     Visible only on (hover: none) so desktop users don't see it. Sits
     at the top-right of the porkchop canvas; muted accent blue so it reads
     as guidance rather than UI chrome. */
  .touch-hint {
    display: none;
    position: absolute;
    /* Anchor to the bottom-right of the plot, not the top: the selector bar
       (destination dropdown + mission-type pills) occupies the top of
       .plot-area, and a top-anchored hint overlapped those buttons on
       mobile. Bottom-right sits cleanly over the canvas. */
    bottom: 12px;
    right: 12px;
    z-index: 4;
    margin: 0;
    padding: 6px 10px;
    background: rgba(15, 18, 35, 0.7);
    border: 1px solid var(--color-accent-edge);
    border-radius: 4px;
    color: var(--color-state);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    letter-spacing: 0.5px;
    pointer-events: none;
    backdrop-filter: blur(4px);
    /* Phase 37 (#342) — long-locale guard. The english string is 18
       chars; DE "Berühren und halten zum Heranzoomen" is ~36. Cap so
       the hint doesn't push past the canvas right edge at 375 px. */
    max-width: calc(100vw - 64px);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  @media (hover: none) {
    .touch-hint {
      display: block;
    }
  }
  /* A short landscape phone (~290 px of page): two rows of controls and a two-line chart bar left
     the chart 40 px. One row each, the credit on the chart's bottom edge as a map's attribution
     (operator 2026-12-23); the touch hint sits above it. */
  .loops-row {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .family-select {
    display: none;
    max-inline-size: 230px;
  }
  .site-row {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    max-inline-size: 100%;
  }
  /* The select shrinks to its row (its options are long: name, latitude, missions). */
  .site-select {
    min-width: 0;
    max-inline-size: 360px;
    text-overflow: ellipsis;
  }
  @media (orientation: landscape) and (max-height: 480px) {
    .loops-row {
      display: none;
    }
    /* The site stays in the controls row after FLYBY, its label dropped (round 1); the mission
       chips keep their width and the select takes what is left. */
    .site-row .selector-key {
      display: none;
    }
    .selector-bar > :global(.ui-chip-group) {
      flex: 0 0 auto;
    }
    .site-row {
      flex: 0 1 150px;
    }
    .plan-select.site-select {
      inline-size: 100%;
      max-inline-size: 150px;
    }
    .plan-select.family-select {
      display: block;
      flex: 0 0 auto;
      max-inline-size: 230px;
    }
    /* The switch keeps its two chips side by side; beside the family select the legend keeps its
       ramp and range, its sentence goes (the approved comp). */
    .chart-bar > :global(.ui-chip-group) {
      flex: 0 0 auto;
    }
    .chart-bar:has(.family-select) .legend-desc {
      display: none;
    }
    /* A hatch's name stays (no transfer, too fast to land): it is what the reader must know. */
    .chart-bar:has(.family-select) .legend-hatch + .legend-text {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .chart-bar:has(.family-select) .legend-ramp {
      width: 56px;
    }
    .selector-bar {
      flex-wrap: nowrap;
      padding: 2px 12px;
    }
    .selector-key {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .dest-label {
      flex: 0 1 160px;
      min-width: 96px;
    }
    .dest-select {
      inline-size: 100%;
      max-inline-size: 160px;
      text-overflow: ellipsis;
    }
    .chart-bar {
      flex-wrap: nowrap;
      padding: 2px 14px;
    }
    .chart-legend {
      flex-wrap: nowrap;
      white-space: nowrap;
      overflow: hidden;
    }
    .chart-credit {
      position: absolute;
      left: 8px;
      bottom: 6px;
      z-index: 4;
      max-width: calc(100% - 16px);
      margin: 0;
      padding: 1px 6px;
      font-size: 11px; /* the type floor (UX A1) */
      line-height: 1.5;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      background: rgba(4, 4, 12, 0.78);
      border-radius: 3px;
    }
    .touch-hint {
      bottom: 30px;
    }
  }

  .magnifier {
    position: absolute;
    pointer-events: none;
    border-radius: 50%;
    box-shadow:
      0 4px 20px rgba(0, 0, 0, 0.6),
      0 0 0 1px rgba(255, 255, 255, 0.1);
    z-index: 5;
  }

  .loading {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: rgba(4, 4, 12, 0.95);
    z-index: 10;
  }
  .loading-title {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 13px;
    letter-spacing: 4px;
    color: rgba(255, 255, 255, 0.5);
  }
  .loading-bar {
    width: 280px;
    height: 2px;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 2px;
    margin-top: 16px;
    overflow: hidden;
  }
  .loading-fill {
    height: 100%;
    background: var(--color-accent);
    border-radius: 2px;
    transition: width 0.1s;
  }
  .loading-pct {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    color: var(--color-text-label);
    margin-top: 8px;
    letter-spacing: 2px;
  }

  .right-panel {
    background: rgba(8, 10, 22, 0.95);
    border-left: 1px solid var(--color-border);
    /* Bottom padding clears the fixed footer pill so the last button
       in the right-panel scroll area isn't visually overlapped by the
       version link / Credits / Library footer chips. */
    padding: 18px 18px calc(44px + env(safe-area-inset-bottom, 0px));
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow-y: auto;
  }

  .panel-divider {
    border: none;
    border-top: 1px solid var(--color-border);
    margin: 6px 0 4px;
  }

  .explainer {
    padding: 10px 14px 12px;
    background: color-mix(in srgb, var(--color-accent) 4%, transparent);
    border: 1px solid color-mix(in srgb, var(--color-accent) 25%, transparent);
    border-radius: 4px;
    margin-bottom: 8px;
  }
  .explainer > summary {
    /* Custom marker (▾) styled to match the HUD aesthetic. The native
       triangle is hidden via list-style: none + ::-webkit-details-marker
       so we can render our own glyph that flips when open. */
    display: flex;
    align-items: center;
    gap: 8px;
    list-style: none;
    cursor: pointer;
    padding: 4px 0;
    user-select: none;
  }
  .explainer > summary::-webkit-details-marker {
    display: none;
  }
  .explainer > summary::before {
    content: '▸';
    font-size: var(--size-label);
    color: var(--color-state);
    transition: transform 150ms ease;
    display: inline-block;
  }
  .explainer[open] > summary::before {
    transform: rotate(90deg);
  }
  .explainer-title {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: var(--color-accent);
    font-weight: 700;
  }
  .explainer[open] > .explainer-intro,
  .explainer[open] > .explainer-list {
    margin-top: 6px;
  }
  .explainer-intro {
    margin: 0 0 10px;
    font-size: var(--size-lead);
    color: rgba(255, 255, 255, 0.78);
    line-height: 1.45;
  }
  .explainer-list {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .explainer-list dt {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: var(--color-state);
    font-weight: 700;
    margin-bottom: 1px;
  }
  .explainer-list dd {
    margin: 0;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.7);
  }

  /* The gradient comes from dvLegend() (the plot's own colour stops), set inline. */
  .color-bar {
    height: 8px;
    margin: 6px 0 2px;
    border-radius: 2px;
  }
  .color-bar-labels {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    color: var(--color-text-label);
    letter-spacing: 1px;
  }
  .sheet-handle {
    display: none;
  }
  /* Phone: the panel is a bottom sheet over the porkchop (operator 2026-11-23, option A). The chart
     fills the screen above the closed sheet; open, the sheet rises over the chart and scrolls. */
  @media (max-width: 767px) {
    .plan {
      grid-template-rows: 1fr;
    }
    .plot-area {
      padding-bottom: var(--plan-sheet-peek, 0px);
    }
    .right-panel {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 6;
      max-height: 78%;
      border-left: none;
      border-top: 1px solid var(--color-border);
      border-radius: 10px 10px 0 0;
      padding: 0 14px calc(12px + env(safe-area-inset-bottom, 0px));
      gap: 8px;
      box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.5);
    }
    /* A scrolling column must not squash its rows (the budget bar went to a 1 px line). */
    .right-panel > :global(*) {
      flex-shrink: 0;
    }
    .right-panel.collapsed {
      overflow: hidden;
    }
    .right-panel.collapsed > :not(.sheet-handle):not(.plan-tabpanel):not(:global(.plan-fly)),
    .right-panel.collapsed > :global(.plan-tabs),
    /* :global: the panel's parts are child components (PlanBurns, PlanRocketCheck), outside this
       page's scope. */
    .right-panel.collapsed .plan-tabpanel > :global(*:not(.plan-fly)) {
      display: none;
    }
    .plan-tabpanel > :global(*) {
      flex-shrink: 0;
    }
    .sheet-handle {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-rows: auto auto;
      align-items: center;
      gap: 2px 8px;
      width: 100%;
      min-height: 44px;
      padding: 6px 0 4px;
      background: none;
      border: none;
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;
      position: sticky;
      top: 0;
      z-index: 1;
      background: rgba(8, 10, 22, 0.98);
    }
    .sheet-grip {
      grid-column: 1 / -1;
      justify-self: center;
      width: 36px;
      height: 4px;
      border-radius: 2px;
      background: rgba(255, 255, 255, 0.25);
    }
    .sheet-summary {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 10px;
      min-width: 0;
      font-family: var(--font-mono, 'Space Mono', monospace);
      font-size: 11px;
      color: rgba(255, 255, 255, 0.9);
    }
    .sheet-dv {
      color: var(--color-state);
      font-weight: 700;
    }
    .sheet-empty-title {
      font-family: 'Bebas Neue', sans-serif;
      font-size: 15px;
      letter-spacing: 2px;
    }
    .sheet-empty-hint {
      color: var(--color-text-label);
    }
    .sheet-caret {
      color: var(--color-text-label);
      font-size: 12px;
    }
    .right-panel.collapsed :global(.plan-fly) {
      margin-top: 4px;
    }
    /* The vehicle photo is a strip in the sheet, not a card. */
    /* The closed sheet already says how to pick a cell. */
    .touch-hint {
      display: none !important;
    }
  }

  .empty {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .empty-title {
    font-family: 'Bebas Neue', sans-serif;
    font-size: 16px;
    letter-spacing: 3px;
    color: var(--color-text);
  }
  .empty-hint {
    font-size: var(--size-body);
    color: rgba(255, 255, 255, 0.5);
    line-height: 1.5;
    margin: 0;
  }
  .rocket-link {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 0.5px;
    color: var(--color-state);
    text-decoration: none;
    border-bottom: 1px dotted var(--color-accent-edge);
    padding: 1px 0;
    align-self: flex-start;
    transition:
      color 120ms,
      border-color 120ms;
  }
  .rocket-link:hover,
  .rocket-link:focus-visible {
    color: #fff;
    border-bottom-color: var(--color-accent);
    outline: none;
  }
  /* .row.strong .value rule removed — selector flagged as unused after
     a recent template refactor in parallel work. */

  /* J.5 — 2×2 readout grid. Each cell stacks label-on-top-of-value
     so a single row holds two metrics. Halves the vertical real
     estate the readout consumed before. */
  .readout-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px 14px;
    margin: 0 0 4px;
  }
  .readout-grid .cell {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }
  .readout-grid .cell .label {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    color: var(--color-text-label);
  }
  .readout-grid .cell .value {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: rgba(255, 255, 255, 0.92);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .label {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: var(--color-text-label);
  }
  .value {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: rgba(255, 255, 255, 0.85);
  }

  .divider {
    height: 1px;
    background: rgba(255, 255, 255, 0.08);
    margin: 6px 0;
  }

  /* Mission Sandbox (C.7) — pin a cell and compare. Compressed in
     J.5 so the FLY MISSION button stays in viewport after vehicle
     selection. */
  .sandbox {
    margin: 6px 0 4px;
    padding: 5px 8px 6px;
    background: rgba(255, 200, 80, 0.04);
    border: 1px solid rgba(255, 200, 80, 0.18);
    border-radius: 4px;
  }
  .sandbox-hint {
    margin: 3px 0 0;
    font-size: var(--size-label);
    line-height: 1.3;
    color: var(--color-text-label);
  }
  .sandbox-pinned {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
  }
  .sandbox-eyebrow {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: #ffc850;
  }
  .sandbox-pin-summary {
    flex: 1;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    color: rgba(255, 255, 255, 0.78);
  }
  .sandbox-compare {
    margin: 0;
    padding: 5px 0 0;
    border-top: 1px solid rgba(255, 200, 80, 0.18);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .sandbox-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
  }
  .sandbox-row dt {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 2px;
    color: var(--color-text-label);
    margin: 0;
  }
  .sandbox-row dd {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 11px;
    color: rgba(255, 255, 255, 0.85);
    margin: 0;
  }
  .sandbox-row.strong dd {
    color: #ffc850;
    font-weight: 700;
  }
  .sandbox-row.strong.cheaper dd {
    color: var(--color-state);
  }
  .sandbox-tag {
    font-size: var(--size-label);
    letter-spacing: 1px;
    color: var(--color-text-label);
    margin-left: 4px;
  }

  /* Too fast to land: the chart's amber cross-hatch, in the legend (RFC-044 round 2, decision 3). */
  .legend-hatch.too-fast {
    border-color: var(--color-gold);
    background:
      repeating-linear-gradient(45deg, rgba(255, 200, 80, 0.6) 0 1px, transparent 1px 5px),
      repeating-linear-gradient(-45deg, rgba(255, 200, 80, 0.6) 0 1px, transparent 1px 5px);
  }
  /* A refusal: amber means refused, nowhere else on /plan. */
  .refuse {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 13px;
    border: 1px solid var(--color-gold);
    background: rgba(255, 200, 80, 0.06);
  }
  .refuse-title,
  .refuse-label,
  .story-title {
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }
  .refuse-title {
    color: var(--color-gold);
  }
  .refuse-label {
    color: var(--color-text-label);
  }
  .refuse-body,
  .refuse-text,
  .story-body {
    margin: 0;
    font-family: var(--font-reading);
    font-size: 12px;
    line-height: 1.5;
    color: rgba(255, 255, 255, 0.88);
  }
  .refuse-source {
    font-family: var(--font-reading);
    font-size: 11px;
    color: var(--color-text-dim);
  }
  .refuse-same {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 10px;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
  }
  .refuse-row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-block-size: 34px;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: 12px;
  }
  .refuse-row > :first-child {
    flex-grow: 1;
  }
  .refuse-dv {
    font-variant-numeric: tabular-nums;
  }
  .refuse-show {
    min-block-size: 30px;
    padding: 0 10px;
    border: 1px solid var(--color-chip-edge);
    background: var(--color-chip-glass);
    color: var(--color-chip-text);
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-size: var(--size-label);
    letter-spacing: 1px;
    text-transform: uppercase;
    cursor: pointer;
  }
  .story {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 9px 11px;
    border: 1px solid rgba(136, 159, 231, 0.3);
  }
  .story-title {
    color: var(--color-state);
  }
  .story-body a {
    color: var(--color-state);
  }
  .sheet-rocket {
    white-space: nowrap;
  }
  .sheet-ok {
    color: var(--color-ok);
  }
  .gravity-caveat {
    margin: 10px 0 0;
    padding: 8px 10px;
    border-radius: 4px;
    background: rgba(255, 200, 80, 0.12);
    border: 1px solid rgba(255, 200, 80, 0.35);
    font-size: var(--size-body);
    line-height: 1.35;
    color: rgba(255, 235, 200, 0.92);
  }

  :global(.plan-fly) {
    margin-top: 8px;
    width: 100%;
  }
</style>
