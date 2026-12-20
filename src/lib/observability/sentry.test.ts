// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';

// Dev rung of the ladder — pin `dev: true`. The sibling sentry.prod.test.ts covers the
// non-dev (fork-silent + prod-default) side. Sentry's init is mocked so we assert on the
// exact config the app hands it, without attaching real global handlers or transport.
const { initMock, captureMock } = vi.hoisted(() => ({ initMock: vi.fn(), captureMock: vi.fn() }));
vi.mock('@sentry/sveltekit', () => ({ init: initMock, captureException: captureMock }));
vi.mock('$env/dynamic/public', () => ({ env: {} }));
vi.mock('$app/environment', () => ({ dev: true }));
import { env as publicEnv } from '$env/dynamic/public';
import { initSentry } from './sentry';

const DEV_DSN = 'https://183d550946d24740a87983a1b75d86ee@glitchtip.tail6d0ed4.ts.net/30';

beforeEach(() => {
  initMock.mockReset();
  captureMock.mockReset();
  for (const k of Object.keys(publicEnv)) delete (publicEnv as Record<string, unknown>)[k];
});

describe('sentry dev rung (vite dev, no deploy env)', () => {
  // #553: a page-injected addEventListener wrapper threw inside Sentry.init (from
  // browserTracingIntegration's setup). initSentry runs at hooks.client module-eval,
  // so the throw must not escape — it would abort the app's client boot.
  it('a throw inside Sentry.init does not escape, and is reported once as a warning', () => {
    const hostile = new TypeError("Cannot read properties of null (reading 'tagName')");
    initMock.mockImplementation(() => {
      throw hostile;
    });
    expect(() => initSentry()).not.toThrow();
    expect(captureMock).toHaveBeenCalledTimes(1);
    expect(captureMock).toHaveBeenCalledWith(hostile, {
      level: 'warning',
      tags: { sentry_init_failed: 'true' },
    });
  });

  it('a failing report after a failed init still does not escape', () => {
    initMock.mockImplementation(() => {
      throw new Error('init');
    });
    captureMock.mockImplementation(() => {
      throw new Error('no client');
    });
    expect(() => initSentry()).not.toThrow();
  });

  it('inits with the dev DSN, environment=dev, and a worktree tag', () => {
    initSentry();

    expect(initMock).toHaveBeenCalledTimes(1);
    const cfg = initMock.mock.calls[0][0];
    expect(cfg.dsn).toBe(DEV_DSN);
    expect(cfg.environment).toBe('dev');
    expect(cfg.initialScope.tags.component).toBe('orrery');
    // Worktree tag present in dev (value is the injected git branch — just assert shape).
    expect(typeof cfg.initialScope.tags.worktree).toBe('string');
    expect(cfg.tracesSampleRate).toBe(0);
    expect(cfg.sendDefaultPii).toBe(false);
  });

  it('a deploy-injected DSN overrides the dev default', () => {
    publicEnv.PUBLIC_SENTRY_DSN = 'https://pub@glitch.example/6';
    publicEnv.PUBLIC_SENTRY_ENVIRONMENT = 'canary';

    initSentry();

    const cfg = initMock.mock.calls[0][0];
    expect(cfg.dsn).toBe('https://pub@glitch.example/6');
    expect(cfg.environment).toBe('canary');
  });

  it('beforeSend strips query+hash, nulls headers/cookies, discards the ip', () => {
    initSentry();
    const { beforeSend } = initMock.mock.calls[0][0];

    const scrubbed = beforeSend({
      request: {
        url: 'https://orrery.test/fly?mission=curiosity#phase-3',
        headers: { Referer: 'https://orrery.test/missions' },
        cookies: 'session=abc',
      },
      user: { id: 'visitor-1' },
    });

    expect(scrubbed.request.url).toBe('https://orrery.test/fly');
    expect(scrubbed.request.headers).toBeUndefined();
    expect(scrubbed.request.cookies).toBeUndefined();
    expect(scrubbed.user.ip_address).toBe('0.0.0.0');
  });

  it('beforeBreadcrumb drops ui.input crumbs and strips navigation query', () => {
    initSentry();
    const { beforeBreadcrumb } = initMock.mock.calls[0][0];

    expect(beforeBreadcrumb({ category: 'ui.input', message: 'typed secret' })).toBeNull();

    const nav = beforeBreadcrumb({
      category: 'navigation',
      data: { to: 'https://orrery.test/missions?q=apollo' },
    });
    expect(nav.data.to).toBe('https://orrery.test/missions');

    // http crumbs used to keep their query strings (Phase 6 o11y gap).
    const fetchCrumb = beforeBreadcrumb({
      category: 'fetch',
      data: { url: 'https://lab-api.test/auth/google/callback?code=abc&state=xyz', method: 'GET' },
    });
    expect(fetchCrumb.data.url).toBe('https://lab-api.test/auth/google/callback');
  });

  describe('beforeSend noise filter', () => {
    const run = (exception: unknown) => {
      initSentry();
      const { beforeSend } = initMock.mock.calls[0][0];
      return beforeSend({ exception: { values: [exception] } });
    };
    const frame = (fn: string, filename?: string) => ({ function: fn, filename });

    // #553 (addEL_hook, an extension's addEventListener wrapper): no filter ships without
    // the raw GlitchTip event confirming the throw-site frame — the issue text is
    // ambiguous (it may be thrown inside app.<hash>.js). Pin that it still reports
    // under either reading, so a future rule has to come with that evidence.
    it('still reports the #553 addEL_hook TypeError (no injected-script filter)', () => {
      const value = "Cannot read properties of null (reading 'tagName')";
      const app = '/orrery/_app/immutable/entry/app.BDE7eXFQ.js';
      expect(
        run({
          type: 'TypeError',
          value,
          stacktrace: { frames: [frame('init', app), frame('addEL_hook', '<anonymous>')] },
        }),
      ).not.toBeNull();
      initMock.mockClear();
      expect(
        run({
          type: 'TypeError',
          value,
          stacktrace: { frames: [frame('addEL_hook', '<anonymous>'), frame('h', app)] },
        }),
      ).not.toBeNull();
    });

    it('drops errors from a page the preload guard is reloading, keeps them otherwise (#616)', async () => {
      // A failed route-chunk import whose preload error the guard prevents resolves to undefined;
      // SvelteKit then reads `node.universal` → TypeError while the page is being reloaded.
      const guard = await import('./preload-guard');
      const universal = {
        type: 'TypeError',
        value: "Cannot read properties of undefined (reading 'universal')",
      };
      expect(run(universal)).not.toBeNull();
      guard._resetPreloadGuardForTests();
      vi.stubGlobal('location', { ...window.location, reload: vi.fn() });
      guard.installPreloadReloadGuard();
      window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }));
      initMock.mockClear();
      expect(run(universal)).toBeNull();
      vi.unstubAllGlobals();
      guard._resetPreloadGuardForTests();
    });

    // Prod 0.9.9: ORRERY-PROD-4G (Googlebot smartphone) and 4H (bingbot) were "Unable to preload
    // CSS" for a file nginx served with 200 on all 35 requests: crawler renderers, not visitors.
    it('drops a crawler’s errors, keeps the same error from a visitor’s browser', () => {
      const cssFail = {
        type: 'Error',
        value: 'Unable to preload CSS for /_app/immutable/assets/1.x.css',
      };
      const googlebot =
        'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.8010.52 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
      vi.stubGlobal('navigator', { ...navigator, userAgent: googlebot, webdriver: false });
      expect(run(cssFail)).toBeNull();
      vi.unstubAllGlobals();
      initMock.mockClear();
      expect(run(cssFail)).not.toBeNull();
    });

    // Prod ORRERY-PROD-4K / 4P: an extension or reader script on the page failed on our JSON-LD.
    it('drops a third-party script failing on the JSON-LD @context, keeps other TypeErrors', () => {
      expect(
        run({
          type: 'TypeError',
          value: 'undefined is not an object (evaluating \'r["@context"].toLowerCase\')',
        }),
      ).toBeNull();
      initMock.mockClear();
      expect(
        run({
          type: 'TypeError',
          value: "undefined is not an object (evaluating 'r.toLowerCase')",
        }),
      ).not.toBeNull();
    });

    // Prod ORRERY-PROD-4V: the browser's ResizeObserver loop notice, both wordings.
    it('drops the ResizeObserver loop notice, keeps other ResizeObserver errors', () => {
      for (const value of [
        'ResizeObserver loop limit exceeded',
        'ResizeObserver loop completed with undelivered notifications.',
      ]) {
        initMock.mockClear();
        expect(run({ type: 'Error', value })).toBeNull();
      }
      initMock.mockClear();
      expect(
        run({
          type: 'TypeError',
          value: "Failed to construct 'ResizeObserver': 1 argument required",
        }),
      ).not.toBeNull();
    });

    // ORRERY-PROD-KV and ~880 more (2026-12): one crawler's aborted route-map fetches, each page
    // its own issue. They stay reported, as one issue per kind of failure.
    it('groups every i18n route-map failure into one issue per kind, keeps them reported', () => {
      const network = run({ type: 'Error', value: 'i18n route map: Failed to fetch' });
      expect(network?.fingerprint).toEqual(['i18n-route-map', 'network']);
      initMock.mockClear();
      expect(run({ type: 'Error', value: 'i18n route map: HTTP 403' })?.fingerprint).toEqual([
        'i18n-route-map',
        'HTTP 403',
      ]);
      initMock.mockClear();
      expect(run({ type: 'TypeError', value: 'Failed to fetch' })?.fingerprint).toBeUndefined();
      initMock.mockClear();
    });

    it('keeps CSS preload failures (not skew: guard reloads, stable hash) and still drops chunk skew', () => {
      expect(
        run({
          type: 'Error',
          value: 'Unable to preload CSS for /orrery/_app/immutable/assets/1.x.css',
        }),
      ).not.toBeNull();
      initMock.mockClear();
      expect(
        run({ type: 'TypeError', value: 'Failed to fetch dynamically imported module: x' }),
      ).toBeNull();
    });
  });
});
