/**
 * JPL Horizons orbits for the servers that run the Lab's formulas (MCP, lab-api): Pluto and the
 * small bodies have no Keplerian elements, so the porkchop for Bennu, Ceres, Vesta or Psyche needs
 * them. Bundled with the server (the runtime image carries no static/data).
 */
import orbits from '../static/data/small-body-orbits.json';
import { setHorizonsOrbits } from '$lib/physics/ephemeris/horizons-orbits';

setHorizonsOrbits(orbits as { bodies: unknown });
