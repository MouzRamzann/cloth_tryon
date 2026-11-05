import { BlurMask, Group, Path } from '@shopify/react-native-skia';

import type { RegionFill } from '@/lib/figure';
import type { Layer } from '@/lib/templates/format';
import type { PreparedDrawing } from '@/lib/templates/prepare';

type Props = {
  drawing: PreparedDrawing;
  layer: Layer;
  fillFor: (regionId: string) => RegionFill;
};

/** Draws one layer (back or front) of a template: fills, then shading, then line art. */
export function DrawingLayer({ drawing, layer, fillFor }: Props) {
  if (!drawing.layers[layer]) return null;
  return (
    <Group>
      {drawing.regions.map((region) => {
        const fill = region.fixedColor ? { color: region.fixedColor } : fillFor(region.id);
        return region.paths.map((p, i) =>
          p.layer === layer ? (
            <Path key={`${region.id}-${i}`} path={p.path} color={fill.color}>
              {fill.shader}
            </Path>
          ) : null,
        );
      })}
      {drawing.shading.map((s, i) =>
        s.layer === layer ? (
          <Group key={`s${i}`} clip={s.clip}>
            <Path path={s.path} color={s.color} opacity={s.opacity} blendMode={s.blend}>
              {s.blur > 0 ? <BlurMask blur={s.blur} style="normal" respectCTM /> : null}
            </Path>
          </Group>
        ) : null,
      )}
      {drawing.lineArt.map((l, i) =>
        l.layer === layer ? (
          <Path
            key={`l${i}`}
            path={l.path}
            color={l.color}
            opacity={l.opacity}
            style={l.width ? 'stroke' : 'fill'}
            strokeWidth={l.width ?? 0}
            strokeCap="round"
            strokeJoin="round"
          />
        ) : null,
      )}
    </Group>
  );
}
