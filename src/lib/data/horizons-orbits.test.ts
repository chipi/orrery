import { afterEach, describe, expect, it, vi } from 'vitest';

const loaded = { value: false };
vi.mock('$lib/physics/ephemeris/horizons-orbits', () => ({
  horizonsOrbitsLoaded: () => loaded.value,
  setHorizonsOrbits: vi.fn(() => {
    loaded.value = true;
  }),
}));
vi.mock('./core', () => ({ get: vi.fn() }));

const { get } = await import('./core');
const { setHorizonsOrbits } = await import('$lib/physics/ephemeris/horizons-orbits');
const getMock = vi.mocked(get);

afterEach(() => {
  loaded.value = false;
  vi.resetModules();
  getMock.mockReset();
  vi.mocked(setHorizonsOrbits).mockClear();
});

describe('ensureHorizonsOrbits', () => {
  it('fetches the snapshot file once, for any number of callers, and sets it', async () => {
    const { ensureHorizonsOrbits } = await import('./horizons-orbits');
    getMock.mockResolvedValue({ bodies: { pluto: [] } });
    await Promise.all([ensureHorizonsOrbits(), ensureHorizonsOrbits()]);
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledWith('small-body-orbits.json');
    expect(setHorizonsOrbits).toHaveBeenCalledWith({ bodies: { pluto: [] } });
    await ensureHorizonsOrbits();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('a failed fetch rejects and the next call tries again', async () => {
    const { ensureHorizonsOrbits } = await import('./horizons-orbits');
    getMock.mockRejectedValueOnce(new Error('offline'));
    await expect(ensureHorizonsOrbits()).rejects.toThrow('offline');
    getMock.mockResolvedValueOnce({ bodies: {} });
    await ensureHorizonsOrbits();
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(setHorizonsOrbits).toHaveBeenCalledTimes(1);
  });
});
