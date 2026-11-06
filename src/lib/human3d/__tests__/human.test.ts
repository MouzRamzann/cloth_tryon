import * as THREE from 'three';

import { DEFAULT_BODY, shapeForBuild } from '../../body';
import { createCpuMorph } from '../cpuMorph';
import { blendWeights, morphWeights } from '../human';

const META = require('../../../../assets/models/human.json');

describe('morphWeights', () => {
  it('maps presentation, macros and local axes to the exported target names', () => {
    const w = morphWeights(
      {
        presentation: 'man',
        shape: { ...shapeForBuild('average'), muscle: 0.6, fat: -0.4, arms: 1, bust: 0.9 },
      },
      META,
    );
    expect(w).toEqual({ 'p:man': 1, 'man:muscle+': 0.6, 'man:fat-': 0.4, 'arms+': 1 });
    for (const key of Object.keys(w)) expect(META.keys).toContain(key);
  });

  it('applies bust only where it exists and treats person as the basis', () => {
    const w = morphWeights(
      { presentation: 'person', shape: { ...DEFAULT_BODY.shape, bust: -0.5 } },
      META,
    );
    expect(w).toEqual({ 'person:bust-': 0.5 });
  });

  it('every target used by the presets exists in the model', () => {
    for (const build of ['slim', 'average', 'curvy', 'broad'] as const) {
      for (const p of ['woman', 'man', 'person'] as const) {
        for (const key of Object.keys(
          morphWeights({ presentation: p, shape: shapeForBuild(build) }, META),
        )) {
          expect(META.keys).toContain(key);
        }
      }
    }
  });

  it('blends weight sets linearly', () => {
    expect(blendWeights({ a: 1 }, { b: 1 }, 0.25)).toEqual({ a: 0.75, b: 0.25 });
    expect(blendWeights({ a: 1 }, { a: 0.5 }, 1)).toEqual({ a: 0.5 });
  });
});

describe('createCpuMorph', () => {
  it('adds weighted deltas, recomputes normals and welds seam vertices', () => {
    // Two triangles sharing an edge, with the shared vertices duplicated (a UV seam).
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3),
    );
    g.morphAttributes.position = [
      new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0], 3),
    ];
    g.morphTargetsRelative = true;
    const m = createCpuMorph(g, { lift: 0 });
    m.apply({ lift: 0.5 });
    const pos = g.getAttribute('position');
    expect(pos.getZ(1)).toBeCloseTo(0.5);
    expect(pos.getZ(3)).toBeCloseTo(0.5);
    const n = g.getAttribute('normal');
    // Vertices 1 and 3 share a position, so they share a normal.
    expect([n.getX(1), n.getY(1), n.getZ(1)]).toEqual([n.getX(3), n.getY(3), n.getZ(3)]);
    m.apply({});
    expect(pos.getZ(1)).toBe(0);
    expect(g.morphAttributes.position).toBeUndefined();
  });
});
