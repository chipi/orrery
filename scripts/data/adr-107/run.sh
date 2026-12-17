#!/usr/bin/env bash
# The whole ADR-107 migration from a pre-migration tree: data, missing text seeded with the English
# (the manifest goes to the translator), the path-keyed i18n baselines moved to event ids, the
# English source hashes for the text that moved out of the base records. It ran once
# (2026-12-16); on migrated data it stops before touching anything.
#   scripts/data/adr-107/run.sh <translation-manifest-out.json>
set -euo pipefail
out=${1:?usage: run.sh <translation-manifest-out.json>}
if grep -q '"time_precision"' static/data/missions/moon/apollo11.json; then
  echo 'already migrated: static/data/missions holds ADR-107 events' >&2
  exit 1
fi
git checkout -- i18n-src static/data/missions scripts/i18n-tools/coverage-reviewed.json \
  scripts/i18n-tools/length-ratio-reviewed.json scripts/i18n-tools/number-drift-reviewed.json \
  scripts/i18n-tools/term-keeps.json scripts/i18n-tools/en-source-hashes.json
node scripts/data/adr-107/migrate.mjs --write
node scripts/data/adr-107/seed-missing-text.mjs "$out"
node scripts/data/adr-107/remap-baselines.mjs
node scripts/i18n-tools/stale-overlays.mjs --manifest=check | tail -1 || true
node scripts/i18n-tools/stale-overlays.mjs --manifest=write | tail -1
