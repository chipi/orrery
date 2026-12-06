import { get, type FetchLike } from './core';
import type { IssModule, IssModuleBase, IssModuleOverlay } from '$types/iss-module';
import type {
  TiangongModule,
  TiangongModuleBase,
  TiangongModuleOverlay,
} from '$types/tiangong-module';
import type { MirModule, MirModuleBase, MirModuleOverlay } from '$types/mir-module';
import type { SkylabModule, SkylabModuleBase, SkylabModuleOverlay } from '$types/skylab-module';
import type { Salyut7Module, Salyut7ModuleBase } from '$types/salyut7-module';

/**
 * All ISS pressurised modules + Canadarm2 (PRD-010 / ADR-017). Base rows
 * from `iss-modules.json` merged with per-locale overlays; falls back to
 * en-US when a locale overlay is missing.
 */
export async function getIssModules(locale = 'en-US'): Promise<IssModule[]> {
  const list = await get<IssModuleBase[]>('iss-modules.json');
  const merged = await Promise.all(
    list.map(async (baseRecord) => {
      const overlay = await get<IssModuleOverlay>(
        `i18n/${locale}/iss-modules/${baseRecord.id}.json`,
      ).catch(() => null);
      const fallback =
        overlay ??
        (locale === 'en-US'
          ? null
          : await get<IssModuleOverlay>(`i18n/en-US/iss-modules/${baseRecord.id}.json`).catch(
              () => null,
            ));
      if (!fallback) {
        throw new Error(
          `Missing ISS overlay for ${baseRecord.id} (locale ${locale}, no en-US fallback)`,
        );
      }
      return { ...baseRecord, ...fallback };
    }),
  );
  return merged;
}

export async function getIssModule(id: string, locale = 'en-US'): Promise<IssModule | null> {
  try {
    const list = await get<IssModuleBase[]>('iss-modules.json');
    const baseRecord = list.find((m) => m.id === id);
    if (!baseRecord) return null;
    const overlay = await get<IssModuleOverlay>(
      `i18n/${locale}/iss-modules/${baseRecord.id}.json`,
    ).catch(() => null);
    const fallback =
      overlay ??
      (locale === 'en-US'
        ? null
        : await get<IssModuleOverlay>(`i18n/en-US/iss-modules/${baseRecord.id}.json`).catch(
            () => null,
          ));
    if (!fallback) return null;
    return { ...baseRecord, ...fallback };
  } catch {
    return null;
  }
}

/**
 * Visiting spacecraft currently or commonly docked at the ISS — Soyuz,
 * Progress, Dragon ×2, Cygnus, HTV-X. Same shape as IssModule so the
 * existing IssModulePanel renders them; separate file because they are
 * visitors, not station structure.
 */
export async function getIssVisitors(locale = 'en-US'): Promise<IssModule[]> {
  const list = await get<IssModuleBase[]>('iss-visitors.json');
  const merged = await Promise.all(
    list.map(async (baseRecord) => {
      const overlay = await get<IssModuleOverlay>(
        `i18n/${locale}/iss-visitors/${baseRecord.id}.json`,
      ).catch(() => null);
      const fallback =
        overlay ??
        (locale === 'en-US'
          ? null
          : await get<IssModuleOverlay>(`i18n/en-US/iss-visitors/${baseRecord.id}.json`).catch(
              () => null,
            ));
      if (!fallback) {
        throw new Error(
          `Missing ISS visitor overlay for ${baseRecord.id} (locale ${locale}, no en-US fallback)`,
        );
      }
      return { ...baseRecord, ...fallback };
    }),
  );
  return merged;
}

export async function getIssVisitor(id: string, locale = 'en-US'): Promise<IssModule | null> {
  try {
    const list = await get<IssModuleBase[]>('iss-visitors.json');
    const baseRecord = list.find((m) => m.id === id);
    if (!baseRecord) return null;
    const overlay = await get<IssModuleOverlay>(
      `i18n/${locale}/iss-visitors/${baseRecord.id}.json`,
    ).catch(() => null);
    const fallback =
      overlay ??
      (locale === 'en-US'
        ? null
        : await get<IssModuleOverlay>(`i18n/en-US/iss-visitors/${baseRecord.id}.json`).catch(
            () => null,
          ));
    if (!fallback) return null;
    return { ...baseRecord, ...fallback };
  } catch {
    return null;
  }
}

/**
 * Tiangong pressurised modules + Chinarm (PRD-011 / ADR-049). Mirrors
 * getIssModules: base records from `tiangong-modules.json` merged with
 * per-locale overlays; falls back to en-US when a locale overlay is missing.
 */
export async function getTiangongModules(locale = 'en-US'): Promise<TiangongModule[]> {
  const list = await get<TiangongModuleBase[]>('tiangong-modules.json');
  const merged = await Promise.all(
    list.map(async (baseRecord) => {
      const overlay = await get<TiangongModuleOverlay>(
        `i18n/${locale}/tiangong-modules/${baseRecord.id}.json`,
      ).catch(() => null);
      const fallback =
        overlay ??
        (locale === 'en-US'
          ? null
          : await get<TiangongModuleOverlay>(
              `i18n/en-US/tiangong-modules/${baseRecord.id}.json`,
            ).catch(() => null));
      if (!fallback) {
        throw new Error(
          `Missing Tiangong overlay for ${baseRecord.id} (locale ${locale}, no en-US fallback)`,
        );
      }
      return { ...baseRecord, ...fallback };
    }),
  );
  return merged;
}

export async function getTiangongModule(
  id: string,
  locale = 'en-US',
): Promise<TiangongModule | null> {
  try {
    const list = await get<TiangongModuleBase[]>('tiangong-modules.json');
    const baseRecord = list.find((m) => m.id === id);
    if (!baseRecord) return null;
    const overlay = await get<TiangongModuleOverlay>(
      `i18n/${locale}/tiangong-modules/${baseRecord.id}.json`,
    ).catch(() => null);
    const fallback =
      overlay ??
      (locale === 'en-US'
        ? null
        : await get<TiangongModuleOverlay>(
            `i18n/en-US/tiangong-modules/${baseRecord.id}.json`,
          ).catch(() => null));
    if (!fallback) return null;
    return { ...baseRecord, ...fallback };
  } catch {
    return null;
  }
}

export async function getTiangongVisitors(locale = 'en-US'): Promise<TiangongModule[]> {
  const list = await get<TiangongModuleBase[]>('tiangong-visitors.json');
  const merged = await Promise.all(
    list.map(async (baseRecord) => {
      const overlay = await get<TiangongModuleOverlay>(
        `i18n/${locale}/tiangong-visitors/${baseRecord.id}.json`,
      ).catch(() => null);
      const fallback =
        overlay ??
        (locale === 'en-US'
          ? null
          : await get<TiangongModuleOverlay>(
              `i18n/en-US/tiangong-visitors/${baseRecord.id}.json`,
            ).catch(() => null));
      if (!fallback) {
        throw new Error(
          `Missing Tiangong visitor overlay for ${baseRecord.id} (locale ${locale}, no en-US fallback)`,
        );
      }
      return { ...baseRecord, ...fallback };
    }),
  );
  return merged;
}

export async function getTiangongVisitor(
  id: string,
  locale = 'en-US',
): Promise<TiangongModule | null> {
  try {
    const list = await get<TiangongModuleBase[]>('tiangong-visitors.json');
    const baseRecord = list.find((m) => m.id === id);
    if (!baseRecord) return null;
    const overlay = await get<TiangongModuleOverlay>(
      `i18n/${locale}/tiangong-visitors/${baseRecord.id}.json`,
    ).catch(() => null);
    const fallback =
      overlay ??
      (locale === 'en-US'
        ? null
        : await get<TiangongModuleOverlay>(
            `i18n/en-US/tiangong-visitors/${baseRecord.id}.json`,
          ).catch(() => null));
    if (!fallback) return null;
    return { ...baseRecord, ...fallback };
  } catch {
    return null;
  }
}

/**
 * Base station-part records (id + launch_date etc., no locale overlays).
 *
 * The station assembly replay only needs each part's `id` and `launch_date`
 * to drive fly-in timing — never the localised prose. These skip the overlay
 * merge that `getIssModules` / `getTiangongModules` do, so the AR tabletop
 * assembly (#408) can resolve launch epochs without loading 30+ overlay files.
 */
export function getIssModulesBase(fetchFn: FetchLike = fetch): Promise<IssModuleBase[]> {
  return get<IssModuleBase[]>('iss-modules.json', fetchFn);
}
export function getIssVisitorsBase(fetchFn: FetchLike = fetch): Promise<IssModuleBase[]> {
  return get<IssModuleBase[]>('iss-visitors.json', fetchFn);
}
export function getTiangongModulesBase(fetchFn: FetchLike = fetch): Promise<TiangongModuleBase[]> {
  return get<TiangongModuleBase[]>('tiangong-modules.json', fetchFn);
}
export function getTiangongVisitorsBase(fetchFn: FetchLike = fetch): Promise<TiangongModuleBase[]> {
  return get<TiangongModuleBase[]>('tiangong-visitors.json', fetchFn);
}

/**
 * Mir's base records merged with a locale's overlays (en-US when the locale's is missing), as
 * getTiangongModules does: `surface` is `mir-modules` or `mir-visitors`.
 */
async function getMirRecords(
  file: 'mir-modules.json' | 'mir-visitors.json',
  surface: 'mir-modules' | 'mir-visitors',
  locale: string,
): Promise<MirModule[]> {
  const list = await get<MirModuleBase[]>(file);
  return Promise.all(
    list.map(async (baseRecord) => {
      const overlay =
        (await get<MirModuleOverlay>(`i18n/${locale}/${surface}/${baseRecord.id}.json`).catch(
          () => null,
        )) ??
        (locale === 'en-US'
          ? null
          : await get<MirModuleOverlay>(`i18n/en-US/${surface}/${baseRecord.id}.json`).catch(
              () => null,
            ));
      if (!overlay) {
        throw new Error(`Missing Mir overlay for ${surface}/${baseRecord.id} (locale ${locale})`);
      }
      return { ...baseRecord, ...overlay };
    }),
  );
}

/** Mir's modules, 1986–1996 (the /mir page). */
export function getMirModules(locale = 'en-US'): Promise<MirModule[]> {
  return getMirRecords('mir-modules.json', 'mir-modules', locale);
}

/** The craft that visited Mir: Soyuz TM, Progress M, the Space Shuttle. */
export function getMirVisitors(locale = 'en-US'): Promise<MirModule[]> {
  return getMirRecords('mir-visitors.json', 'mir-visitors', locale);
}

export function getMirModulesBase(fetchFn: FetchLike = fetch): Promise<MirModuleBase[]> {
  return get<MirModuleBase[]>('mir-modules.json', fetchFn);
}
export function getMirVisitorsBase(fetchFn: FetchLike = fetch): Promise<MirModuleBase[]> {
  return get<MirModuleBase[]>('mir-visitors.json', fetchFn);
}

/** A station page's base records (Skylab's, Salyut 7's) merged with a locale's overlays (en-US
 *  when the locale's is missing). */
async function getStationRecords(
  station: string,
  file: string,
  surface: string,
  locale: string,
): Promise<SkylabModule[]> {
  const list = await get<SkylabModuleBase[]>(file);
  return Promise.all(
    list.map(async (baseRecord) => {
      const overlay =
        (await get<SkylabModuleOverlay>(`i18n/${locale}/${surface}/${baseRecord.id}.json`).catch(
          () => null,
        )) ??
        (locale === 'en-US'
          ? null
          : await get<SkylabModuleOverlay>(`i18n/en-US/${surface}/${baseRecord.id}.json`).catch(
              () => null,
            ));
      if (!overlay) {
        throw new Error(`Missing ${station} overlay for ${surface}/${baseRecord.id} (locale ${locale})`);
      }
      return { ...baseRecord, ...overlay };
    }),
  );
}

/** Skylab's modules, launched together on 14 May 1973 (the /skylab page). */
export function getSkylabModules(locale = 'en-US'): Promise<SkylabModule[]> {
  return getStationRecords('Skylab', 'skylab-modules.json', 'skylab-modules', locale);
}

/** The craft that docked at Skylab: the three crews' Apollo CSMs. */
export function getSkylabVisitors(locale = 'en-US'): Promise<SkylabModule[]> {
  return getStationRecords('Skylab', 'skylab-visitors.json', 'skylab-visitors', locale);
}

export function getSkylabModulesBase(fetchFn: FetchLike = fetch): Promise<SkylabModuleBase[]> {
  return get<SkylabModuleBase[]>('skylab-modules.json', fetchFn);
}
export function getSkylabVisitorsBase(fetchFn: FetchLike = fetch): Promise<SkylabModuleBase[]> {
  return get<SkylabModuleBase[]>('skylab-visitors.json', fetchFn);
}

/** Salyut 7 and Kosmos 1686 (the /salyut-7 page), merged with a locale's overlays. */
export function getSalyut7Modules(locale = 'en-US'): Promise<Salyut7Module[]> {
  return getStationRecords('Salyut 7', 'salyut-7-modules.json', 'salyut-7-modules', locale);
}

/** The Soyuz T that every crew flew to Salyut 7 (Soyuz T-14 drawn). */
export function getSalyut7Visitors(locale = 'en-US'): Promise<Salyut7Module[]> {
  return getStationRecords('Salyut 7', 'salyut-7-visitors.json', 'salyut-7-visitors', locale);
}

export function getSalyut7ModulesBase(fetchFn: FetchLike = fetch): Promise<Salyut7ModuleBase[]> {
  return get<Salyut7ModuleBase[]>('salyut-7-modules.json', fetchFn);
}
export function getSalyut7VisitorsBase(fetchFn: FetchLike = fetch): Promise<Salyut7ModuleBase[]> {
  return get<Salyut7ModuleBase[]>('salyut-7-visitors.json', fetchFn);
}
