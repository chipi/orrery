import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { horizonsOrbitsLoaded, setHorizonsOrbits } from './horizons-orbits';

/** Node (tests, scripts, the MCP server): set the Horizons snapshots from the repo's file. */
export function loadHorizonsOrbitsFromDisk(root = process.cwd()): void {
  if (horizonsOrbitsLoaded()) return;
  setHorizonsOrbits(
    JSON.parse(readFileSync(resolve(root, 'static/data/small-body-orbits.json'), 'utf8')),
  );
}
