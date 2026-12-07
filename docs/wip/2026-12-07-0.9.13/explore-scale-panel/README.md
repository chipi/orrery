# /explore scale panel: one layout, and ideas to explain distances (2026-12-07)

## What shipped (in the working tree, uncommitted)

One panel on all eight levels, 232 px wide (190 px under 600 px), rows in this order:
unit ladder, distance row ("primary ≈ companion"), light row, scale bar (solar system and
neighbourhood only), level name, data credit, then on the six schematic levels a last row, smaller
than the rest: "Schematic · not to scale" and the Learn-more link where one exists.

The six outer levels show the level's real size across, one fixed figure per level
(`src/lib/explore/scale-extent.ts`, `SCHEMATIC_EXTENT`), not a live zoom readout.
| Level | Size shown | Source of the size (checked 2026-12-07) | Credit shown (data-sources id) |
| --- | --- | --- | --- |
| Milky Way | 100,000 ly ≈ 30 kpc | NASA Imagine the Universe, "about 100,000 light years or about 30 kpc" (https://imagine.gsfc.nasa.gov/features/cosmic/milkyway_info.html); `milky-way-schematic.json` disc radius 16 kpc | Baumgardt & Vasiliev 2021 (`globular-cluster-catalogues`), was GRAVITY |
| Local Group | 6.9M ly ≈ 2.1 Mpc (was 10M ly ≈ 3 Mpc) | McConnachie 2012, AJ 144, 4 (arXiv:1204.1562, read in the PDF, section 3.3): the zero-velocity surface has a radius R_LG = 1060 ± 70 kpc, the mean distance of the six outermost members, so 2 x 1.06 = 2.1 Mpc = 6.9 Mly across. NASA's "nearly 10 million light years" (local_group_info.html) has no stated definition and is not used. Other definitions in the `scale-extent.ts` comment | McConnachie 2012 (`mcconnachie-2012`) |
| Local Sheet | 33M ly ≈ 10 Mpc | McCall 2014, MNRAS 440, 405, Local Sheet extent 10.4 Mpc, 0.465 Mpc thick (https://arxiv.org/abs/1403.3667); Tully et al. 2008 find the velocity break at about 7 Mpc | Karachentsev et al. (`local-volume-distance-papers`), was NED |
| Virgo Supercluster | 100M ly ≈ 30 Mpc (was 110M ly ≈ 33 Mpc) | NASA Imagine, "roughly 100 million light years or so" (https://imagine.gsfc.nasa.gov/features/cosmic/local_supercluster_info.html); Klypin et al. 2003, ApJ 596, 19 (arXiv:astro-ph/0107104, read in the PDF; h = 0.7): "the main body of the LSC (the ~20 h^-1 Mpc filament centered on the Virgo cluster)" = 29 Mpc; the region is ~30 h^-1 Mpc around Virgo and the filament extends over ~40 h^-1 Mpc (43 and 57 Mpc). The 33 Mpc / 110 Mly had no primary source (Wikipedia's current figure is 45 Mpc, from the same Klypin paper) and was dropped; the story texts, `virgo-cluster.json` and two code comments now say 30 Mpc / 100 Mly | Mei et al. 2007 (`local-volume-distance-papers`), was NED |
| Laniakea | 520M ly ≈ 160 Mpc | Tully et al. 2014, Nature 513, 71: "diameter 12,000 km/s or 160 Mpc" (https://arxiv.org/abs/1409.0880, read in the PDF). 160 Mpc is 522 Mly, so 520M (was 500M) | Tully et al. 2014 (`laniakea-tully-2014`), was NED |
| Cosmic Web | 1.96B ly ≈ 600 Mpc (was 3.26B ly ≈ 1 Gpc) | No published size: a hand-drawn diagram. Its farthest member is the Sloan Great Wall at 300 Mpc from Laniakea (`cosmic-web.json`, `extent_mpc` 320), so it spans about 2 x 300 Mpc. Its `_note` said "out to roughly 1 gigaparsec", which is not a width and no member reaches; it now says the same as the panel | Gott et al. 2005 (`cosmic-web-structure-papers`), was none |
| Stellar Neighborhood | live | n/a | HYG Database (`hyg-v41`) |

Credits follow what each level's data really rests on, not only its `_provenance` line. The Milky Way's
spiral arms are a procedural model (4 log-spiral arms, `milky-way-visual.ts`), not a measured map, so
no arm paper is credited. What is real in the scene: the Sun's distance to the centre (GRAVITY 2019,
8178 ± 13 ± 22 pc, A&A 625, L10), the Sgr A* mass (GRAVITY 2022), ten globular clusters (Baumgardt &
Vasiliev 2021, Harris 1996), the two Magellanic Clouds (Pietrzynski 2019, Graczyk 2020) and the bar
(Wegg et al. 2015, Lucey et al. 2023). The globular clusters are the largest real data set in it, so they carry the
one-line credit; `/credits` lists all of them. All credits link to `/credits#src-data-catalogues`.

Added to `static/data/data-sources.json` (and the English overlay `i18n-src/en-US/data-sources.json`):
`nasa-imagine-scales` (Milky Way and Virgo sizes), `milky-way-bar-wegg-2015` (with Wegg & Gerhard 2013),
`milky-way-bar-lucey-2023`, `local-volume-distance-papers` (16 papers), `laniakea-tully-2014` (Tully
2014 and Cosmicflows-2), `cosmic-web-structure-papers` (Gott 2005, Proust 2006, Fleenor 2005, Kirshner
1981). All six are in `ASTRO_SOURCE_IDS` (`src/routes/library/source-ids.ts`), so /library lists them
with the other astronomy data. The 13 other locales have a hand translation of each description.

Journal references checked 2026-12-07 against the arXiv record and Crossref (DOI): Karachentsev et al.
2021, AJ 161, 205 (10.3847/1538-3881/abe8d1); Anand et al. 2019, ApJ Letters 872, L4
(10.3847/2041-8213/aafee6); Tully et al. 2008, ApJ 676, 184 (10.1086/527428; bibcode
2008ApJ...676..184T as cited on Wikipedia, ADS pages do not load without JavaScript); Woudt &
Kraan-Korteweg 2000, ASP Conf. Ser. 218, 193 (aspbooks.org table of contents of vol. 218; bibcode
2000ASPC..218..193W built from it); McCall 2014, MNRAS 440, 405, table: extent 10.4 Mpc, thickness
0.465 Mpc (read in the PDF); Lucey et al. 2023, MNRAS 520, 4779 (10.1093/mnras/stad406); Wegg &
Gerhard 2013, MNRAS 435, 1874 (10.1093/mnras/stt1376). The other 12 labels were matched to arXiv
`journal_ref` / Crossref (volume and page).

## Closed (2026-12-07)

- Virgo Supercluster 33 Mpc: no primary source; now 30 Mpc / 100 Mly (NASA + Klypin 2003, table above).
- Local Group 3 Mpc: NASA's figure has no definition; now 2 x McConnachie's R_LG = 2.1 Mpc / 6.9 Mly.
- The Laniakea story texts (14 locales) and the science essay (14 locales) said 500 million
  light-years; now 520 million (the Cartwheel Galaxy's "~500 million light-years" in the deep-sky data is
  another object and was left). The Virgo story and blurb (14 locales) said 33 Mpc / 110 Mly; now 30 / 100.
- `cosmic-web.json` `_note`: no longer says "roughly 1 gigaparsec".
- "APOGEE+Gaia 2021" in the bar `_fact`: no 2021 APOGEE+Gaia paper gives 3.5 to 5 kpc at 25 to 30 degrees.
  Queiroz et al. 2021 (A&A 656, A156, arXiv:2007.12915) assumes a 3.5 kpc, 20 degree bar rather than measuring
  it; the abstract states neither. The fact now cites Lucey et al. 2023 (APOGEE DR17 + Gaia eDR3, about 3.5 kpc,
  overdensity to 4.8 kpc), Wegg et al. 2015 (5.0 ± 0.2 kpc; long bar 28 to 33 degrees, which also corrects the
  "25 to 30" in the manifest) and Wegg & Gerhard 2013 (27 ± 2 degrees for the bulge).

## Comparison lines: fact-check (not shipped; 2026-12-07)

Verdicts: VERIFIED, FIX (corrected text given), DROP. Light-travel times are distance / c unless noted.

| Level | Verdict | Line (as proposed, or corrected) | Sources and the check |
| --- | --- | --- | --- |
| Milky Way | VERIFIED | "Light from the galactic centre left about 26,700 years ago; crossing the whole disc takes about 100,000 years." | 8.178 kpc x 3.2616 = 26,673 ly. GRAVITY 2019, A&A 625, L10: R0 = 8178 ± 13 (stat) ± 22 (sys) pc (https://arxiv.org/abs/1904.05721). Disc 100,000 ly: NASA Imagine. |
| Local Group | VERIFIED | "The light you see from Andromeda left about 2.5 million years ago, long before Homo sapiens (about 300,000 years)." | 783 kpc x 3.2616 = 2.55 Mly (McConnachie 2012, https://ui.adsabs.harvard.edu/abs/2012AJ....144....4M; re-read in the paper's table 2026-12-07: Andromeda, (m-M)0 = 24.47 ± 0.07, D = 783 ± 25 kpc). Oldest securely dated Homo sapiens fossils about 300,000 years old, Hublin et al. 2017, Nature 546, 289 (https://www.nature.com/articles/nature22336). |
| Local Sheet | FIX | "A beam crossing the sheet would have set out about 33 million years ago, around the start of the Oligocene (33.9 million years ago)." | 10 Mpc is 32.6 Mly, which is after the Eocene-Oligocene boundary, not on it; 10.4 Mpc (McCall 2014) is 33.9 Mly. Boundary 33.9 Ma: ICS chart (https://stratigraphy.org/chart), Eocene 56.0 to 33.9 Ma. The old "around the boundary" is right only to the sheet's soft edge. |
| Virgo Supercluster | FIX | "Light from the Virgo Cluster, 16.5 Mpc (about 54 million light-years) away, set out about 54 million years ago, near the start of the Eocene (56 million years ago); the distance is good to about 7%." | 16.5 Mpc x 3.2616 = 53.8 Mly. Mei et al. 2007, ApJ 655, 144: 16.5 Mpc with a systematic error of 1.1 Mpc (https://arxiv.org/abs/astro-ph/0702510). The 7% error (±3.6 Myr) reaches back across the Paleocene-Eocene boundary at 56 Ma, so "left in the Eocene" is not safe. ICS chart. The line is about the Cluster, not the supercluster's 30 Mpc size. |
| Laniakea | FIX | "Light crossing Laniakea set out about 520 million years ago, in the Cambrian, when the first trilobites appeared." | 160 Mpc x 3.2616 = 522 Mly (Tully et al. 2014). Cambrian 538.8 to 485.4 Ma (ICS chart). Earliest trilobites about 521 Ma, the base of Cambrian Series 2 (https://www.nature.com/articles/s42003-022-04146-6, https://www.amnh.org/our-research/paleontology/paleontology-faq/trilobite-website/the-trilobite-files/the-first-trilobites). "Animals first got hard shells" is wrong: shelled animals such as Cloudina are Ediacaran, older than the Cambrian (from memory, not looked up). |
| Cosmic Web | FIX | "Light from the Sloan Great Wall, the farthest structure drawn (about 300 Mpc), set out about 1 billion years ago, before the first animals." | The old line rests on 1 Gpc, which is not the scene's reach. 300 Mpc comoving is z = 0.071, lookback 0.95 Gyr (flat LCDM, H0 = 70, Om = 0.3; my own integration, not a published figure; distance / c would give 0.98). Earliest animals: Ediacaran, about 575 Ma (Avalon assemblage) to 558 Ma (Dickinsonia), https://en.wikipedia.org/wiki/Avalon_explosion; the 635 Ma sponge biomarkers are disputed. Gott et al. 2005 (ApJ 624, 463) call the Wall 1.37 billion light-years long. The old line's own caveat stands: over cosmological distances use the lookback time, not distance / c (at 1 Gpc: 2.9 Gyr against 3.3). The Allwood 2006 stromatolite source is no longer needed. |

## Further ideas (design only, no claims)

- A "x times the level below" ratio row: 69x, 4.8x, 3x, 5.2x, 3.8x from the Milky Way outward
  (pure arithmetic on the table above).
- Tapping the size row opens the level card's story at a "how far is that" paragraph.
- A light-date row for the neighbourhood: "light left in <year>" from the live distance (needs a
  rule for the year form in 14 locales).
