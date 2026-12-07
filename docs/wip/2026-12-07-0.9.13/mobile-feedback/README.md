# Mobile feedback, 2026-12-07 (operator, iPhone, prod 0.9.12)

Collected as it comes ("pile them up for now"); nothing worked on yet. Screenshots beside this file.

| # | Where | Feedback | Screenshot | Decision needed |
|---|---|---|---|---|
| 1 | Main nav drawer | Give the other sections the small visuals the EXPLORE entries have (Worlds, Fly, Plan, Catalog rows). | 01, 02 | Which visual per entry (the Explore ones are scale glyphs). |
| 2 | Gallery, deep-sky viewer | The viewer shows real agency logos (NASA, ESA, CSA). Logos are proprietary and the site uses them nowhere else in this way: delete the logo assets completely, and the uses of them in missions and fleet. | 03 | Confirm scope: the logo files and every use (the /fly opening also draws agency logos via `agencyToLogoEntries`), and what replaces them (agency name text?). |
| 3 | Gallery, Insignia | Clicking a patch should open it in the gallery viewer, as other images do, to see the full asset. | 04 | None. |
| 4 | Top bar | The settings cog icon looks off-centre in its button. | 05 | None. |
| 5 | /explore top row (phone) | The row splits in two (SKY wraps under 2D) because the ⓘ info is a chip in it. ⓘ should not be a chip and not in that row: find another place (a side affordance), so the row is one line again. Same rule on every screen: rows neat, nothing wrapping. Agent to audit all routes at phone widths too. | 06, 07 | Where ⓘ goes (options to propose). |

More feedback coming.
