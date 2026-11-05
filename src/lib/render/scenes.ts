/**
 * Illustrated scene backdrops for the lookbook's left column and the scene picker thumbnails.
 * Simple, flat and warm on purpose: the real photographic scene comes from the render backend.
 */
import {
  BlurStyle,
  ClipOp,
  PaintStyle,
  Skia,
  TileMode,
  vec,
  type SkCanvas,
} from '@shopify/react-native-skia';

import type { Scene } from '../outfitSpec';
import { mix } from '../patterns';

export const SCENE_OPTIONS: readonly { id: Scene; label: string; blurb: string }[] = [
  { id: 'beige_mirror', label: 'Mirror', blurb: 'Warm beige room, full-length mirror' },
  { id: 'street', label: 'Street', blurb: 'City sidewalk, soft daylight' },
  { id: 'cafe', label: 'Café', blurb: 'Wood and window light' },
  { id: 'studio', label: 'Studio', blurb: 'Seamless grey backdrop' },
];

type Rect = { x: number; y: number; w: number; h: number };
/** Where the figure's feet are, so the scene can put a floor and shadow under them. */
type Feet = { x: number; y: number; scale: number };

const paint = (hex: string, alpha = 1) => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(hex));
  p.setAlphaf(alpha);
  return p;
};

function vGradient(r: Rect, top: string, bottom: string) {
  const p = Skia.Paint();
  try {
    p.setShader(
      Skia.Shader.MakeLinearGradient(
        vec(r.x, r.y),
        vec(r.x, r.y + r.h),
        [Skia.Color(top), Skia.Color(bottom)],
        null,
        TileMode.Clamp,
      ),
    );
  } catch {
    // CanvasKit under Jest rejects colour arrays from the test realm; use a flat midpoint there.
    p.setColor(Skia.Color(mix(top, bottom, 0.5)));
  }
  return p;
}

const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, w, h);

function floorShadow(canvas: SkCanvas, feet: Feet, strength = 0.22) {
  const p = paint('#2A2016', strength);
  p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 10 * feet.scale + 4, true));
  canvas.drawOval(
    rect(feet.x - 70 * feet.scale, feet.y - 8 * feet.scale, 140 * feet.scale, 18 * feet.scale),
    p,
  );
}

export function drawScene(canvas: SkCanvas, r: Rect, scene: Scene, feet: Feet): void {
  canvas.save();
  canvas.clipRect(rect(r.x, r.y, r.w, r.h), ClipOp.Intersect, true);
  const floorY = Math.min(r.y + r.h, feet.y + 4 * feet.scale);
  switch (scene) {
    case 'studio': {
      canvas.drawRect(rect(r.x, r.y, r.w, r.h), vGradient(r, '#EFEDEA', '#D3CEC7'));
      const glow = paint('#FFFFFF', 0.35);
      glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, r.w * 0.18, true));
      canvas.drawOval(rect(r.x + r.w * 0.15, r.y + r.h * 0.12, r.w * 0.7, r.h * 0.55), glow);
      floorShadow(canvas, feet, 0.26);
      break;
    }
    case 'beige_mirror': {
      canvas.drawRect(rect(r.x, r.y, r.w, r.h), vGradient(r, '#EDE2D4', '#DCCBB6'));
      // Arched mirror behind the figure.
      const mw = r.w * 0.62;
      const mx = r.x + (r.w - mw) / 2;
      const my = r.y + r.h * 0.06;
      const mh = floorY - my - r.h * 0.02;
      const arch = Skia.Path.MakeFromSVGString(
        `M${mx} ${my + mw / 2}A${mw / 2} ${mw / 2} 0 0 1 ${mx + mw} ${my + mw / 2}V${my + mh}H${mx}Z`,
      )!;
      canvas.drawPath(arch, paint('#C9B396'));
      const inset = r.w * 0.02;
      const glass = Skia.Path.MakeFromSVGString(
        `M${mx + inset} ${my + mw / 2}A${mw / 2 - inset} ${mw / 2 - inset} 0 0 1 ${mx + mw - inset} ${my + mw / 2}V${my + mh - inset}H${mx + inset}Z`,
      )!;
      canvas.drawPath(glass, vGradient({ x: mx, y: my, w: mw, h: mh }, '#F4EEE6', '#E4D8C8'));
      const sheen = paint('#FFFFFF', 0.25);
      sheen.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, r.w * 0.03, true));
      canvas.drawRect(rect(mx + mw * 0.12, my + mw * 0.3, mw * 0.08, mh * 0.6), sheen);
      canvas.drawRect(rect(r.x, floorY, r.w, r.y + r.h - floorY), paint('#CDB89E'));
      floorShadow(canvas, feet, 0.24);
      break;
    }
    case 'street': {
      canvas.drawRect(rect(r.x, r.y, r.w, r.h), vGradient(r, '#D9DCDD', '#BFC3C4'));
      // Doorway and window shapes.
      canvas.drawRect(
        rect(r.x + r.w * 0.58, r.y + r.h * 0.2, r.w * 0.3, floorY - r.y - r.h * 0.2),
        paint('#9DA3A6'),
      );
      canvas.drawRect(
        rect(r.x + r.w * 0.06, r.y + r.h * 0.14, r.w * 0.24, r.h * 0.28),
        paint('#E9ECEC'),
      );
      canvas.drawRect(
        rect(r.x + r.w * 0.06, r.y + r.h * 0.14, r.w * 0.24, r.h * 0.28),
        (() => {
          const p = paint('#8F969A');
          p.setStyle(PaintStyle.Stroke);
          p.setStrokeWidth(r.w * 0.01);
          return p;
        })(),
      );
      canvas.drawRect(rect(r.x, floorY - r.h * 0.015, r.w, r.h * 0.015), paint('#8E9294'));
      canvas.drawRect(rect(r.x, floorY, r.w, r.y + r.h - floorY), paint('#A9A9A2'));
      const seam = paint('#8F8F88');
      for (let i = 1; i < 4; i++) {
        canvas.drawLine(
          r.x + (r.w * i) / 4,
          floorY,
          r.x + (r.w * i) / 4 - r.w * 0.08,
          r.y + r.h,
          seam,
        );
      }
      floorShadow(canvas, feet, 0.3);
      break;
    }
    case 'cafe': {
      canvas.drawRect(rect(r.x, r.y, r.w, r.h), vGradient(r, '#D6B793', '#B88F68'));
      // Window with warm light.
      const wx = r.x + r.w * 0.1;
      const wy = r.y + r.h * 0.08;
      const ww = r.w * 0.8;
      const wh = r.h * 0.42;
      canvas.drawRect(rect(wx, wy, ww, wh), paint('#7A5A40'));
      canvas.drawRect(
        rect(wx + r.w * 0.02, wy + r.w * 0.02, ww - r.w * 0.04, wh - r.w * 0.04),
        vGradient({ x: wx, y: wy, w: ww, h: wh }, '#F6EBD9', '#E8D2B2'),
      );
      canvas.drawRect(rect(wx + ww / 2 - r.w * 0.008, wy, r.w * 0.016, wh), paint('#7A5A40'));
      // Bench band and floor.
      canvas.drawRect(rect(r.x, wy + wh + r.h * 0.12, r.w, r.h * 0.05), paint('#8F6A4C'));
      canvas.drawRect(rect(r.x, floorY, r.w, r.y + r.h - floorY), paint('#7D5C42'));
      floorShadow(canvas, feet, 0.32);
      break;
    }
  }
  canvas.restore();
}
