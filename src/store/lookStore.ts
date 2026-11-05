import { create } from 'zustand';

import type { OutfitSpec } from '@/lib/outfitSpec';
import type { RenderFormat, RenderResult } from '@/lib/render/RenderProvider';

/** The look currently being generated / viewed. Session-only (saved looks arrive in phase 5). */
type LookState = {
  spec: OutfitSpec | null;
  format: RenderFormat;
  results: Partial<Record<RenderFormat, RenderResult>>;
  /** How many times this look has been regenerated. */
  regenerations: number;
  start: (spec: OutfitSpec) => void;
  setFormat: (format: RenderFormat) => void;
  setResult: (format: RenderFormat, result: RenderResult) => void;
  regenerate: () => void;
};

export const useLookStore = create<LookState>()((set) => ({
  spec: null,
  format: 'pinterest',
  results: {},
  regenerations: 0,
  start: (spec) => set({ spec, results: {}, regenerations: 0 }),
  setFormat: (format) => set({ format }),
  setResult: (format, result) => set((s) => ({ results: { ...s.results, [format]: result } })),
  regenerate: () => set((s) => ({ results: {}, regenerations: s.regenerations + 1 })),
}));
