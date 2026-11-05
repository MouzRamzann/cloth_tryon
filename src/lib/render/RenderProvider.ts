/**
 * The seam where AI image generation will plug in. Screens only ever talk to a RenderProvider;
 * which one is used is decided in ./index.ts.
 */
import type { OutfitSpec } from '../outfitSpec';
import type { RenderFormat } from './composeLookbook';

export type { RenderFormat };
export type RenderQuality = 'preview' | 'hd';

export type RenderStep = 'preparing' | 'styling' | 'finishing';

export type RenderProgress = {
  step: RenderStep;
  /** 0–1 across the whole render. */
  progress: number;
};

export type RenderOptions = {
  format: RenderFormat;
  quality: RenderQuality;
  /** Optional progress callback (the UI shows Preparing items → Styling → Final touches). */
  onProgress?: (p: RenderProgress) => void;
  /** Optional cancellation. */
  signal?: AbortSignal;
};

export type RenderResult = {
  /** The composed lookbook image. */
  imageUri: string;
  /** One image per item (flat-lay), in spec item order. */
  itemImageUris: string[];
  meta: {
    provider: string;
    ms: number;
    /** Item cache keys that were reused rather than re-rendered. */
    cached: string[];
  };
};

export interface RenderProvider {
  render(spec: OutfitSpec, opts: RenderOptions): Promise<RenderResult>;
}

export const RENDER_STEPS: readonly { id: RenderStep; label: string }[] = [
  { id: 'preparing', label: 'Preparing items' },
  { id: 'styling', label: 'Styling' },
  { id: 'finishing', label: 'Final touches' },
];

export class RenderAbortedError extends Error {
  constructor() {
    super('Render cancelled');
  }
}
