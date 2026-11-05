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

## Where the AI swap happens

Arrives in phase 4: `src/lib/render/index.ts` picks the `RenderProvider` (mock today, remote later).
