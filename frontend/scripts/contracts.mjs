import { fileURLToPath } from 'node:url';
import { compileFromFile } from 'json-schema-to-typescript';
import { readFile, writeFile } from 'node:fs/promises';
const path = new URL('../../contracts/types.ts', import.meta.url);
const content = await compileFromFile(fileURLToPath(new URL('../../contracts/schema.json', import.meta.url)), {
  bannerComment: '/* Generated from contracts/schema.json. Do not edit. */',
  additionalProperties: false,
});
if (process.argv.includes('--check')) {
  if (await readFile(path, 'utf8') !== content) throw new Error('TypeScript contracts are stale; run pnpm contracts');
} else await writeFile(path, content);
