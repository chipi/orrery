import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCIENCE_TABS, getScienceTabCounts, __resetCache } from './data';
import { SCIENCE_TOPIC_GLYPHS } from './components/ScienceTopicGlyph.svelte';

const SCIENCE_DIR = join(process.cwd(), 'static/data/science');

describe('ScienceTopicGlyph', () => {
  it('every /science tab has its own glyph', () => {
    for (const tab of SCIENCE_TABS) expect(SCIENCE_TOPIC_GLYPHS.has(tab), tab).toBe(true);
  });

  it('every topic folder in the science data has a glyph (a new topic cannot ship without one)', () => {
    const topics = readdirSync(SCIENCE_DIR).filter((n) =>
      statSync(join(SCIENCE_DIR, n)).isDirectory(),
    );
    expect(topics.length).toBeGreaterThanOrEqual(SCIENCE_TABS.length);
    for (const topic of topics) expect(SCIENCE_TOPIC_GLYPHS.has(topic), topic).toBe(true);
  });

  it('no glyph is registered for a topic that does not exist', () => {
    const known = new Set<string>([...SCIENCE_TABS, 'science']);
    for (const id of SCIENCE_TOPIC_GLYPHS) expect(known.has(id), id).toBe(true);
  });
});

describe('getScienceTabCounts', () => {
  it('counts the ids of every tab index, 0 for the tabs without sections', async () => {
    __resetCache();
    const stub = (async (url: string) => {
      const m = /\/data\/science\/([^/]+)\/_index\.json$/.exec(String(url));
      if (!m) return { ok: false, status: 404, text: async () => '' };
      const body = readFileSync(join(SCIENCE_DIR, m[1], '_index.json'), 'utf8');
      return { ok: true, status: 200, text: async () => body };
    }) as unknown as typeof fetch;
    const counts = await getScienceTabCounts(stub);
    expect(Object.keys(counts).sort()).toEqual([...SCIENCE_TABS].sort());
    expect(counts.propulsion).toBeGreaterThan(0);
    expect(counts.glossary).toBe(0);
  });
});
