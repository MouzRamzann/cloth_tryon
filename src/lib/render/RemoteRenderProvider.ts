/**
 * Remote provider stub: POSTs the canonical spec to EXPO_PUBLIC_RENDER_URL and expects the same
 * result shape back. Not used yet; switch to it in ./index.ts once the backend exists.
 */
import { z } from 'zod';

import { specHash, specToJson, type OutfitSpec } from '../outfitSpec';
import type { RenderOptions, RenderProvider, RenderResult } from './RenderProvider';

export const renderResultSchema = z.object({
  imageUri: z.string().min(1),
  itemImageUris: z.array(z.string()),
  meta: z.object({ provider: z.string(), ms: z.number(), cached: z.array(z.string()) }),
});

export type RenderRequestBody = {
  spec: OutfitSpec;
  spec_hash: string;
  format: RenderOptions['format'];
  quality: RenderOptions['quality'];
};

export class RemoteRenderProvider implements RenderProvider {
  constructor(
    private readonly url: string | undefined = process.env.EXPO_PUBLIC_RENDER_URL,
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args),
    private readonly getAuthToken: () => Promise<string | null> = async () => null,
  ) {}

  async render(spec: OutfitSpec, opts: RenderOptions): Promise<RenderResult> {
    if (!this.url) throw new Error('EXPO_PUBLIC_RENDER_URL is not set');
    opts.onProgress?.({ step: 'preparing', progress: 0.05 });
    const body: RenderRequestBody = {
      spec: JSON.parse(specToJson(spec)) as OutfitSpec,
      spec_hash: specHash(spec),
      format: opts.format,
      quality: opts.quality,
    };
    const token = await this.getAuthToken();
    opts.onProgress?.({ step: 'styling', progress: 0.3 });
    const res = await this.fetchImpl(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      signal: opts.signal,
    });
    if (!res.ok) throw new Error(`Render failed (${res.status})`);
    const parsed = renderResultSchema.parse(await res.json());
    opts.onProgress?.({ step: 'finishing', progress: 1 });
    return parsed;
  }
}
