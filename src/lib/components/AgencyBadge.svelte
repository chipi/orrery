<!--
  The agency badge: the agency's name (a joint entry as "NASA / Axiom Space") in our mono caps on
  its colour, the lead agency's for a joint one. The badge of every detail panel's top row
  (AgencyRow) and the site's stand-in for an agency's logo wherever one is named (operator
  2026-12-07: no organisation logos ship; they are trademarks). `sm` is for a tight row (a gallery
  tile, a list row, the launches strip).
-->
<script lang="ts">
  import { agencyColor, agencyFullName, splitAgencies } from '$lib/agencies';
  import { readableTextOn, DARK_TEXT } from '$lib/readable-text';

  let {
    agency,
    color = null,
    size = 'md',
  }: {
    agency: string;
    /** Background; the (lead) agency's colour by default. */
    color?: string | null;
    size?: 'sm' | 'md';
  } = $props();

  const bg = $derived(color ?? agencyColor(agency) ?? 'rgba(80, 112, 255, 0.16)');
  const fg = $derived(readableTextOn(bg));
  const full = $derived(splitAgencies(agency).map(agencyFullName).join(' / '));
</script>

<span
  class="agency-badge {size}"
  style:background-color={bg}
  style:color={fg}
  style:text-shadow={fg === DARK_TEXT ? 'none' : null}
  title={full && full !== agency ? full : undefined}>{agency}</span
>

<style>
  .agency-badge {
    display: inline-block;
    /* In a tight row it gives way first and ends in "…" (the full name is its title). */
    flex: 0 1 auto;
    min-inline-size: 0;
    max-inline-size: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--font-mono, 'Space Mono', monospace);
    font-weight: 700;
    border-radius: 3px;
    /* The status chip beside it on a panel has a 1 px border: the same border gives both the same
       outer size (operator 2026-11-12). */
    border: 1px solid transparent;
    color: #fff;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
  }
  .md {
    font-size: var(--size-label);
    letter-spacing: 2px;
    padding: 3px 8px;
  }
  /* 11 px: the type floor (type-floor.spec). */
  .sm {
    font-size: 11px;
    letter-spacing: 1px;
    line-height: 1.3;
    padding: 1px 5px;
  }
</style>
