/**
 * The timing of a beat's impact fireballs (fly-impact-flashes.ts): `n` fragments spread evenly
 * across the span (the sources give the days, 16-22 July 1994 for Shoemaker-Levy 9, not each
 * fragment's time here), each a flash that fades over FLASH_SHARE of the span and leaves a scar
 * formed in half that.
 */
export const FLASH_SHARE = 0.03;

export interface ImpactState {
  /** 0..1 brightness of the fireball. */
  flash: number;
  /** 0..1 how far its dark scar has formed. */
  scar: number;
}

export function impactStates(n: number, fromS: number, toS: number, metS: number): ImpactState[] {
  const len = toS - fromS;
  return Array.from({ length: n }, (_, k) => {
    const at = fromS + (len * (k + 0.5)) / n;
    const age = (metS - at) / (len * FLASH_SHARE);
    if (len <= 0 || age < 0) return { flash: 0, scar: 0 };
    return { flash: Math.exp(-age * 3), scar: Math.min(1, age * 2) };
  });
}
