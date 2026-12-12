<!--
  Shader links per canvas, for the FLY debug tab (RFC-042 step 0). Reads the meter that
  `installShaderLinkMeter` set up on a `?debug=1` page; polls it twice a second while mounted.
-->
<script lang="ts">
  import type { ShaderLinkMeter } from '$lib/three/shader-link-meter';

  let { meter }: { meter: ShaderLinkMeter } = $props();

  let version = $state(0);
  $effect(() => {
    const id = setInterval(() => (version = meter.version), 500);
    return () => clearInterval(id);
  });
  const rows = $derived.by(() => {
    void version;
    return meter.byCanvas();
  });
  const slowest = $derived.by(() => {
    void version;
    return [...meter.records].sort((a, b) => b.ms - a.ms).slice(0, 8);
  });
  const ms = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)} ms`;
</script>

<div class="links" data-testid="shader-link-debug">
  <div class="head">
    <span>SHADER LINKS</span>
    <button type="button" onclick={() => meter.reset()}>reset</button>
  </div>
  {#if rows.length === 0}
    <div class="row">none since the page opened</div>
  {:else}
    <table>
      <thead>
        <tr><th>canvas</th><th>links</th><th>blocked</th><th>longest</th><th>parallel</th></tr>
      </thead>
      <tbody>
        {#each rows as r (r.canvas)}
          <tr>
            <td>{r.canvas}</td><td>{r.links}</td><td>{ms(r.blockedMs)}</td><td>{ms(r.maxMs)}</td>
            <td>{r.parallel ? 'yes' : 'no'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    <div class="sub">longest links</div>
    <table>
      <tbody>
        {#each slowest as l, i (i)}
          <tr>
            <td>{(l.t / 1000).toFixed(1)} s</td><td>{ms(l.ms)}</td><td
              >{l.type}{l.name ? ` · ${l.name}` : ''}</td
            >
            <td>{l.canvas}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</div>

<style>
  .links {
    font: 11px/1.4 var(--font-mono, ui-monospace, monospace);
    margin-bottom: 10px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    letter-spacing: 0.08em;
    margin-bottom: 4px;
  }
  .sub {
    margin-top: 6px;
    opacity: 0.7;
  }
  table {
    border-collapse: collapse;
    width: 100%;
  }
  td,
  th {
    text-align: left;
    padding: 1px 6px 1px 0;
    white-space: nowrap;
  }
  th {
    font-weight: 400;
    opacity: 0.7;
  }
  button {
    font: inherit;
    min-height: 28px;
    padding: 0 8px;
  }
</style>
