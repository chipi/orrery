/**
 * The uncrewed sample returns whose capsule's fall home is its own descent profile,
 * `static/data/descent-profiles/<missionId>-return.json`. /fly flies it after the arrival (the
 * "Bring the capsule home" button) or straight away with `?descent=1&leg=return`. Unlike the Apollo
 * way home (`return-profile.ts`) there is no ascent or cruise to replay: the capsule is released
 * near Earth and falls in on its own.
 */
const RETURN_LEG_IDS = new Set(['luna16', 'luna24', 'hayabusa1', 'hayabusa2', 'osiris-rex']);

export function hasReturnLeg(missionId: string | undefined): boolean {
  return missionId != null && RETURN_LEG_IDS.has(missionId);
}

/** The descent-profile file id of a mission's return leg. */
export function returnLegFile(missionId: string): string {
  return `${missionId}-return`;
}
