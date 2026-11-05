/**
 * 3D display mannequin, generated from the same measurements as the 2D templates
 * (templates/generator/measurements.ts). Front widths come from those numbers; front-to-back
 * depths come from the DEPTH ratios below (typical adult proportions). One source: the
 * circumference readouts are computed from the very sections that build the mesh.
 *
 * Coordinates: metres, y up, ground at y = 0, the mannequin faces +z, its left is +x.
 */
import {
  HEAD,
  Y as LY,
  armAxis,
  legAxis,
  measurementsFor,
  type GenBuild,
  type GenPresentation,
  type Measurements,
} from '../templates/generator/measurements';
import { lerp } from '../templates/generator/geometry';
import { ellipsePerimeter, X, Y, Z, type Section, type Vec3 } from './loft';

/** Stature of the average-height mannequin, sole to crown (metres). */
export const STATURE = 1.72;
/** Figure units (400×1000 viewBox) to metres. */
export const S = STATURE / (LY.sole - LY.headTop);
export const ym = (yu: number) => (LY.sole - yu) * S;
export const xm = (xu: number) => (xu - 200) * S;
export const um = (u: number) => u * S;

/** Front-to-back half-depth as a fraction of half-width, per landmark. */
export const DEPTH = {
  neck: 0.95,
  trapezius: 0.6,
  shoulder: 0.42,
  armpit: 0.7,
  chest: 0.72,
  ribs: 0.76,
  waist: 0.8,
  belly: 0.82,
  hip: 0.76,
  seat: 0.7,
  thigh: 0.95,
  knee: 0.92,
  calf: 0.98,
  ankle: 0.85,
  upperArm: 0.95,
  forearm: 0.85,
  wrist: 0.7,
  head: 1.22,
} as const;

export type BodySections = {
  torso: Section[];
  neck: Section[];
  head: Section[];
  legR: Section[];
  footR: Section[];
  armR: Section[];
  handR: Section[];
  /** Bust spheres (right side): centre and radii. Empty for flat chests. */
  bustR: { c: Vec3; r: [number, number, number] } | null;
  earR: { c: Vec3; r: [number, number, number] };
};

const sec = (c: Vec3, ra: number, rb: number, n = 2, a: Vec3 = X, b: Vec3 = Z): Section => ({
  c,
  a,
  b,
  ra,
  rb,
  n,
});

/** Torso z-offset (glutes back, chest slightly forward), metres. */
const TORSO_Z: Record<string, number> = { chest: 0.006, seat: -0.012, hip: -0.01 };

export function torsoSections(m: Measurements): Section[] {
  const t = (yu: number, hwu: number, depth: number, n: number, z = 0) =>
    sec([0, ym(yu), z], um(hwu), um(hwu) * depth, n);
  return [
    t(LY.neckBase - 4, m.neck + 3, DEPTH.neck, 2),
    t(LY.neckBase + 8, m.neck + 20, DEPTH.trapezius, 2.2),
    t(LY.shoulder, m.shoulder - m.upperArm * 0.35, DEPTH.shoulder, 2.6),
    t(LY.armpit, m.chest + 2, DEPTH.armpit, 2.4),
    t(LY.chest, m.chest, DEPTH.chest, 2.3, TORSO_Z.chest),
    t(350, lerp(m.chest, m.waist, 0.55), DEPTH.ribs, 2.2),
    t(LY.waist, m.waist, DEPTH.waist, 2.1),
    t(438, lerp(m.waist, m.hip, 0.62), DEPTH.belly, 2.1, -0.004),
    t(LY.hip, m.hip, DEPTH.hip, 2.1, TORSO_Z.hip),
    t(LY.crotch - 18, m.hip * 0.86, DEPTH.seat * 1.08, 2.1, TORSO_Z.seat),
    t(LY.crotch - 2, m.hip * 0.5, 0.75, 2, -0.008),
    t(LY.crotch + 2, 1, 1, 2, -0.008),
  ];
}

/** Torso half-width, half-depth and centre z at height y (metres), for draping hair and cloth. */
export function torsoAt(m: Measurements, y: number): { hw: number; hd: number; z: number } {
  const secs = torsoSections(m);
  for (let i = 0; i < secs.length - 1; i++) {
    const a = secs[i]!;
    const b = secs[i + 1]!;
    if (y <= a.c[1] && y >= b.c[1]) {
      const k = (a.c[1] - y) / (a.c[1] - b.c[1] || 1);
      return { hw: lerp(a.ra, b.ra, k), hd: lerp(a.rb, b.rb, k), z: lerp(a.c[2], b.c[2], k) };
    }
  }
  return { hw: 0, hd: 0, z: 0 };
}

function legSections(m: Measurements): Section[] {
  const a = legAxis(m);
  const calfX = lerp(a.knee, a.ankle, 0.35);
  const l = (xu: number, yu: number, hwu: number, depth: number, z = 0) =>
    sec([xm(xu), ym(yu), z], um(hwu), um(hwu) * depth, 2);
  return [
    l(a.top - m.thigh * 0.2, LY.hip - 34, 1, 1, -0.012),
    l(a.top - m.thigh * 0.1, LY.hip - 24, m.thigh * 1.05, DEPTH.thigh, -0.012),
    l(a.top, LY.hip - 4, m.thigh * 1.08, DEPTH.thigh * 0.92, -0.004),
    l(a.top, LY.crotch, m.thigh * 1.08, DEPTH.thigh, -0.002),
    l(a.top, LY.thigh, m.thigh, DEPTH.thigh),
    l(lerp(a.top, a.knee, 0.6), 690, lerp(m.thigh, m.knee, 0.7), DEPTH.thigh, 0.004),
    l(a.knee, LY.knee, m.knee, DEPTH.knee, 0.008),
    l(calfX, LY.calf, m.calf, DEPTH.calf, -0.006),
    l(lerp(calfX, a.ankle, 0.6), 880, lerp(m.calf, m.ankle, 0.7), 0.9, -0.002),
    l(a.ankle, LY.ankle, m.ankle, DEPTH.ankle),
    l(a.ankle, LY.ankle + 24, m.ankle * 1.02, 0.95, -0.004),
  ];
}

function footSections(m: Measurements, presentation: GenPresentation): Section[] {
  const x = xm(legAxis(m).ankle);
  const len = presentation === 'man' ? 0.25 : presentation === 'woman' ? 0.225 : 0.24;
  const w = um(m.ankle) * 1.55;
  // Along +z (heel → toe); width along x, height along y.
  const f = (z: number, y: number, hw: number, hh: number, n = 2.4) =>
    sec([x, y, z], hw, hh, n, X, Y);
  return [
    f(-0.06, 0.04, 0.001, 0.001),
    f(-0.055, 0.04, w * 0.7, 0.035),
    f(-0.02, 0.042, w * 0.95, 0.042),
    f(0.04, 0.035, w * 1.1, 0.034),
    f(len - 0.08, 0.022, w * 1.25, 0.022),
    f(len - 0.04, 0.016, w * 1.1, 0.016),
    f(len - 0.065 + 0.06, 0.012, w * 0.6, 0.01),
    f(len - 0.065 + 0.065, 0.012, 0.001, 0.001),
  ];
}

function armSections(m: Measurements): { arm: Section[]; hand: Section[] } {
  const ax = armAxis(m);
  const pts: [number, number][] = [
    [ax.shoulder - m.upperArm * 0.25, LY.shoulder - 22],
    [ax.shoulder - m.upperArm * 0.2, LY.shoulder - 4],
    [ax.shoulder, LY.shoulder + 30],
    [lerp(ax.shoulder, ax.elbow, 0.55), lerp(LY.shoulder, LY.elbow, 0.55)],
    [ax.elbow, LY.elbow],
    [lerp(ax.elbow, ax.wrist, 0.35), LY.elbow + 45],
    [ax.wrist, LY.wrist],
  ];
  // First entry closes the top of the arm in a dome hidden under the shoulder.
  const widths = [
    m.upperArm * 0.3,
    m.upperArm * 1.05,
    m.upperArm * 1.08,
    m.upperArm * 0.95,
    m.elbow,
    m.elbow * 1.08,
    m.wrist,
  ];
  const depths = [0.9, 0.95, DEPTH.upperArm, DEPTH.upperArm, 0.9, DEPTH.forearm, DEPTH.wrist];
  // Forearm turns slightly forward.
  const zs = [0, 0, 0, 0, -0.004, 0.006, 0.012];
  if (widths.length !== pts.length) throw new Error('arm landmarks and widths out of step');
  const dir = (i: number): Vec3 => {
    const p = pts[Math.max(0, i - 1)]!;
    const q = pts[Math.min(pts.length - 1, i + 1)]!;
    const dx = xm(q[0]) - xm(p[0]);
    const dy = ym(q[1]) - ym(p[1]);
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l, 0];
  };
  const arm = pts.map(([xu, yu], i) => {
    const d = dir(i);
    const a: Vec3 = [-d[1], d[0], 0];
    return sec([xm(xu), ym(yu), zs[i]!], um(widths[i]!), um(widths[i]!) * depths[i]!, 2, a, Z);
  });
  // Hand continues along the forearm direction, flat against the thigh (thin in x, wide in z).
  const d = dir(pts.length - 1);
  const a: Vec3 = [-d[1], d[0], 0];
  const w = pts.at(-1)!;
  const wx = xm(w[0]);
  const wy = ym(w[1]);
  const h = (t: number, ra: number, rb: number, zo = 0) =>
    sec([wx + d[0] * t, wy + d[1] * t, zs.at(-1)! + zo], ra, rb, 2.2, a, Z);
  const hand = um(m.hand);
  const hand3: Section[] = [
    h(0, um(m.wrist) * 0.95, um(m.wrist) * 1.25),
    h(0.035, hand * 0.55, hand * 1.45, 0.004),
    h(0.085, hand * 0.5, hand * 1.5, 0.008),
    h(0.13, hand * 0.42, hand * 1.25, 0.012),
    h(0.165, hand * 0.3, hand * 0.8, 0.012),
    h(0.175, 0.001, 0.001, 0.012),
  ];
  // Close the arm a little inside the hand so arm and hand overlap with no visible ring.
  const end = arm.at(-1)!;
  arm.push({
    ...end,
    c: [wx + d[0] * 0.03, wy + d[1] * 0.03, end.c[2] + 0.003],
    ra: end.ra * 0.7,
    rb: end.rb * 0.8,
  });
  arm.push({
    ...end,
    c: [wx + d[0] * 0.04, wy + d[1] * 0.04, end.c[2] + 0.003],
    ra: 0.001,
    rb: 0.001,
  });
  return { arm, hand: hand3 };
}

export function headSections(): {
  neckTop: number;
  head: Section[];
  ear: { c: Vec3; r: [number, number, number] };
} {
  const rx = um(HEAD.rx);
  const d = DEPTH.head;
  const h = (yu: number, k: number, z: number, n = 2.05) =>
    sec([0, ym(yu), z], rx * k, rx * k * d, n);
  const head = [
    h(LY.chin + 2, 0.001, 0.01),
    h(LY.chin, 0.25, 0.022),
    h(LY.chin - 12, 0.55, 0.018),
    h(LY.headCy + 22, 0.86, 0.012),
    h(LY.headCy, 1, 0.006),
    h(LY.headCy - 22, 0.98, 0),
    h(LY.headTop + 14, 0.78, -0.004),
    h(LY.headTop + 4, 0.42, -0.006),
    h(LY.headTop, 0.001, -0.006),
  ];
  return {
    neckTop: ym(LY.headCy + 16),
    head,
    ear: { c: [rx * 0.98, ym(LY.headCy + 6), -0.004], r: [0.007, 0.022, 0.012] },
  };
}

function neckSections(m: Measurements, neckTop: number): Section[] {
  const r = um(m.neck);
  // Runs from inside the shoulders up into the head (behind the jaw), so the joint never shows a
  // step. Front-to-back it leans forward a little; the top tapers to sit inside the skull.
  const head = um(HEAD.rx);
  return [
    sec([0, ym(LY.neckBase + 16), -0.006], r * 1.15, r * 1.1),
    sec([0, ym(LY.neckBase - 6), -0.002], r, r * DEPTH.neck),
    sec(
      [0, ym(LY.chin + 4), 0.004],
      Math.min(r * 0.96, head * 0.8),
      Math.min(r * 0.96, head * 0.8) * DEPTH.neck,
    ),
    sec([0, neckTop, 0.006], Math.min(r * 0.9, head * 0.72), Math.min(r * 0.9, head * 0.72) * 1.05),
  ];
}

// ---------------------------------------------------------------------------
// Calibration
// ---------------------------------------------------------------------------

/**
 * The 2D measurements describe a fashion croquis (pinched waist, thin limbs). The 3D mannequin is
 * calibrated so the AVERAGE build of each presentation hits standard display-mannequin sizes
 * (circumferences in cm, shoulder = biacromial width). Other builds keep their relative
 * differences because the same factors apply to every build of a presentation.
 */
export const DISPLAY_MANNEQUIN = {
  woman: {
    shoulder: 36,
    chest: 86,
    waist: 64,
    hip: 91,
    neck: 33,
    upperArm: 27,
    thigh: 53,
    calf: 34,
  },
  man: { shoulder: 41, chest: 96, waist: 80, hip: 94, neck: 38, upperArm: 31, thigh: 55, calf: 37 },
} as const;

type Cal = Record<keyof (typeof DISPLAY_MANNEQUIN)['man'], number>;

const circCm = (hw: number, depth: number) => ellipsePerimeter(um(hw), um(hw) * depth) * 100;

/** Width factor that makes a section of half-width hw (units) and depth ratio d hit `target` cm. */
function factorFor(hw: number, depth: number, target: number, extraCm = 0): number {
  let lo = 0.5;
  let hi = 2.5;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (circCm(hw * mid, depth) + extraCm < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Extra circumference the bust adds over the chest section (metres). */
function bustExtra(m: Measurements): number {
  return m.bust > 2 ? um(m.bust) * 1.6 : 0;
}

function factorsFor(p: 'man' | 'woman'): Cal {
  const m = measurementsFor(p, 'average');
  const t = DISPLAY_MANNEQUIN[p];
  return {
    shoulder: t.shoulder / 100 / um(m.shoulder * 2),
    chest: factorFor(m.chest, DEPTH.chest, t.chest, bustExtra(m) * 100),
    waist: factorFor(m.waist, DEPTH.waist, t.waist),
    hip: factorFor(m.hip, DEPTH.hip, t.hip),
    neck: factorFor(m.neck, DEPTH.neck, t.neck),
    upperArm: factorFor(m.upperArm, DEPTH.upperArm, t.upperArm),
    thigh: factorFor(m.thigh, DEPTH.thigh, t.thigh),
    calf: factorFor(m.calf, DEPTH.calf, t.calf),
  };
}

const FACTORS = (() => {
  const man = factorsFor('man');
  const woman = factorsFor('woman');
  const person = Object.fromEntries(
    (Object.keys(man) as (keyof Cal)[]).map((k) => [k, (man[k] + woman[k]) / 2]),
  ) as Cal;
  return { man, woman, person };
})();

/** 2D croquis measurements → 3D display-mannequin measurements. */
export function calibrate(m: Measurements, p: GenPresentation): Measurements {
  const f = FACTORS[p];
  const half = (k: number) => (k + 1) / 2;
  return {
    ...m,
    shoulder: m.shoulder * f.shoulder,
    chest: m.chest * f.chest,
    waist: m.waist * f.waist,
    hip: m.hip * f.hip,
    neck: m.neck * f.neck,
    upperArm: m.upperArm * f.upperArm,
    elbow: m.elbow * f.upperArm,
    wrist: m.wrist * half(f.upperArm),
    hand: m.hand * half(f.upperArm),
    thigh: m.thigh * f.thigh,
    knee: m.knee * f.calf,
    calf: m.calf * f.calf,
    ankle: m.ankle * half(f.calf),
    bust: m.bust * f.chest,
  };
}

/** Sections for a set of measurements (lets the viewer morph smoothly between builds). */
export function bodySections(m: Measurements, presentation: GenPresentation): BodySections {
  const { neckTop, head, ear } = headSections();
  const { arm, hand } = armSections(m);
  const torso = torsoSections(m);
  const chest = torso[4]!;
  let bustR: BodySections['bustR'] = null;
  if (m.bust > 2) {
    const r = um(m.chest * 0.34 + m.bust * 0.5);
    bustR = {
      c: [um(m.chest * 0.38), ym(LY.chest + 16), chest.c[2] + chest.rb - r * 0.5],
      r: [r * 1.1, r * 0.92, r * 0.6],
    };
  }
  return {
    torso,
    neck: neckSections(m, neckTop),
    head,
    legR: legSections(m),
    footR: footSections(m, presentation),
    armR: arm,
    handR: hand,
    bustR,
    earR: ear,
  };
}

/** Measurements for a body option, and a blend between two sets (for morphing). */
export const measurements = (p: GenPresentation, b: GenBuild) =>
  calibrate(measurementsFor(p, b), p);
export function blendMeasurements(a: Measurements, b: Measurements, k: number): Measurements {
  const out = { ...a };
  for (const key of Object.keys(a) as (keyof Measurements)[]) out[key] = lerp(a[key], b[key], k);
  return out;
}

/** Mirror sections across x = 0 (right side → left side). */
export function mirror(secs: readonly Section[]): Section[] {
  const f = (v: Vec3): Vec3 => [-v[0], v[1], v[2]];
  return secs.map((s) => ({ ...s, c: f(s.c), a: f(s.a), b: f(s.b) }));
}

export type BodyMetrics = {
  /** Metres, at average height. Multiply lengths by the height scale. */
  stature: number;
  shoulderWidth: number;
  chest: number;
  waist: number;
  hip: number;
};

/** Readouts from the same sections that build the mesh. */
export function bodyMetrics(m: Measurements): BodyMetrics {
  const t = torsoSections(m);
  const circ = (s: Section) => ellipsePerimeter(s.ra, s.rb);
  const bust = bustExtra(m);
  return {
    stature: STATURE,
    shoulderWidth: um(m.shoulder * 2),
    chest: circ(t[4]!) + bust,
    waist: circ(t[6]!),
    hip: circ(t[8]!),
  };
}
