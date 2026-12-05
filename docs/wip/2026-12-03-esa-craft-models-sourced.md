# ESA craft models: dimensions and sources (2026-12-03)

Builders: `src/lib/three/showcase/esa-earth-observers.ts`, reached by `src/lib/three/fly-craft.ts`
(`FLY_CRAFT`, by builder name). WebSearch and WebFetch were not available when these were built, so
nothing here was checked against an ESA or manufacturer page in that session. "Repo" means a figure
that is in the mission record's `credit` or `payload` text (`static/data/missions/**`), which cites
ESA. "Brief" means the figure came in the task brief, from the operator's side, without a
page cited. "Estimated" means judged by eye from what the craft looks like, with no figure behind it.

Why these are not in `SHOWCASE` (and so not in `showcase-index.ts`): `lineup-catalog.test.ts`
requires every `SHOWCASE` key to be a /fleet entry id. None of the five has a fleet entry
(`sentinel-copernicus` is a constellation record, not Sentinel-1C), and adding one needs 14 locale
overlays. When fleet entries exist, move `ESA_OBSERVER_MODELS` into `SHOWCASE` under those ids.

## LISA Pathfinder (`buildLisaPathfinder`, 2.9 m tall, flown stacked)

| Dimension | Value | Source |
| --- | --- | --- |
| Launch mass | 1,910 kg | Repo (`l1/lisa-pathfinder.json`, Wikipedia; 1,906 kg in the Vega launch list not used). Not drawn. |
| Separable propulsion module, jettisoned 22 Jan 2016 | stacked below the science module | Repo (ESA overview) |
| Science module width | 2.1 m across the flats (corner radius 1.15 m) | Brief |
| Science module height | 1.0 m | Brief |
| Propulsion module drum | 1.4 m tall, same octagon | Estimated |
| Engine bell below the drum | 0.3 m | Estimated |
| Overall height | 2.9 m | Estimated, from the parts above |
| Solar array on the top deck | octagonal, full deck | Brief; cell layout estimated |
| Radiator patches, thruster pods, star trackers | placed by eye | Estimated |

## IXV (`buildIxv`, lying on its belly, nose to +z)

| Dimension | Value | Source |
| --- | --- | --- |
| Length | 5 m | Repo (`earth/ixv.json`, ESA press release) |
| Mass | about 2 tonnes; 1,845 kg | Repo (ESA rounded; Wikipedia Vega launch list). Not drawn. |
| Width | 2.2 m | Brief |
| Height | 1.5 m | Brief |
| Two body flaps at the rear, deflected | 0.7 m wide, 0.6 m long, 16 deg | Estimated |
| Dark C/SiC nose and windward shell, lighter back | colours | Brief (nose and windward); the back's colour estimated |
| Body cross-section and nose plan shape | superellipse loft | Estimated |

## Aeolus (`buildAeolus`, 3.6 m tall)

| Dimension | Value | Source |
| --- | --- | --- |
| Mass | 1,360 kg (ESA), 1,357 kg (brief) | Repo; not drawn |
| Bus, stowed | 4.3 x 1.9 x 2.0 m | Brief |
| ALADIN primary mirror | 1.5 m (tube drawn 1.64 m across with its baffle wall) | Brief |
| Telescope axis | 35 deg off nadir, toward +x | Brief |
| Telescope tube length | 1.5 m | Estimated |
| Solar wings | two wings of two panels, 9 m tip to tip | Brief, marked "verify": not verified. I recall Aeolus flying with one solar wing, not two; the brief's two-wing layout was kept. |
| Panel size, yokes, antenna, radiator | placed by eye | Estimated |

## Sentinel-1C (`buildSentinel1`, 2.9 m tall)

| Dimension | Value | Source |
| --- | --- | --- |
| C-band SAR antenna | 12.3 m x 0.82 m (drawn 0.84), five panels | Brief |
| Bus | 3.9 x 2.6 x 2.5 m | Estimated, from memory of the Sentinel-1 facts page; not verified |
| Solar wings | two wings of three panels, 10.4 m tip to tip | Brief said "about 10 m"; panel size estimated |
| Mass | 2,186 kg | Brief; the repo's ESA facts page gives 2,185 kg for the series and no mass for 1C. Not drawn. |
| Antenna tilt (30 deg below the horizontal), mounting arms | placed by eye | Estimated |

## Biomass (`buildBiomass`, 13.2 m tall)

| Dimension | Value | Source |
| --- | --- | --- |
| Reflector | 12 m, deployable mesh | Repo (`earth/biomass.json`, ESA) |
| Boom | 7.5 m, three-stage deployment | Repo (ESA) |
| Mass | 1,250 kg (brief); repo has 1,170 kg (Wikipedia) and 1,240 kg (CNES) | Not drawn |
| Bus | 2.5 x 2.5 x 3.0 m | Estimated |
| Reflector focal length 7.9 m (shallow parabolic dish, not the offset section the flight reflector is) | | Estimated |
| Boom angle 70 deg, reflector turned toward the feed | | Estimated |
| Feed array on the bus | placed by eye | Estimated; "on the bus" is from the brief |
| One solar wing, two panels of 3.0 x 2.6 m | | Brief (one wing); panel size estimated |

## Not covered

No figure above was read from an ESA, Airbus, Thales or Northrop Grumman page by this work. The
masses are not drawn. Every "estimated" row is a judgement, and the Aeolus and Sentinel-1C wing counts
and spans, the Sentinel-1C bus and the IXV width and height are the figures most worth checking
against an ESA page before they are called sourced.
