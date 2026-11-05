import { colorPair, getPaletteColor, isPaletteColor, PALETTE, paletteColorByHex } from '../palette';

describe('palette', () => {
  it('has 24 colours with unique names and hex values', () => {
    expect(PALETTE).toHaveLength(24);
    expect(new Set(PALETTE.map((c) => c.name)).size).toBe(24);
    expect(new Set(PALETTE.map((c) => c.hex.toUpperCase())).size).toBe(24);
  });

  it('uses lowercase names and 6-digit hex', () => {
    for (const c of PALETTE) {
      expect(c.name).toBe(c.name.toLowerCase());
      expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('includes the colours used in the spec examples', () => {
    expect(colorPair('black')).toEqual(['black', '#111111']);
    expect(colorPair('navy')).toEqual(['navy', '#1E3A5F']);
    expect(colorPair('off-white')).toEqual(['off-white', '#F2EEE4']);
  });

  it('looks colours up by name and hex', () => {
    expect(getPaletteColor('sage')?.hex).toBe('#9CAF94');
    expect(getPaletteColor('neon')).toBeUndefined();
    expect(paletteColorByHex('#1e3a5f')?.name).toBe('navy');
  });

  it('checks whether a pair belongs to the palette', () => {
    expect(isPaletteColor(['navy', '#1e3a5f'])).toBe(true);
    expect(isPaletteColor(['navy', '#000000'])).toBe(false);
    expect(isPaletteColor(['neon', '#39FF14'])).toBe(false);
  });

  it('throws on unknown names at runtime', () => {
    expect(() => colorPair('neon' as never)).toThrow(/Unknown palette colour/);
  });
});
