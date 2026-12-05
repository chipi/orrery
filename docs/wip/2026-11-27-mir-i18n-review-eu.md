# Mir / STS-71 i18n review: de es fr it nl pt-BR

Reviewer: an AI review (Claude Sonnet) standing in for native speakers. It is not a native-speaker sign-off. Read against en-US for accuracy, fluency, site terminology and the name policy.

Scope: `messages/<loc>.json` mir_* keys plus the 8 named keys; `i18n-src/<loc>/mir-modules/*` and `mir-visitors/*`; `missions/earth/sts-71.json`; the `/mir` label in `programs/mir.json` and `programs/space-shuttle.json`; and the 82 alt-text rows per locale for `/images/mir-modules/` and `/images/missions/sts-71/`. Every alt row has a `.webp` and a `.1x1.jpg` twin, and I edited both. I checked that the twins are identical in all six locales. I changed no English text, so `scripts/i18n-tools/maps/alt-text-sources.json` (a hash of the English) needed no update.

Checks run: a script comparing numbers, placeholders, key coverage and Latin names against en-US (no key was missing, no placeholder differed), then a read of every string. `npm run validate-data` ends with `parallel validate-data: all green (29 tasks ...)`, EXIT=0.

The programs files contain no STS-71 roster notes. The only changed line in each is the `/mir` link label, and all six are fine. de "Mir — die Station in 3D" and "Mir in 3D — Atlantis an der Station angedockt" are examples.

## Fixes by locale

### de: 0 fixes
No errors found.

### es: 3 fixes
- `messages/es.json`, `mir_docked_legend`: "ATRACADOS · SOYUZ TM ..." → "ACOPLADOS · SOYUZ TM ...". The es site renders docking as acoplamiento (`iss_docked_legend` is "ACOPLADOS"), and the es overlays use "atracado" only for berthing (Cygnus, HTV-X), so "atracados" said the wrong thing.
- `static/data/image-alt-text/es.json`, `/images/missions/sts-71/01` (webp and 1x1): "El transbordador espacial Atlantis abajo a la derecha" → "El Space Shuttle Atlantis abajo a la derecha". The English says "Space Shuttle Atlantis", the name policy keeps it Latin, and the mir-modules alt rows in es use "Space Shuttle Atlantis".
- Same file, `/images/missions/sts-71/02` (webp and 1x1): "hacia el transbordador Atlantis acoplado debajo" → "hacia el Space Shuttle Atlantis acoplado debajo". Same reason.

### fr: 8 fixes
- `messages/fr.json`, `mir_docked_legend`: "SOYOUZ TM" → "SOYUZ TM". Soyuz TM is a spacecraft name and stays Latin, and fr overlays use "Soyuz" 345 times against "Soyouz" 1.
- `messages/fr.json`, `landing_card_mir_desc`: "les Soyouz, Progress" → "les Soyuz, Progress". Same reason.
- alt-text `mir-modules/space-shuttle/03`: "L'avant de le Space Shuttle Atlantis" → "L'avant du Space Shuttle Atlantis". Ungrammatical contraction.
- alt-text `mir-modules/space-shuttle/01`: "Le Space Shuttle Atlantis encore amarrée ... photographiée" → "encore amarré ... photographié". A masculine article was paired with feminine participles.
- alt-text `mir-modules/space-shuttle/04`: "alors qu'elle se sépare" → "alors qu'il se sépare". Same agreement fix.
- alt-text `mir-modules/kristall/02`: "photographiée par un membre de l'équipage de Mir-18" → "photographié par ...". Same agreement fix (the subject is "Le Space Shuttle Atlantis").
- alt-text `missions/sts-71/01`: "La navette spatiale Atlantis ... amarrée" → "Le Space Shuttle Atlantis ... amarré". The name policy applies, and the other rows in the set use "Space Shuttle Atlantis".
- alt-text `missions/sts-71/02`: "sur la navette Atlantis amarrée" → "sur le Space Shuttle Atlantis amarré". Same reason.

### it: 3 fixes
- `messages/it.json`, `mir_docked_legend`: "ATTRACCATI" → "AGGANCIATI". The it site uses "aggancio" for docking (`iss_docked_legend` is "AGGANCIATI"), and the it overlays reserve "attraccato" for berthing: "attraccato (non agganciato)".
- `i18n-src/it/mir-modules/docking-module.json`, `name`: "Docking Module (modulo di attracco)" → "(modulo di aggancio)". Same reason, and it matches the rest of the same file ("sistema di aggancio").
- alt-text `mir-modules/docking-module/03`: "modulo di attracco di Mir" → "modulo di aggancio di Mir". Same reason.

### nl: 4 fixes
- `i18n-src/nl/missions/earth/sts-71.json`, `description`: "van recht onderen naar Mir toe" → "recht van onderen naar Mir toe". "recht onderen" is not idiomatic Dutch, and it appeared nowhere else on the site.
- Same file, `events.1.note`: "van recht onderen omhoog" → "recht van onderen omhoog". Same reason.
- alt-text `missions/sts-71/01`: "De spaceshuttle Atlantis rechtsonder" → "De Space Shuttle Atlantis rechtsonder". Name policy, and the other 82 nl rows use "Space Shuttle".
- alt-text `missions/sts-71/02`: "aangekoppelde spaceshuttle Atlantis" → "aangekoppelde Space Shuttle Atlantis". Same reason.

### pt-BR: 8 fixes
The site calls the Progress cargo craft "cargueiro" (35 uses, against 13 for "cargueira"). Four of the new Mir strings used the feminine form.
- `mir-modules/kvant-1.json`, `function_detail`: "usada pelas cargueiras Progress" → "usada pelos cargueiros Progress".
- `mir-modules/spektr.json`, `description`: "Uma cargueira Progress o atingiu" → "Um cargueiro Progress o atingiu".
- `mir-visitors/progress-m.json`, `description`: "A cargueira não tripulada" → "O cargueiro não tripulado".
- `mir-visitors/progress-m.json`, `function_detail`: "A própria cargueira era destruída" → "O próprio cargueiro era destruído".
- alt-text `mir-modules/spektr/03`: "com a cargueira Progress M-34" → "com o cargueiro Progress M-34".
- alt-text `mir-modules/progress-m/04`: "Uma cargueira Progress M (Progress 10 ..." → "Um cargueiro Progress M (...".
- alt-text `missions/sts-71/01`: "O ônibus espacial Atlantis embaixo à direita" → "O Space Shuttle Atlantis embaixo à direita". Name policy.
- alt-text `missions/sts-71/02`: "para o ônibus espacial Atlantis acoplado abaixo" → "para o Space Shuttle Atlantis acoplado abaixo". Same reason.

## Counts (each alt row edit covers both twins)

| locale | fixes | files touched |
|---|---|---|
| de | 0 | none |
| es | 3 | messages, alt-text |
| fr | 8 | messages, alt-text |
| it | 3 | messages, mir-modules/docking-module, alt-text |
| nl | 4 | sts-71, alt-text |
| pt-BR | 8 | mir-modules (2), mir-visitors (1), alt-text |

## Left for a native speaker

- **STS-71 clock time, all six locales.** `(3:32 p.m. EDT)` stays in English form in `description` and `events.0.note`. The site writes 24-hour times elsewhere (15:55 EST), so a native reader would prefer 15:32. I converted it, and `check-i18n-number-drift` then failed on every locale, because the gate wants the English "3:32" token. I reverted all six. Converting it needs a reviewed-exception entry or a gate change, which I did not make. The ru and sr-Cyrl files showed the same failure while I was working, so whoever reviews those locales will probably hit it too.
- **de/es/fr/it/nl/pt-BR, `name` fields.** The glosses "Docking Module (Kopplungsmodul / módulo de acoplamiento / module d'amarrage / modulo di aggancio / koppelmodule / módulo de acoplamento)" and "Mir Core (Kernmodul ...)" add a localized gloss to the Latin name, and "Core" drops "Module". It is consistent across the locales, so I left it as a design decision.
- **de, `mir_timeline_title`.** "wann jedes Mir-Modul + Besucher zur Station gekommen ist" has a singular verb with a plural-sense subject. It is understandable, and I left it as style.
- **es/fr/pt-BR, Atlantis in prose.** The mir-modules alt rows mix "la Atlantis", "el Atlantis" and bare "Atlantis". This is gender usage, not an error, and I did not harmonise it.
- **es "plataformas de exploración" and "vuelo de circunvalación"; fr "Cycler 3D / ..."; nl "roosterkraanarm"; pt-BR "painéis solares retráteis" for "collapsible".** Understandable but not the most natural wording. Left for a native speaker to decide.
- **nl "Spaceshuttle" in `landing_card_mir_desc` and `epoch_shuttle_and_mir`.** This is an existing Dutch spelling, not new in the Mir work, so I left it. The nl alt rows and overlays use "Space Shuttle" 110 times.
