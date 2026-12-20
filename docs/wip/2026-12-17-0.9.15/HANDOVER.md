# Handover: 0.9.14 shipped, 0.9.15 started (2026-12-17)

Read with [OPEN.md](OPEN.md), the 0.9.15 list. AGENTS.md, CLAUDE.md and `docs/adr/TA.md` still
come first.

## State

- 0.9.14 is live: tag `v0.9.14` on `66ce9effd87`, deployed (run 50143184173), `validate-prod`
  77 passed, GitHub Release out, IndexNow sent (17,360 URLs, both batches 200).
- `main` is at `e0ec101692d`, docker-e2e green. This branch, `tech-debt/0.9.15`, starts from it.
- The first 0.9.14 deploy failed: the ground-texture worker had no Sentry debug id
  (`66ce9effd87` fixed it, `worker.plugins` in `vite.config.ts`). A new worker is covered now.

## Working rules on this machine (operator's, from the 0.9.14 sessions)

- The GPU is broken: render with Playwright + SwiftShader
  (`--use-angle=swiftshader --enable-unsafe-swiftshader`). Frame rates here are not a phone's.
- Dev server: `npx vite dev --port 5199 --strictPort`, PID saved to the scratchpad; stop it by
  PID before `i18n:compile`, typecheck or a build. Never run `i18n:compile` and typecheck at once.
- The lean-ctx shell blocks `node -e`, `python -c`, heredocs to an interpreter, `bash -c`, `cmp`
  and `sleep N; cmd`: write scripts to the scratchpad and run them. A Playwright script goes into
  the repo as `zz-*.tmp.mjs` (or `tests/e2e/zz-*.tmp.spec.ts`) and is deleted after.
- Temp files: the scratchpad or `/home/marko/.cache/ot`, never `/tmp`.
- Full local e2e: one project per run (`--workers=1 --project=<p>`); all three in one run pass the
  2 h background limit. Each project is about 1 h.
- The route budget is measured with `SENTRY_SOURCEMAPS=1` (as CI builds); the mobile budget is not.
- Catalogue and mission data (`static/data/missions`, mission overlays): report disagreements,
  don't change them. New events are fine.
- Translations go through the homelab LiteLLM gateway under the long-job lock.
- Subagents on sonnet or haiku only.
- After a push: ci-watch to a GREEN verdict; a retry-only test in a green run is fixed, not left.

## A fresh worktree

`npm ci`, then `npx svelte-kit sync` before the first push: preflight's docs build needs
`.svelte-kit/tsconfig.json` (the first 0.9.15 push failed on it).
