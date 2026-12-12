import { defineConfig } from 'vitepress';
import { generateSidebar } from 'vitepress-sidebar';

const sidebarOptions = {
  documentRootPath: 'docs',
  collapsed: false,
  collapseDepth: 2,
  capitalizeFirst: true,
  useTitleFromFileHeading: true,
  useTitleFromFrontmatter: true,
  excludeFolders: [
    '.vitepress',
    'prototypes',
    'wip',
    'sources',
    'factcheck',
    'deep-text',
    'museum-research',
  ],
  hyphenToSpace: true,
  underscoreToSpace: true,
};

export default defineConfig({
  title: 'Orrery',
  description:
    'Architecture, design, and concept documentation for the Orrery solar-system explorer and Mars mission simulator.',
  base: process.env.DOCS_BASE ?? '/',
  cleanUrls: true,
  lang: 'en-US',

  // The wip folder is internal scratch — WIP notes, plans, fact-check logs
  // (AGENTS.md §"WIP notes"). They're tracked/findable in
  // the repo but must NOT be compiled into the published docs site: their
  // freeform prose (science notation like `<0.7%`, comparison operators)
  // trips VitePress's Vue markdown compiler ("Invalid end tag") and breaks
  // the whole Deploy-docs build. Exclude the folder from the build here and
  // from the generated sidebar above. The research source records (sourced
  // numbers, fact-check logs, deep-text drafts, museum research) are the same
  // kind of prose, kept in the repo for good.
  srcExclude: [
    'wip/**',
    'research/sources/**',
    'research/factcheck/**',
    'research/deep-text/**',
    'research/museum-research/**',
  ],

  // ADR/guide docs occasionally link to source files via relative paths
  // like `../../src/lib/foo.ts` — those resolve correctly on GitHub but
  // are not part of the vitepress route table. Allow them; the build
  // would otherwise fail on every doc that points readers at the code.
  ignoreDeadLinks: [
    /(?:^|\/)\.\.\/\.\.\/(?:src|static|scripts|tests)\//,
    // Repo-root files (AGENTS.md, CLAUDE.md, README, CHANGELOG) referenced
    // from docs via `../../../NAME` — valid on GitHub, not vitepress routes.
    /(?:^|\/)(?:\.\.\/)+(?:AGENTS|CLAUDE|README|CHANGELOG)\b/,
    // The build-excluded research records and the diagram sources — findable
    // in the repo, not published routes.
    /(?:^|\/)research\/(?:sources|factcheck|deep-text|museum-research)\//,
    /(?:^|\/)diagram-sources\//,
    // The essay-voice guide quotes live-APP deep-links as illustrative
    // examples (`[dead reckoning](/science/…)`, `/missions`). These target
    // the running Orrery app (www.orrerylearn.com/…), not the docs site,
    // so vitepress rightly can't resolve them as its own routes.
    /^\/(?:missions|fleet|programs|plan|fly|earth|moon|mars|iss|tiangong|explore|science|essays)(?:\/|$)/,
  ],

  // Force dark mode — the app is dark-only, and the docs site should
  // feel like the same product. Removing the light option avoids a
  // jarring flash on first paint when the OS preference defaults to
  // light.
  appearance: 'force-dark',

  // Preconnect to Google Fonts so the Bebas Neue / Space Mono / Inter
  // families load before first paint. The docs site is a separate
  // surface from the app bundle (which self-hosts via static/fonts/ per
  // ADR-016); using a CDN here avoids duplicating the font pipeline.
  head: [
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    [
      'meta',
      {
        name: 'description',
        content:
          'Orrery — architecture, design, and decision documentation. SvelteKit + Three.js solar-system explorer + mission simulator + science encyclopedia.',
      },
    ],
    ['meta', { name: 'theme-color', content: '#04040c' }],
  ],

  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      {
        text: 'Guides',
        items: [
          { text: 'User guide', link: '/guides/user-guide' },
          { text: 'Consuming the analytics', link: '/guides/analytics-consuming-events' },
          { text: 'Translator (i18n) guide', link: '/guides/i18n-style-guide' },
        ],
      },
      {
        text: 'Decisions',
        items: [
          { text: 'Architecture (TA.md)', link: '/adr/TA' },
          { text: 'UX architecture (UXS-000)', link: '/uxs/UXS-000-orrery-ux-architecture' },
          { text: 'UX decisions (UXD)', link: '/uxs/decisions/README' },
          { text: 'ADR index', link: '/adr/index' },
          { text: 'RFC index', link: '/rfc/index' },
          { text: 'PRD index', link: '/prd/index' },
        ],
      },
      { text: '↗ Live App', link: 'https://www.orrerylearn.com/' },
    ],

    sidebar: generateSidebar(sidebarOptions),

    socialLinks: [{ icon: 'github', link: 'https://github.com/chipi/orrery' }],

    footer: {
      message:
        'Orrery — architecture documentation · <a href="https://github.com/chipi/orrery/blob/main/LICENSE">MIT</a> · No tracking',
      copyright: '© Marko Dragoljević and contributors',
    },

    outline: {
      level: [2, 3],
    },

    search: {
      provider: 'local',
    },
  },
});
