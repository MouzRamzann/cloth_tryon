/**
 * Template format (`lookbook-template@1`). See assets/templates/README.md.
 *
 * Everything is plain SVG path data in a shared coordinate space (the `viewBox`), so a
 * designer's exported SVG paths can be pasted in without code changes.
 */
import { z } from 'zod';

export const TEMPLATE_FORMAT = 'lookbook-template@1';

/** Shared canvas for worn templates (bodies, hair, garments on the mannequin). */
export const FIGURE_VIEWBOX = [0, 0, 400, 1000] as const;

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const viewBox = z.tuple([z.number(), z.number(), z.number().positive(), z.number().positive()]);

/** Draw order. `back` items of every template are drawn before any `front` item. */
export const layerSchema = z.enum(['back', 'front']);

const pathFields = {
  /** SVG path data (`d` attribute). */
  d: z.string().min(1),
  /** Optional SVG transform, e.g. `translate(10 0) scale(-1 1)`. Only translate/scale/rotate/matrix. */
  transform: z.string().optional(),
  layer: layerSchema.optional(),
};

/** Paintable region: filled with the user's fill (garment) or skin/hair colour (body, hair). */
export const regionSchema = z.strictObject({
  id: z.string().min(1),
  paths: z.array(z.strictObject(pathFields)).min(1),
  /** Fill used when the region is not painted by the user (e.g. sneaker soles). */
  fixedColor: hex.optional(),
  layer: layerSchema.optional(),
});

/** Greyscale fold/shadow, composited over the fill. */
export const shadingSchema = z.strictObject({
  ...pathFields,
  /** Grey value. Multiply: darker = deeper shadow. Screen: lighter = brighter highlight. */
  color: hex,
  opacity: z.number().min(0).max(1),
  blend: z.enum(['multiply', 'screen']).optional(),
  /** Gaussian blur sigma in viewBox units, for soft edges. */
  blur: z.number().min(0).optional(),
  /** Clip to this region id (defaults to the union of all regions). */
  clip: z.string().optional(),
});

/** Seams, edges, zips, buttons. Never paintable. */
export const lineArtSchema = z.strictObject({
  ...pathFields,
  color: hex,
  opacity: z.number().min(0).max(1).optional(),
  /** Stroke width in viewBox units. Omit for a filled shape (e.g. a button). */
  width: z.number().positive().optional(),
  /** Dash pattern `[on, off]` in viewBox units, e.g. for stitching. Strokes only. */
  dash: z.tuple([z.number().positive(), z.number().positive()]).optional(),
});

export const drawingSchema = z.strictObject({
  viewBox,
  regions: z.array(regionSchema).min(1),
  shading: z.array(shadingSchema).default([]),
  lineArt: z.array(lineArtSchema).default([]),
});

export const templateSchema = z
  .strictObject({
    format: z.literal(TEMPLATE_FORMAT),
    /** Template id, e.g. `crew-neck-tshirt`, `body-woman`, `hair-wavy`. */
    id: z.string().min(1),
    /** `body`, `hair`, or a spec slot (`top`, `outer`, …). */
    kind: z.string().min(1),
    /** Body build this file was drawn for, or `any`. */
    build: z.string().min(1),
    /** Body presentation this file was drawn for, or `any`. */
    presentation: z.string().min(1),
    /** Who made it. Only files by `v0-generator` are overwritten by `npm run templates`. */
    author: z.string().optional(),
    /** Worn version, drawn on the mannequin. */
    worn: drawingSchema.optional(),
    /** Flat-lay version, used in the lookbook's right column. */
    flat: drawingSchema.optional(),
  })
  .refine((t) => t.worn || t.flat, { message: 'template needs `worn`, `flat` or both' });

export type Layer = z.infer<typeof layerSchema>;
export type TemplateRegion = z.infer<typeof regionSchema>;
export type TemplateShading = z.infer<typeof shadingSchema>;
export type TemplateLineArt = z.infer<typeof lineArtSchema>;
export type TemplateDrawing = z.infer<typeof drawingSchema>;
export type Template = z.infer<typeof templateSchema>;
export type TemplateInput = z.input<typeof templateSchema>;
