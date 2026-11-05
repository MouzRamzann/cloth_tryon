/**
 * Resolves and validates template files from assets/templates.
 *
 * Keys look like `<kind>/<id>/<variant>`, e.g. `body/woman/curvy`, `hair/wavy/any`,
 * `top/crew-neck-tshirt/average`. Variants are tried most-specific first, so a designer can add
 * a `woman-curvy.json` override next to `curvy.json` without code changes.
 */
import { templateSchema, type Template, type TemplateDrawing } from './format';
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

  /** True if the key exists and has a worn drawing (keys that don't exist count as true so
   * `resolve` can report them in its error). */
  function worn(key: string): boolean {
    if (!files[key]) return true;
    return Boolean(load(key)?.worn);
  }

  /** First existing key wins. */
  function resolve(candidates: string[]): Template {
    for (const key of candidates) {
      const t = load(key);
      if (t) return t;
    }
    throw new TemplateNotFoundError(candidates);
  }

  function resolveWorn(candidates: string[]): Template & { worn: TemplateDrawing } {
    const t = resolve(candidates);
    if (!t.worn) throw new Error(`Template ${t.id} has no worn drawing`);
    return t as Template & { worn: TemplateDrawing };
  }

  return {
    load,
    resolve,
    keys: () => Object.keys(files),
    /** Body for a presentation and build, falling back to the average build, then `man`. */
    body(presentation: string, build: string): Template & { worn: TemplateDrawing } {
      return resolveWorn([
        `body/${presentation}/${build}`,
        `body/${presentation}/average`,
        `body/man/${build}`,
        'body/man/average',
      ]);
    },
    hair(style: string): Template & { worn: TemplateDrawing } {
      return resolveWorn([`hair/${style}/any`]);
    },
    /**
     * Worn garment. Tries `<presentation>-<build>.<fit>`, `<build>.<fit>`, `average.<fit>`,
     * `any.<fit>`, then the same without the fit.
     */
    garment(
      slot: string,
      id: string,
      presentation: string,
      build: string,
      fit?: string,
    ): Template & { worn: TemplateDrawing } {
      const base = `${slot}/${id}`;
      const names = [`${presentation}-${build}`, build, 'average', 'any'];
      const withFit = fit ? names.map((n) => `${base}/${n}.${fit}`) : [];
      return resolveWorn([...withFit, ...names.map((n) => `${base}/${n}`)].filter((k) => worn(k)));
    },
    /** Flat-lay drawing: `flat.<fit>`, `flat`, then any worn variant that carries a `flat`. */
    flat(slot: string, id: string, fit?: string): Template {
      const base = `${slot}/${id}`;
      const candidates = [...(fit ? [`${base}/flat.${fit}`] : []), `${base}/flat`];
      const extra = Object.keys(files).filter(
        (k) => k.startsWith(`${base}/`) && !candidates.includes(k),
      );
      for (const key of [...candidates, ...extra]) {
        const t = load(key);
        if (t?.flat) return t;
      }
      throw new TemplateNotFoundError(candidates);
    },
  };
}

export type TemplateLoader = ReturnType<typeof createTemplateLoader>;

/** App-wide loader over the generated registry. */
export const templates: TemplateLoader = createTemplateLoader(TEMPLATE_FILES);
