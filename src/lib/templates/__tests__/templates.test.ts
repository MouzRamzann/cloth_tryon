/**
 * @jest-environment @shopify/react-native-skia/jestEnv.js
 */
import { basicHairStyle, BUILD_OPTIONS, HAIR_STYLES, PRESENTATION_OPTIONS } from '../../body';
import { GARMENTS } from '../../catalog';
import { allGarmentFiles } from '../generator/garments';
import { templateSchema } from '../format';
import { bodyTemplate } from '../generator/body';
import { GEN_HAIR_STYLES, hairTemplate } from '../generator/hair';
import { GEN_BUILDS, GEN_PRESENTATIONS } from '../generator/measurements';
import { templates } from '../loader';
import { prepareDrawing } from '../prepare';
import { TEMPLATE_FILES } from '../registry.generated';

const ids = (list: readonly { id: string }[]) => list.map((o) => o.id).sort();

describe('template assets', () => {
  const keys = Object.keys(TEMPLATE_FILES);

  it('indexes at least every body and hair template', () => {
    for (const p of GEN_PRESENTATIONS) {
      for (const b of GEN_BUILDS) expect(keys).toContain(`body/${p}/${b}`);
    }
    for (const h of GEN_HAIR_STYLES) expect(keys).toContain(`hair/${h}/any`);
  });

  it.each(keys)('%s matches the template format', (key) => {
    const result = templateSchema.safeParse(TEMPLATE_FILES[key]!());
    expect(result.success ? 'ok' : result.error.issues).toBe('ok');
  });

  it.each(keys)('%s has paths Skia can parse', (key) => {
    const t = templates.load(key)!;
    for (const d of [t.worn, t.flat]) {
      if (!d) continue;
      const prepared = prepareDrawing(d);
      expect(prepared.regions.length).toBeGreaterThan(0);
      expect(prepared.silhouette.isEmpty()).toBe(false);
    }
  });

  it('bodies stay inside the figure viewBox', () => {
    for (const p of GEN_PRESENTATIONS) {
      for (const b of GEN_BUILDS) {
        const bounds = prepareDrawing(templates.body(p, b).worn).silhouette.getBounds();
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.y).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(400);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(1000);
      }
    }
  });

  it('builds change the silhouette width', () => {
    const w = (b: string) =>
      prepareDrawing(templates.body('woman', b).worn).silhouette.getBounds().width;
    expect(w('broad')).toBeGreaterThan(w('average'));
    expect(w('average')).toBeGreaterThan(w('slim'));
  });
});

describe('garment coverage', () => {
  it('every garment resolves to its own file for every body and fit', () => {
    for (const g of GARMENTS) {
      const fits = g.fits.length ? g.fits.map((f) => f.id) : [undefined];
      for (const fit of fits) {
        for (const p of GEN_PRESENTATIONS) {
          for (const b of GEN_BUILDS) {
            const t = templates.garment(g.slot, g.id, p, b, fit);
            if (g.perBody) expect([t.presentation, t.build]).toEqual([p, b]);
            const ids = new Set(t.worn.regions.map((r) => r.id));
            for (const accent of g.accentRegions) expect(ids).toContain(accent);
          }
        }
        expect(templates.flat(g.slot, g.id, fit).flat).toBeDefined();
      }
    }
  });

  it('garments stay inside the figure viewBox', () => {
    for (const g of GARMENTS) {
      const fits = g.fits.length ? g.fits.map((f) => f.id) : [undefined];
      for (const fit of fits) {
        for (const p of GEN_PRESENTATIONS) {
          const bounds = prepareDrawing(
            templates.garment(g.slot, g.id, p, 'broad', fit).worn,
          ).silhouette.getBounds();
          expect(bounds.x).toBeGreaterThanOrEqual(0);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(400);
          expect(bounds.y + bounds.height).toBeLessThanOrEqual(1000);
        }
      }
    }
  });
});

describe('generator and app catalogue agree', () => {
  it('has the same builds, presentations and hair styles', () => {
    expect([...GEN_BUILDS].sort()).toEqual(ids(BUILD_OPTIONS));
    expect([...GEN_PRESENTATIONS].sort()).toEqual(ids(PRESENTATION_OPTIONS));
    // The 2D art has four hairstyles; every 3D hairstyle maps to one of them.
    expect([...GEN_HAIR_STYLES].sort()).toEqual(
      [...new Set(HAIR_STYLES.map((h) => basicHairStyle(h.id)))].sort(),
    );
  });

  it('generated files are up to date (run `npm run templates` if this fails)', () => {
    const strip = (t: unknown) => {
      const { author: _author, ...rest } = t as Record<string, unknown>;
      return JSON.parse(JSON.stringify(rest));
    };
    for (const p of GEN_PRESENTATIONS) {
      for (const b of GEN_BUILDS) {
        const file = TEMPLATE_FILES[`body/${p}/${b}`]!() as { author?: string };
        if (file.author !== 'v0-generator') continue;
        expect(strip(file)).toEqual(strip(bodyTemplate(p, b)));
      }
    }
    for (const h of GEN_HAIR_STYLES) {
      const file = TEMPLATE_FILES[`hair/${h}/any`]!() as { author?: string };
      if (file.author !== 'v0-generator') continue;
      expect(strip(file)).toEqual(strip(hairTemplate(h)));
    }
    for (const { path, template } of allGarmentFiles()) {
      const load = TEMPLATE_FILES[path.replace(/\.json$/, '')];
      expect(load).toBeDefined();
      const file = load!() as { author?: string };
      if (file.author !== 'v0-generator') continue;
      expect(strip(file)).toEqual(strip(template));
    }
  });
});
