/**
 * ISS assembly-phase data — dock events + truss / iROSA installation phases.
 *
 * Previously declared inline in `src/routes/iss/+page.svelte`. Moved here
 * so the route file stays focused on Svelte + Three.js plumbing and the
 * data becomes independently importable + testable.
 *
 * Each entry's `id` matches a `userData.animModuleId` tag assigned to the
 * corresponding visiting craft / truss segment / wing pair / iROSA in
 * `src/lib/three/iss-station.ts`. The assembly walker animates each
 * part in at its real launch / install date instead of from frame 0.
 *
 * Companion data sources:
 *   - `getIssModules()` — pressurised modules (Zarya, Zvezda, …)
 *   - `getIssVisitors()` — flagship missions chosen as the synthetic
 *     "first-arrival" representatives for each visiting-craft family
 *
 * Note on "iROSA arrays": the 4 iROSA campaigns (Expeditions 65, 68, 69,
 * 75; 8 arrays, NASA Assembly Elements) live inside `ISS_TRUSS_PHASES` as rows (ids prefixed
 * `truss-irosa-…`), not a separate array — they're physically mounted on
 * the existing truss mast bases and animate in via the same walker.
 */

/** Synthetic dock event for the 7 visiting-craft first-arrival missions. */
export interface IssDockEvent {
  id: string;
  name: string;
  launcher: string;
  launch_date: string;
}

/** Truss-segment install (STS) or iROSA EVA roll-out campaign. */
export interface IssTrussPhase {
  id: string;
  name: string;
  launcher: string;
  launch_date: string;
}

/**
 * Synthetic dock fly-ins. Each entry's first-of-kind flagship dock so
 * the chip narrative can name the crew / cargo. `id` prefix `dock-` is
 * mapped to the visitor id by the assembly walker.
 */
export const ISS_DOCK_EVENTS: readonly IssDockEvent[] = [
  {
    id: 'dock-soyuz_ms',
    name: 'Soyuz TM-31 — Expedition 1 first crew aboard',
    launcher: 'Soyuz-U · Krikalev + Gidzenko + Shepherd',
    launch_date: '2000-10-31',
  },
  {
    id: 'dock-progress_ms',
    name: 'Progress M1-3 — first ISS resupply',
    launcher: 'Soyuz-U · uncrewed cargo to Zvezda',
    launch_date: '2000-08-06',
  },
  {
    id: 'dock-crew_dragon',
    name: 'Crew Dragon Demo-2 — first commercial crew',
    launcher: 'Falcon 9 · Behnken + Hurley',
    launch_date: '2020-05-30',
  },
  {
    id: 'dock-cargo_dragon',
    name: 'Cargo Dragon CRS-21 — first Cargo Dragon 2',
    launcher: 'Falcon 9 · upgraded cargo capsule',
    launch_date: '2020-12-06',
  },
  {
    id: 'dock-cygnus',
    name: 'Cygnus Orb-D1 — first Orbital Sciences resupply',
    launcher: 'Antares · demonstration cargo flight',
    launch_date: '2013-09-18',
  },
  {
    id: 'dock-starliner',
    name: 'Starliner CFT — first Boeing crewed flight',
    launcher: 'Atlas V N22 · Wilmore + Williams',
    launch_date: '2024-06-05',
  },
  {
    id: 'dock-htv_x',
    name: 'HTV-X1 — first H3-launched resupply',
    launcher: 'H3 · JAXA / Mitsubishi cargo successor',
    launch_date: '2025-10-26',
  },
];

/**
 * Truss-segment STS install flights (10 segments), P6's move from Z1 to
 * the port end, AMS-02, the Bishop airlock (`add-` for an element off the
 * truss) and the 4 iROSA campaigns (`truss-irosa-*`) on the existing mast
 * bases. Animated in chronological order by the assembly walker.
 */
export const ISS_TRUSS_PHASES: readonly IssTrussPhase[] = [
  {
    id: 'truss-z1',
    name: 'Z1 truss + PMA-3 (STS-92)',
    launcher:
      'STS-92 Discovery · Wisoff + López-Alegría + Chiao + McArthur + Wakata + Duffy + Melroy',
    launch_date: '2000-10-11',
  },
  {
    id: 'truss-p6',
    name: 'P6 truss + first solar arrays (STS-97)',
    launcher: 'STS-97 Endeavour · arrays 2B + 4B on Z1, first US solar arrays',
    launch_date: '2000-11-30',
  },
  {
    id: 'truss-s0',
    name: 'S0 centre truss + Mobile Transporter (STS-110)',
    launcher: 'STS-110 Atlantis · spine of the truss assembly',
    launch_date: '2002-04-08',
  },
  {
    id: 'truss-s1',
    name: 'S1 starboard truss (STS-112)',
    launcher: 'STS-112 Atlantis · CETA cart + S-band radio',
    launch_date: '2002-10-07',
  },
  {
    id: 'truss-p1',
    name: 'P1 port truss (STS-113)',
    launcher: 'STS-113 Endeavour · matching CETA on port side',
    launch_date: '2002-11-23',
  },
  {
    id: 'truss-p3p4',
    name: 'P3/P4 truss + solar arrays 2A + 4A (STS-115)',
    launcher: 'STS-115 Atlantis · first post-Columbia construction flight',
    launch_date: '2006-09-09',
  },
  {
    id: 'truss-p5',
    name: 'P5 truss spacer (STS-116)',
    launcher: 'STS-116 Discovery · port-side spacer for outboard P6',
    launch_date: '2006-12-09',
  },
  {
    id: 'truss-s3s4',
    name: 'S3/S4 truss + solar arrays 1A + 3A (STS-117)',
    launcher: 'STS-117 Atlantis · matching starboard pair',
    launch_date: '2007-06-08',
  },
  {
    id: 'truss-s5',
    name: 'S5 truss spacer (STS-118)',
    launcher: 'STS-118 Endeavour · starboard-side spacer',
    launch_date: '2007-08-08',
  },
  {
    id: 'truss-p6-move',
    name: 'P6 moved to the port end of the truss (STS-120)',
    launcher: 'STS-120 Discovery · P6 off Z1 onto P5, its arrays redeployed',
    launch_date: '2007-10-23',
  },
  {
    id: 'truss-s6',
    name: 'S6 truss + final solar arrays 1B + 3B (STS-119)',
    launcher: 'STS-119 Discovery · completed the 8-wing solar array',
    launch_date: '2009-03-15',
  },
  {
    id: 'truss-ams',
    name: 'AMS-02 on the S3 truss (STS-134)',
    launcher: 'STS-134 Endeavour · the Alpha Magnetic Spectrometer',
    launch_date: '2011-05-16',
  },
  {
    id: 'add-bishop',
    name: 'Bishop airlock on Tranquility (SpaceX CRS-21)',
    launcher: 'Falcon 9 · the first commercial airlock',
    launch_date: '2020-12-06',
  },
  {
    id: 'truss-irosa-1',
    name: 'iROSA arrays 2B + 4B on P6 (Expedition 65)',
    launcher: 'EVA installs on 16 and 25 June 2021',
    launch_date: '2021-06-16',
  },
  {
    id: 'truss-irosa-2',
    name: 'iROSA arrays 3A + 4A on S4 and P4 (Expedition 68)',
    launcher: 'EVA installs on 3 and 22 December 2022',
    launch_date: '2022-12-03',
  },
  {
    id: 'truss-irosa-3',
    name: 'iROSA arrays 1B + 1A on S6 and S4 (Expedition 69)',
    launcher: 'EVA installs on 9 and 15 June 2023',
    launch_date: '2023-06-09',
  },
  {
    id: 'truss-irosa-4',
    name: 'iROSA arrays 2A + 3B on P4 and S6 (Expedition 75)',
    launcher: 'EVA installs on 29 October and 5 November 2026',
    launch_date: '2026-10-29',
  },
];
