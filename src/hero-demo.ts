import type { CollisionShape, DisplayObject, GlRenderState, Node3D, Physics2DWorld, RigidBody2D } from '@flighthq/sdk';
import {
  addNodeChild,
  addPhysics2DBody,
  addPhysics2DCollider,
  addTextureAtlasRegion,
  appendShapeBeginFill,
  appendShapeCircle,
  appendShapeRoundRectangle,
  buildParticleCurve,
  connectSignal,
  createAmbientLight,
  createCamera3D,
  createCanvasElement,
  createCanvasRenderState,
  createDirectionalLight,
  createDisplayObject,
  createGlCanvasElement,
  createGlRenderState,
  createMesh,
  createNode3D,
  createParticleEmitter2D,
  createParticleEmitterConfig,
  createParticleEmitterState,
  createPerspectiveProjection,
  createPhysics2DCollider,
  createPhysics2DWorld,
  createQuadBatch,
  createQuaternion,
  createRandomSource,
  createScene3DLights,
  createShape,
  createTextureAtlasFromCanvas,
  createTorusKnotMeshGeometry,
  createTween,
  createTweenManager,
  createVector3,
  defaultCanvasParticleEmitter2DRenderer,
  defaultCanvasQuadBatchRenderer,
  defaultCanvasShapeCommands,
  defaultCanvasShapeRenderer,
  easeInOutQuadratic,
  getCanvasRenderStateTextureResolvers,
  invalidateNodeAppearance,
  invalidateNodeLocalTransform,
  ParticleEmitter2DKind,
  prepareScene2DRender,
  prewarmParticleEmitter2D,
  QuadBatchKind,
  registerCanvasBitmapTextureResolver,
  registerCanvasImageTextureResolver,
  registerCanvasShapeCommands,
  registerGlStandardPbrMaterial,
  registerRenderer,
  renderCanvasBackground,
  renderCanvasScene2D,
  resizeQuadBatch,
  createRigidBody2D,
  setCamera3DViewMatrix4FromLookAt,
  setDirectionalLightDirection,
  setQuaternionFromAxisAngle,
  ShapeKind,
  stepPhysics2D,
  updateParticleEmitter2D,
  updateTweens,
  VECTOR3_Y_AXIS,
  createPlasticStandardPbrMaterial,
} from '@flighthq/sdk';
import { createGlRenderTarget } from '@flighthq/render-gl';
import { presentGlScene3D } from '@flighthq/scene3d-gl/contract';

const WIDTH = 300;
const HEIGHT = 190;

interface Viewport {
  root: DisplayObject | null;
  statusLabel?: string;
  animate?: (timeMs: number, deltaMs: number) => void;
  canvas?: HTMLCanvasElement;
  render?: () => void;
  dispose?: () => void;
}

interface Example {
  id: string;
  code: string;
  build: (pixelRatio: number) => Viewport;
}

export function startHeroDemo(): void {
  const stage = document.getElementById('demo-stage');
  const source = document.getElementById('demo-source');
  if (stage === null || source === null) return;
  const sourceEl = source;
  const statEl = document.getElementById('demo-stat');

  const pixelRatio = window.devicePixelRatio || 1;
  const canvas = createCanvasElement(WIDTH, HEIGHT, pixelRatio);
  stage.appendChild(canvas);

  const state = createCanvasRenderState(canvas, {
    backgroundColor: 0x00000000,
    sceneGraphSyncPolicy: 'requiresInvalidation',
  });
  registerRenderer(state, ShapeKind, defaultCanvasShapeRenderer);
  registerCanvasShapeCommands(state, defaultCanvasShapeCommands);
  registerRenderer(state, QuadBatchKind, defaultCanvasQuadBatchRenderer);
  registerRenderer(state, ParticleEmitter2DKind, defaultCanvasParticleEmitter2DRenderer);
  const resolvers = getCanvasRenderStateTextureResolvers(state);
  registerCanvasBitmapTextureResolver(resolvers);
  registerCanvasImageTextureResolver(resolvers);

  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.demo-tab'));
  // Declared ahead of `select` and `frame`, both of which branch on it.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scene: Viewport = EXAMPLES[0].build(pixelRatio);
  sourceEl.innerHTML = EXAMPLES[0].code;
  let customCanvas: HTMLCanvasElement | null = null;

  function select(example: Example): void {
    scene.dispose?.();

    scene = example.build(pixelRatio);
    sourceEl.innerHTML = example.code;

    if (scene.canvas) {
      canvas.style.display = 'none';
      if (customCanvas && customCanvas !== scene.canvas && stage!.contains(customCanvas)) {
        stage!.removeChild(customCanvas);
      }
      customCanvas = scene.canvas;
      if (!stage!.contains(customCanvas)) stage!.appendChild(customCanvas);
      customCanvas.style.display = '';
    } else {
      canvas.style.display = '';
      if (customCanvas && stage!.contains(customCanvas)) {
        stage!.removeChild(customCanvas);
      }
      customCanvas = null;
    }

    for (const tab of tabs) {
      const active = tab.dataset.demo === example.id;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    }

    // The frame loop has stopped under reduced motion (see `frame`), so the newly built scene would
    // never be drawn. Ask for the one frame that draws it.
    if (reducedMotion) requestAnimationFrame(frame);
  }
  for (const tab of tabs) {
    const example = EXAMPLES.find((entry) => entry.id === tab.dataset.demo);
    if (example !== undefined) tab.addEventListener('click', () => select(example));
  }
  // Arrow/Home/End move between tabs, per the ARIA tabs pattern. Guarded on a non-empty `tabs` and on
  // the focused element actually being one of them: with no tabs the modulo below is `% 0`, which is
  // NaN, and `tabs[NaN].focus()` throws — and preventDefault must not swallow arrow keys pressed on
  // something in this container that is not a tab.
  document.querySelector('.demo-tabs')?.addEventListener('keydown', (event) => {
    if (!(event instanceof KeyboardEvent) || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (current === -1) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus();
    tabs[next].click();
  });

  let prev = 0;
  let frames = 0;
  let fpsAt = 0;
  let fps = 0;
  function frame(timeMs: number): void {
    const deltaMs = prev === 0 ? 16 : timeMs - prev;
    prev = timeMs;
    frames++;
    if (timeMs - fpsAt >= 500) {
      fps = Math.round((frames * 1000) / (timeMs - fpsAt));
      frames = 0;
      fpsAt = timeMs;
    }

    if (!reducedMotion) scene.animate?.(timeMs, deltaMs);

    if (scene.render) {
      scene.render();
    } else if (scene.root) {
      if (prepareScene2DRender(state, scene.root)) {
        renderCanvasBackground(state);
        renderCanvasScene2D(state, scene.root);
      }
    }

    if (statEl !== null) {
      if (scene.statusLabel !== undefined) {
        // No fps under reduced motion: the scene is drawn once and held, so a frame rate would be
        // measuring the loop that is deliberately not running.
        statEl.textContent = reducedMotion ? scene.statusLabel : `${scene.statusLabel} · ${fps} fps`;
        statEl.style.display = '';
      } else {
        statEl.style.display = 'none';
      }
    }
    // Under reduced motion the scene never changes between selections, so the loop stops after drawing
    // it. Re-scheduling to redraw an identical frame sixty times a second is the cost this preference
    // asks us to avoid; `select` requests a single frame when the visitor picks a different demo.
    if (!reducedMotion) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function createRoot(pixelRatio: number): DisplayObject {
  const root = createDisplayObject();
  root.scaleX = pixelRatio;
  root.scaleY = pixelRatio;
  invalidateNodeLocalTransform(root);
  return root;
}

function drawPlaneSprite(ctx: CanvasRenderingContext2D, size: number): void {
  const m = 0.1 * size;
  const sc = (size - 2 * m) / 20;
  const p = (x: number, y: number): [number, number] => [m + (x - 2) * sc, m + (y - 2) * sc];
  const [tip, bot, notch, left] = [p(22, 2), p(15, 22), p(11, 13), p(2, 9)];
  ctx.fillStyle = '#7ab8ff';
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1]);
  ctx.lineTo(bot[0], bot[1]);
  ctx.lineTo(notch[0], notch[1]);
  ctx.lineTo(left[0], left[1]);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#548ee8';
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1]);
  ctx.lineTo(bot[0], bot[1]);
  ctx.lineTo(notch[0], notch[1]);
  ctx.closePath();
  ctx.fill();
}

function planeAtlas(size: number): ReturnType<typeof createTextureAtlasFromCanvas> {
  const tex = document.createElement('canvas');
  tex.width = size;
  tex.height = size;
  const ctx = tex.getContext('2d');
  if (ctx !== null) drawPlaneSprite(ctx, size);
  const atlas = createTextureAtlasFromCanvas(tex);
  addTextureAtlasRegion(atlas, 0, 0, size, size);
  return atlas;
}

// ── 3D demo ──────────────────────────────────────────────────────────────────

function build3D(pixelRatio: number): Viewport {
  const glCanvas = createGlCanvasElement(WIDTH, HEIGHT, pixelRatio);

  const glState = createGlRenderState(glCanvas, {
    backgroundColor: 0x00000000,
    antialias: true,
    pixelRatio,
    contextAttributes: { alpha: true },
  });
  registerGlStandardPbrMaterial(glState);

  const pw = WIDTH * pixelRatio;
  const ph = HEIGHT * pixelRatio;
  const renderTarget = createGlRenderTarget(glState, {
    width: pw,
    height: ph,
    format: 'rgba16f',
    depth: 'depth-stencil',
    colorSpace: 'linear',
  });

  const geometry = createTorusKnotMeshGeometry(1, 0.35, 128, 32);
  const material = createPlasticStandardPbrMaterial({ baseColor: 0x3d7fffff, doubleSided: true });
  const mesh = createMesh(geometry, [material]);

  const root = createNode3D();
  addNodeChild(root, mesh);

  const camera = createCamera3D({
    projection: createPerspectiveProjection({ fovY: 45 }),
    near: 0.1,
    far: 100,
  });
  const eye = createVector3(0, 1.2, 4);
  const target = createVector3(0, 0, 0);
  const up = createVector3(0, 1, 0);
  setCamera3DViewMatrix4FromLookAt(camera, eye, target, up);

  const ambient = createAmbientLight({ intensity: 0.4 });
  const directional = createDirectionalLight({ intensity: 1.8 });
  setDirectionalLightDirection(directional, -0.4, -0.7, -1);
  const lights = createScene3DLights({ ambient, directional });

  const q = createQuaternion();
  let angle = 0;

  return {
    root: null,
    statusLabel: 'PBR torus knot',
    canvas: glCanvas,
    animate(_timeMs, deltaMs) {
      angle += deltaMs * 0.0008;
      setQuaternionFromAxisAngle(q, VECTOR3_Y_AXIS, angle);
      mesh.rotation.x = q.x;
      mesh.rotation.y = q.y;
      mesh.rotation.z = q.z;
      mesh.rotation.w = q.w;
      invalidateNodeLocalTransform(mesh);
    },
    render() {
      presentGlScene3D(glState, renderTarget, root, camera, lights);
    },
    dispose() {
      // GL state will be garbage collected with the canvas
    },
  };
}

// ── Physics demo ─────────────────────────────────────────────────────────────

function buildPhysics(pixelRatio: number): Viewport {
  const root = createRoot(pixelRatio);
  const world = createPhysics2DWorld(0, 280);

  const phMaterial = { density: 1, friction: 0.4, restitution: 0.35 };
  const bodies: RigidBody2D[] = [];
  const shapes: DisplayObject[] = [];

  // Static ground
  const ground = createRigidBody2D('static', 150, 178);
  addPhysics2DBody(world, ground);
  const groundShape: CollisionShape = { kind: 'aabb', minX: -140, minY: -4, maxX: 140, maxY: 4 };
  addPhysics2DCollider(world, ground, createPhysics2DCollider(groundShape, phMaterial));
  const groundVis = createShape();
  appendShapeBeginFill(groundVis, 0x252525);
  appendShapeRoundRectangle(groundVis, 10, 174, 280, 8, 3, 3);
  addNodeChild(root, groundVis);

  // Left wall
  const wallL = createRigidBody2D('static', 6, 95);
  addPhysics2DBody(world, wallL);
  addPhysics2DCollider(world, wallL, createPhysics2DCollider({ kind: 'aabb', minX: -6, minY: -95, maxX: 6, maxY: 95 }, phMaterial));

  // Right wall
  const wallR = createRigidBody2D('static', 294, 95);
  addPhysics2DBody(world, wallR);
  addPhysics2DCollider(world, wallR, createPhysics2DCollider({ kind: 'aabb', minX: -6, minY: -95, maxX: 6, maxY: 95 }, phMaterial));

  // Dynamic bodies — mix of circles and boxes
  const rng = createRandomSource(0x42a);
  const count = 18;
  for (let i = 0; i < count; i++) {
    const x = 40 + (i % 6) * 38 + (rng() - 0.5) * 16;
    const y = -10 - Math.floor(i / 6) * 30 + (rng() - 0.5) * 10;
    const isCircle = i % 3 !== 0;

    const body = createRigidBody2D('dynamic', x, y);
    addPhysics2DBody(world, body);
    bodies.push(body);

    const shape = createShape();
    if (isCircle) {
      const r = 6 + rng() * 5;
      const collider: CollisionShape = { kind: 'circle', x: 0, y: 0, radius: r };
      addPhysics2DCollider(world, body, createPhysics2DCollider(collider, phMaterial));
      appendShapeBeginFill(shape, 0x7ab8ff);
      appendShapeCircle(shape, 0, 0, r);
    } else {
      const hw = 6 + rng() * 5;
      const hh = 6 + rng() * 5;
      const collider: CollisionShape = { kind: 'aabb', minX: -hw, minY: -hh, maxX: hw, maxY: hh };
      addPhysics2DCollider(world, body, createPhysics2DCollider(collider, phMaterial));
      appendShapeBeginFill(shape, 0x3d7fff);
      appendShapeRoundRectangle(shape, -hw, -hh, hw * 2, hh * 2, 3, 3);
    }

    shape.x = x;
    shape.y = y;
    addNodeChild(root, shape);
    shapes.push(shape);
  }

  // Pre-step a few frames so bodies start falling visibly
  for (let i = 0; i < 30; i++) stepPhysics2D(world, 1 / 60);

  return {
    root,
    statusLabel: `${count} rigid bodies`,
    animate(_timeMs, deltaMs) {
      const dt = Math.min(deltaMs / 1000, 1 / 30);
      stepPhysics2D(world, dt);
      for (let i = 0; i < count; i++) {
        const b = bodies[i];
        const s = shapes[i];
        s.x = b.x;
        s.y = b.y;
        s.rotation = b.angle * (180 / Math.PI);
        invalidateNodeLocalTransform(s);
      }
    },
  };
}

// ── Examples ─────────────────────────────────────────────────────────────────

const EXAMPLES: Example[] = [
  {
    id: 'shapes',
    code: `<span class="cm">// Plain nodes — no globals, no hidden state.</span>
<span class="k">const</span> root = <span class="fn">createDisplayObject</span>();

<span class="k">const</span> box = <span class="fn">createShape</span>();
<span class="fn">appendShapeBeginFill</span>(box, <span class="n">0x3d7fff</span>);
<span class="fn">appendShapeRoundRectangle</span>(box, 26, 52, 86, 86, 16, 16);
<span class="fn">addNodeChild</span>(root, box);

<span class="k">const</span> dot = <span class="fn">createShape</span>();
<span class="fn">appendShapeBeginFill</span>(dot, <span class="n">0x7ab8ff</span>);
<span class="fn">appendShapeCircle</span>(dot, 208, 70, 40);
<span class="fn">addNodeChild</span>(root, dot);

<span class="cm">// One render pass, called by name.</span>
<span class="fn">prepareScene2DRender</span>(state, root);
<span class="fn">renderCanvasBackground</span>(state);
<span class="fn">renderCanvasScene2D</span>(state, root);`,
    build(pixelRatio) {
      const root = createRoot(pixelRatio);
      const box = createShape();
      appendShapeBeginFill(box, 0x3d7fff);
      appendShapeRoundRectangle(box, 26, 52, 86, 86, 16, 16);
      addNodeChild(root, box);
      const dot = createShape();
      appendShapeBeginFill(dot, 0x7ab8ff);
      appendShapeCircle(dot, 208, 70, 40);
      addNodeChild(root, dot);
      return { root };
    },
  },
  {
    id: 'tween',
    code: `<span class="cm">// Tween a property to a target with easing — you still drive the update.</span>
<span class="k">const</span> manager = <span class="fn">createTweenManager</span>();

<span class="k">const</span> box = <span class="fn">createShape</span>();
<span class="fn">appendShapeBeginFill</span>(box, <span class="n">0x3d7fff</span>);
<span class="fn">appendShapeRoundRectangle</span>(box, -34, -34, 68, 68, 14, 14);
box.y = 95;
<span class="fn">addNodeChild</span>(root, box);

<span class="k">const</span> tween = <span class="fn">createTween</span>(manager, box, 1000, { x: 232 }, { ease: easeInOutQuadratic });
<span class="fn">connectSignal</span>(tween.onUpdate, () =&gt; <span class="fn">invalidateNodeLocalTransform</span>(box));

<span class="k">function</span> frame(time, delta) {
  <span class="fn">updateTweens</span>(manager, delta);   <span class="cm">// you advance time; you render</span>
  <span class="fn">prepareScene2DRender</span>(state, root);
  <span class="fn">renderCanvasBackground</span>(state);
  <span class="fn">renderCanvasScene2D</span>(state, root);
  <span class="fn">requestAnimationFrame</span>(frame);
}`,
    build(pixelRatio) {
      const root = createRoot(pixelRatio);
      const manager = createTweenManager();
      const box = createShape();
      appendShapeBeginFill(box, 0x3d7fff);
      appendShapeRoundRectangle(box, -34, -34, 68, 68, 14, 14);
      box.x = 68;
      box.y = 95;
      addNodeChild(root, box);

      function slide(toX: number): void {
        const tween = createTween(manager, box, 1000, { x: toX }, { ease: easeInOutQuadratic });
        connectSignal(tween.onUpdate, () => invalidateNodeLocalTransform(box));
        connectSignal(tween.onComplete, () => slide(toX > 150 ? 68 : 232));
      }
      slide(232);

      return {
        root,
        animate(_timeMs, deltaMs) {
          updateTweens(manager, deltaMs);
        },
      };
    },
  },
  {
    id: 'group',
    code: `<span class="cm">// A container is just a display object with children.</span>
<span class="k">const</span> group = <span class="fn">createDisplayObject</span>();
group.x = 150;
group.y = 95;
<span class="fn">addNodeChild</span>(root, group);

<span class="k">const</span> a = <span class="fn">createShape</span>();
<span class="fn">appendShapeBeginFill</span>(a, <span class="n">0x3d7fff</span>);
<span class="fn">appendShapeRoundRectangle</span>(a, -52, -18, 42, 36, 8, 8);
<span class="fn">addNodeChild</span>(group, a);

<span class="k">const</span> b = <span class="fn">createShape</span>();
<span class="fn">appendShapeBeginFill</span>(b, <span class="n">0x7ab8ff</span>);
<span class="fn">appendShapeCircle</span>(b, 28, 0, 22);
<span class="fn">addNodeChild</span>(group, b);

<span class="k">function</span> frame(time) {
  group.rotation = time * 0.03;       <span class="cm">// degrees — the group turns, children follow</span>
  <span class="fn">invalidateNodeLocalTransform</span>(group);
  <span class="fn">prepareScene2DRender</span>(state, root);
  <span class="fn">renderCanvasBackground</span>(state);
  <span class="fn">renderCanvasScene2D</span>(state, root);
  <span class="fn">requestAnimationFrame</span>(frame);
}`,
    build(pixelRatio) {
      const root = createRoot(pixelRatio);
      const group = createDisplayObject();
      group.x = 150;
      group.y = 95;
      addNodeChild(root, group);
      const a = createShape();
      appendShapeBeginFill(a, 0x3d7fff);
      appendShapeRoundRectangle(a, -52, -18, 42, 36, 8, 8);
      addNodeChild(group, a);
      const b = createShape();
      appendShapeBeginFill(b, 0x7ab8ff);
      appendShapeCircle(b, 28, 0, 22);
      addNodeChild(group, b);
      return {
        root,
        animate(timeMs) {
          group.rotation = timeMs * 0.03;
          invalidateNodeLocalTransform(group);
        },
      };
    },
  },
  {
    id: '3d',
    code: `<span class="cm">// PBR mesh — one API for WebGL and WebGPU.</span>
<span class="k">const</span> geometry = <span class="fn">createTorusKnotMeshGeometry</span>();
<span class="k">const</span> material = <span class="fn">createPlasticStandardPbrMaterial</span>();
<span class="k">const</span> mesh = <span class="fn">createMesh</span>(geometry, [material]);

<span class="k">const</span> camera = <span class="fn">createCamera3D</span>({
  projection: <span class="fn">createPerspectiveProjection</span>({ fov: 45 })
});
<span class="fn">setCamera3DViewMatrix4FromLookAt</span>(camera, eye, target, up);

<span class="k">const</span> lights = <span class="fn">createScene3DLights</span>({
  ambient: <span class="fn">createAmbientLight</span>({ intensity: <span class="n">0.4</span> }),
  directional: <span class="fn">createDirectionalLight</span>({ intensity: <span class="n">3.5</span> }),
});

<span class="k">function</span> frame(time) {
  <span class="fn">setQuaternionFromAxisAngle</span>(q, VECTOR3_Y_AXIS, angle);
  mesh.rotation = q;              <span class="cm">// quaternion — no Euler guesswork</span>
  <span class="fn">presentGlScene3D</span>(state, target, root, camera, lights);
  <span class="fn">requestAnimationFrame</span>(frame);
}`,
    build: build3D,
  },
  {
    id: 'physics',
    code: `<span class="cm">// A 2D rigid-body world — step, collide, read positions.</span>
<span class="k">const</span> world = <span class="fn">createPhysics2DWorld</span>(<span class="n">0</span>, <span class="n">280</span>);

<span class="k">const</span> ground = <span class="fn">createRigidBody2D</span>(<span class="s">'static'</span>, <span class="n">150</span>, <span class="n">178</span>);
<span class="fn">addPhysics2DBody</span>(world, ground);
<span class="fn">addPhysics2DCollider</span>(world, ground,
  <span class="fn">createPhysics2DCollider</span>({ kind: <span class="s">'aabb'</span>, <span class="n">...</span> }, mat));

<span class="k">for</span> (<span class="k">let</span> i = 0; i &lt; <span class="n">18</span>; i++) {
  <span class="k">const</span> body = <span class="fn">createRigidBody2D</span>(<span class="s">'dynamic'</span>, x, y);
  <span class="fn">addPhysics2DBody</span>(world, body);
  <span class="fn">addPhysics2DCollider</span>(world, body,
    <span class="fn">createPhysics2DCollider</span>(shape, mat));
}

<span class="k">function</span> frame(time, delta) {
  <span class="fn">stepPhysics2D</span>(world, delta);
  <span class="k">for</span> (<span class="k">let</span> i = 0; i &lt; count; i++) {
    shapes[i].x = bodies[i].x;
    shapes[i].y = bodies[i].y;
    <span class="fn">invalidateNodeLocalTransform</span>(shapes[i]);
  }
}`,
    build: buildPhysics,
  },
  {
    id: 'batch',
    code: `<span class="cm">// One node holds hundreds of sprites in a single batch.</span>
<span class="k">const</span> batch = <span class="fn">createQuadBatch</span>();
batch.data.atlas = atlas;             <span class="cm">// shared texture</span>
<span class="fn">resizeQuadBatch</span>(batch, count);      <span class="cm">// grow the instance buffer</span>

<span class="k">function</span> frame(time) {
  <span class="k">const</span> xy = batch.data.transforms;  <span class="cm">// flat [x, y] per instance</span>
  <span class="k">for</span> (<span class="k">let</span> i = 0; i &lt; count; i++) {
    xy[i * 2]     = px[i];            <span class="cm">// move each sprite</span>
    xy[i * 2 + 1] = py[i];
  }
  <span class="fn">invalidateNodeAppearance</span>(batch);
  <span class="fn">prepareScene2DRender</span>(state, batch);
  <span class="fn">renderCanvasBackground</span>(state);
  <span class="fn">renderCanvasScene2D</span>(state, batch);   <span class="cm">// one batched draw</span>
  <span class="fn">requestAnimationFrame</span>(frame);
}`,
    build(pixelRatio) {
      const COUNT = 450;
      const SIZE = 22;
      const atlas = planeAtlas(SIZE);

      const batch = createQuadBatch();
      batch.data.atlas = atlas;
      batch.scaleX = pixelRatio;
      batch.scaleY = pixelRatio;
      resizeQuadBatch(batch, COUNT);

      const px = new Float64Array(COUNT);
      const py = new Float64Array(COUNT);
      const vx = new Float64Array(COUNT);
      const vy = new Float64Array(COUNT);
      for (let i = 0; i < COUNT; i++) {
        px[i] = Math.random() * WIDTH;
        py[i] = Math.random() * HEIGHT;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.4 + Math.random() * 1.2;
        vx[i] = Math.cos(angle) * speed;
        vy[i] = Math.sin(angle) * speed;
      }

      return {
        root: batch,
        statusLabel: `${COUNT} planes`,
        animate() {
          const xy = batch.data.transforms;
          for (let i = 0; i < COUNT; i++) {
            let x = px[i] + vx[i];
            let y = py[i] + vy[i];
            if (x < -SIZE) x = WIDTH;
            else if (x > WIDTH) x = -SIZE;
            if (y < -SIZE) y = HEIGHT;
            else if (y > HEIGHT) y = -SIZE;
            px[i] = x;
            py[i] = y;
            xy[i * 2] = x;
            xy[i * 2 + 1] = y;
          }
          invalidateNodeAppearance(batch);
        },
      };
    },
  },
  {
    id: 'particles',
    code: `<span class="cm">// An emitter spawns, ages, and recycles particles for you.</span>
<span class="k">const</span> emitter = <span class="fn">createParticleEmitter2D</span>();
emitter.data.atlas = atlas;

<span class="k">const</span> config = <span class="fn">createParticleEmitterConfig</span>({
  spawnRate: 22,
  lifetimeMin: 1.4, lifetimeMax: 2.8,
  speedMin: 36, speedMax: 78,
  directionY: -1, spread: 0.8,
  alphaCurve, scaleMin: 0.55, scaleMax: 1.25,
});

<span class="k">function</span> frame(time, delta) {
  <span class="fn">updateParticleEmitter2D</span>(emitter, sim, config, delta);
  <span class="fn">invalidateNodeAppearance</span>(emitter);
  <span class="fn">prepareScene2DRender</span>(state, emitter);
  <span class="fn">renderCanvasBackground</span>(state);
  <span class="fn">renderCanvasScene2D</span>(state, emitter);
  <span class="fn">requestAnimationFrame</span>(frame);
}`,
    build(pixelRatio) {
      const atlas = planeAtlas(20);
      const emitter = createParticleEmitter2D();
      emitter.data.atlas = atlas;
      emitter.x = (WIDTH / 2) * pixelRatio;
      emitter.y = HEIGHT * pixelRatio;
      invalidateNodeLocalTransform(emitter);

      const alphaCurve = buildParticleCurve((t) => Math.sin(Math.PI * t));
      const config = createParticleEmitterConfig({
        worldSpace: true,
        emitterShape: 'point',
        spawnRate: 22,
        lifetimeMin: 1.4,
        lifetimeMax: 2.8,
        speedMin: 36 * pixelRatio,
        speedMax: 78 * pixelRatio,
        directionX: 0,
        directionY: -1,
        spread: 0.8,
        alphaCurve,
        scaleMin: 0.55,
        scaleMax: 1.25,
        maxParticles: 160,
      });

      const sim = createParticleEmitterState(createRandomSource(0x71a));
      prewarmParticleEmitter2D(emitter, sim, config, config.lifetimeMax, 1 / 60);
      invalidateNodeAppearance(emitter);

      return {
        root: emitter,
        statusLabel: 'particle emitter',
        animate(_timeMs, deltaMs) {
          updateParticleEmitter2D(emitter, sim, config, deltaMs / 1000);
          invalidateNodeAppearance(emitter);
        },
      };
    },
  },
];
