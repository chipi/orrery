# Mir content and images: report, 2026-11-27

Scope: data, English text and images for `/mir`, built like `/tiangong`. No `src/`, schema, loader or `validate-data.ts` change. Nothing committed or pushed. No paid API, no email address sent, User-Agent `orrery-data-fetch/1.0` on every request.

Sources opened this session (tags used below):

- [MHH] NASA RP-1357 Mir Hardware Heritage, full PDF read with pdftotext (`https://ntrs.nasa.gov/api/citations/19950016829/downloads/19950016829.pdf`).
- [MMC-18/20/21] NASA Mir Mission Chronicle chapters (`https://www.nasa.gov/wp-content/uploads/static/history/SP-4225/documentation/mmc/mirmc-mir18.pdf`, `-mir20.pdf`, `-mir21.pdf`), read with pdftotext.
- [RSW] RussianSpaceWeb pages `mir_core`, `mir_kvant`, `mir_kristall`, `mir_spektr`, `mir_priroda`, `mir_docking` (`https://www.russianspaceweb.com/<page>.html`), HTML stripped. `mir_kvant1`, `mir_kvant2`, `mir_dm`, `mir_modules` are 404.
- [WP] Wikipedia raw wikitext (infoboxes) of Mir, Mir Core Module, Kvant-1, Kvant-2, Kristall, Spektr, Priroda, Mir Docking Module, Soyuz-TM, Soyuz TM-1, Progress M-1, Space Shuttle Atlantis, STS-71/74/76/79/81/84/86/89/91. Used as a pointer and for infobox values, never alone for a number that NASA gives.
- [SRC-MODEL] `docs/wip/2026-11-27-mir-model-sourced.md` and [SRC-T15] `docs/wip/2026-11-27-w9-soyuz-t15-sourced.md` (cross-read, not re-opened for their own sources).

## 1. Files created

| File | Content |
|---|---|
| `static/data/mir-modules.json` | 7 modules: mir-core, kvant-1, kvant-2, kristall, spektr, docking-module, priroda |
| `static/data/mir-visitors.json` | 3 visitors: soyuz-tm, progress-m, space-shuttle |
| `static/data/mir-galleries.json` | slot counts: docking-module 5, kristall 4, kvant-1 3, kvant-2 3, mir-core 4, priroda 4, progress-m 4, soyuz-tm 4, space-shuttle 4, spektr 3 (38) |
| `static/data/mir-modules-hero-overrides.json` | empty `overrides` object, Tiangong format |
| `i18n-src/en-US/mir-modules/<id>.json` x7, `i18n-src/en-US/mir-visitors/<id>.json` x3 | name, description (all 173-203 chars, limit 240), function_detail |
| `static/images/mir-modules/<id>/NN.webp`, `-320/-640/-1280/-2048` rungs, `NN.1x1.jpg` | 188 files, 36 MB |
| `masters/mir-modules/<id>/NN.jpg` | 38 masters (git-LFS by `.gitattributes`), 98 MB |
| `static/credit-thumbs/images/mir-modules/...` | 38 credit thumbs |
| `scripts/link-fixes/2026-11-27-mir-gallery.json` | the reviewed map that `replace-gallery-slots.ts` ran from (38 slots, source, focal point, category, subject, alt) |

## 2. Files changed

Pipeline writes (done by the repo's scripts, not by hand): `static/data/image-provenance.json` (76 rows added: 38 `.webp` + 38 `.1x1.jpg`), `image-alt-text/<14 locales>.json`, `image-ladder.json`, `image-phashes.json`, `image-vision.json`, `credit-thumbs.json`, `entity-thumbs.json`, `mobile offline-manifest.json` (rebuilt with `build-offline-manifest.mjs`).

One hand patch to pipeline output: the Commons credit tool labelled 12 Mir rows `PD-Old` (6 files x 2) because the author field reads "National Aeronautics and Space Administration" or "NASAOriginal uploader was ...", which its `\bNASA\b` test misses. I set them to `PD-NASA` with the same url/rationale as the other `PD-NASA` rows, and the author of `docking-module/01` to `NASA` (the file's own templates are `PD-USGov-NASA`, and `PD-US` on the NARA/DPLA scans of NASA JSC film). Script: `/tmp/claude-1000/.../scratchpad/mir/fixlic.mjs`. The cleaner fix is to widen that regex in `build-image-provenance.ts` (not done: it changes a shared function).

`scripts/` Mir equivalents added (one line each): `rebuild-gallery-manifests.ts` (surface `mir-modules` -> `mir-galleries.json`), `build-entity-thumbs.ts` and its test, `mobile/build-offline-manifest.mjs`, `vision/add-card-rungs.mjs` (two maps), `vision/hero-crop-sheet.mjs`, `drop-gallery-slots.mjs`, `audit-image-usage.ts`, `image-depiction.ts`, `validate-image-depiction.ts` (status from `mir-modules.json` + `mir-visitors.json`), `validate-image-dupes.ts`, `validate-image-phash-dupes.ts`, `lib/staging.ts`, `delete-intra-entity-dupes.ts`, `build-image-provenance.ts` (walker agency default `NASA`). No `buildMirEntries` in `build-image-provenance.ts`: the rows came from `replace-gallery-slots.ts`; a full `build-image-provenance.ts` run was not tried and I do not know whether it keeps or drops these rows.

Not touched: `scripts/*.tmp.mjs`, `docs/wip/2026-11-23-pass2-tools/.*.tmp.mjs`, `scripts/validate-data.ts`, `site-routes.mjs`, `build-route-lastmod.mjs`, `e2e-affected.mjs`, `route-budget.json`, `validate-prod.mjs` (all modified by others).

## 3. Facts and their sources (data files)

Status for all 10 entries: `RETIRED` (schema enum is `ACTIVE | RETIRED`; no `DEORBITED`). No `docked_date` (Tiangong schema has no such field).

| Entry | Field values | Source |
|---|---|---|
| mir-core | launch 1986-02-19; Proton-K; mass 20,400 kg; length 13.13 m; designation 17KS base block (DOS-7) | [MHH] heading "Mir/DOS-7 (February 19, 1986-present)"; [MHH] 13.13 m, 20,400 kg (via [SRC-T15]); [RSW core] "17KS No. 12701", UR-500K (Proton); [WP core] DOS-7, Proton-K |
| kvant-1 | launch 1987-03-31; Proton-K; 11,000 kg; 5.8 m; 37KE | [MHH] 3.5.1 ("Length 5.8 m", module 11,000 kg), [SRC-MODEL] 1.1; [RSW kvant] 37KE, Proton; WP 31 Mar 1987 |
| kvant-2 | launch 1989-11-26; Proton-K; 19,565 kg; 13.73 m; 77KSD | [MHH] 3.6.1 (printed "Launch weight 19,565 kg, Length 13.73 m"); [SRC-MODEL] 1.2; [WP kvant-2] 77KSD, Proton-K |
| kristall | launch 1990-05-31; Proton-K; 19,640 kg; 13.73 m; 77KST | [MHH] 3.7.1 (19,640 kg, 13.73 m); [RSW kristall] 77KST, 31 May 1990, Proton; WP |
| spektr | launch 1995-05-20; Proton-K; 19,640 kg; 14.4 m; 77KSO | [MMC-18] spec box "mass 19640 kg, length 14.4 m", "launched ... Proton-K ... May 20"; [RSW spektr] 77KSO |
| docking-module | launch 1995-11-12 (STS-74 launch; docked to Mir 15 Nov); launch vehicle Space Shuttle Atlantis (STS-74); 4,090 kg; 4.7 m; 316GK | [MMC-20] "launch weight approx 4090 kg, length 4.7 m"; [RSW docking] 316GK, "RKK Energia had to build the so-called Docking Compartment"; [WP DM] STS-74 launch 12 Nov 1995, built by Energia |
| priroda | launch 1996-04-23; Proton-K; 19,700 kg; 12 m; 77KSI | [MMC-21] spec box "mass 19,700 kg, length approx. 12 m"; [RSW priroda] 77KSI, 23 Apr 1996 |
| soyuz-tm | launch 1986-05-21 (Soyuz TM-1, uncrewed, docked 23 May 1986); Soyuz-U2; 7,070 kg; 6.98 m; builder NPO Energia | [MHH] 1.13.1 (launch weight 7070 kg, length 6.98 m); [WP Soyuz TM-1] launch 21 May 1986, rocket Soyuz-U2, docking 23 May 1986, manufacturer NPO Energia; [MHH] 1.13.2 Kurs replaced Igla |
| progress-m | launch 1989-08-23 (Progress M-1, docked 25 Aug 1989); Soyuz-U2; 7,130 kg; 7.23 m | [MHH] 1.11.1 (launch weight 7130 kg, length 7.23 m); [WP Progress M-1] 23 Aug 1989 03:09 UTC, Soyuz-U2, docking 25 Aug 1989, NPO Energia |
| space-shuttle | launch 1995-06-27 (STS-71 launch); stack `space-shuttle-stack`; mass 78,000 kg (Atlantis dry mass); length 37.2 m; builder Rockwell International | [WP STS-71] launch 27 Jun 1995 19:32 UTC, docking 29 Jun 1995 13:00:16 UTC, Kristall; [WP Atlantis] dry mass 78,000 kg, length 37.2 m; `fleet/crewed-spacecraft/space-shuttle-orbiter.json` for the builder |

Builder for the six Russian modules: "NPO Energia / KB Salyut (Khrunichev)", country "USSR / Russia". Source: [WP Mir] "NPO Energia was responsible for the overall space station, with work subcontracted to KB Salyut"; [RSW kvant] "NPO Energia, the station's prime developer". No source I opened names the builder of each module separately, so this is the station-level statement applied to all six. Agency "Soviet space programme" (core to Kristall, 1986-90) and "Russian Space Agency (RKA)" (Spektr, Docking Module, Priroda): [WP Mir] "Following the dissolution of the Soviet Union, Mir was operated by the Russian Federal Space Agency". Visitors' agency follows the repo's own fleet files (`Roscosmos`, `NASA`).

Fleet ids (all checked on disk): `launch_vehicle_fleet_id` `proton-k` (six modules), `space-shuttle-stack` (docking-module, space-shuttle), `soyuz-u` (soyuz-tm, progress-m; the fleet has no Soyuz-U2 entry, so `launch_vehicle` says Soyuz-U2 and the id points at the parent Soyuz-U). `fleet_id`: `soyuz-tm` (crewed-spacecraft), `progress-m` (cargo-spacecraft), `space-shuttle-orbiter` (crewed-spacecraft; generic, not `atlantis`, because Endeavour and Discovery also docked).

Science ids (all exist in `static/data/science`): mir-core `space-stations/node-module`, `life-in-space/crewed-station-design`, `orbits/disposal-end-of-life`; kvant-1 `observation/spectroscopy`, `space-stations/solar-power-budget`, `life-in-space/crewed-station-design`; kvant-2 `mission-phases/eva`, `life-in-space/eva-operations`, `life-in-space/eva-suits`; kristall `space-stations/node-module`, `life-in-space/food-production-off-world`, `space-stations/solar-power-budget`; spektr `space-stations/solar-power-budget`, `orbits/space-debris`, `life-in-space/crewed-station-design`; docking-module `space-stations/node-module`, `life-in-space/crewed-station-design`; priroda `observation/space-photography`, `space-stations/solar-power-budget`, `life-in-space/crewed-station-design`. These are topic picks, not claims; I did not read the articles to confirm each one is a good fit.

Links: every URL was fetched with HTTP 200 (Wikipedia pages, the six RussianSpaceWeb pages, ntrs landing page, the three MMC PDFs, `nasa.gov/history/SP-4225/sts71/sts-71.htm`).

## 4. Facts and sources (English text)

| Entry | Claim | Source |
|---|---|---|
| mir-core | launched Feb 1986; Salyut-style hull; five-port front node; two crew cabins; Lyappa attachment points on the node; Kvant-1 took the aft port | [MHH]; [RSW core] ("spherical section with one axial port and four peripheral ports", "two tiny but comfortable crewmember cabins", two exterior attachment points for the arriving module's arm, "descended directly from Salyut-6 and Salyut-7"); [SRC-MODEL] 1.1 |
| kvant-1 | March 1987, launched with a tug that was released; X-ray and UV telescopes; six gyrodynes; Roentgen suite and Glazar UV telescope; Sofora girder; aft port used by Progress | [MHH] 3.5 ("Kvant FSM undocked from Kvant on April 12", "six gyrodynes", Roentgen X-ray telescope suite, Glazar ultraviolet telescope, "Progress vehicles now dock with the aft port on Kvant", Sofora 14.5 m girder) |
| kvant-2 | Nov 1989; EVA airlock with outward-opening hatch; six more gyrodynes; Lyappa arm; shower and water recycling; pressurised instrument and cargo compartment usable as airlock extension; stabilised instrument platform; 24 m array | [MHH] 3.6.2 ("first Soviet spacecraft hatch designed to open outward", three compartments, ASPG-M platform, six gyrodynes, span across arrays 24 m); water recycling and shower only from [WP kvant-2] |
| kristall | May 1990; materials furnaces, biotechnology experiment, greenhouse; APAS-89 ports; two collapsible arrays, one later moved to Kvant-1; Atlantis docked on STS-71 | [MHH] 3.7 (two ports "each fitted with APAS-89", collapsible arrays designed to move); [WP kristall] (furnaces, biotechnology, hothouse); [MMC-18] ("one having been moved to Kvant on May 17", STS-71 at Kristall's docking port) |
| spektr | May 1995; Earth remote sensing and US experiments; four arrays, 132 m2 (two pairs: one for the module, one for the complex); instruments for radiation, cloud heights, atmospheric gases; Progress hit it 25 Jun 1997, punctured the hull, module sealed off | [MMC-18] (132 m2, "The pair on the pressurized compartment supplies power for the module's own systems; the V-shaped pair ... supplement power to the station complex"); [WP spektr] (instruments, NASA funding for 600-700 kg of US experiments, collision); [SRC-MODEL] 1.4 |
| docking-module | Built by Energia; flown in Atlantis's payload bay on STS-74, Nov 1995; 4.7 m gives clearance so Kristall need not be moved to the front port; APAS at each end, one on Kristall, one for the Shuttle; carries solar-array containers | [MMC-20] ("Kristall can remain docked at the radial port", 4.7-m length "provides extra clearance", APAS at each end, two array containers); [RSW docking] ("RKK Energia had to build"); [WP DM] |
| priroda | April 1996, last module; radar, radiometers, spectrometers from a dozen countries; flew without its array, on batteries; Travers radar antenna; US microgravity glovebox; moved to a side port on 27 Apr 1996 | [MMC-21] (array "not included in the launch configuration", Priroda moved 27 Apr); [RSW priroda] ("The last module of Mir"); [WP priroda] ("twelve different nations", Travers); NASA caption of `sts079-s-092` (glovebox on Priroda) |
| soyuz-tm | crew ferry from 1986; first Soyuz with Kurs, which could lock on from farther away than Igla; two or three cosmonauts; up to six months docked; descent module | [MHH] 1.13.2 ("The Kurs rendezvous system ... replaced the Igla system. Kurs could operate at greater distances"), 1.13.1 (crew 2-3); six months from [WP Soyuz-TM] ("Soyuz-TM could last 180 days", citing MHH) |
| progress-m | uncrewed freighter from 1989; Soyuz-TM technology; up to 30 days of independent flight; up to about 2.6 t of cargo and propellant; Raduga capsule returns up to 150 kg; destroyed on reentry | [MHH] 1.11 ("upgraded by incorporating Soyuz-TM technology", "Independent flight time of up to 30 days", max cargo 2600 kg, Raduga "up to 150 kg", "Progress-M undergoes destructive reentry") |
| space-shuttle | nine dockings from June 1995 to June 1998, starting with Atlantis on STS-71; crews, supplies, results returned; Orbiter Docking System to Kristall's APAS-89 port, via the Docking Module from STS-74 | nine docking dates from the infoboxes of STS-71, 74, 76, 79, 81, 84, 86, 89, 91 ([WP], first 29 Jun 1995, last 4 Jun 1998); [MMC-18] and [MMC-20] for ODS, APAS-89 and the Docking Module; [NASA-71] |

## 5. Conflicts I resolved by choice (decide or overrule)

- Core launch date: 1986-02-19 (NASA RP-1357 heading and Orbital Focus 21:28 UTC) over "20 February" (RussianSpaceWeb, Wikipedia: Moscow date).
- Kvant-1 length 5.8 m (NASA) vs 5.3 m (Wikipedia, RussianSpaceWeb). Kvant-2 13.73 m (NASA) vs 12.2 m (Wikipedia). Kristall 13.73 m (NASA) vs 11.9 m (Wikipedia, RussianSpaceWeb): NASA prints 13.73 m for both Kvant-2 and Kristall, which may be a copy. Spektr 14.4 m (NASA total) vs 9.1 m (Wikipedia, RussianSpaceWeb; may be the pressurised hull only: NASA gives 8.8 m pressurised). Priroda about 12 m (NASA) vs 9.7 m. I used NASA throughout.
- Kvant-2 mass 19,565 kg (MHH launch weight) vs 19,640 kg (Wikipedia). Docking Module 4,090 kg (NASA) vs 6,134 kg (Wikipedia).
- Kvant-1 launch 31 Mar (NASA, Wikipedia) vs 30 Mar (RussianSpaceWeb, Moscow date).
- Shuttle visitor `launch_date` is 1995-06-27 (launch of STS-71), not 1995-06-29 (docking). The Tiangong visitors use the launch date of the first visiting vehicle, so I followed that. If you want the docking date for the model, it is not a field in the schema; say so and I will switch.
- Soyuz TM mass 7,070 kg (MHH spec) vs 6,450 kg (Wikipedia, Soyuz TM-1 launch mass).

## 6. Images (38, all NASA works)

Pipeline: `replace-gallery-slots.ts` (map `scripts/link-fixes/2026-11-27-mir-gallery.json`) fetched each original into `masters/`, built the WebP ladder, 320/640 card rungs and 1x1 crop, credited the source (`backfill-provenance-commons.ts` / `apply-provenance-nasa.mjs`), wrote alt text, vision row, pHash and credit thumb. Then `rebuild-gallery-manifests.ts`, `build-entity-thumbs.ts`, `build-offline-manifest.mjs`. Image sources: NASA Images API (`images.nasa.gov/details/<id>`, 12 slots) where the id exists there, Wikimedia Commons (26 slots) for NASA files not in that API. I looked at every picture on contact sheets before choosing; hero (slot 01) of every entry is a photograph, none is a render or diagram.

Licence check: for each Commons file I read the licence templates through the Commons API (`PD-USGov-NASA`, `PD-USGov-NASA-AP`, or `PD-US` on five NARA/DPLA scans of NASA JSC film; "Copyrighted: False"). For each NASA Images item the API record carries no copyright note and the creator field is NASA/JSC or NASA/MSFC. I did not open the Commons file pages in a browser. One Commons licence query (`Priroda module (1998) - cropped.jpg`) returned no data on the first pass and `PD-USGov-NASA` on a retry.

Credit string in provenance is `PD-NASA`, agency `NASA` for every row. Source pages:

| Slot | Source | Title | Source page | Licence | Author |
|---|---|---|---|---|---|
| docking-module/01 | commons | Docking Module (STS-74).jpg | https://commons.wikimedia.org/wiki/File:Docking_Module_(STS-74).jpg | PD-NASA | NASA |
| docking-module/02 | commons | Mir Docking Module in Atlantis's payload bay.jpg | https://commons.wikimedia.org/wiki/File:Mir_Docking_Module_in_Atlantis%27s_payload_bay.jpg | PD-NASA | NASA |
| docking-module/03 | commons | Docking Module entrance.jpg | https://commons.wikimedia.org/wiki/File:Docking_Module_entrance.jpg | PD-NASA | NASA |
| docking-module/04 | commons | STS-76 docking with MIR.jpg | https://commons.wikimedia.org/wiki/File:STS-76_docking_with_MIR.jpg | PD-NASA | NASA |
| docking-module/05 | commons | Docking Module forward mechanism on Mir.jpg | https://commons.wikimedia.org/wiki/File:Docking_Module_forward_mechanism_on_Mir.jpg | PD-NASA | NASA |
| kristall/01 | commons | Kristall module (1997).jpg | https://commons.wikimedia.org/wiki/File:Kristall_module_(1997).jpg | PD-NASA | NASA |
| kristall/02 | NASA | NM18-309-026 | https://images.nasa.gov/details/NM18-309-026 | PD-NASA | NASA/JSC |
| kristall/03 | NASA | sts071-723-033 | https://images.nasa.gov/details/sts071-723-033 | PD-NASA | NASA/JSC |
| kristall/04 | commons | STS074-342-015 (DPLA scan) | https://commons.wikimedia.org/wiki/File:STS074-342-015_-_STS-074_-_View_of_Docking_Target_on_Kristall_module_-_DPLA_-_bf95fb6eecef1a12e42e1d8c03f3efb6.jpg | PD-NASA (PD-US on file) | NASA JSC |
| kvant-1/01 | commons | Kvant-1 (1995-02-06) cropped.jpg | https://commons.wikimedia.org/wiki/File:Kvant-1_(1995-02-06)_cropped.jpg | PD-NASA | NASA |
| kvant-1/02 | commons | STS-76 Mir Space Station survey - Base Block, Kvant and Kvant-2.jpg | https://commons.wikimedia.org/wiki/File:STS-76_Mir_Space_Station_survey_-_Base_Block,_Kvant_and_Kvant-2.jpg | PD-NASA | NASA |
| kvant-1/03 | commons | STS-76 Mir Space Station survey - Spektr, Base Block, Kvant and Soyuz.jpg | https://commons.wikimedia.org/wiki/File:STS-76_Mir_Space_Station_survey_-_Spektr,_Base_Block,_Kvant_and_Soyuz.jpg | PD-NASA | NASA |
| kvant-2/01 | commons | STS071-329-014 (DPLA scan) | https://commons.wikimedia.org/wiki/File:STS071-329-014_-_STS-071_-_Kvant-2_module_-_DPLA_-_c128f217d72c100085f745f157da2815.jpg | PD-NASA (PD-US on file) | NASA JSC |
| kvant-2/02 | commons | STS071-329-010 (DPLA scan) | https://commons.wikimedia.org/wiki/File:STS071-329-010_-_STS-071_-_Kvant-2_module_and_solar_arrays_-_DPLA_-_cb86bb04b1fa686cc29777233cf89a50.jpg | PD-NASA (PD-US on file) | NASA JSC |
| kvant-2/03 | commons | STS089-703-092 cropped to show only Kvant-2.jpg | https://commons.wikimedia.org/wiki/File:STS089-703-092_cropped_to_show_only_Kvant-2.jpg | PD-NASA | NASA |
| mir-core/01 | commons | Mir Core Module - cropped and shaded.jpg | https://commons.wikimedia.org/wiki/File:Mir_Core_Module_-_cropped_and_shaded.jpg | PD-NASA | NASA |
| mir-core/02 | commons | Interior of Mir Core Module.jpg | https://commons.wikimedia.org/wiki/File:Interior_of_Mir_Core_Module.jpg | PD-NASA | NASA |
| mir-core/03 | commons | Mir node interior STS-84, 2.jpg | https://commons.wikimedia.org/wiki/File:Mir_node_interior_STS-84,_2.jpg | PD-NASA | NASA |
| mir-core/04 | commons | STS074-345-023 (DPLA scan) | https://commons.wikimedia.org/wiki/File:STS074-345-023_-_STS-074_-_Solar_arrays_on_the_Mir_Base_Block_-_DPLA_-_6f527bebb060c84027737e6157da5ebb.jpg | PD-NASA (PD-US on file) | NASA JSC |
| priroda/01 | commons | Priroda module (1998) - cropped.jpg | https://commons.wikimedia.org/wiki/File:Priroda_module_(1998)_-_cropped.jpg | PD-NASA | NASA |
| priroda/02 | commons | Priroda (STS-91).jpg | https://commons.wikimedia.org/wiki/File:Priroda_(STS-91).jpg | PD-NASA | NASA |
| priroda/03 | commons | S79e5219.jpg | https://commons.wikimedia.org/wiki/File:S79e5219.jpg | PD-NASA | NASA |
| priroda/04 | commons | STS079-350-027 (DPLA scan) | https://commons.wikimedia.org/wiki/File:STS079-350-027_-_STS-079_-_STS-79_and_Mir_22_crew_activities_in_the_Priroda_module_-_DPLA_-_989e0c9b536c8a01ba7d7d8bd401ed4e.jpg | PD-NASA (PD-US on file) | NASA JSC |
| progress-m/01 | NASA | 9702655 | https://images.nasa.gov/details/9702655 | PD-NASA | NASA/MSFC |
| progress-m/02 | NASA | 9702743 | https://images.nasa.gov/details/9702743 | PD-NASA | NASA/MSFC |
| progress-m/03 | NASA | STS063-712-017 | https://images.nasa.gov/details/STS063-712-017 | PD-NASA | NASA/JSC |
| progress-m/04 | commons | Progress M-47 2.jpg (ISS, 2003) | https://commons.wikimedia.org/wiki/File:Progress_M-47_2.jpg | PD-NASA | NASA |
| soyuz-tm/01 | NASA | s79e5216 | https://images.nasa.gov/details/s79e5216 | PD-NASA | NASA/JSC |
| soyuz-tm/02 | NASA | sts071-763-007 | https://images.nasa.gov/details/sts071-763-007 | PD-NASA | NASA/JSC |
| soyuz-tm/03 | NASA | sts076-356-019 | https://images.nasa.gov/details/sts076-356-019 | PD-NASA | NASA/JSC |
| soyuz-tm/04 | NASA | sts063-712-068 | https://images.nasa.gov/details/sts063-712-068 | PD-NASA | NASA/JSC |
| space-shuttle/01 | commons | Atlantis docked to MIR - GPN-2000-001315.jpg | https://commons.wikimedia.org/wiki/File:Atlantis_docked_to_MIR_-_GPN-2000-001315.jpg | PD-NASA | NASA |
| space-shuttle/02 | NASA | sts071-741-004 | https://images.nasa.gov/details/sts071-741-004 | PD-NASA | NASA/JSC |
| space-shuttle/03 | NASA | sts076-370-020 | https://images.nasa.gov/details/sts076-370-020 | PD-NASA | NASA/JSC |
| space-shuttle/04 | NASA | NM21-401-012 | https://images.nasa.gov/details/NM21-401-012 | PD-NASA | NASA/JSC |
| spektr/01 | commons | Spektr before collision - cropped.jpg | https://commons.wikimedia.org/wiki/File:Spektr_before_collision_-_cropped.jpg | PD-NASA | NASA |
| spektr/02 | commons | Spektr - cropped.jpg | https://commons.wikimedia.org/wiki/File:Spektr_-_cropped.jpg | PD-NASA | NASA |
| spektr/03 | commons | Damaged Spektr solar array.jpg | https://commons.wikimedia.org/wiki/File:Damaged_Spektr_solar_array.jpg | PD-NASA | NASA/Crew of STS-86 |

Alt text: English written from the NASA/Commons caption of each picture; dates are only used where the NASA caption gives them. Where the Commons finding-aid date is plainly wrong (a 1995 STS-74 frame "taken 12/19/1995", an STS-79 frame "10/31/1996") the alt text says only the mission.

## 7. Could not source or decided against

- **Alt text in the 13 non-English locales is English.** `replace-gallery-slots.ts` requires all 14 locales and I have no translation path without a paid API. I removed the 76 Mir rows from `scripts/i18n-tools/maps/alt-text-sources.json` so `node scripts/translate-alt-text.mjs plan` lists them as stale and will translate them on the next run (needs `ANTHROPIC_API_KEY`, which I did not use).
- **No overlays in the 13 other locales** (not in scope): `validate-data` reports all `mir-modules/*` and `mir-visitors/*` missing for 13 locales.
- **No dedicated photograph of a Progress-M at Mir.** `progress-m/01-03` are whole-station shots in which NASA's caption names the Progress (STS-81 and STS-74 labelled views by MSFC; STS-63 caption "Progress spacecraft" at the top); the Progress is small in them. `progress-m/04` is a Progress M (Progress 10, M-47) leaving the ISS in 2003, a vehicle of the same type, and the alt text says so. I rejected `Progress M-48 2.jpg` (its description reads "Progress M1-12", a different variant) and `Mir on 24 September 1996.jpg` (its caption does not name the Progress).
- **Kristall: dropped `Kristall APAS docking mechanisms.jpg`** (its caption says "Mir docking target", not Kristall, and I could not confirm the port).
- **`kvant-1/01` is 915 x 762**, `docking-module/01` 914 x 668, `docking-module/05` 790 x 796, `priroda/02` 617 x 704: the best free versions I found; they are small as masters, so large lightboxes will be soft.
- **Spektr and Kvant-1 have 3 pictures** (minimum of the brief); Soyuz TM and Progress M have 3 and 4 with whole-station shots only.
- **Not found in any opened source:** the builder of each individual module (only the station-level split), a RussianSpaceWeb page for Kvant-2, the Kvant-2 lateral port (estimated +Y in [SRC-MODEL]), and an English-language source stating the Spektr or Kvant-1 length that agrees with NASA (see conflicts).
- Facts I deliberately did not write because they are not in a source I opened: Soyuz-TM as a "lifeboat", ocean splashdown of Progress, the Docking Module hatch details.

## 8. validate-data and gates (run, not the full suite)

`npm run validate-data` after my changes (exit 1, from the log): the image gates pass: `image-provenance integrity` (5882 entries, files on disk, licences allowed), `image alt text` (none names a file, every credited picture has one), `entity-thumbs` current, `validate-image-depiction` ("OK ... 617 heroes"), `validate-image-dupes`, `validate-image-phash-dupes` ("no un-allowlisted near-dupes"), `validate-gallery-credits`. Failures that remain, none about image bytes:

1. `static/data/mir-modules.json` "must NOT have more than 4 items" and `mir-visitors.json` "must NOT have more than 2 items": the schema files you created still carry the Tiangong `minItems`/`maxItems` (4 and 2); they need 7 and 3.
2. `i18n overlay mir-modules/*` and `mir-visitors/*` missing for 13 locales (130 lines).
3. `check-i18n-en-source`: new messages (`a11y_mir_modules_list_aria`, `landing_card_mir_*`, `mir_blueprint_*`, ...) and `mir-modules/*` and `mir-visitors/*` strings not yet in the source-hash file; `check-doc-counts` stale; `check-i18n-name-drift` fails on existing `iss-modules/pirs.json` ("Docking") rows, not on Mir.
4. `earth/sts-71.json: no trajectory thumbnail` (yours).

After a later run of `npm run validate-image-integrity`, `entity-thumbs.json` was stale because of the `sts-71` mission gallery someone else added; I regenerated it with `build-entity-thumbs.ts` (now includes `"sts-71": "01"`).

## 9. Things the code side still has to do (not done by me)

- `npm run build-cards` for the Mir entities if cards are wanted (the card corpus is keyed on the gallery and hero manifests; I did not run it).
- Link-provenance rows for the new `links` (`build-link-provenance.ts` has `tiangong-module`/`tiangong-visitor` collectors; no Mir collector added).
- Translations of overlays and alt text; `translate-i18n-gaps.mjs` for overlays.
- If you do not want `RETIRED` for `space-shuttle` as the visitor status, it is a one-word change.
