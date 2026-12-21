import { describe, expect, it } from 'vitest';
import { ESCAPE_CURVES } from '$lib/physics/ascent/escape-curves';
import { rocketName } from './rocket-name';

describe('rocketName', () => {
  it('names every curve from a message, not its English label fallback', () => {
    for (const c of ESCAPE_CURVES) expect(rocketName({ key: c.key, label: '' })).not.toBe('');
  });
});
