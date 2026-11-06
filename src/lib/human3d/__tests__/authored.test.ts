import * as THREE from 'three';

import {
  authoredShell,
  findAuthored,
  garmentFromScene,
  mapSource,
  type AuthoredGarment,
} from '../authored';

/** One garment triangle bound to body triangle (0, 1, 2) at its centre. */
function garment() {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, 1, 0.1, 1, 1, 0.1, 0, 2, 0.1]), 3),
  );
  g.setAttribute(
    '_bi',
    new THREE.BufferAttribute(new Float32Array([0, 1, 2, 0, 1, 2, 0, 1, 2]), 3),
  );
  const third = 1 / 3;
  g.setAttribute('_bw', new THREE.BufferAttribute(new Float32Array(9).fill(third), 3));
  g.setAttribute('_accent', new THREE.BufferAttribute(new Float32Array([1, 0, 0]), 1));
  g.setIndex([0, 1, 2]);
  return g;
}

describe('authored garments', () => {
  const basis = new Float32Array([0, 1, 0, 1, 1, 0, 0, 2, 0]);

  it('moves with the skin it is bound to, keeping its offset', () => {
    const shell = authoredShell(garment(), basis);
    const grown = basis.map((v, i) => (i % 3 === 2 ? v + 0.05 : v)); // body pushed forward 5 cm
    shell.update(grown, new Float32Array(9));
    const p = shell.geometry.getAttribute('position').array as Float32Array;
    for (let i = 2; i < 9; i += 3) expect(p[i]).toBeCloseTo(0.15);
  });

  it('is unchanged on the body it was draped on', () => {
    const shell = authoredShell(garment(), basis);
    shell.update(basis, new Float32Array(9));
    expect(Array.from(shell.geometry.getAttribute('position').array)).toEqual(
      Array.from(new Float32Array([0, 1, 0.1, 1, 1, 0.1, 0, 2, 0.1])),
    );
  });

  it('maps accent to the signed form the fabric shader uses and is fully covered', () => {
    const g = authoredShell(garment(), basis).geometry;
    expect(Array.from(g.getAttribute('accent').array)).toEqual([1, -1, -1]);
    expect(Array.from(g.getAttribute('cover').array)).toEqual([1, 1, 1]);
  });

  it('refuses a garment without a body binding', () => {
    const g = garment();
    g.deleteAttribute('_bi');
    expect(() => authoredShell(g, basis)).toThrow(/binding/);
  });

  it('finds the exact fit, else another fit of the same garment', () => {
    const lib = new Map<string, AuthoredGarment>([
      ['straight-jeans|straight', { fabric: garment() }],
    ]);
    expect(findAuthored(lib, 'straight-jeans', 'straight')).toBe(
      lib.get('straight-jeans|straight'),
    );
    expect(findAuthored(lib, 'straight-jeans', 'slim')).toBe(lib.get('straight-jeans|straight'));
    expect(findAuthored(lib, 'chinos', 'slim')).toBeUndefined();
  });

  it('reads fabric and trim meshes from a garment file', () => {
    const scene = new THREE.Group();
    const fabric = new THREE.Mesh(garment());
    fabric.name = 'fabric';
    const trim = new THREE.Mesh(garment());
    trim.name = 'trim';
    scene.add(fabric, trim);
    const g = garmentFromScene(scene)!;
    expect(g.fabric).toBe(fabric.geometry);
    expect(g.trim).toBe(trim.geometry);
  });

  it('a map source returns the garment, or null when there is no draped version', () => {
    const tee = { fabric: garment() };
    const source = mapSource(new Map([['crew-neck-tshirt|regular', tee]]));
    expect(source('crew-neck-tshirt', 'oversized')).toBe(tee);
    expect(source('watch', undefined)).toBeNull();
  });
});
