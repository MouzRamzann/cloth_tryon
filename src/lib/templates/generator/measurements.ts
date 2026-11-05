/**
 * Body measurements for the v0 mannequin, in the shared 400×1000 figure viewBox (centre x = 200).
 * Garment generators read the same numbers so clothes sit on the body for every build.
 *
 * Vertical landmarks are shared by all bodies so hair and garments line up; builds and
 * presentations only change widths. Height (short/tall) is applied at render time.
 */
import type { Build, Presentation } from '../../outfitSpec';

/** Builds and presentations that have body templates (keep in sync with src/lib/body.ts). */
export const GEN_BUILDS = ['slim', 'average', 'curvy', 'broad'] as const satisfies Build[];
export const GEN_PRESENTATIONS = ['man', 'woman', 'person'] as const satisfies Presentation[];

export type GenBuild = (typeof GEN_BUILDS)[number];
export type GenPresentation = (typeof GEN_PRESENTATIONS)[number];

export const CX = 200;

/** Shared vertical landmarks (y). */
export const Y = {
  headTop: 40,
  headCy: 95,
  chin: 150,
  neckBase: 182,
  shoulder: 212,
  armpit: 268,
  chest: 300,
  waist: 392,
  hip: 470,
  crotch: 528,
  thigh: 630,
  knee: 735,
  calf: 812,
  ankle: 922,
  sole: 968,
  elbow: 398,
  wrist: 522,
} as const;

export const HEAD = { rx: 39, ry: 54 } as const;

/** Half-widths (distance from centre or limb axis). */
export type Measurements = {
  neck: number;
  shoulder: number;
  chest: number;
  /** Extra forward fullness at the chest (bust), 0 for flat. */
  bust: number;
  waist: number;
  hip: number;
  thigh: number;
  knee: number;
  calf: number;
  ankle: number;
  upperArm: number;
  elbow: number;
  wrist: number;
  hand: number;
  /** Outward spread of the arms from the body. */
  armSpread: number;
};

const MAN: Measurements = {
  neck: 19,
  shoulder: 96,
  chest: 80,
  bust: 0,
  waist: 66,
  hip: 74,
  thigh: 31,
  knee: 22,
  calf: 24,
  ankle: 12,
  upperArm: 18,
  elbow: 14,
  wrist: 10,
  hand: 13,
  armSpread: 10,
};

const WOMAN: Measurements = {
  neck: 15,
  shoulder: 82,
  chest: 74,
  bust: 10,
  waist: 54,
  hip: 84,
  thigh: 31,
  knee: 20,
  calf: 22,
  ankle: 10,
  upperArm: 14,
  elbow: 11,
  wrist: 8.5,
  hand: 11,
  armSpread: 12,
};

type Scale = Partial<Record<keyof Measurements, number>>;

const BUILD_SCALE: Record<GenPresentation, Record<GenBuild, Scale>> = {
  man: {
    slim: { shoulder: 0.94, chest: 0.9, waist: 0.86, hip: 0.92, ...limbs(0.86) },
    average: {},
    curvy: { chest: 1.08, waist: 1.16, hip: 1.1, ...limbs(1.1) },
    broad: { shoulder: 1.12, chest: 1.13, waist: 1.06, hip: 1.03, neck: 1.12, ...limbs(1.16) },
  },
  woman: {
    slim: { shoulder: 0.95, chest: 0.9, bust: 0.7, waist: 0.88, hip: 0.88, ...limbs(0.86) },
    average: {},
    curvy: { chest: 1.07, bust: 1.5, waist: 1.04, hip: 1.17, ...limbs(1.12), thigh: 1.2 },
    broad: { shoulder: 1.12, chest: 1.1, waist: 1.08, hip: 1.04, neck: 1.1, ...limbs(1.14) },
  },
  person: { slim: {}, average: {}, curvy: {}, broad: {} }, // blended from man + woman below
};

function limbs(k: number): Scale {
  return { thigh: k, knee: k, calf: k, ankle: k, upperArm: k, elbow: k, wrist: k, hand: k };
}

function applyScale(base: Measurements, s: Scale): Measurements {
  const out = { ...base };
  for (const key of Object.keys(s) as (keyof Measurements)[]) out[key] = base[key] * s[key]!;
  return out;
}

export function measurementsFor(presentation: GenPresentation, build: GenBuild): Measurements {
  if (presentation === 'person') {
    const m = measurementsFor('man', build);
    const w = measurementsFor('woman', build);
    const out = {} as Measurements;
    for (const key of Object.keys(m) as (keyof Measurements)[]) out[key] = (m[key] + w[key]) / 2;
    out.bust = w.bust * 0.35;
    return out;
  }
  const base = presentation === 'man' ? MAN : WOMAN;
  return applyScale(base, BUILD_SCALE[presentation][build]);
}

/** Leg axis x positions (right leg; mirror for left). */
export function legAxis(m: Measurements) {
  return {
    top: CX + m.hip / 2 + 1,
    knee: CX + m.hip * 0.47 + 2,
    ankle: CX + m.hip * 0.43 + 3,
  };
}

/** Arm axis x positions (right arm; mirror for left). */
export function armAxis(m: Measurements) {
  // Keep a visible gap between arm and torso/hips so garments read clearly on every build.
  return {
    shoulder: CX + m.shoulder - m.upperArm * 0.55,
    elbow: Math.max(CX + m.shoulder + m.armSpread * 0.4, CX + m.waist + m.elbow + 16),
    wrist: Math.max(CX + m.shoulder + m.armSpread, CX + m.hip + m.wrist + 14),
  };
}
