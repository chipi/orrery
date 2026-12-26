// Every test runs with the JPL Horizons snapshots and the Moon (RFC-046) set, as a page does after
// ensureHorizonsOrbits() and ensureMoon().
import { loadHorizonsOrbitsFromDisk } from '$lib/physics/ephemeris/horizons-orbits-disk';
import { loadMoonFromDisk } from '$lib/physics/ephemeris/moon-horizons-disk';

loadHorizonsOrbitsFromDisk();
loadMoonFromDisk();
