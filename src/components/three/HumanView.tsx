import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';

import type { BodyConfig } from '@/lib/body';
import { createHuman, type Human } from '@/lib/human3d/human';
import type { AuthoredGarment } from '@/lib/human3d/authored';
import { createOutfit3D, type Outfit3D } from '@/lib/human3d/outfit3d';
import type { Outfit } from '@/lib/outfit';
import type { Slot } from '@/lib/outfitSpec';
import { MORPH_S } from '@/lib/mannequin3d/pose';
import { createStage, DEFAULT_CAMERA, type Stage } from '@/lib/mannequin3d/studio';
import { colors, radii, spacing, typography } from '@/theme/tokens';

import { loadGarmentLibrary } from './garmentAssets';
import { loadHumanAssets } from './humanAssets';
import { createRenderer } from './MannequinView';

type Props = {
  body: BodyConfig;
  width: number;
  height: number;
  /** Clothes to dress the body in. */
  outfit?: Outfit;
  /** Called with the slot of the garment the user taps. */
  onSelectSlot?: (slot: Slot) => void;
  testID?: string;
};

const EMPTY: Outfit = {};
/** A touch that moves less than this (px) and ends quickly is a tap, not a turn. */
const TAP_PX = 8;
const TAP_S = 0.35;

const now = () => Date.now() / 1000;
const CAMERA = { ...DEFAULT_CAMERA, d: 4.4, ty: 0.9 };

/**
 * The realistic human (MakeHuman, CC0) on an expo-gl surface. Drag sideways to turn it. Body
 * changes morph between the exported body shapes; clothes refit to every shape. Tap a garment to
 * select it. Draws only when something changed.
 */
export function HumanView({ body, width, height, outfit, onSelectSlot, testID }: Props) {
  const stage = useRef<Stage | null>(null);
  const human = useRef<Human | null>(null);
  const clothes = useRef<Outfit3D | null>(null);
  const outfitRef = useRef<Outfit>(outfit ?? EMPTY);
  const gl = useRef<ExpoWebGLRenderingContext | null>(null);
  const anim = useRef({ prev: body, next: body, t0: 0, dur: MORPH_S });
  const cam = useRef({ ...CAMERA });
  const spin = useRef({ v: 0, startAz: 0, dragging: false });
  const drag = useRef({ x0: 0, y0: 0, t0: 0, lastX: 0, lastT: 0, v: 0, moved: 0 });
  const dirty = useRef(true);
  const raf = useRef<number | null>(null);
  const alive = useRef(true);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const a = anim.current;
    if (a.next === body) return;
    // Sliders apply almost at once; switching presentation, build or hair morphs smoothly.
    const big =
      a.next.presentation !== body.presentation ||
      a.next.build !== body.build ||
      a.next.hairStyle !== body.hairStyle;
    a.prev = a.next;
    a.next = body;
    a.t0 = now();
    a.dur = big ? MORPH_S : 0.12;
    dirty.current = true;
  }, [body]);

  useEffect(() => {
    outfitRef.current = outfit ?? EMPTY;
    dirty.current = true;
  }, [outfit]);

  const loop = () => {
    const st = stage.current;
    const h = human.current;
    const ctx = gl.current;
    if (st && h && ctx) {
      const a = anim.current;
      const k = Math.min(1, (now() - a.t0) / a.dur);
      const sp = spin.current;
      if (!sp.dragging && Math.abs(sp.v) > 0.0005) {
        cam.current.az += sp.v;
        sp.v *= 0.92;
        dirty.current = true;
      }
      if (dirty.current || k < 1) {
        h.update(a.prev, a.next, k);
        clothes.current?.sync(outfitRef.current);
        st.render(cam.current);
        ctx.endFrameEXP();
        dirty.current = k < 1;
      }
    }
    if (alive.current) raf.current = requestAnimationFrame(loop);
  };

  useEffect(
    () => () => {
      alive.current = false;
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      clothes.current?.dispose();
      human.current?.dispose();
      stage.current?.dispose();
      clothes.current = null;
      human.current = null;
      stage.current = null;
      gl.current = null;
    },
    [],
  );

  const onContextCreate = async (ctx: ExpoWebGLRenderingContext) => {
    try {
      const renderer = createRenderer(ctx);
      renderer.setPixelRatio(1);
      const st = createStage(renderer, { background: colors.surface, floor: '#E6DACB' });
      st.resize(ctx.drawingBufferWidth, ctx.drawingBufferHeight);
      const [assets, garments] = await Promise.all([
        loadHumanAssets(ctx),
        outfit ? loadGarmentLibrary(ctx) : Promise.resolve(new Map<string, AuthoredGarment>()),
      ]);
      if (!alive.current) return;
      const h = createHuman(assets.scene, assets.meta, assets.textures);
      st.stage.add(h.root);
      clothes.current = createOutfit3D(h, garments);
      gl.current = ctx;
      stage.current = st;
      human.current = h;
      dirty.current = true;
      setStatus('ready');
      if (raf.current === null) raf.current = requestAnimationFrame(loop);
    } catch (e) {
      console.error('[HumanView] failed to load the 3D human', e);
      setStatus('error');
    }
  };

  const onGrant = (e: GestureResponderEvent) => {
    const { pageX: x, pageY: y } = e.nativeEvent;
    drag.current = { x0: x, y0: y, t0: now(), lastX: x, lastT: now(), v: 0, moved: 0 };
    spin.current = { v: 0, startAz: cam.current.az, dragging: true };
  };
  const onMove = (e: GestureResponderEvent) => {
    const { pageX: x, pageY: y } = e.nativeEvent;
    const d = drag.current;
    const t = now();
    d.moved = Math.max(d.moved, Math.hypot(x - d.x0, y - d.y0));
    if (t > d.lastT) d.v = (x - d.lastX) / ((t - d.lastT) * 1000);
    d.lastX = x;
    d.lastT = t;
    cam.current.az = spin.current.startAz - (x - d.x0) * 0.012;
    dirty.current = true;
  };
  const onRelease = (e: GestureResponderEvent) => {
    spin.current.dragging = false;
    const d = drag.current;
    if (d.moved < TAP_PX && now() - d.t0 < TAP_S) {
      spin.current.v = 0;
      cam.current.az = spin.current.startAz;
      const slot = pickSlot(e.nativeEvent.locationX, e.nativeEvent.locationY);
      if (slot) onSelectSlot?.(slot);
      return;
    }
    spin.current.v = -d.v * 0.2;
  };
  const onTerminate = () => {
    spin.current.dragging = false;
    spin.current.v = -drag.current.v * 0.2;
  };

  /** The garment under a point of the view, front-most first. */
  const pickSlot = (x: number, y: number): Slot | null => {
    const st = stage.current;
    const c = clothes.current;
    if (!st || !c || !width || !height) return null;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), st.camera);
    const hit = ray.intersectObjects(c.pickables(), false)[0];
    return (hit?.object.userData.slot as Slot | undefined) ?? null;
  };

  return (
    <View
      style={[styles.stage, { width, height }]}
      testID={testID}
      accessibilityLabel={
        onSelectSlot
          ? 'Mannequin. Drag sideways to turn it, tap a garment to edit it.'
          : '3D body. Drag sideways to turn it.'
      }
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onRelease}
      onResponderTerminate={onTerminate}
    >
      <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
      {status === 'loading' ? (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator color={colors.textMuted} />
          <Text style={styles.caption}>Loading body…</Text>
        </View>
      ) : null}
      {status === 'error' ? (
        <View style={styles.overlay} pointerEvents="none">
          <Text style={styles.caption}>Couldn’t load the 3D body.</Text>
        </View>
      ) : null}
      {status === 'ready' ? (
        <Text style={styles.hint} pointerEvents="none">
          {onSelectSlot ? 'Drag to turn · tap a garment to edit' : 'Drag to turn'}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { borderRadius: radii.xl, overflow: 'hidden', backgroundColor: colors.surface },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  caption: { ...typography.caption, color: colors.textMuted },
  hint: {
    position: 'absolute',
    bottom: spacing.sm,
    alignSelf: 'center',
    ...typography.caption,
    color: colors.textMuted,
  },
});
