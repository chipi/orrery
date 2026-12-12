<!-- 8-spoke graphics-settings gear. Inline SVG, sized to the 16×16 nav box, centred on (8, 8): the
     earlier path's teeth ran 2..16, so the gear sat a unit right and its stroke was cut at the edge. -->
<script lang="ts">
  interface Props {
    size?: number;
    class?: string;
  }
  let { size = 16, class: cls = '' }: Props = $props();
</script>

<svg viewBox="0 0 16 16" width={size} height={size} class={cls} aria-hidden="true">
  <path
    d="M6.62 3.19L6.97 1.48L9.03 1.48L9.38 3.19L10.42 3.63L11.88 2.66L13.34 4.12L12.37 5.58L12.81 6.62L14.52 6.97L14.52 9.03L12.81 9.38L12.37 10.42L13.34 11.88L11.88 13.34L10.42 12.37L9.38 12.81L9.03 14.52L6.97 14.52L6.62 12.81L5.58 12.37L4.12 13.34L2.66 11.88L3.63 10.42L3.19 9.38L1.48 9.03L1.48 6.97L3.19 6.62L3.63 5.58L2.66 4.12L4.12 2.66L5.58 3.63ZM10.4 8a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0Z"
    fill="none"
    stroke="currentColor"
    stroke-width="1.2"
    stroke-linejoin="round"
  />
</svg>
