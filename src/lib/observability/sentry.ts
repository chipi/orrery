/**
 * Sentry client-side init for Orrery (RFC-025 / ADR-067).
 *
 * Errors only — no performance tracing, no Web Vitals, no session
 * replay. PII scrubbed before each event leaves the browser:
 *   • URL query params + hash stripped (path only)
 *   • request.headers + request.cookies nulled
 *   • user.ip_address forced to '0.0.0.0' (Sentry's discard sentinel)
 *   • ui.input breadcrumbs dropped entirely
 *
 * Fork-silent default: if `PUBLIC_SENTRY_DSN` is empty, this function
 * returns immediately. No SDK init, no global handlers attached, no
 * outbound network traffic. Same posture as `src/lib/analytics.ts`
 * (Umami) — telemetry is opt-in by env var, never on by default.
 *
 * Web uses `@sentry/sveltekit`; the Capacitor iOS/Android/TV shells use
 * `@sentry/capacitor` (native crash handlers + the `@sentry/svelte` JS sibling)
 * so native + JS crashes land in the same GlitchTip project, split by a
 * `platform` tag — both ride the same `environment` tier (ADR-082/083), not a
 * separate `mobile-<platform>` environment. The whole `@sentry/*` stack is pinned
 * to 10.60.0 — the version @sentry/capacitor@4 requires.
 *
 * Privacy stance documented in README.md §Privacy.
 */
import * as Sentry from '@sentry/sveltekit';
import * as SentryCapacitor from '@sentry/capacitor';
import { init as sentrySvelteInit } from '@sentry/svelte';
import { Capacitor } from '@capacitor/core';
import { env as publicEnv } from '$env/dynamic/public';
import { dev } from '$app/environment';
import { isGuardReloading } from './preload-guard';
import { scrubBreadcrumb } from './scrub-breadcrumb';
import { isLikelyBot } from '$lib/bot-ua';

// Git branch, injected by vite.config's `define`. Tags dev events by worktree.
declare const __DEV_WORKTREE__: string;

// Dev rung of the env ladder (dev → prod). In `vite dev`, with no deploy-injected
// PUBLIC_SENTRY_* override, errors go to the dedicated dev GlitchTip project 30 (orrery-dev)
// through its tailnet TLS node. Only a device ON the tailnet resolves that name (and the ACL
// admits only the operator's machines), so a stranger who checks out + runs the repo reports
// nothing (the transport silently fails). Deployed builds set PUBLIC_SENTRY_* and override
// this. Not `homelab:8090`: GlitchTip listens on the mini's loopback there, so the old
// fallback reached nothing (ADR-082 amendment 2026-10-17). The DSN key is a public browser
// id (ships in the bundle) — safe to commit.
const DEV_SENTRY_DSN = 'https://183d550946d24740a87983a1b75d86ee@glitchtip.tail6d0ed4.ts.net/30';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function isLoopbackHost(): boolean {
  try {
    return LOOPBACK_HOSTS.has(globalThis.location?.hostname ?? '');
  } catch {
    return false;
  }
}

/**
 * Initialise Sentry. No-op when the resolved DSN is empty (fork / non-dev build
 * with no baked env). `vite dev` reports to the dev rung.
 *
 * Safe to call at module-eval time of `src/hooks.client.ts` — Sentry's
 * `init()` is idempotent and the early-return paths fire before any
 * SDK side effects.
 */
export function initSentry(): void {
  // The env ladder: a deploy-injected DSN wins; in `vite dev` fall back to the dev
  // DSN; otherwise (non-dev build, no env) stay fork-silent.
  const dsn = publicEnv.PUBLIC_SENTRY_DSN || (dev ? DEV_SENTRY_DSN : '');
  if (!dsn) return;

  // A deploy-baked DSN running on a loopback origin is a mirrored copy of a deployed
  // bundle, not a real visitor (#556-#559: a Pages build of the app served on
  // http://127.0.0.1:<random>/orrery/ by an external harness — NOT identified; none of
  // this repo's workflows does it). Keep reporting (local debugging of a deployed bundle
  // stays visible) but re-tag the environment `<tier>-loopback`, so these events never
  // count as the real tier. `vite dev` (dev DSN) and Capacitor shells (http://localhost
  // in the WebView) are unaffected.
  const loopbackMirror = !dev && Capacitor.getPlatform() === 'web' && isLoopbackHost();

  // The same web bundle runs on the web AND inside the Capacitor iOS/Android/TV
  // shells (WKWebView/WebView). Every event carries a `platform` tag
  // (web/ios/android) — the SEGMENT dimension — so a shell-only regression stays
  // separable from web in GlitchTip while both ride the same environment tier.
  // Capacitor.getPlatform() returns 'web' off-device — web takes the plain
  // @sentry/sveltekit path below; native takes @sentry/capacitor (see end).
  const platform = Capacitor.getPlatform(); // 'web' | 'ios' | 'android'
  const isNative = platform !== 'web';

  const options = {
    dsn,
    // Environment = the TIER (dev/prod), uniform for web AND native (ADR-082
    // amendment): deploy-injected PUBLIC_SENTRY_ENVIRONMENT wins, `vite dev` → `dev`,
    // else `prod`. Mobile rides the SAME ladder. The `platform` tag below is the SEGMENT
    // that splits app from browser; overloading `environment` with the platform (the old
    // `mobile-<platform>`) collided with the tier.
    environment: `${publicEnv.PUBLIC_SENTRY_ENVIRONMENT || (dev ? 'dev' : 'prod')}${loopbackMirror ? '-loopback' : ''}`,
    release: publicEnv.PUBLIC_SENTRY_RELEASE || undefined,

    // Tag every event `component: orrery` (+ `platform`) so streams stay separable in the
    // self-hosted GlitchTip shared with the podcast app. Per-environment projects: prod = 18,
    // dev = 30 (the DSN's project id selects it). In dev, also tag the worktree
    // (git branch) so parallel local sessions are distinguishable.
    initialScope: {
      tags: {
        component: 'orrery',
        platform,
        ...(dev ? { worktree: __DEV_WORKTREE__ || 'unknown' } : {}),
      },
    },

    // Errors only — explicitly NO performance tracing, NO Web Vitals.
    tracesSampleRate: 0,

    // sendDefaultPii: false means the SDK refuses to attach the IP,
    // session cookies, or user identifiers it can infer. beforeSend
    // below is the belt to that suspenders — some headers slip
    // through default PII heuristics depending on transport context.
    sendDefaultPii: false,

    // Empty integrations array would disable the SDK's defaults; we
    // explicitly want the default `globalHandlers` (catches window.onerror
    // + unhandledrejection) and `breadcrumbs` (UI + navigation history,
    // scrubbed below). Leaving `integrations` unset lets the SDK pick
    // its sensible defaults.

    beforeSend(event: Sentry.ErrorEvent) {
      // 0. Drop expected, non-actionable errors:
      //    - WebGLUnavailableError — the device can't start a 3D context; a
      //      fallback notice is shown (#474/#470/#430), not a bug to report.
      //    - deploy chunk-skew — a lazily-imported chunk 404s after a deploy; the
      //      vite:preloadError guard reloads to the fresh build.
      //    - anything thrown after the preload guard started a reload of this page (#616).
      //    - a crawler's renderer (Googlebot, bingbot) or an automated browser: they abort
      //      resource loads a visitor's browser completes ("Unable to preload CSS" for a file
      //      nginx served with 200, ORRERY-PROD-4G/4H, 2026-11-16), and they are not visitors.
      if (isGuardReloading()) return null;
      if (isLikelyBot()) return null;
      const exc = event.exception?.values?.[0];
      const sig = `${exc?.type ?? ''} ${exc?.value ?? ''}`;
      if (
        /WebGLUnavailableError|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(
          sig,
        )
      ) {
        return null;
      }
      //    - a third-party script (a browser extension or reader reading the page's JSON-LD)
      //      that fails on our `@context`: prod ORRERY-PROD-4K / 4P point at an inline script
      //      on line 3 of the page, where the served HTML has only `<head>`; no code of ours
      //      reads `["@context"]`.
      if (/\["@context"\]/.test(sig)) return null;
      //    - the ResizeObserver loop notice (ORRERY-PROD-4V, /es/missions): the browser defers
      //      the observations a callback's own layout change caused to the next frame and reports
      //      that as an error with no Error object. Nothing is lost. Chrome's old wording and the
      //      spec's current one.
      if (
        /ResizeObserver loop (limit exceeded|completed with undelivered notifications)/.test(sig)
      ) {
        return null;
      }
      //    - the i18n route map failing (ORRERY-PROD-KV and ~880 more, 2026-12): one crawler
      //      that gives up on the fetch, a new issue per page. Kept, grouped by kind.
      const routeMap = /^i18n route map: (HTTP \d+)?/.exec(exc?.value ?? '');
      if (routeMap) event.fingerprint = ['i18n-route-map', routeMap[1] ?? 'network'];
      // 1. URL — preserve path, strip query + hash.
      if (event.request?.url) {
        try {
          const u = new URL(event.request.url);
          event.request.url = u.origin + u.pathname;
        } catch {
          // Malformed URL; leave the original — Sentry will still
          // accept the event, and it's already unusable as PII.
        }
      }
      // 2. Headers + cookies — null. SDK occasionally attaches
      // Referer + Set-Cookie traces even with sendDefaultPii: false.
      if (event.request) {
        event.request = { ...event.request, headers: undefined, cookies: undefined };
      }
      // 3. IP — 0.0.0.0 tells Sentry's server side to discard it
      // (per Sentry's PII-discard rules in the project's data scrubbing
      // configuration).
      event.user = { ...event.user, ip_address: '0.0.0.0' };
      return event;
    },

    // Typed input dropped; query + hash stripped from every URL a crumb carries
    // (navigation and http/fetch/xhr alike); emails masked in console crumbs.
    beforeBreadcrumb: scrubBreadcrumb,
  };

  // Init must never throw: this runs at module-eval of hooks.client.ts, so a throw
  // aborts that module and with it the app's client boot. Prod #553 (release a7addcc4,
  // frames mapped from a hidden-sourcemap rebuild): browserTracingIntegration's setup
  // calls `addEventListener('click', …)`, a page-injected wrapper (`addEL_hook`, a
  // translator/extension) replaced it and threw `null.tagName`. Integrations set up
  // after the throw are lost; the app keeps working, and the failure is reported once
  // as a warning through the client that was already registered.
  try {
    if (isNative) {
      // Capacitor shells: @sentry/capacitor initialises the NATIVE crash handlers
      // (sentry-cocoa / sentry-android) — Swift/Kotlin/plugin/startup/webview-
      // process crashes — AND the JS layer via the @sentry/svelte sibling init,
      // so native + JS land in the same GlitchTip project (correlation) with the
      // `platform` tag. Native stack frames are unsymbolicated in GlitchTip 6.2.2
      // (#428); App Store Connect / Play Console hold the symbolicated detail.
      SentryCapacitor.init(options, sentrySvelteInit);
    } else {
      Sentry.init(options); // web — @sentry/sveltekit
    }
  } catch (err) {
    try {
      Sentry.captureException?.(err, {
        level: 'warning',
        tags: { sentry_init_failed: 'true' },
      });
    } catch {
      // No usable client — nothing more to do; the app must still boot.
    }
  }
}
