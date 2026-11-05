/**
 * Smooth transitions between body configs: measurements, height and colours blend over MORPH_S
 * seconds; presentation and hairstyle switch at the halfway point. Shared by the app and the
 * teardown review page so both animate identically.
 */
import * as THREE from 'three';

import type { BodyConfig } from '../body';
import { blendMeasurements } from './body3d';
import { poseFor, type MannequinPose } from './mannequin';

export const MORPH_S = 0.8;

export const easeInOutCubic = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};

const mixHex = (a: string, b: string, k: number) =>
  '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

/** Pose `k` (0..1, un-eased) of the way from `prev` to `next`. */
export function morphPose(prev: BodyConfig, next: BodyConfig, k: number): MannequinPose {
  const a = poseFor(prev);
  const b = poseFor(next);
  const e = easeInOutCubic(k);
  if (e >= 1) return b;
  return {
    ...b,
    presentation: e < 0.5 ? a.presentation : b.presentation,
    m: blendMeasurements(a.m, b.m, e),
    heightScale: a.heightScale + (b.heightScale - a.heightScale) * e,
    skin: mixHex(a.skin, b.skin, e),
    hairStyle: e < 0.5 ? a.hairStyle : b.hairStyle,
    hairColor: mixHex(a.hairColor, b.hairColor, e),
  };
}
