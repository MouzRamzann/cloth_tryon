/**
 * Skin material for the MakeHuman body with a built-in base layer (fitted briefs, plus a fitted
 * top for woman and person), so the body builder never shows a nude body.
 *
 * Hem lines are computed in the fragment shader from height as a fraction of the current body's
 * stature, so they are crisp at any zoom. The body's vertex colour (from
 * tools/makehuman/export_bodies.py) only marks where fabric may go: 1 on torso and legs, 0 on arms
 * and hands.
 */
import * as THREE from 'three';

export type SkinMaterial = THREE.MeshStandardMaterial & {
  setSkin(hex: string): void;
  setFabric(hex: string): void;
  /** 0 hides the top (man), 1 shows it. */
  setTop(amount: number): void;
  /** Stature of the displayed body in mesh units (metres), before any height scaling. */
  setStature(metres: number): void;
};

export const BASE_LAYER_FABRIC = '#D9CFC3';
/** Hem heights as fractions of stature (feet at 0). */
export const BRIEFS_BAND = [0.462, 0.548] as const;
export const TOP_BAND = [0.7, 0.785] as const;

export function createSkinMaterial(): SkinMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: '#C99470',
    roughness: 0.58,
    metalness: 0,
  }) as SkinMaterial;
  const uniforms = {
    uFabric: { value: new THREE.Color(BASE_LAYER_FABRIC) },
    uTop: { value: 1 },
    uStature: { value: 1.66 },
    uBriefs: { value: new THREE.Vector2(...BRIEFS_BAND) },
    uTopBand: { value: new THREE.Vector2(...TOP_BAND) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 color;\nvarying float vTorso;\nvarying float vY;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTorso = color.r;')
      // After morph targets are applied, so hems follow the displayed body.
      .replace(
        '#include <morphtarget_vertex>',
        '#include <morphtarget_vertex>\nvY = transformed.y;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uFabric; uniform float uTop; uniform float uStature;
uniform vec2 uBriefs; uniform vec2 uTopBand;
varying float vTorso; varying float vY;
float band(float f, vec2 b) {
  float w = fwidth(f) * 1.5;
  return smoothstep(b.x - w, b.x + w, f) * (1.0 - smoothstep(b.y - w, b.y + w, f));
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float f = vY / uStature;
float fabric = max(band(f, uBriefs), band(f, uTopBand) * uTop) * smoothstep(0.4, 0.6, vTorso);
diffuseColor.rgb = mix(diffuseColor.rgb, uFabric, fabric);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, fabric);',
      );
  };
  mat.customProgramCacheKey = () => 'lookbook-skin-baselayer-v2';
  mat.setSkin = (hex) => mat.color.set(hex);
  mat.setFabric = (hex) => uniforms.uFabric.value.set(hex);
  mat.setTop = (amount) => {
    uniforms.uTop.value = amount;
  };
  mat.setStature = (m) => {
    uniforms.uStature.value = m;
  };
  return mat;
}
