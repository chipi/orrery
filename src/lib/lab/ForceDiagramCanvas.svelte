<!--
  ForceDiagramCanvas — the force-diagram figure (v0.9.13 Phase 1 proof of the new figure kit).
  A body drawn from its mass (a block that grows with kg, or the rocket glyph), force arrows on a
  STATED scale (not normalised to the biggest force), and, when the kernel supplies it, the net
  acceleration as its own arrow. When the spec names a `drag` input the arrow tip is a handle: drag
  it (pointer) or focus it (arrow keys) and the same cell the Card's <input> edits changes, so the
  Card inputs stay the accessible path. Resolution-independent canvas inside a FigureFrame; the
  footer, title and readouts are DOM text. Read-only when no `onInput` is passed (Ask transcript).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { getLocale } from '$lib/paraglide/runtime';
  import { fidelityLabel, figureRoles, niceTicks, rgbOf, type FigureRoles } from './figure-style';
  import {
    mountScene,
    prefersReducedMotion,
    sceneFont,
    type Scene,
    type SceneSize,
  } from './hero-canvas';
  import { drawRocket } from './figure-glyphs';
  import { drawXAxis } from './figure-axes';
  import { REFERENCE_CASES, REF_SOURCES } from '$lib/physics/reference-cases';
  import { G0 } from '$lib/physics/util/constants';
  import { fmtNumber, fmtQuantity, ltr } from './figure-format';
  import {
    arrowFraction,
    arrowTip,
    dragToInput,
    forceLayout,
    motionStrip,
    MOTION_STRIP_H,
    nudgeInput,
    type ForceDiagram,
    type ForceLayout,
  } from './force-scene';
  import FigureFrame from './FigureFrame.svelte';

  type Props = {
    figure: ForceDiagram;
    t: (key: string, params?: Record<string, string | number>) => string;
    ariaLabelKey?: string;
    /** Writes a Card input; absent = the figure is read-only. */
    onInput?: (key: string, value: number | string) => void;
    /** Inputs fed by a wire: the handle must not fight the wire. */
    lockedKeys?: string[];
    /** The host already shows the assumptions (the Card row), so the frame footer omits them. */
    hideAssumptions?: boolean;
  };
  let {
    figure,
    t,
    ariaLabelKey,
    onInput,
    lockedKeys = [],
    hideAssumptions = false,
  }: Props = $props();

  const locale = getLocale();

  let canvas = $state<HTMLCanvasElement | null>(null);
  let size = $state<{ w: number; h: number }>({ w: 0, h: 0 });
  let frozenScale = $state<number | undefined>(undefined);
  let scene: Scene | null = null;
  let hasAnimated = false;

  // The motion strip under the diagram (height 0 when the figure has no acceleration).
  const strip = $derived(figure.accelMs2 !== undefined ? MOTION_STRIP_H : 0);
  const layout = $derived<ForceLayout | null>(
    size.w > 0 ? forceLayout(figure, size.w, size.h - strip, frozenScale) : null,
  );
  const drag = $derived(figure.drag);
  const editable = $derived(!!drag && !!onInput && !lockedKeys.includes(drag.inputKey));
  const handleVec = $derived(drag && layout ? layout.vectors[drag.vectorIndex] : undefined);

  const horizontal = $derived(figure.vectors.every((v) => Math.abs(v.dir.y) < 0.5));
  // The motion strip sits under the diagram; the plot grows by its height, the diagram keeps its own.
  const baseAspect = $derived(horizontal ? 4 / 3 : 1.1);
  const aspect = $derived(size.w > 0 ? size.w / (size.w / baseAspect + strip) : baseAspect);
  const motion = $derived(figure.accelMs2 !== undefined ? motionStrip(figure.accelMs2) : null);
  const fmtDist = (m: number): string => fmtQuantity(m, 'm', locale, { prefix: true });
  const fmtSpeed = (v: number): string => fmtQuantity(v, 'm/s', locale);
  const motionText = $derived(
    motion && figure.accelMs2
      ? t('lab.fig.motion', {
          distance: fmtDist(motion.distanceM),
          speed: fmtSpeed(motion.speedMs),
        })
      : '',
  );
  // A rocket's thrust and weight beside a flown one: Atlas V 541 at liftoff (Mars 2020), RD-180
  // plus four solid boosters (the ULA mission booklet), and the weight of the whole stack, m·g0,
  // from JPL's press kit mass (531,000 kg, rocket and payload).
  const atlas = $derived.by(() => {
    if (figure.bodyLabelKey !== 'lab.body.rocket') return null;
    const v = REFERENCE_CASES.mars2020.values;
    return {
      thrustN: (v.rd180Thrust.value + 4 * v.srbThrustEach.value) * 1e6,
      weightN: v.liftoffMass.value * G0,
      source: [v.rd180Thrust.source, v.liftoffMass.source]
        .map((id) => REF_SOURCES[id].title)
        .join('; '),
    };
  });

  const provenanceText = $derived(
    `${t('lab.fidelity.' + fidelityLabel(figure.provenance.fidelity))} · ${figure.provenance.module}` +
      (atlas ? ` · ${t('lab.fig.reference', { source: atlas.source })}` : ''),
  );
  const assumptionsText = $derived(
    figure.assumptions.length > 0 ? figure.assumptions.map((k) => t(k)).join(' · ') : '',
  );

  const fmtN = (n: number): string => fmtQuantity(n, 'N', locale, { prefix: true });
  const fmtMass = (m: number): string => fmtQuantity(m, 'kg', locale);
  const fmtAccel = (a: number): string => fmtQuantity(a, 'm/s2', locale);

  const title = $derived(t('lab.fig.title-forces', { body: t(figure.bodyLabelKey) }));
  const accelText = $derived(
    figure.accelMs2 === undefined
      ? ''
      : figure.accelMs2 > 0
        ? fmtAccel(figure.accelMs2)
        : t('lab.fig.no-accel'),
  );
  const alt = $derived(
    ariaLabelKey
      ? t(ariaLabelKey)
      : [
          title,
          ...figure.vectors.map((v) => `${t(v.labelKey)} ${fmtN(v.magN)}`),
          ...(figure.massKg !== undefined
            ? [`${t('lab.fig.mass')} ${fmtMass(figure.massKg)}`]
            : []),
          ...(accelText ? [`${t('lab.fig.accel')} ${accelText}`] : []),
          ...(motionText ? [motionText] : []),
          ...(atlas
            ? [
                `${t('lab.ref.atlas-liftoff')} ${fmtN(atlas.thrustN)}`,
                `${t('lab.ref.atlas-weight')} ${fmtN(atlas.weightN)}`,
              ]
            : []),
        ].join('. '),
  );
  const readouts = $derived([
    ...(figure.massKg !== undefined
      ? [{ label: t('lab.fig.mass'), value: ltr(fmtMass(figure.massKg)) }]
      : []),
    ...(accelText
      ? [{ label: t('lab.fig.accel'), value: figure.accelMs2 ? ltr(accelText) : accelText }]
      : []),
    ...(layout
      ? [
          {
            label: t('lab.fig.scale'),
            value: t('lab.fig.scale-value', { value: ltr(fmtN(layout.scaleN)) }),
          },
        ]
      : []),
    ...(atlas
      ? [
          { label: t('lab.ref.atlas-liftoff'), value: ltr(fmtN(atlas.thrustN)) },
          { label: t('lab.ref.atlas-weight'), value: ltr(fmtN(atlas.weightN)) },
        ]
      : []),
  ]);

  // ─── colour by force IDENTITY (labelKey), never array position ─────────────────────────────
  function forceColor(key: string, r: FigureRoles): string {
    if (key === 'lab.vec.thrust') return r.ok;
    if (key === 'lab.vec.weight') return r.warm;
    if (key === 'lab.vec.applied-force') return r.input;
    if (key === 'lab.vec.ground-reaction') return r.ink;
    const palette = [r.input, r.ok, r.warm, r.cool, r.danger, r.ink];
    let h = 0;
    for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  // ─── tweened arrow fractions (a value change slides the arrow; drag and reduced motion snap) ─
  let shown: { vec: number[]; acc: number } | null = null;
  let goal = { vec: [] as number[], acc: 0 };
  let tweening = false;
  let dragging = false;

  function targets(l: ForceLayout): { vec: number[]; acc: number } {
    return {
      vec: l.vectors.map((v) => arrowFraction(v.mag, l.scaleN)),
      acc: l.accel ? arrowFraction(l.accel.value, l.accel.scale) : 0,
    };
  }

  function chase(): void {
    if (!scene || tweening || !shown) return;
    tweening = true;
    const sc = scene;
    sc.animate((dt) => {
      const k = 1 - Math.exp(-dt / 0.07);
      let moving = false;
      const s = shown!;
      for (let i = 0; i < goal.vec.length; i += 1) {
        s.vec[i] += (goal.vec[i] - s.vec[i]) * k;
        if (Math.abs(goal.vec[i] - s.vec[i]) > 0.002) moving = true;
        else s.vec[i] = goal.vec[i];
      }
      s.acc += (goal.acc - s.acc) * k;
      if (Math.abs(goal.acc - s.acc) > 0.002) moving = true;
      else s.acc = goal.acc;
      sc.redraw();
      if (!moving) tweening = false;
      return moving;
    });
  }

  // ─── drawing ───────────────────────────────────────────────────────────────────────────────
  function arrow(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    x2: number,
    y2: number,
    color: string,
    width: number,
  ): void {
    const rgb = rgbOf(color);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${rgb},0.26)`;
    ctx.lineWidth = width + 4;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (Math.hypot(x2 - ox, y2 - oy) > 8) {
      const ang = Math.atan2(y2 - oy, x2 - ox);
      const hl = 10;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - hl * Math.cos(ang - 0.42), y2 - hl * Math.sin(ang - 0.42));
      ctx.lineTo(x2 - hl * Math.cos(ang + 0.42), y2 - hl * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();
    }
  }

  /** Two lines (name, value) with a dark halo, anchored by `align` at (x, y of the first baseline). */
  function label(
    ctx: CanvasRenderingContext2D,
    name: string,
    value: string,
    x: number,
    y: number,
    align: 'left' | 'right' | 'center',
    color: string,
    w: number,
    alpha: number,
  ): void {
    ctx.font = sceneFont(11);
    const width = Math.max(ctx.measureText(name).width, ctx.measureText(value).width);
    let ax = x;
    let al = align;
    // keep the block inside the canvas: flip or clamp
    if (al === 'left' && ax + width > w - 4) ax = Math.max(4, w - 4 - width);
    if (al === 'right' && ax - width < 4) {
      al = 'left';
      ax = 4;
    }
    if (al === 'center') ax = Math.min(Math.max(ax, width / 2 + 4), w - 4 - width / 2);
    ctx.textAlign = al;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4,4,12,0.9)';
    ctx.lineJoin = 'round';
    ctx.strokeText(name, ax, y);
    ctx.strokeText(value, ax, y + 14);
    ctx.fillStyle = color;
    ctx.fillText(name, ax, y);
    ctx.fillStyle = 'rgba(232,236,248,0.95)';
    ctx.fillText(value, ax, y + 14);
    ctx.globalAlpha = 1;
  }

  function draw(ctx: CanvasRenderingContext2D, sz: SceneSize, progress: number): void {
    const l = layout;
    if (!l) return;
    const r = figureRoles();
    const { w } = sz;
    if (l.kind === 'ground') {
      ctx.strokeStyle = r.axis;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, l.groundY + 0.5);
      ctx.lineTo(w, l.groundY + 0.5);
      ctx.stroke();
      ctx.strokeStyle = r.grid;
      ctx.beginPath();
      for (let x = 6; x < w; x += 14) {
        ctx.moveTo(x, l.groundY + 1);
        ctx.lineTo(x - 7, l.groundY + 9);
      }
      ctx.stroke();
    }

    // body — drawn FIRST so the coloured forces read against it
    if (l.rocket) {
      drawRocket(ctx, l.bodyCx, l.bodyCy, l.bodyHalfH * 2, { ink: r.text, warm: r.warm });
    } else {
      ctx.fillStyle = '#0b0f1c';
      ctx.strokeStyle = 'rgba(200,210,230,0.85)';
      ctx.lineWidth = 1.5;
      const bx = l.bodyCx - l.bodyHalfW;
      const by = l.bodyCy - l.bodyHalfH;
      ctx.beginPath();
      ctx.roundRect(bx, by, l.bodyHalfW * 2, l.bodyHalfH * 2, 4);
      ctx.fill();
      ctx.stroke();
      if (figure.massKg !== undefined) {
        const text = fmtMass(figure.massKg);
        ctx.font = sceneFont(11);
        if (ctx.measureText(text).width <= l.bodyHalfW * 2 - 6) {
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(232,236,248,0.92)';
          ctx.fillText(text, l.bodyCx, l.bodyCy + 4);
        }
      }
    }

    const s = shown ?? goal;
    ctx.lineCap = 'round';

    // acceleration: its own arrow on its own stated scale, tied to the body by a dotted guide
    if (l.accel) {
      const a = l.accel;
      const tip = arrowTip(a, s.acc * progress);
      ctx.save();
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = r.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(l.bodyCx, l.bodyCy);
      ctx.lineTo(a.ox, a.oy);
      ctx.stroke();
      ctx.restore();
      arrow(ctx, a.ox, a.oy, tip.x, tip.y, r.cool, 2.5);
      const horiz = Math.abs(a.dx) >= Math.abs(a.dy);
      const name = t('lab.fig.accel');
      const value = fmtAccel(a.value);
      if (horiz) {
        label(ctx, name, value, a.ox, a.oy - 24, 'left', r.cool, w, Math.min(1, progress * 2));
      } else {
        label(
          ctx,
          name,
          value,
          a.ox + 12,
          (a.oy + tip.y) / 2 - 2,
          'left',
          r.cool,
          w,
          Math.min(1, progress * 2),
        );
      }
    }

    l.vectors.forEach((v, i) => {
      const color = forceColor(v.labelKey, r);
      const tip = arrowTip(v, (s.vec[i] ?? 0) * progress);
      arrow(ctx, v.ox, v.oy, tip.x, tip.y, color, 3);
      const horiz = Math.abs(v.dx) >= Math.abs(v.dy);
      const name = t(v.labelKey);
      const value = fmtN(v.mag);
      const al = Math.min(1, progress * 2);
      if (horiz) {
        label(ctx, name, value, v.ox, v.oy - 30, v.dx >= 0 ? 'left' : 'right', color, w, al);
      } else {
        const my = (v.oy + tip.y) / 2 - 6;
        label(ctx, name, value, v.ox + 12, my, 'left', color, w, al);
      }
    });

    // the handle on the draggable arrow's tip
    if (editable && handleVec && drag) {
      const tip = arrowTip(handleVec, (s.vec[drag.vectorIndex] ?? 0) * progress);
      ctx.fillStyle = 'rgba(4,4,12,0.92)';
      ctx.strokeStyle = r.input;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = r.input;
      ctx.fill();
    }

    if (motion && strip > 0) drawMotion(ctx, sz, r, progress);
  }

  // What the acceleration does: the body from rest at 0, 2, … 10 s, at ½ a t² on a metre axis.
  function drawMotion(
    ctx: CanvasRenderingContext2D,
    sz: SceneSize,
    r: FigureRoles,
    progress: number,
  ): void {
    if (!motion) return;
    const { w, h } = sz;
    const y0 = h - strip;
    const x0 = 14;
    const x1 = w - 14;
    const axisY = h - 26;
    ctx.strokeStyle = r.grid;
    ctx.beginPath();
    ctx.moveTo(0, y0 + 0.5);
    ctx.lineTo(w, y0 + 0.5);
    ctx.stroke();
    ctx.font = sceneFont(11);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = figure.accelMs2 ? r.text : r.textDim;
    // the sentence wraps onto a second line rather than running off a phone-width plot
    const words = (motionText || t('lab.fig.no-accel')).split(' ');
    const lines = [''];
    for (const word of words) {
      const cur = lines[lines.length - 1];
      const next = cur ? `${cur} ${word}` : word;
      if (cur && ctx.measureText(next).width > x1 - x0) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, x0, y0 + 16 + i * 13));
    const dMax = Math.max(motion.distanceM, 1);
    const ticks = niceTicks(0, dMax, 'linear', Math.max(2, Math.floor((x1 - x0) / 80)));
    const top = ticks.at(-1)! >= dMax ? ticks.at(-1)! : dMax;
    drawXAxis(ctx, x0, axisY, x1 - x0, {
      min: 0,
      max: top,
      locale,
      roles: r,
      unit: 'm',
      clipRight: w - 2,
    });
    const rgb = rgbOf(r.cool);
    motion.ghosts.forEach((g, i) => {
      if (progress < i / motion.ghosts.length) return;
      const x = x0 + (g.d / top) * (x1 - x0);
      ctx.fillStyle = `rgba(${rgb},${0.3 + (0.7 * i) / (motion.ghosts.length - 1)})`;
      ctx.beginPath();
      ctx.arc(x, axisY - 9, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    // the last ghost names its time, the first marks the start
    const last = motion.ghosts.at(-1)!;
    const lx = x0 + (last.d / top) * (x1 - x0);
    ctx.fillStyle = r.textDim;
    ctx.textAlign = lx > x1 - 30 ? 'right' : 'center';
    ctx.fillText(t('lab.fig.after-s', { s: fmtNumber(last.t, locale) }), lx, axisY - 17);
  }

  // Mount once per canvas; draw reads layout/figure but must not subscribe this effect to them.
  $effect(() => {
    const el = canvas;
    if (!el) return;
    return untrack(() => {
      const sc = mountScene(el, {
        draw,
        drawIn: !hasAnimated,
        duration: 0.9,
        onSize: (s) => {
          size = { w: s.w, h: s.h };
        },
      });
      hasAnimated = true;
      scene = sc;
      return () => {
        sc?.destroy();
        if (scene === sc) scene = null;
      };
    });
  });

  // Follow the data: retarget the arrows (tween, or snap), then repaint.
  $effect(() => {
    const l = layout;
    void figure;
    if (!l || !scene) return;
    goal = targets(l);
    if (
      !shown ||
      shown.vec.length !== goal.vec.length ||
      dragging ||
      untrack(() => prefersReducedMotion())
    ) {
      shown = { vec: [...goal.vec], acc: goal.acc };
    } else {
      chase();
    }
    scene.redraw();
  });

  // ─── the handle: pointer drag + keyboard slider ────────────────────────────────────────────
  let grab = 0; // px along the arrow between the pointer and the tip at pointerdown

  function pointerAlong(e: PointerEvent): { x: number; y: number } | null {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onDown(e: PointerEvent): void {
    if (!layout || !handleVec || !drag) return;
    const p = pointerAlong(e);
    if (!p) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    frozenScale = layout.scaleN;
    dragging = true;
    const tipNow = arrowTip(handleVec, arrowFraction(handleVec.mag, layout.scaleN));
    grab = (p.x - tipNow.x) * handleVec.dx + (p.y - tipNow.y) * handleVec.dy;
    e.preventDefault();
  }

  // pointermove can arrive faster than frames (120 Hz screens, a throttled phone): keep only the
  // latest point and apply it once per frame, so a drag costs one recompute + redraw per frame.
  let pending: { x: number; y: number } | null = null;
  let moveRaf = 0;

  function applyMove(): void {
    moveRaf = 0;
    const p = pending;
    pending = null;
    if (!p || !dragging || !layout || !handleVec || !drag || !onInput) return;
    const q = { x: p.x - handleVec.dx * grab, y: p.y - handleVec.dy * grab };
    onInput(drag.inputKey, dragToInput(handleVec, q, layout.scaleN, drag));
  }

  function onMove(e: PointerEvent): void {
    if (!dragging) return;
    pending = pointerAlong(e);
    if (pending && !moveRaf) moveRaf = requestAnimationFrame(applyMove);
  }

  function onUp(): void {
    if (moveRaf) cancelAnimationFrame(moveRaf);
    applyMove(); // the last point still lands
    dragging = false;
    frozenScale = undefined;
  }
  $effect(() => () => {
    if (moveRaf) cancelAnimationFrame(moveRaf);
  });

  function onKey(e: KeyboardEvent): void {
    if (!layout || !handleVec || !drag || !onInput) return;
    const next = nudgeInput(e.key, e.shiftKey, handleVec.mag / drag.perUnit, layout.scaleN, drag);
    if (next === null) return;
    e.preventDefault();
    onInput(drag.inputKey, next);
  }

  const handlePos = $derived(
    layout && handleVec ? arrowTip(handleVec, arrowFraction(handleVec.mag, layout.scaleN)) : null,
  );
</script>

<FigureFrame
  {title}
  ariaLabel={alt}
  provenance={provenanceText}
  assumptions={hideAssumptions ? '' : assumptionsText}
  {readouts}
  hint={editable ? t('lab.fig.drag-hint') : ''}
  {aspect}
>
  {#snippet plot()}
    <canvas bind:this={canvas} class="fd-canvas"></canvas>
  {/snippet}
  {#snippet overlay()}
    {#if editable && handlePos && handleVec && drag && layout}
      <!-- a 44 px target over the canvas handle; the Card's input stays the primary way to set the value -->
      <div
        class="fd-handle"
        role="slider"
        tabindex="0"
        aria-label={t('lab.fig.handle-aria', { name: t(handleVec.labelKey) })}
        aria-orientation={Math.abs(handleVec.dx) >= Math.abs(handleVec.dy)
          ? 'horizontal'
          : 'vertical'}
        aria-valuemin={(drag.min ?? 0) * drag.perUnit}
        aria-valuemax={layout.scaleN}
        aria-valuenow={handleVec.mag}
        aria-valuetext={fmtN(handleVec.mag)}
        style:left="{Math.min(Math.max(handlePos.x, 22), size.w - 22)}px"
        style:top="{Math.min(Math.max(handlePos.y, 22), size.h - 22)}px"
        onpointerdown={onDown}
        onpointermove={onMove}
        onpointerup={onUp}
        onpointercancel={onUp}
        onkeydown={onKey}
      ></div>
    {/if}
  {/snippet}
</FigureFrame>

<style>
  .fd-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .fd-handle {
    position: absolute;
    width: 44px;
    height: 44px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    touch-action: none;
    cursor: grab;
  }
  .fd-handle:active {
    cursor: grabbing;
  }
  .fd-handle:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }
</style>
