import { fieldShown } from '$lib/physics/spec';
import { geoTransferDv } from '$lib/physics/transfer/lambert-geocentric';
import { MOON_SITES, MOON_SITE_IDS } from '$lib/physics/transfer/moon-launch-sites';
import { beforeAll, describe, it, expect } from 'vitest';
import type { FormulaDef, Registry } from '$lib/physics/spec';
import { REGISTRY } from '$lib/physics/registry';
import {
  deriveTools,
  validateCall,
  callTool,
  UnknownToolError,
  InvalidArgumentsError,
  InjectedInputUnavailableError,
} from './registry-tools';
import { makeT } from './i18n';
import { stationTleBlock } from '$lib/physics/satellite/stations';

const tEn = makeT('en-US');
const tJa = makeT('ja');

/** The TLE adapter the live server uses — supplies every injected `tle` input. */
const resolveInjected = (def: FormulaDef): Record<string, number | string> | null =>
  def.inputs.some((f) => f.injected && f.key === 'tle') ? { tle: stationTleBlock('iss') } : null;

describe('S4 · tool derivation from the registry', () => {
  it('derives one tool per transfer-domain formula, ids = FormulaDef ids', () => {
    const tools = deriveTools(REGISTRY, { domains: ['transfer'], t: tEn });
    expect(tools.length).toBeGreaterThan(0);
    const ids = new Set(tools.map((t) => t.name));
    for (const def of REGISTRY.values()) {
      expect(ids.has(def.id)).toBe(def.domain === 'transfer');
    }
  });

  it('every derived schema is closed (additionalProperties: false) with defaults, no required', () => {
    for (const tool of deriveTools(REGISTRY, { t: tEn })) {
      expect(tool.inputSchema.additionalProperties).toBe(false);
      expect(tool.inputSchema.required).toEqual([]);
      for (const p of Object.values(tool.inputSchema.properties)) {
        expect(p.default).toBeDefined();
      }
    }
  });

  it('body/enum fields become closed string enums (no free-text body ids reach the kernel)', () => {
    for (const def of REGISTRY.values()) {
      const tool = deriveTools(REGISTRY, { domains: [def.domain], t: tEn }).find(
        (x) => x.name === def.id,
      )!;
      for (const f of def.inputs.filter((f) => !f.injected)) {
        if (f.kind === 'body' || f.kind === 'enum') {
          expect(tool.inputSchema.properties[f.key].enum?.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('injected fields never appear in a schema', () => {
    for (const tool of deriveTools(REGISTRY, { t: tEn })) {
      const def = REGISTRY.get(tool.name)!;
      for (const f of def.inputs) {
        if (f.injected) expect(tool.inputSchema.properties[f.key]).toBeUndefined();
      }
    }
  });

  it('descriptions localize — ja differs from en-US for at least one tool', () => {
    const en = deriveTools(REGISTRY, { domains: ['transfer'], t: tEn });
    const ja = deriveTools(REGISTRY, { domains: ['transfer'], t: tJa });
    expect(ja.some((tool, i) => tool.description !== en[i].description)).toBe(true);
  });
});

describe('S4 · validate-REJECT boundary (never clamp)', () => {
  const anyTransfer = [...REGISTRY.values()].find((d) => d.domain === 'transfer')!;

  it('missing fields take declared defaults', () => {
    const v = validateCall(anyTransfer, {});
    expect(v.ok).toBe(true);
    if (v.ok) {
      for (const f of anyTransfer.inputs.filter((f) => !f.injected)) {
        expect(v.inputs[f.key]).toBe(f.default);
      }
    }
  });

  it('an out-of-range number is REJECTED with the bound named — not clamped', () => {
    const numeric = [...REGISTRY.values()]
      .flatMap((d) =>
        d.inputs.filter((f) => f.kind === 'number' && f.max !== undefined).map((f) => ({ d, f })),
      )
      .at(0)!;
    const v = validateCall(numeric.d, { [numeric.f.key]: (numeric.f.max as number) * 1000 });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.errors[0]).toContain(String(numeric.f.max));
  });

  it('an out-of-domain body id is REJECTED (kernel bodyGravityMs2 would throw)', () => {
    const bodied = [...REGISTRY.values()]
      .flatMap((d) => d.inputs.filter((f) => f.kind === 'body').map((f) => ({ d, f })))
      .at(0)!;
    const v = validateCall(bodied.d, { [bodied.f.key]: 'xyzzy' });
    expect(v.ok).toBe(false);
  });

  it('unknown keys are REJECTED and the error lists the valid inputs', () => {
    const v = validateCall(anyTransfer, { definitely_not_a_field: 1 });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.errors[0]).toContain('unknown input');
  });

  it('non-finite numbers are REJECTED', () => {
    const numeric = anyTransfer.inputs.find((f) => f.kind === 'number');
    if (!numeric) return;
    for (const bad of [NaN, Infinity, 'twelve' as unknown as number]) {
      const v = validateCall(anyTransfer, { [numeric.key]: bad });
      expect(v.ok).toBe(false);
    }
  });
});

describe('S4 · callTool returns the kernel result verbatim + localized companions', () => {
  // Every tool at its defaults, once for both checks below (each ran the whole registry: 6.8 s
  // against the 5 s default under coverage, the entry cards fly the descent integrator).
  let defaultsCalls: { def: FormulaDef; call: ReturnType<typeof callTool> }[] = [];
  beforeAll(() => {
    defaultsCalls = [...REGISTRY.values()].map((def) => ({
      def,
      call: callTool(REGISTRY, def.id, {}, tEn, resolveInjected),
    }));
  });
  it('the full tool surface is exactly the registry — 64 tools, ids ≡ keys (H · #464)', () => {
    const tools = deriveTools(REGISTRY, { t: tEn }); // no domain filter — gate lifted
    expect(tools.length).toBe(REGISTRY.size);
    expect(tools.map((t) => t.name).sort()).toEqual([...REGISTRY.keys()].sort());
  });

  it('a defaults-only call on EVERY tool computes without throwing (H · #464 gate lift)', () => {
    expect(defaultsCalls.length).toBe(REGISTRY.size);
    for (const { def, call } of defaultsCalls) {
      const { result, localized } = call;
      expect(result.assumptions).toBeInstanceOf(Array);
      expect(result.status.ok === true || typeof result.status === 'object').toBe(true);
      if (result.status.ok) {
        for (const key of Object.keys(result.values)) {
          expect(
            def.outputs.some((o) => o.key === key) ||
              def.selectionOutputs?.some((o) => o.key === key),
          ).toBe(true);
        }
      }
      expect(localized.title).not.toBe(def.titleKey); // key resolved, not echoed
      expect(localized.assumptions).toHaveLength(result.assumptions.length);
    }
  });

  it('kernel-emitted figures are fidelity computed — passed through untouched', () => {
    for (const { call } of defaultsCalls) {
      const { result } = call;
      if (result.figure) expect(result.figure.provenance.fidelity).toBe('computed');
    }
  });

  it('unknown tool → UnknownToolError; bad args → InvalidArgumentsError with per-field errors', () => {
    expect(() => callTool(REGISTRY, 'no-such-tool', {}, tEn)).toThrow(UnknownToolError);
    const anyTransfer = [...REGISTRY.values()].find((d) => d.domain === 'transfer')!;
    expect(() => callTool(REGISTRY, anyTransfer.id, { nope: 1 }, tEn)).toThrow(
      InvalidArgumentsError,
    );
  });
});

// ─── Synthetic-fixture coverage for spec branches no live formula exercises ──
// (S4 holistic MAJOR-2: the live-registry injected/serverCap tests were
// vacuously green — zero registry defs set either field today.)

const FIXTURE: FormulaDef = {
  id: 'fixture-injected',
  titleKey: 'lab.f.synodic.title', // any real key — resolution is not under test
  domain: 'satellite',
  tier: 1,
  prereqs: [],
  inputs: [
    {
      key: 'steps',
      labelKey: 'lab.f.synodic.title',
      units: '',
      kind: 'number',
      default: 10,
      min: 1,
      max: 10_000,
      serverCap: 100,
    },
    {
      key: 'tle',
      labelKey: 'lab.f.synodic.title',
      units: '',
      kind: 'number',
      default: 0,
      injected: true,
    },
  ],
  outputs: [{ key: 'out', labelKey: 'lab.f.synodic.title', units: '' }],
  // Echo the injected value so a test can prove the adapter's value reached compute.
  compute: (i) => ({
    values: { out: { value: Number(i.tle), units: '' } },
    status: { ok: true },
    assumptions: [],
  }),
};
const FIXTURE_REGISTRY: Registry = new Map([[FIXTURE.id, FIXTURE]]);

describe('S4 · fixture: injected + serverCap branches', () => {
  it('serverCap tightens the schema maximum below FieldSpec.max', () => {
    const [tool] = deriveTools(FIXTURE_REGISTRY, { t: tEn });
    expect(tool.inputSchema.properties.steps.maximum).toBe(100); // min(serverCap 100, max 10000)
    expect(tool.inputSchema.properties.tle).toBeUndefined(); // injected excluded
  });

  it('a value over serverCap is REJECTED naming the cap, even though FieldSpec.max allows it', () => {
    const v = validateCall(FIXTURE, { steps: 5000 });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.errors[0]).toContain('100');
  });

  it('an injected key sent by the agent is rejected as unknown (not a caller field)', () => {
    const v = validateCall(FIXTURE, { tle: 42 });
    expect(v.ok).toBe(false);
  });

  it('without an adapter, an injected-input tool refuses to compute (no undefined → NaN)', () => {
    expect(() => callTool(FIXTURE_REGISTRY, 'fixture-injected', {}, tEn)).toThrow(
      InjectedInputUnavailableError,
    );
  });

  it('with an adapter, the injected value reaches compute (never from caller args)', () => {
    const { result } = callTool(FIXTURE_REGISTRY, 'fixture-injected', {}, tEn, () => ({ tle: 42 }));
    expect(result.status.ok).toBe(true);
    expect(result.values.out.value).toBe(42); // the adapter's value, not a caller arg
  });

  it('an adapter that omits a required injected key still refuses (no partial NaN)', () => {
    expect(() => callTool(FIXTURE_REGISTRY, 'fixture-injected', {}, tEn, () => ({}))).toThrow(
      InjectedInputUnavailableError,
    );
  });
});

describe('RFC-043 · the porkchop tool carries its references', () => {
  it('says it is 3D and names its references in the description', () => {
    const tool = deriveTools(REGISTRY, { domains: ['transfer'], t: tEn }).find(
      (x) => x.name === 'porkchop',
    )!;
    expect(tool.description).toContain('3D');
    expect(tool.description).toContain('references');
    expect(tool.description).toContain('NASA/TM-2010-216764');
  });

  it('returns NASA Glenn’s 2026 optima beside the kernel’s own, within 0.1 %', () => {
    const { result } = callTool(REGISTRY, 'porkchop', { destination: 'mars', window: '2026' }, tEn);
    const refs = result.references ?? [];
    expect(refs.length).toBe(3);
    for (const r of refs) {
      expect(r.source).toBe('R36');
      for (const c of r.compared) expect(Math.abs(c.deltaPct)).toBeLessThan(0.1);
    }
  });

  it('returns the flown Mars 2020 launch for the 2020 window', () => {
    const { result } = callTool(REGISTRY, 'porkchop', { destination: 'mars', window: '2020' }, tEn);
    expect(result.references?.map((r) => r.mission)).toEqual(['Mars 2020']);
  });

  it('takes loops and branch (RFC-045): Venus 2028 with one loop on the lower orbit', () => {
    const tool = deriveTools(REGISTRY, { domains: ['transfer'], t: tEn }).find(
      (x) => x.name === 'porkchop',
    )!;
    expect(tool.inputSchema.properties.loops.enum).toEqual(['0', '1', '2']);
    expect(tool.inputSchema.properties.branch.enum).toEqual(['lower', 'higher']);
    const direct = callTool(REGISTRY, 'porkchop', { destination: 'venus', window: '2028' }, tEn);
    const loop = callTool(
      REGISTRY,
      'porkchop',
      { destination: 'venus', window: '2028', loops: '1', branch: 'lower' },
      tEn,
    );
    // The loop chart reads its own axis: flights longer than any direct one.
    expect(loop.result.values.bestTofDay.value).toBeGreaterThan(
      direct.result.values.bestTofDay.value + 100,
    );
    expect(loop.result.values.minC3.value).toBeLessThan(15);
  });

  it('refuses loops where none are charted', () => {
    const { result } = callTool(REGISTRY, 'porkchop', { destination: 'jupiter', loops: '1' }, tEn);
    expect(result.status).toMatchObject({ ok: false });
  });
});

describe('RFC-044 · the mission and rocket-lift tools', () => {
  it('are tools, with the model in the description', () => {
    const tools = deriveTools(REGISTRY, { domains: ['transfer'], t: tEn });
    const mission = tools.find((x) => x.name === 'mission-dv')!;
    expect(mission.description).toContain('200 km Earth parking orbit');
    expect(tools.find((x) => x.name === 'rocket-lift')!.description).toContain('NTRS 20200001750');
  });

  it('price a Mars orbit at NASA’s 2026 dates as /plan does', () => {
    const { result } = callTool(
      REGISTRY,
      'mission-dv',
      { destination: 'mars', type: 'ORBIT', departIso: '2026-10-31', tofDays: 292 },
      tEn,
    );
    expect(result.status.ok).toBe(true);
    expect(result.values.totalKms.value).toBeCloseTo(4.4, 2);
  });
});

describe('the cislunar tool takes the launch site (RFC-046 decision 8)', () => {
  it('a closed enum of the six sites, Kennedy by default; Baikonur costs more than Kennedy', () => {
    const tool = deriveTools(REGISTRY, { domains: ['transfer'], t: tEn }).find(
      (x) => x.name === 'cislunar-transfer',
    )!;
    const site = tool.inputSchema.properties.site;
    expect(site.enum).toEqual([...MOON_SITE_IDS]);
    expect(site.default).toBe('kennedy');
    const def = REGISTRY.get('cislunar-transfer')!;
    const tli = (s: string) => def.compute({ site: s }).values.tliKms.value;
    // the Moon chart's own cell from each site on the card's day
    expect(tli('kennedy')).toBeCloseTo(
      geoTransferDv(0, def.compute({}).values.tofDays.value, MOON_SITES.kennedy).tli,
      12,
    );
    expect(tli('baikonur')).not.toBe(tli('kennedy'));
    expect(validateCall(def, { site: 'cape-canaveral' }).ok).toBe(false);
  });

  it('the card shows the site only for the minimum-energy transfer, the one that reads it', () => {
    const site = REGISTRY.get('cislunar-transfer')!.inputs.find((f) => f.key === 'site')!;
    expect(fieldShown(site, { trajectory: 'min-energy' })).toBe(true);
    for (const t of ['free-return', 'free-return-kennedy', 'free-return-apollo11'])
      expect(fieldShown(site, { trajectory: t }), t).toBe(false);
  });

  it('the minimum-energy transfer follows the departure date (it sat on 2026-01-01)', () => {
    const def = REGISTRY.get('cislunar-transfer')!;
    const at = def.compute({ departIso: '2027-03-15' }).values;
    const day = (Date.UTC(2027, 2, 15) - Date.UTC(2026, 0, 1)) / 86_400_000;
    expect(at.tliKms.value).toBeCloseTo(
      geoTransferDv(day, at.tofDays.value, MOON_SITES.kennedy).tli,
      12,
    );
    expect(at.tliKms.value).not.toBeCloseTo(def.compute({}).values.tliKms.value, 6);
  });
});
