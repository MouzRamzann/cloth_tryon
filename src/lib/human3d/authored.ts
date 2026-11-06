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
export function authoredShell(src: THREE.BufferGeometry, basis: ArrayLike<number>): Shell {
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
      g.getAttribute('position').needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    },
  };
}
