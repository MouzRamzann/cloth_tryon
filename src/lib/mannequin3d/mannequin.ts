/**
 * The 3D mannequin as a three.js group. `update(pose)` takes a body config (or measurements being
 * morphed between two builds) and rebuilds only what changed. Pure three.js: the app renders it
 * through @react-three/fiber on expo-gl; the teardown review page renders it in a browser.
 */
import * as THREE from 'three';

import { basicHairStyle, HAIR_COLORS, HEIGHT_SCALE, SKIN_TONES, type BodyConfig } from '../body';
import type { GenPresentation, Measurements } from '../templates/generator/measurements';
import { bodySections, measurements, mirror, type BodySections } from './body3d';
import { hairGeometry, type HairStyle } from './hair3d';
import { loftGeometry } from './loft';

export type MannequinPose = {
  presentation: GenPresentation;
  /** Measurements to build (blend two sets to morph between builds). */
  m: Measurements;
  heightScale: number;
  skin: string;
  hairStyle: HairStyle;
  hairColor: string;
};

export function poseFor(body: BodyConfig): MannequinPose {
  return {
    presentation: body.presentation,
    m: measurements(body.presentation, body.build),
    heightScale: HEIGHT_SCALE[body.height],
    skin: SKIN_TONES.find((s) => s.id === body.skinTone)!.hex,
    hairStyle: basicHairStyle(body.hairStyle),
    hairColor: HAIR_COLORS.find((c) => c.id === body.hairColor)!.hex,
  };
}

const PARTS = [
  'torso',
  'neck',
  'head',
  'legR',
  'legL',
  'footR',
  'footL',
  'armR',
  'armL',
  'handR',
  'handL',
] as const;
type Part = (typeof PARTS)[number];

function partGeometries(b: BodySections): Record<Part, THREE.BufferGeometry> {
  const ring = 48;
  return {
    torso: loftGeometry(b.torso, { ring: 64, sub: 8 }),
    neck: loftGeometry(b.neck, { ring }),
    head: loftGeometry(b.head, { ring: 56, sub: 8 }),
    legR: loftGeometry(b.legR, { ring }),
    legL: loftGeometry(mirror(b.legR), { ring }),
    footR: loftGeometry(b.footR, { ring: 32 }),
    footL: loftGeometry(mirror(b.footR), { ring: 32 }),
    armR: loftGeometry(b.armR, { ring: 40 }),
    armL: loftGeometry(mirror(b.armR), { ring: 40 }),
    handR: loftGeometry(b.handR, { ring: 32 }),
    handL: loftGeometry(mirror(b.handR), { ring: 32 }),
  };
}

const keyOf = (p: MannequinPose) =>
  `${p.presentation}|${Object.values(p.m)
    .map((v) => v.toFixed(2))
    .join(',')}`;

export type Mannequin = {
  root: THREE.Group;
  body: THREE.Group;
  skinMaterial: THREE.MeshStandardMaterial;
  hairMaterial: THREE.MeshStandardMaterial;
  update(pose: MannequinPose): void;
  /** The current pose's sections (garments are built from these). */
  sections(): BodySections;
  dispose(): void;
};

export function createMannequin(): Mannequin {
  const root = new THREE.Group();
  root.name = 'mannequin';
  const body = new THREE.Group();
  root.add(body);
  const skinMaterial = new THREE.MeshStandardMaterial({
    color: '#C99470',
    roughness: 0.55,
    metalness: 0,
  });
  const hairMaterial = new THREE.MeshStandardMaterial({
    color: '#2B1D14',
    roughness: 0.62,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  const meshes = Object.fromEntries(
    PARTS.map((p) => {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), skinMaterial);
      mesh.name = p;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      body.add(mesh);
      return [p, mesh];
    }),
  ) as unknown as Record<Part, THREE.Mesh>;

  const sphere = new THREE.SphereGeometry(1, 40, 28);
  const bust = [new THREE.Mesh(sphere, skinMaterial), new THREE.Mesh(sphere, skinMaterial)];
  const ears = [new THREE.Mesh(sphere, skinMaterial), new THREE.Mesh(sphere, skinMaterial)];
  for (const m of [...bust, ...ears]) {
    m.castShadow = true;
    body.add(m);
  }
  const hair = new THREE.Mesh(new THREE.BufferGeometry(), hairMaterial);
  hair.name = 'hair';
  hair.castShadow = true;
  body.add(hair);

  let bodyKey = '';
  let hairKey = '';
  let current: BodySections | null = null;

  return {
    root,
    body,
    skinMaterial,
    hairMaterial,
    sections: () => current!,
    update(pose) {
      const k = keyOf(pose);
      if (k !== bodyKey) {
        bodyKey = k;
        current = bodySections(pose.m, pose.presentation);
        const geos = partGeometries(current);
        for (const p of PARTS) {
          meshes[p].geometry.dispose();
          meshes[p].geometry = geos[p];
        }
        const b = current.bustR;
        bust.forEach((mesh, i) => {
          mesh.visible = !!b;
          if (!b) return;
          mesh.position.set(i ? -b.c[0] : b.c[0], b.c[1], b.c[2]);
          mesh.scale.set(...b.r);
        });
        ears.forEach((mesh, i) => {
          const e = current!.earR;
          mesh.position.set(i ? -e.c[0] : e.c[0], e.c[1], e.c[2]);
          mesh.scale.set(...e.r);
        });
      }
      const hk = `${k}|${pose.hairStyle}`;
      if (hk !== hairKey) {
        hairKey = hk;
        hair.geometry.dispose();
        hair.geometry = hairGeometry(pose.hairStyle, pose.m);
      }
      skinMaterial.color.set(pose.skin);
      hairMaterial.color.set(pose.hairColor);
      // Height stretches from the floor; width follows a little (like the 2D figure).
      const ws = 1 + (pose.heightScale - 1) * 0.35;
      root.scale.set(ws, pose.heightScale, ws);
    },
    dispose() {
      for (const p of PARTS) meshes[p].geometry.dispose();
      hair.geometry.dispose();
      sphere.dispose();
      skinMaterial.dispose();
      hairMaterial.dispose();
    },
  };
}
