import { useMemo } from 'react';

import type { BodyConfig } from '@/lib/body';
import { figurePieces, heightScaleFor } from '@/lib/figure';
import type { Outfit } from '@/lib/outfit';

import { Figure } from './Figure';

type Props = { body: BodyConfig; outfit?: Outfit; width: number; height: number };

const EMPTY: Outfit = {};

/** The mannequin for a body config, optionally dressed. */
export function Mannequin({ body, outfit = EMPTY, width, height }: Props) {
  const pieces = useMemo(() => figurePieces(body, outfit), [body, outfit]);
  return (
    <Figure pieces={pieces} width={width} height={height} heightScale={heightScaleFor(body)} />
  );
}
