// Marks dist/esm as ES modules; the package itself has no "type" so dist/cjs stays CommonJS.
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('dist/esm', { recursive: true });
writeFileSync('dist/esm/package.json', '{ "type": "module" }\n');
