#!/usr/bin/env node
// Renders a PNG contact sheet of templates with CanvasKit (the same Skia engine the app uses),
// so template art can be reviewed without a phone. Dev tool only.
//
//   npm run templates:preview -- [out.png]
//
// Draw rules mirror src/components/figure: back layers first, then front; shading is clipped to
// the template's regions with multiply/screen blend and a blur mask.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const T = (key) => JSON.parse(readFileSync(join(ROOT, 'assets/templates', `${key}.json`), 'utf8'));

const SKIN = ['#F3D9C6', '#E6BFA0', '#C99470', '#A06D4B', '#77492F', '#4B2E20'];
const HAIR = { crop: '#1C1612', wavy: '#2B1D14', long: '#6B4A2B', curly: '#14100D' };
const presentations = ['man', 'woman', 'person'];
const builds = ['slim', 'average', 'curvy', 'broad'];
const hairs = ['crop', 'wavy', 'long', 'curly'];

const CK = await CanvasKitInit({});
const CELL_W = 220;
const CELL_H = 520;
const W = CELL_W * builds.length;
const H = CELL_H * presentations.length;
const surface = CK.MakeSurface(W, H);
const canvas = surface.getCanvas();
canvas.clear(CK.parseColorString('#E8DED1'));

function pathOf(entry) {
  const p = CK.Path.MakeFromSVGString(entry.d);
  if (!p) throw new Error(`bad path: ${entry.d.slice(0, 40)}`);
  return p;
}

function drawPass(drawing, colorFor, layer) {
  const on = (x, parentLayer) => (x.layer ?? parentLayer ?? 'front') === layer;
  let union = null;
  for (const region of drawing.regions) {
    for (const entry of region.paths) {
      const p = pathOf(entry);
      union = union ? CK.Path.MakeFromOp(union, p, CK.PathOp.Union) : p.copy();
      if (!on(entry, region.layer)) continue;
      const paint = new CK.Paint();
      paint.setAntiAlias(true);
      paint.setColor(CK.parseColorString(region.fixedColor ?? colorFor(region.id)));
      canvas.drawPath(p, paint);
    }
  }
  for (const s of drawing.shading ?? []) {
    if (!on(s)) continue;
    canvas.save();
    canvas.clipPath(union, CK.ClipOp.Intersect, true);
    const paint = new CK.Paint();
    paint.setAntiAlias(true);
    const c = CK.parseColorString(s.color);
    c[3] = s.opacity;
    paint.setColor(c);
    paint.setBlendMode(s.blend === 'screen' ? CK.BlendMode.Screen : CK.BlendMode.Multiply);
    if (s.blur) paint.setMaskFilter(CK.MaskFilter.MakeBlur(CK.BlurStyle.Normal, s.blur, true));
    canvas.drawPath(pathOf(s), paint);
    canvas.restore();
  }
  for (const l of drawing.lineArt ?? []) {
    if (!on(l)) continue;
    const paint = new CK.Paint();
    paint.setAntiAlias(true);
    const c = CK.parseColorString(l.color);
    c[3] = l.opacity ?? 1;
    paint.setColor(c);
    if (l.width) {
      paint.setStyle(CK.PaintStyle.Stroke);
      paint.setStrokeWidth(l.width);
      paint.setStrokeCap(CK.StrokeCap.Round);
      paint.setStrokeJoin(CK.StrokeJoin.Round);
    }
    canvas.drawPath(pathOf(l), paint);
  }
}

presentations.forEach((pres, row) => {
  builds.forEach((build, col) => {
    const body = T(`body/${pres}/${build}`);
    const hairStyle = hairs[(row + col) % hairs.length];
    const hair = T(`hair/${hairStyle}/any`);
    const skin = SKIN[(row * 4 + col) % SKIN.length];
    const pieces = [
      [body.worn, () => skin],
      [hair.worn, () => HAIR[hairStyle]],
    ];
    canvas.save();
    canvas.translate(col * CELL_W + 10, row * CELL_H + 10);
    canvas.scale(0.5, 0.5);
    for (const layer of ['back', 'front']) for (const [d, c] of pieces) drawPass(d, c, layer);
    canvas.restore();
  });
});

const out = process.argv[2] ?? join(ROOT, 'template-preview.png');
writeFileSync(out, surface.makeImageSnapshot().encodeToBytes());
console.log(`wrote ${out}`);
