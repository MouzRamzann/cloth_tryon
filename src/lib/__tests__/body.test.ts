import {
  BUILD_OPTIONS,
  DEFAULT_BODY,
  HAIR_COLORS,
  HAIR_STYLES,
  HEIGHT_OPTIONS,
  PRESENTATION_OPTIONS,
  SKIN_TONES,
  hairLabel,
  sanitizeBody,
  toSpecBody,
  shapeForBuild,
  applyBodyPatch,
  heightLabelOf,
  SHAPE_AXES,
  BUILD_PRESETS,
} from '../body';
import { bodySchema } from '../outfitSpec';

describe('body options', () => {
  it('has 6 skin tones, 10 hair styles and 4 builds', () => {
    expect(SKIN_TONES).toHaveLength(6);
    expect(HAIR_STYLES).toHaveLength(10);
    expect(BUILD_OPTIONS).toHaveLength(4);
  });

  it('produces the spec example hair label', () => {
    expect(hairLabel('wavy', 'black')).toBe('thick wavy black hair, medium length');
  });

  it('maps every combination to a valid spec body', () => {
    for (const p of PRESENTATION_OPTIONS)
      for (const b of BUILD_OPTIONS)
        for (const h of HEIGHT_OPTIONS)
          for (const s of SKIN_TONES)
            for (const hs of HAIR_STYLES)
              for (const hc of HAIR_COLORS) {
                const body = toSpecBody({
                  presentation: p.id,
                  build: b.id,
                  height: h.id,
                  skinTone: s.id,
                  hairStyle: hs.id,
                  hairColor: hc.id,
                  shape: shapeForBuild(b.id),
                });
                expect(bodySchema.safeParse(body).success).toBe(true);
              }
  });

  it('uses the "light brown" label from the contract example', () => {
    expect(toSpecBody({ ...DEFAULT_BODY, skinTone: 'light-brown' }).skin_tone).toBe('light brown');
  });
});

describe('sanitizeBody', () => {
  it('keeps valid values and replaces unknown ones with defaults', () => {
    const out = sanitizeBody({ build: 'broad', hairStyle: 'mohawk', skinTone: 42 });
    expect(out.build).toBe('broad');
    expect(out.hairStyle).toBe(DEFAULT_BODY.hairStyle);
    expect(out.skinTone).toBe(DEFAULT_BODY.skinTone);
  });
});

describe('body shape', () => {
  it('builds are presets that really differ', () => {
    const slim = shapeForBuild('slim');
    const broad = shapeForBuild('broad');
    expect(slim.fat).toBeLessThan(-0.5);
    expect(broad.muscle).toBeGreaterThan(0.5);
    expect(broad.arms).toBeGreaterThan(0.5);
    for (const preset of Object.values(BUILD_PRESETS)) {
      for (const v of Object.values(preset)) expect(Math.abs(v)).toBeLessThanOrEqual(1);
    }
    expect(Object.keys(shapeForBuild('average')).sort()).toEqual(
      SHAPE_AXES.map((a) => a.id).sort(),
    );
  });

  it('changing build resets the shape to its preset but keeps height', () => {
    const tall = applyBodyPatch(DEFAULT_BODY, { shape: { ...DEFAULT_BODY.shape, height: 0.8 } });
    expect(tall.height).toBe('tall');
    const broad = applyBodyPatch(tall, { build: 'broad' });
    expect(broad.shape.muscle).toBeGreaterThan(0.5);
    expect(broad.shape.height).toBe(0.8);
    expect(broad.height).toBe('tall');
  });

  it('derives the spec height label from the slider', () => {
    expect(heightLabelOf({ height: -0.5 })).toBe('short');
    expect(heightLabelOf({ height: 0 })).toBe('average height');
    expect(heightLabelOf({ height: 0.5 })).toBe('tall');
  });

  it('sanitizes stored shapes and fills old configs from their build', () => {
    expect(sanitizeBody({ build: 'broad' }).shape.muscle).toBeGreaterThan(0.5);
    expect(sanitizeBody({ shape: { arms: 5, chest: 'x' } }).shape).toMatchObject({
      arms: 1,
      chest: 0,
    });
  });
});
