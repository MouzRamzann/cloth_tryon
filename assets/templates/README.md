# Template format (`lookbook-template@1`)

Every body, hairstyle and garment is a JSON file of **plain SVG path data**. A designer can export
paths from Figma or Illustrator and paste the `d` strings in. No code changes are needed, only
`npm run templates:index` when files are added or removed.

The schema lives in [`src/lib/templates/format.ts`](../../src/lib/templates/format.ts) and every
file is validated by the test suite.

## Folder layout

```
assets/templates/
  body/<presentation>/<build>.json          e.g. body/woman/curvy.json
  hair/<style>/any.json                     e.g. hair/wavy/any.json
  <slot>/<garment-id>/<build>.json          e.g. top/crew-neck-tshirt/average.json
  <slot>/<garment-id>/<presentation>-<build>.json   optional override, e.g. woman-curvy.json
```

When drawing a garment for a body, the loader tries, in order:
`<presentation>-<build>` → `<build>` → `average` → `any`. Bodies fall back to `average`, then to
`man`. So a designer can start with one `average.json` per garment and add per-build files later.

## Coordinate space

Worn art uses one shared canvas: **`viewBox: [0, 0, 400, 1000]`**, figure facing front, centre
line at x = 200, soles at y = 968. Key landmarks (shared by every body, so hair and garments line
up):

| Landmark      | y         |     | Landmark | y   |
| ------------- | --------- | --- | -------- | --- |
| top of head   | 40        |     | waist    | 392 |
| chin          | 150       |     | hip      | 470 |
| base of neck  | 182       |     | crotch   | 528 |
| shoulder      | 212       |     | knee     | 735 |
| armpit        | 268       |     | ankle    | 922 |
| elbow / wrist | 398 / 522 |     | sole     | 968 |

Exact widths per build are in
[`generator/measurements.ts`](../../src/lib/templates/generator/measurements.ts). Short and tall
are applied at render time by scaling around the feet, so there are no per-height files.

The `flat` drawing (flat-lay for the lookbook) has its own `viewBox`, sized to the item.

## File shape

```jsonc
{
  "format": "lookbook-template@1",
  "id": "crew-neck-tshirt",
  "kind": "top", // "body", "hair", or a spec slot
  "build": "average", // or "any"
  "presentation": "any", // or "man" / "woman" / "person"
  "author": "jane", // optional; only "v0-generator" files are overwritten by the generator
  "worn": {/* drawing */},
  "flat": {/* drawing, optional for body and hair */},
}
```

A **drawing** has three layers, drawn in this order:

1. **`regions`**: the mask. Paintable areas, each filled separately:
   `{ "id": "body", "paths": [{ "d": "M…Z" }], "fixedColor"?: "#RRGGBB" }`.
   Garments use ids like `body`, `collar`, `cuffs`, `sole`. Regions with `fixedColor` (soles,
   metal hardware) ignore the user's fill. The body uses `skin`, and hair uses `hair`.
2. **`shading`**: greyscale folds and shadows, composited **over** the fill and clipped to the
   regions:
   `{ "d": "…", "color": "#707070", "opacity": 0.3, "blend"?: "multiply" | "screen", "blur"?: 8, "clip"?: "<region id>" }`.
   Multiply (the default) darkens, so use grey for shadow. Screen with white gives highlights.
   `blur` is a Gaussian sigma in viewBox units. This is what makes fabric read as fabric.
3. **`lineArt`**: seams, edges, zips, buttons. Never painted:
   `{ "d": "…", "color": "#2A2420", "opacity"?: 0.5, "width"?: 1.4 }`. Give it a `width` for a
   stroke, or omit `width` for a filled shape such as a button.

Any path entry (region path, shading or line art) may also carry:

- `"transform"`: an SVG transform (`translate`, `scale`, `rotate`, `skewX`, `skewY`, `matrix`).
  Handy for mirroring, e.g. `"translate(400 0) scale(-1 1)"`.
- `"layer": "back" | "front"` (default `front`). All `back` items of every template are drawn
  before any `front` item. Use `back` for hair behind the shoulders, a hood behind the head, or
  the inside of an open jacket.

## Draw order on the mannequin

Back pass: body → garments (outer last) → hair. Front pass: same order. The hair front layer
therefore sits over collars, and long hair falls over the jacket.

## Workflow

```bash
npm run templates          # regenerate v0 art (skips files whose author isn't v0-generator)
npm run templates:index    # rebuild src/lib/templates/registry.generated.ts after adding files
npm run templates:preview  # render a PNG contact sheet (template-preview.png) with CanvasKit
npm test                   # validates every file and checks all paths parse in Skia
```

To replace v0 art, overwrite the JSON file and set `"author"` to anything other than
`v0-generator`. The generator will then leave it alone.
