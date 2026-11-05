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
} from '../body';
import { bodySchema } from '../outfitSpec';

describe('body options', () => {
  it('has 6 skin tones, 4 hair styles and 4 builds', () => {
    expect(SKIN_TONES).toHaveLength(6);
    expect(HAIR_STYLES).toHaveLength(4);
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
