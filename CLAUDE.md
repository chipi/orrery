# CLAUDE.md — Orrery

The canonical agent-instruction file for this repo is **[AGENTS.md](AGENTS.md)** — it's tool-agnostic and applies to every coding agent (Claude, Cursor, etc.). Read it first. Everything below this line is Claude Code-specific tuning that adds to, not replaces, AGENTS.md.

---

## Reading order for any non-trivial task

1. **AGENTS.md** (this folder, ↑) — universal agent instructions: stack, i18n rules, mobile-first, testing, what-not-to-do.
2. **[`docs/adr/TA.md`](docs/adr/TA.md)** — single-page architecture map. Check the doc's own header (`v2.x · <month>`) for its current-as-of point; if shipped code has moved past it, fix TA.md before relying on it. Every route, subsystem, 3D scene, asset pipeline, contract, and constraint with the ADR that locked it. **Read this before touching anything that crosses one file.**
3. The specific ADR / PRD / RFC referenced by TA.md for your task area.
4. **The `README.md` of every folder you're about to edit** (module map,
   where one exists) — which file owns what, which look-alike to touch, and
   the local conventions. See AGENTS.md §Module READMEs.

If TA.md and the code disagree on a contract or constraint, one is wrong — fix it. Same rule as AGENTS.md.

---

## Claude Code-specific notes

### Bash output filtering

Some Claude Code sessions silently rewrite Prettier's `[warn] path/to/file.ts` lines to a reassuring `Prettier: All files formatted correctly` while still returning exit code 1. **Trust the exit code, not the prose.** When output looks clean but a script exited non-zero, re-run with `/usr/bin/env bash -c '<cmd> 2>&1; echo EXIT=$?'` to bypass the filter. The pre-push hook trusts exit codes, so this never causes a bad push — but it can cause confusion when triaging locally.

This caveat lives here (not in AGENTS.md) because it's a Claude Code environment artefact, not a property of the codebase.

### Tools to prefer

- **`TaskCreate` / `TaskUpdate`** for any multi-step work (3+ steps). Keeps the user in the loop on progress.
- **`EnterPlanMode` + `ExitPlanMode`** before non-trivial implementation — get the user's sign-off on the approach before writing code. Especially when touching `/fleet`, `/science`, `/fly` cislunar, or anything that modifies the asset / provenance pipelines.
- **`Agent` (subagent) with `Explore`** for codebase research that would take 4+ Bash/Grep calls. Particularly useful for cross-route audits like "what's the actual route inventory" or "where do we use feature X".
  - **Subagents delegate DOWN — never inherit Opus.** Set an explicit `model` on every `Agent` call: `haiku` for mechanical/bounded work (implementers applying a spec, test writers, doc edits, file transforms), `sonnet` for judgment work (reviewers, fact-checkers, planners). `opus` is escalation-only, when the user says a task needs it — never the default. Project-defined agents (`.claude/agents/*.md`) already pin this in frontmatter (e.g. `science-reviewer: model: sonnet`); the same tier applies to the built-in `general-purpose` / `implementer` / `Explore` types via the per-call `model` param. For large sweeps, batch harder (15–20 items/agent) to cut agent count, and surface the token/cost curve **before** fanning out dozens of agents, not after.
- **`?debug=1` in-app DebugPanel** (every route — see AGENTS.md §"Debugging") + `chrome-devtools` MCP for `take_snapshot` / `take_screenshot`. When you're triaging a visual, spatial, timing, or interaction bug, your first move is to navigate to the affected route with `?debug=1`, read the relevant tab, and snapshot the a11y tree. Add a Page tab via `<DebugPanelRegistrar>` when the signal you need doesn't fit the generic Perf / i18n / Route tabs — `/fly`'s `FlybyDebugViewer` is the template. Expand the panel proactively rather than re-discovering the same state read by read. Avoid console-only debugging: it disappears the moment another agent picks the work up.

### Preflight before push

`npm run preflight` mirrors CI exactly (typecheck → lint → test → validate-data → build). The husky pre-push hook auto-runs it. If preflight passes, push is safe. If preflight fails, do not push — diagnose the failure rather than reaching for `--no-verify`.

> **Preflight ≠ release readiness.** Preflight does NOT run e2e. Routine pushes can pass preflight and still break e2e on CI. **Before tagging or cutting a GitHub Release, `docker-e2e` MUST be green on the release PR's head commit** (all three projects, in CI's 20 shards), and the specs the batch touched must pass locally — see AGENTS.md §"Before tagging or releasing — docker-e2e green on the release PR". The full local run of every spec (about 4 h here) is no longer required (operator, 2026-12-29). The v0.6.0 → v0.6.1 release cycle ended up in a four-round CI ping-pong because mobile e2e wasn't validated first: run the touched specs on mobile too.

> **Preflight is NOT a byte-for-byte CI mirror — three gaps to close after a rebase/merge.** CI runs a cold `npm ci` (no lint cache) + `test:coverage`; preflight runs against your *installed* node_modules with `prettier --check --cache` / `eslint --cache` and only `npm run test` (no coverage). So a locally-green preflight can go red on CI three ways:
> 1. **Stale tooling after a rebase.** A rebase/merge that changes `package-lock.json` (e.g. eslint 9→10, a prettier-plugin bump) leaves node_modules on the OLD versions — local lint passes with looser tooling, CI's fresh `npm ci` fails. **After any rebase/merge that touches the lockfile, run `npm ci` before trusting preflight** (`npx eslint --version` should match the lock).
> 2. **Lint caches mask cold issues.** Reproduce CI with `npx prettier --check --no-cache .` and `npx eslint --no-cache .`.
> 3. **The coverage gate.** CI enforces coverage floors (functions/statements/branches/lines — see `vite.config.ts` thresholds) via `test:coverage`; preflight skips it. New lib/ code with untested functions (e.g. data.ts loaders) silently drops the ratio. Before pushing lib changes, run **`npm run preflight:coverage`** (preflight with the unit suite run once, with coverage, since 0.9.17) and recover any regression by ADDING tests, never by lowering the threshold — the thresholds are a frozen ratchet (R8). **Always watch the CI run to green after pushing to `main`** — don't assume preflight-green == CI-green. (The 2026-07-16 /explore v2 → main land ate three red pushes to this exact trio.)

### Visual/layout changes: browser + screenshot, NOT Docker per tweak

**Before reaching for e2e or Docker, ask: can I just *look* at this?** For anything visible — nav layout, button size, spacing, a panel, how a route renders — keep `npm run dev` running, edit, screenshot at the target viewport (a ~20-line `chromium.launch()` with `viewport:{width:375,…}` → `.screenshot()`), and read the image. Seconds per turn. Docker/e2e is the FINAL gate, never the iteration loop. If you find yourself doing `docker down → build → docker up` to check a CSS tweak, STOP — that's the ~6h-wasting loop from 2026-07-10. Full rule + the pitfall in **AGENTS.md §"Iterating on UI / layout / visual changes"**.

### Run e2e locally with `Bash run_in_background` + `Monitor`

The Playwright suite takes 3–16 minutes depending on subset. Don't block a Bash tool call on it.

```ts
// 1. Kick off the run, redirect to a log file, signal completion at end.
Bash({
  command: "(npx playwright test --workers=1 --project=mobile-chromium tests/e2e/i18n-*.spec.ts > /tmp/pw-mobile.log 2>&1; echo \"EXIT=$?\" >> /tmp/pw-mobile.log)",
  run_in_background: true,
})

// 2. Watch for the EXIT= sentinel via Monitor. One notification, ends in seconds after the run finishes.
Monitor({
  command: "until grep -q 'EXIT=' /tmp/pw-mobile.log; do sleep 5; done; echo '===DONE==='; tail -30 /tmp/pw-mobile.log",
  description: "playwright mobile run completion",
  timeout_ms: 900000,
  persistent: false,
})
```

Always pass `--workers=1` — the vite preview server is shared across workers, and the default 2-worker setup can crash mid-run with `net::ERR_CONNECTION_REFUSED`. Match CI's worker count locally.

### Iterating on broken specs

When the e2e log shows a failure, the actual assertion details are in `test-results/<spec-name>/error-context.md`. Read that file directly — it has the locator, the expected/received values, and a code snippet. Don't try to derive the root cause from the high-level `✘` line alone.

```bash
cat test-results/i18n-de--lang-de-smoke-loc-b05de-persistence-work-for-German-mobile-chromium/error-context.md
```

### Untracked PRD/RFC drafts no longer block `git push` (v0.6.2 onwards)

As of v0.6.2, `validate-data` scopes its PRD/RFC/ADR gating-sentence check to `git ls-files` (issue #136). Untracked drafts a parallel agent leaves in `docs/prd/` or `docs/rfc/` are no longer scanned. If you have a draft you DO want gated, `git add` it — staged-but-uncommitted files appear in `ls-files` and stay covered.

If `git` isn't accessible (e.g. CI shallow-clone edge case) the check falls back to the filesystem walk so the gate still catches gating-sentence regressions on tracked files. Don't `--no-verify` past a failure.

### Tag + GitHub Release + Deploy are three separate actions

Order: version bump in the release PR → merge → deploy that commit → `validate-prod` (the footer version must equal `package.json`) → tag the deployed commit + Release (AGENTS.md §"GitHub Release ≠ git tag"). After `git push --tags`, the tag exists but there's no GitHub Release entry and no deploy. Run `gh release create vX.Y.Z --notes-file ...` to cut the Release. There is no staging: deploy with `gh workflow run "Deploy to prod VPS (orrery)" --ref main` (only for a commit with green CI + docker-e2e); `validate-prod.yml` then validates it. AGENTS.md has the full table of what each action does and doesn't do.

---

*Orrery · CLAUDE.md · May 2026 — thin pointer to AGENTS.md + TA.md*
