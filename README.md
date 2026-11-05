# Lookbook

Build an outfit on a customisable mannequin and get a Pinterest/Instagram-style lookbook image.
The app name lives in one constant: `src/constants/app.ts` (`APP_NAME`).

## Requirements

- Node **22.13+** (Expo SDK 58 requirement). `nvm use` picks up `.nvmrc`.
- Expo Go on your phone (SDK 58), or a dev build.

## Run on a device

```bash
nvm use
npm install
npx expo start
```

The app runs in Expo Go: Skia and AsyncStorage are both bundled there (MMKV would need a dev
build, so persistence uses AsyncStorage).

Scan the QR code with Expo Go (Android) or the Camera app (iOS). Phone and computer must be on the
same network; otherwise run `npx expo start --tunnel`.

## Scripts

| Script              | What it does                    |
| ------------------- | ------------------------------- |
| `npm run typecheck` | `tsc --noEmit` (strict)         |
| `npm run lint`      | ESLint (expo config + Prettier) |
| `npm test`          | Jest (jest-expo preset)         |
| `npm run check`     | All three, in order             |
| `npm run format`    | Prettier write                  |

## Layout

```
src/
  app/          Expo Router screens only (thin; no logic)
  components/   Small presentational components
  lib/          Logic: outfit spec, palette, patterns, render, credits …
  theme/        Design tokens
  constants/    App name, credit handle, scheme
  store/        Zustand stores (persisted with AsyncStorage)
assets/
  templates/    Body, hair and garment art as SVG-path JSON (see assets/templates/README.md)
scripts/        Template generator, registry index, CanvasKit preview
```

## Templates

Mannequin and garment art is data, not code: `assets/templates/**.json`, documented in
[assets/templates/README.md](assets/templates/README.md).

| Script                      | What it does                                          |
| --------------------------- | ----------------------------------------------------- |
| `npm run templates`         | Regenerate v0 art (never overwrites designer files)   |
| `npm run templates:index`   | Rebuild the registry after adding/removing JSON files |
| `npm run templates:preview` | Render a PNG contact sheet with CanvasKit (no phone)  |

## The outfit spec

`src/lib/outfitSpec.ts` is the contract with the render backend (zod schema + inferred types).

- `specToJson(spec)` validates and returns canonical JSON: sorted keys, upper-case hex, pattern
  defaults filled in (`scale: medium`, `direction: vertical`, `stripe_ratio: 0.4`), items ordered by
  slot.
- `specHash(spec)` is SHA-256 (hex) of that JSON. The backend can reproduce it with
  `crypto.subtle.digest('SHA-256', new TextEncoder().encode(json))`.

## Outfit builder (phase 3)

- Catalogue: [src/lib/catalog.ts](src/lib/catalog.ts). 17 items with spec `type` labels, fits,
  accent regions for two-tone, and draw order.
- Editing model: [src/lib/outfit.ts](src/lib/outfit.ts). Pure functions, with undo/redo in
  [src/lib/history.ts](src/lib/history.ts). Nothing in the edit path touches the network.
- Patterns: [src/lib/patterns.ts](src/lib/patterns.ts) describes the backend swatch tile rules
  (768 px, 12/8/5 repeats). [src/lib/draw/patternTile.ts](src/lib/draw/patternTile.ts) renders
  each tile once and repeats it as a Skia image shader (LRU cached).
- Rendering: [src/lib/draw/drawFigure.ts](src/lib/draw/drawFigure.ts) is the single imperative
  Skia renderer used on screen (recorded into an `SkPicture`), in previews and, from phase 4,
  in the lookbook composer.

## Render flow (phase 4)

Outfit builder → **Create my look** → scene picker (bottom sheet) → **Generating** →
**Result**, where you can switch between Pinterest 2:3 (1000×1500), Instagram 4:5 (1080×1350)
and Story 9:16 (1080×1920).

- [src/lib/render/composeLookbook.ts](src/lib/render/composeLookbook.ts): the lookbook layout
  (pure, unit-tested) and the Skia drawing. Left column 50%, padding 3%, soft edges; right column
  rows hero (outer over top) / bag + bottom / up to 3 small accessories / shoes + overflow,
  weighted 3.2 / 3.0 / 1.4 / 1.8; `@lookbook` credit bottom right. Choices the backend spec leaves
  open are listed at the top of the file.
- [src/lib/render/MockRenderProvider.ts](src/lib/render/MockRenderProvider.ts): works from the
  `OutfitSpec` alone (like the backend will), waits ~2.5 s while reporting progress, renders a
  512 px flat-lay per item (cached by item hash), composes the page and writes PNGs to
  `<documents>/lookbooks/` with `expo-file-system`.
- [src/lib/render/RemoteRenderProvider.ts](src/lib/render/RemoteRenderProvider.ts): stub that
  POSTs `{ spec, spec_hash, format, quality }` to `EXPO_PUBLIC_RENDER_URL` and validates the same
  result shape. Not used yet.
- `npm run templates:preview` also writes sample lookbooks (`lookbook-*.png`) in all formats.

## Where the AI swap happens

**One line**, in [src/lib/render/index.ts](src/lib/render/index.ts):

```ts
export const renderProvider: RenderProvider = new MockRenderProvider({ … }); // today
// export const renderProvider: RenderProvider = new RemoteRenderProvider();  // with the backend
```

Screens only ever call `renderProvider.render(spec, { format, quality, onProgress })`. Editing
(colour, pattern, fit, item) never calls it, so editing never touches the network.
