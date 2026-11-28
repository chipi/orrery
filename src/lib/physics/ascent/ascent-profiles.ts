/**
 * Inline launch-vehicle sample for the ascent engine (RFC-034 · epic #412).
 *
 * The SHIPPED source of truth is the per-vehicle JSON under
 * static/data/launch-profiles/ (loaded via launch-profile-registry). This
 * inline copy exists only so tests + the dev harness get a LaunchProfile
 * synchronously (no fetch). `ascent-profiles.test.ts` guards the two against
 * drift — keep FALCON9_SAMPLE identical to falcon-9.json (#8).
 */

import type { LaunchProfile } from './ascent-physics';

/** Falcon 9 Block 5 — representative two-stage profile with a 15 t LEO payload. */
export const FALCON9_SAMPLE: LaunchProfile = {
  id: 'falcon-9',
  name: 'Falcon 9 Block 5',
  payloadKg: 15_000,
  // SPHEREx with the four PUNCH satellites (502 + 4 x 64 kg; the ESPA ring's mass is not published).
  byMission: { spherex: { payloadKg: 758 }, euclid: { payloadKg: 1988 } },
  payloadSeparationDelayByMissionS: {
    spherex: 2067,
    inspiration4: 198,
    'polaris-dawn': 197,
    'crew-dragon-demo-2': 199,
    euclid: 2003,
  },
  fairingKg: 1_900,
  fairingJettisonAltM: 110_000,
  refAreaM2: 10.75, // π·(3.7/2)²
  cd: 0.3,
  launchSite: { lat: 28.56, lon: -80.58, name: 'SLC-40 · Cape Canaveral' },
  stages: [
    {
      name: 'S1',
      wetKg: 433_100,
      dryKg: 25_600,
      thrustSlKN: 7_607,
      thrustVacKN: 8_227,
      ispSlS: 283,
      ispVacS: 312,
      engines: 9,
      chamberTempK: 3540, // Merlin 1D, RP-1/LOX adiabatic flame temp
    },
    {
      name: 'S2',
      wetKg: 111_500,
      dryKg: 4_000,
      thrustVacKN: 981,
      ispVacS: 348,
      engines: 1,
      chamberTempK: 3540,
    },
  ],
  pitchProgram: [
    [0, 90],
    [12, 89],
    [40, 70],
    [120, 45],
    [180, 25],
    [300, 10],
    [520, 3],
  ],
};
