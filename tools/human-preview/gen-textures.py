"""Inlines assets/models/textures/*.png as data URLs for the browser preview (the kit's bundler has no PNG loader)."""
import base64, json, os, sys
root = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'models', 'textures')
out = {os.path.splitext(f)[0]: 'data:image/png;base64,' + base64.b64encode(open(os.path.join(root, f), 'rb').read()).decode() for f in sorted(os.listdir(root)) if f.endswith('.png')}
groot = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'models', 'garments')
out.update({'garment:' + os.path.splitext(f)[0]: 'data:image/png;base64,' + base64.b64encode(open(os.path.join(groot, f), 'rb').read()).decode() for f in sorted(os.listdir(groot)) if f.endswith('.png')})
open(os.path.join(os.path.dirname(__file__), 'textures.gen.js'), 'w').write('export default ' + json.dumps(out) + ';\n')
