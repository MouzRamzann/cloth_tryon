/**
 * Turns a template drawing (SVG path strings) into Skia paths, once. Results are cached per
 * drawing object, and the loader caches drawings, so path parsing never happens during edits.
 */
import { PathOp, Skia, type SkPath } from '@shopify/react-native-skia';

import type { Layer, TemplateDrawing } from './format';
import { parseSvgTransform } from './svgTransform';

export type PreparedRegion = {
  id: string;
  fixedColor?: string;
  paths: { path: SkPath; layer: Layer }[];
};

export type PreparedShading = {
  path: SkPath;
  layer: Layer;
  color: string;
  opacity: number;
  blend: 'multiply' | 'screen';
  blur: number;
  clip: SkPath;
};

export type PreparedLine = {
  path: SkPath;
  layer: Layer;
  color: string;
  opacity: number;
  width?: number;
  dash?: [number, number];
};

export type PreparedDrawing = {
  viewBox: readonly [number, number, number, number];
  regions: PreparedRegion[];
  shading: PreparedShading[];
  lineArt: PreparedLine[];
  /** Union of every region path; useful for hit-testing and clipping. */
  silhouette: SkPath;
  /** Union per region id. */
  regionShapes: Map<string, SkPath>;
  /** Which layers have anything to draw (lets renderers skip empty passes). */
  layers: Record<Layer, boolean>;
};

function toPath(d: string, transform?: string): SkPath {
  const path = Skia.Path.MakeFromSVGString(d);
  if (!path) throw new Error(`Invalid SVG path: ${d.slice(0, 48)}…`);
  if (!transform) return path;
  return Skia.PathBuilder.MakeFromPath(path)
    .transform(Skia.Matrix(parseSvgTransform(transform)))
    .detach();
}

function union(paths: SkPath[]): SkPath {
  let acc: SkPath | null = null;
  for (const p of paths) acc = acc ? (Skia.Path.MakeFromOp(acc, p, PathOp.Union) ?? acc) : p;
  return acc ?? Skia.Path.Make();
}

const cache = new WeakMap<TemplateDrawing, PreparedDrawing>();

export function prepareDrawing(drawing: TemplateDrawing): PreparedDrawing {
  const hit = cache.get(drawing);
  if (hit) return hit;

  const layers: Record<Layer, boolean> = { back: false, front: false };
  const mark = (layer: Layer) => {
    layers[layer] = true;
    return layer;
  };

  const regions: PreparedRegion[] = drawing.regions.map((r) => ({
    id: r.id,
    fixedColor: r.fixedColor,
    paths: r.paths.map((p) => ({
      path: toPath(p.d, p.transform),
      layer: mark(p.layer ?? r.layer ?? 'front'),
    })),
  }));

  const regionUnion = new Map(regions.map((r) => [r.id, union(r.paths.map((p) => p.path))]));
  const silhouette = union([...regionUnion.values()]);

  const shading = drawing.shading.map((s): PreparedShading => ({
    path: toPath(s.d, s.transform),
    layer: mark(s.layer ?? 'front'),
    color: s.color,
    opacity: s.opacity,
    blend: s.blend ?? 'multiply',
    blur: s.blur ?? 0,
    clip: (s.clip && regionUnion.get(s.clip)) || silhouette,
  }));

  const lineArt = drawing.lineArt.map((l): PreparedLine => ({
    path: toPath(l.d, l.transform),
    layer: mark(l.layer ?? 'front'),
    color: l.color,
    opacity: l.opacity ?? 1,
    width: l.width,
    dash: l.dash,
  }));

  const prepared = {
    viewBox: drawing.viewBox,
    regions,
    shading,
    lineArt,
    silhouette,
    regionShapes: regionUnion,
    layers,
  };
  cache.set(drawing, prepared);
  return prepared;
}
