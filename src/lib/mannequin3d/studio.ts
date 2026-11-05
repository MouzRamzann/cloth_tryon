/**
 * The app's 3D studio: warm backdrop, soft key light with shadows, fill and rim, a floor and a
 * plinth, and the mannequin. Kept light for phones: no environment map and no post-processing
 * (expo-gl has no multisampled render targets). `frame()` draws one frame for a pose and a camera.
 */
import * as THREE from 'three';

import { createMannequin, type MannequinPose } from './mannequin';

export type StudioCamera = {
  /** Orbit around the mannequin: azimuth and elevation in radians, distance in metres. */
  az: number;
  el: number;
  d: number;
  /** Height the camera looks at (m). */
  ty: number;
};

export type StudioOptions = {
  background: string;
  floor: string;
  /** Shadow map size; 1024 is plenty on a phone. */
  shadowSize?: number;
};

export const DEFAULT_CAMERA: StudioCamera = { az: 0.35, el: 0.06, d: 4.1, ty: 0.92 };

/** Lights, floor, plinth and camera around whatever you add to `stage`. */
export function createStage(renderer: THREE.WebGLRenderer, opts: StudioOptions) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.background);
  scene.fog = new THREE.Fog(opts.background, 5.5, 12);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);

  const key = new THREE.DirectionalLight('#fff4e6', 2.4);
  key.position.set(-2.0, 4.2, 3.0);
  key.castShadow = true;
  const size = opts.shadowSize ?? 1024;
  key.shadow.mapSize.set(size, size);
  Object.assign(key.shadow.camera, {
    left: -1.2,
    right: 1.2,
    top: 2.2,
    bottom: -0.3,
    near: 0.5,
    far: 10,
  });
  key.shadow.radius = 4;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.01;
  scene.add(key);
  scene.add(new THREE.HemisphereLight('#fffaf2', '#cdb9a0', 1.1));
  const rim = new THREE.DirectionalLight('#ffe9d6', 0.9);
  rim.position.set(2.4, 2.6, -2.8);
  scene.add(rim);
  const fill = new THREE.DirectionalLight('#ffffff', 0.35);
  fill.position.set(2, 1.2, 3);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(20, 48),
    new THREE.MeshStandardMaterial({ color: opts.floor, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.44, 0.03, 64),
    new THREE.MeshStandardMaterial({ color: '#EFE6DA', roughness: 0.8 }),
  );
  plinth.position.y = 0.015;
  plinth.receiveShadow = true;
  scene.add(plinth);

  const stage = new THREE.Group();
  stage.position.y = 0.03;
  scene.add(stage);

  return {
    scene,
    camera,
    stage,
    resize(width: number, height: number) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    render(cam: StudioCamera) {
      camera.position.set(
        cam.d * Math.cos(cam.el) * Math.sin(cam.az),
        cam.ty + cam.d * Math.sin(cam.el),
        cam.d * Math.cos(cam.el) * Math.cos(cam.az),
      );
      camera.lookAt(0, cam.ty, 0);
      renderer.render(scene, camera);
    },
    dispose() {
      floor.geometry.dispose();
      plinth.geometry.dispose();
      renderer.dispose();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;

/** The stage with the generated mannequin on it. */
export function createStudio(renderer: THREE.WebGLRenderer, opts: StudioOptions) {
  const st = createStage(renderer, opts);
  const mannequin = createMannequin();
  st.stage.add(mannequin.root);
  return {
    ...st,
    mannequin,
    frame(pose: MannequinPose, cam: StudioCamera) {
      mannequin.update(pose);
      st.render(cam);
    },
    dispose() {
      mannequin.dispose();
      st.dispose();
    },
  };
}

export type Studio = ReturnType<typeof createStudio>;
