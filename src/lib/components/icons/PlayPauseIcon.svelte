<!-- Play / pause. Solid glyphs: at chip size a 1.5 px outline thins out, and the ⏸ character it
     replaces is drawn as a colour emoji on iOS (operator 2026-12-12). `playing` shows pause. -->
<script lang="ts">
  interface Props {
    playing?: boolean;
    size?: number;
    class?: string;
  }
  let { playing = false, size = 16, class: cls = '' }: Props = $props();
</script>

<svg viewBox="0 0 16 16" width={size} height={size} class={cls} aria-hidden="true">
  {#if playing}
    <rect x="4" y="3" width="2.4" height="10" rx="1.2" fill="currentColor" />
    <rect x="9.6" y="3" width="2.4" height="10" rx="1.2" fill="currentColor" />
  {:else}
    <path
      d="M4.6 2.9c0-.6.7-1 1.2-.7l7.6 5.1c.5.3.5 1 0 1.4l-7.6 5.1c-.5.3-1.2 0-1.2-.7z"
      fill="currentColor"
    />
  {/if}
</svg>
