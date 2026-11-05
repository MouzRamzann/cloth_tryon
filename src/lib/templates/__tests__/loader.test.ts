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
  'broken/x/any': () => ({ format: 'nope' }),
};

describe('createTemplateLoader', () => {
  const loader = createTemplateLoader(files);

  it('loads and fills defaults', () => {
    const t = loader.load('body/man/average')!;
    expect(t.worn.shading).toEqual([]);
    expect(t.worn.lineArt).toEqual([]);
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

  it('throws a clear error for missing or invalid templates', () => {
    expect(() => loader.garment('top', 'missing', 'man', 'slim')).toThrow(TemplateNotFoundError);
    expect(() => loader.load('broken/x/any')).toThrow(/Invalid template broken\/x\/any/);
  });
});
