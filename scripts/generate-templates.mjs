#!/usr/bin/env node
// Generates the v0 template JSON files under assets/templates, then rebuilds the registry.
// Run with Node 22.18+ (TypeScript type stripping): `npm run templates`.
//
// Files whose "author" is not "v0-generator" are never overwritten, so designer art is safe.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { bodyTemplate } from '../src/lib/templates/generator/body.ts';
import { allGarmentFiles } from '../src/lib/templates/generator/garments.ts';
import { GEN_HAIR_STYLES, hairTemplate } from '../src/lib/templates/generator/hair.ts';
import { GEN_BUILDS, GEN_PRESENTATIONS } from '../src/lib/templates/generator/measurements.ts';
import { buildIndex } from './build-template-index.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'templates');
const AUTHOR = 'v0-generator';

let written = 0;
let skipped = 0;

function emit(relPath, template) {
  const file = join(OUT, relPath);
  if (existsSync(file)) {
    const existing = JSON.parse(readFileSync(file, 'utf8'));
    if (existing.author !== AUTHOR) {
      skipped++;
      console.log(`  keep  ${relPath} (author: ${existing.author ?? 'unknown'})`);
      return;
    }
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ ...template, author: AUTHOR })}\n`);
  written++;
}

for (const presentation of GEN_PRESENTATIONS) {
  for (const build of GEN_BUILDS) {
    emit(`body/${presentation}/${build}.json`, bodyTemplate(presentation, build));
  }
}
for (const style of GEN_HAIR_STYLES) {
  emit(`hair/${style}/any.json`, hairTemplate(style));
}

for (const { path, template } of allGarmentFiles()) emit(path, template);

console.log(`templates: ${written} written, ${skipped} kept`);
buildIndex();
