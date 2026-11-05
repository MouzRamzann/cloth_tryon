/**
 * Loft: a smooth tube through a list of cross-sections. Each section is a superellipse in the
 * plane spanned by two unit axes. Sections are interpolated with Catmull-Rom, so a handful of
 * anatomical landmarks give a smooth limb or torso. End a loft with a near-zero section to close it.
 *
 * UVs: u goes around the section (0..1), v is the distance travelled along the centre line in
 * metres, so fabric textures keep a real-world scale on every part.
 */
import * as THREE from 'three';

export type Vec3 = readonly [number, number, number];

export type Section = {
  /** Centre (metres). */
  c: Vec3;
  /** Width axis and depth axis (unit vectors, perpendicular to the path). */
  a: Vec3;
  b: Vec3;
  /** Half-extents along a and b (metres). */
  ra: number;
  rb: number;
  /** Superellipse exponent: 2 = ellipse, larger = boxier. */
  n?: number;
};

export const X: Vec3 = [1, 0, 0];
export const Y: Vec3 = [0, 1, 0];
export const Z: Vec3 = [0, 0, 1];

const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
};

type Flat = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

const flat = (s: Section): Flat => [...s.c, ...s.a, ...s.b, s.ra, s.rb, s.n ?? 2] as Flat;

function unflat(f: number[]): Section {
  const norm = (x: number, y: number, z: number): Vec3 => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  return {
    c: [f[0]!, f[1]!, f[2]!],
    a: norm(f[3]!, f[4]!, f[5]!),
    b: norm(f[6]!, f[7]!, f[8]!),
    ra: Math.max(1e-4, f[9]!),
    rb: Math.max(1e-4, f[10]!),
    n: Math.max(1.2, f[11]!),
  };
}

/** Densify sections with Catmull-Rom (`sub` steps per span). */
export function interpolate(sections: readonly Section[], sub = 6): Section[] {
  const f = sections.map(flat);
  const out: Section[] = [];
  for (let i = 0; i < f.length - 1; i++) {
    const p0 = f[Math.max(0, i - 1)]!;
    const p1 = f[i]!;
    const p2 = f[i + 1]!;
    const p3 = f[Math.min(f.length - 1, i + 2)]!;
    for (let s = 0; s < sub; s++) {
      const t = s / sub;
      out.push(unflat(p1.map((_, k) => cr(p0[k]!, p1[k]!, p2[k]!, p3[k]!, t))));
    }
  }
  out.push(unflat(f.at(-1)!));
  return out;
}

/** Point on a superellipse section at angle th (0 = +a, π/2 = +b). */
export function sectionPoint(s: Section, th: number): Vec3 {
  const n = s.n ?? 2;
  const c = Math.cos(th);
  const sn = Math.sin(th);
  const k = 2 / n;
  const ca = Math.sign(c) * Math.abs(c) ** k * s.ra;
  const cb = Math.sign(sn) * Math.abs(sn) ** k * s.rb;
  return [
    s.c[0] + s.a[0] * ca + s.b[0] * cb,
    s.c[1] + s.a[1] * ca + s.b[1] * cb,
    s.c[2] + s.a[2] * ca + s.b[2] * cb,
  ];
}

/** Ramanujan's ellipse perimeter (used for circumference readouts). */
export const ellipsePerimeter = (a: number, b: number) =>
  Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));

export function loftGeometry(
  sections: readonly Section[],
  opts: { sub?: number; ring?: number } = {},
) {
  const ring = opts.ring ?? 40;
  const secs = interpolate(sections, opts.sub ?? 6);
  const cols = ring + 1;
  const pos = new Float32Array(secs.length * cols * 3);
  const uv = new Float32Array(secs.length * cols * 2);
  let v = 0;
  for (let i = 0; i < secs.length; i++) {
    const s = secs[i]!;
    if (i > 0) {
      const p = secs[i - 1]!.c;
      v += Math.hypot(s.c[0] - p[0], s.c[1] - p[1], s.c[2] - p[2]);
    }
    for (let j = 0; j < cols; j++) {
      const th = (j / ring) * Math.PI * 2;
      const p = sectionPoint(s, th);
      const o = (i * cols + j) * 3;
      pos[o] = p[0];
      pos[o + 1] = p[1];
      pos[o + 2] = p[2];
      uv[(i * cols + j) * 2] = j / ring;
      uv[(i * cols + j) * 2 + 1] = v;
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < secs.length - 1; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * cols + j;
      const b = a + cols;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  fixSeamNormals(g, secs.length, cols);
  orientOutward(g, secs);
  return g;
}

/** The first and last column of each ring are the same point; give them the same normal. */
function fixSeamNormals(g: THREE.BufferGeometry, rows: number, cols: number) {
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < rows; i++) {
    const a = i * cols;
    const b = a + cols - 1;
    const x = n.getX(a) + n.getX(b);
    const y = n.getY(a) + n.getY(b);
    const z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
}

/** Flip winding if the normals point inward (depends on the axes' handedness). */
function orientOutward(g: THREE.BufferGeometry, secs: Section[]) {
  const mid = secs[Math.floor(secs.length / 2)]!;
  const p = sectionPoint(mid, 0);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const cols = (pos.count / secs.length) | 0;
  const i = Math.floor(secs.length / 2) * cols;
  const out = [p[0] - mid.c[0], p[1] - mid.c[1], p[2] - mid.c[2]];
  const dot = out[0]! * nor.getX(i) + out[1]! * nor.getY(i) + out[2]! * nor.getZ(i);
  if (dot >= 0) return;
  const index = g.getIndex()!;
  const arr = index.array as Uint16Array | Uint32Array;
  for (let k = 0; k < arr.length; k += 3) {
    const t = arr[k + 1]!;
    arr[k + 1] = arr[k + 2]!;
    arr[k + 2] = t;
  }
  index.needsUpdate = true;
  for (let k = 0; k < nor.count; k++) nor.setXYZ(k, -nor.getX(k), -nor.getY(k), -nor.getZ(k));
}
