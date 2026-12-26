/**
 * The Moon (RFC-046) for the servers that run the Lab's formulas (MCP, lab-api): its 20 JPL
 * Horizons decade files, bundled with the server (the runtime image carries no static/data).
 */
import m1900 from '../static/data/ephemeris/moon-1900.json';
import m1910 from '../static/data/ephemeris/moon-1910.json';
import m1920 from '../static/data/ephemeris/moon-1920.json';
import m1930 from '../static/data/ephemeris/moon-1930.json';
import m1940 from '../static/data/ephemeris/moon-1940.json';
import m1950 from '../static/data/ephemeris/moon-1950.json';
import m1960 from '../static/data/ephemeris/moon-1960.json';
import m1970 from '../static/data/ephemeris/moon-1970.json';
import m1980 from '../static/data/ephemeris/moon-1980.json';
import m1990 from '../static/data/ephemeris/moon-1990.json';
import m2000 from '../static/data/ephemeris/moon-2000.json';
import m2010 from '../static/data/ephemeris/moon-2010.json';
import m2020 from '../static/data/ephemeris/moon-2020.json';
import m2030 from '../static/data/ephemeris/moon-2030.json';
import m2040 from '../static/data/ephemeris/moon-2040.json';
import m2050 from '../static/data/ephemeris/moon-2050.json';
import m2060 from '../static/data/ephemeris/moon-2060.json';
import m2070 from '../static/data/ephemeris/moon-2070.json';
import m2080 from '../static/data/ephemeris/moon-2080.json';
import m2090 from '../static/data/ephemeris/moon-2090.json';
import { registerMoonDecade, type MoonDecadeFile } from '$lib/physics/ephemeris/moon-horizons';

for (const f of [
  m1900,
  m1910,
  m1920,
  m1930,
  m1940,
  m1950,
  m1960,
  m1970,
  m1980,
  m1990,
  m2000,
  m2010,
  m2020,
  m2030,
  m2040,
  m2050,
  m2060,
  m2070,
  m2080,
  m2090,
])
  registerMoonDecade(f as MoonDecadeFile);
