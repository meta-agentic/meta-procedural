import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';
import { amazonAssociates } from './amazon.ts';

// The site is served from the root of its own domain. A fork served from
// https://<owner>.github.io/<repository>/ sets the repository variable
// SITE_BASE to /<repository>/, which the deploy workflow passes here.
const base = process.env.SITE_BASE || '/';

const kb = [
  ['Index', '/kb/'],
  ['00 · Substrate', '/kb/00-substrate'],
  ['01 · Signal', '/kb/01-signal'],
  ['02 · Shape', '/kb/02-shape'],
  ['03 · Material', '/kb/03-material'],
  ['04 · Terrain and water', '/kb/04-terrain-and-water'],
  ['05 · Sky', '/kb/05-sky'],
  ['06 · Life and placement', '/kb/06-life-and-placement'],
  ['07 · Structures', '/kb/07-structures'],
  ['08 · Planet', '/kb/08-planet'],
  ['09 · Cosmos', '/kb/09-cosmos'],
  ['Real-time substrate', '/kb/realtime-substrate'],
  ['Authoring and control', '/kb/authoring-and-control'],
  ['Books and surveys', '/kb/books-and-surveys'],
  ['Olsen 2004', '/kb/olsen-2004'],
].map(([text, link]) => ({ text, link }));

const adr = [
  ['Index', '/adr/'],
  ['0001 · Engine-neutral core', '/adr/0001-engine-neutral-core'],
  ['0002 · Determinism', '/adr/0002-determinism'],
  ['0003 · Function contract', '/adr/0003-function-contract'],
  ['0004 · WGSL modules', '/adr/0004-wgsl-modules'],
  ['0005 · Filtering', '/adr/0005-filtering'],
  ['0006 · Distance fields', '/adr/0006-distance-fields'],
  ['0007 · Split coordinates', '/adr/0007-split-coordinates'],
  ['0008 · Seed tree', '/adr/0008-seed-tree'],
  ['0009 · Frames, units, time', '/adr/0009-frames-units-time'],
].map(([text, link]) => ({ text, link }));

export default withMermaid(
  defineConfig({
    title: 'meta-procedural',
    description: 'An engine-neutral procedural graphics core: WGSL modules with a TypeScript reference implementation',
    base,
    cleanUrls: true,
    lastUpdated: true,
    // README.md is the folder index on GitHub; on the site it is the index page.
    rewrites: { 'kb/README.md': 'kb/index.md', 'adr/README.md': 'adr/index.md' },
    markdown: { math: true, config: (md) => md.use(amazonAssociates) },
    themeConfig: {
      nav: [
        { text: 'Gallery', link: '/gallery' },
        { text: 'Functions', link: '/functions' },
        { text: 'Benchmarks', link: '/benchmarks' },
        { text: 'Changelog', link: '/changelog' },
        { text: 'Architecture', link: '/architecture' },
        { text: 'Roadmap', link: '/roadmap' },
        { text: 'Book', link: '/book' },
        { text: 'Knowledge base', link: '/kb/' },
        { text: 'Decisions', link: '/adr/' },
      ],
      sidebar: {
        '/kb/': [{ text: 'Knowledge base', items: kb }],
        '/adr/': [{ text: 'Decision records', items: adr }],
        '/': [
          {
            text: 'meta-procedural',
            items: [
              { text: 'Live gallery', link: '/gallery' },
              { text: 'Function reference', link: '/functions' },
              { text: 'Benchmarks', link: '/benchmarks' },
              { text: 'Changelog', link: '/changelog' },
              { text: 'Architecture', link: '/architecture' },
              { text: 'Roadmap', link: '/roadmap' },
              { text: 'Book', link: '/book' },
              { text: 'References', link: '/references' },
            ],
          },
          { text: 'Knowledge base', collapsed: true, items: kb },
          { text: 'Decision records', collapsed: true, items: adr },
        ],
      },
      outline: [2, 3],
      search: { provider: 'local' },
      socialLinks: [{ icon: 'github', link: 'https://github.com/meta-agentic/meta-procedural' }],
      editLink: {
        pattern: 'https://github.com/meta-agentic/meta-procedural/edit/main/docs/:path',
        text: 'Edit this page',
      },
      footer: { message: 'MIT licence.' },
    },
    mermaid: {},
  }),
);
