import * as m from '$lib/paraglide/messages';
import type { EscapeCurve } from '$lib/physics/ascent/escape-curves';

/** A curve's name in the reader's language: the same messages the Lab's rocket-lift card lists
 *  (the curve's own `label` is English, for matching mission data). */
const NAMES: Record<string, () => string> = {
  'sls-block-1': m.lab_f_rocketlift_r_sls_block_1,
  'falcon-heavy': m.lab_f_rocketlift_r_falcon_heavy,
  'falcon-heavy-reused': m.lab_f_rocketlift_r_falcon_heavy_reused,
  'long-march-3b': m.lab_f_rocketlift_r_long_march_3b,
  'h-iia-202': m.lab_f_rocketlift_r_h_iia_202,
  'soyuz-fregat': m.lab_f_rocketlift_r_soyuz_fregat,
  'atlas-v-541': m.lab_f_rocketlift_r_atlas_v_541,
  'ariane-64': m.lab_f_rocketlift_r_ariane_64,
  'ariane-62': m.lab_f_rocketlift_r_ariane_62,
};

export function rocketName(curve: Pick<EscapeCurve, 'key' | 'label'>): string {
  return NAMES[curve.key]?.() ?? curve.label;
}
