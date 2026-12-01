import type { CrewMember } from '$types/mission';

/** The overlay's crew (names only, by position) onto the record's: a list of another length is
 *  not this crew, so the English stands. */
export function mergeCrew(
  base: CrewMember[] | undefined,
  overlay: unknown,
): CrewMember[] | undefined {
  if (!base) return base;
  if (!Array.isArray(overlay) || overlay.length !== base.length) return base;
  return base.map((c, i) => {
    const o = overlay[i] as { name?: unknown; surname?: unknown } | null;
    return {
      ...c,
      name: typeof o?.name === 'string' ? o.name : c.name,
      surname: typeof o?.surname === 'string' ? o.surname : c.surname,
    };
  });
}
