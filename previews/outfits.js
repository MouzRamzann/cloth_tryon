import { getGarment } from '@/lib/catalog';
import { changeFillType, newItem, setFillColor, setFillScale, solidFill } from '@/lib/outfit';

const item = (id, fit, fill) => ({
  ...newItem(getGarment(id)),
  ...(fit ? { fit } : {}),
  ...(fill ? { fill } : {}),
});
const pattern = (type, a, b, c) => {
  let f = changeFillType(solidFill(a), type);
  f = setFillColor(f, 1, b);
  if (c) f = setFillColor(f, 2, c);
  return f;
};
const has = (id) => {
  try {
    getGarment(id);
    return true;
  } catch {
    return false;
  }
};
const keep = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v && has(v.garmentId)));

export const PREVIEW_BODIES = [
  { presentation: 'woman', build: 'average', skinTone: 'light-brown', hairStyle: 'long' },
  { presentation: 'man', build: 'broad', skinTone: 'brown', hairStyle: 'crop' },
  { presentation: 'person', build: 'curvy', skinTone: 'fair', hairStyle: 'curly' },
  { presentation: 'woman', build: 'slim', skinTone: 'deep-brown', hairStyle: 'wavy' },
];

export const PREVIEW_OUTFITS = [
  keep({
    outer: item('zip-up-hoodie', 'oversized', solidFill('grey')),
    top: item('crew-neck-tshirt', 'regular'),
    bottom: item('cargo-pants', 'relaxed', solidFill('black')),
    shoes: item('low-top-sneakers', 'chunky', solidFill('white')),
    cap: item('cap', undefined, solidFill('navy')),
  }),
  keep({
    outer: item('overshirt', 'regular', pattern('tartan', 'navy', 'forest green', 'red')),
    top: item('tank-top', 'regular', solidFill('off-white')),
    bottom: item('straight-jeans', 'straight'),
    shoes: item('boots', 'regular'),
    necklace: item('chain-necklace'),
    bag: item('backpack', undefined, solidFill('olive')),
  }),
  keep({
    outer: item('bomber-jacket', 'regular', pattern('two_tone', 'olive', 'rust')),
    top: item('crew-neck-tshirt', 'slim', pattern('stripes', 'off-white', 'navy')),
    bottom: item('chinos', 'slim', solidFill('beige')),
    shoes: item('loafers', 'chunky', pattern('two_tone', 'black', 'chocolate')),
    watch: item('watch'),
    glasses: item('sunglasses'),
  }),
  keep({ top: item('crew-neck-tshirt', 'regular', pattern('stripes', 'navy', 'off-white')) }),
  keep({ top: item('camp-collar-shirt', 'relaxed', pattern('gingham', 'red', 'off-white')) }),
  keep({ top: item('tank-top', 'regular') }),
  keep({
    top: item(
      'crew-neck-tshirt',
      'oversized',
      setFillScale(pattern('tartan', 'navy', 'forest green', 'red'), 'large'),
    ),
  }),
];
