<!-- One 48x48 glyph per /science topic (the 16 tabs), each a small mission-design figure: thin strokes, orbit
     ellipses, axes with a few ticks, vectors with arrowheads, small accent dots, at most one soft glow.
     Orbits, Transfers and Porkchop set the language; every other topic is the core diagram of its idea.
     SVG children only: the caller owns the <svg viewBox="0 0 48 48"> and the root layout mounts
     RouteGlyphDefs once for the gradients. Each reads at 20-24 px: one clear idea, few elements. -->
<svelte:options namespace="svg" />

<script lang="ts" module>
  export const SCIENCE_TOPIC_GLYPHS = new Set([
    'scales-time',
    'planets',
    'exoplanets',
    'orbits',
    'transfers',
    'porkchop',
    'propulsion',
    'mission-phases',
    'space-stations',
    'life-in-space',
    'observation',
    'cosmology',
    'history',
    'glossary',
    'reading-list',
    'watch-list',
    'science',
  ]);
</script>

<script lang="ts">
  import RouteGlyph from './RouteGlyph.svelte';

  let { glyph }: { glyph: string } = $props();
</script>

{#if glyph === 'scales-time'}
  <!-- Scales & Time: a log axis with decade ticks under nested orbit arcs that grow by powers of ten. -->
  <circle cx="6" cy="42" r="10" fill="url(#ic-sun-corona)" />
  <g fill="none" style:stroke="var(--color-accent)" stroke-width="1.1">
    <path d="M 11 42 A 5 5 0 0 0 6 37" />
    <path d="M 18 42 A 12 12 0 0 0 6 30" stroke-dasharray="2 2" />
    <path d="M 30 42 A 24 24 0 0 0 6 18" />
    <path d="M 44 42 A 38 38 0 0 0 6 4" stroke-dasharray="2 2" />
  </g>
  <line
    x1="3"
    y1="42"
    x2="46"
    y2="42"
    stroke="rgba(255,255,255,0.5)"
    stroke-width="1"
    stroke-linecap="round"
  />
  <g stroke="rgba(255,255,255,0.7)" stroke-width="1" stroke-linecap="round">
    <line x1="11" y1="40" x2="11" y2="45" />
    <line x1="18" y1="40" x2="18" y2="45" />
    <line x1="30" y1="40" x2="30" y2="45" />
    <line x1="44" y1="40" x2="44" y2="45" />
  </g>
  <circle cx="6" cy="42" r="2.4" fill="url(#ic-sun)" />
  <circle cx="6" cy="30" r="1.3" fill="#ffc850" />
  <circle cx="6" cy="18" r="1.3" fill="#ffc850" />
  <circle cx="6" cy="4" r="1.3" fill="#ffc850" />
  <circle cx="11" cy="42" r="1.2" fill="#ffc850" />
{:else if glyph === 'planets'}
  <!-- Planets: a line-drawn sphere with its tilted axis and equator, a moon on a dashed orbit in that plane. -->
  <g transform="rotate(-23 24 24)">
    <ellipse
      cx="24"
      cy="24"
      rx="21"
      ry="7"
      fill="none"
      style:stroke="var(--color-accent)"
      stroke-width="1"
      stroke-dasharray="2 2"
    />
    <circle cx="24" cy="24" r="13" fill="url(#ic-glow-gold)" />
    <circle
      cx="24"
      cy="24"
      r="9.5"
      fill="#060814"
      stroke="rgba(255,216,160,0.9)"
      stroke-width="1.4"
    />
    <line
      x1="24"
      y1="9"
      x2="24"
      y2="39"
      stroke="rgba(255,255,255,0.6)"
      stroke-width="1"
      stroke-linecap="round"
    />
    <path
      d="M 14.5 24 A 9.5 3 0 0 1 33.5 24"
      fill="none"
      stroke="rgba(255,216,160,0.4)"
      stroke-width="1"
      stroke-dasharray="1.5 1.5"
    />
    <path d="M 14.5 24 A 9.5 3 0 0 0 33.5 24" fill="none" stroke="#ffc850" stroke-width="1.2" />
    <circle cx="40.1" cy="28.5" r="2.3" fill="url(#ic-moon)" />
  </g>
{:else if glyph === 'exoplanets'}
  <!-- Exoplanets: the transit method. A planet crosses its star; the light curve below dips, flat-bottomed. -->
  <circle cx="24" cy="13" r="12" fill="url(#ic-sun-corona)" />
  <circle cx="24" cy="13" r="7.5" fill="url(#ic-sun)" />
  <circle cx="26" cy="14" r="3" fill="#060814" stroke="rgba(255,255,255,0.8)" stroke-width="0.9" />
  <path
    d="M 5 28 V 45 H 45"
    fill="none"
    stroke="rgba(255,255,255,0.5)"
    stroke-width="1"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
  <path
    d="M 7 33 H 16 L 18.5 39 H 31.5 L 34 33 H 44"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="1.5"
    stroke-linejoin="round"
    stroke-linecap="round"
  />
  <line
    x1="26"
    y1="20"
    x2="26"
    y2="39"
    stroke="rgba(255,200,80,0.6)"
    stroke-width="0.8"
    stroke-dasharray="1.5 2"
  />
  <circle cx="26" cy="39" r="1.5" fill="#ffc850" />
{:else if glyph === 'orbits'}
  <!-- Orbits: Kepler's ellipse, the Sun at one focus and a swept wedge to a planet. -->
  <ellipse
    cx="24"
    cy="24"
    rx="20"
    ry="11.5"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="1.3"
    transform="rotate(-20 24 24)"
  />
  <path
    d="M 9 29 L 31.5 11.5 Q 38.5 10 42 16.5 Z"
    style:fill="color-mix(in srgb, var(--color-accent) 30%, transparent)"
    style:stroke="var(--color-accent)"
    stroke-width="0.6"
  />
  <circle cx="9" cy="29" r="9" fill="url(#ic-sun-corona)" />
  <circle cx="9" cy="29" r="4.2" fill="url(#ic-sun)" />
  <circle cx="42" cy="16.5" r="5.5" fill="url(#ic-glow-blue)" />
  <circle cx="42" cy="16.5" r="3" fill="url(#ic-earth)" />
  <circle cx="21" cy="40" r="1.3" fill="#ffc850" />
{:else if glyph === 'transfers'}
  <!-- Transfers: a Hohmann arc between an inner and an outer orbit, Earth at one end, Mars the other. -->
  <circle
    cx="24"
    cy="24"
    r="8"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="0.9"
    stroke-dasharray="2 2"
  />
  <circle
    cx="24"
    cy="24"
    r="19"
    fill="none"
    stroke="rgba(193,68,14,0.7)"
    stroke-width="0.9"
    stroke-dasharray="2 2"
  />
  <path
    d="M 32 24 A 13 12 0 0 0 6 24"
    fill="none"
    stroke="url(#ic-traj)"
    stroke-width="2"
    stroke-linecap="round"
  />
  <polygon points="16,11.6 21,9.6 20,14.2" fill="#ffc850" transform="rotate(10 19 12)" />
  <circle cx="24" cy="24" r="6" fill="url(#ic-sun-corona)" />
  <circle cx="24" cy="24" r="2.8" fill="url(#ic-sun)" />
  <circle cx="32" cy="24" r="5" fill="url(#ic-glow-blue)" />
  <circle cx="32" cy="24" r="2.6" fill="url(#ic-earth)" />
  <circle cx="5" cy="24" r="5.5" fill="url(#ic-glow-red)" />
  <circle cx="5" cy="24" r="2.6" fill="url(#ic-mars)" />
{:else if glyph === 'porkchop'}
  <!-- Porkchop: launch-window contours, nested lobes from accent to gold on two axes. -->
  <path
    d="M 8 6 V 41 H 43"
    fill="none"
    stroke="rgba(255,255,255,0.5)"
    stroke-width="1"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
  <path
    d="M 11 36 C 8 24 16 12 28 10 C 39 9 43 17 36 25 C 30 33 20 40 11 36 Z"
    style:fill="color-mix(in srgb, var(--color-accent) 22%, transparent)"
    style:stroke="var(--color-accent)"
    stroke-width="1"
  />
  <path
    d="M 16 33 C 14 25 19 17 27 15 C 33 14 36 18 32 24 C 28 30 21 35 16 33 Z"
    fill="rgba(193,74,216,0.3)"
    stroke="#c14ad8"
    stroke-width="1"
  />
  <path
    d="M 21 29 C 21 24.5 24 21 27.5 20 C 30 20 30 23 28 25.5 C 26 28.5 23 30.5 21 29 Z"
    fill="rgba(255,200,80,0.55)"
    stroke="#ffc850"
    stroke-width="0.8"
  />
  <circle cx="25" cy="24.5" r="5" fill="url(#ic-glow-gold)" />
  <circle cx="25" cy="24.5" r="1.5" fill="#fff7e0" />
{:else if glyph === 'propulsion'}
  <!-- Propulsion: a de Laval nozzle in section, thrust F one way, exhaust velocity v_e the other, throat marked. -->
  <g
    fill="none"
    stroke="rgba(255,255,255,0.75)"
    stroke-width="1.2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M 14 12 H 17 C 21 12 22 20 25 20 C 31 20 37 18 44 11" />
    <path d="M 14 36 H 17 C 21 36 22 28 25 28 C 31 28 37 30 44 37" />
    <path d="M 14 12 V 36" />
  </g>
  <line
    x1="16"
    y1="24"
    x2="30"
    y2="24"
    stroke="rgba(255,255,255,0.25)"
    stroke-width="0.8"
    stroke-dasharray="2 2"
  />
  <circle cx="19" cy="24" r="5" fill="url(#ic-sun-corona)" />
  <g stroke="#ffc850" stroke-width="0.9" stroke-linecap="round">
    <line x1="25" y1="21.5" x2="25" y2="26.5" />
    <line x1="23.8" y1="21.5" x2="26.2" y2="21.5" />
    <line x1="23.8" y1="26.5" x2="26.2" y2="26.5" />
  </g>
  <line
    x1="31"
    y1="24"
    x2="42"
    y2="24"
    stroke="#ffc850"
    stroke-width="1.5"
    stroke-linecap="round"
  />
  <polygon points="46,24 41,21.2 41,26.8" fill="#ffc850" />
  <line
    x1="11"
    y1="24"
    x2="5"
    y2="24"
    style:stroke="var(--color-accent)"
    stroke-width="1.5"
    stroke-linecap="round"
  />
  <polygon points="2,24 6.5,21.2 6.5,26.8" style:fill="var(--color-accent)" />
{:else if glyph === 'mission-phases'}
  <!-- Mission Phases: a mission profile. Earth's limb, ascent, a parking-orbit arc, then the transfer, with event ticks. -->
  <path
    d="M 2 44 A 70 70 0 0 1 46 44 V 47 H 2 Z"
    style:fill="color-mix(in srgb, var(--color-accent) 16%, transparent)"
  />
  <path
    d="M 2 44 A 70 70 0 0 1 46 44"
    fill="none"
    stroke="rgba(255,255,255,0.55)"
    stroke-width="1"
  />
  <path
    d="M 8 41 C 8 33 11 28 16 25"
    fill="none"
    stroke="#ffc850"
    stroke-width="1.6"
    stroke-linecap="round"
  />
  <path
    d="M 16 25 C 21 20 28 20 33 25"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="1.4"
    stroke-linecap="round"
  />
  <path
    d="M 33 25 C 38 20 41 14 41 7"
    fill="none"
    stroke="url(#ic-traj)"
    stroke-width="1.6"
    stroke-dasharray="3 2"
    stroke-linecap="round"
  />
  <polygon points="41,4 38.5,9 43.5,9" fill="#c14ad8" />
  <circle cx="8" cy="41" r="4" fill="url(#ic-glow-accent)" />
  <g fill="#060814" stroke-width="1.1">
    <circle cx="8" cy="41" r="1.9" style:stroke="var(--color-accent)" />
    <circle cx="16" cy="25" r="1.9" stroke="#ffc850" />
    <circle cx="33" cy="25" r="1.9" stroke="#c14ad8" />
  </g>
{:else if glyph === 'space-stations'}
  <!-- Space Stations: a station as a line truss with panels, on a low orbit around the Earth's globe. -->
  <g transform="rotate(-22 22 29)">
    <ellipse
      cx="22"
      cy="29"
      rx="21"
      ry="8"
      fill="none"
      style:stroke="var(--color-accent)"
      stroke-width="1"
      stroke-dasharray="2 2"
    />
  </g>
  <circle cx="22" cy="29" r="9" fill="url(#ic-glow-blue)" />
  <circle
    cx="22"
    cy="29"
    r="7.5"
    fill="#060814"
    stroke="rgba(255,255,255,0.7)"
    stroke-width="1.2"
  />
  <path
    d="M 14.5 29 A 7.5 2.4 0 0 0 29.5 29"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="0.9"
  />
  <g
    fill="none"
    stroke="rgba(255,255,255,0.85)"
    stroke-width="1.1"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="31" y1="14" x2="45" y2="14" />
    <line x1="38" y1="9" x2="38" y2="19" />
    <rect x="29" y="11" width="4" height="6" stroke-width="0.9" />
    <rect x="43" y="11" width="4" height="6" stroke-width="0.9" />
  </g>
  <circle cx="38" cy="14" r="1.4" fill="#ffc850" />
{:else if glyph === 'life-in-space'}
  <!-- Life in Space: microgravity is free fall. A craft on its orbit, gravity g toward Earth, velocity v tangent. -->
  <circle
    cx="18"
    cy="30"
    r="16"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="1"
    stroke-dasharray="2 2"
  />
  <circle cx="18" cy="30" r="10" fill="url(#ic-glow-blue)" />
  <circle cx="18" cy="30" r="6.5" fill="url(#ic-earth)" />
  <line
    x1="34"
    y1="30"
    x2="27"
    y2="30"
    stroke="rgba(255,255,255,0.85)"
    stroke-width="1.5"
    stroke-linecap="round"
  />
  <polygon points="25,30 29.5,27.2 29.5,32.8" fill="rgba(255,255,255,0.85)" />
  <line
    x1="34"
    y1="30"
    x2="34"
    y2="12"
    stroke="#ffc850"
    stroke-width="1.5"
    stroke-linecap="round"
  />
  <polygon points="34,9 31.2,14 36.8,14" fill="#ffc850" />
  <circle cx="34" cy="30" r="2.3" fill="#060814" stroke="#ffc850" stroke-width="1.2" />
{:else if glyph === 'observation'}
  <!-- Observation: a telescope's ray diagram. Parallel rays meet a parabolic mirror and converge on its focus. -->
  <circle cx="25" cy="24" r="8" fill="url(#ic-glow-gold)" opacity="0.8" />
  <line
    x1="3"
    y1="24"
    x2="45"
    y2="24"
    stroke="rgba(255,255,255,0.22)"
    stroke-width="0.8"
    stroke-dasharray="2 2"
  />
  <g stroke="rgba(255,255,255,0.55)" stroke-width="1" stroke-linecap="round">
    <line x1="3" y1="12" x2="32.6" y2="12" />
    <line x1="3" y1="18" x2="35.2" y2="18" />
    <line x1="3" y1="30" x2="35.2" y2="30" />
    <line x1="3" y1="36" x2="32.6" y2="36" />
  </g>
  <g stroke="#ffc850" stroke-width="1.1" stroke-linecap="round">
    <line x1="32.6" y1="12" x2="25.3" y2="24" />
    <line x1="35.2" y1="18" x2="25.3" y2="24" />
    <line x1="35.2" y1="30" x2="25.3" y2="24" />
    <line x1="32.6" y1="36" x2="25.3" y2="24" />
  </g>
  <path
    d="M 30 8 Q 42 24 30 40"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="1.8"
    stroke-linecap="round"
  />
  <circle cx="25.3" cy="24" r="1.7" fill="#fff7e0" />
{:else if glyph === 'cosmology'}
  <!-- Cosmology: the expanding universe. A cone widening along a time axis from the Big Bang to now, worldlines fanning out. -->
  <circle cx="5" cy="24" r="7" fill="url(#ic-sun-corona)" />
  <g fill="none" stroke-linecap="round">
    <path
      d="M 5 24 C 18 23 28 17 40 9 M 5 24 C 18 25 28 31 40 39"
      style:stroke="var(--color-accent)"
      stroke-width="1.5"
    />
    <path
      d="M 5 24 C 18 23.5 30 21 41 18 M 5 24 C 18 24.5 30 27 41 30 M 5 24 H 41"
      stroke="rgba(255,255,255,0.35)"
      stroke-width="0.8"
      stroke-dasharray="2 2"
    />
  </g>
  <ellipse
    cx="40"
    cy="24"
    rx="3"
    ry="15"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="1.3"
  />
  <circle cx="5" cy="24" r="2.2" fill="url(#ic-sun)" />
  <g fill="#ffc850">
    <circle cx="41" cy="18" r="1.2" />
    <circle cx="41" cy="24" r="1.2" />
    <circle cx="41" cy="30" r="1.2" />
  </g>
  <line
    x1="4"
    y1="45"
    x2="42"
    y2="45"
    stroke="rgba(255,255,255,0.5)"
    stroke-width="1"
    stroke-linecap="round"
  />
  <polygon points="45,45 40,42.5 40,47.5" fill="rgba(255,255,255,0.6)" />
{:else if glyph === 'history'}
  <!-- History: a timeline axis with year ticks and launch arcs rising from it, each one reaching further than the last. -->
  <line
    x1="2"
    y1="40"
    x2="46"
    y2="40"
    stroke="rgba(255,255,255,0.5)"
    stroke-width="1"
    stroke-linecap="round"
  />
  <g stroke="rgba(255,255,255,0.7)" stroke-width="1" stroke-linecap="round">
    <line x1="5" y1="38" x2="5" y2="44" />
    <line x1="16" y1="38" x2="16" y2="44" />
    <line x1="29" y1="38" x2="29" y2="44" />
    <line x1="45" y1="38" x2="45" y2="44" />
  </g>
  <g fill="none" stroke-width="1.4" stroke-linecap="round">
    <path d="M 5 40 Q 9 30 13 40" stroke="rgba(255,255,255,0.8)" />
    <path d="M 16 40 Q 22 20 28 40" style:stroke="var(--color-accent)" />
    <path d="M 29 40 Q 37 -4 45 40" stroke="#ffc850" />
  </g>
  <circle cx="13" cy="40" r="1.3" fill="rgba(255,255,255,0.9)" />
  <circle cx="28" cy="40" r="1.3" style:fill="var(--color-accent)" />
  <circle cx="37" cy="18" r="4.5" fill="url(#ic-glow-gold)" />
  <circle cx="37" cy="18" r="1.8" fill="#ffc850" />
{:else if glyph === 'glossary'}
  <!-- Glossary: the orbital elements, the terms of the trade. An ellipse with its focus, periapsis, semi-major axis a and true anomaly arc. -->
  <ellipse
    cx="24"
    cy="25"
    rx="20"
    ry="12"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="1.3"
  />
  <circle cx="8" cy="25" r="7" fill="url(#ic-sun-corona)" />
  <circle cx="8" cy="25" r="2.6" fill="url(#ic-sun)" />
  <line x1="2" y1="25" x2="46" y2="25" stroke="rgba(255,255,255,0.3)" stroke-width="0.8" />
  <g stroke="#ffc850" stroke-width="1.1" stroke-linecap="round">
    <line x1="24" y1="34.5" x2="44" y2="34.5" />
    <line x1="24" y1="32.5" x2="24" y2="36.5" />
    <line x1="44" y1="32.5" x2="44" y2="36.5" />
  </g>
  <line
    x1="8"
    y1="25"
    x2="36.9"
    y2="16.8"
    stroke="rgba(255,255,255,0.7)"
    stroke-width="1"
    stroke-dasharray="2 1.5"
  />
  <path d="M 15 25 A 7 7 0 0 0 14.7 23" fill="none" stroke="#ffc850" stroke-width="1.2" />
  <path
    d="M 15.5 25 A 7.5 7.5 0 0 0 15.1 22.6"
    fill="none"
    stroke="rgba(255,255,255,0.9)"
    stroke-width="1.2"
  />
  <circle cx="4" cy="25" r="1.4" fill="#ffc850" />
  <circle cx="36.9" cy="16.8" r="2.3" fill="url(#ic-glow-blue)" />
  <circle cx="36.9" cy="16.8" r="1.6" fill="url(#ic-earth)" />
{:else if glyph === 'reading-list'}
  <!-- Reading List: a journal page, thin outline, carrying a plotted figure with axes and two text lines. -->
  <path
    d="M 10 4 H 31 L 38 11 V 44 H 10 Z"
    fill="none"
    stroke="rgba(255,255,255,0.7)"
    stroke-width="1.2"
    stroke-linejoin="round"
  />
  <path d="M 31 4 V 11 H 38" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.9" />
  <path
    d="M 15 14 V 27 H 33"
    fill="none"
    stroke="rgba(255,255,255,0.5)"
    stroke-width="1"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
  <path
    d="M 15 25 C 20 25 21 16 25 16 C 29 16 29 23 33 23"
    fill="none"
    style:stroke="var(--color-accent)"
    stroke-width="1.4"
    stroke-linecap="round"
  />
  <circle cx="25" cy="16" r="1.6" fill="#ffc850" />
  <g stroke="rgba(255,255,255,0.5)" stroke-width="1.2" stroke-linecap="round">
    <line x1="15" y1="33" x2="33" y2="33" />
    <line x1="15" y1="38" x2="27" y2="38" />
  </g>
{:else if glyph === 'watch-list'}
  <!-- Watch List: a frame sequence of one orbit animation. Three film frames, the body further along its orbit in each. -->
  <g stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-dasharray="2 2.6">
    <line x1="3" y1="11" x2="45" y2="11" />
    <line x1="3" y1="37" x2="45" y2="37" />
  </g>
  <g fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="1.1">
    <rect x="3" y="15" width="12" height="18" rx="1" />
    <rect x="18" y="15" width="12" height="18" rx="1" />
    <rect x="33" y="15" width="12" height="18" rx="1" />
  </g>
  <g fill="none" style:stroke="var(--color-accent)" stroke-width="0.9" stroke-dasharray="1.5 1.5">
    <circle cx="9" cy="24" r="4" />
    <circle cx="24" cy="24" r="4" />
    <circle cx="39" cy="24" r="4" />
  </g>
  <g fill="#ffc850">
    <circle cx="9" cy="24" r="1.2" />
    <circle cx="24" cy="24" r="1.2" />
    <circle cx="39" cy="24" r="1.2" />
  </g>
  <circle cx="5.2" cy="26.4" r="1.7" fill="url(#ic-earth)" />
  <circle cx="24" cy="20" r="1.7" fill="url(#ic-earth)" />
  <circle cx="42.4" cy="26.2" r="1.7" fill="url(#ic-earth)" />
{:else if glyph === 'science'}
  <RouteGlyph glyph="science" />
{/if}
