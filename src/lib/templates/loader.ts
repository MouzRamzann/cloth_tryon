/**
 * Resolves and validates template files from assets/templates.
 *
 * Keys look like `<kind>/<id>/<variant>`, e.g. `body/woman/curvy`, `hair/wavy/any`,
 * `top/crew-neck-tshirt/average`. Variants are tried most-specific first, so a designer can add
 * a `woman-curvy.json` override next to `curvy.json` without code changes.
 */
import { templateSchema, type Template } from './format';
import { TEMPLATE_FILES } from './registry.generated';

type Files = Record<string, () => unknown>;

export class TemplateNotFoundError extends Error {
  constructor(public readonly tried: string[]) {
    super(`No template found. Tried: ${tried.join(', ')}`);
  }
}

export function createTemplateLoader(files: Files) {
  const cache = new Map<string, Template>();

  function load(key: string): Template | undefined {
    const hit = cache.get(key);
    if (hit) return hit;
    const file = files[key];
    if (!file) return undefined;
    const parsed = templateSchema.safeParse(file());
    if (!parsed.success) {
      throw new Error(`Invalid template ${key}: ${parsed.error.issues[0]?.message ?? 'unknown'}`);
    }
    cache.set(key, parsed.data);
    return parsed.data;
  }

  /** First existing key wins. */
  function resolve(candidates: string[]): Template {
    for (const key of candidates) {
      const t = load(key);
      if (t) return t;
    }
    throw new TemplateNotFoundError(candidates);
  }

  return {
    load,
    resolve,
    keys: () => Object.keys(files),
    /** Body for a presentation and build, falling back to the average build, then `man`. */
    body(presentation: string, build: string): Template {
      return resolve([
        `body/${presentation}/${build}`,
        `body/${presentation}/average`,
        `body/man/${build}`,
        'body/man/average',
      ]);
    },
    hair(style: string): Template {
      return resolve([`hair/${style}/any`]);
    },
    /** Garment for a slot: `<presentation>-<build>`, then `<build>`, `average`, `any`. */
    garment(slot: string, id: string, presentation: string, build: string): Template {
      const base = `${slot}/${id}`;
      return resolve([
        `${base}/${presentation}-${build}`,
        `${base}/${build}`,
        `${base}/average`,
        `${base}/any`,
      ]);
    },
  };
}

export type TemplateLoader = ReturnType<typeof createTemplateLoader>;

/** App-wide loader over the generated registry. */
export const templates: TemplateLoader = createTemplateLoader(TEMPLATE_FILES);
