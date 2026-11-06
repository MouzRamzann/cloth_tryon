/**
 * Authored garments: real garment meshes (draped with cloth simulation, see tools/garments/drape.py)
 * bound to the body. Each garment vertex stores the body triangle it rests on (_bi, three body
 * vertex indices) and its barycentric weights there (_bw). When the body changes shape, the
 * garment moves by the same displacement as that point of the skin, keeping its folds; this is
 * the same idea MakeHuman uses to fit clothes to its sliders.
 */
import * as THREE from 'three';

import type { Shell } from './garments3d';

export type AuthoredKey = `${string}|${string}`;
/** A draped garment: the cloth, plus trims (topstitching, belt loops, rivets) if it has any. */
export type AuthoredGarment = {
  fabric: THREE.BufferGeometry;
  trim?: THREE.BufferGeometry;
  /** Greyscale surface detail (leather grain, stitching), tinted by the fill; needs fabric UVs. */
  detail?: { texture: THREE.Texture; gain: number };
};
export const authoredKey = (garmentId: string, fit: string | undefined): AuthoredKey =>
  `${garmentId}|${fit ?? ''}`;

/** Meshes in a garment GLB: "fabric" and optionally "trim". */
export function garmentFromScene(scene: THREE.Object3D): AuthoredGarment | null {
  const parts: Record<string, THREE.BufferGeometry> = {};
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) parts[o.name] = (o as THREE.Mesh).geometry;
  });
  const fabric = parts.fabric ?? Object.values(parts)[0];
  return fabric ? { fabric, trim: parts.trim } : null;
}

/**
 * Where the outfit renderer gets draped garments: the garment, 'pending' while it loads (the
 * renderer waits rather than flashing a placeholder), or null if there is no draped version.
 */
export type GarmentSource = (
  garmentId: string,
  fit: string | undefined,
) => AuthoredGarment | 'pending' | null;

/** A source backed by a fixed map (tests, the preview). */
export const mapSource =
  (library: ReadonlyMap<string, AuthoredGarment>): GarmentSource =>
  (id, fit) =>
    findAuthored(library, id, fit) ?? null;

/** The draped geometry for a garment and fit; another fit of the same garment if that one isn't made yet. */
export function findAuthored(
  library: ReadonlyMap<string, AuthoredGarment>,
  garmentId: string,
  fit: string | undefined,
): AuthoredGarment | undefined {
  const exact = library.get(authoredKey(garmentId, fit));
  if (exact) return exact;
  for (const [k, g] of library) if (k.startsWith(`${garmentId}|`)) return g;
  return undefined;
}

/**
 * A shell for an authored garment. `basis` is the body's rest positions (the shape it was draped
 * on); `update` gets the current body positions.
 */
/**
 * Tops hang from the fullest point above: below `fromY` (chest height) fabric bound to the torso
 * is pushed out to at least the widest radius above it at that angle, so it falls straight past
 * the under-bust and a belly instead of clinging. Radii are around the vertical axis at x = 0, z = cz.
 */
export type HangOptions = {
  /** True for body vertices of the torso (sleeves are left alone). */
  isTorso: (bodyVertex: number) => boolean;
  /** Chest height and torso centre depth for the current body. */
  frame: (bodyPos: ArrayLike<number>) => { fromY: number; cz: number };
};

const HANG_ANGLES = 32;
const HANG_STEP = 0.03;

/** Pushes torso fabric below the chest out to the widest radius above it (see HangOptions). */
function hang(
  pos: Float32Array,
  torso: Uint8Array,
  fromY: number,
  cz: number,
  neighbours: readonly (readonly number[])[],
) {
  const n = torso.length;
  let minY = Infinity;
  for (let i = 0; i < n; i++) if (torso[i]) minY = Math.min(minY, pos[i * 3 + 1]!);
  if (!Number.isFinite(minY) || minY >= fromY) return;
  const top = fromY + 0.12;
  const rows = Math.ceil((top - minY) / HANG_STEP) + 2;
  const maxR = new Float32Array(rows * HANG_ANGLES);
  const coords = (i: number) => {
    const x = pos[i * 3]!;
    const z = pos[i * 3 + 2]! - cz;
    const fa = ((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * HANG_ANGLES;
    const fr = (top - pos[i * 3 + 1]!) / HANG_STEP;
    return { fa, fr, r: Math.hypot(x, z) };
  };
  for (let i = 0; i < n; i++) {
    if (!torso[i]) continue;
    const { fa, fr, r } = coords(i);
    const k =
      Math.min(rows - 1, Math.max(0, Math.floor(fr))) * HANG_ANGLES +
      (Math.floor(fa) % HANG_ANGLES);
    if (r > maxR[k]!) maxR[k] = r;
  }
  // Running max downward from the chest, then smoothed around the body.
  const fromRow = Math.floor((top - fromY) / HANG_STEP);
  const run = new Float32Array(HANG_ANGLES);
  for (let row = 0; row < rows; row++) {
    const o = row * HANG_ANGLES;
    for (let a = 0; a < HANG_ANGLES; a++) {
      run[a] = Math.max(run[a]!, maxR[o + a]!);
      if (row >= fromRow) maxR[o + a] = run[a]!;
    }
    if (row >= fromRow)
      for (let pass = 0; pass < 2; pass++) {
        const sm = new Float32Array(HANG_ANGLES);
        for (let a = 0; a < HANG_ANGLES; a++)
          sm[a] =
            (maxR[o + ((a + HANG_ANGLES - 1) % HANG_ANGLES)]! +
              2 * maxR[o + a]! +
              maxR[o + ((a + 1) % HANG_ANGLES)]!) /
            4;
        maxR.set(sm, o);
      }
  }
  // Bilinear lookup between bins.
  const lookup = (fa: number, fr: number) => {
    const a0 = Math.floor(fa - 0.5);
    const ta = fa - 0.5 - a0;
    const r0 = Math.min(rows - 1, Math.max(0, Math.floor(fr - 0.5)));
    const r1 = Math.min(rows - 1, r0 + 1);
    const tr = Math.min(1, Math.max(0, fr - 0.5 - r0));
    const at = (row: number, a: number) =>
      maxR[row * HANG_ANGLES + (((a % HANG_ANGLES) + HANG_ANGLES) % HANG_ANGLES)]!;
    const v0 = at(r0, a0) * (1 - ta) + at(r0, a0 + 1) * ta;
    const v1 = at(r1, a0) * (1 - ta) + at(r1, a0 + 1) * ta;
    return v0 * (1 - tr) + v1 * tr;
  };
  const moved = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const y = pos[i * 3 + 1]!;
    if (!torso[i] || y >= fromY) continue;
    const { fa, fr, r } = coords(i);
    // Ease in over the 6 cm below the chest line.
    const ease = Math.min(1, (fromY - y) / 0.06);
    const want = (lookup(fa, fr) - 0.003) * ease + r * (1 - ease);
    if (r < want && r > 1e-4) {
      const k = want / r;
      pos[i * 3] = pos[i * 3]! * k;
      pos[i * 3 + 2] = cz + (pos[i * 3 + 2]! - cz) * k;
      moved[i] = 1;
    }
  }
  // Relax the moved fabric with its neighbours so it reads as one smooth hanging surface.
  for (let it = 0; it < 3; it++) {
    const copy = pos.slice();
    for (let i = 0; i < n; i++) {
      if (!moved[i]) continue;
      const nb = neighbours[i]!;
      if (!nb.length) continue;
      let x = 0;
      let y = 0;
      let z = 0;
      for (const o of nb) {
        x += copy[o * 3]!;
        y += copy[o * 3 + 1]!;
        z += copy[o * 3 + 2]!;
      }
      const k = 1 / nb.length;
      pos[i * 3] = copy[i * 3]! * 0.5 + x * k * 0.5;
      pos[i * 3 + 1] = copy[i * 3 + 1]! * 0.5 + y * k * 0.5;
      pos[i * 3 + 2] = copy[i * 3 + 2]! * 0.5 + z * k * 0.5;
    }
  }
}

export function authoredShell(
  src: THREE.BufferGeometry,
  basis: ArrayLike<number>,
  opts: { hang?: HangOptions } = {},
): Shell {
  const rest = src.getAttribute('position');
  const bi = src.getAttribute('_bi');
  const bw = src.getAttribute('_bw');
  if (!bi || !bw) throw new Error('Authored garment has no body binding (_bi/_bw)');
  const n = rest.count;
  const base = Float32Array.from(rest.array as ArrayLike<number>);
  const idx = new Int32Array(n * 3);
  const w = Float32Array.from(bw.array as ArrayLike<number>);
  for (let i = 0; i < n * 3; i++) idx[i] = Math.round((bi.array as ArrayLike<number>)[i]!);

  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(base);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nor = src.getAttribute('normal');
  g.setAttribute(
    'normal',
    nor
      ? new THREE.BufferAttribute(Float32Array.from(nor.array as ArrayLike<number>), 3)
      : new THREE.BufferAttribute(new Float32Array(n * 3), 3),
  );
  const acc = src.getAttribute('_accent');
  const accent = new Float32Array(n);
  for (let i = 0; i < n; i++) accent[i] = acc && acc.getX(i) > 0.5 ? 1 : -1;
  g.setAttribute('accent', new THREE.BufferAttribute(accent, 1));
  g.setAttribute('cover', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  // Trim colours: alpha 1 = its own colour (thread, metal), 0 = the garment's fabric.
  const col = src.getAttribute('color');
  if (col) {
    const c = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      c[i * 4] = col.getX(i);
      c[i * 4 + 1] = col.getY(i);
      c[i * 4 + 2] = col.getZ(i);
      c[i * 4 + 3] = col.itemSize > 3 ? col.getW(i) : 1;
    }
    g.setAttribute('trimColor', new THREE.BufferAttribute(c, 4));
  }
  const edge = src.getAttribute('_edge');
  if (edge)
    g.setAttribute(
      'edge',
      new THREE.BufferAttribute(Float32Array.from(edge.array as ArrayLike<number>), 1),
    );
  const uv = src.getAttribute('uv');
  if (uv) g.setAttribute('uv', uv.clone());
  const index = src.getIndex();
  if (index) g.setIndex(index.clone());

  const torso = new Uint8Array(n);
  const neighbours: number[][] = [];
  if (opts.hang) {
    for (let i = 0; i < n; i++) {
      torso[i] = opts.hang.isTorso(idx[i * 3]!) ? 1 : 0;
      neighbours.push([]);
    }
    const ix = index?.array;
    if (ix)
      for (let t = 0; t < ix.length; t += 3) {
        const a = ix[t]!;
        const b = ix[t + 1]!;
        const c = ix[t + 2]!;
        neighbours[a]!.push(b, c);
        neighbours[b]!.push(a, c);
        neighbours[c]!.push(a, b);
      }
  }

  return {
    geometry: g,
    update(bodyPos) {
      for (let i = 0; i < n; i++) {
        let dx = 0;
        let dy = 0;
        let dz = 0;
        for (let k = 0; k < 3; k++) {
          const b = idx[i * 3 + k]! * 3;
          const wk = w[i * 3 + k]!;
          dx += wk * (bodyPos[b]! - basis[b]!);
          dy += wk * (bodyPos[b + 1]! - basis[b + 1]!);
          dz += wk * (bodyPos[b + 2]! - basis[b + 2]!);
        }
        pos[i * 3] = base[i * 3]! + dx;
        pos[i * 3 + 1] = base[i * 3 + 1]! + dy;
        pos[i * 3 + 2] = base[i * 3 + 2]! + dz;
      }
      if (opts.hang) {
        const { fromY, cz } = opts.hang.frame(bodyPos);
        hang(pos, torso, fromY, cz, neighbours);
      }
      g.getAttribute('position').needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    },
  };
}
