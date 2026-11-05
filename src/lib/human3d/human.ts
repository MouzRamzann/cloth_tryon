/**
 * The realistic human (MakeHuman, CC0) built from assets/models/human.glb: one body mesh with a
 * morph target per presentation x build, fitted eyes, eyebrows, eyelashes and four hairstyles that
 * carry the same morph targets. Plain three.js: used by the app (expo-gl) and the review page.
 */
import * as THREE from 'three';

import type { BodyConfig } from '../body';
import { HAIR_COLORS, HEIGHT_SCALE, SKIN_TONES } from '../body';
import { easeInOutCubic } from '../mannequin3d/pose';
import { createSkinMaterial, type SkinMaterial } from './skinMaterial';

export type HumanMeta = {
  morphs: string[];
  stature: Record<string, number>;
  textures: Record<string, string>;
  hair: Record<string, string>;
};

export type HumanTextures = Partial<Record<string, THREE.Texture>>;

export const HAIR_PARTS = ['hair_crop', 'hair_wavy', 'hair_long', 'hair_curly'] as const;
const FACE_PARTS = ['eyes', 'eyebrows', 'eyelashes'] as const;

export const comboOf = (b: Pick<BodyConfig, 'presentation' | 'build'>) =>
  `${b.presentation}_${b.build}`;
const topFor = (b: Pick<BodyConfig, 'presentation'>) => (b.presentation === 'man' ? 0 : 1);

export type Human = {
  root: THREE.Group;
  skin: SkinMaterial;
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
  if (body) body.material = skin;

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

  const setMorph = (mesh: THREE.Mesh, a: string, b: string, k: number) => {
    const dict = mesh.morphTargetDictionary;
    const inf = mesh.morphTargetInfluences;
    if (!dict || !inf) return;
    inf.fill(0);
    const ia = dict[a];
    const ib = dict[b];
    if (ia !== undefined) inf[ia] = (inf[ia] ?? 0) + (1 - k);
    if (ib !== undefined) inf[ib] = (inf[ib] ?? 0) + k;
  };

  const color = new THREE.Color();
  return {
    root,
    skin,
    update(prev, next, kRaw) {
      const k = easeInOutCubic(kRaw);
      const a = comboOf(prev);
      const b = comboOf(next);
      for (const mesh of meshes.values()) setMorph(mesh, a, b, k);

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
        HEIGHT_SCALE[prev.height] + (HEIGHT_SCALE[next.height] - HEIGHT_SCALE[prev.height]) * k;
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
