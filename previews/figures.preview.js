/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 *
 * Renders PNG contact sheets of the dressed mannequin and the flat-lays with CanvasKit, using
 * the app's own renderer. Not part of `npm test`; run `npm run templates:preview`.
 * Output: PREVIEW_DIR (default: project root) / figure-preview.png and flat-preview.png.
 */
/* global test */
import { Skia } from '@shopify/react-native-skia';
import { writeFileSync } from 'fs';
import { join } from 'path';

import { DEFAULT_BODY } from '@/lib/body';
import { GARMENTS, getGarment } from '@/lib/catalog';
import { applyPlacement, drawPieces } from '@/lib/draw/drawFigure';
import { figurePieces, figurePlacement, garmentFillFor } from '@/lib/figure';
import { changeFillType, setFillColor, solidFill } from '@/lib/outfit';
import { prepareDrawing } from '@/lib/templates/prepare';
import { templates } from '@/lib/templates/loader';
import { PREVIEW_OUTFITS, PREVIEW_BODIES } from './outfits';

const OUT = process.env.PREVIEW_DIR || process.cwd();
const BG = Skia.Color('#E8DED1');

function save(surface, name) {
  const bytes = surface.makeImageSnapshot().encodeToBytes();
  writeFileSync(join(OUT, name), bytes);
  console.log(`wrote ${join(OUT, name)}`);
}

test('figure contact sheet', () => {
  const cw = 230;
  const ch = 560;
  const cols = PREVIEW_OUTFITS.length;
  const rows = PREVIEW_BODIES.length;
  const surface = Skia.Surface.Make(cw * cols, ch * rows);
  const canvas = surface.getCanvas();
  canvas.clear(BG);
  PREVIEW_BODIES.forEach((body, r) => {
    PREVIEW_OUTFITS.forEach((outfit, c) => {
      canvas.save();
      canvas.translate(c * cw, r * ch);
      applyPlacement(canvas, figurePlacement(cw, ch, 1));
      drawPieces(canvas, figurePieces({ ...DEFAULT_BODY, ...body }, outfit));
      canvas.restore();
    });
  });
  save(surface, 'figure-preview.png');
});

test('flat-lay contact sheet', () => {
  const cell = 220;
  const exists = (g, fit) => {
    try {
      templates.flat(g.slot, g.id, fit);
      return true;
    } catch {
      return false;
    }
  };
  const items = GARMENTS.flatMap((g) =>
    g.fits.length ? g.fits.map((f) => [g, f.id]) : [[g, undefined]],
  ).filter(([g, fit]) => exists(g, fit));
  const cols = 7;
  const rows = Math.ceil(items.length / cols);
  const surface = Skia.Surface.Make(cell * cols, cell * rows);
  const canvas = surface.getCanvas();
  canvas.clear(BG);
  items.forEach(([g, fit], i) => {
    const t = templates.flat(g.slot, g.id, fit);
    const d = prepareDrawing(t.flat);
    const [, , vw, vh] = d.viewBox;
    const s = Math.min((cell - 20) / vw, (cell - 20) / vh);
    const fill =
      i % 3 === 1
        ? setFillColor(changeFillType(solidFill(g.defaultColor), 'stripes'), 1, 'off-white')
        : solidFill(g.defaultColor);
    canvas.save();
    canvas.translate(
      (i % cols) * cell + (cell - vw * s) / 2,
      Math.floor(i / cols) * cell + (cell - vh * s) / 2,
    );
    canvas.scale(s, s);
    drawPieces(canvas, [
      { key: g.id, drawing: d, fillFor: garmentFillFor(getGarment(g.id), fill, vw * 0.4) },
    ]);
    canvas.restore();
  });
  save(surface, 'flat-preview.png');
});
