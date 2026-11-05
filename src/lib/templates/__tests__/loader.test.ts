import { createTemplateLoader, TemplateNotFoundError } from '../loader';

const tpl = (id: string, kind: string, build: string, presentation = 'any') => ({
  format: 'lookbook-template@1',
  id,
  kind,
  build,
  presentation,
  worn: { viewBox: [0, 0, 400, 1000], regions: [{ id: 'body', paths: [{ d: 'M0 0L1 1Z' }] }] },
});

const files = {
  'body/man/average': () => tpl('body-man', 'body', 'average', 'man'),
  'body/man/broad': () => tpl('body-man', 'body', 'broad', 'man'),
  'body/woman/average': () => tpl('body-woman', 'body', 'average', 'woman'),
  'top/tee/average': () => tpl('tee', 'top', 'average'),
  'top/tee/curvy': () => tpl('tee', 'top', 'curvy'),
  'top/tee/woman-curvy': () => tpl('tee', 'top', 'curvy', 'woman'),
  'bag/tote/any': () => tpl('tote', 'bag', 'any'),
  'top/tee/woman-curvy.oversized': () => tpl('tee', 'top', 'curvy-oversized', 'woman'),
  'top/tee/flat.oversized': () => ({
    ...tpl('tee', 'top', 'any'),
    worn: undefined,
    flat: tpl('x', 'top', 'flat-oversized').worn,
  }),
  'top/tee/flat': () => ({
    ...tpl('tee', 'top', 'any'),
    worn: undefined,
    flat: tpl('x', 'top', 'flat').worn,
  }),
  'broken/x/any': () => ({ format: 'nope' }),
};

describe('createTemplateLoader', () => {
  const loader = createTemplateLoader(files);

  it('loads and fills defaults', () => {
    const t = loader.load('body/man/average')!;
    expect(t.worn!.shading).toEqual([]);
    expect(t.worn!.lineArt).toEqual([]);
  });

  it('caches parsed templates', () => {
    expect(loader.load('top/tee/average')).toBe(loader.load('top/tee/average'));
  });

  it('falls back from build to average to man for bodies', () => {
    expect(loader.body('man', 'broad').build).toBe('broad');
    expect(loader.body('woman', 'slim').presentation).toBe('woman');
    expect(loader.body('person', 'curvy').presentation).toBe('man');
  });

  it('prefers presentation-build overrides for garments', () => {
    expect(loader.garment('top', 'tee', 'woman', 'curvy').presentation).toBe('woman');
    expect(loader.garment('top', 'tee', 'man', 'curvy').build).toBe('curvy');
    expect(loader.garment('top', 'tee', 'man', 'slim').build).toBe('average');
    expect(loader.garment('bag', 'tote', 'man', 'slim').id).toBe('tote');
  });

  it('prefers fit-specific files and falls back to fitless ones', () => {
    expect(loader.garment('top', 'tee', 'woman', 'curvy', 'oversized').build).toBe(
      'curvy-oversized',
    );
    expect(loader.garment('top', 'tee', 'woman', 'curvy', 'slim').presentation).toBe('woman');
    expect(loader.garment('top', 'tee', 'man', 'curvy', 'oversized').build).toBe('curvy');
  });

  it('never resolves a flat-only file as worn, and finds flats by fit', () => {
    expect(loader.garment('top', 'tee', 'x', 'flat').worn).toBeDefined();
    expect(loader.flat('top', 'tee', 'oversized').id).toBe('tee');
    expect(loader.flat('top', 'tee', 'oversized').flat).toBeDefined();
    expect(loader.flat('top', 'tee', 'slim').flat).toBeDefined();
    expect(() => loader.flat('bag', 'tote')).toThrow(TemplateNotFoundError);
  });

  it('rejects templates with neither worn nor flat', () => {
    const l = createTemplateLoader({
      'a/b/any': () => ({ ...tpl('b', 'a', 'any'), worn: undefined }),
    });
    expect(() => l.load('a/b/any')).toThrow(/worn/);
  });

  it('throws a clear error for missing or invalid templates', () => {
    expect(() => loader.garment('top', 'missing', 'man', 'slim')).toThrow(TemplateNotFoundError);
    expect(() => loader.load('broken/x/any')).toThrow(/Invalid template broken\/x\/any/);
  });
});
