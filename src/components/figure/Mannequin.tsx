import { useMemo } from 'react';

import { HEIGHT_SCALE, type BodyConfig } from '@/lib/body';
import { bodyPieces } from '@/lib/figure';

import { Figure } from './Figure';

type Props = { body: BodyConfig; width: number; height: number };

/** The undressed mannequin for a body config. */
export function Mannequin({ body, width, height }: Props) {
  const pieces = useMemo(() => {
    const { base, overlay } = bodyPieces(body);
    return [...base, ...overlay];
  }, [body]);
  return (
    <Figure pieces={pieces} width={width} height={height} heightScale={HEIGHT_SCALE[body.height]} />
  );
}
