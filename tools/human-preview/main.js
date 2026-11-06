// Review film for the MakeHuman bodies (assets/models/human.glb): every presentation x build as a
// morph target, the four hairstyles, skin tones, and views. A pure function of t (teardown kit).
// eslint-disable-next-line import/no-unresolved
import { runSim } from 'teardown-kit/runtime.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import glbBase64 from '../../assets/models/human.glb';
import { garmentFromScene } from '../../src/lib/human3d/authored';
import GARMENT_FILES from './garments.gen.js';
import { shapeForBuild } from '../../src/lib/body';
import { createHuman } from '../../src/lib/human3d/human';
import { createOutfit3D } from '../../src/lib/human3d/outfit3d';
import { getGarment } from '../../src/lib/catalog';
import { changeFillType, newItem, setFillColor, solidFill } from '../../src/lib/outfit';
import TEXTURE_URLS from './textures.gen.js';
import META from '../../assets/models/human.json';

const W = 1600;
const H = 900;
const BG = '#E8DED1';
const S = (build, extra = {}) => ({ ...shapeForBuild(build), ...extra });
const GYM = {
  fat: -0.5,
  muscle: 1,
  arms: 1,
  chest: 1,
  shoulders: 0.8,
  back: 1,
  abs: 1,
  thighs: 0.8,
  calves: 0.7,
  neck: 0.6,
};
const item = (id, fit, fill) => ({
  ...newItem(getGarment(id)),
  ...(fit ? { fit } : {}),
  ...(fill ? { fill } : {}),
});
const pattern = (type, a, b, c) => {
  let f = changeFillType(solidFill(a), type);
  f = setFillColor(f, 1, b);
  if (c) f = setFillColor(f, 2, c);
  return f;
};
let OUTFITS = {
  tee: {
    top: item('crew-neck-tshirt', 'regular', pattern('stripes', 'navy', 'off-white')),
    bottom: item('straight-jeans', 'straight'),
    shoes: item('low-top-sneakers', 'regular'),
  },
  hoodie: {
    outer: item('zip-up-hoodie', 'oversized', pattern('two_tone', 'grey', 'black')),
    top: item('crew-neck-tshirt', 'regular'),
    bottom: item('cargo-pants', 'relaxed', solidFill('black')),
    shoes: item('low-top-sneakers', 'chunky'),
    cap: item('cap', undefined, pattern('two_tone', 'navy', 'off-white')),
  },
  shirt: {
    top: item('camp-collar-shirt', 'relaxed', pattern('gingham', 'red', 'off-white')),
    bottom: item('chinos', 'regular'),
    shoes: item('loafers', 'regular'),
    glasses: item('sunglasses'),
    watch: item('watch'),
  },
  overshirt: {
    outer: item('overshirt', 'regular', pattern('tartan', 'navy', 'forest green', 'red')),
    top: item('tank-top', 'regular', solidFill('off-white')),
    bottom: item('straight-jeans', 'slim'),
    shoes: item('boots', 'regular'),
    necklace: item('chain-necklace'),
    bag: item('backpack', undefined, solidFill('olive')),
  },
  bomber: {
    outer: item('bomber-jacket', 'regular', pattern('two_tone', 'olive', 'rust')),
    top: item('crew-neck-tshirt', 'slim', pattern('dots', 'off-white', 'navy')),
    bottom: item('chinos', 'slim', solidFill('beige')),
    shoes: item('boots', 'chunky'),
  },
  gymtank: {
    top: item('tank-top', 'slim', solidFill('black')),
    bottom: item('cargo-pants', 'regular', solidFill('khaki')),
    shoes: item('low-top-sneakers', 'regular'),
  },
  plain: {
    top: item('crew-neck-tshirt', 'regular', solidFill('white')),
    bottom: item('straight-jeans', 'straight', solidFill('navy')),
    shoes: item('low-top-sneakers', 'regular', solidFill('white')),
  },
  boots: {
    top: item('crew-neck-tshirt', 'regular', solidFill('black')),
    bottom: item('straight-jeans', 'straight', solidFill('navy')),
    shoes: item('boots', 'regular', solidFill('brown')),
  },
  loafers: {
    top: item('crew-neck-tshirt', 'regular', solidFill('grey')),
    bottom: item('straight-jeans', 'straight', solidFill('denim blue')),
    shoes: item('loafers', 'regular', solidFill('brown')),
  },
};
const LOOKS = {
  a: {
    top: item('crew-neck-tshirt', 'regular', solidFill('white')),
    bottom: item('straight-jeans', 'straight', solidFill('denim blue')),
    shoes: item('low-top-sneakers', 'regular', solidFill('white')),
  },
  b: {
    outer: item('zip-up-hoodie', 'regular', solidFill('charcoal')),
    top: item('crew-neck-tshirt', 'regular', solidFill('white')),
    bottom: item('cargo-pants', 'relaxed', solidFill('khaki')),
    shoes: item('boots', 'regular', solidFill('brown')),
  },
  c: {
    outer: item('overshirt', 'regular', pattern('tartan', 'navy', 'forest green', 'red')),
    top: item('crew-neck-tshirt', 'regular', solidFill('off-white')),
    bottom: item('chinos', 'regular', solidFill('beige')),
    shoes: item('loafers', 'regular', solidFill('brown')),
  },
  d: {
    outer: item('bomber-jacket', 'regular', solidFill('olive')),
    top: item('tank-top', 'regular', solidFill('black')),
    bottom: item('straight-jeans', 'slim', solidFill('navy')),
    shoes: item('low-top-sneakers', 'regular', solidFill('white')),
  },
  e: {
    top: item('camp-collar-shirt', 'regular', pattern('gingham', 'sky blue', 'white')),
    bottom: item('chinos', 'slim', solidFill('navy')),
    shoes: item('loafers', 'regular', solidFill('chocolate')),
  },
  f: {
    top: item('tank-top', 'regular', solidFill('grey')),
    bottom: item('cargo-pants', 'regular', solidFill('olive')),
    shoes: item('boots', 'regular', solidFill('black')),
  },
};
Object.assign(OUTFITS, LOOKS);
const SHOTS = [
  {
    p: 'man',
    shape: S('average'),
    hair: 'crop',
    skin: 'light-brown',
    hairColor: 'dark-brown',
    view: 'three',
    outfit: 'a',
    note: 'tee, straight jeans, sneakers',
  },
  {
    p: 'woman',
    shape: S('average'),
    hair: 'wavy',
    skin: 'light',
    hairColor: 'brown',
    view: 'three',
    outfit: 'b',
    note: 'hoodie over tee, cargo, boots',
  },
  {
    p: 'man',
    shape: S('broad'),
    hair: 'slicked',
    skin: 'brown',
    hairColor: 'black',
    view: 'three',
    outfit: 'c',
    note: 'tartan overshirt, chinos, leather shoes',
  },
  {
    p: 'woman',
    shape: S('curvy'),
    hair: 'curly',
    skin: 'deep-brown',
    hairColor: 'black',
    view: 'three',
    outfit: 'd',
    note: 'bomber over tank, slim jeans',
  },
  {
    p: 'man',
    shape: S('slim'),
    hair: 'fringe',
    skin: 'fair',
    hairColor: 'blonde',
    view: 'three',
    outfit: 'e',
    note: 'gingham camp shirt, slim chinos',
  },
  {
    p: 'man',
    shape: { ...S('average'), ...GYM },
    hair: 'messy',
    skin: 'medium-brown',
    hairColor: 'black',
    view: 'three',
    outfit: 'f',
    note: 'gym: tank, cargo, boots',
  },
  {
    p: 'woman',
    shape: S('average'),
    hair: 'wavy',
    skin: 'light',
    hairColor: 'brown',
    view: 'back',
    outfit: 'b',
    note: 'back: hoodie with hood',
  },
  {
    p: 'man',
    shape: S('average'),
    hair: 'crop',
    skin: 'light-brown',
    hairColor: 'dark-brown',
    view: 'back',
    outfit: 'a',
    note: 'back: jeans',
  },
];

const HAIRS = [
  'buzz',
  'crop',
  'sidepart',
  'shortcurls',
  'bob',
  'wavy',
  'long',
  'ponytail',
  'braid',
  'curly',
];
for (const h of HAIRS)
  SHOTS.push({
    p: h === 'messy' || h === 'fringe' || h === 'crop' ? 'man' : 'woman',
    shape: S('average'),
    hair: h,
    skin: 'light-brown',
    hairColor: 'dark-brown',
    view: 'face',
    note: `hair: ${h}`,
  });
const SHOT_S = 2;
const VIEWS = {
  front: { az: 0, el: 0.04, d: 4.2, ty: 0.88 },
  three: { az: 0.5, el: 0.06, d: 4.2, ty: 0.88 },
  side: { az: Math.PI / 2, el: 0.04, d: 4.2, ty: 0.88 },
  back: { az: Math.PI, el: 0.06, d: 4.2, ty: 0.88 },
  face: { az: 0.45, el: 0.02, d: 1.15, ty: 1.48 },
  torso: { az: 0.3, el: 0.05, d: 1.6, ty: 1.15 },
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
    key.shadow.normalBias = 0.01;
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
    const garments = new Map();
    for (const [key, file] of Object.entries(GARMENT_FILES)) {
      const g = await new GLTFLoader().parseAsync(b64ToBuffer(file.glb), '');
      const garment = garmentFromScene(g.scene);
      if (file.png) {
        const tex = await new THREE.TextureLoader().loadAsync(file.png);
        tex.flipY = false;
        garment.detail = { texture: tex, gain: file.gain };
      }
      garments.set(key, garment);
    }
    const outfit3d = createOutfit3D(human, garments);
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
        const cfg = {
          presentation: s.p,
          build: 'average',
          height: 'average height',
          skinTone: s.skin,
          hairStyle: s.hair,
          hairColor: s.hairColor,
          shape: s.shape,
        };
        human.update(cfg, cfg, 1);
        outfit3d.sync(s.outfit ? OUTFITS[s.outfit] : {});
        const v = VIEWS[s.view];
        camera.position.set(
          v.d * Math.cos(v.el) * Math.sin(v.az),
          v.ty + v.d * Math.sin(v.el),
          v.d * Math.cos(v.el) * Math.cos(v.az),
        );
        camera.lookAt(0, v.ty, 0);
        info.textContent = s.note;
        renderer.render(scene, camera);
        return {};
      },
    };
  },
);
