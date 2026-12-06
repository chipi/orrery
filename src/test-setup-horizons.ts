// Every test runs with the JPL Horizons snapshots set, as a page does after ensureHorizonsOrbits().
import { loadHorizonsOrbitsFromDisk } from '$lib/physics/ephemeris/horizons-orbits-disk';

loadHorizonsOrbitsFromDisk();
