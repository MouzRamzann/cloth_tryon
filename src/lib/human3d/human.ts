/**
 * The realistic human (MakeHuman, CC0) built from assets/models/human.glb: one body mesh with a
 * morph target per presentation x build, fitted eyes, eyebrows, eyelashes and four hairstyles that
 * carry the same morph targets. Plain three.js: used by the app (expo-gl) and the review page.
 */
import * as THREE from 'three';

import type { BodyConfig } from '../body';
import { HAIR_COLORS, HAIR_STYLES, heightScaleOf, SKIN_TONES } from '../body';
import { easeInOutCubic } from '../mannequin3d/pose';
import { createCpuMorph, type CpuMorph } from './cpuMorph';
import { createSkinMaterial, type SkinMaterial } from './skinMaterial';

export type HumanMeta = {
  keys: string[];
  /** Stature per presentation (metres), before the height slider. */
  stature: Record<string, number>;
  macroAxes: string[];
  bustFor: string[];
  localAxes: string[];
  textures: Record<string, string>;
  hair: Record<string, string>;
};

export type HumanTextures = Partial<Record<string, THREE.Texture>>;

export const HAIR_PARTS = HAIR_STYLES.map((h) => `hair_${h.id}`);
const FACE_PARTS = ['eyes', 'eyebrows', 'eyelashes'] as const;

/**
 * Morph weights for a body config. The model's basis is the "person" body; presentation bases,
 * per-presentation macro deltas (fat, muscle, bust) and the anatomical +/- targets add on top.
 */
export function morphWeights(
  b: Pick<BodyConfig, 'presentation' | 'shape'>,
  meta: Pick<HumanMeta, 'macroAxes' | 'bustFor' | 'localAxes'>,
): Record<string, number> {
  const w: Record<string, number> = {};
  const p = b.presentation;
  if (p !== 'person') w[`p:${p}`] = 1;
  const shape = b.shape as Record<string, number>;
  for (const axis of meta.macroAxes) {
    if (axis === 'bust' && !meta.bustFor.includes(p)) continue;
    const v = shape[axis] ?? 0;
    if (v) w[`${p}:${axis}${v > 0 ? '+' : '-'}`] = Math.abs(v);
  }
  for (const axis of meta.localAxes) {
    const v = shape[axis] ?? 0;
    if (v) w[`${axis}${v > 0 ? '+' : '-'}`] = Math.abs(v);
  }
  return w;
}

/** Linear blend of two weight sets. */
export function blendWeights(a: Record<string, number>, b: Record<string, number>, k: number) {
  const out: Record<string, number> = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const v = (a[key] ?? 0) * (1 - k) + (b[key] ?? 0) * k;
    if (v) out[key] = v;
  }
  return out;
}

const topFor = (b: Pick<BodyConfig, 'presentation'>) => (b.presentation === 'man' ? 0 : 1);

export type Human = {
  root: THREE.Group;
  skin: SkinMaterial;
  /** The body mesh (garments are built over it) and its unmorphed positions. */
  body: THREE.Mesh | null;
  basis: Float32Array;
  /** Increments whenever the body shape changes (garments refit when it does). */
  bodyVersion(): number;
  /** Current centres of the left (+x) and right eye, in body-mesh space. */
  eyeCenters(): { left: THREE.Vector3; right: THREE.Vector3 } | null;
  /** Pose `k` (0..1, un-eased) of the way from `prev` to `next`. */
  update(prev: BodyConfig, next: BodyConfig, k: number): void;
  dispose(): void;
};

/** Hair textures are mid-brown; this multiplier brings the palette colour through the texture. */
const HAIR_TINT = 2.2;

export function createHuman(
  gltfScene: THREE.Object3D,
  meta: HumanMeta,
  textures: HumanTextures,
): Human {
  const root = new THREE.Group();
  root.name = 'human';
  root.add(gltfScene);

  const meshes = new Map<string, THREE.Mesh>();
  gltfScene.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    // Blender names the object; the glTF node may wrap the mesh, so check both.
    const name =
      [mesh.name, mesh.parent?.name ?? ''].find((n) => meta.textures[n] || n === 'body') ??
      mesh.name;
    meshes.set(name, mesh);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // morphs move vertices outside the base bounds
  });

  const skin = createSkinMaterial();
  const body = meshes.get('body');
  let bodyMorph: CpuMorph | null = null;
  const basis = body
    ? Float32Array.from(body.geometry.getAttribute('position').array as Float32Array)
    : new Float32Array();
  if (body) {
    body.material = skin;
    // The body is morphed on the CPU so its normals (and therefore its muscles) are lit correctly.
    const names = { ...(body.morphTargetDictionary ?? {}) };
    bodyMorph = createCpuMorph(body.geometry, names);
    body.morphTargetDictionary = undefined;
    body.morphTargetInfluences = undefined;
    body.updateMorphTargets();
  }
  let lastBodyKey = '';
  let version = 0;
  let lastWeights: Record<string, number> = {};

  // Eye centres for glasses: basis centroid per side plus each morph target's centroid shift.
  const eyes = meshes.get('eyes');
  const eyeData = (() => {
    if (!eyes) return null;
    const pos = eyes.geometry.getAttribute('position');
    const sides = [0, 1].map(() => ({ c: new THREE.Vector3(), n: 0, d: [] as THREE.Vector3[] }));
    const side = (i: number) => (pos.getX(i) >= 0 ? 0 : 1);
    for (let i = 0; i < pos.count; i++) {
      const s = sides[side(i)]!;
      s.c.x += pos.getX(i);
      s.c.y += pos.getY(i);
      s.c.z += pos.getZ(i);
      s.n++;
    }
    const targets = eyes.geometry.morphAttributes.position ?? [];
    for (const s of sides) {
      s.c.divideScalar(Math.max(1, s.n));
      s.d = targets.map(() => new THREE.Vector3());
    }
    targets.forEach((t, k) => {
      for (let i = 0; i < t.count; i++) {
        const s = sides[side(i)]!;
        s.d[k]!.x += t.getX(i) / s.n;
        s.d[k]!.y += t.getY(i) / s.n;
        s.d[k]!.z += t.getZ(i) / s.n;
      }
    });
    return { sides, dict: { ...(eyes.morphTargetDictionary ?? {}) } };
  })();

  const materials: THREE.Material[] = [skin];
  const hairMats = new Map<string, THREE.MeshStandardMaterial>();
  for (const part of [...FACE_PARTS, ...HAIR_PARTS]) {
    const mesh = meshes.get(part);
    if (!mesh) continue;
    const isHair = part.startsWith('hair_');
    const mat = new THREE.MeshStandardMaterial({
      map: textures[part] ?? null,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: isHair ? 0.6 : part === 'eyes' ? 0.25 : 0.8,
      color: part === 'eyes' ? '#ffffff' : '#ffffff',
    });
    mesh.material = mat;
    materials.push(mat);
    if (isHair) hairMats.set(part, mat);
  }

  const setMorphs = (mesh: THREE.Mesh, weights: Record<string, number>) => {
    const dict = mesh.morphTargetDictionary;
    const inf = mesh.morphTargetInfluences;
    if (!dict || !inf) return;
    inf.fill(0);
    for (const [key, v] of Object.entries(weights)) {
      const i = dict[key];
      if (i !== undefined) inf[i] = v;
    }
  };

  const color = new THREE.Color();
  return {
    root,
    skin,
    body: body ?? null,
    basis,
    bodyVersion: () => version,
    eyeCenters() {
      if (!eyeData) return null;
      const [left, right] = eyeData.sides.map((s) => {
        const c = s.c.clone();
        for (const [key, w] of Object.entries(lastWeights)) {
          const i = eyeData.dict[key];
          if (i !== undefined) c.addScaledVector(s.d[i]!, w);
        }
        return c;
      });
      return { left: left!, right: right! };
    },
    update(prev, next, kRaw) {
      const k = easeInOutCubic(kRaw);
      const weights = blendWeights(morphWeights(prev, meta), morphWeights(next, meta), k);
      for (const mesh of meshes.values()) if (mesh !== body) setMorphs(mesh, weights);
      const bodyKey = JSON.stringify(weights);
      lastWeights = weights;
      if (bodyMorph && bodyKey !== lastBodyKey) {
        lastBodyKey = bodyKey;
        bodyMorph.apply(weights);
        version++;
      }
      const a = prev.presentation;
      const b = next.presentation;

      skin.setSkin(
        '#' +
          new THREE.Color(SKIN_TONES.find((s) => s.id === prev.skinTone)!.hex)
            .lerp(new THREE.Color(SKIN_TONES.find((s) => s.id === next.skinTone)!.hex), k)
            .getHexString(),
      );
      skin.setTop(topFor(prev) + (topFor(next) - topFor(prev)) * k);
      skin.setStature(
        (meta.stature[a] ?? 1.66) + ((meta.stature[b] ?? 1.66) - (meta.stature[a] ?? 1.66)) * k,
      );

      const style = k < 0.5 ? prev.hairStyle : next.hairStyle;
      color
        .set(HAIR_COLORS.find((c) => c.id === prev.hairColor)!.hex)
        .lerp(new THREE.Color(HAIR_COLORS.find((c) => c.id === next.hairColor)!.hex), k)
        .multiplyScalar(HAIR_TINT);
      for (const [part, mat] of hairMats) {
        const mesh = meshes.get(part)!;
        mesh.visible = part === `hair_${style}`;
        mat.color.copy(color);
      }

      const hs =
        heightScaleOf(prev.shape) + (heightScaleOf(next.shape) - heightScaleOf(prev.shape)) * k;
      const ws = 1 + (hs - 1) * 0.35;
      root.scale.set(ws, hs, ws);
    },
    dispose() {
      gltfScene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      for (const m of materials) m.dispose();
      for (const t of Object.values(textures)) t?.dispose();
    },
  };
}
