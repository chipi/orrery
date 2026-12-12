<script lang="ts">
  import { metaDescription } from '$lib/seo';
  import * as m from '$lib/paraglide/messages';
  import SectionHub from '$lib/components/SectionHub.svelte';

  // Stations hub — the stations people have lived on, its own nav group since 2026-12-07 (the
  // operator: six rows under CATALOG with five stations made it a list, not a catalogue). The TV
  // (10-foot / D-pad) landing for the STATIONS group and the group link on desktop, as /worlds
  // is for WORLDS. Newest first, then LIVE; names are the nav labels, titles and descriptions the
  // landing_card_* texts.
  const cards = $derived([
    {
      route: '/iss',
      name: m.nav_iss(),
      title: m.landing_card_iss_title(),
      desc: m.landing_card_iss_desc(),
    },
    {
      route: '/tiangong',
      name: m.nav_tiangong(),
      title: m.landing_card_tiangong_title(),
      desc: m.landing_card_tiangong_desc(),
    },
    {
      route: '/mir',
      name: m.nav_mir(),
      title: m.landing_card_mir_title(),
      desc: m.landing_card_mir_desc(),
    },
    {
      route: '/salyut-7',
      name: m.nav_salyut7(),
      title: m.landing_card_salyut7_title(),
      desc: m.landing_card_salyut7_desc(),
    },
    {
      route: '/skylab',
      name: m.nav_skylab(),
      title: m.landing_card_skylab_title(),
      desc: m.landing_card_skylab_desc(),
    },
    {
      route: '/live',
      name: m.nav_live(),
      title: m.landing_card_live_title(),
      desc: m.landing_card_live_desc(),
    },
  ]);
</script>

<svelte:head>
  <title>{m.stations_page_title()}</title>
  <meta name="description" content={metaDescription(m.stations_hub_intro())} />
</svelte:head>

<SectionHub
  heading={m.nav_group_stations()}
  intro={m.stations_hub_intro()}
  {cards}
  gridTestId="stations-hub-cards"
  gridAudioStage="stations-hub-grid"
/>
