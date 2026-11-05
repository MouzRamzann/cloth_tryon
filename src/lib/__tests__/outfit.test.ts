import { GARMENTS as ALL, getGarment, tabForSlot, variantName, type GarmentDef } from '../catalog';

import { canRedo, canUndo, historyOf, push, redo, undo } from '../history';
import {
  buildSpec,
  changeFillType,
  DEFAULT_OUTFIT,
  FILL_TYPE_OPTIONS,
  fillColors,
  newItem,
  removeItem,
  sanitizeOutfit,
  setFillColor,
  setFillDirection,
  setFillScale,
  setGarment,
  solidFill,
  updateFill,
  updateItem,
} from '../outfit';
import { DEFAULT_BODY } from '../body';
import { fillSchema, outfitSpecSchema, specHash } from '../outfitSpec';

const GARMENTS: readonly GarmentDef[] = ALL;

describe('catalogue', () => {
  it('has the v0 garments with 2–3 fits each (accessories have none)', () => {
    expect(GARMENTS).toHaveLength(17);
    for (const g of GARMENTS) {
      if (['bag', 'watch', 'necklace', 'glasses', 'cap'].includes(g.slot)) {
        expect(g.fits).toHaveLength(0);
      } else {
        expect(g.fits.length).toBeGreaterThanOrEqual(2);
        expect(g.fits.length).toBeLessThanOrEqual(3);
        expect(g.fits.map((f) => f.id)).toContain(g.defaultFit);
      }
    }
  });

  it('uses no brand-like names', () => {
    const text = GARMENTS.map((g) => `${g.name} ${g.type}`)
      .join(' ')
      .toLowerCase();
    for (const banned of [
      'nike',
      'adidas',
      'levi',
      'converse',
      'vans',
      'gucci',
      'rolex',
      'ray-ban',
    ]) {
      expect(text).not.toContain(banned);
    }
  });

  it('maps slots to tabs and builds variant names', () => {
    expect(tabForSlot('watch')).toBe('accessories');
    expect(tabForSlot('outer')).toBe('outer');
    expect(variantName(getGarment('chinos'), 'woman', 'curvy', 'slim')).toBe('woman-curvy.slim');
    expect(variantName(getGarment('cap'), 'woman', 'curvy')).toBe('any');
  });
});

describe('fills', () => {
  const navy = solidFill('navy');

  it('keeps colours when switching type and fills in sensible extras', () => {
    const stripes = changeFillType(navy, 'stripes');
    expect(fillColors(stripes)[0]).toEqual(['navy', '#1E3A5F']);
    expect(fillColors(stripes)).toHaveLength(2);
    expect(stripes.direction).toBe('vertical');
    const tartan = changeFillType(stripes, 'tartan');
    expect(fillColors(tartan)).toHaveLength(3);
    expect(tartan.direction).toBeUndefined();
    expect(changeFillType(tartan, 'solid')).toEqual(navy);
  });

  it('produces a schema-valid fill for every type', () => {
    for (const o of FILL_TYPE_OPTIONS) {
      expect(fillSchema.safeParse(changeFillType(navy, o.id)).success).toBe(true);
    }
  });

  it('edits colours, scale and direction only where they apply', () => {
    const dots = setFillColor(changeFillType(navy, 'dots'), 1, 'mustard');
    expect(fillColors(dots)[1]).toEqual(['mustard', '#C9A13B']);
    expect(setFillScale(dots, 'large').scale).toBe('large');
    expect(setFillScale(navy, 'large')).toBe(navy);
    expect(setFillDirection(dots, 'horizontal')).toBe(dots);
    expect(setFillColor(navy, 0, 'red')).toEqual(solidFill('red'));
  });
});

describe('outfit edits', () => {
  it('keeps the fill and compatible fit when swapping garments in a slot', () => {
    let o = updateFill(DEFAULT_OUTFIT, 'bottom', () => solidFill('black'));
    o = updateItem(o, 'bottom', { fit: 'slim' });
    o = setGarment(o, 'chinos');
    expect(o.bottom).toMatchObject({ garmentId: 'chinos', fit: 'slim', fill: solidFill('black') });
    o = setGarment(o, 'cargo-pants');
    expect(o.bottom?.fit).toBe('relaxed'); // cargo has no slim → default
  });

  it('returns the same object when nothing changes', () => {
    expect(setGarment(DEFAULT_OUTFIT, 'crew-neck-tshirt')).toBe(DEFAULT_OUTFIT);
    expect(removeItem(DEFAULT_OUTFIT, 'outer')).toBe(DEFAULT_OUTFIT);
    expect(updateFill(DEFAULT_OUTFIT, 'top', (f) => setFillScale(f, 'large'))).toBe(DEFAULT_OUTFIT);
  });

  it('removes items', () => {
    expect(removeItem(DEFAULT_OUTFIT, 'top').top).toBeUndefined();
  });

  it('drops unknown garments and fits when loading saved data', () => {
    const out = sanitizeOutfit({
      top: { garmentId: 'crew-neck-tshirt', fit: 'cropped', fill: solidFill('red'), worn: true },
      outer: { garmentId: 'trench', fit: 'regular', fill: solidFill('red'), worn: true },
      bottom: { garmentId: 'crew-neck-tshirt', fill: solidFill('red'), worn: true },
    });
    expect(out.top?.fit).toBe('regular');
    expect(out.outer).toBeUndefined();
    expect(out.bottom).toBeUndefined();
  });
});

describe('buildSpec', () => {
  it('builds a valid spec for every garment, fit and fill type', () => {
    for (const g of GARMENTS) {
      const fits = g.fits.length ? g.fits.map((f) => f.id) : [undefined];
      for (const fit of fits) {
        for (const t of FILL_TYPE_OPTIONS) {
          const item = { ...newItem(g), fit, fill: changeFillType(solidFill('olive'), t.id) };
          const spec = buildSpec(DEFAULT_BODY, { [g.slot]: item }, 'studio');
          const parsed = outfitSpecSchema.safeParse(spec);
          expect(parsed.success ? 'ok' : parsed.error.issues).toBe('ok');
          expect(spec.items[0]).toMatchObject({ slot: g.slot, type: g.type });
        }
      }
    }
  });

  it('orders items by slot and carries worn', () => {
    const outfit = { ...DEFAULT_OUTFIT, watch: { ...newItem(getGarment('watch')), worn: false } };
    const spec = buildSpec(DEFAULT_BODY, outfit, 'cafe');
    expect(spec.items.map((i) => i.slot)).toEqual(['top', 'bottom', 'shoes', 'watch']);
    expect(spec.items.at(-1)).toMatchObject({ worn: false, type: 'analog wristwatch' });
    expect(spec.items.at(-1)?.fit).toBeUndefined();
    expect(specHash(spec)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('history', () => {
  it('undoes and redoes, and a new edit clears redo', () => {
    let h = historyOf(1);
    h = push(h, 2);
    h = push(h, 3);
    expect(canUndo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toBe(2);
    h = redo(h);
    expect(h.present).toBe(3);
    h = undo(undo(h));
    expect(h.present).toBe(1);
    h = push(h, 9);
    expect(canRedo(h)).toBe(false);
    expect(undo(historyOf(1))).toEqual(historyOf(1));
  });

  it('ignores no-op edits and caps the stack', () => {
    const h = historyOf({ a: 1 });
    expect(push(h, h.present)).toBe(h);
    let big = historyOf(0);
    for (let i = 1; i <= 100; i++) big = push(big, i, 10);
    expect(big.past).toHaveLength(10);
  });
});
