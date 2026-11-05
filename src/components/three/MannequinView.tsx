import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import * as THREE from 'three';

import type { BodyConfig } from '@/lib/body';
import { morphPose, MORPH_S } from '@/lib/mannequin3d/pose';
import { createStudio, DEFAULT_CAMERA, type Studio } from '@/lib/mannequin3d/studio';
import { colors, radii, spacing, typography } from '@/theme/tokens';

type Props = {
  body: BodyConfig;
  width: number;
  height: number;
  testID?: string;
};

const now = () => Date.now() / 1000;

/** A minimal stand-in for the HTMLCanvasElement three.js expects; expo-gl has no DOM. */
function canvasShim(gl: ExpoWebGLRenderingContext) {
  const noop = () => {};
  return {
    width: gl.drawingBufferWidth,
    height: gl.drawingBufferHeight,
    clientWidth: gl.drawingBufferWidth,
    clientHeight: gl.drawingBufferHeight,
    style: {},
    addEventListener: noop,
    removeEventListener: noop,
    getContext: () => gl,
  } as unknown as HTMLCanvasElement;
}

/**
 * three.js (r163+) rejects any context that is `instanceof WebGLRenderingContext`, to refuse
 * WebGL 1. Older native expo-gl builds (e.g. the one inside Expo Go) make their WebGL 2 context
 * inherit from the WebGL 1 class, so the check fires on a real WebGL 2 context. Hide that global
 * only while the renderer is constructed; three assumes WebGL 2 everywhere else.
 */
export function createRenderer(ctx: ExpoWebGLRenderingContext): THREE.WebGLRenderer {
  const g = globalThis as { WebGLRenderingContext?: unknown };
  const saved = g.WebGLRenderingContext;
  g.WebGLRenderingContext = undefined;
  try {
    return new THREE.WebGLRenderer({
      canvas: canvasShim(ctx),
      context: ctx as unknown as WebGL2RenderingContext,
      antialias: false,
      powerPreference: 'default',
    });
  } finally {
    g.WebGLRenderingContext = saved;
  }
}

/**
 * The 3D mannequin (src/lib/mannequin3d) on an expo-gl surface. Drag sideways to turn it; it keeps
 * turning a little after you let go. Changing the body morphs smoothly. Draws only when something
 * changed (morph, drag, drift), so an idle screen costs nothing.
 */
export function MannequinView({ body, width, height, testID }: Props) {
  const studio = useRef<Studio | null>(null);
  const gl = useRef<ExpoWebGLRenderingContext | null>(null);
  const anim = useRef({ prev: body, next: body, t0: 0 });
  const cam = useRef({ ...DEFAULT_CAMERA });
  const spin = useRef({ v: 0, startAz: 0, dragging: false });
  const dirty = useRef(true);
  const raf = useRef<number | null>(null);

  // A new body starts a morph from whatever is on screen now.
  useEffect(() => {
    const a = anim.current;
    if (a.next === body) return;
    a.prev = a.next;
    a.next = body;
    a.t0 = now();
    dirty.current = true;
  }, [body]);

  const loop = () => {
    const s = studio.current;
    const ctx = gl.current;
    if (s && ctx) {
      const a = anim.current;
      const k = Math.min(1, (now() - a.t0) / MORPH_S);
      const sp = spin.current;
      if (!sp.dragging && Math.abs(sp.v) > 0.0005) {
        cam.current.az += sp.v;
        sp.v *= 0.92;
        dirty.current = true;
      }
      if (dirty.current || k < 1) {
        s.frame(morphPose(a.prev, a.next, k), cam.current);
        ctx.endFrameEXP();
        dirty.current = k < 1;
      }
    }
    raf.current = requestAnimationFrame(loop);
  };

  useEffect(
    () => () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      studio.current?.dispose();
      studio.current = null;
      gl.current = null;
    },
    [],
  );

  const onContextCreate = (ctx: ExpoWebGLRenderingContext) => {
    const info = ctx as unknown as { supportsWebGL2?: boolean };
    if (__DEV__)
      console.log(
        `[MannequinView] GL context: webgl2=${String(info.supportsWebGL2)} ` +
          `version=${ctx.getParameter(ctx.VERSION)} renderer=${ctx.getParameter(ctx.RENDERER)} ` +
          `size=${ctx.drawingBufferWidth}x${ctx.drawingBufferHeight}`,
      );
    const renderer = createRenderer(ctx);
    renderer.setPixelRatio(1);
    const s = createStudio(renderer, { background: colors.surface, floor: '#E6DACB' });
    s.resize(ctx.drawingBufferWidth, ctx.drawingBufferHeight);
    gl.current = ctx;
    studio.current = s;
    dirty.current = true;
    if (raf.current === null) raf.current = requestAnimationFrame(loop);
  };

  // Drag sideways to turn. Plain responder props: handlers run on touch, never during render.
  const drag = useRef({ x0: 0, lastX: 0, lastT: 0, v: 0 });
  const onGrant = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.pageX;
    drag.current = { x0: x, lastX: x, lastT: now(), v: 0 };
    spin.current = { v: 0, startAz: cam.current.az, dragging: true };
  };
  const onMove = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.pageX;
    const d = drag.current;
    const t = now();
    if (t > d.lastT) d.v = (x - d.lastX) / ((t - d.lastT) * 1000);
    d.lastX = x;
    d.lastT = t;
    cam.current.az = spin.current.startAz - (x - d.x0) * 0.012;
    dirty.current = true;
  };
  const onRelease = () => {
    spin.current.dragging = false;
    spin.current.v = -drag.current.v * 0.2;
  };

  return (
    <View
      style={[styles.stage, { width, height }]}
      testID={testID}
      accessibilityLabel="3D mannequin. Drag sideways to turn it."
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onRelease}
      onResponderTerminate={onRelease}
    >
      <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
      <Text style={styles.hint} pointerEvents="none">
        Drag to turn
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { borderRadius: radii.xl, overflow: 'hidden', backgroundColor: colors.surface },
  hint: {
    position: 'absolute',
    bottom: spacing.sm,
    alignSelf: 'center',
    ...typography.caption,
    color: colors.textMuted,
  },
});
