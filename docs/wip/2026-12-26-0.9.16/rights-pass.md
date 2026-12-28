# Rights pass: content licence and images in the public repository

2026-12-26, against `origin/main` at `ffb83a44eaf`. Nothing was moved or removed.

## A. The Bathys claims, checked against current main

| # | Claim (16 Oct copy) | Current main | Verdict |
|---|---|---|---|
| 1 | No content licence; only MIT | Still true: the only licence file is `LICENSE` (MIT). README §License says "MIT", then one paragraph says third-party material stays with its owners, "non-commercial context" | Confirmed |
| 2 | static/images ~8,800 files, 1.3 GB | 17,831 files, 2,522 MB (13,703 webp, 4,123 jpg; each image ships as a ladder of 3–5 sizes) | Grown about 2x |
| 2 | original-assets 153 files, 335 MB | Gone from the tree (folded into masters/ on 2026-10-23, per `.gitattributes`). Still in history: 186 blobs, 509 MB | Changed; still published through history |
| 2 | textures 132 files, 67 MB | static/textures: 136 files, 62 MB | Confirmed |
| 2 | masters/ ~3,350 LFS objects, 1.9 GB | 4,860 LFS objects, about 10.0 GB (sum of pointer sizes from `git lfs ls-files -s`) | Grown about 5x |
| 3 | 3,859 provenance rows | `image-provenance.json`: 6,153 rows. Plus `badge-provenance.json` 110, `lab-illustration-provenance.json` 25 (generated art), audio 2 | Grown |
| 3 | PD-NASA 2,331 / PD-Russia 396 / BY-SA ~400 / BY ~300 / COPERNICUS-S2 38 / JAXA 35 / fair-use 31 | PD-NASA 3,191 / PD-Russia 339 / BY-SA (all versions) 971 / BY (all versions) 763 / COPERNICUS-S2 0 / JAXA-OPEN 42 / fair-use-cover 31 | Changed. **New and missing from the brief: CC-BY-NC-SA-4.0, 149 rows** |
| 4 | Fair-use covers under images/recommendations/ | 31 rows: books 8, films 7, blogs 5, channels 4, docs 4, podcasts 3 | Confirmed |
| 5 | Old gh-pages branch with earlier builds | Not old: the docs site, redeployed daily from main (last `b67bdec48bd`, today). 1,179 files, 161 MB, of which 14 webp and 32 png | Corrected |

Main's whole history holds 40,033 image blobs under static/images (6.9 GB), plus static/textures 84 MB, original-assets 509 MB and static/audio 97 MB. The shared pack is 15 GB.

Commands: `git ls-tree -r -l origin/main`, `git lfs ls-files -s origin/main`, `git rev-list --objects origin/main -- <dirs> | git cat-file --batch-check`, and node tallies over `image-provenance.json`.

## C. Rights pass by licence class

Files are served files (all ladder sizes) under static/images and static/textures whose path maps to a provenance row. "Read" means I opened the source's terms page today. "To verify" means I did not, or the page is silent.

| Class | Rows | Files | Size | Show on site | Copy in public repo | Modify | Source read | Proposal |
|---|---|---|---|---|---|---|---|---|
| PD-NASA | 3,191 | 7,149 | 1,074 MB | Yes, with "NASA" credit | Yes (not under US copyright) | Not addressed | nasa.gov brand center (read): insignia, logotypes and third-party material in NASA collections are **not** public domain | Keep. Verify the patches/insignia rows and any third-party image inside NASA galleries |
| PD-USGov, PD-Old, PD-self, CC0, PD-trivial | 540 | 1,316 | 148 MB | Yes | Yes | Yes | Not opened (standard dedications) | Keep |
| CC BY (2.0–4.0, 2.1-JP) | 763 | 1,496 | 198 MB | Yes, with credit and licence link | Yes, credit travels in provenance | Yes, changes must be indicated | BY-SA 4.0 deed read; other versions not opened | Keep |
| CC BY-SA (2.0–4.0, 3.0-IGO, national ports) | 971 | 2,283 | 276 MB | Yes, with credit | Yes | Yes; **our derivatives must carry the same licence** (BY-SA 4.0 deed, read) | Partly | Keep. The content licence must not claim our crops/ladders of BY-SA images |
| **CC-BY-NC-SA-4.0** | 149 | 322 | 151 MB | Only if non-commercial | Only non-commercially, attribution visible, derivatives under BY-NC-SA | Yes, NC-SA | EOX licence page (read): 96 rows are Sentinel-2 cloudless (hotspots). 53 rows are DSS via NASA SkyView (stars): DSS's own terms **to verify** | Keep only if Orrery and its app-store builds (ios/, android/) are non-commercial. Otherwise replace (Copernicus Sentinel-2 L2A, which is free for any use) |
| PD-Russia | 339 | 707 | 62 MB | Depends on each file | Depends | Depends | Commons API, all 181 distinct files: 113 "Public domain", **66 are CC licences (BY-SA 4.0 15, BY 4.0 14, BY-SA 3.0 12, BY-SA 2.0 7 …), 2 GFDL 1.2, 1 missing**. Sample `glonass/01`: CC BY-SA 2.0 by a Flickr user. Template:PD-RU-exempt (read) does not cover photographs | **Relabel** the 66 to their Commons licence. Re-check which PD template the 113 carry. GFDL 1.2 needs its full text: replace those 2 |
| GODL-India | 56 | 130 | 18 MB | Yes, with attribution | Yes | Yes | Not opened | Keep |
| **JAXA-OPEN** | 42 | 81 | 39 MB | Allowed for press, research, education and private use | Not addressed | **No**: "No modification is allowed … trimming, cropping, recoloring" (global.jaxa.jp/policy.html, read). Commercial use needs permission | Read. But the files are Kaguya TC GeoTIFFs taken from the USGS astrogeo ARD bucket, and the JAXA Data Archives terms **to verify** | Verify the Kaguya archive terms first. If the JAXA site policy applies, replace them: our crops already break the no-modification term. The allowlist name "OPEN" overstates it |
| LROC-EDU | 27 | 58 | 17 MB | Yes, for education, credit "NASA/GSFC/Intuitive Machines" | Not addressed; website images are copyrighted | Not addressed | lroc.im-ldi.com terms (read): PDS data is public domain; commercial use of non-PDS images needs permission | Replace with the PDS products of the same frames (public domain), or move out |
| **CNSA-EDU** | 3 | 3 | 1.6 MB | No licence found | No: the CNSA site says copying or mirroring needs written permission from the webmaster | Not addressed | cnsa.gov.cn (read). The three files came from Space.com's CDN, the Planetary Society and CGTN, not from CNSA | **Replace or remove**. "EDU" is not a term CNSA grants |
| ISRO-EDU | 1 | 1 | 0.3 MB | to verify | to verify | to verify | isro.gov.in has a Website Policy page, **not read**. The file is from Commons | Check the Commons tag. It is probably GODL-India; relabel if it is |
| BJJ-attribution | 17 | 17 | 5 MB | Yes: "You do not need a special permission"; credit the origin | Not addressed | Not addressed | bjj.mmedia.is/acknow.html (read) | Keep, credited. Ask the author by email if repo redistribution has to be certain |
| CC-BY-Murray-Lab | 13 | 26 | 35 MB | Yes: "free use … for all purposes" | Covered by "all purposes" | Covered | murray-lab.caltech.edu/CTX (read) | Keep; credit "NASA/JPL/MSSS/The Murray Lab" |
| GSI-JP (LO-2.0, Unsplash: 0 rows) | 2 | 4 | 0.6 MB | Yes | Yes | Yes | Not opened today | Keep |
| **fair-use-cover** | 31 | 62 | 0.5 MB | Arguable under 17 USC 107 (thumbnail, commentary) | **No**: fair use is a defence for a use, not a licence to redistribute | No | No terms (publishers' copyright) | **Move out** of the public repo (and out of history), or replace with linked text cards |
| Orrery-Render | 8 | 23 | 0.2 MB | Ours | Ours | Ours | n/a | Keep. Its provenance `license_url` points at the MIT `LICENSE`: repoint it at CONTENT-LICENSE.md |

### Not covered by this pass

- **About 3,700 served files with no row in `image-provenance.json`**: anatomy 1,086 (237 MB), cards 469 (110 MB), anatomy-exploded 490 (85 MB), landing-sequences 215 (42 MB), blueprints 90, posters 54, essays 159, illustrations 48, lab 75, colophon 877 small files, missions 350, deep-sky 184, badges 110, hotspots 36, and a few others. Most are Orrery's own generated art (README: posters are AI-generated; the colophon page lists the originals). I did not cross-check them against the colophon or the badge records. Two open questions here: whether the 184 deep-sky and 350 mission files are generated or third-party; and whether purely AI-generated images carry copyright at all in some jurisdictions (US Copyright Office position), which limits what CC BY can grant over them.
- **The 4,860 LFS masters** (about 10 GB): not mapped to licence classes. They are the masters of the files above, plus raw generation archives.
- **Audio** (static/audio, 200 files, 97 MB): Google Neural2 TTS output plus 2 sourced clips. TTS output terms not read.
- **3D models and credit-thumbs** (3,359 files, 18 MB): not reviewed. Credit-thumbs are thumbnails of the same images and inherit their licences.
- **gh-pages**: the 46 images on the docs site were not opened.
- **The CC deeds other than BY-SA 4.0**, the DSS (STScI) terms, Kaguya archive terms, the ISRO website policy, and the Roscosmos site terms (roscosmos.ru returned 403): not read.

## D. What would move to a private checksum store (nothing moved)

| Set | Files | Size (tip) | In main's history |
|---|---|---|---|
| static/images | 17,831 | 2,522 MB | 40,033 blobs, 6,945 MB |
| static/textures | 136 | 62 MB | 200 blobs, 84 MB |
| static/credit-thumbs | 3,359 | 18 MB | 3,777 blobs, 21 MB |
| masters/ (LFS) | 4,860 | about 10.0 GB in LFS storage | pointers only in git |
| original-assets (removed 2026-10-23) | 0 | 0 | 186 blobs, 509 MB |
| static/audio (not pictures; listed for completeness) | 200 | 97 MB | 167 blobs, 97 MB |

There are two scopes:
- **Everything above** (about 2.6 GB at the tip, about 7.6 GB of history, plus 10 GB of LFS). This removes the "public repository as publication" problem in one step.
- **Only the classes that cannot be copied publicly** (fair-use-cover 62, CNSA 3, JAXA 81, LROC-EDU 58, and the NC 322 if Orrery is commercial): under 200 MB. This scope is only meaningful with the history rewrite. Deleting files at the tip leaves every earlier copy published.

Both scopes need a history rewrite of main plus a force push, and gh-pages is unaffected. Both need the owner's explicit go for that action.

## E. Proposed fixes in Orrery (independent of D)

Evidence gathered on 2026-12-26 after the table above. Nothing has been applied yet.

| # | Class | Rows / files | Proposal | Needs |
|---|---|---|---|---|
| P1 | Root cause: the builder guesses | All Commons rows | `defaultLicenseForAgency` (`scripts/build-image-provenance.ts:702`) picks a licence from the agency name when the Commons lookup misses: Roscosmos→PD-Russia, ESA→BY-SA 3.0 IGO, JAXA→CC BY 4.0, ISRO→PD-self, CNSA→BY-SA 4.0. The string mapper ends in `return 'PD-Old'`. Make both return `UNVERIFIED`, which is not on the allowlist, so the build fails, and record `pageid`/`revid` on every hit | Owner's go: a change to the provenance gate |
| P2 | Re-verify Commons rows | 1,901 Commons rows with no recorded `pageid` (PD-NASA 733, PD-Russia 299, BY-SA 4.0 251, BY-SA 3.0 IGO 128, BY 4.0 120 …) | A throttled read-only script compares each against the Commons `LicenseShortName` and `Artist`, and writes a diff table. Then relabel each to its Commons licence, with the real author: the BY-SA 2.0 Glonass photo credited "Roscosmos" is a missing-attribution breach in itself | Nothing for the check; owner reads the diff before relabelling |
| P2a | PD-Russia (known so far) | 181 distinct files | 66 are CC licences (glonass, baikonur-200, buran, luna10, luna16, lunokhod-2, salyut-1/6, soyuz-t, vega-1, spektr-rg, venera-13, vostok-1/5 …): relabel. 2 are GFDL 1.2 (buran, buran-ok-gli): replace. `mars6` (no licence) and `vostok-2` (file missing on Commons): replace. `voskhod-11a57` ("Attribution"): read the file page. About 29 carry PD-USGov-NASA: relabel PD-NASA. 24 carry PD-RU-exempt: follow Commons. Add `CC-BY-SA-3.0-DE` and `CC-BY-3.0-DE` to the allowlist | — |
| P3 | CNSA-EDU | 3 | `hotspots/moon/change3,5,6/tier3-pan.jpg`. change3's pan is a mosaic by Ken Kremer and Marco Di Lorenzo (their copyright). No CNSA licence exists. Remove them; these sites keep the orbital tiers. Drop `CNSA-EDU` and the unused `SpaceIL-EDU` from the allowlist | Owner approves the visual change |
| P4 | ISRO-EDU | 1 | `chandrayaan3/tier3-pan.jpg`: Commons (read) says GODL-India, credit "Indian Space Research Organisation (GODL-India)". Relabel; drop `ISRO-EDU` | — |
| P5 | LROC-EDU | 27 / 58 | Rebuild from the public-domain PDS NAC frames. About 16 rows already name the frame (apollo11–17, change3/4, luna16/17/21/24, chandrayaan3, slim, ispace-m2, blue-ghost-m1, im-2). Look up the frame for about 7 annotated feature images (beresheet, change5/6, chandrayaan2, hakuto-r-m1, im-1). Check the 4 mission gallery images (luna17/01 is on Commons). Keep the credit "NASA/GSFC/Intuitive Machines" | Owner approves replaced images |
| P6 | JAXA-OPEN | 42 / 81 | 40 hotspot rows are Kaguya TC science data, which fall under the ISAS Data Policy (read): free, commercial use allowed, may be modified if the change is stated, credit "ISAS/JAXA". Repoint the allowlist entry and the rows there; our rows already list their modifications. The 2 `missions/mmx/02` rows come from the MMX website (JAXA site policy: no modification, commercial use needs permission): replace them | — |
| P7 | CC BY-NC-SA 4.0 | 149 / 322 | Allowed only for non-commercial use. 96 are EOX Sentinel-2 cloudless, with attribution present. 53 are DSS via SkyView: DSS terms (read) allow "educational, and non-profit purposes … websites" and forbid for-profit use. If non-commercial, keep. If not: rebuild the 96 from Copernicus Sentinel-2 (`COPERNICUS-S2`, already allowlisted), and find a DSS alternative (terms not read). **Decided 2026-12-26: Orrery is non-commercial; keep.** CONTENT-LICENSE.md tells commercial reusers to replace them | Done |
| P8 | fair-use-cover | 31 / 62 | Shown on the site under fair use, but published by the repo. **Decided 2026-12-26: keep as they are** (option 1). The owner accepts the takedown risk; CONTENT-LICENSE.md says these items are not offered for reuse | Done |

### Status (2026-12-26)

- Applied in `72d7ac9ba70`: P1 (builder fails closed), P2a (331 PD-Russia rows re-read from Commons), P4 (ISRO → GODL-India), P6 (39 Kaguya rows → ISAS-DATA; JAXA-OPEN states the site policy).
- Decided: P8, keep the covers. P7, Orrery is non-commercial: keep the 149 CC BY-NC-SA rows.
- P2a follow-up (owner, 2026-12-26): buran-ok-gli/01 and buran/03 kept as GFDL-1.2, with the full licence text at static/licenses/GFDL-1.2.txt and the real photographers credited; mars6/03 and vostok-2/05 dropped (galleries now 3 and 4).
- JAXA (owner, 2026-12-26): resizing and padding are not on JAXA's list of modifications, so the SLIM panorama and mmx/02 stay. mmx/02's square was a centre crop; it is now padded, and crop-variants pads listed slots (PAD_SQUARE_SLOTS). Credits read "Courtesy of JAXA". Not reviewed: the MMX mission mark in badge-provenance.json, also JAXA-OPEN.
- P3 (owner, 2026-12-26): Chang'e 5 and 6 panoramas kept under the new `fair-use-agency` label; Chang'e 3's mosaic dropped (Moon panoramas now 29). The `CNSA-EDU` allowlist entry stays only for unshipped Mars/fleet configs; its rationale was not rewritten.
- P2 (owner, 2026-12-26): 1,613 Commons rows without a recorded page id re-read from Commons (per-row diff: p2-commons-diff.csv). 1,567 verified and applied (581 author fixes with the same licence, 511 licence changes, 99 of them public domain → CC BY/BY-SA); Eris and Haumea → PD-NASA; "Attribution" and "No known copyright restrictions" added to the allowlist (12 rows); 14 untagged NASA/JPL Photojournal rows → PD-NASA; Luna 17 panorama (English Wikipedia non-free) → fair-use-agency, credited Roscosmos.
- SVG/PDF follow-up (owner, 2026-12-27): of 8 slots recorded as an SVG or PDF, 3 are real drawings, relabelled from Commons (voskhod-11a57/01–02 Attribution "GW_Simulations"; shenzhou/02 CC BY-SA 3.0, Jon C after Craigboy). 5 were photos with the wrong source; image-find-source.mjs found 4 (luna-16/02 Joris Wegner CC BY-SA 4.0, luna-16/03 Bembmv CC BY-SA 3.0, luna-16/04 Stolbovsky CC BY 4.0, beresheet/04 TaBaZzz CC BY-SA 4.0), applied with backfill-provenance-commons.ts; progress-m/01 not found (179 candidates) and dropped. The science diagrams under static/images/science/ with SVG sources were already verified.
- P5 (owner, 2026-12-27): option 1 — the 27 LROC website rows keep their images, credited “NASA/GSFC/Intuitive Machines” as the current LROC terms ask (was Arizona State University, from the 2026-11-09 terms). No PDS rebuild (owner, 2026-12-27): all images are to move to the private picture store soon, which removes the public-repository question for these too.
- Alternatives (owner, 2026-12-27): replacements added from map scripts/link-fixes/2026-12-27-rights-alternatives.json (replace-gallery-slots.ts); alt text in 14 locales written in the map. Nothing on the list is open.

### Images that need a free alternative

Policy (owner, 2026-12-26): a Commons file's licence is taken as Commons states it; Orrery does not second-guess Commons uploads.

One list for every slot that lost, or will lose, its picture over rights. Each candidate needs the owner's approval before it ships.

| Slot | What it showed | Why it left | Status |
|---|---|---|---|
| `fleet-galleries/mars6` (old 03) | A HiRISE Mars pit (off-subject) | No licence on Commons | Dropped 2026-12-26. No free Mars 6 image left unused on Commons; the two other off-subject images (Phoenix descent, Mars dunes) were dropped too (owner, 2026-12-27); the gallery keeps its one Mars 6 image |
| `missions/vostok-2` (old 05) | Titov, Khrushchev, Gagarin, 1961 | Deleted from Commons | Replaced 2026-12-27: August 1961 Moscow parade honouring Titov (Comet Photo AG, CC BY-SA 4.0) |
| `hotspots/moon/change3/tier3-pan` | Chang'e 3 surface panorama | Third-party mosaic, no licence | Dropped 2026-12-26. Owner: no replacement; the site keeps its orbital, regional and context views |
| `missions/hera/01` and `fleet-galleries/hera/02` | Hera in orbit (render) | Deleted from Commons | Replaced 2026-12-27: ESA's Hera approaching Dimorphos (CC BY-SA 3.0) as the mission hero; Hera's own image of Deimos over Mars (Andrea Luck, CC BY 2.0) in the fleet gallery |
| `fleet-galleries/progress-m` (old 01) | A Soyuz launch in winter | Source unknown | Replaced 2026-12-27 by a new slot 04: Progress M-65 approaching the ISS (NASA, iss017e017404; frame-id strip cropped) |
