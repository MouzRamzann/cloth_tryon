/**
 * 3D garments made from the body itself. Every garment is a shell over part of the body surface,
 * offset outward along the normals: it fits every body shape and slider setting automatically.
 *
 * Which vertices a garment covers comes from per-vertex body data baked at export
 * (tools/makehuman/export_bodies.py): the body part and the position along it
 *   torso    t: 0 at the hip joints, 1 at the base of the neck
 *   neck     t: 0 at its base, 1 under the skull     head t: 0 skull base, 1 crown
 *   arms     t: 0 shoulder, 1 elbow, 2 wrist, 3 fingertips
 *   legs     t: 0 hip, 1 knee, 2 ankle, 3 toes
 * Those values stay with each vertex whatever the sliders do, so a hem "just below the hip" lands
 * in the right place on every body. Loose fits get more offset (ease), growing toward the hem.
 */
import * as THREE from 'three';

import type { Slot } from '../outfitSpec';

export const PART = {
  torso: 0,
  neck: 1,
  head: 2,
  upperarm: 3,
  lowerarm: 4,
  hand: 5,
  upperleg: 6,
  lowerleg: 7,
  foot: 8,
} as const;

export type VertexInfo = {
  part: number;
  t: number;
  /** Basis (unmorphed) position: x = the body's left, y up, z front. */
  x: number;
  y: number;
  z: number;
};

export type ShellRule = {
  /**
   * Signed coverage: > 0 inside the garment, < 0 outside, 0 on the edge. Triangles touching the
   * garment are kept and the shader cuts them where the interpolated value crosses 0, so hems and
   * necklines follow a smooth line instead of the mesh's triangle edges.
   */
  cover: (v: VertexInfo) => number;
  /** Distance from the skin in metres. */
  offset: (v: VertexInfo) => number;
  /** Accent region (collar, cuffs, ribs, waistband…) for two-tone fills: > 0 inside, signed. */
  accent?: (v: VertexInfo) => number;
};

const OUT = -1;
const isArm = (v: VertexInfo) =>
  v.part === PART.upperarm || v.part === PART.lowerarm || v.part === PART.hand;
/** Signed distance inside [lo, hi]. */
const band = (x: number, lo: number, hi: number) => Math.min(x - lo, hi - x);
const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Torso t is ~0.5 m from hip to neck: scales t distances to metres so they mix with x/z ones. */
const TORSO_M = 0.5;

type TopSpec = {
  hem: number;
  sleeve: number;
  ease: number;
  flare: number;
  neck: number;
  vneck?: number;
  tank?: boolean;
};

/** Tops and outerwear: torso from the hem up to the neckline, plus sleeves. */
function top(spec: TopSpec): ShellRule {
  const torsoCover = (v: VertexInfo) => {
    let c = band(v.t, spec.hem, spec.neck) * TORSO_M;
    if (spec.vneck !== undefined && v.z > 0) {
      // Outside the V: away from the centre line, or below where it opens.
      const halfWidth = 0.012 + (v.t - spec.vneck) * 0.32;
      c = Math.min(c, Math.max(Math.abs(v.x) - halfWidth, (spec.vneck - v.t) * TORSO_M));
    }
    if (spec.tank) {
      const strap = 0.03 - Math.abs(Math.abs(v.x) - 0.075);
      c = Math.min(c, Math.max(strap, (0.8 - v.t) * TORSO_M));
      // Armholes cut inside the torso so the edge doesn't follow the arm seam.
      c = Math.min(c, Math.max(0.105 - Math.abs(v.x), (0.6 - v.t) * TORSO_M));
    }
    return c;
  };
  return {
    cover: (v) => {
      if (v.part === PART.torso) return torsoCover(v);
      if (isArm(v)) return spec.tank ? OUT : spec.sleeve - v.t;
      return OUT;
    },
    offset: (v) => {
      if (isArm(v))
        return spec.ease * 0.8 + spec.flare * smooth(spec.sleeve - 0.5, spec.sleeve, v.t);
      // Hangs from the chest: more ease low on the torso, flaring at the hem.
      return spec.ease + spec.flare * smooth(spec.hem + 0.25, spec.hem, v.t);
    },
    accent: (v) => {
      if (v.part === PART.torso)
        return Math.max(v.t - (spec.neck - 0.05), spec.hem + 0.035 - v.t) * TORSO_M;
      if (isArm(v)) return v.t - (spec.sleeve - 0.08);
      return OUT;
    },
  };
}

type PantsSpec = { rise: number; hem: number; ease: number; legEase: number };

function pants(spec: PantsSpec): ShellRule {
  return {
    cover: (v) => {
      if (v.part === PART.torso) return (spec.rise - v.t) * TORSO_M;
      if (v.part === PART.upperleg || v.part === PART.lowerleg) return spec.hem - v.t;
      return OUT;
    },
    offset: (v) =>
      // Waistband sits under any top worn untucked.
      v.part === PART.torso ? 0.003 : spec.ease + spec.legEase * smooth(0.9, spec.hem, v.t),
    accent: (v) => (v.part === PART.torso ? (v.t - (spec.rise - 0.05)) * TORSO_M : OUT),
  };
}

function shoe(from: number, ease: number): ShellRule {
  return {
    cover: (v) => (v.part === PART.foot || v.part === PART.lowerleg ? v.t - from : OUT),
    offset: () => ease,
    accent: (v) => (v.part === PART.foot ? v.t - 2.7 : OUT),
  };
}

/** Shell rules per garment id and fit. Accessories that aren't shells (glasses, brim, bag body)
 * are added as extra meshes by the outfit renderer. */
export const SHELLS: Record<string, Record<string, ShellRule>> = {
  'crew-neck-tshirt': {
    slim: top({ hem: 0.2, sleeve: 0.42, ease: 0.004, flare: 0.002, neck: 0.95 }),
    regular: top({ hem: 0.15, sleeve: 0.5, ease: 0.007, flare: 0.006, neck: 0.95 }),
    oversized: top({ hem: 0.04, sleeve: 0.85, ease: 0.015, flare: 0.012, neck: 0.95 }),
  },
  'camp-collar-shirt': {
    regular: top({ hem: 0.12, sleeve: 0.62, ease: 0.009, flare: 0.008, neck: 0.97, vneck: 0.78 }),
    relaxed: top({ hem: 0.06, sleeve: 0.75, ease: 0.016, flare: 0.012, neck: 0.97, vneck: 0.78 }),
  },
  'tank-top': {
    slim: top({ hem: 0.18, sleeve: 0, ease: 0.004, flare: 0.002, neck: 0.93, tank: true }),
    regular: top({ hem: 0.12, sleeve: 0, ease: 0.007, flare: 0.006, neck: 0.93, tank: true }),
  },
  'zip-up-hoodie': {
    regular: top({ hem: 0.08, sleeve: 1.97, ease: 0.016, flare: 0.006, neck: 0.97 }),
    oversized: top({ hem: 0.0, sleeve: 2.0, ease: 0.026, flare: 0.01, neck: 0.97 }),
  },
  overshirt: {
    regular: top({ hem: 0.02, sleeve: 1.97, ease: 0.018, flare: 0.01, neck: 0.97, vneck: 0.55 }),
    oversized: top({ hem: -0.06, sleeve: 2.0, ease: 0.028, flare: 0.016, neck: 0.97, vneck: 0.55 }),
  },
  'bomber-jacket': {
    regular: top({ hem: 0.12, sleeve: 1.97, ease: 0.02, flare: -0.006, neck: 0.97 }),
    oversized: top({ hem: 0.08, sleeve: 2.0, ease: 0.03, flare: -0.008, neck: 0.97 }),
  },
  'cargo-pants': {
    regular: pants({ rise: 0.3, hem: 1.95, ease: 0.009, legEase: 0.012 }),
    relaxed: pants({ rise: 0.3, hem: 1.96, ease: 0.014, legEase: 0.02 }),
  },
  'straight-jeans': {
    slim: pants({ rise: 0.28, hem: 1.94, ease: 0.004, legEase: 0.002 }),
    straight: pants({ rise: 0.28, hem: 1.95, ease: 0.006, legEase: 0.012 }),
    relaxed: pants({ rise: 0.3, hem: 1.96, ease: 0.012, legEase: 0.018 }),
  },
  chinos: {
    slim: pants({ rise: 0.28, hem: 1.86, ease: 0.005, legEase: 0.003 }),
    regular: pants({ rise: 0.28, hem: 1.9, ease: 0.008, legEase: 0.008 }),
  },
  'low-top-sneakers': { regular: shoe(1.95, 0.008), chunky: shoe(1.95, 0.013) },
  boots: { regular: shoe(1.62, 0.009), chunky: shoe(1.62, 0.013) },
  loafers: { regular: shoe(2.05, 0.006), chunky: shoe(2.05, 0.01) },
  watch: {
    regular: {
      cover: (v) => (v.part === PART.lowerarm && v.x > 0 ? band(v.t, 1.86, 1.96) : OUT),
      offset: () => 0.006,
    },
  },
  cap: {
    regular: {
      cover: (v) => (v.part === PART.head ? v.t - 0.52 : OUT),
      // Sits over the hair, not on the scalp.
      offset: () => 0.022,
    },
  },
  backpack: {
    regular: {
      cover: (v) =>
        v.part === PART.torso
          ? Math.min((v.t - 0.42) * TORSO_M, 0.022 - Math.abs(Math.abs(v.x) - 0.08))
          : OUT,
      // Straps go over every other layer.
      offset: () => 0.036,
      accent: () => 1,
    },
  },
};

/** Sole height (m) for shoes; drawn by the fabric shader below this height. */
export const SOLE: Record<string, { height: number; color: string }> = {
  'low-top-sneakers': { height: 0.028, color: '#EFEBE3' },
  boots: { height: 0.03, color: '#2A2420' },
  loafers: { height: 0.018, color: '#3B2A20' },
};
export const CHUNKY_SOLE = 1.6;

export function shellRule(garmentId: string, fit: string | undefined): ShellRule | null {
  const fits = SHELLS[garmentId];
  if (!fits) return null;
  return fits[fit ?? ''] ?? Object.values(fits)[0] ?? null;
}

/** Layer order (higher draws over lower when surfaces meet). */
export const LAYER: Partial<Record<Slot, number>> = {
  shoes: 1,
  bottom: 2,
  top: 3,
  necklace: 4,
  outer: 5,
  watch: 6,
  bag: 7,
  cap: 8,
  glasses: 9,
};

// ---------------------------------------------------------------------------
// Shell geometry
// ---------------------------------------------------------------------------

export type Shell = {
  geometry: THREE.BufferGeometry;
  /** Recompute positions from the current body positions and normals. */
  update(bodyPos: ArrayLike<number>, bodyNor: ArrayLike<number>): void;
};

/** Build a shell over the body vertices `rule` includes. `verts` describes every body vertex. */
export function buildShell(
  verts: readonly VertexInfo[],
  bodyIndex: ArrayLike<number>,
  rule: ShellRule,
): Shell | null {
  const map = new Int32Array(verts.length).fill(-1);
  const src: number[] = [];
  const offs: number[] = [];
  const acc: number[] = [];
  const cov: number[] = [];
  const cover = verts.map((v) => rule.cover(v));
  const tris: number[] = [];
  for (let i = 0; i < bodyIndex.length; i += 3) {
    const a = bodyIndex[i]!;
    const b = bodyIndex[i + 1]!;
    const c = bodyIndex[i + 2]!;
    if (cover[a]! <= 0 && cover[b]! <= 0 && cover[c]! <= 0) continue;
    for (const v of [a, b, c]) {
      if (map[v] === -1) {
        map[v] = src.length;
        src.push(v);
        offs.push(rule.offset(verts[v]!));
        acc.push(rule.accent?.(verts[v]!) ?? OUT);
        cov.push(cover[v]!);
      }
      tris.push(map[v]!);
    }
  }
  if (!tris.length) return null;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(src.length * 3);
  const nor = new Float32Array(src.length * 3);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('accent', new THREE.BufferAttribute(Float32Array.from(acc), 1));
  g.setAttribute('cover', new THREE.BufferAttribute(Float32Array.from(cov), 1));
  g.setIndex(
    src.length > 65535
      ? new THREE.Uint32BufferAttribute(tris, 1)
      : new THREE.Uint16BufferAttribute(tris, 1),
  );
  return {
    geometry: g,
    update(bodyPos, bodyNor) {
      for (let i = 0; i < src.length; i++) {
        const s = src[i]! * 3;
        const o = offs[i]!;
        const nx = bodyNor[s]!;
        const ny = bodyNor[s + 1]!;
        const nz = bodyNor[s + 2]!;
        pos[i * 3] = bodyPos[s]! + nx * o;
        pos[i * 3 + 1] = bodyPos[s + 1]! + ny * o;
        pos[i * 3 + 2] = bodyPos[s + 2]! + nz * o;
        nor[i * 3] = nx;
        nor[i * 3 + 1] = ny;
        nor[i * 3 + 2] = nz;
      }
      (g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (g.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
      g.computeBoundingSphere();
    },
  };
}

/** Vertex info for every body vertex, from the body geometry's baked attributes. */
export function vertexInfo(geometry: THREE.BufferGeometry, basis: ArrayLike<number>): VertexInfo[] {
  const part = geometry.getAttribute('_part') as THREE.BufferAttribute | undefined;
  const t = geometry.getAttribute('_t') as THREE.BufferAttribute | undefined;
  if (!part || !t) throw new Error('Body mesh has no _part/_t attributes; re-export the model');
  const out: VertexInfo[] = [];
  for (let i = 0; i < part.count; i++) {
    out.push({
      part: Math.round(part.getX(i)),
      t: t.getX(i),
      x: basis[i * 3]!,
      y: basis[i * 3 + 1]!,
      z: basis[i * 3 + 2]!,
    });
  }
  return out;
}
