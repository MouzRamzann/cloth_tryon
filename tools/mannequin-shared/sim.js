// Lookbook 3D mannequin review page (teardown kit). The mannequin is the app's own module
// (src/lib/mannequin3d), posed by one input: the body config at time t. The film is a pure
// function of t; the live page drives the same stage from buttons and falls back to the film's
// script as an auto tour after 25 s without input.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import {
  BUILD_OPTIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  HEIGHT_OPTIONS,
  HEIGHT_SCALE,
  PRESENTATION_OPTIONS,
  SKIN_TONES,
  toSpecBody,
} from '../../src/lib/body';
import { blendMeasurements, bodyMetrics, measurements } from '../../src/lib/mannequin3d/body3d';
import { createMannequin, poseFor } from '../../src/lib/mannequin3d/mannequin';

export const W = 1600;
export const H = 900;
const C = {
  bg: '#E8DED1',
  floor: '#E2D5C3',
  ink: '#1B1814',
  mute: '#7A6F64',
  line: '#D5C8B8',
  panel: 'rgba(251,248,243,.94)',
  accent: '#A8532F',
};
const D2R = Math.PI / 180;
const MORPH = 0.8;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (x) => {
  const k = clamp(x, 0, 1);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};

// ------------------------------------------------------------------ the script (one input: t)
export const START = {
  presentation: 'woman',
  build: 'average',
  height: 'average height',
  skinTone: 'light-brown',
  hairStyle: 'wavy',
  hairColor: 'dark-brown',
};
export const VIEWS = {
  front: { az: 0, el: 4, d: 5.3 },
  three: { az: 28, el: 6, d: 5.3 },
  side: { az: 90, el: 4, d: 5.3 },
  back: { az: 180, el: 6, d: 5.3 },
  face: { az: 22, el: 2, d: 1.5, ty: 1.58 },
};
export const SCRIPT = [
  { t: 0, set: {}, view: 'three', note: 'Woman · average' },
  { t: 3, set: { build: 'slim' }, note: 'Build: slim' },
  { t: 6, set: { build: 'curvy' }, note: 'Build: curvy' },
  { t: 9, set: { build: 'broad' }, note: 'Build: broad' },
  {
    t: 12,
    set: {
      presentation: 'man',
      build: 'average',
      hairStyle: 'crop',
      hairColor: 'black',
      skinTone: 'brown',
    },
    note: 'Man · average',
  },
  { t: 15, set: { build: 'broad' }, note: 'Build: broad' },
  {
    t: 18,
    set: { presentation: 'person', build: 'curvy', hairStyle: 'curly', skinTone: 'fair' },
    note: 'Person · curvy',
  },
  { t: 21, set: {}, view: 'side', note: 'Side view' },
  {
    t: 24,
    set: { hairStyle: 'long', hairColor: 'blonde' },
    view: 'back',
    note: 'Long hair from behind',
  },
  { t: 27, set: { height: 'tall' }, view: 'three', note: 'Height: tall' },
  { t: 30, set: { height: 'short' }, note: 'Height: short' },
  {
    t: 33,
    set: {
      presentation: 'woman',
      build: 'average',
      height: 'average height',
      skinTone: 'deep-brown',
      hairStyle: 'wavy',
      hairColor: 'auburn',
    },
    view: 'face',
    note: 'Head and hair',
  },
  { t: 37, set: {}, view: 'front', note: 'Front' },
];
export const DURATION = 41;

const cfgAt = (t) => {
  let cfg = { ...START };
  let prev = cfg;
  let since = -99;
  for (const b of SCRIPT) {
    if (b.t > t) break;
    prev = cfg;
    cfg = { ...cfg, ...b.set };
    since = b.t;
  }
  return { cfg, prev, since };
};
const viewAt = (t) => {
  let v = 'three';
  let p = 'three';
  let since = -99;
  for (const b of SCRIPT) {
    if (b.t > t) break;
    if (b.view) {
      p = v;
      v = b.view;
      since = b.t;
    }
  }
  return { v, p, since };
};

/** Pose with a smooth morph from the previous config. */
export function morphPose(prev, cfg, k) {
  const a = poseFor(prev);
  const b = poseFor(cfg);
  const e = ease(k);
  const sameShape = prev.presentation === cfg.presentation || e >= 1;
  return {
    ...b,
    presentation: e < 0.5 ? a.presentation : b.presentation,
    m: blendMeasurements(a.m, b.m, e),
    heightScale: a.heightScale + (b.heightScale - a.heightScale) * e,
    skin: '#' + new THREE.Color(a.skin).lerp(new THREE.Color(b.skin), e).getHexString(),
    hairStyle: e < 0.5 ? a.hairStyle : b.hairStyle,
    hairColor:
      '#' + new THREE.Color(a.hairColor).lerp(new THREE.Color(b.hairColor), e).getHexString(),
    _same: sameShape,
  };
}

export function filmState(t) {
  const { cfg, prev, since } = cfgAt(t);
  const { v, p, since: vs } = viewAt(t);
  const vk = ease((t - vs) / 1.2);
  const A = VIEWS[p];
  const B = VIEWS[v];
  const cam = {
    az: (A.az + (B.az - A.az) * vk) * D2R + Math.sin(t * 0.35) * 0.18,
    el: (A.el + (B.el - A.el) * vk) * D2R,
    d: A.d + (B.d - A.d) * vk,
    ty: (A.ty ?? 0.9) + ((B.ty ?? 0.9) - (A.ty ?? 0.9)) * vk,
  };
  const beat = [...SCRIPT].reverse().find((b) => b.t <= t);
  return {
    cfg,
    pose: morphPose(prev, cfg, (t - since) / MORPH),
    cam,
    changed: Object.keys(beat?.set ?? {}),
    changedAt: since,
    note: beat?.note ?? '',
    t,
  };
}

// ------------------------------------------------------------------ the stage
export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.bg);
  scene.fog = new THREE.Fog(C.bg, 7, 16);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pm.dispose();

  const camera = new THREE.PerspectiveCamera(28, W / H, 0.05, 60);
  const sun = new THREE.DirectionalLight('#fff4e6', 2.2);
  sun.position.set(-2.2, 4.5, 3.2);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -1.4,
    right: 1.4,
    top: 2.2,
    bottom: -0.4,
    near: 0.5,
    far: 12,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 8;
  sun.shadow.blurSamples = 16;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight('#fffaf2', '#cdb9a0', 0.7));
  const rim = new THREE.DirectionalLight('#ffe9d6', 0.8);
  rim.position.set(2.5, 2.6, -3);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(30, 64),
    new THREE.MeshStandardMaterial({ color: C.floor, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.44, 0.03, 72),
    new THREE.MeshStandardMaterial({ color: '#EFE6DA', roughness: 0.8 }),
  );
  plinth.position.y = 0.015;
  plinth.receiveShadow = true;
  scene.add(plinth);

  const mannequin = createMannequin();
  mannequin.root.position.y = 0.03;
  scene.add(mannequin.root);

  const size = { w: W, h: H };
  const resize = (w, h, pr) => {
    size.w = w;
    size.h = h;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const frame = (state) => {
    mannequin.update(state.pose);
    const { az, el, d, ty } = state.cam;
    camera.position.set(
      d * Math.cos(el) * Math.sin(az),
      ty + d * Math.sin(el),
      d * Math.cos(el) * Math.cos(az),
    );
    camera.lookAt(0, ty, 0);
    renderer.render(scene, camera);
  };
  return { renderer, scene, camera, mannequin, resize, frame, size };
}

// ------------------------------------------------------------------ the console
const CSS = `
#app{font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ui{position:absolute;inset:0;pointer-events:none}
.p{position:absolute;background:${C.panel};border:1px solid ${C.line};border-radius:10px;box-shadow:0 4px 18px rgba(90,60,30,.08);padding:16px 18px}
.k{font:700 11px 'JetBrains Mono',monospace;letter-spacing:1.6px;color:${C.mute};text-transform:uppercase;display:flex;align-items:center;gap:8px;margin:14px 0 8px}
.k:first-child{margin-top:0}
.k i{display:block;width:3px;height:12px;background:${C.line};transition:background .2s}
.k.on{color:${C.accent}}.k.on i{background:${C.accent}}
.row{display:flex;flex-wrap:wrap;gap:6px}
.b{pointer-events:auto;cursor:pointer;height:30px;padding:0 12px;border-radius:15px;border:1px solid ${C.line};background:#fffdf9;font:600 13px Inter,sans-serif;color:${C.ink};display:flex;align-items:center}
.b.sel{background:${C.ink};color:#fbf8f3;border-color:${C.ink}}
.sw{pointer-events:auto;cursor:pointer;width:28px;height:28px;border-radius:50%;border:2px solid transparent;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.sw.sel{border-color:${C.ink}}
.m{display:grid;grid-template-columns:96px 1fr 70px;align-items:center;gap:10px;margin:9px 0;font:500 14px Inter,sans-serif}
.m .bar{height:6px;border-radius:3px;background:#efe6da;overflow:hidden}
.m .bar i{display:block;height:6px;background:${C.mute};transition:width .25s}
.m.on .bar i{background:${C.accent}}.m.on b{color:${C.accent}}
.m b{font:700 15px 'JetBrains Mono',monospace;text-align:right}
pre{margin:0;font:500 12px/1.55 'JetBrains Mono',monospace;color:${C.ink};white-space:pre-wrap}
.title{position:absolute;left:40px;top:30px}
.title small{font:700 12px 'JetBrains Mono',monospace;letter-spacing:2px;color:${C.accent}}
.title h1{margin:6px 0 2px;font:700 38px Inter,sans-serif;letter-spacing:-.6px}
.title p{margin:0;font:500 15px Inter,sans-serif;color:${C.mute}}
.note{position:absolute;left:50%;bottom:86px;transform:translateX(-50%);font:600 15px Inter,sans-serif;background:${C.panel};border:1px solid ${C.line};border-radius:18px;padding:8px 16px;white-space:nowrap}
.note i{display:inline-block;width:7px;height:7px;border-radius:50%;background:${C.accent};margin-right:8px}
.views{position:absolute;left:50%;bottom:30px;transform:translateX(-50%);display:flex;gap:6px}
.chip{position:absolute;right:40px;top:40px;pointer-events:auto;cursor:pointer;font:700 11px 'JetBrains Mono',monospace;letter-spacing:1.4px;padding:7px 12px;border-radius:14px;border:1px solid ${C.line};background:${C.panel}}
.chip i{display:inline-block;width:7px;height:7px;border-radius:50%;background:${C.accent};margin-right:7px}
`;

const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};

const GROUPS = [
  {
    key: 'presentation',
    label: 'Presentation',
    opts: PRESENTATION_OPTIONS.map((o) => ({ id: o.id, label: o.label })),
  },
  { key: 'build', label: 'Build', opts: BUILD_OPTIONS.map((o) => ({ id: o.id, label: o.label })) },
  {
    key: 'height',
    label: 'Height',
    opts: HEIGHT_OPTIONS.map((o) => ({ id: o.id, label: o.label })),
  },
  {
    key: 'skinTone',
    label: 'Skin tone',
    swatch: true,
    opts: SKIN_TONES.map((o) => ({ id: o.id, label: o.label, hex: o.hex })),
  },
  { key: 'hairStyle', label: 'Hair', opts: HAIR_STYLES.map((o) => ({ id: o.id, label: o.name })) },
  {
    key: 'hairColor',
    label: 'Hair colour',
    swatch: true,
    opts: HAIR_COLORS.map((o) => ({ id: o.id, label: o.label, hex: o.hex })),
  },
];
const ROWS = [
  { key: 'stature', label: 'Stature', unit: 'm', range: [1.5, 1.9], fmt: (v) => v.toFixed(2) },
  {
    key: 'shoulderWidth',
    label: 'Shoulders',
    unit: 'cm',
    range: [30, 50],
    fmt: (v) => (v * 100).toFixed(0),
  },
  { key: 'chest', label: 'Chest', unit: 'cm', range: [70, 120], fmt: (v) => (v * 100).toFixed(0) },
  { key: 'waist', label: 'Waist', unit: 'cm', range: [55, 110], fmt: (v) => (v * 100).toFixed(0) },
  { key: 'hip', label: 'Hips', unit: 'cm', range: [70, 125], fmt: (v) => (v * 100).toFixed(0) },
];
const ROW_FOR = {
  build: ['shoulderWidth', 'chest', 'waist', 'hip'],
  presentation: ['shoulderWidth', 'chest', 'waist', 'hip'],
  height: ['stature'],
};

export function createConsole(app, { onPick, onView, interactive }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const ui = el(`<div class="ui"></div>`);
  app.appendChild(ui);
  ui.appendChild(
    el(
      `<div class="title"><small>LOOKBOOK · 3D MANNEQUIN</small><h1>Body builder</h1><p>Generated in code from the body measurements</p></div>`,
    ),
  );

  const left = el(`<div class="p" style="left:40px;top:150px;width:300px"></div>`);
  ui.appendChild(left);
  const groupEls = {};
  for (const g of GROUPS) {
    const k = el(`<div class="k"><i></i>${g.label}</div>`);
    const row = el(`<div class="row"></div>`);
    const items = {};
    for (const o of g.opts) {
      const b = g.swatch
        ? el(`<div class="sw" title="${o.label}" style="background:${o.hex}"></div>`)
        : el(`<div class="b">${o.label}</div>`);
      if (interactive)
        b.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          onPick(g.key, o.id);
        });
      row.appendChild(b);
      items[o.id] = b;
    }
    left.appendChild(k);
    left.appendChild(row);
    groupEls[g.key] = { k, items };
  }

  const right = el(`<div class="p" style="left:1240px;top:150px;width:320px"></div>`);
  ui.appendChild(right);
  right.appendChild(el(`<div class="k"><i></i>Measurements</div>`));
  const rowEls = {};
  for (const r of ROWS) {
    const n = el(
      `<div class="m"><span>${r.label}</span><div class="bar"><i></i></div><b></b></div>`,
    );
    right.appendChild(n);
    rowEls[r.key] = n;
  }
  right.appendChild(el(`<div class="k"><i></i>Spec · body</div>`));
  const pre = el(`<pre></pre>`);
  right.appendChild(pre);

  const views = el(`<div class="views"></div>`);
  ui.appendChild(views);
  const viewEls = {};
  for (const [id, label] of [
    ['front', 'Front'],
    ['three', '¾'],
    ['side', 'Side'],
    ['back', 'Back'],
    ['face', 'Head'],
  ]) {
    const b = el(`<div class="b">${label}</div>`);
    if (interactive)
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        onView(id);
      });
    views.appendChild(b);
    viewEls[id] = b;
  }
  const note = el(`<div class="note"><i></i><span></span></div>`);
  ui.appendChild(note);

  let lastSpec = '';
  return {
    root: ui,
    chip: (text) => {
      let c = ui.querySelector('.chip');
      if (!c) {
        c = el(`<div class="chip"><i></i><span></span></div>`);
        ui.appendChild(c);
      }
      c.querySelector('span').textContent = text;
      return c;
    },
    update(s) {
      const fresh = s.t - s.changedAt < 1.4;
      for (const g of GROUPS) {
        const ge = groupEls[g.key];
        ge.k.classList.toggle('on', fresh && s.changed.includes(g.key));
        for (const [id, b] of Object.entries(ge.items))
          b.classList.toggle('sel', s.cfg[g.key] === id);
      }
      const met = bodyMetrics(s.pose.m);
      const hs = s.pose.heightScale;
      const ws = 1 + (hs - 1) * 0.35;
      const vals = {
        stature: met.stature * hs,
        shoulderWidth: met.shoulderWidth * ws,
        chest: met.chest * ws,
        waist: met.waist * ws,
        hip: met.hip * ws,
      };
      const hot = new Set(s.changed.flatMap((k) => ROW_FOR[k] ?? []));
      for (const r of ROWS) {
        const n = rowEls[r.key];
        const v = vals[r.key];
        const unit = r.unit === 'm' ? v : v * 100;
        n.querySelector('b').textContent = `${r.fmt(v)} ${r.unit}`;
        n.querySelector('.bar i').style.width =
          `${clamp((unit - r.range[0]) / (r.range[1] - r.range[0]), 0, 1) * 100}%`;
        n.classList.toggle('on', fresh && hot.has(r.key));
      }
      const spec = JSON.stringify(toSpecBody(s.cfg), null, 2);
      if (spec !== lastSpec) pre.textContent = lastSpec = spec;
      for (const [id, b] of Object.entries(viewEls)) b.classList.toggle('sel', s.view === id);
      note.querySelector('span').textContent = s.note;
      note.style.opacity = s.note ? 1 : 0;
    },
  };
}

// ------------------------------------------------------------------ film (pure function of t)
export function runFilm(runSim) {
  const DEFAULTS = {
    duration: DURATION,
    fps: 60,
    hud: { enabled: false },
    director: { enabled: false },
    theme: 'light',
  };
  runSim(DEFAULTS, async ({ canvas }) => {
    const app = document.getElementById('app');
    fitApp(app, canvas);
    const st = createStage(canvas);
    const ui = createConsole(app, { interactive: false });
    const resize = () => {
      const s = fitApp(app, canvas);
      st.resize(W, H, clamp((devicePixelRatio || 1) * s, 1, 2));
    };
    resize();
    return {
      render(t) {
        const s = filmState(t);
        const { v } = viewAt(t);
        st.frame(s);
        ui.update({ ...s, view: v });
        return {};
      },
      resize,
    };
  });
}

function fitApp(app, canvas) {
  const s = Math.min(innerWidth / W, innerHeight / H);
  Object.assign(app.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: `${W}px`,
    height: `${H}px`,
    transformOrigin: '0 0',
    transform: `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - H * s) / 2}px) scale(${s})`,
  });
  Object.assign(canvas.style, {
    position: 'absolute',
    inset: '0',
    width: `${W}px`,
    height: `${H}px`,
  });
  document.body.style.background = C.bg;
  return s;
}

// ------------------------------------------------------------------ live page
export function runLive() {
  const app = document.getElementById('app');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  app.appendChild(canvas);
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  const st = createStage(canvas);

  let cfg = { ...START };
  let prev = cfg;
  let changedAt = -99;
  let changed = [];
  let view = 'three';
  let viewFrom = VIEWS.three;
  let viewAt0 = -99;
  const orbit = { az: 0, el: 0, k: 1 };
  let tour = true;
  let tour0 = 0;
  let lastInput = -99;
  let T = 0;

  const takeOver = () => {
    lastInput = T;
    if (!tour) return;
    tour = false;
    const s = filmState((T - tour0) % DURATION);
    cfg = s.cfg;
    prev = s.cfg;
  };
  const ui = createConsole(app, {
    interactive: true,
    onPick: (key, id) => {
      takeOver();
      prev = cfg;
      cfg = { ...cfg, [key]: id };
      changed = [key];
      changedAt = T;
    },
    onView: (id) => {
      takeOver();
      viewFrom = currentView();
      view = id;
      viewAt0 = T;
      Object.assign(orbit, { az: 0, el: 0, k: 1 });
    },
  });
  const chip = ui.chip('AUTO TOUR');
  chip.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (tour) takeOver();
    else {
      tour = true;
      tour0 = T;
    }
  });

  const currentView = () => {
    const k = ease((T - viewAt0) / 1.2);
    const A = viewFrom;
    const B = VIEWS[view];
    return {
      az: A.az + (B.az - A.az) * k,
      el: A.el + (B.el - A.el) * k,
      d: A.d + (B.d - A.d) * k,
      ty: (A.ty ?? 0.9) + ((B.ty ?? 0.9) - (A.ty ?? 0.9)) * k,
    };
  };

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    takeOver();
    drag = { x: e.clientX, y: e.clientY, az: orbit.az, el: orbit.el };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    lastInput = T;
    orbit.az = drag.az - (e.clientX - drag.x) * 0.008;
    orbit.el = clamp(drag.el + (e.clientY - drag.y) * 0.005, -0.15, 0.9);
  });
  canvas.addEventListener('pointerup', () => {
    drag = null;
    canvas.style.cursor = 'grab';
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      takeOver();
      orbit.k = clamp(orbit.k * Math.exp(e.deltaY * 0.001), 0.35, 1.6);
      e.preventDefault();
    },
    { passive: false },
  );
  addEventListener('keydown', () => takeOver());

  const resize = () => {
    const s = fitApp(app, canvas);
    st.resize(W, H, clamp((devicePixelRatio || 1) * s, 1, 2));
  };
  addEventListener('resize', resize);
  resize();

  const t0 = performance.now();
  const loop = (now) => {
    T = (now - t0) / 1000;
    if (!tour && T - lastInput > 25) {
      tour = true;
      tour0 = T;
    }
    let s;
    if (tour) {
      const tt = (T - tour0) % DURATION;
      s = { ...filmState(tt), view: viewAt(tt).v };
    } else {
      const v = currentView();
      s = {
        cfg,
        pose: morphPose(prev, cfg, (T - changedAt) / MORPH),
        cam: { az: v.az * D2R + orbit.az, el: v.el * D2R + orbit.el, d: v.d * orbit.k, ty: v.ty },
        changed,
        changedAt,
        note: '',
        t: T,
        view,
      };
    }
    chip.classList.toggle('on', tour);
    chip.querySelector('span').textContent = tour
      ? 'AUTO TOUR · click to drive'
      : 'YOU ARE DRIVING · click for tour';
    st.frame(s);
    ui.update(s);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

export { HEIGHT_SCALE, measurements };
