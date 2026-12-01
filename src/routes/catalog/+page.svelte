<script lang="ts">
  import { metaDescription } from '$lib/seo';
  import * as m from '$lib/paraglide/messages';
  import SectionHub from '$lib/components/SectionHub.svelte';

  // Catalog hub — Programs first (national arcs), then Missions, then Fleet.
  // Mirrors the nav Catalog group order.
  const cards = $derived([
    {
      route: '/programs',
      name: m.nav_programs(),
      title: m.landing_card_programs_title(),
      desc: m.landing_card_programs_desc(),
    },
    {
      route: '/missions',
      name: m.nav_missions(),
      title: m.landing_card_missions_title(),
      desc: m.landing_card_missions_desc(),
    },
    {
      route: '/fleet',
      name: m.nav_fleet(),
      title: m.landing_card_fleet_title(),
      desc: m.landing_card_fleet_desc(),
    },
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
      route: '/skylab',
      name: m.nav_skylab(),
      title: m.landing_card_skylab_title(),
      desc: m.landing_card_skylab_desc(),
    },
    {
      route: '/salyut-7',
      name: m.nav_salyut7(),
      title: m.landing_card_salyut7_title(),
      desc: m.landing_card_salyut7_desc(),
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
  <title>{m.catalog_page_title()}</title>
  <meta name="description" content={metaDescription(m.catalog_hub_intro())} />
</svelte:head>

<SectionHub
  heading={m.nav_catalog()}
  intro={m.catalog_hub_intro()}
  {cards}
  gridTestId="catalog-hub-cards"
  gridAudioStage="catalog-hub-grid"
/>
