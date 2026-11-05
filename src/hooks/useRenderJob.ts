import { useCallback, useEffect, useRef, useState } from 'react';

import type { OutfitSpec } from '@/lib/outfitSpec';
import { renderProvider } from '@/lib/render';
import {
  RenderAbortedError,
  type RenderFormat,
  type RenderProgress,
  type RenderProvider,
  type RenderQuality,
  type RenderResult,
} from '@/lib/render/RenderProvider';

export type RenderJob =
  | { status: 'idle' }
  | { status: 'running'; progress: RenderProgress }
  | { status: 'done'; result: RenderResult }
  | { status: 'error'; message: string };

/** Runs one render at a time through the RenderProvider; cancels on unmount. */
export function useRenderJob(provider: RenderProvider = renderProvider) {
  const [job, setJob] = useState<RenderJob>({ status: 'idle' });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const run = useCallback(
    async (spec: OutfitSpec, format: RenderFormat, quality: RenderQuality = 'hd') => {
      controller.current?.abort();
      const ac = new AbortController();
      controller.current = ac;
      setJob({ status: 'running', progress: { step: 'preparing', progress: 0 } });
      try {
        const result = await provider.render(spec, {
          format,
          quality,
          signal: ac.signal,
          onProgress: (progress) => {
            if (!ac.signal.aborted) setJob({ status: 'running', progress });
          },
        });
        if (ac.signal.aborted) return null;
        setJob({ status: 'done', result });
        return result;
      } catch (e) {
        if (e instanceof RenderAbortedError || ac.signal.aborted) return null;
        setJob({ status: 'error', message: e instanceof Error ? e.message : String(e) });
        return null;
      }
    },
    [provider],
  );

  const cancel = useCallback(() => {
    controller.current?.abort();
    setJob({ status: 'idle' });
  }, []);

  return { job, run, cancel };
}
