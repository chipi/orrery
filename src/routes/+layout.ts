import { browser, version } from '$app/environment';
import { base } from '$app/paths';
import { configureMessages, loadMessagesFor, RouteMapGoneError } from '$lib/i18n-split/registry';
import { reloadForSkew } from '$lib/observability/preload-guard';

export const prerender = true;

// ADR-098: the route's UI messages, in the reader's locale, are in before it renders. Reading
// `route` makes this load run again on every navigation to another route.
export async function load({ route, url, untrack }) {
  if (!browser) return;
  configureMessages(base, version);
  try {
    await loadMessagesFor(route.id);
  } catch (e) {
    // A deploy removed this page's build (ORRERY-PROD-97): load the target fresh, once; the
    // pending promise keeps the old page up until the browser leaves it.
    if (e instanceof RouteMapGoneError && reloadForSkew(untrack(() => url.href)))
      return new Promise(() => {});
    throw e;
  }
}
