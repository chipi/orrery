# 2026-12-16: term round after the ADR-107 event migration

The migration moved the base records' structural event text (label, description) into the
overlays, and 1,579 event fields were translated (scripts/data/adr-107/seed-missing-text.mjs, then
retranslate-fields). term-drift then saw 199 misses in missions/.

- `decisions/<loc>-edits.json`: the reviewers' keep/change decisions (fix-brief, Sonnet), read
  before applying; `western-decisions.mjs` wrote de/fr/es/it/pt-BR by hand.
- Stems widened instead of keeps: ru stage «разгонн… блок…» (81 uses), nl orbit insertion
  «intrede in een baan» (22 uses); the widen check listed only those words.
- One decision per sentence across locales: Cassini "bends the trajectory" keep (omission); Dawn
  "ion-thrust spiralling" as ion propulsion keep; Dawn label "ion-thrust spiral" change (the thrust
  is said); sr-Cyrl's «јонска спирала» kept for the operator (candidate «спирала на јонском
  потиску»).
- Result: term-drift --gate 0 unreviewed misses.
