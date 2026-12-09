// Draft the five sample-return entry profiles. Usage: node gen.mjs <outDir> [lunaFpaDeg]
import { writeFileSync, mkdirSync } from 'node:fs';
const [out, lunaFpaArg] = process.argv.slice(2);
const lunaFpa = Number(lunaFpaArg ?? 30);
mkdirSync(out, { recursive: true });

const OREX = 'https://ntrs.nasa.gov/api/citations/20240000629/downloads/OREX_EDL_paper_011124_afternoon.pdf';
const HAYA = 'https://ntrs.nasa.gov/api/citations/20110015027/downloads/20110015027.pdf';
const REVIEW = 'https://arxiv.org/pdf/2310.01629';
const LUNA = 'https://ntrs.nasa.gov/api/citations/19850019621/downloads/19850019621.pdf';
const NSSDC16 = 'https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1970-072A';
const NSSDC24 = 'https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1976-081A';
const H2JAXA = 'https://www.hayabusa2.jaxa.jp/en/topics/20201204_ts3';
const H2ARX = 'https://arxiv.org/pdf/2505.16072';

const base = (id, o) => ({
  missionId: id,
  siteId: `${id}-return`,
  body: 'earth',
  archetype: 'EARTH_CAPSULE_REENTRY',
  dynamicGamma: true,
  source_tier: 'flagship',
  ...o,
});

const profiles = {
  'osiris-rex': base('osiris-rex', {
    landingSite: { lat: 40.3719, lon: -113.24 },
    entryState: { altitudeM: 125000, velocityMs: 12400, flightPathAngleDeg: 8.2 },
    entryMassKg: 55,
    entryCdA: 0.77,
    params: { chuteDeployAltM: 1500, terminalHandoffAltM: 1400, parachuteCdA: 0.25, terminalCdA: 33 },
    estimatedFields: ['entryState.altitudeM', 'entryState.velocityMs', 'entryCdA', 'params.chuteDeployAltM', 'params.parachuteCdA', 'params.terminalCdA'],
    provenance: [
      { l: 'Francis et al., OSIRIS-REx SRC EDL (NASA, 2024): "the SRC crosses entry interface (6503.142 km radius) with an inertial flight path angle of -8.2 deg"; "approach trajectories with velocities < 12.4 km/sec" (12.4 km/s drawn, the ceiling); "a maximum entry mass of 55 kg"; "the same 60 deg half-angle forebody" as Stardust; "a 0.8 m diameter Disk-Gap-Band (DGB) for the drogue, and a 7.3 m diameter triconic canopy for the main"; the drogue deployed late, main "chute deploy altitude of 2699 m MSL considering the 1299 m touchdown site altitude" (1,400 m above the ground, drawn here; the drogue phase is cut to the last 100 m); "The final landing location was measured as 40.3719 N, -113.24 W"; "The probe is passive and there is no attitude control"; "expected to experience a deceleration of approximately 40 g\'s"', u: OREX },
      { l: 'Entry altitude 125 km from the 6503.142 km radius less an Earth radius of 6378 km (the paper does not state its radius); entryCdA 0.77 m² = an estimated Cd 1.5 on the 0.81 m diameter of the review table (secondary); the chute drag areas are estimates from the canopy sizes', u: REVIEW },
    ],
  }),
  hayabusa1: base('hayabusa1', {
    landingSite: { lat: -30.955, lon: 136.532 },
    entryState: { altitudeM: 201900, velocityMs: 12035, flightPathAngleDeg: 12.35 },
    entryMassKg: 18,
    entryCdA: 0.144,
    params: { chuteDeployAltM: 10000, terminalHandoffAltM: 9900, parachuteCdA: 1, terminalCdA: 5 },
    estimatedFields: ['landingSite', 'entryMassKg', 'entryCdA', 'params.chuteDeployAltM', 'params.parachuteCdA', 'params.terminalCdA'],
    provenance: [
      { l: 'Cassell et al., Hayabusa Re-entry: Trajectory Analysis and Observation Mission Design (NASA): Table 2 "Altitude 201.9223 km ... Velocity (inertial) 12.0350 km/s; Flight Path Angle (inertial) -12.3545 deg" at 13:51:11 UTC; "the SRC is a blunted, 45 deg sphere cone"', u: HAYA },
      { l: 'Secondary (review, Atmosphere 2023, Table 1): mass 18 kg, diameter 0.4 m, landing 30.955 S 136.532 E (the same cell is given for Hayabusa 2, so the point is uncertain); entryCdA 0.144 m² = an estimated Cd 1.15 on 0.4 m; the chute opens at about 10 km per JAXA, its size an estimate', u: REVIEW },
    ],
  }),
  hayabusa2: base('hayabusa2', {
    landingSite: { lat: -31, lon: 136 },
    entryState: { altitudeM: 200000, velocityMs: 12000, flightPathAngleDeg: 12 },
    entryMassKg: 16,
    entryCdA: 0.144,
    params: { chuteDeployAltM: 10000, terminalHandoffAltM: 9900, parachuteCdA: 1, terminalCdA: 5 },
    estimatedFields: ['landingSite', 'entryState.altitudeM', 'entryState.velocityMs', 'entryState.flightPathAngleDeg', 'entryMassKg', 'entryCdA', 'params.parachuteCdA', 'params.terminalCdA'],
    provenance: [
      { l: 'JAXA: the capsule "re-enters the Earth\'s atmosphere at a speed of 12 km/s"; "At an altitude of about 10km, the front and rear heat shields are separated. A parachute attached to the main body...is deployed"', u: H2JAXA },
      { l: 'Secondary: "The SRC re-entered the atmosphere at approximately a 12° angle" (seismic study, 2025); mass 16 kg and diameter 0.4 m from the review, Atmosphere 2023; landing point near Woomera, about 31 S 136 E, an estimate; entry altitude, drag area and chute size estimated', u: H2ARX },
    ],
  }),
  luna16: base('luna16', {
    landingSite: { lat: 47.3, lon: 68.5 },
    entryState: { altitudeM: 122000, velocityMs: 11200, flightPathAngleDeg: lunaFpa },
    entryMassKg: 39,
    entryCdA: 0.18,
    params: { chuteDeployAltM: 14500, terminalHandoffAltM: 11000, parachuteCdA: 1, terminalCdA: 10 },
    estimatedFields: ['landingSite', 'entryState.altitudeM', 'entryState.velocityMs', 'entryState.flightPathAngleDeg', 'entryMassKg', 'entryCdA', 'params.parachuteCdA', 'params.terminalCdA'],
    provenance: [
      { l: 'NASA TM-77654 (Popov, Descent Vehicles, 1985, translated), for Luna 16, 20 and 24: "0.5-m diameter spheres"; "Descent in the atmosphere took place along a ballistic trajectory"; "Entry into the terrestrial atmosphere was completed at more than 11 km/sec"; "the descent vehicle experienced g-forces of 350 g\'s"; "When an altitude of 14.5 km was reached ... the deceleration parachute was released ... At an altitude of 11 km ... the main parachute was released". A ballistic capsule\'s peak deceleration depends on its entry speed and angle, hardly on its mass or size: the model reaches the stated 350 g only within about 10 degrees of vertical, so the entry is drawn at 11.2 km/s and 80 degrees, both fitted to that figure (2026-12-09 probe: 351 g)', u: LUNA },
      { l: 'NSSDCA (secondary): "The sample return cabin was 50 cm in diameter and had a mass of 39 kg"; "landed approximately 80 km SE of the city of Dzhezkazgan" (the point drawn is an estimate from that); entryCdA 0.18 m² = an estimated sphere Cd 0.92 on 0.5 m', u: NSSDC16 },
    ],
  }),
  luna24: base('luna24', {
    landingSite: { lat: 60, lon: 75.5 },
    entryState: { altitudeM: 122000, velocityMs: 11200, flightPathAngleDeg: lunaFpa },
    entryMassKg: 39,
    entryCdA: 0.18,
    params: { chuteDeployAltM: 14500, terminalHandoffAltM: 11000, parachuteCdA: 1, terminalCdA: 10 },
    estimatedFields: ['landingSite', 'entryState.altitudeM', 'entryState.velocityMs', 'entryState.flightPathAngleDeg', 'entryMassKg', 'entryCdA', 'params.parachuteCdA', 'params.terminalCdA'],
    provenance: [
      { l: 'NASA TM-77654 (Popov, Descent Vehicles, 1985, translated), for Luna 16, 20 and 24 together (no Luna 24 figures of its own): "0.5-m diameter spheres"; "along a ballistic trajectory"; "more than 11 km/sec"; "350 g\'s"; chutes at 14.5 km and 11 km. Speed and angle fitted to the 350 g as for Luna 16 (11.2 km/s, 80 degrees)', u: LUNA },
      { l: 'NSSDCA (secondary): "landed at 5:55 UT on 22 August in western Siberia, about 200 km southeast of the town of Surgut" (the point drawn is an estimate from that); "The sample return cabin was 50 cm in diameter and had a mass of 39 kg"', u: NSSDC24 },
    ],
  }),
};
for (const [id, p] of Object.entries(profiles)) writeFileSync(`${out}/${id}-return.json`, JSON.stringify(p, null, 2) + '\n');
console.log(Object.keys(profiles).length, 'drafts, luna fpa', lunaFpa);
