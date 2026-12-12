/**
 * The uncrewed sample returns whose capsule's fall home is its own descent profile,
 * `static/data/descent-profiles/<missionId>-return.json`. /fly flies it after the arrival (the
 * "Bring the capsule home" button) or straight away with `?descent=1&leg=return`. Unlike the Apollo
 * way home (`return-profile.ts`) there is no ascent or cruise to replay: the capsule is released
 * near Earth and falls in on its own. Artemis I's Orion and the Chang'e 5 and 6 capsules skip in
 * on their lift; Artemis II's Orion flies a direct entry (ADR-105).
 */
const RETURN_LEG_IDS = new Set([
  'luna16',
  'luna24',
  'hayabusa1',
  'hayabusa2',
  'osiris-rex',
  'artemis1',
  'artemis2',
  'change5',
  'change6',
]);
// The return legs that end in the sea; the sample capsules and Chang'e land on land.
const SPLASHDOWN_RETURN_IDS = new Set(['artemis1', 'artemis2']);

export function hasReturnLeg(missionId: string | undefined): boolean {
  return missionId != null && RETURN_LEG_IDS.has(missionId);
}

/** The descent-profile file id of a mission's return leg. */
export function returnLegFile(missionId: string): string {
  return `${missionId}-return`;
}

/** Whether a mission's return leg ends in a splashdown rather than a landing. */
export function returnLegSplashes(missionId: string | undefined): boolean {
  return missionId != null && SPLASHDOWN_RETURN_IDS.has(missionId);
}
