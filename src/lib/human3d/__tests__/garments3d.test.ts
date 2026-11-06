import { GARMENTS } from '../../catalog';
import { changeFillType, setFillColor, solidFill } from '../../outfit';
import { rasterTile } from '../fabric';
import { buildShell, LAYER, PART, shellRule, SHELLS, type VertexInfo } from '../garments3d';

/** A column of torso vertices, two per row, t from 0 (hip) to 1 (neck), joined into quads. */
function torsoStrip(rows: number) {
  const verts: VertexInfo[] = [];
  const index: number[] = [];
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1);
    for (const x of [-0.05, 0.05]) verts.push({ part: PART.torso, t, x, y: 1 + t * 0.5, z: -0.1 });
    if (r) {
      const a = (r - 1) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const pos = verts.flatMap((v) => [v.x, v.y, v.z]);
  const nor = verts.flatMap(() => [0, 0, 1]);
  return { verts, index, pos, nor };
}

describe('garment shells', () => {
  it('every catalogue garment and fit has a shell, except glasses (built separately)', () => {
    for (const g of GARMENTS) {
      const fits = g.fits.length ? g.fits.map((f) => f.id) : [undefined];
      for (const fit of fits) {
        const rule = shellRule(g.id, fit);
        if (g.id === 'sunglasses' || g.id === 'chain-necklace') expect(rule).toBeNull();
        else expect(rule ? `${g.id}/${fit}` : `missing ${g.id}/${fit}`).toBe(`${g.id}/${fit}`);
      }
    }
  });

  it('every shell fit is a real fit of that garment', () => {
    for (const [id, fits] of Object.entries(SHELLS)) {
      const g = GARMENTS.find((x) => x.id === id);
      expect(g).toBeDefined();
      if (g!.fits.length)
        for (const fit of Object.keys(fits)) expect(g!.fits.map((f) => f.id)).toContain(fit);
    }
  });

  it('keeps triangles that touch the garment and drops the rest', () => {
    const { verts, index } = torsoStrip(11);
    const shell = buildShell(verts, index, shellRule('crew-neck-tshirt', 'regular')!)!;
    const cover = shell.geometry.getAttribute('cover').array as Float32Array;
    // Hem at t .15: the row at t .1 is kept (it borders the garment) but marked outside.
    expect(Math.min(...cover)).toBeLessThan(0);
    expect(Math.max(...cover)).toBeGreaterThan(0);
    // Rows 0 (t 0) is fully below the hem: not in the shell.
    expect(shell.geometry.getAttribute('position').count).toBe(20);
  });

  it('offsets the shell along the body normals', () => {
    const { verts, index, pos, nor } = torsoStrip(11);
    const shell = buildShell(verts, index, shellRule('zip-up-hoodie', 'regular')!)!;
    shell.update(pos, nor);
    const p = shell.geometry.getAttribute('position').array as Float32Array;
    for (let i = 0; i < p.length; i += 3) {
      expect(p[i + 2]!).toBeGreaterThan(-0.1 + 0.01);
    }
  });

  it('is empty when nothing is covered', () => {
    const { verts, index } = torsoStrip(5);
    expect(buildShell(verts, index, shellRule('boots', 'regular')!)).toBeNull();
  });

  it('layers: waistbands sit under tops, outerwear over tops', () => {
    const waist: VertexInfo = { part: PART.torso, t: 0.25, x: 0, y: 1, z: 0.1 };
    const pantsOff = shellRule('chinos', 'slim')!.offset(waist);
    for (const id of ['crew-neck-tshirt', 'tank-top', 'camp-collar-shirt'])
      for (const rule of Object.values(SHELLS[id]!))
        expect(rule.offset(waist)).toBeGreaterThan(pantsOff);
    expect(LAYER.outer!).toBeGreaterThan(LAYER.top!);
    expect(LAYER.top!).toBeGreaterThan(LAYER.bottom!);
  });
});

describe('fabric tiles', () => {
  const colours = (px: Uint8Array) => {
    const set = new Set<string>();
    for (let i = 0; i < px.length; i += 4) set.add(`${px[i]},${px[i + 1]},${px[i + 2]}`);
    return set;
  };

  it('solid fill is one colour, fully opaque', () => {
    const px = rasterTile(solidFill('navy'), 16);
    expect(colours(px).size).toBe(1);
    for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255);
  });

  it('patterns use their colours', () => {
    for (const type of ['stripes', 'gingham', 'dots', 'tartan'] as const) {
      let f = changeFillType(solidFill('navy'), type);
      f = setFillColor(f, 1, 'off-white');
      expect(colours(rasterTile(f, 64)).size).toBeGreaterThan(1);
    }
  });
});
