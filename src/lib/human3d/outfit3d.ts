/**
 * Dresses the 3D human: one body-fitted shell per worn item (see garments3d.ts), plus the few
 * pieces that aren't shells (glasses, cap brim, backpack body). Shells refit whenever the body
 * changes shape; an item's geometry is rebuilt only when its garment or fit changes.
 */
import * as THREE from 'three';

import { getGarment } from '../catalog';
import type { ItemState, Outfit } from '../outfit';
import { SLOTS, type Slot } from '../outfitSpec';
import { authoredShell, mapSource, type AuthoredGarment, type GarmentSource } from './authored';
import { createFabricMaterial, type FabricMaterial, type Weave } from './fabric';
import {
  buildShell,
  CHUNKY_SOLE,
  LAYER,
  PART,
  shellRule,
  SOLE,
  vertexInfo,
  type Shell,
  type VertexInfo,
} from './garments3d';
import type { Human } from './human';

type Item = {
  key: string;
  group: THREE.Group;
  shell: Shell | null;
  /** Further shells of the same garment (trims). */
  extraShells: Shell[];
  material: FabricMaterial;
  fabricLinked: FabricMaterial[];
  /** Repositions non-shell pieces from the current body. */
  place?: () => void;
  dispose(): void;
};

/** Cloth per garment (see fabric.ts weaves). */
const WEAVE: Record<string, Weave> = {
  'crew-neck-tshirt': 'jersey',
  'tank-top': 'jersey',
  'camp-collar-shirt': 'shirting',
  'zip-up-hoodie': 'fleece',
  overshirt: 'twill',
  'bomber-jacket': 'nylon',
  'cargo-pants': 'twill',
  'straight-jeans': 'denim',
  chinos: 'twill',
  backpack: 'nylon',
  cap: 'twill',
};

const ROUGHNESS: Record<string, number> = {
  'chain-necklace': 0.3,
  watch: 0.5,
  sunglasses: 0.35,
  boots: 0.6,
  loafers: 0.5,
};

export type Outfit3D = {
  /** Apply an outfit (call after `human.update`). Returns true if anything changed on screen. */
  sync(outfit: Outfit): boolean;
  /** Meshes for tap hit-testing; each has `userData.slot`. */
  pickables(): THREE.Object3D[];
  dispose(): void;
};

/** Gives a plain geometry the shell attributes the fabric shader reads (fully covered). */
const withAccent = (g: THREE.BufferGeometry, accent: boolean) => {
  const n = g.getAttribute('position').count;
  g.setAttribute('accent', new THREE.BufferAttribute(new Float32Array(n).fill(accent ? 1 : -1), 1));
  g.setAttribute('cover', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  return g;
};

/**
 * `authored`: draped garment meshes by `garmentId|fit` (see authored.ts). Garments without one
 * fall back to a body shell.
 */
export function createOutfit3D(
  human: Human,
  authored: ReadonlyMap<string, AuthoredGarment> | GarmentSource = new Map(),
): Outfit3D {
  const body = human.body;
  if (!body?.parent) throw new Error('Human has no body mesh');
  const parent = body.parent;
  const verts: VertexInfo[] = vertexInfo(body.geometry, human.basis);
  const index = body.geometry.getIndex()!.array;
  const items = new Map<Slot, Item>();
  const source: GarmentSource = typeof authored === 'function' ? authored : mapSource(authored);
  let fitted = -1;

  const bodyPos = () => body.geometry.getAttribute('position').array as Float32Array;
  const bodyNor = () => body.geometry.getAttribute('normal').array as Float32Array;

  /** Average current position of body vertices matching `pick`. */
  const centre = (pick: (v: VertexInfo) => boolean) => {
    const p = bodyPos();
    const c = new THREE.Vector3();
    let n = 0;
    let minZ = Infinity;
    verts.forEach((v, i) => {
      if (!pick(v)) return;
      c.x += p[i * 3]!;
      c.y += p[i * 3 + 1]!;
      c.z += p[i * 3 + 2]!;
      minZ = Math.min(minZ, p[i * 3 + 2]!);
      n++;
    });
    return { c: c.divideScalar(Math.max(1, n)), minZ };
  };

  function build(slot: Slot, item: ItemState): Item | null {
    const g = getGarment(item.garmentId);
    const found = source(g.id, item.fit);
    if (found === 'pending') return null;
    const group = new THREE.Group();
    group.name = `garment:${slot}`;
    const draped = found ?? undefined;
    const rule = draped ? null : shellRule(g.id, item.fit);
    const shell = draped
      ? authoredShell(draped.fabric, human.basis)
      : rule
        ? buildShell(verts, index, rule)
        : null;
    const hasAccent =
      !!shell &&
      Array.from(shell.geometry.getAttribute('accent').array as Float32Array).some((a) => a > 0);
    const material = createFabricMaterial({
      roughness: ROUGHNESS[g.id],
      weave: WEAVE[g.id],
      hasAccent: hasAccent || g.id === 'cap' || g.id === 'backpack',
    });
    if (g.id === 'chain-necklace') material.metalness = 0.85;
    const sole = SOLE[g.id];
    if (draped?.detail) material.setDetail(draped.detail.texture, draped.detail.gain);
    // Textured shoes carry their own soles.
    if (sole && !draped?.detail)
      material.setSole(sole.height * (item.fit === 'chunky' ? CHUNKY_SOLE : 1), sole.color);
    const disposables: (THREE.BufferGeometry | THREE.Material)[] = [material];
    /** Materials that follow the garment's fill (trims: belt loops and edges in the fabric). */
    const fabricLinked: FabricMaterial[] = [];
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material = material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.renderOrder = LAYER[slot] ?? 0;
      m.userData.slot = slot;
      group.add(m);
      disposables.push(geo);
      return m;
    };
    if (shell) add(shell.geometry);
    const extraShells: Shell[] = [];
    if (draped?.trim) {
      const trimShell = authoredShell(draped.trim, human.basis);
      const trimMat = createFabricMaterial({ roughness: 0.7, hasAccent: false, trim: true });
      disposables.push(trimMat);
      add(trimShell.geometry, trimMat);
      extraShells.push(trimShell);
      fabricLinked.push(trimMat);
    }

    let place: (() => void) | undefined;
    if (g.id === 'sunglasses') {
      const lensMat = new THREE.MeshStandardMaterial({
        color: '#1F1C1A',
        roughness: 0.15,
        metalness: 0.2,
        transparent: true,
        opacity: 0.88,
      });
      disposables.push(lensMat);
      const frames = [0, 1].map(() =>
        add(withAccent(new THREE.TorusGeometry(0.021, 0.0028, 8, 32), false)),
      );
      const lenses = [0, 1].map(() => add(new THREE.CircleGeometry(0.02, 32), lensMat));
      const bridge = add(withAccent(new THREE.CylinderGeometry(0.0022, 0.0022, 0.018, 8), false));
      bridge.rotation.z = Math.PI / 2;
      place = () => {
        const eyes = human.eyeCenters();
        if (!eyes) return;
        [eyes.left, eyes.right].forEach((e, i) => {
          frames[i]!.position.set(e.x, e.y, e.z + 0.016);
          lenses[i]!.position.set(e.x, e.y, e.z + 0.0155);
        });
        bridge.position.set(
          (eyes.left.x + eyes.right.x) / 2,
          (eyes.left.y + eyes.right.y) / 2 + 0.004,
          eyes.left.z + 0.017,
        );
      };
    } else if (g.id === 'cap') {
      const brim = add(withAccent(new THREE.CircleGeometry(0.1, 32, 0, Math.PI), true));
      brim.scale.set(1, 0.8, 1);
      place = () => {
        const eyes = human.eyeCenters();
        if (!eyes) return;
        const y = (eyes.left.y + eyes.right.y) / 2 + 0.055;
        brim.position.set(0, y, (eyes.left.z + eyes.right.z) / 2 - 0.035);
        brim.rotation.set(-Math.PI / 2 + 0.2, 0, 0);
      };
    } else if (g.id === 'chain-necklace') {
      // A chain hanging from the base of the neck, dipping onto the chest at the front.
      const chain = add(new THREE.BufferGeometry());
      place = () => {
        const p = bodyPos();
        const ring = verts.flatMap((v, i) => (v.part === PART.neck && v.t < 0.06 ? [i] : []));
        if (!ring.length) return;
        let cx = 0,
          cy = 0,
          cz = 0,
          rx = 0,
          rz = 0;
        for (const i of ring) {
          cx += p[i * 3]!;
          cy += p[i * 3 + 1]!;
          cz += p[i * 3 + 2]!;
        }
        cx /= ring.length;
        cy /= ring.length;
        cz /= ring.length;
        for (const i of ring) {
          rx = Math.max(rx, Math.abs(p[i * 3]! - cx));
          rz = Math.max(rz, Math.abs(p[i * 3 + 2]! - cz));
        }
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k < 48; k++) {
          const a = (k / 48) * Math.PI * 2;
          const front = Math.max(0, Math.cos(a)); // 1 at the front (+z)
          pts.push(
            new THREE.Vector3(
              cx + Math.sin(a) * (rx + 0.012),
              cy - 0.01 - front * front * 0.06,
              cz + Math.cos(a) * (rz + 0.012) + front * 0.025,
            ),
          );
        }
        const geo = withAccent(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.0022, 6, true),
          false,
        );
        chain.geometry.dispose();
        chain.geometry = geo;
      };
    } else if (g.id === 'backpack') {
      const bag = add(withAccent(new THREE.BoxGeometry(0.3, 0.42, 0.13, 2, 2, 2), false));
      place = () => {
        const { c, minZ } = centre(
          (v) => v.part === PART.torso && v.t > 0.5 && v.t < 0.85 && v.z < 0,
        );
        bag.position.set(0, c.y - 0.03, minZ - 0.07);
      };
    }

    const out: Item = {
      key: `${g.id}|${item.fit ?? ''}`,
      group,
      shell,
      extraShells,
      material,
      fabricLinked,
      place,
      dispose() {
        parent.remove(group);
        group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        for (const d of disposables) d.dispose();
      },
    };
    parent.add(group);
    return out;
  }

  /** Lowest point of a garment's body (centre front/back, so long sleeves don't count). */
  function hemY(item: Item | undefined): number | null {
    const geo = item?.shell?.geometry;
    if (!geo) return null;
    const pos = geo.getAttribute('position').array as Float32Array;
    let minY = Infinity;
    for (let i = 0; i < pos.length; i += 3)
      if (Math.abs(pos[i]!) < 0.12) minY = Math.min(minY, pos[i + 1]!);
    return Number.isFinite(minY) ? minY : null;
  }

  /**
   * Layers hide what they cover, as in real life: an untucked top hides the trouser waistband, a
   * jacket hides the top under it except what shows below its hem. Each lower layer is cut just
   * below the lowest hem of the layers over it.
   */
  function applyCover() {
    const cutFor = (over: (Item | undefined)[]) => {
      const ys = over.map(hemY).filter((y): y is number => y !== null);
      return ys.length ? Math.min(...ys) + 0.012 : null;
    };
    const set = (it: Item | undefined, y: number | null) => {
      if (!it) return;
      it.material.setCutAbove(y);
      for (const m of it.fabricLinked) m.setCutAbove(y);
    };
    set(items.get('top'), cutFor([items.get('outer')]));
    set(items.get('bottom'), cutFor([items.get('top'), items.get('outer')]));
  }

  return {
    sync(outfit) {
      let changed = false;
      for (const slot of SLOTS) {
        const item = outfit[slot];
        const cur = items.get(slot);
        if (!item || !item.worn) {
          if (cur) {
            cur.dispose();
            items.delete(slot);
            changed = true;
          }
          continue;
        }
        const key = `${item.garmentId}|${item.fit ?? ''}`;
        let it = cur;
        if (!it || it.key !== key) {
          const next = build(slot, item);
          if (!next) continue; // still loading: keep showing what was there
          it?.dispose();
          it = next;
          items.set(slot, it);
          fitted = -1;
          changed = true;
        }
        it.material.setFill(item.fill);
        for (const m of it.fabricLinked) m.setFill(item.fill);
      }
      const v = human.bodyVersion();
      const refit = v !== fitted;
      if (v !== fitted) {
        fitted = v;
        const p = bodyPos();
        const n = bodyNor();
        for (const it of items.values()) {
          it.shell?.update(p, n);
          for (const x of it.extraShells) x.update(p, n);
          it.place?.();
        }
        changed = true;
      }
      if (refit || changed) applyCover();
      return changed;
    },
    pickables() {
      const out: THREE.Object3D[] = [];
      for (const it of items.values())
        it.group.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o));
      return out;
    },
    dispose() {
      for (const it of items.values()) it.dispose();
      items.clear();
    },
  };
}
