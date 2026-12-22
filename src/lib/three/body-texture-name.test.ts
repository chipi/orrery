import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { bodyTextureName } from './body-texture-name';

describe('bodyTextureName', () => {
  it('every name it gives is a map in the texture pack', () => {
    for (const id of ['mars', 'venus', 'earth', 'vesta', 'ceres', 'bennu', 'jupiter', 'mercury'])
      expect(existsSync(`static/textures/2k_${bodyTextureName(id)}.jpg`), id).toBe(true);
  });
});
