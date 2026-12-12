<!--
  WingedReturnScene — the /fly winged return (W12, STS-1 first): the deorbit burn, the entry with
  its roll reversals, the turn onto final, the steep approach, the flare, touchdown and the rollout
  (three/fly-winged-return-scene.ts). Self-clocked in compressed scene time with the MET on the HUD
  ("~" except at the flown touchdown); Skip (or the end) fires `onComplete`, and /fly shows the
  landing card.

  Owns its renderer + container, like DeployScene.
-->
<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import * as THREE from 'three';
  import * as m from '$lib/paraglide/messages';
  import { base } from '$app/paths';
  import { createAscentRenderer, type AscentRenderer } from '$lib/three/ascent-renderer';
  import { createAnimateLoop, type AnimateLoop } from '$lib/three/animate-loop';
  import { page } from '$app/state';
  import { resolveQualitySync } from '$lib/quality/quality-tier';
  import {
    beatsFor,
    createFlyWinged,
    metIsEstimate,
    reversalAt,
    type FlyWinged,
    type WingedBeat,
    type WingedPose,
  } from '$lib/three/fly-winged-return-scene';
  import { formatGet } from '$lib/fly/return-profile';
  import type { WingedProfile } from '$lib/fly/winged-profile';
  import { orbiterLook } from '$lib/three/showcase/orbiter-stance';
  import ShotCaption from '$lib/components/ShotCaption.svelte';
  import { wingedCaption } from '$lib/fly/shot-captions';

  interface Props {
    profile: WingedProfile;
    missionName: string;
    /** The flight's launch date (ISO): the orbiter's era (Columbia's SILTS pod from 1986). */
    launchDate?: string;
    hudHidden?: boolean;
    onComplete?: () => void;
  }
  let { profile, missionName, launchDate, hudHidden = false, onComplete }: Props = $props();

  let container: HTMLDivElement;
  let ar: AscentRenderer | undefined;
  let scene: FlyWinged | undefined;
  let loop: AnimateLoop | undefined;
  let t = $state(0);
  let end = $state(100);
  let playing = $state(true);
  let finished = false;
  let pose = $state<WingedPose | null>(null);
  // The corner view (CSS px from the stage's top-left), up while the shot has one.
  let inset = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let view = $state<'chase' | 'cockpit' | 'ground'>('chase');
  let insetView = $state<'chase' | 'cockpit' | null>(null);

  // The X-37B's approach, airspeed and engine burn are not published (W12, operator 2026-11-27):
  // its HUD names the beats without the Shuttle's figures, and every time on it is "~".
  const x37b = $derived(profile.vehicle === 'x37b');
  // Buran fired its ODU, not OMS engines: the plain deorbit label.
  const notOms = $derived(profile.vehicle !== 'orbiter');
  const beatLabel: Record<WingedBeat, () => string> = {
    deorbit: () => (notOms ? m.fly_winged_beat_deorbit_plain() : m.fly_winged_beat_deorbit()),
    coast: m.fly_winged_beat_coast,
    entry: () => (x37b ? m.fly_winged_beat_entry_plain() : m.fly_winged_beat_entry()),
    reversal: () =>
      m.fly_winged_beat_reversal({
        // "about" Mach 18.5 and so on: a secondary source, so the HUD says "~"
        mach: `~${profile.entry.reversalsMach[Math.max(0, reversalAt(t, profile))] ?? ''}`,
      }),
    taem: m.fly_winged_beat_taem,
    hac: m.fly_winged_beat_hac,
    // the press kit's plan: the flown glideslope was not found
    final: () =>
      x37b
        ? m.fly_winged_beat_final_plain()
        : m.fly_winged_beat_final({ deg: `~${profile.approach.outerGlideDeg}` }),
    preflare: m.fly_winged_beat_preflare,
    gear: m.fly_winged_beat_gear,
    touchdown: () =>
      profile.touchdown.keas === undefined
        ? m.fly_winged_beat_touchdown_plain()
        : m.fly_winged_beat_touchdown({ keas: String(profile.touchdown.keas) }),
    nose: m.fly_winged_beat_nose,
    rollout: m.fly_winged_beat_rollout,
  };
  const metText = $derived(
    pose ? `${x37b || metIsEstimate(pose.t) ? '~' : ''}${formatGet(pose.met)}` : '',
  );
  const progressPct = $derived(Math.min(100, (t / end) * 100));
  const fade = $derived(Math.max(0, Math.min(1, (t - (end - 1.5)) / 1.5)));

  function finish() {
    if (finished) return;
    finished = true;
    onComplete?.();
  }

  onMount(() => {
    let unmounted = false;
    let stop: (() => void) | undefined;
    // The orbiter and the runway load on demand: /fly's first load stays free of them.
    void Promise.all([
      import('$lib/three/showcase/winged'),
      import('$lib/three/showcase/runway'),
    ]).then(([winged, runwayMod]) => {
      if (unmounted) return;
      const look = orbiterLook(profile.orbiter, launchDate);
      stop = start(
        profile.vehicle === 'x37b'
          ? winged.SHOWCASE.x37b.build()
          : profile.vehicle === 'buran'
            ? winged.buildBuranFlying()
            : winged.buildOrbiterOpenable(look.variant, look.silts),
        runwayMod.buildRunway(profile.runway),
      );
    });
    return () => {
      unmounted = true;
      stop?.();
    };
  });

  function start(orbiter: THREE.Group, runway: THREE.Group): () => void {
    scene = createFlyWinged(
      profile,
      { orbiter, runway },
      { earthTextureUrl: `${base}/textures/2k_earth_daymap.jpg` },
    );
    end = scene.end;
    const aspectOf = () => container.clientWidth / Math.max(1, container.clientHeight);
    const sceneRef = scene;
    ar = createAscentRenderer(
      container,
      {
        scene: sceneRef.scene,
        camera: sceneRef.camera,
        setAspect: (a: number) => {
          sceneRef.camera.aspect = a;
          sceneRef.camera.updateProjectionMatrix();
        },
      } as unknown as Parameters<typeof createAscentRenderer>[1],
      { iblEnabled: resolveQualitySync(page.url).iblEnabled },
    );
    // Top right, under the clock: a 16:10 window, a third of the width (wider on a phone, and
    // lower, under the shot caption that spans the phone's width).
    const insetRect = () => {
      const cw = container.clientWidth;
      const w = Math.round(Math.min(340, Math.max(150, cw * (cw < 600 ? 0.42 : 0.28))));
      return { x: cw - w - 16, y: cw < 600 ? 128 : 86, w, h: Math.round(w * 0.625) };
    };
    const apply = () => {
      const r = insetRect();
      pose = sceneRef.update(t, aspectOf(), r.w / r.h);
      inset = sceneRef.shot?.inset ? r : null;
      view = sceneRef.shot?.view ?? 'chase';
      insetView = sceneRef.shot?.inset?.view ?? null;
    };
    const draw = () =>
      ar?.render(
        inset
          ? { scene: sceneRef.scene, camera: sceneRef.insetCamera, rect: inset, sameScene: true }
          : null,
      );
    apply();
    // Debug-only seek for screenshots: the pose is a pure function of t, so a jump is exact.
    const dbg = import.meta.env.DEV || new URLSearchParams(location.search).get('debug') === '1';
    const w = window as unknown as Record<string, unknown>;
    if (dbg) {
      w.__flyWingedT = (v: number) => {
        playing = false;
        t = Math.max(0, Math.min(end, v));
        apply();
        draw();
      };
      w.__flyWingedDuration = () => end;
    }
    loop = createAnimateLoop({
      onFrame: ({ dt }) => {
        if (playing) {
          t = Math.min(end, t + dt);
          if (t >= end) finish();
        }
        apply();
        draw();
      },
      // The scene's clock is what the visitor came to watch, not a passive drift: reduced motion
      // must not freeze it on the first frame (the coast does the same).
      reducedMotion: () => false,
    });
    // The first frame is drawn only once every program it can need is linked (RFC-042).
    void ar!
      .warm()
      .then(
        (r) =>
          (warmNote = `${r.mode} ${r.programsAfter - r.programsBefore} ${Math.round(r.ms)}ms${r.timedOut ? ' capped' : ''}`),
        () => (warmNote = 'failed'),
      )
      .finally(() => {
        if (gone) return;
        painted = true;
        loop?.start();
      });
    const onResize = () => ar?.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      delete w.__flyWingedT;
      delete w.__flyWingedDuration;
    };
  }

  /** Transparent until the warm-up has linked every program (RFC-042). */
  let painted = $state(false);
  /** The warm-up's outcome (data-warm), for the debug tab and the e2e guard. */
  let warmNote = $state('pending');
  let gone = false;

  onDestroy(() => {
    gone = true;
    loop?.cleanup();
    scene?.dispose();
    ar?.dispose();
  });
</script>

<div
  class="winged"
  class:hud-hidden={hudHidden}
  data-testid="winged-scene"
  role="region"
  aria-label={m.fly_winged_title()}
>
  <div class="stage" class:unpainted={!painted} data-warm={warmNote} bind:this={container}></div>
  <div class="scrim" aria-hidden="true"></div>
  {#if inset}<div
      class="inset-frame"
      data-testid="winged-inset"
      style="left:{inset.x}px;top:{inset.y}px;width:{inset.w}px;height:{inset.h}px"
      aria-hidden="true"
    ></div>
    <div
      class="inset-caption"
      style="left:{inset.x}px;top:{inset.y + inset.h + 4}px;width:{inset.w}px"
    >
      <ShotCaption caption={insetView ? wingedCaption(profile.vehicle, insetView) : null} />
    </div>{/if}
  <div class="caption"><ShotCaption caption={wingedCaption(profile.vehicle, view)} /></div>
  <div class="blackout" style="opacity:{fade}" aria-hidden="true"></div>
  <div class="header">
    <div class="mission">
      {missionName}{profile.flight !== missionName ? ` · ${profile.flight}` : ''}
    </div>
    <div class="sub"><span class="live-dot"></span>{m.fly_winged_title()}</div>
    {#if x37b}<div class="note" data-testid="winged-note">
        {m.fly_winged_estimated_track()}
      </div>{/if}
  </div>
  <div class="clock">
    <span class="met-label">{m.fly_hud_met()}</span><span class="met" data-testid="winged-met"
      >{metText}</span
    >
    <span class="compressed">{m.fly_return_compressed()}</span>
  </div>
  {#if pose}
    <div class="beat-label" data-testid="winged-beat" data-beat={pose.beat} aria-live="polite">
      {beatLabel[pose.beat]()}
    </div>
  {/if}
  <div class="timeline" aria-hidden="true">
    <div class="track"><div class="fill" style="width:{progressPct}%"></div></div>
    {#each beatsFor() as b (b.id)}
      <span class="tick" style="left:{(b.t / end) * 100}%"></span>
    {/each}
  </div>
  <button class="skip" onclick={finish} data-testid="winged-skip">{m.fly_return_skip()} →</button>
</div>

<style>
  .stage.unpainted {
    opacity: 0;
  }
  .winged {
    position: fixed;
    inset: 0;
    background: #000;
    color: #eaf2ff;
    font-family: var(--font-mono, 'Space Mono', monospace);
    z-index: 200;
  }
  .stage {
    position: absolute;
    inset: 0;
  }
  .scrim {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      linear-gradient(180deg, rgba(3, 6, 14, 0.62) 0px, transparent 150px),
      linear-gradient(0deg, rgba(3, 6, 14, 0.62) 0px, transparent 130px);
  }
  .blackout {
    position: absolute;
    inset: 0;
    background: #000;
    pointer-events: none;
  }
  .winged.hud-hidden .header,
  .winged.hud-hidden .timeline {
    opacity: 0;
  }
  .header {
    position: absolute;
    top: 18px;
    left: 22px;
    transition: opacity 0.3s ease;
  }
  .mission {
    font-size: 13px;
    letter-spacing: 3px;
    text-transform: uppercase;
  }
  .sub {
    margin-top: 4px;
    font-size: 11px;
    letter-spacing: 2px;
    color: #9fc6ff;
    text-transform: uppercase;
  }
  .note {
    margin-top: 6px;
    max-width: 260px;
    font-size: 10px;
    letter-spacing: 1px;
    line-height: 1.4;
    color: #b8c4d6;
  }
  .inset-frame {
    position: absolute;
    box-sizing: border-box;
    border: 1px solid rgba(220, 232, 255, 0.55);
    border-radius: 3px;
    box-shadow: 0 2px 14px rgba(0, 0, 0, 0.45);
    pointer-events: none;
  }
  /* Which camera this is: scene content, so it stays when the HUD is hidden. */
  .caption {
    position: absolute;
    top: 18px;
    left: 50%;
    transform: translateX(-50%);
    width: min(520px, calc(100vw - 32px));
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  .inset-caption {
    position: absolute;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  .hud-hidden .inset-frame {
    display: none;
  }
  .live-dot {
    display: inline-block;
    width: 6px;
    height: 6px;
    margin-right: 8px;
    border-radius: 50%;
    background: #6fd6ff;
  }
  .clock {
    position: absolute;
    top: 18px;
    right: 22px;
    text-align: right;
    transition: opacity 0.3s ease;
  }
  .met-label {
    margin-right: 8px;
    font-size: 11px;
    letter-spacing: 2px;
    color: #9fc6ff;
  }
  .met {
    font-size: 22px;
    letter-spacing: 2px;
    font-variant-numeric: tabular-nums;
  }
  .compressed {
    display: block;
    margin-top: 4px;
    font-size: 10px;
    letter-spacing: 2px;
    color: #f0d8bf;
  }
  .beat-label {
    position: absolute;
    left: 50%;
    bottom: 54px;
    transform: translateX(-50%);
    max-width: 90vw;
    text-align: center;
    font-size: 13px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: #f4f8ff;
    text-shadow: 0 0 8px rgba(0, 0, 0, 0.9);
  }
  .timeline {
    position: absolute;
    left: 22px;
    right: 22px;
    bottom: 30px;
    height: 10px;
    transition: opacity 0.3s ease;
  }
  .track {
    position: absolute;
    left: 0;
    right: 0;
    top: 4px;
    height: 2px;
    background: rgba(159, 198, 255, 0.25);
  }
  .fill {
    height: 100%;
    background: #6fd6ff;
  }
  .tick {
    position: absolute;
    top: 1px;
    width: 1px;
    height: 8px;
    background: rgba(159, 198, 255, 0.55);
  }
  .skip {
    position: absolute;
    right: 22px;
    bottom: 52px;
    font-family: inherit;
    font-size: 12px;
    letter-spacing: 2px;
    color: #f0d8bf;
    background: rgba(10, 20, 34, 0.85);
    border: 1px solid rgba(216, 168, 130, 0.5);
    border-radius: 5px;
    padding: 8px 14px;
    cursor: pointer;
  }
  .skip:hover {
    background: rgba(216, 168, 130, 0.25);
    color: #fff;
  }
  @media (max-width: 640px) {
    .caption {
      top: 64px;
    }
    .met {
      font-size: 17px;
    }
    .beat-label {
      bottom: 120px;
    }
    .skip {
      bottom: 84px;
    }
  }
</style>
