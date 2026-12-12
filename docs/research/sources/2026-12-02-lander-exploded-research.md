# Lander exploded views: parts and heights (research 2026-12-02)

For `CRAFT` in `scripts/anatomy/lander-exploded-2026-11.mjs`: `[id, craft, TITLE, height, parts, agency]`.
Research by a sonnet subagent from the repo's fleet JSON and Wikipedia/NASA pages; not yet
science-reviewed. The prompt's no-Chinese-characters rule keys on `agency === 'CNSA'`; Lanyue's
markings are CMSA elsewhere, so the condition must take `CMSA` too.

Each entry also needs the craft's own `anatomy/<id>` in `prompts-history.json` (second reference):
none of these 11 ids has one yet, so each waits on its cutaway being approved and recorded.

| id | title | height | parts | agency | open points |
|---|---|---|---|---|---|
| blue-ghost | BLUE GHOST M1 | 2.0 m | composite top deck with payloads; solar panels; LEROS main engine and propellant tanks in the body; four landing legs with footpads | Firefly | panel count (Wikipedia "three") against the image |
| blue-moon-mk1 | BLUE MOON MK1 | 8.05 m | cargo deck at the top; cylindrical LH2/LOX tank section; BE-7 engine at the base; landing legs; solar array and antenna | Blue Origin | deck, array, antenna placement unsourced |
| hakuto-r | HAKUTO-R M1 | 2.3 m | top deck with the Rashid rover and SORA-Q; solar panel; main engine and propellant tanks; four landing legs | ispace | rover placement unsourced |
| im-1-odysseus | IM-1 ODYSSEUS | 4.3 m | hexagonal body with payload bays; methane and LOX tanks; gimballed VR900 engine; six landing legs; solar panels | Intuitive Machines | |
| im-2-athena | IM-2 ATHENA | 4.3 m | hexagonal body with the Micro-Nova hopper; MAPP rover in its side deployer; methane and LOX tanks; VR900 engine; six landing legs | Intuitive Machines | press "a little over 15 feet"; repo 4.3 m |
| lanyue | LANYUE | none | propulsion module dropped before touchdown; landing stage with four main engines; pressurised crew cabin with docking mechanism and hatch; four landing legs with a ladder; stowed rover and two solar arrays | CMSA | no sourced height: draw without a dimension |
| mars-polar-lander | MARS POLAR LANDER | 1.06 m | hexagonal honeycomb deck with instruments and robotic arm; two solar arrays; three landing legs; descent engines; stereo camera mast | NASA | 1.06 m from a search snippet of the JPL fact sheet |
| peregrine | PEREGRINE | 1.9 m | top payload deck; solar panel and X-band antenna; four spherical tanks inside the frame; five main engines; four landing legs | Astrobotic | |
| surveyor-3 | SURVEYOR 3 | unverified (about 3 m) | mast with planar antenna and solar panel; triangular aluminium frame; TV camera and surface sampler arm; three legs with footpads and vernier engines | NASA | height not in an opened source; retro-rocket was ejected before landing, so left out |
| venera-7 | VENERA 7 | about 1 m diameter | ablative heat shield; insulation layers; titanium pressure sphere with instruments; parachute; antenna | USSR | antenna unsourced; dimension is a diameter |
| vikram-cy2 | VIKRAM | 2.54 m longest side | Pragyan rover with its ramp; top deck with instruments; solar panels; propellant tanks and five engines; four landing legs | ISRO | 2.54 m may not be the height; engine and leg counts from memory |

Sources: en.wikipedia.org pages Blue_Ghost_Mission_1, Blue_Moon_(spacecraft), Hakuto-R_Mission_1,
Nova-C, Lanyue, Mars_Polar_Lander, Peregrine_Mission_One, Surveyor_3, Venera_7, Chandrayaan-2;
NASA Surveyor III mission report (history/alsj/a12); science.nasa.gov Mars Polar Lander; eoportal
Chandrayaan-2; cbsnews.com Athena landing.
