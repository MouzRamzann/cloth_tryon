/**
 * 3D hair: one parametric surface per style, built on the head's own cross-sections (one source:
 * the hair always sits exactly `off` metres outside the scalp, whatever the head shape).
 *
 * Each azimuth column starts at the crown, follows the scalp down to its hairline (a fraction of
 * the head's height), then may hang straight down with waves or curl. Hanging hair drapes over the
 * neck and torso using the body's sections, so long hair never passes through the shoulders.
 */
import * as THREE from 'three';

import { Y as LY, type Measurements } from '../templates/generator/measurements';
import { headSections, torsoAt, um, ym } from './body3d';
import { interpolate, sectionPoint, type Section } from './loft';

export type HairStyle = 'crop' | 'wavy' | 'long' | 'curly';

type Profile = {
  /** Offset of the hair surface from the scalp (m). */
  off: number;
  /** For azimuth phi (0 = face, ±π = back): hairline as a fraction of the head's height from the
   * crown (0) to the chin (1), and how far the hair then hangs (m). */
  at: (phi: number) => { line: number; hang: number };
  /** Radial displacement (m) at azimuth phi, along-path fraction s, hanging distance d. */
  bump?: (phi: number, s: number, d: number) => number;
  /** Outward flare of the hanging part per metre. */
  flare?: number;
};

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 at the face, 1 at the back. */
const backness = (phi: number) => (1 - Math.cos(phi)) / 2;

export const HAIR_PROFILES: Record<HairStyle, Profile> = {
  crop: {
    off: 0.007,
    at: (phi) => ({ line: lerp(0.3, 0.8, backness(phi) ** 0.8), hang: 0 }),
    bump: (phi, s) => 0.0015 * Math.sin(phi * 14) * s,
  },
  wavy: {
    off: 0.012,
    flare: 0.25,
    at: (phi) => {
      const w = smoothstep(0.75, 1.15, Math.abs(phi));
      return { line: lerp(0.28, 0.62, w), hang: w * lerp(0.09, 0.12, backness(phi)) };
    },
    bump: (phi, s, d) => 0.006 * Math.sin(phi * 10 + d * 40) * Math.min(1, s * 1.5),
  },
  long: {
    off: 0.01,
    flare: 0.08,
    at: (phi) => {
      const w = smoothstep(0.7, 1.05, Math.abs(phi));
      return { line: lerp(0.28, 0.62, w), hang: w * lerp(0.3, 0.38, backness(phi)) };
    },
    bump: (phi, s) => 0.0025 * Math.sin(phi * 22) * s,
  },
  curly: {
    off: 0.03,
    flare: 0.6,
    at: (phi) => {
      const w = smoothstep(0.6, 1.0, Math.abs(phi));
      return { line: lerp(0.26, 0.82, w), hang: w * 0.05 * backness(phi) };
    },
    bump: (phi, s) => 0.014 * Math.sin(phi * 7 + s * 9) * Math.sin(phi * 4 - s * 13) + 0.008 * s,
  },
};

/** Head sections, crown first, densified and offset outward by `off`. */
function scalp(off: number): Section[] {
  const secs = interpolate(headSections().head, 10).reverse();
  return secs.map((s) => ({ ...s, ra: s.ra + off, rb: s.rb + off }));
}

type P3 = [number, number, number];

/** Polyline down the scalp at azimuth phi to height y (crown first). */
function meridian(secs: Section[], phi: number, yLine: number): P3[] {
  const th = Math.PI / 2 - phi;
  const out: P3[] = [];
  for (let i = 0; i < secs.length; i++) {
    const s = secs[i]!;
    if (s.c[1] < yLine) {
      const prev = secs[i - 1];
      if (prev) {
        const k = (prev.c[1] - yLine) / (prev.c[1] - s.c[1] || 1);
        const a = sectionPoint(prev, th);
        const b = sectionPoint(s, th);
        out.push([lerp(a[0], b[0], k), yLine, lerp(a[2], b[2], k)]);
      }
      break;
    }
    out.push(sectionPoint(s, th) as P3);
  }
  return out;
}

function pointAlong(path: P3[], dist: number): P3 {
  let left = dist;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (left <= l || i === path.length - 2) {
      const k = l ? Math.min(1, left / l) : 0;
      return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
    }
    left -= l;
  }
  return path.at(-1)!;
}

const lengthOf = (path: P3[]) =>
  path.reduce(
    (acc, p, i) =>
      i
        ? acc + Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1], p[2] - path[i - 1]![2])
        : 0,
    0,
  );

export function hairGeometry(
  style: HairStyle,
  m: Measurements,
  cols = 120,
  rows = 44,
): THREE.BufferGeometry {
  const p = HAIR_PROFILES[style];
  const secs = scalp(p.off);
  const top = secs[0]!.c[1];
  const chin = ym(LY.chin);
  const neckR = um(m.neck);
  const neckTop = ym(LY.chin - 4);
  const neckBottom = ym(LY.neckBase + 10);
  const gap = 0.012;
  const headZ = secs[Math.floor(secs.length / 2)]!.c[2];

  const pos = new Float32Array((cols + 1) * (rows + 1) * 3);
  const uv = new Float32Array((cols + 1) * (rows + 1) * 2);
  for (let j = 0; j <= cols; j++) {
    const phi = (j / cols) * Math.PI * 2 - Math.PI; // -π..π, 0 = face
    const { line, hang } = p.at(phi);
    const path = meridian(secs, phi, lerp(top, chin, line));
    const scalpLen = lengthOf(path);
    const end = path.at(-1)!;
    const total = scalpLen + hang;
    for (let i = 0; i <= rows; i++) {
      const s = i / rows;
      const along = s * total;
      let x: number;
      let y: number;
      let z: number;
      let d = 0;
      if (along <= scalpLen || hang === 0) {
        [x, y, z] = pointAlong(path, along);
      } else {
        d = along - scalpLen;
        const flare = 1 + (p.flare ?? 0) * d;
        x = end[0] * flare;
        y = end[1] - d;
        z = headZ + (end[2] - headZ) * flare;
      }
      // Bumps push away from the head's vertical axis.
      const b = p.bump?.(phi, s, d) ?? 0;
      if (b) {
        const l = Math.hypot(x, z - headZ) || 1;
        x += (x / l) * b;
        z += ((z - headZ) / l) * b;
      }
      // Drape: keep hair outside the neck and the torso.
      if (y < neckTop && y > neckBottom) {
        const l = Math.hypot(x, z);
        const min = neckR + gap;
        if (l < min) {
          x = (x / (l || 1)) * min;
          z = (z / (l || 1)) * min;
        }
      }
      if (y <= neckBottom + 0.01) {
        const t = torsoAt(m, y);
        if (t.hw > 0) {
          const hw = t.hw + gap;
          const hd = t.hd + gap;
          const u = x / hw;
          if (Math.abs(u) < 1) {
            const lim = hd * Math.sqrt(1 - u * u);
            const dz = z - t.z;
            if (Math.abs(dz) < lim) z = t.z + Math.sign(dz || -1) * lim;
          }
        }
      }
      const o = (j * (rows + 1) + i) * 3;
      pos[o] = x;
      pos[o + 1] = y;
      pos[o + 2] = z;
      uv[(j * (rows + 1) + i) * 2] = j / cols;
      uv[(j * (rows + 1) + i) * 2 + 1] = s;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < cols; j++) {
    for (let i = 0; i < rows; i++) {
      const a = j * (rows + 1) + i;
      const b = a + rows + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
