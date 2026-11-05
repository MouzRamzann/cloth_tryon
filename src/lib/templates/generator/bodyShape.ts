/**
 * Body contour points (right side; mirror for the left). Shared by the body generator and the
 * garment generators, which offset these contours outward by an ease amount.
 */
import { CX, HEAD, Y, armAxis, legAxis, type Measurements } from './measurements.ts';
import { lerp, mirrorX, pt, type Pt } from './geometry.ts';

/** Right torso edge from neck to hip, top to bottom. `ease` pushes it outward. */
export function torsoRight(m: Measurements, ease = 0): Pt[] {
  return [
    pt(CX + m.neck + ease * 0.3, 130, true),
    pt(CX + m.neck + ease * 0.3, Y.chin + 18),
    pt(CX + m.neck + 16 + ease * 0.5, Y.neckBase + 4 - ease * 0.3),
    pt(CX + m.shoulder - 16 + ease, 198 - ease * 0.5),
    pt(CX + m.shoulder + ease, Y.shoulder),
    pt(CX + m.chest + 2 + ease, Y.armpit),
    pt(CX + m.chest + m.bust * 0.3 + ease, Y.chest),
    pt(CX + lerp(m.chest, m.waist, 0.55) + ease, 350),
    pt(CX + m.waist + ease, Y.waist),
    pt(CX + lerp(m.waist, m.hip, 0.62) + ease, 438),
    pt(CX + m.hip + ease, Y.hip),
  ];
}

/** Right leg: outer edge down to the ankle, foot, inner edge back up to the crotch. */
export function legRight(m: Measurements, ease = 0, withFoot = true): Pt[] {
  const a = legAxis(m);
  const calfAxis = lerp(a.knee, a.ankle, 0.35);
  const outer: Pt[] = [
    pt(CX + m.hip - 1 + ease, Y.crotch),
    pt(a.top + m.thigh + ease, Y.thigh),
    pt(a.knee + m.knee + ease, Y.knee),
    pt(calfAxis + m.calf + ease, Y.calf),
    pt(a.ankle + m.ankle + ease, Y.ankle),
  ];
  const foot: Pt[] = withFoot
    ? [
        pt(a.ankle + m.ankle + 2, Y.ankle + 22),
        pt(a.ankle + m.ankle + 3, Y.sole - 6),
        pt(a.ankle + m.ankle, Y.sole, true),
        pt(a.ankle - m.ankle, Y.sole, true),
        pt(a.ankle - m.ankle - 3, Y.sole - 8),
        pt(a.ankle - m.ankle - 1, Y.ankle + 20),
      ]
    : [];
  const inner: Pt[] = [
    pt(a.ankle - m.ankle - ease, Y.ankle),
    pt(calfAxis - m.calf * 0.8 - ease, Y.calf),
    pt(a.knee - m.knee - ease, Y.knee),
    pt(a.top - m.thigh - ease, Y.thigh),
    pt(CX + 3, Y.crotch + 14),
  ];
  return [...outer, ...foot, ...inner];
}

/** Closed outline of neck, torso and both legs. */
export function torsoAndLegsOutline(m: Measurements): Pt[] {
  const right = [...torsoRight(m), ...legRight(m)];
  const crotch = pt(CX, Y.crotch + 2);
  return [...right, crotch, ...mirrorX(right).reverse()];
}

/** Closed outline of the right arm including the hand. */
export function armRight(m: Measurements, ease = 0, withHand = true): Pt[] {
  const a = armAxis(m);
  const fore = lerp(a.elbow, a.wrist, 0.35);
  const hand: Pt[] = withHand
    ? [
        pt(a.wrist + m.hand, Y.wrist + 28),
        pt(a.wrist + m.hand * 0.6, Y.wrist + 62),
        pt(a.wrist, Y.wrist + 72),
        pt(a.wrist - m.hand * 0.75, Y.wrist + 58),
        pt(a.wrist - m.hand * 0.9, Y.wrist + 22),
      ]
    : [];
  return [
    pt(a.shoulder - m.upperArm * 0.2, Y.shoulder - 14 - ease * 0.5),
    pt(CX + m.shoulder + 4 + ease, Y.shoulder + 6),
    pt(a.shoulder + m.upperArm + 2 + ease, Y.shoulder + 50),
    pt(a.elbow + m.elbow + ease, Y.elbow),
    pt(fore + m.elbow * 1.1 + ease, Y.elbow + 45),
    pt(a.wrist + m.wrist + ease, Y.wrist),
    ...hand,
    pt(a.wrist - m.wrist - ease, Y.wrist),
    pt(fore - m.elbow * 0.95 - ease, Y.elbow + 45),
    pt(a.elbow - m.elbow - ease, Y.elbow),
    pt(a.shoulder - m.upperArm - ease, Y.armpit + 8),
    pt(a.shoulder - m.upperArm * 0.9, Y.shoulder + 10),
  ];
}

/** Head outline (egg shape). */
export function headOutline(): Pt[] {
  const { rx } = HEAD;
  const right: Pt[] = [
    pt(CX + rx * 0.72, Y.headTop + 10),
    pt(CX + rx, Y.headCy - 8),
    pt(CX + rx * 0.93, Y.headCy + 22),
    pt(CX + rx * 0.55, Y.chin - 12),
  ];
  return [pt(CX, Y.headTop), ...right, pt(CX, Y.chin), ...mirrorX(right).reverse()];
}
