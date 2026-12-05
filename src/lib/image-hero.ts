/**
 * Hero picker — resolves the canonical hero image URL for a detail-
 * panel entity, honouring an optional per-surface override JSON when
 * present (#5 Phase 4/5).
 *
 * Default convention is the universal `<surface>/<id>/01.jpg` that
 * Phase 0 established. Override JSON lets the operator bless a
 * different slot per entity without moving files on disk — reversible,
 * trackable in git as a JSON diff, no data drift.
 *
 * Override file shape (`static/data/<surface>-hero-overrides.json`):
 *
 *   {
 *     "version": "1.0",
 *     "overrides": {
 *       "dawn": {
 *         "slot": "01.jpg",
 *         "reason": "Canonical agency render — no clean photo exists",
 *         "approved_at": "2026-06-12"
 *       },
 *       "perseverance": {
 *         "slot": "04.jpg",
 *         "reason": "01.jpg is mis-sourced — Curiosity photo. 04.jpg is the real Perseverance shot.",
 *         "approved_at": "2026-06-12"
 *       }
 *     }
 *   }
 *
 * Loader semantics mirror `image-vision.ts`: SSR-safe (empty on the
 * server), fetched once per surface on first call from the browser,
 * cached after that. Callers fall back to the default path until the
 * load resolves. Missing override file = empty cache, default path
 * applies everywhere.
 */
import { browser } from '$app/environment';
import { base } from '$app/paths';
import { assetOrigin } from './asset-url';

export type HeroSurface =
  | 'missions'
  | 'fleet'
  | 'moon-sites'
  | 'mars-sites'
  | 'earth-objects'
  | 'planets'
  | 'small-bodies'
  | 'satellites'
  | 'belts'
  | 'iss-modules'
  | 'tiangong-modules'
  | 'mir-modules'
  | 'skylab-modules'
  | 'salyut-7-modules'
  | 'stars'
  | 'black-holes';

const SURFACE_TO_DIR: Record<HeroSurface, string> = {
  missions: 'missions',
  fleet: 'fleet-galleries',
  'moon-sites': 'moon-sites',
  'mars-sites': 'mars-sites',
  'earth-objects': 'earth-objects',
  planets: 'planets',
  'small-bodies': 'small-bodies',
  satellites: 'satellites',
  belts: 'belts',
  'iss-modules': 'iss-modules',
  'tiangong-modules': 'tiangong-modules',
  'mir-modules': 'mir-modules',
  'skylab-modules': 'skylab-modules',
  'salyut-7-modules': 'salyut-7-modules',
  stars: 'stars',
  'black-holes': 'black-holes',
};

const DEFAULT_SLOT = '01.jpg';

/** Convert a logical slot filename (`04.jpg`) to the served WebP name
 *  (`04.webp`). Display images ship as WebP only (RFC-030 / ADR-080); the
 *  overrides + gallery data still speak `.jpg` slots, so we translate here. */
function slotToWebp(slot: string): string {
  return slot.replace(/\.[^.]+$/, '.webp');
}

export interface HeroOverride {
  slot: string;
  reason?: string;
  approved_at?: string;
  /** CSS object-position for the hero's cover crops (card, browse cover, panel
   *  hero), e.g. "50% 22%", set where the centred crop cuts the subject off. */
  position?: string;
}

export interface HeroOverrideFile {
  version: '1.0';
  overrides: Record<string, HeroOverride>;
}

const overrideCache = new Map<HeroSurface, HeroOverrideFile | null>();
const inflight = new Map<HeroSurface, Promise<HeroOverrideFile | null>>();

/**
 * Eagerly load (or re-use cached) override file for a surface. SSR-safe:
 * returns null on the server. Errors / 404s collapse to null silently —
 * absence of override file is the default, not a failure.
 */
export function loadHeroOverrides(surface: HeroSurface): Promise<HeroOverrideFile | null> {
  if (overrideCache.has(surface)) {
    return Promise.resolve(overrideCache.get(surface) ?? null);
  }
  if (!browser) {
    overrideCache.set(surface, null);
    return Promise.resolve(null);
  }
  const existing = inflight.get(surface);
  if (existing) return existing;
  const p = (async () => {
    try {
      const res = await fetch(`${base}/data/${surface}-hero-overrides.json`);
      if (!res.ok) {
        overrideCache.set(surface, null);
        return null;
      }
      const json = (await res.json()) as HeroOverrideFile;
      overrideCache.set(surface, json);
      return json;
    } catch {
      overrideCache.set(surface, null);
      return null;
    } finally {
      inflight.delete(surface);
    }
  })();
  inflight.set(surface, p);
  return p;
}

/**
 * Synchronous hero URL. Returns the override-blessed path if the
 * overrides for this surface have been pre-loaded via
 * `loadHeroOverrides(surface)` AND include an entry for this id;
 * otherwise returns the universal default
 * (`<assetOrigin>/images/<surface>/<id>/<slot>.webp`).
 *
 * Callers that want override resolution to apply on first paint
 * should `await loadHeroOverrides(surface)` in their +page.ts /
 * onMount before rendering. Callers that fall back to default on
 * the first frame and re-render once the override loads can call
 * `pickHero` directly; Svelte's reactive re-render kicks in when
 * the override cache fills.
 */
export function pickHero(surface: HeroSurface, id: string): string {
  const cached = overrideCache.get(surface);
  const slot = cached?.overrides?.[id]?.slot ?? DEFAULT_SLOT;
  return `${assetOrigin}/images/${SURFACE_TO_DIR[surface]}/${id}/${slotToWebp(slot)}`;
}

/**
 * Re-order a per-id gallery list so the override-blessed hero slot
 * (e.g. `04.jpg`) is the first element. The matching URL inside
 * `gallery` is identified by trailing-path comparison (the slot
 * filename + extension) so the helper survives prefix differences
 * between callers (with/without `${base}`, with/without leading
 * slash). Stable for non-matched slots — they keep their relative
 * order after the moved-to-front element.
 *
 * When the surface's override file hasn't loaded yet, OR the id has
 * no override entry, OR the requested slot isn't present in the
 * gallery, the gallery is returned unchanged. Async loader is the
 * caller's responsibility (same contract as `pickHero`).
 */
export function applyHeroOverride(surface: HeroSurface, id: string, gallery: string[]): string[] {
  if (gallery.length === 0) return gallery;
  const cached = overrideCache.get(surface);
  const slot = cached?.overrides?.[id]?.slot;
  if (!slot) return gallery;
  // Extension-agnostic match: gallery URLs are now `.webp`, override slots
  // are still `.jpg` — compare stems (RFC-030 / ADR-080).
  const stem = slot.replace(/\.[^.]+$/, '');
  const idx = gallery.findIndex((p) => {
    const ps = p.replace(/\.[^.]+$/, '');
    return ps.endsWith(`/${stem}`) || ps.endsWith(stem);
  });
  if (idx <= 0) return gallery; // not present, or already first
  return [gallery[idx], ...gallery.slice(0, idx), ...gallery.slice(idx + 1)];
}

const DIR_TO_SURFACE = Object.fromEntries(
  Object.entries(SURFACE_TO_DIR).map(([s, d]) => [d, s as HeroSurface]),
) as Record<string, HeroSurface>;

/**
 * The reviewed crop position of a hero image, from its URL (any ladder rung:
 * `…/images/<dir>/<id>/<NN>.webp` or `<NN>-640.webp`). Defined only when the
 * surface's overrides are loaded, the entry names this slot, and it carries a
 * `position`; otherwise undefined and the crop stays centred.
 */
export function heroPositionFor(src: string | undefined): string | undefined {
  const m = src?.match(/\/images\/([^/]+)\/([^/]+)\/(\d\d)(?:-\d+)?\.(?:webp|jpe?g)(?:[?#].*)?$/);
  if (!m) return undefined;
  const surface = DIR_TO_SURFACE[m[1]!];
  if (!surface) return undefined;
  const o = overrideCache.get(surface)?.overrides?.[m[2]!];
  if (!o?.position || o.slot.slice(0, 2) !== m[3]) return undefined;
  return o.position;
}

/** heroPositionFor once the URL's own surface overrides are loaded: for pages that show a hero
 *  without having loaded its surface (the fleet and mission pages). */
export async function loadHeroPositionFor(
  src: string | null | undefined,
): Promise<string | undefined> {
  const dir = src?.match(/\/images\/([^/]+)\//)?.[1];
  const surface = dir ? DIR_TO_SURFACE[dir] : undefined;
  if (!surface) return undefined;
  await loadHeroOverrides(surface);
  return heroPositionFor(src ?? undefined);
}

/** Test seam: clear the override cache so the next loadHeroOverrides
 *  call re-fetches. Only intended for vitest. */
export function _resetHeroOverrideCache(): void {
  overrideCache.clear();
  inflight.clear();
}
