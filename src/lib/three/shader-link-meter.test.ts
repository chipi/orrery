// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  _resetShaderLinkMeterForTest,
  canvasLabel,
  installShaderLinkMeter,
  shaderMeta,
} from './shader-link-meter';

/** A fake GL whose calls take scripted time on a fake clock. */
function fakeGl(canvas: HTMLCanvasElement, cost: Record<string, number>, exts: string[] = []) {
  const clock = { t: 0 };
  const spend = (fn: string) => (clock.t += cost[fn] ?? 0);
  class Ctx {
    canvas = canvas;
    getSupportedExtensions() {
      return exts;
    }
  }
  const proto = Ctx.prototype as unknown as Record<string, unknown>;
  for (const fn of [
    'shaderSource',
    'attachShader',
    'linkProgram',
    'getProgramParameter',
    'getProgramInfoLog',
    'getShaderParameter',
    'getShaderInfoLog',
    'getActiveUniform',
    'getUniformLocation',
  ])
    proto[fn] = () => spend(fn);
  return { gl: new Ctx() as unknown as Record<string, (...a: unknown[]) => unknown>, proto, clock };
}

const THREE_VS =
  '#version 300 es\n#define SHADER_TYPE MeshBasicMaterial\n#define SHADER_NAME plume\n';

afterEach(() => _resetShaderLinkMeterForTest());

describe('shaderMeta', () => {
  it('reads three.js type and name, ? and empty otherwise', () => {
    expect(shaderMeta(THREE_VS)).toEqual({ type: 'MeshBasicMaterial', name: 'plume' });
    expect(shaderMeta('void main(){}')).toEqual({ type: '?', name: '' });
  });
});

describe('canvasLabel', () => {
  it('names a canvas by its nearest data-testid, else its parent class', () => {
    document.body.innerHTML =
      '<div data-testid="launch-scene"><div class="x"><canvas id="a"></canvas></div></div><div class="host"><canvas id="b"></canvas></div>';
    expect(canvasLabel(document.getElementById('a') as HTMLCanvasElement)).toBe('launch-scene');
    expect(canvasLabel(document.getElementById('b') as HTMLCanvasElement)).toBe('.host');
  });
});

describe('installShaderLinkMeter', () => {
  it('records each link with its canvas, material and the time spent waiting on it', () => {
    document.body.innerHTML = '<div data-testid="launch-scene"><canvas></canvas></div>';
    const canvas = document.querySelector('canvas')!;
    const { gl, proto, clock } = fakeGl(
      canvas,
      { linkProgram: 2, getProgramParameter: 300, getProgramInfoLog: 5, getShaderInfoLog: 1 },
      ['KHR_parallel_shader_compile'],
    );
    const meter = installShaderLinkMeter([proto], () => clock.t);
    const vs = {};
    const fs = {};
    const prog = {};
    gl.shaderSource(vs, THREE_VS);
    gl.shaderSource(fs, 'precision highp float;');
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.getProgramParameter(prog, 0);
    gl.getProgramInfoLog(prog);
    gl.getShaderInfoLog(fs);
    expect(meter.records).toEqual([
      { t: 0, canvas: 'launch-scene', type: 'MeshBasicMaterial', name: 'plume', ms: 308 },
    ]);
    expect(meter.byCanvas()).toEqual([
      { canvas: 'launch-scene', links: 1, blockedMs: 308, maxMs: 308, parallel: true },
    ]);
  });

  it('counts per canvas, and reset clears', () => {
    document.body.innerHTML = '<div class="cruise"><canvas></canvas></div>';
    const { gl, proto, clock } = fakeGl(document.querySelector('canvas')!, { linkProgram: 10 });
    const meter = installShaderLinkMeter([proto], () => clock.t);
    for (let i = 0; i < 3; i++) gl.linkProgram({});
    expect(meter.byCanvas()).toEqual([
      { canvas: '.cruise', links: 3, blockedMs: 30, maxMs: 10, parallel: false },
    ]);
    const v = meter.version;
    meter.reset();
    expect(meter.records).toHaveLength(0);
    expect(meter.version).toBeGreaterThan(v);
  });

  it('installs once', () => {
    const { proto } = fakeGl(document.createElement('canvas'), {});
    expect(installShaderLinkMeter([proto])).toBe(installShaderLinkMeter([proto]));
  });
});
