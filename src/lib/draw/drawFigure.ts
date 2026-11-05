/**
 * Imperative Skia renderer for template drawings. Used on screen (recorded into an SkPicture),
 * by the lookbook composer (offscreen snapshot) and by the CanvasKit previews, so all three draw
 * exactly the same way.
 */
import {
  BlendMode,
  BlurStyle,
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkCanvas,
  type SkShader,
} from '@shopify/react-native-skia';

import type { Layer } from '../templates/format';
import type { PreparedDrawing } from '../templates/prepare';

export type RegionFill = { color: string; shader?: SkShader };

export type Piece = {
  key: string;
  drawing: PreparedDrawing;
  fillFor: (regionId: string) => RegionFill;
};

/** Draws one layer of a drawing: region fills, then shading (clipped), then line art. */
export function drawLayer(canvas: SkCanvas, piece: Piece, layer: Layer): void {
  const d = piece.drawing;
  if (!d.layers[layer]) return;

  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  for (const region of d.regions) {
    const fill: RegionFill = region.fixedColor
      ? { color: region.fixedColor }
      : piece.fillFor(region.id);
    paint.setColor(Skia.Color(fill.color));
    paint.setShader(fill.shader ?? null);
    for (const p of region.paths) if (p.layer === layer) canvas.drawPath(p.path, paint);
  }

  for (const s of d.shading) {
    if (s.layer !== layer) continue;
    const sp = Skia.Paint();
    sp.setAntiAlias(true);
    sp.setColor(Skia.Color(s.color));
    sp.setAlphaf(s.opacity);
    sp.setBlendMode(s.blend === 'screen' ? BlendMode.Screen : BlendMode.Multiply);
    if (s.blur > 0) sp.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, s.blur, true));
    canvas.save();
    canvas.clipPath(s.clip, ClipOp.Intersect, true);
    canvas.drawPath(s.path, sp);
    canvas.restore();
  }

  for (const l of d.lineArt) {
    if (l.layer !== layer) continue;
    const lp = Skia.Paint();
    lp.setAntiAlias(true);
    lp.setColor(Skia.Color(l.color));
    lp.setAlphaf(l.opacity);
    if (l.width) {
      lp.setStyle(PaintStyle.Stroke);
      lp.setStrokeWidth(l.width);
      lp.setStrokeCap(StrokeCap.Round);
      lp.setStrokeJoin(StrokeJoin.Round);
      if (l.dash) lp.setPathEffect(Skia.PathEffect.MakeDash(l.dash, 0));
    }
    canvas.drawPath(l.path, lp);
  }
}

/** Draws a stack of pieces: every back layer first, then every front layer, in piece order. */
export function drawPieces(canvas: SkCanvas, pieces: readonly Piece[]): void {
  for (const layer of ['back', 'front'] as const) {
    for (const piece of pieces) drawLayer(canvas, piece, layer);
  }
}

/** Affine placement: translate then uniform scale, then a height stretch about (cx, sole). */
export type Placement = {
  tx: number;
  ty: number;
  scale: number;
  heightScale: number;
  widthScale: number;
  cx: number;
  sole: number;
};

export function applyPlacement(canvas: SkCanvas, p: Placement): void {
  canvas.translate(p.tx, p.ty);
  canvas.scale(p.scale, p.scale);
  canvas.translate(p.cx, p.sole);
  canvas.scale(p.widthScale, p.heightScale);
  canvas.translate(-p.cx, -p.sole);
}
