import { bodyMetrics, DISPLAY_MANNEQUIN, measurements } from '../body3d';

const cm = (v: number) => Math.round(v * 1000) / 10;

describe('3D calibration', () => {
  it.each(['woman', 'man'] as const)('the average %s hits display-mannequin sizes', (p) => {
    const met = bodyMetrics(measurements(p, 'average'));
    const t = DISPLAY_MANNEQUIN[p];
    expect(cm(met.chest)).toBeCloseTo(t.chest, 0);
    expect(cm(met.waist)).toBeCloseTo(t.waist, 0);
    expect(cm(met.hip)).toBeCloseTo(t.hip, 0);
    expect(cm(met.shoulderWidth)).toBeCloseTo(t.shoulder, 0);
  });

  it('keeps builds ordered', () => {
    const w = (b: 'slim' | 'average' | 'broad') => bodyMetrics(measurements('man', b)).chest;
    expect(w('slim')).toBeLessThan(w('average'));
    expect(w('average')).toBeLessThan(w('broad'));
  });
});

describe('3D sections', () => {
  it.each([
    ['woman', 'slim'],
    ['man', 'broad'],
    ['person', 'curvy'],
  ] as const)('are all finite for %s %s', (p, b) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { bodySections } = require('../body3d');
    const secs = bodySections(measurements(p, b), p);
    for (const list of [
      secs.torso,
      secs.neck,
      secs.head,
      secs.legR,
      secs.footR,
      secs.armR,
      secs.handR,
    ]) {
      for (const s of list) {
        for (const v of [...s.c, ...s.a, ...s.b, s.ra, s.rb]) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });
});
