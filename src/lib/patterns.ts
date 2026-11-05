/**
 * Pattern swatch tiles, matching the render backend's swatch rules exactly.
 *
 * A tile is 768 px. Repeats per tile: small = 12, medium = 8, large = 5; `step = 768 / repeats`.
 * This module is pure (no Skia): it describes a tile as a background plus drawing ops, and can
 * sample a colour at any point (used by tests and as the reference model). Skia rendering lives
 * in `patternTile.ts`.
 *
 * Where the backend spec leaves a choice open, the choice is marked ASSUMPTION; confirm against
 * the backend composer before launch.
 */
import {
  DEFAULT_DIRECTION,
  DEFAULT_SCALE,
  DEFAULT_STRIPE_RATIO,
  type Fill,
  type Scale,
} from './outfitSpec';

export const TILE_SIZE = 768;
export const REPEATS: Record<Scale, number> = { small: 12, medium: 8, large: 5 };

export const GINGHAM_BLEND = 0.5;
export const TARTAN_BAND = { from: 0.35, to: 0.65, alpha: 0.6 } as const;
export const TARTAN_LINE = { at: 0.12, widthRatio: 0.04, minWidth: 2 } as const;
export const DOT_RADIUS = 0.18;

// ---------------------------------------------------------------------------
// Colour math
// ---------------------------------------------------------------------------

export type RGB = readonly [number, number, number];

export function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Bad hex colour: ${hex}`);
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const h = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

/** Linear mix: `t = 0` gives `a`, `t = 1` gives `b`. Equivalent to painting `b` at alpha `t` over `a`. */
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

/** Relative luminance (sRGB, 0–1). */
export function luminance(hex: string): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

// ---------------------------------------------------------------------------
// Tile description
// ---------------------------------------------------------------------------

export type TileOp =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; color: string }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string };

export type Tile = { size: number; background: string; ops: TileOp[] };

const hexes = (fill: Fill): string[] =>
  fill.type === 'solid' ? [fill.color![1]] : fill.colors!.map(([, hex]) => hex.toUpperCase());

export const stepFor = (scale: Scale = DEFAULT_SCALE) => TILE_SIZE / REPEATS[scale];

export function tileFor(fill: Fill): Tile {
  const c = hexes(fill);
  const size = TILE_SIZE;
  const n = REPEATS[fill.scale ?? DEFAULT_SCALE];
  const step = size / n;
  const ops: TileOp[] = [];

  switch (fill.type) {
    case 'solid':
      return { size, background: c[0]!, ops };

    case 'stripes': {
      // Colour[1] bands of width step × ratio every step. ASSUMPTION: each band starts at k·step.
      const w = step * (fill.stripe_ratio ?? DEFAULT_STRIPE_RATIO);
      const vertical = (fill.direction ?? DEFAULT_DIRECTION) === 'vertical';
      for (let k = 0; k < n; k++) {
        ops.push(
          vertical
            ? { kind: 'rect', x: k * step, y: 0, w, h: size, color: c[1]! }
            : { kind: 'rect', x: 0, y: k * step, w: size, h: w, color: c[1]! },
        );
      }
      return { size, background: c[0]!, ops };
    }

    case 'gingham': {
      // [dark, light]. Both row and column even → dark; exactly one even → 50/50; else light.
      const [dark, light] = [c[0]!, c[1]!];
      const half = mix(dark, light, GINGHAM_BLEND);
      for (let r = 0; r < n; r++) {
        for (let col = 0; col < n; col++) {
          const evens = Number(r % 2 === 0) + Number(col % 2 === 0);
          if (evens === 0) continue; // light = background
          ops.push({
            kind: 'rect',
            x: col * step,
            y: r * step,
            w: step,
            h: step,
            color: evens === 2 ? dark : half,
          });
        }
      }
      return { size, background: light, ops };
    }

    case 'tartan': {
      // [base, band, line]. Bands span 0.35–0.65 of each step in both directions, painted at
      // alpha 0.6 over the base; where they cross the band is painted twice (alpha over alpha).
      // ASSUMPTION: lines start at 0.12·step, are opaque, and sit on top of the bands.
      const [base, band, line] = [c[0]!, c[1]!, c[2]!];
      const once = mix(base, band, TARTAN_BAND.alpha);
      const twice = mix(once, band, TARTAN_BAND.alpha);
      const b0 = step * TARTAN_BAND.from;
      const bw = step * (TARTAN_BAND.to - TARTAN_BAND.from);
      for (let k = 0; k < n; k++) {
        ops.push({ kind: 'rect', x: 0, y: k * step + b0, w: size, h: bw, color: once });
        ops.push({ kind: 'rect', x: k * step + b0, y: 0, w: bw, h: size, color: once });
      }
      for (let r = 0; r < n; r++) {
        for (let col = 0; col < n; col++) {
          ops.push({
            kind: 'rect',
            x: col * step + b0,
            y: r * step + b0,
            w: bw,
            h: bw,
            color: twice,
          });
        }
      }
      const lw = Math.max(TARTAN_LINE.minWidth, TARTAN_LINE.widthRatio * step);
      for (let k = 0; k < n; k++) {
        const at = k * step + TARTAN_LINE.at * step;
        ops.push({ kind: 'rect', x: 0, y: at, w: size, h: lw, color: line });
        ops.push({ kind: 'rect', x: at, y: 0, w: lw, h: size, color: line });
      }
      return { size, background: base, ops };
    }

    case 'dots': {
      const r = DOT_RADIUS * step;
      for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
          ops.push({
            kind: 'circle',
            cx: (col + 0.5) * step,
            cy: (row + 0.5) * step,
            r,
            color: c[1]!,
          });
        }
      }
      return { size, background: c[0]!, ops };
    }

    case 'two_tone': {
      // Not a backend swatch rule. App fallback for items with no accent regions: half and half,
      // split along `direction` (vertical = left/right).
      const vertical = (fill.direction ?? DEFAULT_DIRECTION) === 'vertical';
      ops.push(
        vertical
          ? { kind: 'rect', x: size / 2, y: 0, w: size / 2, h: size, color: c[1]! }
          : { kind: 'rect', x: 0, y: size / 2, w: size, h: size / 2, color: c[1]! },
      );
      return { size, background: c[0]!, ops };
    }
  }
}

/** Colour at a point of the tile (pixel centre sampling; later ops win). */
export function colorAt(tile: Tile, x: number, y: number): string {
  let color = tile.background;
  for (const op of tile.ops) {
    if (op.kind === 'rect') {
      if (x >= op.x && x < op.x + op.w && y >= op.y && y < op.y + op.h) color = op.color;
    } else if ((x - op.cx) ** 2 + (y - op.cy) ** 2 <= op.r ** 2) {
      color = op.color;
    }
  }
  return color;
}

/** Stable cache key for a fill's tile (only fields that change pixels). */
export function tileKey(fill: Fill): string {
  const c = hexes(fill).join(',');
  switch (fill.type) {
    case 'solid':
      return `solid:${c}`;
    case 'stripes':
      return `stripes:${c}:${fill.direction ?? DEFAULT_DIRECTION}:${fill.scale ?? DEFAULT_SCALE}:${fill.stripe_ratio ?? DEFAULT_STRIPE_RATIO}`;
    case 'two_tone':
      return `two_tone:${c}:${fill.direction ?? DEFAULT_DIRECTION}`;
    default:
      return `${fill.type}:${c}:${fill.scale ?? DEFAULT_SCALE}`;
  }
}
