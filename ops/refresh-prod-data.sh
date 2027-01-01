#!/usr/bin/env bash
#
# On-VPS launch-data refresh (RFC-035, true B2 — no GitHub in the loop).
#
# Runs the launch fetch INSIDE the pipeline-runner container, straight from the
# upstream sources (Launch Library 2, GCAT, NASA, SpaceX, ESA — all keyless),
# writing the /data overlay nginx serves live. No rebuild, no redeploy, no
# GitHub. Invoked once per deploy (to prime) and by the deploy@ crontab every
# 6h.
#
# Safety: a total upstream failure makes the fetch write an (near-)empty
# launches.json, which would blank the live launch list. So we back up the
# current file, run the fetch, and keep the result only if it's plausibly
# non-empty — otherwise restore the backup.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)" # /srv/orrery on prod-podcast, /home/deploy/orrery on prod-apps-2
cd "$ROOT"

# The deploy@ crontab appends this script's output to data-refresh.log forever.
# Trim it in place (not mv: cron's `>>` already holds the file open and would
# keep writing to the moved one) once it passes 2 MB, keeping the last 5,000
# lines. VictoriaLogs keeps the full history (job orrery-data-refresh).
LOG="$ROOT/data-refresh.log"
if [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 2000000 ]; then
  tail -n 5000 "$LOG" > "$LOG.trim" && cat "$LOG.trim" > "$LOG" && rm -f "$LOG.trim"
  echo "[refresh-prod-data] $(date -u +%FT%TZ) trimmed $LOG to its last 5000 lines"
fi

COMPOSE=(docker compose -f compose/docker-compose.prod.yml --project-directory . --env-file .env --profile manual run --rm pipeline-runner)

# Station TLEs (#404 · H4c #464) — the SAME overlay pattern as launches: refresh
# inside the pipeline-runner from Celestrak (the one and only Celestrak fetch;
# the browser never does), keep the result only if plausibly non-empty, and drop
# the precompressed siblings so nginx serves the fresh JSON. Non-fatal: a TLE
# hiccup must not block the launches refresh below.
TLE=static/data/station-tles.json
TBAK="${TLE}.prev"
cp -f "$TLE" "$TBAK" 2>/dev/null || true
if "${COMPOSE[@]}" scripts/fetch-station-tles.mjs && [ "$(wc -c < "$TLE")" -ge 200 ]; then
  rm -f static/data/station-tles.json.gz static/data/station-tles.json.br 2>/dev/null || true
  rm -f "$TBAK"
  echo "[refresh-prod-data] $(date -u +%FT%TZ) ok — station-tles.json $(wc -c < "$TLE") bytes"
else
  echo "[refresh-prod-data] $(date -u +%FT%TZ) TLE fetch failed/empty — restoring previous" >&2
  [ -f "$TBAK" ] && mv -f "$TBAK" "$TLE"
fi

LIVE=static/data/launches.json
BAK="${LIVE}.prev"
MIN_BYTES=10000 # a healthy manifest is ~500 KB; an empty/failed one is ~100 B

cp -f "$LIVE" "$BAK" 2>/dev/null || true

if "${COMPOSE[@]}" scripts/fetch-launches.ts && [ "$(wc -c < "$LIVE")" -ge "$MIN_BYTES" ]; then
  # nginx serves /data with brotli_static + gzip_static, i.e. it prefers a
  # precompressed .br/.gz sibling if one exists. The deploy ships those (built
  # from the old data), but the fetch only rewrites the plain .json — so nginx
  # would keep serving the STALE compressed copy. Drop the precompressed
  # siblings of every file the fetch regenerates; nginx then gzips the fresh
  # .json on the fly (its documented behaviour for the dynamic /data path).
  # launches-years.json (the era strip's counts) was missing here until 2026-11-17: prod
  # served the deploy's .br for every refresh after it (7,645 launches against 7,849).
  rm -f static/data/launches.json.gz static/data/launches.json.br \
        static/data/launches-historic/*.json.gz static/data/launches-historic/*.json.br \
        static/data/launches-years.json.gz static/data/launches-years.json.br \
        static/data/missions/index.json.gz static/data/missions/index.json.br 2>/dev/null || true
  rm -f "$BAK"
  echo "[refresh-prod-data] $(date -u +%FT%TZ) ok — launches.json $(wc -c < "$LIVE") bytes"
else
  echo "[refresh-prod-data] $(date -u +%FT%TZ) FETCH FAILED or empty — restoring previous launches.json" >&2
  [ -f "$BAK" ] && mv -f "$BAK" "$LIVE"
  exit 1
fi
