/**
 * THE AI SWAP POINT. Screens use `renderProvider` and nothing else.
 *
 * Today: the local mock (no network, no image generation).
 * Later: replace the line below with
 *   export const renderProvider: RenderProvider = new RemoteRenderProvider();
 * and set EXPO_PUBLIC_RENDER_URL to the `render-look` Edge Function.
 */
import { deviceImageStore } from './fileStore';
import { systemFont } from './font';
import { MockRenderProvider } from './MockRenderProvider';
import type { RenderProvider } from './RenderProvider';

export const renderProvider: RenderProvider = new MockRenderProvider({
  store: deviceImageStore,
  font: systemFont,
});

export * from './RenderProvider';
export { FORMATS, FORMAT_IDS } from './composeLookbook';
export { SCENE_OPTIONS } from './scenes';
