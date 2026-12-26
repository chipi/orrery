import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { moonDecadeLoaded, registerMoonDecade, type MoonDecadeFile } from './moon-horizons';

/** Node (tests, scripts, the MCP server): register every Moon decade from the repo's files. */
export function loadMoonFromDisk(root = process.cwd()): void {
  const dir = resolve(root, 'static/data/ephemeris');
  for (const f of readdirSync(dir)) {
    const m = /^moon-(\d{4})\.json$/.exec(f);
    if (!m || moonDecadeLoaded(+m[1])) continue;
    registerMoonDecade(JSON.parse(readFileSync(resolve(dir, f), 'utf8')) as MoonDecadeFile);
  }
}
