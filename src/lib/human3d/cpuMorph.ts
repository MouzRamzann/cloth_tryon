/**
 * CPU morphing with correct lighting. GPU morph targets in three.js move vertices but keep the
 * basis normals, so muscles that reshape the surface aren't lit as reshaped. For the body we blend
 * positions on the CPU (only when a slider changes) and recompute smooth normals, welding vertices
 * that share a position (UV seams) so no seam lines appear.
 */
import * as THREE from 'three';

export type CpuMorph = {
  /** Apply weights by target name; recomputes normals. */
  apply(weights: Record<string, number>): void;
};

export function createCpuMorph(
  geometry: THREE.BufferGeometry,
  names: Record<string, number>,
): CpuMorph {
  const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
  const base = Float32Array.from(pos.array as Float32Array);
  const targets = (geometry.morphAttributes.position ?? []).map(
    (a) => (a as THREE.BufferAttribute).array as Float32Array,
  );
  const relative = geometry.morphTargetsRelative;

  // Stop GPU morphing for this geometry: we write final positions ourselves.
  geometry.morphAttributes = {};

  // Weld groups: vertices with identical basis position share one normal.
  const n = pos.count;
  const groupOf = new Int32Array(n);
  const keyToGroup = new Map<string, number>();
  let groups = 0;
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(base[i * 3]! * 1e5)},${Math.round(base[i * 3 + 1]! * 1e5)},${Math.round(base[i * 3 + 2]! * 1e5)}`;
    let g = keyToGroup.get(key);
    if (g === undefined) {
      g = groups++;
      keyToGroup.set(key, g);
    }
    groupOf[i] = g;
  }
  const welded = groups < n;
  const acc = new Float32Array(groups * 3);

  const out = pos.array as Float32Array;
  return {
    apply(weights) {
      out.set(base);
      for (const [name, w] of Object.entries(weights)) {
        const t = targets[names[name] ?? -1];
        if (!t || !w) continue;
        if (relative) {
          for (let i = 0; i < out.length; i++) out[i]! += t[i]! * w;
        } else {
          for (let i = 0; i < out.length; i++) out[i]! += (t[i]! - base[i]!) * w;
        }
      }
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
      if (welded) {
        const nor = geometry.getAttribute('normal') as THREE.BufferAttribute;
        const na = nor.array as Float32Array;
        acc.fill(0);
        for (let i = 0; i < n; i++) {
          const g = groupOf[i]! * 3;
          acc[g]! += na[i * 3]!;
          acc[g + 1]! += na[i * 3 + 1]!;
          acc[g + 2]! += na[i * 3 + 2]!;
        }
        for (let i = 0; i < n; i++) {
          const g = groupOf[i]! * 3;
          const x = acc[g]!;
          const y = acc[g + 1]!;
          const z = acc[g + 2]!;
          const l = Math.hypot(x, y, z) || 1;
          na[i * 3] = x / l;
          na[i * 3 + 1] = y / l;
          na[i * 3 + 2] = z / l;
        }
        nor.needsUpdate = true;
      }
      geometry.computeBoundingSphere();
    },
  };
}
