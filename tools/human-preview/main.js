// Review film for the MakeHuman bodies (assets/models/human.glb): every presentation x build as a
// morph target, the four hairstyles, skin tones, and views. A pure function of t (teardown kit).
// eslint-disable-next-line import/no-unresolved
import { runSim } from 'teardown-kit/runtime.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import glbBase64 from '../../assets/models/human.glb';
import { createHuman } from '../../src/lib/human3d/human';
import TEXTURE_URLS from './textures.gen.js';
import META from '../../assets/models/human.json';

const W = 1600;
const H = 900;
const BG = '#E8DED1';
const SHOTS = [
  {
    combo: 'woman_average',
    hair: 'wavy',
    skin: 'light-brown',
    hairColor: 'dark-brown',
    view: 'three',
  },
  { combo: 'woman_slim', hair: 'long', skin: 'fair', hairColor: 'blonde', view: 'three' },
  { combo: 'woman_curvy', hair: 'curly', skin: 'deep-brown', hairColor: 'black', view: 'three' },
  { combo: 'woman_broad', hair: 'crop', skin: 'medium-brown', hairColor: 'auburn', view: 'side' },
  { combo: 'man_average', hair: 'crop', skin: 'brown', hairColor: 'black', view: 'three' },
  { combo: 'man_slim', hair: 'wavy', skin: 'light', hairColor: 'brown', view: 'front' },
  { combo: 'man_curvy', hair: 'curly', skin: 'deep-brown', hairColor: 'black', view: 'three' },
  { combo: 'man_broad', hair: 'crop', skin: 'light-brown', hairColor: 'dark-brown', view: 'back' },
  { combo: 'person_average', hair: 'long', skin: 'light', hairColor: 'grey', view: 'three' },
  {
    combo: 'woman_average',
    hair: 'wavy',
    skin: 'light-brown',
    hairColor: 'dark-brown',
    view: 'face',
  },
  { combo: 'man_average', hair: 'crop', skin: 'brown', hairColor: 'black', view: 'face' },
  { combo: 'person_curvy', hair: 'curly', skin: 'fair', hairColor: 'auburn', view: 'face' },
];
const SHOT_S = 2;
const VIEWS = {
  front: { az: 0, el: 0.04, d: 4.2, ty: 0.88 },
  three: { az: 0.5, el: 0.06, d: 4.2, ty: 0.88 },
  side: { az: Math.PI / 2, el: 0.04, d: 4.2, ty: 0.88 },
  back: { az: Math.PI, el: 0.06, d: 4.2, ty: 0.88 },
  face: { az: 0.35, el: 0.02, d: 0.9, ty: 1.5 },
};

const b64ToBuffer = (b64) => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
};

runSim(
  {
    duration: SHOTS.length * SHOT_S,
    fps: 30,
    hud: { enabled: false },
    director: { enabled: false },
  },
  async ({ canvas }) => {
    document.body.style.background = BG;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG);
    const camera = new THREE.PerspectiveCamera(28, W / H, 0.05, 50);
    const key = new THREE.DirectionalLight('#fff4e6', 2.4);
    key.position.set(-2, 4.2, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, {
      left: -1.2,
      right: 1.2,
      top: 2.2,
      bottom: -0.3,
      near: 0.5,
      far: 10,
    });
    key.shadow.bias = -0.0005;
    scene.add(key);
    scene.add(new THREE.HemisphereLight('#fffaf2', '#cdb9a0', 1.1));
    const rim = new THREE.DirectionalLight('#ffe9d6', 0.9);
    rim.position.set(2.4, 2.6, -2.8);
    scene.add(rim);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(20, 48),
      new THREE.MeshStandardMaterial({ color: '#E2D5C3', roughness: 0.95 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const gltf = await new GLTFLoader().parseAsync(b64ToBuffer(glbBase64), '');
    const loader = new THREE.TextureLoader();
    const textures = {};
    for (const [part, url] of Object.entries(TEXTURE_URLS)) {
      const t = await loader.loadAsync(url);
      t.flipY = false;
      textures[part] = t;
    }
    const human = createHuman(gltf.scene, META, textures);
    scene.add(human.root);
    const info = document.createElement('div');
    Object.assign(info.style, {
      position: 'absolute',
      left: '40px',
      top: '30px',
      font: '600 22px Inter, sans-serif',
      color: '#1B1814',
    });
    document.getElementById('app').appendChild(info);

    const resize = () => {
      renderer.setPixelRatio(1);
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    };
    resize();

    return {
      resize,
      render(t) {
        const s = SHOTS[Math.min(SHOTS.length - 1, Math.floor(t / SHOT_S))];
        const [presentation, build] = s.combo.split('_');
        const cfg = {
          presentation,
          build,
          height: 'average height',
          skinTone: s.skin,
          hairStyle: s.hair,
          hairColor: s.hairColor,
        };
        human.update(cfg, cfg, 1);
        const v = VIEWS[s.view];
        camera.position.set(
          v.d * Math.cos(v.el) * Math.sin(v.az),
          v.ty + v.d * Math.sin(v.el),
          v.d * Math.cos(v.el) * Math.cos(v.az),
        );
        camera.lookAt(0, v.ty, 0);
        info.textContent = `${s.combo.replace('_', ' · ')} · ${s.hair} · ${s.view}`;
        renderer.render(scene, camera);
        return {};
      },
    };
  },
);
