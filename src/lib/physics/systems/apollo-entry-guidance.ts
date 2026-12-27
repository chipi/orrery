/**
 * KERNEL SYSTEMS — the Apollo command module's closed-loop entry guidance (ADR-104).
 *
 * A port of the entry steering the CMC flew on the lunar returns, from the Colossus 249 listing
 * (`REENTRY_CONTROL.agc`, Apollo 9 build) with the equations of MIT/IL R-532 ("Reentry Guidance
 * for Apollo", 1967) and the mission-planning account in NASA TN D-6725 (Graves and Harpold).
 * Every 2 s it reads the sensed deceleration D, the sink rate Rdot and the speed V, and commands a
 * roll angle. The programs, as the listing sequences them:
 * - P63/P64 INITROLL: hold the initial lift-up roll until D exceeds KA, then constant drag until
 *   Rdot rises above −700 ft/s;
 * - P64 HUNTEST: predict the range of a skip at the nominal L/D from here; too long, keep flying
 *   constant drag; within 25 nmi, hand over to UPCONTROL;
 * - P65 UPCONTROL: steer the skip (the super-circular phase) along a reference;
 * - P66 KEPLER: above the air, hold the last roll;
 * - P67 FINAL: steer to the target against the stored reference trajectory, with the g-limiter;
 *   steering stops below 1,000 ft/s.
 * After each command, the lateral logic reverses the roll when the crossrange to the target leaves
 * a deadband that shrinks with speed (the roll reversals).
 *
 * The listing works in feet, ft/s, ft/s² and nautical miles; so does this port, so each constant
 * reads as the listing's. Conversion happens only at the boundary (`stepApolloEntry`'s caller).
 * Constants carry the listing's own comment. Where R-532 (an OCR scan) and the listing disagree,
 * the listing wins and the difference is noted. One departure: HUNTEST's secant iteration on LEWD,
 * which the AGC spread over later passes while holding the roll, runs to completion in one pass.
 */

const G = 32.2; // ft/s² (the listing's 25 g = 805 ft/s²)
const FT_PER_NMI = 6076.115;
const NMI_PER_RAD = 21600 / (2 * Math.PI); // the listing's range unit (21600 nmi = 2π)

/** The flown constants (Colossus 249 `REENTRY CONSTANTS`, page 834 of the listing). */
export const CMC_ENTRY = {
  /** `VS = VSAT = 25766.1973 FT/SEC`: circular speed, the unit of VSQ. */
  vsatFps: 25766.1973,
  /** Scale height, from `2HS … 2 28500 25 32.2/(4 VS VS)` (R-532's OCR reads 23,500). */
  hsFt: 28500,
  /** `RE` in `C12 … 32 28500/(21202900 2 PI)`. */
  reFt: 21202900,
  /** `C1` in `2C1HS … 2 1.25 28500 805/(2 VS)SQ`. */
  c1: 1.25,
  /** 0.05 g: P63 → P64 ("until D > .05G"). */
  d005Fps2: 0.05 * G,
  /** `VFINAL1 = 27000 / 2 VS`: below it the entry is sub-orbital, straight to the final phase. */
  vfinal1Fps: 27000,
  /** `VFINAL … 26600/2 VS`, with `1/K44 … 2 VS/19749550`: the initial-roll direction test. */
  vfinalFps: 26600,
  k44: 19749550,
  /** `KA = LEQ^3/(1/KA1) + KA2`, `1/KA1 = 25/(1.3 64)`, `KA2 = .2/25`: KA = 0.2 g + 1.3 (VSQ−1)³ g. */
  ka1: 1.3,
  ka2G: 0.2,
  /** `D0 = KA3 LEQ + KA4`, `KA3 = 90 4/805`, `KA4 = 40/805`: D0 = 40 + 90 (VSQ−1) ft/s². */
  ka3: 90,
  ka4Fps2: 40,
  /** `VRCONT … 700/2 VSAT`: INITROLL hands over to HUNTEST when Rdot rises above −700 ft/s. */
  vrcontFps: 700,
  /** `K1D … =C16 805/256 = .01 805/256`. */
  c16: 0.01,
  /** `K2D … -C17 2VS/256 = -.001 2VS/256`. */
  c17: 0.001,
  /** `C20 … (175 FPSS) LIFT UP IF ABOVE C20`: no lift-down above 5.44 g. */
  c20Fps2: 175,
  /** `C21 … 140/805`: above it UPCONTROL suppresses the lateral switch. */
  c21Fps2: 140,
  /** HUNTEST start values: `LEWD1 = .15`, `DLEWD0 = -.05`. */
  lewd1: 0.15,
  dlewd0: -0.05,
  /** `Q7F … 6/805  (VALUE OF Q7 IN FIXED MEM.)`: the drag that ends UPCONTROL. */
  q7fFps2: 6,
  /** `Q7FKDMIN … 6.5/805`: KEPLER → FINAL. */
  q7fKdminFps2: 6.5,
  /** `Q7MIN = KA4 = 40/805`: UPCONTROL updates its gain factor only above it. */
  q7minFps2: 40,
  /** `VLMIN … 18000/2 VS`: a predicted exit speed below it skips UPCONTROL. */
  vlminFps: 18000,
  /** `25NM`: HUNTEST's range tolerance. */
  huntTolNmi: 25,
  /** `Q19 = .5`: the GAMMAL1 smoothing. */
  q19: 0.5,
  /** `CH1 … 16 CH1/25 = 16 (1) /25` (R-532's OCR value is garbled) and `CHOOK … .25/16`. */
  ch1: 1,
  chook: 0.25,
  /** `Q21 … 500/21600`, `Q22 … -1152/21600`: Q2 = −1152 + 500 LAD (nmi). */
  q2a: -1152,
  q2b: 500,
  /** `Q3 … .07 2VS/21600` (nmi per ft/s). */
  q3: 0.07,
  /** `Q5 … .3 23500/21600` (nmi per rad) and `Q6 … 2 DEG` (rad). */
  q5: 0.3 * 23500,
  q6: 0.0349,
  /** `1/KB1 … 1 / 3.4`, `-1/KB2 … -1/(.0034 2 VS)`: the UPCONTROL gains. */
  kb1: 3.4,
  kb2: 0.0034,
  /** The UPCONTROL "nonlinear circuit for reducing high gain": slope 0.1 above a 0.1 change. */
  upGainKnee: 0.1,
  /** `C18 … 500/2VS`: UPCONTROL goes straight to FINAL when V < VL + C18 on the way down. */
  c18Fps: 500,
  /** `VQUIT … 1000 /2VS`: steering stops. */
  vquitFps: 1000,
  /**
   * The g-limiter's GMAX. TN D-6725: "if the predicted load factor exceeds 10g". The Colossus 249
   * listing reads `GMAX/2 … 8 GS / 2`. Which value flew on the lunar missions is not found; ADR-104.
   */
  gmaxFps2: 10 * G,
  /** `KLAT = LAD/24` (`LATSLOPE = 1/12TH … SR1`) and `LATBIAS … APPRX .5 NM` (0.00012 rad). */
  klatPerLad: 1 / 24,
  latBiasRad: 0.00012,
  /** `L/DCMINR = LAD COS(15)`. */
  cos15: 0.965,
  /** `LOD`, the final phase's nominal L/D, is a pad load (`LODPAD`); R-532 lists .18. */
  lod: 0.18,
  /** The guidance cycle: "entered every two seconds" (R-532 p. 4-3). */
  cycleS: 2,
};

/**
 * The final-phase reference trajectory (`VREFER`, 13 points), decoded from the listing's scaling:
 * V = x·2VS; dR/dD = x·2700/805 (nmi per ft/s²); dR/dRdot = −x·2700/2VS (nmi per ft/s);
 * Rdot_ref = x·2VS; range to go = x·2700 nmi; D_ref = −x·805; dR/d(L/D) = x·2700 nmi.
 * Matches R-532's table (p. 4-33) to its OCR, with F3 doubled at the low speeds.
 */
const VS2 = 2 * CMC_ENTRY.vsatFps;
const REF_RAW = {
  v: [
    0.019288, 0.040809, 0.076107, 0.122156, 0.165546, 0.196012, 0.271945, 0.309533, 0.356222,
    0.404192, 0.448067, 0.456023, 0.67918,
  ],
  drda: [
    -0.010337, -0.01655, -0.026935, -0.042039, -0.058974, -0.070721, -0.098538, -0.107482,
    -0.147762, -0.193289, -0.602557, -0.99999, -0.99999,
  ],
  mdrdrdot: [
    -0.0478599, -0.0683663, -0.1343468, -0.2759846, -0.4731437, -0.6472087, -1.171693, -1.466382,
    -1.905171, -2.54799, -4.15122, -5.813617, -5.813617,
  ],
  rdotref: [
    -0.0134001, -0.013947, -0.013462, -0.011813, -0.0095631, -0.00806946, -0.006828, -0.00806946,
    -0.0109791, -0.0151498, -0.0179817, -0.0159061, -0.0159061,
  ],
  rtogo: [
    0.0008067, 0.0032963, 0.0081852, 0.017148, 0.027926, 0.037, 0.063298, 0.077889, 0.098815,
    0.127519, 0.186963, 0.238148, 0.294185185,
  ],
  maref: [
    -0.051099, -0.074534, -0.101242, -0.116646, -0.12236, -0.127081, -0.147453, -0.155528,
    -0.149565, -0.118509, -0.034907, -0.00795, -0.00795,
  ],
  y: [
    0.004491, 0.008081, 0.01603, 0.035815, 0.069422, 0.104519, 0.122, 0.172407, 0.252852, 0.363148,
    0.512963, 0.558519, 0.558519,
  ],
};
export const FINAL_REFERENCE = REF_RAW.v.map((v, i) => ({
  vFps: v * VS2,
  dRdD: (REF_RAW.drda[i] * 2700) / 805,
  dRdRdot: -(REF_RAW.mdrdrdot[i] * 2700) / VS2,
  rdotRefFps: REF_RAW.rdotref[i] * VS2,
  rtogoNmi: REF_RAW.rtogo[i] * 2700,
  dRefFps2: -REF_RAW.maref[i] * 805,
  yNmi: REF_RAW.y[i] * 2700,
}));

const vsqOf = (vFps: number) => (vFps / CMC_ENTRY.vsatFps) ** 2;

/** KA (ft/s²), the drag that ends the initial roll, from the speed at 0.05 g. */
export function cmcKaFps2(vFps: number): number {
  return (CMC_ENTRY.ka2G + CMC_ENTRY.ka1 * (vsqOf(vFps) - 1) ** 3) * G;
}

/** D0 (ft/s²), the constant-drag target, from the speed at 0.05 g. */
export function cmcD0Fps2(vFps: number): number {
  return CMC_ENTRY.ka4Fps2 + CMC_ENTRY.ka3 * (vsqOf(vFps) - 1);
}

/** The CMC's entry programs as the HUD names them. */
export type CmcEntryPhase =
  | 'pre-entry' // P63, below 0.05 g
  | 'initial-roll' // P64, holding the initial roll until D > KA
  | 'constant-drag' // P64, constant drag (before and during HUNTEST)
  | 'upcontrol' // P65
  | 'kepler' // P66
  | 'final' // P67, steering
  | 'steering-off'; // P67, below VQUIT

/** What the CMC senses each cycle (the PIPAs and the state vector). */
export interface CmcSense {
  /** Inertial speed (ft/s). */
  vFps: number;
  /** Altitude rate (ft/s), negative descending. */
  rdotFps: number;
  /** Sensed aerodynamic acceleration (ft/s²). */
  dFps2: number;
  /** Range to the target along the ground track (nmi); negative once past it. */
  rangeToGoNmi: number;
  /** The target's angle off the trajectory plane (rad), positive to the left (`LATANG = RT.UNI`). */
  latAngRad: number;
}

/** The commanded roll. */
export interface CmcCommand {
  /** Roll from lift-up (deg), positive lifts to the right. */
  rollDeg: number;
  phase: CmcEntryPhase;
  /** Program number shown on the DSKY. */
  program: 63 | 64 | 65 | 66 | 67;
  /** This cycle reversed the roll (the lateral deadband was crossed). */
  reversed: boolean;
  /** HUNTEST ran this cycle. */
  huntest: boolean;
}

type Mode = 'initroll' | 'huntest' | 'upcontrol' | 'kepler' | 'final' | 'steeroff';

const sgn = (x: number) => (x < 0 ? -1 : 1);

/**
 * A fresh entry computer for a capsule of lift-to-drag ratio `lad` (the `LADPAD` load). Call
 * `step` every `CMC_ENTRY.cycleS` seconds from the entry interface on. Pure apart from its own
 * state: no clock, no I/O.
 */
export function createApolloEntryComputer(
  lad: number,
  /** `direct`: never skip; where HUNTEST would start UPCONTROL it hands to the final phase (Orion's
   *  PredGuid on Artemis II, flown "without the skip entry", NTRS 20260006849). */
  opts: { gmaxFps2?: number; direct?: boolean } = {},
) {
  const K = CMC_ENTRY;
  const gmax = opts.gmaxFps2 ?? K.gmaxFps2;
  const ldcminr = lad * K.cos15;
  const klat = lad * K.klatPerLad;
  const q2 = K.q2a + K.q2b * lad;
  const twoHs = 2 * K.hsFt;
  const twoC1Hs = 2 * K.c1 * K.hsFt;

  let mode: Mode = 'initroll';
  let phase: CmcEntryPhase = 'pre-entry';
  let program: CmcCommand['program'] = 63;
  let inrlsw = false;
  let gonepast = false;
  let noswitch = false;
  let hind = false;
  let k2roll = 1;
  let ld = lad; // initial roll: lift up (Apollo 10's command was 0° at entry)
  let rollc = 0;
  let kat = 0;
  let d0 = 0;
  // HUNTEST / UPCONTROL state.
  let lewd = K.lewd1;
  let dlewd = K.dlewd0;
  let diffold = 0;
  let q7 = K.q7fFps2;
  let a0 = 0;
  let a1 = 0;
  let v1 = 0;
  let alp = 0;
  let fact1 = 0;
  let fact2 = 0;
  let vl = 0;
  let gammal1 = 0;
  let vs1 = K.vsatFps;
  let dvl = 0;
  let dhook = 1;
  let ahookdv = 0;
  let factor = 1;

  let s: CmcSense;
  let d = 0;
  let vsq = 0;
  let leq = 0;
  let reversed = false;
  let huntRan = false;

  const lateral = (ldIn: number): void => {
    // LIMITL/D → L350 … L355: the lateral deadband and the roll reversal.
    let ld1 = ldIn;
    if (!gonepast) {
      let y = klat * vsq + K.latBiasRad;
      const side = s.latAngRad * k2roll;
      let skip = false;
      if (Math.abs(ldIn) >= ldcminr) {
        if (side < 0) {
          ld1 = ldcminr * sgn(ldIn); // L357: a 15° (or 165°) roll toward the target
          skip = true;
        } else y /= 2;
      }
      if (!skip && side - y >= 0) {
        if (noswitch) noswitch = false;
        else {
          k2roll = -k2roll;
          reversed = true;
        }
      }
    }
    const c = Math.max(-1, Math.min(1, ld1 / lad));
    rollc = ((Math.acos(c) * 180) / Math.PI) * k2roll;
    noswitch = false;
  };

  const glimiter = (ldIn: number): void => {
    let out = ldIn;
    if (d - gmax / 2 >= 0) {
      if (d - gmax >= 0) out = lad;
      else {
        const xlim = Math.sqrt(
          twoHs * (gmax - d) * (leq / gmax + lad) + ((twoHs * gmax) / s.vFps) ** 2,
        );
        if (s.rdotFps + xlim < 0) out = lad;
      }
    }
    ld = out;
    lateral(out);
  };

  const negtests = (ldIn: number): void => {
    // Overflow (|L/D| ≥ 1) goes to GOMAXL/D, which falls into the g-limiter.
    if (Math.abs(ldIn) >= 1) return glimiter(lad * sgn(ldIn));
    let out = ldIn;
    if (d - K.c20Fps2 >= 0 && out < 0) out = 0; // "ROLL OVER TOP, REGARDLESS"
    ld = out;
    lateral(out);
  };

  const constd = (): void => {
    phase = 'constant-drag';
    const rdotRef = (-twoHs * d0) / s.vFps;
    negtests(-leq / d0 + K.c16 * (d - d0) - K.c17 * (s.rdotFps - rdotRef));
  };

  const prefinal = (): void => {
    mode = 'final';
    program = 67;
    predict3();
  };

  const predict3 = (): void => {
    if (s.vFps < K.vquitFps) {
      mode = 'steeroff';
      phase = 'steering-off';
      return; // the last roll is held
    }
    phase = 'final';
    const ref = FINAL_REFERENCE;
    let j = ref.length - 2;
    while (j > 0 && ref[j].vFps > s.vFps) j -= 1;
    const a = ref[j];
    const b = ref[j + 1];
    const f = Math.max(0, Math.min(1, (s.vFps - a.vFps) / (b.vFps - a.vFps)));
    const lerp = (k: keyof (typeof ref)[number]) => a[k] + f * (b[k] - a[k]);
    const predang =
      lerp('rtogoNmi') +
      lerp('dRdD') * (d - lerp('dRefFps2')) +
      lerp('dRdRdot') * (s.rdotFps - lerp('rdotRefFps'));
    if (s.rangeToGoNmi < 0) gonepast = true;
    if (gonepast) return glimiter(-lad);
    // `L/D = LOD + (THETA - PREDANG)/Y`; the listing's scaling makes the factor 4 (R-532 p. 4-33).
    const out = K.lod + (4 * (s.rangeToGoNmi - predang)) / lerp('yNmi');
    glimiter(Math.abs(out) >= 1 ? lad * sgn(out) : out);
  };

  const kep2 = (): void => {
    mode = 'kepler';
    phase = 'kepler';
    program = 66;
    if (d - K.q7fKdminFps2 > 0) return prefinal();
    if (d < K.d005Fps2) rollc = 0;
  };

  const upcontrl = (): void => {
    mode = 'upcontrol';
    phase = 'upcontrol';
    program = 65;
    if (d - K.c21Fps2 >= 0) noswitch = true;
    if (s.vFps - v1 >= 0) {
      // DOWNCNTL: fly to the HUNTEST pull-out point along a reference drag.
      const rdtr = lad * (v1 - s.vFps);
      const dref = (s.vFps / v1) ** 2 * a0 - ((v1 - s.vFps) ** 2 * lad) / twoC1Hs;
      return negtests(lad - K.c17 * (s.rdotFps - rdtr) + K.c16 * (d - dref));
    }
    if (d - q7 < 0) return kep2();
    if (s.rdotFps < 0 && s.vFps - vl - K.c18Fps < 0) return prefinal();
    if (d - a0 >= 0) {
      ld = lad;
      return lateral(lad);
    }
    const vref = fact1 * (1 - Math.sqrt(Math.max(0, fact2 * d + alp)));
    let rdotref = lewd * (v1 - vref);
    if (vs1 - vref >= 0) {
      const dv = vs1 - vref;
      rdotref -= (K.ch1 * G * dv * dv * (1 + (ahookdv * dv) / dvl)) / (dhook * vref);
    }
    if (d - K.q7minFps2 >= 0) factor = (d - q7) / (a1 - q7);
    let dld = -K.kb2 * factor * (K.kb1 * factor * (s.rdotFps - rdotref) + s.vFps - vref);
    if (Math.abs(dld) > K.upGainKnee)
      dld = sgn(dld) * (K.upGainKnee + K.upGainKnee * (Math.abs(dld) - K.upGainKnee));
    negtests(lewd + dld);
  };

  /** One HUNTEST pass; returns 'iterate' when the LEWD secant wants another pass. */
  const huntestPass = (): 'done' | 'iterate' => {
    const { vFps: v, rdotFps: rdot } = s;
    a1 = d;
    const tem1b = rdot < 0 ? lad : lewd;
    v1 = v + rdot / tem1b;
    a0 = (v1 / v) ** 2 * (d + (rdot * rdot) / (twoC1Hs * tem1b));
    if (rdot >= 0) a1 = a0;
    if (ld < 0) v1 -= K.vquitFps;
    alp = (twoC1Hs * a0) / (lewd * v1 * v1);
    fact1 = v1 / (1 - alp);
    fact2 = (alp * (alp - 1)) / a0;
    vl = fact1 * (1 - Math.sqrt(Math.max(0, fact2 * q7 + alp)));
    gammal1 = (lewd * (v1 - vl)) / vl;
    if (vl - K.vlminFps < 0) {
      prefinal();
      return 'done';
    }
    let vbars = (vl / K.vsatFps) ** 2;
    if (K.vsatFps - vl < 0) {
      constd(); // BECONSTD: stay in HUNTEST, fly constant drag
      return 'done';
    }
    dvl = K.vsatFps - vl;
    vs1 = K.vsatFps;
    if (K.vsatFps - v1 >= 0) {
      dvl -= K.vsatFps - v1; // = V1 − VL
      vs1 = v1;
    }
    dhook = ((1 - vs1 / fact1) ** 2 - alp) / fact2;
    ahookdv = K.chook * (dhook / q7 - 1);
    let gammal = gammal1 - (K.ch1 * G * dvl * dvl * (1 + ahookdv)) / (dhook * vl * vl);
    if (gammal < 0) {
      // NEGAMA: move VL so the exit flight-path angle is zero, and Q7 with it.
      const dvlA =
        (gammal * vl) / 3 / (lewd / 3 - (dvl * (2 / 3 + ahookdv) * K.ch1 * G) / (dhook * vl));
      vl += dvlA;
      q7 = ((1 - vl / fact1) ** 2 - alp) / fact2;
      vbars = (vl / K.vsatFps) ** 2;
      gammal = 0;
    }
    gammal1 += K.q19 * (gammal - gammal1);
    // RANGER: the predicted range, in radians.
    const cosg = 1 - (gammal * gammal) / 2;
    const e = Math.sqrt(1 + (vbars - 2) * vbars * cosg * cosg);
    const askep = 2 * Math.asin(Math.max(-1, Math.min(1, (vbars * cosg * gammal) / e)));
    const asp1 = (q2 + K.q3 * vl) / NMI_PER_RAD;
    const aspup = ((K.hsFt / K.reFt) * Math.log((vl * vl * a0) / (v1 * v1 * q7))) / gammal1;
    const aspdwn = (-rdot * v) / (a0 * lad * K.reFt);
    const asp3 = (K.q5 * (K.q6 - gammal)) / NMI_PER_RAD;
    const asp = askep + asp1 + aspup + aspdwn + asp3;
    const diff = asp - s.rangeToGoNmi / NMI_PER_RAD;
    if (Math.abs(diff) * NMI_PER_RAD - K.huntTolNmi < 0) {
      if (opts.direct) prefinal();
      else upcontrl(); // GOTOUPSY
      return 'done';
    }
    if (!hind && diff >= 0) {
      // DCONSTD: the skip would overshoot; keep flying constant drag.
      diffold = diff;
      q7 = K.q7fFps2;
      constd();
      return 'done';
    }
    // GETLEWD: a secant step on the nominal L/D of the skip.
    dlewd = (dlewd * diff) / (diffold - diff);
    if (lewd + dlewd < 0) dlewd = -lewd / 2;
    lewd += dlewd;
    hind = true;
    diffold = diff;
    q7 = K.q7fFps2;
    if (lewd >= 1) {
      lewd = 0.999;
      constd();
      return 'done';
    }
    return 'iterate';
  };

  const huntest = (): void => {
    mode = 'huntest';
    huntRan = true;
    for (let i = 0; i < 20; i += 1) if (huntestPass() === 'done') return;
    lateral(ld); // not converged this cycle: hold the roll (the AGC's side-tracked pass)
  };

  const initroll = (): void => {
    if (!inrlsw) {
      if (d < K.d005Fps2) return lateral(ld);
      program = 64;
      kat = cmcKaFps2(s.vFps);
      if (s.vFps < K.vfinal1Fps) {
        inrlsw = true;
        return kep2(); // an orbital-speed entry idles until 0.2 g, then the final phase
      }
      d0 = cmcD0Fps2(s.vFps);
      ld = lad;
      const r = s.rdotFps / s.vFps;
      if (s.vFps - K.vfinalFps + K.k44 * r * r * r >= 0) ld = -lad; // shallow: lift down
      inrlsw = true;
      phase = 'initial-roll';
      return lateral(ld);
    }
    if (s.rdotFps + K.vrcontFps >= 0) {
      // FOREHUNT
      diffold = 0;
      dlewd = K.dlewd0;
      lewd = K.lewd1;
      hind = false;
      q7 = K.q7fFps2;
      return huntest();
    }
    if (kat - d > 0) {
      phase = 'initial-roll';
      return lateral(ld);
    }
    constd();
  };

  return {
    step(sense: CmcSense): CmcCommand {
      s = sense;
      reversed = false;
      huntRan = false;
      // GETETA: the sensed drag carried forward half a cycle (DT/2 = 1 s).
      const d0Sensed = sense.dFps2;
      d =
        d0Sensed +
        d0Sensed * (-sense.rdotFps / K.hsFt - (2 * d0Sensed) / sense.vFps) * (K.cycleS / 2);
      vsq = (sense.vFps / K.vsatFps) ** 2;
      leq = (vsq - 1) * G;
      if (mode === 'initroll') initroll();
      else if (mode === 'huntest') huntest();
      else if (mode === 'upcontrol') upcontrl();
      else if (mode === 'kepler') kep2();
      else if (mode === 'final') predict3();
      return { rollDeg: rollc, phase, program, reversed, huntest: huntRan };
    },
  };
}

export type ApolloEntryComputer = ReturnType<typeof createApolloEntryComputer>;

export const CMC_UNITS = { G, FT_PER_NMI, NMI_PER_RAD };
