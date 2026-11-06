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
  /** Draped garments that follow the smoothed body (see `smoothedBody`). */
  const draped = new WeakSet<Shell>();

  // Body vertex neighbours, for smoothing how the body changed shape.
  const nVerts = verts.length;
  const neighbours: number[][] = Array.from({ length: nVerts }, () => []);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i]!;
    const b = index[i + 1]!;
    const c = index[i + 2]!;
    neighbours[a]!.push(b, c);
    neighbours[b]!.push(a, c);
    neighbours[c]!.push(a, b);
  }
  /**
   * The body as draped garments should see it: the basis plus a smoothed version of how the body
   * changed. Cloth bridges small features (nipples, navel, muscle striations) instead of
   * shrink-wrapping them, so garments follow the overall shape change only.
   */
  function smoothedBody(pos: Float32Array, nor: Float32Array): Float32Array {
    const basis = human.basis;
    let d = new Float32Array(nVerts * 3);
    for (let i = 0; i < d.length; i++) d[i] = pos[i]! - basis[i]!;
    let next = new Float32Array(d.length);
    for (let it = 0; it < 10; it++) {
      for (let v = 0; v < nVerts; v++) {
        const nb = neighbours[v]!;
        let x = 0;
        let y = 0;
        let z = 0;
        for (const o of nb) {
          x += d[o * 3]!;
          y += d[o * 3 + 1]!;
          z += d[o * 3 + 2]!;
        }
        const k = nb.length ? 1 / nb.length : 0;
        next[v * 3] = d[v * 3]! * 0.5 + x * k * 0.5;
        next[v * 3 + 1] = d[v * 3 + 1]! * 0.5 + y * k * 0.5;
        next[v * 3 + 2] = d[v * 3 + 2]! * 0.5 + z * k * 0.5;
      }
      [d, next] = [next, d];
    }
    // Never further in than the skin: where the body moved out more than the smoothed field (the
    // under-bust, a flexed muscle), take the body's own outward movement.
    for (let v = 0; v < nVerts; v++) {
      const o = v * 3;
      const nx = nor[o]!;
      const ny = nor[o + 1]!;
      const nz = nor[o + 2]!;
      const out =
        (pos[o]! - basis[o]! - d[o]!) * nx +
        (pos[o + 1]! - basis[o + 1]! - d[o + 1]!) * ny +
        (pos[o + 2]! - basis[o + 2]! - d[o + 2]!) * nz;
      if (out > 0) {
        d[o] = d[o]! + nx * out;
        d[o + 1] = d[o + 1]! + ny * out;
        d[o + 2] = d[o + 2]! + nz * out;
      }
    }
    for (let i = 0; i < d.length; i++) d[i] = basis[i]! + d[i]!;
    return d;
  }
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

  /** Chest line (torso t 0.72, where a top hangs from) and torso depth centre, per body shape. */
  const chestRing = verts.flatMap((v, i) =>
    v.part === PART.torso && Math.abs(v.t - 0.72) < 0.03 ? [i] : [],
  );
  const hangOptions = {
    isTorso: (b: number) => verts[b]?.part === PART.torso,
    frame: (p: ArrayLike<number>) => {
      let y = 0;
      let z = 0;
      for (const i of chestRing) {
        y += p[i * 3 + 1]!;
        z += p[i * 3 + 2]!;
      }
      const k = 1 / Math.max(1, chestRing.length);
      return { fromY: y * k, cz: z * k };
    },
  };

  function build(slot: Slot, item: ItemState): Item | null {
    const g = getGarment(item.garmentId);
    const found = source(g.id, item.fit);
    if (found === 'pending') return null;
    const group = new THREE.Group();
    group.name = `garment:${slot}`;
    const garment = found ?? undefined;
    const rule = garment ? null : shellRule(g.id, item.fit);
    const shell = garment
      ? authoredShell(garment.fabric, human.basis, {
          hang: slot === 'top' || slot === 'outer' ? hangOptions : undefined,
        })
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
    if (garment?.detail) material.setDetail(garment.detail.texture, garment.detail.gain);
    // Textured shoes carry their own soles.
    if (sole && !garment?.detail)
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
    if (shell && garment) draped.add(shell);
    const extraShells: Shell[] = [];
    if (garment?.trim) {
      const trimShell = authoredShell(garment.trim, human.basis);
      const trimMat = createFabricMaterial({ roughness: 0.7, hasAccent: false, trim: true });
      disposables.push(trimMat);
      add(trimShell.geometry, trimMat);
      extraShells.push(trimShell);
      draped.add(trimShell);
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
        const smooth = [...items.values()].some((it) => it.shell && draped.has(it.shell))
          ? smoothedBody(p, n)
          : p;
        for (const it of items.values()) {
          for (const sh of [it.shell, ...it.extraShells]) {
            if (sh) sh.update(draped.has(sh) ? smooth : p, n);
          }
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
